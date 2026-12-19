-- =============================================================================
-- 爆枪英雄 · 军队排行榜 PostgreSQL 建表脚本 (PostgreSQL 14+)
--
-- 设计原则：
--   1. 冷热分离：
--      - union_daily_snapshots：每日 00:00 锚点表（年约 50MB），支撑总榜、昨日、上周、本月、任意 N 天。
--      - union_hourly_snapshots：每小时全量快照表（自带 snap_at 与 1 小时增量），
--        原生支撑「按小时变化曲线 / 24h 活跃分布 / 1 小时飙升榜 / 今日实时榜」。
--   2. 覆盖索引 + 主键聚簇：
--      - 日表主键 (snap_date, union_id)，小时表主键 (snap_at, union_id)，时间范围扫描极速连续。
--   3. 批次水位防脏读：snapshot_batches 仅将 status='completed' 的小时对外可见。
--   4. 幂等可执行：全部使用 IF NOT EXISTS，可安全重复执行。
--
-- 用法：
--   psql "$PG_URI" -f scripts/init-pg-schema.sql
--   或配合迁移脚本自动初始化：node scripts/migrate-mongo-to-pg.js --init-schema
-- =============================================================================

-- 可选扩展：支持中文军队名模糊匹配 (ILIKE '%关键词%') 走 GIN 索引
-- 若托管 PG 无权限创建扩展，迁移脚本 --init-schema 会自动降级跳过
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- -----------------------------------------------------------------------------
-- 1. 军队基础信息表（每支军队 1 行，保存最新状态与改名同步）
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS unions (
  union_id            INTEGER      PRIMARY KEY,
  name                VARCHAR(128) NOT NULL,
  latest_rank         SMALLINT,                       -- 最新总榜排名（1~2000，掉出前2000为 NULL）
  latest_contribution BIGINT       NOT NULL DEFAULT 0,
  latest_level        SMALLINT     NOT NULL DEFAULT 0,
  latest_members      SMALLINT     NOT NULL DEFAULT 0,
  latest_dps          BIGINT       NOT NULL DEFAULT 0,
  latest_life         BIGINT       NOT NULL DEFAULT 0,
  latest_money        BIGINT       NOT NULL DEFAULT 0,
  latest_bs           BIGINT       NOT NULL DEFAULT 0,
  first_seen_date     DATE         NOT NULL,
  last_seen_date      DATE         NOT NULL,
  last_seen_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_unions_latest_rank
  ON unions (latest_rank ASC)
  WHERE latest_rank IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_unions_name_trgm
  ON unions USING gin (name gin_trgm_ops);

-- -----------------------------------------------------------------------------
-- 2. 每日 00:00 锚点快照表（核心热表：每天 1,000~2,000 行，年约 50MB）
--    用途：总贡献榜、昨日/本周/上周/本月/任意 N 天增长榜、日/周/月趋势图、单军档案
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS union_daily_snapshots (
  snap_date         DATE     NOT NULL,                -- 东八区(CST)日期 YYYY-MM-DD
  union_id          INTEGER  NOT NULL REFERENCES unions (union_id) ON UPDATE CASCADE,
  contribution      BIGINT   NOT NULL DEFAULT 0,      -- 当日 00:00 总贡献（BIGINT 防止超 21 亿溢出）
  total_rank        SMALLINT NOT NULL,                -- 当日 00:00 总榜名次（写入时预排好）
  daily_growth      BIGINT,                           -- 当日完整日增长 = 次日00:00 - 当日00:00（次日00:00入库后回填）
  rank_change_1d    SMALLINT,                         -- 当日总榜排名上升 = 当日total_rank - 次日total_rank
  members_change_1d SMALLINT,                         -- 当日人数变动 = 次日members_num - 当日members_num
  level             SMALLINT NOT NULL DEFAULT 0,
  members_num       SMALLINT NOT NULL DEFAULT 0,
  dps               BIGINT   NOT NULL DEFAULT 0,
  life              BIGINT   NOT NULL DEFAULT 0,
  money             BIGINT   NOT NULL DEFAULT 0,
  bs                BIGINT   NOT NULL DEFAULT 0,
  PRIMARY KEY (snap_date, union_id)
);

-- 覆盖索引 1：任意 N 天 / 任意历史日总榜查询，纯走索引（Index-Only Scan）
CREATE INDEX IF NOT EXISTS idx_daily_date_contrib
  ON union_daily_snapshots (snap_date, contribution DESC)
  INCLUDE (union_id, total_rank, level, members_num);

-- 覆盖索引 2：直接数据库分页查「任意单天（如昨日）日贡增长榜」
CREATE INDEX IF NOT EXISTS idx_daily_date_growth
  ON union_daily_snapshots (snap_date, daily_growth DESC NULLS LAST, total_rank ASC)
  INCLUDE (union_id, contribution, rank_change_1d, members_change_1d, level, members_num);

-- 索引 3：单军近 30/90 天历史走势 & 多军日趋势图
CREATE INDEX IF NOT EXISTS idx_daily_union_date
  ON union_daily_snapshots (union_id, snap_date DESC)
  INCLUDE (contribution, daily_growth, total_rank, level, members_num);

-- -----------------------------------------------------------------------------
-- 3. 小时级快照表（核心实时表：每小时抓取入库，原生支持按小时变化追踪）
--    用途：
--      - 今日实时榜 / 最近 1 小时增长排行 / 任意两小时区间对比
--      - 单军 24h / 72h / 7 天按小时变化曲线
--      - 多军按小时对比趋势图（跨午夜 23:00 -> 次日 00:00 无缝连续查询）
--    体量参考：1000 军队/小时 ≈ 72 万行/月 (~50MB/月)；长期保留建议按月分区
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS union_hourly_snapshots (
  snap_at           TIMESTAMPTZ NOT NULL,             -- 精确东八区整点时间戳，如 '2026-12-17 14:00:00+08'
  snap_date         DATE        NOT NULL,             -- 冗余东八区日期，方便按天过滤与清理
  snap_hour         SMALLINT    NOT NULL CHECK (snap_hour BETWEEN 0 AND 23),
  union_id          INTEGER     NOT NULL REFERENCES unions (union_id) ON UPDATE CASCADE,
  contribution      BIGINT      NOT NULL DEFAULT 0,   -- 该整点累计总贡献
  total_rank        SMALLINT    NOT NULL,             -- 该整点全服总榜名次
  hourly_growth     BIGINT,                           -- 本小时增长 = 本整点贡献 - 上一整点贡献（每小时入库后自动回填）
  rank_change_1h    SMALLINT,                         -- 本小时排名上升 = 上一整点名次 - 本整点名次
  members_change_1h SMALLINT,                         -- 本小时人数变动 = 本整点人数 - 上一整点人数
  level             SMALLINT    NOT NULL DEFAULT 0,
  members_num       SMALLINT    NOT NULL DEFAULT 0,
  PRIMARY KEY (snap_at, union_id)
);

-- 覆盖索引 1：按小时总榜 / 实时榜分页（如今日最新整点 Top 25）
CREATE INDEX IF NOT EXISTS idx_hourly_snap_at_rank
  ON union_hourly_snapshots (snap_at DESC, total_rank ASC)
  INCLUDE (union_id, contribution, hourly_growth, rank_change_1h, level, members_num);

-- 覆盖索引 2：最新 1 小时飙升榜 / 某整点小时增长排行真分页
CREATE INDEX IF NOT EXISTS idx_hourly_snap_at_growth
  ON union_hourly_snapshots (snap_at DESC, hourly_growth DESC NULLS LAST, total_rank ASC)
  INCLUDE (union_id, contribution, rank_change_1h, members_change_1h, level, members_num);

-- 覆盖索引 3：单军 / 多军按小时变化曲线（支持跨天无缝范围查询 snap_at BETWEEN $1 AND $2）
CREATE INDEX IF NOT EXISTS idx_hourly_union_snap_at
  ON union_hourly_snapshots (union_id, snap_at DESC)
  INCLUDE (contribution, hourly_growth, total_rank, rank_change_1h, members_num);

-- 辅助索引 4：按自然日快速定位与定期清理冷小时数据
CREATE INDEX IF NOT EXISTS idx_hourly_snap_date
  ON union_hourly_snapshots (snap_date, snap_hour);

-- -----------------------------------------------------------------------------
-- 4. 采集批次水位表（每小时 1 行，防半截采集脏读 + 0.5ms 查最新快照时间）
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS snapshot_batches (
  snap_at      TIMESTAMPTZ PRIMARY KEY,               -- 整点时间戳，如 '2026-12-17 14:00:00+08'
  snap_date    DATE        NOT NULL,
  snap_hour    SMALLINT    NOT NULL CHECK (snap_hour BETWEEN 0 AND 23),
  union_count  INTEGER     NOT NULL DEFAULT 0,
  status       VARCHAR(16) NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'failed')),
  started_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at  TIMESTAMPTZ,
  UNIQUE (snap_date, snap_hour)
);

