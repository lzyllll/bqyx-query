"""查询与功能使用统计服务（异步无阻塞埋点 + 可视化看板聚合）。"""

from __future__ import annotations

import asyncio
import hashlib
import json
import logging
import re
from datetime import datetime, timedelta, timezone
from typing import Any

import asyncpg
from fastapi import Request

from app.db import get_pool, is_db_connected

logger = logging.getLogger("bqyx.analytics")

CST = timezone(timedelta(hours=8))

_MOBILE_UA_RE = re.compile(
    r"android|iphone|ipad|ipod|mobile|harmonyos|micromessenger|qq/",
    re.IGNORECASE,
)

# 全站核心功能目录：用于将「高热功能」与「冷门 / 零使用功能」清晰呈现
FEATURE_CATALOG: list[dict[str, str]] = [
    # 排行榜查询
    {"key": "rank:total", "name": "按总贡献排名", "category": "排行榜查询"},
    {"key": "rank:this_week", "name": "本周增长榜", "category": "排行榜查询"},
    {"key": "rank:daily", "name": "昨日 / 单日增长榜", "category": "排行榜查询"},
    {"key": "rank:today", "name": "今日实时增长榜", "category": "排行榜查询"},
    {"key": "rank:last_1h", "name": "近1小时增长榜", "category": "排行榜查询"},
    {"key": "rank:weekly", "name": "上周 / 周榜", "category": "排行榜查询"},
    {"key": "rank:monthly", "name": "本月 / 月榜", "category": "排行榜查询"},
    {"key": "rank:custom", "name": "自定义N天增长榜", "category": "排行榜查询"},
    # 趋势图分析
    {"key": "chart:growth", "name": "趋势图 · 贡献增长", "category": "趋势图分析"},
    {"key": "chart:total", "name": "趋势图 · 总贡献", "category": "趋势图分析"},
    {"key": "chart:hourly", "name": "趋势图 · 按小时粒度", "category": "趋势图分析"},
    # 军团探索
    {"key": "union:search", "name": "搜索军队", "category": "军团探索"},
    {"key": "union:detail", "name": "查看单军档案", "category": "军团探索"},
    {"key": "union:detail_hourly", "name": "档案 · 切换小时范围", "category": "军团探索"},
    # 互动工具
    {"key": "ui:favorite", "name": "关注 / 收藏军队", "category": "互动工具"},
    {"key": "ui:filter_favorites", "name": "仅看关注过滤", "category": "互动工具"},
    {"key": "ui:bind_my_union", "name": "绑定我的军队", "category": "互动工具"},
    {"key": "ui:poster", "name": "生成战报海报", "category": "互动工具"},
    {"key": "ui:overtake", "name": "超车计算器", "category": "互动工具"},
    {"key": "ui:compare_chart", "name": "勾选军队对比走势", "category": "互动工具"},
    # 数据导出
    {"key": "export:rank", "name": "导出排行榜 Excel", "category": "数据导出"},
    {"key": "export:chart", "name": "导出趋势图 Excel", "category": "数据导出"},
]

FEATURE_MAP: dict[str, dict[str, str]] = {item["key"]: item for item in FEATURE_CATALOG}

RANK_PERIOD_KEYS: list[str] = [
    "rank:this_week",
    "rank:daily",
    "rank:today",
    "rank:custom",
    "rank:total",
    "rank:weekly",
    "rank:monthly",
    "rank:last_1h",
]

# 保持对后台任务的弱/强引用集合，防止未完成前被 GC
_background_tasks: set[asyncio.Task[Any]] = set()


def extract_client_meta(request: Request | None) -> tuple[str, str]:
    """从请求中提取匿名访客哈希（不存储明文 IP）与设备类型。"""
    if request is None:
        return "anonymous", "desktop"
    forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    client_ip = forwarded or (request.client.host if request.client else "unknown")
    ua = request.headers.get("user-agent", "")
    raw = f"{client_ip}|{ua}".encode("utf-8", errors="ignore")
    visitor_hash = hashlib.sha256(raw).hexdigest()[:12]
    device_type = "mobile" if _MOBILE_UA_RE.search(ua) else "desktop"
    return visitor_hash, device_type


