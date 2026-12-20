-- 每个日期一次事务。stage 的时间由 Python 以北京时间生成。
ANALYZE stage;
CREATE TEMP TABLE bounds ON COMMIT DROP AS
SELECT min(snap_date) AS day, min(snap_date)::timestamptz AS lo,
       least(max(snap_date)::timestamptz + interval '23 hours', max(source_end)) AS hi
FROM stage;

-- 较老的快照仅延长首次出现日期，不回退军队当前状态。
INSERT INTO unions AS u (union_id,name,latest_rank,latest_contribution,latest_level,
    latest_members,latest_dps,latest_life,latest_money,latest_bs,
    first_seen_date,last_seen_date,last_seen_at)
SELECT DISTINCT ON (union_id) union_id,name,
    CASE WHEN snap_at=source_end AND NOT EXISTS (
        SELECT 1 FROM snapshot_batches WHERE snap_at > (SELECT hi FROM bounds)
          AND status='completed') THEN total_rank END,
    contribution,level,members_num,dps,life,money,bs,snap_date,snap_date,snap_at
FROM stage ORDER BY union_id,snap_at DESC
ON CONFLICT (union_id) DO UPDATE SET
    first_seen_date=least(u.first_seen_date,excluded.first_seen_date),
    name=excluded.name,latest_rank=excluded.latest_rank,
    latest_contribution=excluded.latest_contribution,latest_level=excluded.latest_level,
    latest_members=excluded.latest_members,latest_dps=excluded.latest_dps,
    latest_life=excluded.latest_life,latest_money=excluded.latest_money,
    latest_bs=excluded.latest_bs,last_seen_date=excluded.last_seen_date,
    last_seen_at=excluded.last_seen_at
WHERE u.last_seen_at<=excluded.last_seen_at;

UPDATE unions SET first_seen_date=(SELECT day FROM bounds)
WHERE first_seen_date>(SELECT day FROM bounds) AND union_id IN (SELECT union_id FROM stage);

DELETE FROM union_hourly_snapshots WHERE snap_at BETWEEN
    (SELECT lo FROM bounds) AND (SELECT hi FROM bounds);
DELETE FROM snapshot_batches WHERE snap_at BETWEEN
    (SELECT lo FROM bounds) AND (SELECT hi FROM bounds);
DELETE FROM union_daily_snapshots WHERE snap_date=(SELECT day FROM bounds);

-- 只匹配紧邻的前一小时，缺失时增长保持 NULL。
WITH prev AS (
    SELECT snap_at,union_id,contribution,total_rank,members_num FROM stage
    UNION ALL
    SELECT snap_at,union_id,contribution,total_rank,members_num FROM union_hourly_snapshots
    WHERE snap_at=(SELECT lo FROM bounds)-interval '1 hour'
)
INSERT INTO union_hourly_snapshots (snap_at,snap_date,snap_hour,union_id,contribution,
    total_rank,level,members_num,hourly_growth,rank_change_1h,members_change_1h)
SELECT s.snap_at,s.snap_date,s.snap_hour,s.union_id,s.contribution,s.total_rank,
    s.level,s.members_num,s.contribution-p.contribution,p.total_rank-s.total_rank,
    s.members_num-p.members_num
FROM stage s LEFT JOIN prev p ON p.union_id=s.union_id AND p.snap_at=s.snap_at-interval '1 hour'
ORDER BY s.snap_at,s.union_id;

INSERT INTO union_daily_snapshots (snap_date,union_id,contribution,total_rank,
    level,members_num,dps,life,money,bs,daily_growth,rank_change_1d,members_change_1d)
SELECT s.snap_date,s.union_id,s.contribution,s.total_rank,s.level,s.members_num,
    s.dps,s.life,s.money,s.bs,n.contribution-s.contribution,
    s.total_rank-n.total_rank,n.members_num-s.members_num
FROM stage s LEFT JOIN union_daily_snapshots n
    ON n.snap_date=(SELECT day+1 FROM bounds) AND n.union_id=s.union_id
WHERE s.snap_hour=0;

-- 倒序迁移：昨天 23 点到达后修正今天 00 点，断档或掉榜清空旧差值。
UPDATE union_hourly_snapshots h SET (hourly_growth,rank_change_1h,members_change_1h)=(
    SELECT h.contribution-p.contribution,p.total_rank-h.total_rank,h.members_num-p.members_num
    FROM stage p WHERE p.snap_hour=23 AND p.union_id=h.union_id)
WHERE h.snap_at=(SELECT lo FROM bounds)+interval '1 day'
  AND h.snap_at <= (SELECT source_end FROM stage LIMIT 1);

UPDATE union_daily_snapshots d SET (daily_growth,rank_change_1d,members_change_1d)=(
    SELECT n.contribution-d.contribution,d.total_rank-n.total_rank,n.members_num-d.members_num
    FROM stage n WHERE n.snap_hour=0 AND n.union_id=d.union_id)
WHERE d.snap_date=(SELECT day-1 FROM bounds);

INSERT INTO snapshot_batches(snap_at,snap_date,snap_hour,union_count,status,finished_at)
SELECT snap_at,snap_date,snap_hour,count(*),'completed',now()
FROM stage GROUP BY snap_at,snap_date,snap_hour;
