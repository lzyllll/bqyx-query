"""PostgreSQL 趋势图表查询服务（仅按总贡献 & 按贡献增长，原生支持按小时/日/周/月）。"""

from __future__ import annotations

import re
from datetime import date, datetime, timedelta, timezone

from app.db import get_pool
from app.schemas import ChartDataResponse, ChartDataset, ChartDataType, ChartQueryType, ChartScale

CST = timezone(timedelta(hours=8))


def _parse_dt_or_date(raw: str, *, end_of_day: bool = False) -> tuple[date, int]:
    """解析 'YYYY-MM-DD' 或 'YYYY-MM-DDTHH:MM' 为 (date, hour)。"""
    text = raw.strip()
    if "T" in text or " " in text:
        sep = "T" if "T" in text else " "
        d_part, t_part = text.split(sep, 1)
        d = date.fromisoformat(d_part)
        h = int(t_part.split(":")[0])
        h = max(0, min(23, h))
        return d, h
    d = date.fromisoformat(text)
    return d, (23 if end_of_day else 0)


def _to_cst_dt(d: date, hour: int) -> datetime:
    return datetime(d.year, d.month, d.day, hour, 0, 0, tzinfo=CST)


class ChartService:
    """PostgreSQL 原生趋势分析服务。"""

    @staticmethod
    async def get_chart_data(
        *,
        query_type: ChartQueryType,
        start_date: str,
        end_date: str,
        scale: ChartScale,
        data_type: ChartDataType,
        query_value: str | None = None,
        min_value: str | None = None,
        max_value: str | None = None,
    ) -> ChartDataResponse:
        start_d, start_h = _parse_dt_or_date(start_date, end_of_day=False)
        end_d, end_h = _parse_dt_or_date(end_date, end_of_day=(scale == "hourly"))
        start_at = _to_cst_dt(start_d, start_h)
        end_at = _to_cst_dt(end_d, end_h)

        if start_at > end_at:
            raise ValueError("开始时间不能晚于结束时间")
        full_day = start_h == 0 and end_at == start_at + timedelta(days=1)
        if scale == "hourly" and start_d != end_d and not full_day:
            raise ValueError("按小时趋势图的跨日范围须为当日 00:00 至次日 00:00。")

        unions = await ChartService._resolve_unions(
            query_type=query_type,
            query_value=query_value,
            min_value=min_value,
            max_value=max_value,
            scale=scale,
            data_type=data_type,
            start_d=start_d,
            end_d=end_d,
            start_at=start_at,
            end_at=end_at,
        )
        if not unions:
            return ChartDataResponse(labels=[], datasets=[])

        if scale == "hourly":
            return await ChartService._query_hourly(unions, start_at, end_at, data_type, full_day=full_day)
        if scale == "daily":
            return await ChartService._query_daily(unions, start_d, end_d, data_type)
        return await ChartService._query_periodic(unions, start_d, end_d, scale, data_type)

    @staticmethod
    async def union_names(value: str) -> dict[int, str | None]:
        """按输入顺序解析前 20 个不同的军队 ID，保留未收录的 ID。"""
        ids: dict[int, str | None] = {}
        for token in re.split(r"[,，\s]+", value.strip()):
            if token.isdecimal() and len(token) <= 10 and 0 < int(token) <= 2147483647:
                ids[int(token)] = None
                if len(ids) == 20:
                    break
        if not ids:
            return {}
        async with get_pool().acquire() as conn:
            rows = await conn.fetch(
                "SELECT union_id, name FROM unions WHERE union_id = ANY($1::int[])",
                list(ids),
            )
        for row in rows:
            ids[int(row["union_id"])] = row["name"]
        return ids

    @staticmethod
    async def _resolve_unions(
        *,
        query_type: ChartQueryType,
        query_value: str | None,
        min_value: str | None,
        max_value: str | None,
        scale: ChartScale,
        data_type: ChartDataType,
        start_d: date,
        end_d: date,
        start_at: datetime,
        end_at: datetime,
    ) -> list[tuple[int, str]]:
        if query_type == "id":
            names = await ChartService.union_names(query_value or "")
            return [(uid, name or f"ID:{uid}") for uid, name in names.items()]

        pool = get_pool()
        async with pool.acquire() as conn:
            if query_type == "name":
                kw = (query_value or "").strip()
                if not kw:
                    return []
                rows = await conn.fetch(
                    """
                    SELECT union_id, name
                    FROM unions
                    WHERE name ILIKE $1
                    ORDER BY latest_rank ASC NULLS LAST, union_id ASC
                    LIMIT 25
                    """,
                    f"%{kw}%",
                )
                return [(int(r["union_id"]), str(r["name"])) for r in rows]

            if query_type in ("rank", "value_range"):
                min_v = float(min_value) if (min_value and min_value.strip() != "") else None
                max_v = float(max_value) if (max_value and max_value.strip() != "") else None
                top_n = 50
                if query_type == "rank":
                    try:
                        top_n = max(1, min(50, int((query_value or "10").strip())))
                    except ValueError:
                        top_n = 10

                if scale == "hourly":
                    end_point_row = await conn.fetchrow(
                        "SELECT MAX(snap_at) AS at FROM union_hourly_snapshots WHERE snap_at <= $1",
                        end_at,
                    )
                    eff_end_at = end_point_row["at"] if end_point_row else None
                    if not eff_end_at:
                        return []

                    if data_type == "growth":
                        start_point_row = await conn.fetchrow(
                            "SELECT MIN(snap_at) AS at FROM union_hourly_snapshots WHERE snap_at >= $1",
                            start_at,
                        )
                        eff_start_at = start_point_row["at"] if start_point_row else None
                        if not eff_start_at:
                            return []
                        rows = await conn.fetch(
                            """
                            SELECT e.union_id, u.name, (e.contribution - s.contribution) AS val
                            FROM union_hourly_snapshots e
                            JOIN union_hourly_snapshots s
                              ON s.union_id = e.union_id AND s.snap_at = $2
                            JOIN unions u ON u.union_id = e.union_id
                            WHERE e.snap_at = $1
                            ORDER BY val DESC, e.total_rank ASC
                            """,
                            eff_end_at,
                            eff_start_at,
                        )
                    else:
                        rows = await conn.fetch(
                            """
                            SELECT e.union_id, u.name, e.contribution AS val
                            FROM union_hourly_snapshots e
                            JOIN unions u ON u.union_id = e.union_id
                            WHERE e.snap_at = $1
                            ORDER BY val DESC, e.total_rank ASC
                            """,
                            eff_end_at,
                        )
                else:
                    # 日/周/月：期末优先取 end_d + 1 的 00:00（增长模式），不存在时回退最新可用快照
                    if data_type == "growth":
                        next_d = end_d + timedelta(days=1)
                        has_next = await conn.fetchval(
                            "SELECT EXISTS(SELECT 1 FROM union_daily_snapshots WHERE snap_date = $1)",
                            next_d,
                        )
                        if has_next:
                            end_rows = await conn.fetch(
                                """
                                SELECT d.union_id, u.name, d.contribution, d.total_rank
                                FROM union_daily_snapshots d
                                JOIN unions u ON u.union_id = d.union_id
                                WHERE d.snap_date = $1
                                """,
                                next_d,
                            )
                        else:
                            # 回退至 <= end_d 的最新小时快照（或最新日快照）
                            latest_h_at = await conn.fetchval(
                                "SELECT MAX(snap_at) FROM union_hourly_snapshots WHERE snap_date <= $1",
                                end_d,
                            )
                            if latest_h_at is not None:
                                end_rows = await conn.fetch(
                                    """
                                    SELECT h.union_id, u.name, h.contribution, h.total_rank
                                    FROM union_hourly_snapshots h
                                    JOIN unions u ON u.union_id = h.union_id
                                    WHERE h.snap_at = $1
                                    """,
                                    latest_h_at,
                                )
                            else:
                                latest_d = await conn.fetchval(
                                    "SELECT MAX(snap_date) FROM union_daily_snapshots WHERE snap_date <= $1",
                                    end_d,
                                )
                                if latest_d is None:
                                    return []
                                end_rows = await conn.fetch(
                                    """
                                    SELECT d.union_id, u.name, d.contribution, d.total_rank
                                    FROM union_daily_snapshots d
                                    JOIN unions u ON u.union_id = d.union_id
                                    WHERE d.snap_date = $1
                                    """,
                                    latest_d,
                                )

                        eff_start_d = await conn.fetchval(
                            "SELECT MIN(snap_date) FROM union_daily_snapshots WHERE snap_date >= $1",
                            start_d,
                        )
                        if eff_start_d is None:
                            return []
                        start_rows = await conn.fetch(
                            "SELECT union_id, contribution FROM union_daily_snapshots WHERE snap_date = $1",
                            eff_start_d,
                        )
                        start_map = {int(r["union_id"]): int(r["contribution"]) for r in start_rows}
                        rows = [
                            {
                                "union_id": int(r["union_id"]),
                                "name": str(r["name"]),
                                "val": int(r["contribution"]) - start_map[int(r["union_id"])],
                                "total_rank": int(r["total_rank"]),
                            }
                            for r in end_rows
                            if int(r["union_id"]) in start_map
                        ]
                        rows.sort(key=lambda x: (-x["val"], x["total_rank"]))
                    else:
                        latest_d = await conn.fetchval(
                            "SELECT MAX(snap_date) FROM union_daily_snapshots WHERE snap_date <= $1",
                            end_d,
                        )
                        if latest_d is None:
                            return []
                        rows = await conn.fetch(
                            """
                            SELECT d.union_id, u.name, d.contribution AS val
                            FROM union_daily_snapshots d
                            JOIN unions u ON u.union_id = d.union_id
                            WHERE d.snap_date = $1
                            ORDER BY d.contribution DESC, d.total_rank ASC
                            """,
                            latest_d,
                        )

                if query_type == "value_range":
                    if min_v is None or max_v is None:
                        return []
                    filtered = [r for r in rows if min_v <= float(r["val"]) <= max_v][:50]
                    return [(int(r["union_id"]), str(r["name"])) for r in filtered]

                return [(int(r["union_id"]), str(r["name"])) for r in rows[:top_n]]

            raise ValueError(f"无效的查询类型: {query_type}")

    @staticmethod
    async def _query_hourly(
        unions: list[tuple[int, str]],
        start_at: datetime,
        end_at: datetime,
        data_type: ChartDataType,
        *,
        full_day: bool,
    ) -> ChartDataResponse:
        union_ids = [u[0] for u in unions]
        # 全天增长从首个小时结束时开始计入，起点快照用于计算 00:00 至 01:00 的增长。
        first_point = start_at + timedelta(hours=1) if full_day and data_type == "growth" else start_at
        fetch_start = first_point - timedelta(hours=1) if data_type == "growth" else first_point
        pool = get_pool()
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                """
                SELECT union_id, snap_at, snap_date, snap_hour, contribution, hourly_growth
                FROM union_hourly_snapshots
                WHERE union_id = ANY($1::int[])
                  AND snap_at >= $2
                  AND snap_at <= $3
                ORDER BY snap_at ASC
                """,
                union_ids,
                fetch_start,
                end_at,
            )

        by_union: dict[int, dict[datetime, tuple[int, int | None]]] = {uid: {} for uid in union_ids}
        all_times: set[datetime] = set()
        for r in rows:
            ts: datetime = r["snap_at"].astimezone(CST)
            uid = int(r["union_id"])
            contrib = int(r["contribution"])
            h_growth = int(r["hourly_growth"]) if r["hourly_growth"] is not None else None
            by_union[uid][ts] = (contrib, h_growth)
            if first_point <= ts <= end_at:
                all_times.add(ts)

        if full_day and all_times:
            sorted_times = [start_at + timedelta(hours=hour) for hour in range(25)]
        else:
            sorted_times = sorted(all_times)
        labels = [ts.strftime("%Y-%m-%d %H:00") for ts in sorted_times]
        datasets: list[ChartDataset] = []

        for uid, name in unions:
            u_map = by_union.get(uid, {})
            pts: list[int | None] = []
            for ts in sorted_times:
                rec = u_map.get(ts)
                if ts < first_point or rec is None:
                    pts.append(None)
                elif data_type == "total":
                    pts.append(rec[0])
                else:
                    if rec[1] is not None:
                        pts.append(rec[1])
                    else:
                        prev_rec = u_map.get(ts - timedelta(hours=1))
                        pts.append(rec[0] - prev_rec[0] if prev_rec is not None else None)
            datasets.append(ChartDataset(unionId=uid, label=name, data=pts))

        return ChartDataResponse(labels=labels, datasets=datasets)

    @staticmethod
    async def _query_daily(
        unions: list[tuple[int, str]],
        start_d: date,
        end_d: date,
        data_type: ChartDataType,
    ) -> ChartDataResponse:
        union_ids = [u[0] for u in unions]
        fetch_end = end_d + timedelta(days=1) if data_type == "growth" else end_d
        pool = get_pool()
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                """
                SELECT union_id, snap_date, contribution, daily_growth
                FROM union_daily_snapshots
                WHERE union_id = ANY($1::int[])
                  AND snap_date >= $2
                  AND snap_date <= $3
                ORDER BY snap_date ASC
                """,
                union_ids,
                start_d,
                fetch_end,
            )

            # 若 end_d 是今天且尚无次日 00:00，尝试取今日最新 >0 小时快照补实时增长
            live_end_map: dict[int, int] = {}
            if data_type == "growth":
                has_next = any(r["snap_date"] == fetch_end for r in rows)
                if not has_next:
                    h_rows = await conn.fetch(
                        """
                        SELECT DISTINCT ON (union_id) union_id, snap_hour, contribution
                        FROM union_hourly_snapshots
                        WHERE union_id = ANY($1::int[]) AND snap_date = $2
                        ORDER BY union_id, snap_hour DESC
                        """,
                        union_ids,
                        end_d,
                    )
                    for hr in h_rows:
                        if int(hr["snap_hour"]) > 0:
                            live_end_map[int(hr["union_id"])] = int(hr["contribution"])

        by_union: dict[int, dict[date, tuple[int, int | None]]] = {uid: {} for uid in union_ids}
        all_days: set[date] = set()
        for r in rows:
            d: date = r["snap_date"]
            uid = int(r["union_id"])
            by_union[uid][d] = (
                int(r["contribution"]),
                int(r["daily_growth"]) if r["daily_growth"] is not None else None,
            )
            if start_d <= d <= end_d:
                all_days.add(d)

        sorted_days = sorted(all_days)
        datasets: list[ChartDataset] = []
        for uid, name in unions:
            u_map = by_union.get(uid, {})
            pts: list[int | None] = []
            for d in sorted_days:
                rec = u_map.get(d)
                if rec is None:
                    pts.append(None)
                elif data_type == "total":
                    pts.append(rec[0])
                else:
                    if rec[1] is not None:
                        pts.append(rec[1])
                    else:
                        nxt = u_map.get(d + timedelta(days=1))
                        if nxt is not None:
                            pts.append(nxt[0] - rec[0])
                        elif d == end_d and uid in live_end_map:
                            pts.append(live_end_map[uid] - rec[0])
                        else:
                            pts.append(None)
            datasets.append(ChartDataset(unionId=uid, label=name, data=pts))

        # 增长模式下剔除末尾全空日（如刚过零点暂无 >0 小时快照）
        while (
            data_type == "growth"
            and sorted_days
            and all(ds.data[-1] is None for ds in datasets)
        ):
            sorted_days.pop()
            for ds in datasets:
                ds.data.pop()

        labels = [d.isoformat() for d in sorted_days]
        return ChartDataResponse(labels=labels, datasets=datasets)

    @staticmethod
    async def _query_periodic(
        unions: list[tuple[int, str]],
        start_d: date,
        end_d: date,
        scale: ChartScale,
        data_type: ChartDataType,
    ) -> ChartDataResponse:
        """按周 / 按月聚合趋势（使用 PostgreSQL date_trunc + LAG 窗口函数）。"""
        union_ids = [u[0] for u in unions]
        trunc_unit = "week" if scale == "weekly" else "month"
        pad_days = 7 if scale == "weekly" else 32
        fetch_start = start_d - timedelta(days=pad_days) if data_type == "growth" else start_d

        pool = get_pool()
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                f"""
                WITH buckets AS (
                    SELECT
                        union_id,
                        date_trunc('{trunc_unit}', snap_date)::date AS bucket_date,
                        MAX(contribution)::bigint AS end_contrib
                    FROM union_daily_snapshots
                    WHERE union_id = ANY($1::int[])
                      AND snap_date >= $2
                      AND snap_date <= $3
                    GROUP BY union_id, bucket_date
                ),
                with_growth AS (
                    SELECT
                        union_id,
                        bucket_date,
                        end_contrib,
                        (end_contrib - LAG(end_contrib) OVER (PARTITION BY union_id ORDER BY bucket_date ASC))::bigint AS period_growth
                    FROM buckets
                )
                SELECT union_id, bucket_date, end_contrib, period_growth
                FROM with_growth
                ORDER BY bucket_date ASC
                """,
                union_ids,
                fetch_start,
                end_d,
            )

        boundary_start = (
            start_d - timedelta(days=start_d.weekday())
            if scale == "weekly"
            else date(start_d.year, start_d.month, 1)
        )
        by_union: dict[int, dict[date, int | None]] = {uid: {} for uid in union_ids}
        all_buckets: set[date] = set()
        for r in rows:
            bd: date = r["bucket_date"]
            if bd < boundary_start:
                continue
            uid = int(r["union_id"])
            val = (
                int(r["end_contrib"])
                if data_type == "total"
                else (int(r["period_growth"]) if r["period_growth"] is not None else None)
            )
            by_union[uid][bd] = val
            all_buckets.add(bd)

        sorted_buckets = sorted(all_buckets)
        labels = [
            bd.isoformat()[:7] if scale == "monthly" else bd.isoformat() for bd in sorted_buckets
        ]
        datasets = [
            ChartDataset(
                unionId=uid,
                label=name,
                data=[by_union.get(uid, {}).get(bd) for bd in sorted_buckets],
            )
            for uid, name in unions
        ]
        return ChartDataResponse(labels=labels, datasets=datasets)
