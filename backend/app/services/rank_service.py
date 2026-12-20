"""PostgreSQL 排行榜核心服务（asyncpg + 窗口函数真分页 + 按小时变化）。"""

from __future__ import annotations

import asyncio
import math
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta, timezone
from typing import Any

from app.cache import app_cache
from app.db import get_pool
from app.schemas import (
    BiggestMemberGain,
    BiggestRiser,
    LatestSnapshotMeta,
    PaginationInfo,
    RankBoardItem,
    RankBoardMeta,
    RankBoardResponse,
    RankBoardSummary,
    RankPeriod,
    TopGrowthUnion,
    UnionDailyPoint,
    UnionDetailResponse,
    UnionDetailStats,
    UnionHourlyPoint,
    UnionNeighborInfo,
    UnionNeighbors,
    UnionProfile,
    UnionSearchItem,
)

CST = timezone(timedelta(hours=8))

LIVE_CACHE_TTL_SEC = 300.0
HISTORICAL_CACHE_TTL_SEC = 3600.0
META_CACHE_TTL_SEC = 180.0

VALID_PERIODS: set[str] = {
    "total",
    "last_1h",
    "today",
    "daily",
    "this_week",
    "weekly",
    "monthly",
    "custom",
}

# 白名单映射，严禁拼接用户输入到 ORDER BY
_SORT_COLUMN_SQL: dict[str, str] = {
    "today_rank": "today_rank",
    "total_contribution": "total_contribution",
    "growth": "growth",
    "daily_avg": "daily_avg",
    "growth_rate": "growth_rate",
    "per_member_growth": "per_member_growth",
    "per_member_total": "per_member_total",
    "rank_change": "rank_change",
    "members_num": "members_num",
    "members_change": "members_change",
    "level": "level",
}


def cst_today() -> date:
    return datetime.now(CST).date()


def parse_date(val: str | None) -> date | None:
    if not val:
        return None
    try:
        return date.fromisoformat(val)
    except ValueError:
        return None


def parse_month(val: str | None) -> tuple[int, int] | None:
    if not val or len(val) != 7 or val[4] != "-":
        return None
    try:
        y = int(val[:4])
        m = int(val[5:7])
        if 1 <= m <= 12:
            return y, m
    except ValueError:
        return None
    return None


def to_cst_dt(d: date, hour: int) -> datetime:
    return datetime(d.year, d.month, d.day, hour, 0, 0, tzinfo=CST)


def fmt_point(d: date, hour: int) -> str:
    return f"{d.isoformat()} {hour:02d}:00"


def week_bounds(d: date) -> tuple[date, date, date]:
    monday = d - timedelta(days=d.weekday())
    sunday = monday + timedelta(days=6)
    next_monday = monday + timedelta(days=7)
    return monday, sunday, next_monday


def month_bounds(year: int, month: int) -> tuple[date, date, date]:
    first_day = date(year, month, 1)
    if month == 12:
        next_first = date(year + 1, 1, 1)
    else:
        next_first = date(year, month + 1, 1)
    last_day = next_first - timedelta(days=1)
    return first_day, last_day, next_first


@dataclass(frozen=True)
class ResolvedWindow:
    period: RankPeriod
    start_date: date
    start_hour: int
    end_date: date
    end_hour: int
    day_count: float
    date_range: str
    include_new: bool
    is_historical: bool
    min_date: str
    max_date: str
    latest_hour: int


@dataclass(frozen=True)
class RankPageQuery:
    period: RankPeriod = "this_week"
    target_date: str | None = None
    month: str | None = None
    start_date: str | None = None
    end_date: str | None = None
    include_new: bool = False
    refresh: bool = False
    page: int = 1
    page_size: int = 25
    sort_by: str | None = None
    sort_dir: str = "desc"
    search: str = ""
    min_members: int = 0
    hide_zero: bool = False
    trend: str = "all"
    top_limit: int = 0
    union_ids: tuple[int, ...] = ()
    my_union_id: int | None = None


def _row_to_board_item(row: Any) -> RankBoardItem:
    return RankBoardItem(
        unionId=int(row["union_id"]),
        name=str(row["name"]),
        global_rank=int(row["global_rank"]) if row["global_rank"] is not None else None,
        growth_rank=int(row["growth_rank"]) if row["growth_rank"] is not None else None,
        today_rank=int(row["today_rank"]),
        prev_rank=int(row["prev_rank"]) if row["prev_rank"] is not None else None,
        rank_change=int(row["rank_change"]) if row["rank_change"] is not None else None,
        is_new=bool(row["is_new"]),
        total_contribution=int(row["total_contribution"]),
        prev_contribution=(
            int(row["prev_contribution"]) if row["prev_contribution"] is not None else None
        ),
        growth=int(row["growth"]) if row["growth"] is not None else None,
        daily_avg=int(row["daily_avg"]) if row["daily_avg"] is not None else None,
        growth_rate=float(row["growth_rate"]) if row["growth_rate"] is not None else None,
        per_member_growth=(
            int(row["per_member_growth"]) if row["per_member_growth"] is not None else None
        ),
        per_member_total=int(row["per_member_total"] or 0),
        level=int(row["level"] or 0),
        level_change=int(row["level_change"]) if row["level_change"] is not None else None,
        members_num=int(row["members_num"] or 0),
        members_change=(
            int(row["members_change"]) if row["members_change"] is not None else None
        ),
        gap_to_prev_total=int(row["gap_to_prev_total"] or 0),
        overtake_days=int(row["overtake_days"]) if row["overtake_days"] is not None else None,
    )


