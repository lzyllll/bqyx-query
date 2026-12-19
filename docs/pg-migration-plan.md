# PostgreSQL 迁移、数据库真分页与按小时变化改造 Plan

> 配套可执行文件：
> - 建表 DDL：[scripts/init-pg-schema.sql](../scripts/init-pg-schema.sql)
> - 历史数据一键迁移脚本：[scripts/migrate-mongo-to-pg.js](../scripts/migrate-mongo-to-pg.js)
> - 新 FastAPI 后端（`uv` + `asyncpg` + PG 真分页，已就绪）：`backend/`
>
> 启动 FastAPI 后端（配好 `.env` 中的 `PG_URI` 后执行）：
> ```bash
> uv sync --directory backend
> uv run --directory backend uvicorn app.main:app --host 0.0.0.0 --port 3000 --reload
> ```

---

## 一、改造目标

1. **数据库升级（MongoDB → PostgreSQL）**：摆脱 `uniondailies` 单文档内嵌 24 小时数组造成的 24 倍 `$unwind` 读放大，用强结构化表 + 覆盖索引原生支撑 `JOIN`、窗口函数和 `LIMIT/OFFSET` 真分页。
2. **原生支撑「每小时抓取 & 按小时变化」**：在 `union_hourly_snapshots` 中引入精确整点时间戳 `snap_at TIMESTAMPTZ` 及预计算字段 `hourly_growth / rank_change_1h / members_change_1h`，跨午夜（`23:00 → 次日 00:00`）查询无缝连续。
3. **后端真分页 + 接口瘦身**：`/api/rank` 不再每次全量吐出 1000~2000 条（~700KB JSON），改为每次仅返回当前页 25 条 + 全局 Top 3 + 「我的军队」1 条（< 10KB），手机端秒开且筛选时仍保留全局真实名次。
4. **可灰度、可秒级回滚**：通过 `.env` 的 `DB_DRIVER=pg|mongo` 开关平滑切换，新旧逻辑互不破坏。

---

## 二、PostgreSQL 表结构与容量规划

| 表名 | 主键 / 粒度 | 核心用途 | 容量预估（1000~2000 军队） |
|---|---|---|---|
| `unions` | `union_id` | 军团最新档案、名称搜索（`pg_trgm`）、改名自动同步 | ~3,000 行（< 1MB） |
| `union_daily_snapshots` | `(snap_date, union_id)` | **日锚点热表**：每日 `00:00` 快照 + 预排 `total_rank` + 回填 `daily_growth / rank_change_1d`；支撑总榜 / 昨日 / 本周 / 上周 / 本月 / 任意 N 天 / 日周月趋势 | 1 年约 36~73 万行（~30~50MB） |
| `union_hourly_snapshots` | `(snap_at, union_id)` | **每小时实时表**：精确整点 `snap_at` + 预填 `hourly_growth / rank_change_1h / members_change_1h`；支撑「近1小时飙升榜 / 今日实时 / 24h~7天逐小时变化曲线」 | 每月约 72~144 万行（~50~100MB/月） |
| `snapshot_batches` | `snap_at` | **采集水位表**：仅 `status = 'completed'` 的整点对外可见，彻底防止采集到一半出现榜单缺人 | 1 年 8,760 行（< 1MB） |
| `rank_board_entries` | `(board_key, union_id)` | （可选）高频热门榜预计算结果表，纯索引直出分页 | ~14,000 行（< 3MB） |

### 每小时抓取的存储保留建议
- **`union_daily_snapshots`**：体积很小，**永久保留**。
- **`union_hourly_snapshots`**：
  - 若使用 **免费托管 PG（500MB 额度）**：建议每月定时清理 45~60 天前的小时明细（保留近 2 个月每小时变化，更早历史通过日表查看）：
    ```sql
    DELETE FROM union_hourly_snapshots WHERE snap_date < CURRENT_DATE - INTERVAL '60 days';
    ```
  - 若使用 **自建服务器 / 付费 PG（磁盘充足）**：保留全量历史每小时数据，未来数据超过千万行时可将 `union_hourly_snapshots` 按月改为声明式分区表（`PARTITION BY RANGE (snap_at)`）。

---

## 三、分阶段执行清单（按顺序推进）

### Phase 1：准备 PostgreSQL 并迁移历史数据（约 10 分钟）

- [ ] **1.1 准备 PG 14+ 实例**（本地/自建 Docker 或 Supabase / Neon 均可），创建空库 `bqyx`。
- [ ] **1.2 安装 Node PostgreSQL 驱动**：
  ```bash
  npm install pg
  npm install -D @types/pg
  ```