CREATE INDEX IF NOT EXISTS idx_batches_completed
  ON snapshot_batches (snap_at DESC)
  WHERE status = 'completed';

-- -----------------------------------------------------------------------------
-- 5. 高频热门榜单预计算表（可选：支持总榜/今日/昨日/本周/上周/本月/近1小时原生分页）
--    爬虫每小时跑完可刷新一次，接口查询直接 WHERE board_key = ? ORDER BY ... LIMIT 25
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS rank_board_entries (
  board_key          VARCHAR(32) NOT NULL,            -- 'total'|'last_1h'|'today'|'yesterday'|'this_week'|'last_week'|'this_month'
  union_id           INTEGER     NOT NULL REFERENCES unions (union_id) ON UPDATE CASCADE,
  growth_rank        SMALLINT,
  total_rank         SMALLINT    NOT NULL,
  prev_rank          SMALLINT,
  rank_change        SMALLINT,
  is_new             BOOLEAN     NOT NULL DEFAULT FALSE,
  total_contribution BIGINT      NOT NULL,
  growth             BIGINT,
  daily_avg          BIGINT,
  level              SMALLINT    NOT NULL DEFAULT 0,
  members_num        SMALLINT    NOT NULL DEFAULT 0,
  members_change     SMALLINT,
  overtake_days      SMALLINT,
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (board_key, union_id)
);