def _snapshot_cte_sql(
    alias: str,
    snap_date: date,
    snap_hour: int,
    params: list[Any],
) -> str:
    """
    hour == 0 时优先查轻量日零点表 union_daily_snapshots，缺失时回退小时表；
    hour > 0 时直接按主键查 union_hourly_snapshots。
    动态分配占位符，确保不存在未被 SQL 引用的冗余参数。
    """
    if snap_hour == 0:
        params.append(snap_date)
        date_param = f"${len(params)}::date"
        params.append(to_cst_dt(snap_date, 0))
        at_param = f"${len(params)}::timestamptz"
        return f"""
        {alias} AS (
            SELECT union_id, contribution, total_rank, level, members_num
            FROM union_daily_snapshots
            WHERE snap_date = {date_param}
            UNION ALL
            SELECT h.union_id, h.contribution, h.total_rank, h.level, h.members_num
            FROM union_hourly_snapshots h
            WHERE h.snap_at = {at_param}
              AND NOT EXISTS (
                  SELECT 1 FROM union_daily_snapshots d WHERE d.snap_date = {date_param} LIMIT 1
              )
        )
        """
    params.append(to_cst_dt(snap_date, snap_hour))
    at_param = f"${len(params)}::timestamptz"
    return f"""
        {alias} AS (
            SELECT union_id, contribution, total_rank, level, members_num
            FROM union_hourly_snapshots
            WHERE snap_at = {at_param}
        )
    """


def _build_ranked_cte(
    window: ResolvedWindow,
    effective_sort_by: str,
    effective_sort_dir: str,
) -> tuple[str, list[Any]]:
    """
    构建计算全服真实 global_rank / growth_rank / overtake_days 的 PostgreSQL CTE。
    """
    params: list[Any] = []
    end_cte = _snapshot_cte_sql("end_snap", window.end_date, window.end_hour, params)
    start_cte = _snapshot_cte_sql("start_snap", window.start_date, window.start_hour, params)
    effective_days = max(1.0, window.day_count)
    params.append(effective_days)
    days_param = f"${len(params)}"

    join_type = "LEFT JOIN" if window.include_new else "INNER JOIN"
    sort_col_sql = _SORT_COLUMN_SQL.get(effective_sort_by, "growth")
    dir_sql = "ASC" if effective_sort_dir == "asc" else "DESC"

    cte_sql = f"""
    WITH
    {end_cte},
    {start_cte},
    joined AS (
        SELECT
            e.union_id,
            u.name,
            e.total_rank AS today_rank,
            s.total_rank AS prev_rank,
            CASE WHEN s.union_id IS NULL THEN NULL ELSE (s.total_rank - e.total_rank) END AS rank_change,
            (s.union_id IS NULL) AS is_new,
            e.contribution AS total_contribution,
            s.contribution AS prev_contribution,
            CASE WHEN s.union_id IS NULL THEN NULL ELSE (e.contribution - s.contribution) END AS growth,
            CASE WHEN s.union_id IS NULL THEN NULL ELSE ROUND((e.contribution - s.contribution)::numeric / {days_param})::bigint END AS daily_avg,
            CASE
                WHEN s.union_id IS NOT NULL AND s.contribution > 0
                THEN ROUND(((e.contribution - s.contribution)::numeric / s.contribution) * 100, 2)::double precision
                ELSE NULL
            END AS growth_rate,
            CASE
                WHEN s.union_id IS NOT NULL AND e.members_num > 0
                THEN ROUND((e.contribution - s.contribution)::numeric / e.members_num)::bigint
                ELSE NULL
            END AS per_member_growth,
            CASE
                WHEN e.members_num > 0 THEN ROUND(e.contribution::numeric / e.members_num)::bigint
                ELSE 0::bigint
            END AS per_member_total,
            e.level,
            CASE WHEN s.union_id IS NULL THEN NULL ELSE (e.level - s.level) END AS level_change,
            e.members_num,
            CASE WHEN s.union_id IS NULL THEN NULL ELSE (e.members_num - s.members_num) END AS members_change
        FROM end_snap e
        {join_type} start_snap s ON s.union_id = e.union_id
        JOIN unions u ON u.union_id = e.union_id
    ),
    with_gap AS (
        SELECT
            j.*,
            GREATEST(
                0::bigint,
                COALESCE(LAG(j.total_contribution) OVER (ORDER BY j.today_rank ASC) - j.total_contribution, 0::bigint)
            ) AS gap_to_prev_total,
            LAG(j.daily_avg) OVER (ORDER BY j.today_rank ASC) AS prev_daily_avg
        FROM joined j
    ),
    enriched AS (
        SELECT
            w.union_id,
            w.name,
            w.today_rank,
            w.prev_rank,
            w.rank_change,
            w.is_new,
            w.total_contribution,
            w.prev_contribution,
            w.growth,
            w.daily_avg,
            w.growth_rate,
            w.per_member_growth,
            w.per_member_total,
            w.level,
            w.level_change,
            w.members_num,
            w.members_change,
            w.gap_to_prev_total,
            CASE
                WHEN w.today_rank > 1
                 AND w.daily_avg IS NOT NULL
                 AND w.prev_daily_avg IS NOT NULL
                 AND (w.daily_avg - w.prev_daily_avg) > 0
                 AND w.gap_to_prev_total > 0
                THEN CEIL(w.gap_to_prev_total::numeric / (w.daily_avg - w.prev_daily_avg))::int
                ELSE NULL
            END AS overtake_days
        FROM with_gap w
    ),
    ranked AS (
        SELECT
            en.*,
            CASE
                WHEN en.growth IS NOT NULL
                THEN ROW_NUMBER() OVER (ORDER BY en.growth DESC NULLS LAST, en.today_rank ASC)::int
                ELSE NULL
            END AS growth_rank,
            ROW_NUMBER() OVER (ORDER BY {sort_col_sql} {dir_sql} NULLS LAST, en.today_rank ASC)::int AS global_rank
        FROM enriched en
    )
    """

    return cte_sql, params