- [ ] **1.3 在根目录 `.env` 新增 `PG_URI`**（保留原有 `MONGO_URI`）：
  ```env
  MONGO_URI=mongodb+srv://...
  PG_URI=postgresql://user:password@host:5432/bqyx
  DB_DRIVER=mongo
  ```
- [ ] **1.4 先试运行预览（不写库）**：
  ```bash
  node scripts/migrate-mongo-to-pg.js --dry-run
  ```
- [ ] **1.5 正式一键建表并迁移全部历史数据**：
  ```bash
  node scripts/migrate-mongo-to-pg.js --init-schema
  ```
  - 脚本会自动建表、按天/小时预排 `total_rank`、导入全部数据、自动回填 `daily_growth` 与 `hourly_growth`，最后打印一致性核对报告。
  - 后续若需增量补迁指定日期区间：`node scripts/migrate-mongo-to-pg.js --from 2026-12-17 --to 2026-12-18`。

---

### Phase 2：改造每小时抓取爬虫（建议先双写 Mongo + PG 观察 2 天）

每小时抓取完成后，在**单个 PostgreSQL 事务**内按以下 6 步入库（假设当前东八区整点为 `snap_at = '2026-12-18T14:00:00+08:00'`、`snap_date = '2026-12-18'`、`snap_hour = 14`）：

- [ ] **2.1 标记批次开始**（防并发重跑或读到半截数据）：
  ```sql
  INSERT INTO snapshot_batches (snap_at, snap_date, snap_hour, status)
  VALUES ($1, $2, $3, 'running')
  ON CONFLICT (snap_at) DO UPDATE SET status = 'running', started_at = NOW();
  ```
- [ ] **2.2 内存中将本小时抓到的 1000~2000 支军队按 `contribution DESC, union_id ASC` 排序，赋予 `total_rank = 1..N`**。
- [ ] **2.3 批量 `UPSERT` 军团基础表 `unions`**（有改名时直接覆盖更新最新名称）。
- [ ] **2.4 批量 `UPSERT` 小时快照表 `union_hourly_snapshots`**，并立即调用内置函数回填本小时变化（跨午夜自动关联前一日 `23:00`）：
  ```sql
  SELECT refresh_hourly_growth($1::timestamptz);
  ```
- [ ] **2.5 若当前是每日零点（`snap_hour = 0`）**：
  - 将同一批数据批量 `UPSERT` 写入 `union_daily_snapshots`；
  - 立即调用内置函数回填昨日完整日增长：
    ```sql
    SELECT refresh_daily_growth_for_date($2::date - 1);
    ```
- [ ] **2.6 标记批次完成并提交事务**：
  ```sql
  UPDATE snapshot_batches
  SET status = 'completed', union_count = $4, finished_at = NOW()
  WHERE snap_at = $1;
  ```

---

### Phase 3：后端改造 Plan（PostgreSQL 查询层 + 服务端真分页 + 按小时变化 API）

> 改造策略：新建 PG 侧模块，保留原 MongoDB 模块不动，通过 `process.env.DB_DRIVER === 'pg'` 切换，确保随时可回滚。

- [ ] **3.1 新增 `src/config/database_pg.ts`**
  - 使用 `pg.Pool` 管理连接池（云托管免费层建议 `max: 5, idleTimeoutMillis: 30000`）；
  - 处理进程 `SIGINT/SIGTERM` 优雅关闭连接池；
  - 设置会话默认时区 `Asia/Shanghai`（确保日期函数与东八区一致）。
- [ ] **3.2 新增 `src/middleware/gzip.ts`**
  - 基于 Node 内置 `zlib.gzip`，对 `> 1KB` 的 JSON 响应自动启用 gzip 压缩（零新增依赖）。