async def _insert_event(
    *,
    event_type: str,
    feature_key: str,
    feature_name: str,
    category: str,
    target_label: str | None,
    duration_ms: int | None,
    visitor_hash: str,
    device_type: str,
    meta: dict[str, Any] | None,
) -> None:
    if not is_db_connected():
        return
    try:
        pool = get_pool()
        async with pool.acquire() as conn:
            await conn.execute(
                """
                INSERT INTO usage_events (
                    event_type, feature_key, feature_name, category,
                    target_label, duration_ms, visitor_hash, device_type, meta
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)
                """,
                event_type[:32],
                feature_key[:64],
                feature_name[:64],
                category[:32],
                target_label[:128] if target_label else None,
                duration_ms,
                visitor_hash[:16],
                device_type[:16],
                json.dumps(meta or {}, ensure_ascii=False),
            )
    except (asyncpg.PostgresError, OSError, RuntimeError) as exc:
        logger.debug("写入 usage_events 失败（已忽略）: %s", exc)


def track_event_async(
    *,
    event_type: str,
    feature_key: str,
    feature_name: str | None = None,
    category: str | None = None,
    target_label: str | None = None,
    duration_ms: int | None = None,
    request: Request | None = None,
    meta: dict[str, Any] | None = None,
) -> None:
    """无阻塞后台记录一次使用事件，绝不拖慢或打断主请求。"""
    if not is_db_connected():
        return
    catalog_item = FEATURE_MAP.get(feature_key)
    resolved_name = feature_name or (catalog_item["name"] if catalog_item else feature_key)
    resolved_cat = category or (catalog_item["category"] if catalog_item else "其他功能")
    visitor_hash, device_type = extract_client_meta(request)

    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        return

    task = loop.create_task(
        _insert_event(
            event_type=event_type,
            feature_key=feature_key,
            feature_name=resolved_name,
            category=resolved_cat,
            target_label=target_label,
            duration_ms=duration_ms,
            visitor_hash=visitor_hash,
            device_type=device_type,
            meta=meta,
        )
    )
    _background_tasks.add(task)
    task.add_done_callback(_background_tasks.discard)


