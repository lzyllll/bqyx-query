"""Excel 导出路由。"""

from __future__ import annotations

import math
import time
from datetime import datetime, timedelta, timezone
from urllib.parse import quote

from fastapi import APIRouter, Query, Request
from fastapi.responses import JSONResponse, Response

from app.schemas import ChartDataType, ChartQueryType, ChartScale
from app.services.analytics_service import track_event_async
from app.services.chart_service import ChartService
from app.services.excel_service import ExcelService
from app.services.rank_service import VALID_PERIODS, RankPageQuery, RankService

router = APIRouter(prefix="/api/export", tags=["export"])

CST = timezone(timedelta(hours=8))
XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _ts() -> str:
    return datetime.now(CST).strftime("%Y%m%d_%H%M%S")


def _xlsx_response(content: bytes, filename: str, fallback: str) -> Response:
    return Response(
        content=content,
        media_type=XLSX_MIME,
        headers={
            "Content-Disposition": f'attachment; filename="{fallback}"; filename*=UTF-8\'\'{quote(filename)}'
        },
    )


def _parse_bool(val: str | None) -> bool:
    return val in ("1", "true", "True", "yes")


def _parse_union_ids(raw: str | None) -> tuple[int, ...]:
    if not raw:
        return ()
    return tuple(dict.fromkeys(int(s.strip()) for s in raw.split(",") if s.strip().isdigit()))


@router.get("/rank")
async def export_rank_excel(
    request: Request,
    period: str = Query(default="daily"),
    date: str | None = Query(default=None),
    month: str | None = Query(default=None),
    startDate: str | None = Query(default=None),
    endDate: str | None = Query(default=None),
    includeNew: str | None = Query(default=None),
    sortBy: str | None = Query(default=None),
    sortDir: str = Query(default="desc"),
    search: str = Query(default=""),
    minMembers: int = Query(default=0, ge=0),
    hideZero: str | None = Query(default=None),
    trend: str = Query(default="all"),
    limit: int = Query(default=0, ge=0),
    unionIds: str | None = Query(default=None),
):
    if period not in VALID_PERIODS:
        return JSONResponse(
            status_code=400,
            content={"success": False, "error": f"无效的排行榜周期: {period}"},
        )

    t0 = time.perf_counter()
    query = RankPageQuery(
        period=period,  # type: ignore[arg-type]
        target_date=date,
        month=month,
        start_date=startDate,
        end_date=endDate,
        include_new=_parse_bool(includeNew),
        sort_by=sortBy,
        sort_dir="asc" if sortDir == "asc" else "desc",
        search=search,
        min_members=minMembers,
        hide_zero=_parse_bool(hideZero),
        trend=trend if trend in ("all", "up", "down") else "all",
        top_limit=limit,
        union_ids=_parse_union_ids(unionIds),
    )
    window, items = await RankService.get_export_items(query)

    if window.period == "last_1h":
        growth_label = "1小时增长"
    else:
        display_days = max(1, math.ceil(window.day_count))
        growth_label = f"{display_days}天增长"

    rank_label = "按总贡献排名" if sortBy == "total_contribution" else f"{growth_label}排名"
    title = f"{window.date_range} 军队{rank_label}"
    show_daily_avg = window.day_count > 1 and window.period != "last_1h"

    content = ExcelService.create_custom_rank_excel(
        items,
        title=title,
        sheet_name=rank_label,
        show_daily_avg=show_daily_avg,
        growth_label=growth_label,
    )
    elapsed_ms = int((time.perf_counter() - t0) * 1000)
    track_event_async(
        event_type="export_excel",
        feature_key="export:rank",
        target_label=f"{rank_label} ({len(items)}条)",
        duration_ms=elapsed_ms,
        request=request,
        meta={"period": period, "rows": len(items)},
    )
    ts = _ts()
    return _xlsx_response(content, f"{rank_label}_{ts}.xlsx", f"rank_{period}_{ts}.xlsx")


@router.get("/chart-data")
async def export_chart_data_excel(
    request: Request,
    queryType: ChartQueryType = Query(...),
    startDate: str = Query(...),
    endDate: str = Query(...),
    scale: ChartScale = Query(...),
    type: ChartDataType = Query(...),
    queryValue: str | None = Query(default=None),
    minValue: str | None = Query(default=None),
    maxValue: str | None = Query(default=None),
):
    t0 = time.perf_counter()
    chart_data = await ChartService.get_chart_data(
        query_type=queryType,
        start_date=startDate,
        end_date=endDate,
        scale=scale,
        data_type=type,
        query_value=queryValue,
        min_value=minValue,
        max_value=maxValue,
    )
    fmt = lambda d: d.replace("T", " ") + ":00" if "T" in d else d
    date_range = f"{fmt(startDate)} ~ {fmt(endDate)}"
    content = ExcelService.create_chart_data_excel(chart_data, type, date_range)
    elapsed_ms = int((time.perf_counter() - t0) * 1000)
    track_event_async(
        event_type="export_excel",
        feature_key="export:chart",
        target_label=f"{queryType} · {scale} ({date_range})",
        duration_ms=elapsed_ms,
        request=request,
        meta={"queryType": queryType, "scale": scale, "type": type},
    )
    ts = _ts()
    return _xlsx_response(content, f"图表数据_{queryType}_{ts}.xlsx", f"chart_data_{queryType}_{ts}.xlsx")


@router.get("/daily-growth-rank")
async def export_daily_compat():
    window, items = await RankService.get_export_items(RankPageQuery(period="daily"))
    content = ExcelService.create_custom_rank_excel(
        items,
        title=f"{window.date_range} 军队1天增长排名",
        sheet_name="日贡排行",
        show_daily_avg=False,
        growth_label="1天增长",
    )
    ts = _ts()
    return _xlsx_response(content, f"日贡排行_{ts}.xlsx", f"daily_contribution_{ts}.xlsx")


@router.get("/weekly-growth-rank")
async def export_weekly_compat():
    window, items = await RankService.get_export_items(RankPageQuery(period="weekly"))
    content = ExcelService.create_custom_rank_excel(
        items,
        title=f"{window.date_range} 军队7天增长排名",
        sheet_name="周贡排行",
        show_daily_avg=True,
        growth_label="7天增长",
    )
    ts = _ts()
    return _xlsx_response(content, f"周贡排行_{ts}.xlsx", f"weekly_contribution_{ts}.xlsx")