- [ ] **3.3 新增 `src/services/pgRankService.ts`**（核心）
  - **`getLatestSnapshotMeta()`**：查 `snapshot_batches WHERE status = 'completed' ORDER BY snap_at DESC LIMIT 1`，耗时 < 1ms。
  - **`getRankBoardPage(params)`（真正数据库分页）**：
    - 支持周期：`total`（最新整点总榜）、`last_1h`（**新增：最近 1 小时增长排行**）、`today`（今日实时 = 最新整点 - 今日 `00:00`）、`daily`（昨日/任意单天）、`this_week`、`weekly`（上周）、`monthly`（本月）、`custom`（任意 N 天）；
    - 接收分页与筛选参数：`page`, `pageSize`, `sortBy`, `sortDir`, `search`, `minMembers`, `hideZero`, `trend`, `topLimit`, `unionIds`, `myUnionId`；
    - 通过 CTE + `ROW_NUMBER() OVER (...)` 先算出全局 `global_rank`，再在 SQL 外层应用筛选条件与 `LIMIT $pageSize OFFSET $offset`，保证「只看关注 / 搜索 / 过滤0增长」时名次不变；
    - 响应精简为：
      ```ts
      {
        meta,
        summary: { biggestRiser, biggestMemberGain, totalUnions },
        topThree: RankBoardItem[],      // 全局前 3（给领奖台）
        myUnionItem: RankBoardItem | null, // 我军单条（含真实 global_rank，用于顶部速览与置顶）
        items: RankBoardItem[],         // 当前页仅 25 条（每条带 global_rank）
        pagination: { page, pageSize, totalFilteredCount }
      }
      ```
    - 列表返回字段精简，剔除列表页不展示的 `dps / life / money / bs` 等字段。
  - **`getUnionDetail(unionId, days, hours)`**：
    - 近 `days` 天走势直接查 `union_daily_snapshots`（走 `idx_daily_union_date`）；
    - **按小时变化**直接查 `union_hourly_snapshots`（走 `idx_hourly_union_snap_at`，支持 `24h / 72h / 168h`，直接返回 `contribution, hourly_growth, total_rank, rank_change_1h, members_change_1h`！）；
    - 邻近上下名赶超预测直接查 `unions` 表相邻 `latest_rank ± 1` + 近 7 天日均。
  - **`searchUnions(keyword, limit)`**：直接走 `unions` 表的 `idx_unions_name_trgm` 与主键精确匹配。
- [ ] **3.4 新增 `src/services/pgChartDataService.ts`**
  - 仅保留两种分析标准：`按总贡献 (total)` 与 `按贡献增长 (growth)`；
  - `scale = 'hourly'`：直接查 `union_hourly_snapshots WHERE snap_at BETWEEN $1 AND $2`，增长模式直接读预计算的 `hourly_growth`（零实时差分与移位 bug！）；
  - `scale = 'daily'`：直接查 `union_daily_snapshots`，增长模式直接读 `daily_growth`（当天最新整点如有 `>0` 小时自动补上今日实时增长）；
  - `scale = 'weekly' | 'monthly'`：使用 PG 原生 `date_trunc('week'/'month', snap_date)` + `LAG()` 窗口函数一步出结果。
- [ ] **3.5 修改 `src/server.ts`**
  - 启动时根据 `DB_DRIVER` 连接 PG 或 MongoDB；
  - 挂载 `gzip` 中间件；
  - `/api/rank` 兼容旧调用（不传 `page` 时保持默认分页或全量兼容），传 `page/pageSize` 时走真分页；
  - `/api/export/rank` 保持按当前筛选条件导出 Excel。

---

### Phase 4：前端改造 Plan（对接服务端真分页 + 按小时变化展示）

- [ ] **4.1 `frontend/src/types/api.ts` & `frontend/src/api/client.ts`**
  - 扩展 `RankBoardItem` 增加 `global_rank?: number`；
  - 扩展 `FetchRankParams` 增加 `page / pageSize / sortBy / sortDir / search / hideZero / minMembers / trend / topLimit / unionIds / myUnionId`；
  - 新增 `period: 'last_1h'` 类型支持。
- [ ] **4.2 `frontend/src/components/leaderboard/LeaderboardPage.tsx`**
  - 移除前端本地全量 2000 条排序/过滤切片逻辑，改为受控服务端分页：
    - 点击「查询」重置 `page = 1` 并拉取第 1 页（25 条）；
    - 翻页、切换 `pageSize`、点击表头排序、切换「关注 / 过滤0增长 / 更多筛选」触发轻量分页请求（响应 < 10KB）；
    - 搜索框输入加 `300ms` 防抖；
    - 表格与手机端卡片直接使用后端返回的 `item.global_rank`，领奖台直接使用 `boardData.topThree`，我军速览条与置顶行直接使用 `boardData.myUnionItem`；
    - 「定位我军」直接向后端查我军所在页码或通过 `myUnionItem` 高亮置顶展示。
- [ ] **4.3 `frontend/src/components/leaderboard/LeaderboardControls.tsx`**
  - 在「贡献增长排名」的快捷周期中新增 **「近1小时」** 按钮（位于「今日实时」左侧），方便玩家随时查看过去 1 小时的实时冲榜变化。
- [ ] **4.4 `frontend/src/components/leaderboard/PosterModal.tsx`**
  - 打开弹窗或切换 `Top 10 / 20 / 30 / 50` 时，按需调用 `/api/rank?page=1&pageSize=${topN}` 拉取对应前 N 条生成战报 PNG（无需前端常驻 2000 条）。
- [ ] **4.5 `frontend/src/components/leaderboard/OvertakeCalculatorModal.tsx`**
  - 追赶方 / 目标方选择改用远程搜索 `/api/unions/search`（带防抖）+ `/api/unions/:id/detail` 获取精确总贡献与近 7 天日均速度。