CREATE INDEX IF NOT EXISTS idx_board_growth_rank
  ON rank_board_entries (board_key, growth_rank ASC NULLS LAST, total_rank ASC);

CREATE INDEX IF NOT EXISTS idx_board_total_rank
  ON rank_board_entries (board_key, total_rank ASC);

CREATE INDEX IF NOT EXISTS idx_board_rank_change
  ON rank_board_entries (board_key, rank_change DESC NULLS LAST, total_rank ASC);

-- -----------------------------------------------------------------------------
-- 6. 工具函数 A：每小时入库后，一键回填该整点相对上一小时的按小时变化
--    （自动兼容跨午夜：次日 00:00 自动关联前一日 23:00）
--    用法：SELECT refresh_hourly_growth('2026-12-17 14:00:00+08'::timestamptz);
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION refresh_hourly_growth(target_at TIMESTAMPTZ)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
  updated_rows INTEGER := 0;
BEGIN
  UPDATE union_hourly_snapshots cur
  SET
    hourly_growth     = cur.contribution - prev.contribution,
    rank_change_1h    = prev.total_rank - cur.total_rank,
    members_change_1h = cur.members_num - prev.members_num
  FROM union_hourly_snapshots prev
  WHERE cur.snap_at  = target_at
    AND prev.snap_at = target_at - INTERVAL '1 hour'
    AND prev.union_id = cur.union_id;

  GET DIAGNOSTICS updated_rows = ROW_COUNT;
  RETURN updated_rows;
END;
$$;

-- -----------------------------------------------------------------------------
-- 7. 工具函数 B：次日 00:00 入库后，一键回填 target_date 当日的完整日增长与排名上升
--    用法：SELECT refresh_daily_growth_for_date('2026-12-16');
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION refresh_daily_growth_for_date(target_date DATE)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
  updated_rows INTEGER := 0;
BEGIN
  UPDATE union_daily_snapshots cur
  SET
    daily_growth      = nxt.contribution - cur.contribution,
    rank_change_1d    = cur.total_rank - nxt.total_rank,
    members_change_1d = nxt.members_num - cur.members_num
  FROM union_daily_snapshots nxt
  WHERE cur.snap_date = target_date
    AND nxt.snap_date = target_date + 1
    AND nxt.union_id  = cur.union_id;

  GET DIAGNOSTICS updated_rows = ROW_COUNT;
  RETURN updated_rows;
END;
$$;

-- -----------------------------------------------------------------------------
-- 8. 查询与功能使用统计日志表（支撑「使用统计」可视化看板）
--    体量极轻：10 万次操作约占 ~12MB，按时间/类别/功能键建立索引。
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usage_events (
  id           BIGSERIAL    PRIMARY KEY,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  event_type   VARCHAR(32)  NOT NULL,
  feature_key  VARCHAR(64)  NOT NULL,
  feature_name VARCHAR(64)  NOT NULL,
  category     VARCHAR(32)  NOT NULL,
  target_label VARCHAR(128),
  duration_ms  INTEGER,
  visitor_hash VARCHAR(16),
  device_type  VARCHAR(16)  NOT NULL DEFAULT 'desktop',
  meta         JSONB        NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_usage_events_created_at
  ON usage_events (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_usage_events_category_time
  ON usage_events (category, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_usage_events_feature_time
  ON usage_events (feature_key, created_at DESC);