class AnalyticsService:
    """使用统计聚合查询服务。"""

    @staticmethod
    async def get_overview(days: int = 30) -> dict[str, Any]:
        pool = get_pool()
        now_cst = datetime.now(CST)
        today_cst = now_cst.date()
        today_start = datetime(today_cst.year, today_cst.month, today_cst.day, tzinfo=CST)

        # days == 0 表示全部历史
        if days > 0:
            safe_days = max(1, min(365, days))
            start_dt = today_start - timedelta(days=safe_days - 1)
            prev_start_dt = start_dt - timedelta(days=safe_days)
            time_filter_sql = "created_at >= $1"
            time_params: list[Any] = [start_dt]
        else:
            safe_days = 0
            start_dt = None
            prev_start_dt = None
            time_filter_sql = "TRUE"
            time_params = []

        async with pool.acquire() as conn:
            # 1. KPI 概览
            kpi_row = await conn.fetchrow(
                f"""
                SELECT
                    COUNT(*)::int AS total_events,
                    COUNT(DISTINCT visitor_hash)::int AS unique_visitors,
                    COUNT(*) FILTER (WHERE created_at >= ${len(time_params) + 1})::int AS today_events,
                    ROUND(AVG(duration_ms))::int AS avg_duration_ms,
                    COUNT(*) FILTER (WHERE device_type = 'mobile')::int AS mobile_events
                FROM usage_events
                WHERE {time_filter_sql}
                """,
                *time_params,
                today_start,
            )

            prev_total = 0
            if start_dt is not None and prev_start_dt is not None:
                prev_row = await conn.fetchrow(
                    """
                    SELECT COUNT(*)::int AS cnt
                    FROM usage_events
                    WHERE created_at >= $1 AND created_at < $2
                    """,
                    prev_start_dt,
                    start_dt,
                )
                prev_total = int(prev_row["cnt"]) if prev_row else 0

            # 2. 每日趋势
            daily_rows = await conn.fetch(
                f"""
                SELECT
                    (created_at AT TIME ZONE 'Asia/Shanghai')::date AS day,
                    COUNT(*)::int AS events,
                    COUNT(DISTINCT visitor_hash)::int AS visitors
                FROM usage_events
                WHERE {time_filter_sql}
                GROUP BY day
                ORDER BY day ASC
                """,
                *time_params,
            )

            # 3. 24 小时活跃分布（东八区）
            hourly_rows = await conn.fetch(
                f"""
                SELECT
                    EXTRACT(HOUR FROM (created_at AT TIME ZONE 'Asia/Shanghai'))::int AS hr,
                    COUNT(*)::int AS events
                FROM usage_events
                WHERE {time_filter_sql}
                GROUP BY hr
                ORDER BY hr ASC
                """,
                *time_params,
            )

            # 4. 各功能使用汇总（同时统计总次数与独立使用人数 UV）
            feature_rows = await conn.fetch(
                f"""
                SELECT
                    feature_key,
                    MAX(feature_name) AS feature_name,
                    MAX(category) AS category,
                    COUNT(*)::int AS events,
                    COUNT(DISTINCT visitor_hash)::int AS unique_visitors,
                    ROUND(AVG(duration_ms))::int AS avg_duration_ms,
                    MAX(created_at) AS last_used_at
                FROM usage_events
                WHERE {time_filter_sql}
                GROUP BY feature_key
                ORDER BY events DESC, feature_key ASC
                """,
                *time_params,
            )

            # 5. 五大模块汇总
            cat_rows = await conn.fetch(
                f"""
                SELECT
                    category,
                    COUNT(*)::int AS events
                FROM usage_events
                WHERE {time_filter_sql}
                GROUP BY category
                ORDER BY events DESC
                """,
                *time_params,
            )

            # 6. 热门搜索词 Top 8
            search_rows = await conn.fetch(
                f"""
                SELECT target_label AS label, COUNT(*)::int AS count
                FROM usage_events
                WHERE {time_filter_sql}
                  AND feature_key = 'union:search'
                  AND target_label IS NOT NULL
                  AND target_label <> ''
                GROUP BY target_label
                ORDER BY count DESC, label ASC
                LIMIT 8
                """,
                *time_params,
            )

            # 7. 最常被查看档案的军队 Top 8
            union_rows = await conn.fetch(
                f"""
                SELECT target_label AS label, COUNT(*)::int AS count
                FROM usage_events
                WHERE {time_filter_sql}
                  AND feature_key = 'union:detail'
                  AND target_label IS NOT NULL
                  AND target_label <> ''
                GROUP BY target_label
                ORDER BY count DESC, label ASC
                LIMIT 8
                """,
                *time_params,
            )

            # 8. 最近 25 条实时操作流（不返回查询目标明细）
            recent_rows = await conn.fetch(
                """
                SELECT
                    id, created_at, feature_key, feature_name, category,
                    duration_ms, device_type
                FROM usage_events
                ORDER BY created_at DESC
                LIMIT 25
                """
            )

        total_events = int(kpi_row["total_events"]) if kpi_row else 0
        unique_visitors = int(kpi_row["unique_visitors"]) if kpi_row else 0
        today_events = int(kpi_row["today_events"]) if kpi_row else 0
        avg_duration_ms = int(kpi_row["avg_duration_ms"]) if (kpi_row and kpi_row["avg_duration_ms"] is not None) else 0
        mobile_events = int(kpi_row["mobile_events"]) if kpi_row else 0
        desktop_events = max(0, total_events - mobile_events)

        growth_pct: float | None = None
        if safe_days > 0 and prev_total > 0:
            growth_pct = round(((total_events - prev_total) / prev_total) * 100, 1)

        mobile_ratio = round((mobile_events / total_events) * 100, 1) if total_events > 0 else 0.0

        # 补齐每日序列（缺失日期填 0，保证折线图连贯）
        daily_map = {
            r["day"].isoformat(): {"events": int(r["events"]), "visitors": int(r["visitors"])}
            for r in daily_rows
        }
        daily_trend: list[dict[str, Any]] = []
        if safe_days > 0:
            trend_days = min(safe_days, 90)
            for i in range(trend_days - 1, -1, -1):
                d_str = (today_cst - timedelta(days=i)).isoformat()
                v = daily_map.get(d_str, {"events": 0, "visitors": 0})
                daily_trend.append({"date": d_str, "events": v["events"], "visitors": v["visitors"]})
        else:
            for d_str, v in sorted(daily_map.items()):
                daily_trend.append({"date": d_str, "events": v["events"], "visitors": v["visitors"]})

        # 补齐 0..23 整点
        hourly_map = {int(r["hr"]): int(r["events"]) for r in hourly_rows}
        hourly_distribution = [
            {"hour": h, "label": f"{h:02d}:00", "events": hourly_map.get(h, 0)}
            for h in range(24)
        ]

        # 合并预设功能目录与真实统计，确保「0 次使用」的冷门功能也会显露出来
        stats_by_key: dict[str, dict[str, Any]] = {}
        for r in feature_rows:
            last_at = r["last_used_at"]
            stats_by_key[str(r["feature_key"])] = {
                "featureKey": str(r["feature_key"]),
                "featureName": str(r["feature_name"]),
                "category": str(r["category"]),
                "events": int(r["events"]),
                "uniqueVisitors": int(r["unique_visitors"]),
                "avgDurationMs": int(r["avg_duration_ms"]) if r["avg_duration_ms"] is not None else None,
                "lastUsedAt": last_at.astimezone(CST).strftime("%m-%d %H:%M") if last_at else None,
            }

        merged_features: list[dict[str, Any]] = []
        seen_keys: set[str] = set()
        for item in FEATURE_CATALOG:
            k = item["key"]
            seen_keys.add(k)
            st = stats_by_key.get(k)
            cnt = st["events"] if st else 0
            merged_features.append(
                {
                    "featureKey": k,
                    "featureName": item["name"],
                    "category": item["category"],
                    "events": cnt,
                    "uniqueVisitors": st["uniqueVisitors"] if st else 0,
                    "sharePct": round((cnt / total_events) * 100, 1) if total_events > 0 else 0.0,
                    "avgDurationMs": st["avgDurationMs"] if st else None,
                    "lastUsedAt": st["lastUsedAt"] if st else None,
                }
            )
        for k, st in stats_by_key.items():
            if k not in seen_keys:
                cnt = st["events"]
                merged_features.append(
                    {
                        **st,
                        "sharePct": round((cnt / total_events) * 100, 1) if total_events > 0 else 0.0,
                    }
                )

        merged_features.sort(key=lambda x: (-x["events"], x["category"], x["featureName"]))

        active_features_count = sum(1 for x in merged_features if x["events"] > 0)
        # 冷门功能：按使用次数升序取最少的 6 个（0 次优先）
        cold_features = sorted(merged_features, key=lambda x: (x["events"], x["category"], x["featureName"]))[:6]

        # 排行榜周期细分
        rank_period_items = [
            next(
                (f for f in merged_features if f["featureKey"] == rk),
                {
                    "featureKey": rk,
                    "featureName": FEATURE_MAP[rk]["name"],
                    "category": "排行榜查询",
                    "events": 0,
                    "sharePct": 0.0,
                },
            )
            for rk in RANK_PERIOD_KEYS
        ]
        rank_total = sum(x["events"] for x in rank_period_items)
        rank_period_breakdown = [
            {
                "featureKey": x["featureKey"],
                "name": x["featureName"],
                "events": x["events"],
                "sharePct": round((x["events"] / rank_total) * 100, 1) if rank_total > 0 else 0.0,
            }
            for x in sorted(rank_period_items, key=lambda i: -i["events"])
        ]

        category_breakdown = [
            {
                "category": str(r["category"]),
                "events": int(r["events"]),
                "sharePct": round((int(r["events"]) / total_events) * 100, 1) if total_events > 0 else 0.0,
            }
            for r in cat_rows
        ]

        device_breakdown = [
            {
                "device": "desktop",
                "label": "电脑端",
                "count": desktop_events,
                "sharePct": round((desktop_events / total_events) * 100, 1) if total_events > 0 else 0.0,
            },
            {
                "device": "mobile",
                "label": "手机端",
                "count": mobile_events,
                "sharePct": mobile_ratio,
            },
        ]

        recent_events = [
            {
                "id": int(r["id"]),
                "createdAt": r["created_at"].astimezone(CST).strftime("%m-%d %H:%M:%S"),
                "featureKey": str(r["feature_key"]),
                "featureName": str(r["feature_name"]),
                "category": str(r["category"]),
                "durationMs": int(r["duration_ms"]) if r["duration_ms"] is not None else None,
                "deviceType": str(r["device_type"]),
            }
            for r in recent_rows
        ]

        return {
            "rangeDays": safe_days,
            "generatedAt": now_cst.strftime("%Y-%m-%d %H:%M:%S"),
            "kpi": {
                "totalEvents": total_events,
                "prevTotalEvents": prev_total,
                "growthPct": growth_pct,
                "uniqueVisitors": unique_visitors,
                "todayEvents": today_events,
                "avgDurationMs": avg_duration_ms,
                "mobileRatio": mobile_ratio,
                "activeFeaturesCount": active_features_count,
                "totalCatalogFeatures": len(FEATURE_CATALOG),
            },
            "dailyTrend": daily_trend,
            "hourlyDistribution": hourly_distribution,
            "categoryBreakdown": category_breakdown,
            "featureRanking": merged_features,
            "coldFeatures": cold_features,
            "rankPeriodBreakdown": rank_period_breakdown,
            "topSearchedKeywords": [{"label": str(r["label"]), "count": int(r["count"])} for r in search_rows],
            "topViewedUnions": [{"label": str(r["label"]), "count": int(r["count"])} for r in union_rows],
            "deviceBreakdown": device_breakdown,
            "recentEvents": recent_events,
        }