class RankService:
    """PostgreSQL 原生排行榜、单军档案与搜索服务。"""

    @staticmethod
    async def get_latest_snapshot_meta(force_refresh: bool = False) -> LatestSnapshotMeta:
        cache_key = "pg:rank:latest_meta"
        if not force_refresh:
            hit = app_cache.get(cache_key)
            if hit is not None:
                return hit[0]  # type: ignore[return-value]

        pool = get_pool()
        async with pool.acquire() as conn:
            batch_row = await conn.fetchrow(
                """
                SELECT snap_date, snap_hour
                FROM snapshot_batches
                WHERE status = 'completed'
                ORDER BY snap_at DESC
                LIMIT 1
                """
            )
            min_row = await conn.fetchrow(
                """
                SELECT
                    COALESCE(
                        (SELECT MIN(snap_date) FROM union_daily_snapshots),
                        (SELECT MIN(snap_date) FROM union_hourly_snapshots)
                    ) AS min_date,
                    (SELECT MAX(snap_date) FROM union_daily_snapshots) AS max_daily_date
                """
            )

        if batch_row:
            max_date = batch_row["snap_date"]
            latest_hour = int(batch_row["snap_hour"])
        elif min_row and min_row["max_daily_date"]:
            max_date = min_row["max_daily_date"]
            latest_hour = 0
        else:
            fallback = cst_today().isoformat()
            return LatestSnapshotMeta(minDate=fallback, maxDate=fallback, latestHour=0)

        min_date = min_row["min_date"] if (min_row and min_row["min_date"]) else max_date
        meta = LatestSnapshotMeta(
            minDate=min_date.isoformat(),
            maxDate=max_date.isoformat(),
            latestHour=latest_hour,
        )
        app_cache.set(cache_key, meta, META_CACHE_TTL_SEC)
        return meta

    @staticmethod
    async def resolve_window(q: RankPageQuery) -> ResolvedWindow:
        latest_meta = await RankService.get_latest_snapshot_meta(q.refresh)
        min_d = date.fromisoformat(latest_meta.minDate)
        max_d = date.fromisoformat(latest_meta.maxDate)
        latest_hour = latest_meta.latestHour

        start_d: date
        start_h = 0
        end_d: date
        end_h = 0
        day_count = 1.0
        include_new = q.include_new
        is_historical = False

        if q.period == "total":
            include_new = True
            end_d, end_h = max_d, latest_hour
            if latest_hour > 0:
                start_d, start_h = max_d, 0
                day_count = max(latest_hour / 24.0, 1.0 / 24.0)
            else:
                start_d, start_h = max_d - timedelta(days=1), 0
                day_count = 1.0
            date_range = f"{max_d.isoformat()} {latest_hour:02d}:00 总贡献榜"

        elif q.period == "last_1h":
            end_dt = to_cst_dt(max_d, latest_hour)
            start_dt = end_dt - timedelta(hours=1)
            start_d, start_h = start_dt.date(), start_dt.hour
            end_d, end_h = max_d, latest_hour
            day_count = 1.0 / 24.0
            date_range = f"{fmt_point(start_d, start_h)} ~ {fmt_point(end_d, end_h)} (近1小时)"

        elif q.period == "today":
            if latest_hour > 0:
                start_d, start_h = max_d, 0
                end_d, end_h = max_d, latest_hour
                day_count = max(latest_hour / 24.0, 1.0 / 24.0)
                date_range = f"{max_d.isoformat()} 00:00 ~ {latest_hour:02d}:00 (今日增长)"
            else:
                start_d, start_h = max_d - timedelta(days=1), 0
                end_d, end_h = max_d, 0
                day_count = 1.0
                date_range = f"{start_d.isoformat()} (刚结算日贡)"

        elif q.period == "daily":
            target = parse_date(q.target_date) or (max_d - timedelta(days=1))
            start_d, start_h = target, 0
            if target >= max_d:
                end_d, end_h = max_d, latest_hour
                day_count = max(latest_hour / 24.0, 1.0 / 24.0)
                date_range = f"{target.isoformat()} 00:00 ~ {latest_hour:02d}:00"
            else:
                end_d, end_h = target + timedelta(days=1), 0
                day_count = 1.0
                is_historical = True
                date_range = target.isoformat()

        elif q.period == "this_week":
            monday, _, _ = week_bounds(max_d)
            start_d = max(monday, min_d)
            start_h = 0
            end_d, end_h = max_d, latest_hour
            day_count = max(1.0 / 24.0, (end_d - start_d).days + end_h / 24.0)
            date_range = f"{start_d.isoformat()} ~ {max_d.isoformat()} {latest_hour:02d}:00"

        elif q.period == "weekly":
            ref = parse_date(q.target_date) or (max_d - timedelta(days=7))
            monday, sunday, next_monday = week_bounds(ref)
            start_d = max(monday, min_d)
            start_h = 0
            if next_monday > max_d:
                end_d, end_h = max_d, latest_hour
                day_count = max(1.0 / 24.0, (end_d - start_d).days + end_h / 24.0)
                date_range = f"{start_d.isoformat()} 00:00 ~ {max_d.isoformat()} {latest_hour:02d}:00"
            else:
                end_d, end_h = next_monday, 0
                day_count = max(1.0, float((end_d - start_d).days))
                is_historical = True
                date_range = f"{start_d.isoformat()} ~ {sunday.isoformat()}"

        elif q.period == "monthly":
            parsed_m = parse_month(q.month) or (max_d.year, max_d.month)
            first_day, last_day, next_first = month_bounds(*parsed_m)
            start_d = max(first_day, min_d)
            start_h = 0
            ym = f"{parsed_m[0]}-{parsed_m[1]:02d}"
            if next_first > max_d:
                end_d, end_h = max_d, latest_hour
                day_count = max(1.0 / 24.0, (end_d - start_d).days + end_h / 24.0)
                date_range = f"{ym} ({start_d.isoformat()} 00:00 ~ {max_d.isoformat()} {latest_hour:02d}:00)"
            else:
                end_d, end_h = next_first, 0
                day_count = max(1.0, float((end_d - start_d).days))
                is_historical = True
                date_range = f"{ym} ({start_d.isoformat()} ~ {last_day.isoformat()})"

        elif q.period == "custom":
            sd = parse_date(q.start_date)
            ed = parse_date(q.end_date)
            if not sd or not ed:
                raise ValueError("自定义区间排行榜需要提供有效的 startDate 和 endDate (YYYY-MM-DD)")
            if sd > ed:
                raise ValueError("开始日期不能晚于结束日期")
            start_d, start_h = sd, 0
            next_day = ed + timedelta(days=1)
            if sd == max_d and ed == max_d and latest_hour == 0:
                start_d, start_h = max_d - timedelta(days=1), 0
                end_d, end_h = max_d, 0
                day_count = 1.0
                date_range = f"{start_d.isoformat()} (刚结算日贡)"
            elif next_day > max_d:
                end_d, end_h = max_d, latest_hour
                day_count = max(1.0 / 24.0, (end_d - start_d).days + end_h / 24.0)
                date_range = (
                    f"{sd.isoformat()} 00:00 ~ {latest_hour:02d}:00"
                    if sd == ed
                    else f"{sd.isoformat()} ~ {ed.isoformat()}"
                )
            else:
                end_d, end_h = next_day, 0
                day_count = max(1.0, float((end_d - start_d).days))
                is_historical = True
                date_range = sd.isoformat() if sd == ed else f"{sd.isoformat()} ~ {ed.isoformat()}"
        else:
            raise ValueError(f"不支持的排行榜周期类型: {q.period}")

        return ResolvedWindow(
            period=q.period,
            start_date=start_d,
            start_hour=start_h,
            end_date=end_d,
            end_hour=end_h,
            day_count=day_count,
            date_range=date_range,
            include_new=include_new,
            is_historical=is_historical,
            min_date=latest_meta.minDate,
            max_date=latest_meta.maxDate,
            latest_hour=latest_hour,
        )

    @staticmethod
    async def get_rank_board_page(q: RankPageQuery) -> RankBoardResponse:
        window = await RankService.resolve_window(q)
        effective_sort_by = (
            q.sort_by
            if (q.sort_by and q.sort_by in _SORT_COLUMN_SQL)
            else ("total_contribution" if window.period == "total" else "growth")
        )
        effective_sort_dir = "asc" if q.sort_dir == "asc" else "desc"
        safe_page = max(1, q.page)
        safe_page_size = max(1, min(200, q.page_size)) if q.page_size > 0 else 2000

        # 1. 榜单头部公共元数据（topThree / summary / primaryMax）走轻量缓存
        header_cache_key = (
            f"pg:rank:hdr:{window.period}:{window.start_date}:{window.start_hour}:"
            f"{window.end_date}:{window.end_hour}:{int(window.include_new)}:"
            f"{effective_sort_by}:{effective_sort_dir}"
        )
        header_hit = None if q.refresh else app_cache.get(header_cache_key)

        cte_sql, base_params = _build_ranked_cte(window, effective_sort_by, effective_sort_dir)

        # 构建过滤 WHERE 子句（仅在保留 global_rank 之后的外层应用）
        where_clauses: list[str] = []
        filter_params: list[Any] = list(base_params)

        def add_param(value: Any) -> str:
            filter_params.append(value)
            return f"${len(filter_params)}"

        if q.min_members > 0:
            where_clauses.append(f"members_num >= {add_param(q.min_members)}")
        if q.hide_zero:
            where_clauses.append("COALESCE(growth, 0) > 0")
        if q.trend == "up":
            where_clauses.append("COALESCE(rank_change, 0) > 0")
        elif q.trend == "down":
            where_clauses.append("COALESCE(rank_change, 0) < 0")
        if q.union_ids:
            where_clauses.append(f"union_id = ANY({add_param(list(q.union_ids))}::int[])")
        if q.top_limit > 0:
            where_clauses.append(f"global_rank <= {add_param(q.top_limit)}")
        keyword = q.search.strip()
        if keyword:
            like_param = add_param(f"%{keyword}%")
            where_clauses.append(f"(name ILIKE {like_param} OR union_id::text LIKE {like_param})")

        where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

        offset = (safe_page - 1) * safe_page_size
        limit_param = add_param(safe_page_size)
        offset_param = add_param(offset)

        page_sql = f"""
        {cte_sql}
        SELECT *, COUNT(*) OVER ()::int AS total_filtered_count
        FROM ranked
        {where_sql}
        ORDER BY global_rank ASC
        LIMIT {limit_param} OFFSET {offset_param}
        """

        pool = get_pool()

        async def _fetch_page() -> list[Any]:
            async with pool.acquire() as conn:
                return await conn.fetch(page_sql, *filter_params)

        async def _fetch_header() -> tuple[list[RankBoardItem], RankBoardSummary, int, float]:
            if header_hit is not None:
                val, cached_at = header_hit
                top3, summ, pmax = val  # type: ignore[misc]
                return top3, summ, pmax, cached_at

            primary_expr = (
                "total_contribution" if window.period == "total" else "GREATEST(0::bigint, COALESCE(growth, 0::bigint))"
            )
            top3_sql = f"{cte_sql} SELECT * FROM ranked ORDER BY global_rank ASC LIMIT 3"
            summary_sql = f"""
            {cte_sql}
            SELECT
                COUNT(*)::int AS total_unions,
                COUNT(*) FILTER (WHERE is_new)::int AS new_entrants_count,
                COALESCE(MAX({primary_expr}), 1)::bigint AS primary_max
            FROM ranked
            """
            riser_sql = f"""
            {cte_sql}
            SELECT union_id, name, rank_change, today_rank
            FROM ranked
            WHERE rank_change IS NOT NULL AND rank_change > 0
            ORDER BY rank_change DESC, today_rank ASC
            LIMIT 1
            """
            member_sql = f"""
            {cte_sql}
            SELECT union_id, name, members_change, members_num
            FROM ranked
            WHERE members_change IS NOT NULL AND members_change > 0
            ORDER BY members_change DESC, today_rank ASC
            LIMIT 1
            """
            top_growth_sql = f"""
            {cte_sql}
            SELECT union_id, name, growth
            FROM ranked
            WHERE growth IS NOT NULL
            ORDER BY growth DESC, today_rank ASC
            LIMIT 1
            """

            async with pool.acquire() as conn:
                top3_rows = await conn.fetch(top3_sql, *base_params)
                sum_row = await conn.fetchrow(summary_sql, *base_params)
                riser_row = await conn.fetchrow(riser_sql, *base_params)
                member_row = await conn.fetchrow(member_sql, *base_params)
                top_growth_row = await conn.fetchrow(top_growth_sql, *base_params)

            top3 = [_row_to_board_item(r) for r in top3_rows]
            primary_max = max(1, int(sum_row["primary_max"] or 1)) if sum_row else 1
            summary = RankBoardSummary(
                totalUnions=int(sum_row["total_unions"] or 0) if sum_row else 0,
                newEntrantsCount=int(sum_row["new_entrants_count"] or 0) if sum_row else 0,
                topGrowthUnion=(
                    TopGrowthUnion(
                        unionId=int(top_growth_row["union_id"]),
                        name=str(top_growth_row["name"]),
                        growth=int(top_growth_row["growth"]),
                    )
                    if top_growth_row
                    else None
                ),
                biggestRiser=(
                    BiggestRiser(
                        unionId=int(riser_row["union_id"]),
                        name=str(riser_row["name"]),
                        rank_change=int(riser_row["rank_change"]),
                        today_rank=int(riser_row["today_rank"]),
                    )
                    if riser_row
                    else None
                ),
                biggestMemberGain=(
                    BiggestMemberGain(
                        unionId=int(member_row["union_id"]),
                        name=str(member_row["name"]),
                        members_change=int(member_row["members_change"]),
                        members_num=int(member_row["members_num"]),
                    )
                    if member_row
                    else None
                ),
            )
            ttl = HISTORICAL_CACHE_TTL_SEC if window.is_historical else LIVE_CACHE_TTL_SEC
            cached_at = app_cache.set(header_cache_key, (top3, summary, primary_max), ttl)
            return top3, summary, primary_max, cached_at

        async def _fetch_my_union() -> tuple[RankBoardItem | None, int | None]:
            if not q.my_union_id:
                return None, None
            my_params = [*base_params, q.my_union_id]
            my_sql = f"{cte_sql} SELECT * FROM ranked WHERE union_id = ${len(my_params)} LIMIT 1"

            # 同时定位我军在当前筛选条件下的 0-based 序号（用于“定位”跳页）
            loc_params = list(filter_params[:-2])  # 去掉 limit / offset
            loc_params.append(q.my_union_id)
            loc_sql = f"""
            {cte_sql},
            filtered AS (
                SELECT union_id, ROW_NUMBER() OVER (ORDER BY global_rank ASC)::int - 1 AS filtered_idx
                FROM ranked
                {where_sql}
            )
            SELECT filtered_idx FROM filtered WHERE union_id = ${len(loc_params)} LIMIT 1
            """
            async with pool.acquire() as conn:
                my_row = await conn.fetchrow(my_sql, *my_params)
                loc_row = await conn.fetchrow(loc_sql, *loc_params)
            item = _row_to_board_item(my_row) if my_row else None
            idx = int(loc_row["filtered_idx"]) if loc_row else None
            return item, idx

        page_rows, (top3, summary, primary_max, cached_at), (my_item, my_idx) = (
            await asyncio.gather(_fetch_page(), _fetch_header(), _fetch_my_union())
        )

        items = [_row_to_board_item(r) for r in page_rows]
        if page_rows:
            total_filtered = int(page_rows[0]["total_filtered_count"])
        elif safe_page == 1:
            total_filtered = 0
        else:
            # 页码越界时补查筛选总数
            cnt_params = list(filter_params[:-2])
            cnt_sql = f"{cte_sql} SELECT COUNT(*)::int AS cnt FROM ranked {where_sql}"
            async with pool.acquire() as conn:
                cnt_row = await conn.fetchrow(cnt_sql, *cnt_params)
            total_filtered = int(cnt_row["cnt"] or 0) if cnt_row else 0

        total_pages = max(1, math.ceil(total_filtered / safe_page_size)) if safe_page_size > 0 else 1

        meta = RankBoardMeta(
            period=window.period,
            dateRange=window.date_range,
            startPoint=fmt_point(window.start_date, window.start_hour),
            endPoint=fmt_point(window.end_date, window.end_hour),
            dayCount=round(window.day_count, 2),
            minDate=window.min_date,
            maxDate=window.max_date,
            latestHour=window.latest_hour,
            cached=header_hit is not None,
            cachedAt=datetime.fromtimestamp(cached_at, tz=UTC).isoformat(),
        )

        return RankBoardResponse(
            meta=meta,
            summary=summary,
            topThree=top3,
            primaryMax=primary_max,
            myUnionItem=my_item,
            myUnionFilteredIndex=my_idx,
            pagination=PaginationInfo(
                page=safe_page,
                pageSize=safe_page_size,
                totalFilteredCount=total_filtered,
                totalPages=total_pages,
            ),
            items=items,
        )

    @staticmethod
    async def get_export_items(q: RankPageQuery) -> tuple[ResolvedWindow, list[RankBoardItem]]:
        """供 Excel 导出复用的筛选全量查询（复用同一套 SQL 排序与过滤条件）。"""
        window = await RankService.resolve_window(q)
        effective_sort_by = (
            q.sort_by
            if (q.sort_by and q.sort_by in _SORT_COLUMN_SQL)
            else ("total_contribution" if window.period == "total" else "growth")
        )
        effective_sort_dir = "asc" if q.sort_dir == "asc" else "desc"
        cte_sql, params = _build_ranked_cte(window, effective_sort_by, effective_sort_dir)

        where_clauses: list[str] = []

        def add_param(value: Any) -> str:
            params.append(value)
            return f"${len(params)}"

        if q.min_members > 0:
            where_clauses.append(f"members_num >= {add_param(q.min_members)}")
        if q.hide_zero:
            where_clauses.append("COALESCE(growth, 0) > 0")
        if q.trend == "up":
            where_clauses.append("COALESCE(rank_change, 0) > 0")
        elif q.trend == "down":
            where_clauses.append("COALESCE(rank_change, 0) < 0")
        if q.union_ids:
            where_clauses.append(f"union_id = ANY({add_param(list(q.union_ids))}::int[])")
        keyword = q.search.strip()
        if keyword:
            like_param = add_param(f"%{keyword}%")
            where_clauses.append(f"(name ILIKE {like_param} OR union_id::text LIKE {like_param})")

        where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""
        limit_sql = f"LIMIT {add_param(q.top_limit)}" if q.top_limit > 0 else ""

        sql = f"{cte_sql} SELECT * FROM ranked {where_sql} ORDER BY global_rank ASC {limit_sql}"
        pool = get_pool()
        async with pool.acquire() as conn:
            rows = await conn.fetch(sql, *params)
        return window, [_row_to_board_item(r) for r in rows]

    @staticmethod
    async def search_unions(keyword: str, limit: int = 20) -> list[UnionSearchItem]:
        q = keyword.strip()
        if not q:
            return []
        safe_limit = max(1, min(50, limit))
        is_num = q.isdigit()
        exact_id = int(q) if is_num else -1
        like_pat = f"%{q}%"

        pool = get_pool()
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                """
                SELECT union_id, name, latest_rank, latest_contribution, latest_level, latest_members
                FROM unions
                WHERE name ILIKE $1 OR union_id::text LIKE $1
                ORDER BY
                    (CASE WHEN union_id = $2 THEN 0 ELSE 1 END) ASC,
                    latest_rank ASC NULLS LAST,
                    latest_contribution DESC
                LIMIT $3
                """,
                like_pat,
                exact_id,
                safe_limit,
            )

        return [
            UnionSearchItem(
                unionId=int(r["union_id"]),
                name=str(r["name"]),
                today_rank=int(r["latest_rank"]) if r["latest_rank"] is not None else None,
                total_contribution=int(r["latest_contribution"] or 0),
                level=int(r["latest_level"] or 0),
                members_num=int(r["latest_members"] or 0),
            )
            for r in rows
        ]

    @staticmethod
    async def _hourly_rows(conn: Any, union_id: int, hours: int) -> list[Any]:
        return await conn.fetch(
            """
            SELECT snap_at, snap_date, snap_hour, contribution, hourly_growth, total_rank, rank_change_1h
            FROM union_hourly_snapshots
            WHERE union_id = $1
            ORDER BY snap_at DESC
            LIMIT $2
            """,
            union_id,
            hours + 1,
        )

    @staticmethod
    def _hourly_points(hourly_rows: list[Any], safe_hours: int) -> list[UnionHourlyPoint]:
        hourly_chron = list(reversed(hourly_rows))
        hourly_activity: list[UnionHourlyPoint] = []
        for idx, r in enumerate(hourly_chron):
            if idx == 0 and len(hourly_chron) > safe_hours:
                continue
            h_growth = int(r["hourly_growth"]) if r["hourly_growth"] is not None else None
            if h_growth is None and idx > 0:
                prev_r = hourly_chron[idx - 1]
                if (r["snap_at"] - prev_r["snap_at"]).total_seconds() == 3600:
                    h_growth = max(0, int(r["contribution"]) - int(prev_r["contribution"]))
            d_str = r["snap_date"].isoformat()
            h_num = int(r["snap_hour"])
            lbl = f"{d_str[5:]} {h_num:02d}:00" if safe_hours > 24 else f"{h_num:02d}:00"
            hourly_activity.append(
                UnionHourlyPoint(
                    label=lbl,
                    date=d_str,
                    hour=h_num,
                    contribution=int(r["contribution"]),
                    growth=h_growth if (h_growth is None or h_growth >= 0) else 0,
                    total_rank=int(r["total_rank"]) if r["total_rank"] is not None else None,
                    rank_change=(
                        int(r["rank_change_1h"]) if r["rank_change_1h"] is not None else None
                    ),
                )
            )
        return hourly_activity

    @staticmethod
    async def get_union_hourly(union_id: int, hours: int) -> list[UnionHourlyPoint]:
        key = f"pg:union:hourly:{union_id}:{hours}"
        hit = app_cache.get(key)
        if hit is not None:
            return hit[0]  # type: ignore[return-value]
        async with get_pool().acquire() as conn:
            rows = await RankService._hourly_rows(conn, union_id, hours)
        points = RankService._hourly_points(rows, hours)
        app_cache.set(key, points, LIVE_CACHE_TTL_SEC)
        return points

    @staticmethod
    async def get_union_detail(
        union_id: int,
        days: int = 30,
        hours: int = 24,
    ) -> UnionDetailResponse | None:
        safe_days = max(7, min(90, days))
        safe_hours = max(12, min(168, hours))
        cache_key = f"pg:union:detail:{union_id}:{safe_days}:{safe_hours}"
        hit = app_cache.get(cache_key)
        if hit is not None:
            return hit[0]  # type: ignore[return-value]

        latest_meta = await RankService.get_latest_snapshot_meta()
        max_d = date.fromisoformat(latest_meta.maxDate)
        latest_hour = latest_meta.latestHour
        start_d = max_d - timedelta(days=safe_days)

        pool = get_pool()
        async with pool.acquire() as conn:
            union_row = await conn.fetchrow(
                """
                SELECT union_id, name, latest_rank, latest_contribution, latest_level,
                       latest_members, latest_dps, latest_life, latest_money, latest_bs
                FROM unions
                WHERE union_id = $1
                """,
                union_id,
            )
            if not union_row:
                return None

            daily_rows = await conn.fetch(
                """
                SELECT snap_date, contribution, daily_growth, level, members_num, dps, life, money, bs
                FROM union_daily_snapshots
                WHERE union_id = $1 AND snap_date >= $2 AND snap_date <= $3
                ORDER BY snap_date ASC
                """,
                union_id,
                start_d,
                max_d,
            )

            hourly_rows = await RankService._hourly_rows(conn, union_id, safe_hours)

            current_rank = (
                int(union_row["latest_rank"]) if union_row["latest_rank"] is not None else None
            )
            above_row = None
            below_row = None
            if current_rank is not None:
                if current_rank > 1:
                    above_row = await conn.fetchrow(
                        """
                        SELECT union_id, name, latest_rank, latest_contribution
                        FROM unions
                        WHERE latest_rank = $1
                        LIMIT 1
                        """,
                        current_rank - 1,
                    )
                below_row = await conn.fetchrow(
                    """
                    SELECT union_id, name, latest_rank, latest_contribution
                    FROM unions
                    WHERE latest_rank = $1
                    LIMIT 1
                    """,
                    current_rank + 1,
                )

            neighbor_ids = [
                int(r["union_id"]) for r in (above_row, below_row) if r is not None
            ]
            neighbor_avg_map: dict[int, int] = {}
            if neighbor_ids:
                seven_ago = max_d - timedelta(days=7)
                n_rows = await conn.fetch(
                    """
                    SELECT
                        e.union_id,
                        ROUND((e.contribution - s.contribution)::numeric / 7)::bigint AS avg7d
                    FROM union_daily_snapshots e
                    JOIN union_daily_snapshots s
                      ON s.union_id = e.union_id AND s.snap_date = $2
                    WHERE e.snap_date = $3 AND e.union_id = ANY($1::int[])
                    """,
                    neighbor_ids,
                    seven_ago,
                    max_d,
                )
                for nr in n_rows:
                    neighbor_avg_map[int(nr["union_id"])] = int(nr["avg7d"] or 0)

        # 1. 构建每日趋势（优先使用预填 daily_growth，缺失时相邻日差分，今日如有 >0 小时补实时增长）
        latest_hourly_map = {r["snap_date"]: r for r in hourly_rows}
        recent_daily: list[UnionDailyPoint] = []
        for idx, r in enumerate(daily_rows):
            cur_date: date = r["snap_date"]
            growth: int | None = int(r["daily_growth"]) if r["daily_growth"] is not None else None
            if growth is None and idx < len(daily_rows) - 1:
                nxt = daily_rows[idx + 1]
                if (nxt["snap_date"] - cur_date).days == 1:
                    growth = int(nxt["contribution"]) - int(r["contribution"])
            elif growth is None and cur_date == max_d and latest_hour > 0:
                latest_h = latest_hourly_map.get(max_d)
                if latest_h and int(latest_h["snap_hour"]) > 0:
                    growth = int(latest_h["contribution"]) - int(r["contribution"])

            recent_daily.append(
                UnionDailyPoint(
                    date=cur_date.isoformat(),
                    contribution=int(r["contribution"]),
                    growth=growth,
                    level=int(r["level"] or 0),
                    members_num=int(r["members_num"] or 0),
                    dps=int(r["dps"] or 0),
                    life=int(r["life"] or 0),
                    money=int(r["money"] or 0),
                    bs=int(r["bs"] or 0),
                )
            )

        # 2. 构建按小时变化序列（正序，支持 24h / 72h / 168h）
        hourly_activity = RankService._hourly_points(hourly_rows, safe_hours)

        # 3. 汇总统计
        completed = [
            p
            for p in recent_daily
            if p.growth is not None and not (p.date == max_d.isoformat() and latest_hour > 0)
        ]

        def calc_avg(arr: list[UnionDailyPoint]) -> int:
            if not arr:
                return 0
            return round(sum(p.growth or 0 for p in arr) / len(arr))

        avg7 = calc_avg(completed[-7:])
        avg14 = calc_avg(completed[-14:])
        avg30 = calc_avg(completed[-30:])

        max_daily_growth: int | None = None
        max_daily_date: str | None = None
        for p in completed:
            if p.growth is not None and (max_daily_growth is None or p.growth > max_daily_growth):
                max_daily_growth = p.growth
                max_daily_date = p.date

        latest_contrib = int(union_row["latest_contribution"] or 0)
        latest_members = int(union_row["latest_members"] or 0)
        latest_dps = int(union_row["latest_dps"] or 0)
        latest_level = int(union_row["latest_level"] or 0)

        seven_ref = recent_daily[-8] if len(recent_daily) >= 8 else (recent_daily[0] if recent_daily else None)
        member_change_7d = latest_members - seven_ref.members_num if seven_ref else None
        dps_change_7d = latest_dps - seven_ref.dps if seven_ref else None

        today_pt = next((p for p in recent_daily if p.date == max_d.isoformat()), None)
        yest_str = (max_d - timedelta(days=1)).isoformat()
        yest_pt = next((p for p in recent_daily if p.date == yest_str), None)

        # 4. 邻近赶超预测
        above_info: UnionNeighborInfo | None = None
        if above_row is not None:
            gap = max(0, int(above_row["latest_contribution"]) - latest_contrib)
            other_avg = neighbor_avg_map.get(int(above_row["union_id"]), 0)
            diff_speed = avg7 - other_avg
            above_info = UnionNeighborInfo(
                unionId=int(above_row["union_id"]),
                name=str(above_row["name"]),
                rank=int(above_row["latest_rank"]),
                total_contribution=int(above_row["latest_contribution"]),
                gap=gap,
                avg7dGrowth=other_avg,
                predictedDays=math.ceil(gap / diff_speed) if (diff_speed > 0 and gap > 0) else None,
            )

        below_info: UnionNeighborInfo | None = None
        if below_row is not None:
            gap = max(0, latest_contrib - int(below_row["latest_contribution"]))
            other_avg = neighbor_avg_map.get(int(below_row["union_id"]), 0)
            diff_speed = other_avg - avg7
            below_info = UnionNeighborInfo(
                unionId=int(below_row["union_id"]),
                name=str(below_row["name"]),
                rank=int(below_row["latest_rank"]),
                total_contribution=int(below_row["latest_contribution"]),
                gap=gap,
                avg7dGrowth=other_avg,
                predictedDays=math.ceil(gap / diff_speed) if (diff_speed > 0 and gap > 0) else None,
            )

        detail = UnionDetailResponse(
            profile=UnionProfile(
                unionId=union_id,
                name=str(union_row["name"]),
                current_rank=current_rank,
                total_contribution=latest_contrib,
                level=latest_level,
                members_num=latest_members,
                dps=latest_dps,
                life=int(union_row["latest_life"] or 0),
                money=int(union_row["latest_money"] or 0),
                bs=int(union_row["latest_bs"] or 0),
                per_member_total=round(latest_contrib / latest_members) if latest_members > 0 else 0,
                updatedAt=fmt_point(max_d, latest_hour),
            ),
            stats=UnionDetailStats(
                todayGrowth=today_pt.growth if today_pt else None,
                yesterdayGrowth=yest_pt.growth if yest_pt else None,
                avg7dGrowth=avg7,
                avg14dGrowth=avg14,
                avg30dGrowth=avg30,
                maxDailyGrowth=max_daily_growth,
                maxDailyDate=max_daily_date,
                memberChange7d=member_change_7d,
                dpsChange7d=dps_change_7d,
            ),
            neighbors=UnionNeighbors(above=above_info, below=below_info),
            recentDaily=recent_daily,
            hourlyActivity=hourly_activity,
        )
        app_cache.set(cache_key, detail, LIVE_CACHE_TTL_SEC)
        return detail