- [ ] **4.6 `frontend/src/components/union/UnionDetailDrawer.tsx` & `ChartsPage.tsx`**
  - 军团档案抽屉里的「近 24 小时活跃分布」升级支持切换 **近 24 小时 / 近 72 小时 / 近 7 天**，同时展示每小时贡献增量与每小时总榜名次变化；
  - 数据趋势图快捷时段增加 **近 72 小时**，配合 `按小时` 尺度流畅查看跨天逐小时曲线。

---

## 四、核心 SQL 速查（按小时变化 & 任意 N 天分页）

### 1. 最近 1 小时增长排行（真分页，走覆盖索引）
```sql
WITH latest AS (
  SELECT snap_at FROM snapshot_batches
  WHERE status = 'completed'
  ORDER BY snap_at DESC LIMIT 1
),
ranked AS (
  SELECT
    h.union_id, u.name, h.contribution AS total_contribution,
    h.hourly_growth AS growth, h.total_rank AS today_rank,
    h.rank_change_1h AS rank_change, h.level, h.members_num,
    h.members_change_1h AS members_change,
    ROW_NUMBER() OVER (ORDER BY h.hourly_growth DESC NULLS LAST, h.total_rank ASC) AS global_rank
  FROM union_hourly_snapshots h
  JOIN latest l ON l.snap_at = h.snap_at
  JOIN unions u ON u.union_id = h.union_id
  WHERE h.hourly_growth IS NOT NULL
)
SELECT *, COUNT(*) OVER () AS total_filtered_count
FROM ranked
ORDER BY global_rank ASC
LIMIT $pageSize OFFSET ($page - 1) * $pageSize;
```

### 2. 单军 / 多军按小时变化曲线（自动跨午夜无缝查询）
```sql
SELECT
  h.union_id,
  u.name,
  to_char(h.snap_at AT TIME ZONE 'Asia/Shanghai', 'MM-DD HH24:00') AS label,
  h.contribution,
  h.hourly_growth,
  h.total_rank,
  h.rank_change_1h
FROM union_hourly_snapshots h
JOIN unions u ON u.union_id = h.union_id
WHERE h.union_id = ANY($unionIds)
  AND h.snap_at BETWEEN $startAt::timestamptz AND $endAt::timestamptz
ORDER BY h.snap_at ASC;
```

### 3. 任意 N 天增长排行 + 筛选 + 保留全局名次 + 真分页
```sql
WITH ranked AS (
  SELECT
    e.union_id,
    u.name,
    e.total_rank AS today_rank,
    (s.total_rank - e.total_rank) AS rank_change,
    e.contribution AS total_contribution,
    (e.contribution - s.contribution) AS growth,
    ROUND((e.contribution - s.contribution)::numeric / $days) AS daily_avg,
    e.level,
    e.members_num,
    (e.members_num - s.members_num) AS members_change,
    ROW_NUMBER() OVER (
      ORDER BY (e.contribution - s.contribution) DESC, e.total_rank ASC
    ) AS global_rank
  FROM union_daily_snapshots e
  JOIN union_daily_snapshots s
    ON s.union_id = e.union_id AND s.snap_date = $startDate
  JOIN unions u ON u.union_id = e.union_id
  WHERE e.snap_date = $endNextDate
)
SELECT *, COUNT(*) OVER () AS total_filtered_count
FROM ranked
WHERE ($onlyFavorites = FALSE OR union_id = ANY($favoriteIds))
  AND ($hideZero = FALSE OR growth > 0)
  AND ($keyword = '' OR name ILIKE '%' || $keyword || '%' OR union_id::text LIKE '%' || $keyword || '%')
ORDER BY global_rank ASC
LIMIT $pageSize OFFSET ($page - 1) * $pageSize;
```

---

## 五、上线验收与回滚清单

### 验收指标
- [ ] **数据一致性**：随机抽取昨日榜、上周榜、自定义 7 天榜与原 MongoDB 结果比对，Top 25 排名、总贡献、增长值完全一致；
- [ ] **按小时变化正确性**：核对跨午夜（`23:00 → 次日 00:00`）与日内整点的 `hourly_growth`、`rank_change_1h` 无断档、无偏移；
- [ ] **分页与全局名次**：勾选「只看关注」/「过滤0增长」/ 搜索时，展示名次仍为全服真实 `global_rank`；
- [ ] **网络体积与响应时间**：Chrome DevTools Network 确认 `/api/rank` 响应体积 `< 10KB`（gzip 后约 `2~3KB`），翻页响应 `< 50ms`。

### 回滚方案
- 若上线后发现任何异常，将 `.env` 中 `DB_DRIVER=pg` 改回 `DB_DRIVER=mongo` 并重启服务即可秒级切回原 MongoDB 逻辑（因为双写期间 MongoDB 数据保持同步）。
