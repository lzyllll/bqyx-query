"""排行榜、军团搜索与单军档案路由。"""

from __future__ import annotations

import math
import time

from fastapi import APIRouter, Query, Request
from fastapi.responses import JSONResponse

from app.services.analytics_service import track_event_async
from app.services.rank_service import VALID_PERIODS, RankPageQuery, RankService
from app.services.snapshot_gaps import get_snapshot_gaps

router = APIRouter(prefix="/api", tags=["rank"])


def _parse_bool(val: str | None) -> bool:
    return val in ("1", "true", "True", "yes")


def _parse_union_ids(raw: str | None) -> tuple[int, ...]:
    if not raw:
        return ()
    out: list[int] = []
    for part in raw.split(","):
        s = part.strip()
        if s.isdigit() and int(s) > 0:
            out.append(int(s))
    return tuple(dict.fromkeys(out))


@router.get("/rank/meta")
async def get_rank_meta(refresh: str | None = Query(default=None)):
    meta = await RankService.get_latest_snapshot_meta(force_refresh=_parse_bool(refresh))
    return {"success": True, "data": meta.model_dump()}


@router.get("/rank/gaps")
async def rank_gaps():
    return {"success": True, "data": await get_snapshot_gaps()}


@router.get("/rank")
async def get_rank_board(
    request: Request,
    period: str = Query(default="daily"),
    date: str | None = Query(default=None),
    month: str | None = Query(default=None),
    startDate: str | None = Query(default=None),
    endDate: str | None = Query(default=None),
    includeNew: str | None = Query(default=None),
    refresh: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    pageSize: int = Query(default=25, ge=0, le=200),
    sortBy: str | None = Query(default=None),
    sortDir: str = Query(default="desc"),
    search: str = Query(default=""),
    minMembers: int = Query(default=0, ge=0),
    hideZero: str | None = Query(default=None),
    trend: str = Query(default="all"),
    topLimit: int = Query(default=0, ge=0),
    unionIds: str | None = Query(default=None),
    myUnionId: int | None = Query(default=None),
):
    if period not in VALID_PERIODS:
        return JSONResponse(
            status_code=400,
            content={"success": False, "error": f"无效的排行榜周期: {period}"},
        )

    t0 = time.perf_counter()
    parsed_ids = _parse_union_ids(unionIds)
    query = RankPageQuery(
        period=period,  # type: ignore[arg-type]
        target_date=date,
        month=month,
        start_date=startDate,
        end_date=endDate,
        include_new=_parse_bool(includeNew),
        refresh=_parse_bool(refresh),
        page=page,
        page_size=pageSize,
        sort_by=sortBy,
        sort_dir="asc" if sortDir == "asc" else "desc",
        search=search,
        min_members=minMembers,
        hide_zero=_parse_bool(hideZero),
        trend=trend if trend in ("all", "up", "down") else "all",
        top_limit=topLimit,
        union_ids=parsed_ids,
        my_union_id=myUnionId if (myUnionId and myUnionId > 0) else None,
    )
    board = await RankService.get_rank_board_page(query)
    elapsed_ms = int((time.perf_counter() - t0) * 1000)

    # 仅在第 1 页且非内部全量取数（pageSize > 0）时计为一次有效榜单查询，避免翻页重复放大统计
    if page == 1 and pageSize > 0:
        if period == "custom":
            days_lbl = f"{max(1, math.ceil(board.meta.dayCount))}天 ({startDate or ''}~{endDate or ''})"
        else:
            days_lbl = board.meta.dateRange
        track_event_async(
            event_type="rank_query",
            feature_key=f"rank:{period}",
            target_label=days_lbl,
            duration_ms=elapsed_ms,
            request=request,
            meta={
                "sortBy": sortBy or ("total_contribution" if period == "total" else "growth"),
                "hasSearch": bool(search.strip()),
                "onlyFavorites": bool(parsed_ids),
            },
        )
        if search.strip():
            track_event_async(
                event_type="union_search",
                feature_key="union:search",
                target_label=search.strip(),
                duration_ms=elapsed_ms,
                request=request,
            )

    return {"success": True, "data": board.model_dump()}


@router.get("/unions/search")
async def search_unions(
    request: Request,
    q: str = Query(default=""),
    limit: int = Query(default=20, ge=1, le=50),
):
    keyword = q.strip()
    if not keyword:
        return {"success": True, "data": []}
    t0 = time.perf_counter()
    results = await RankService.search_unions(keyword, limit)
    elapsed_ms = int((time.perf_counter() - t0) * 1000)
    track_event_async(
        event_type="union_search",
        feature_key="union:search",
        target_label=keyword,
        duration_ms=elapsed_ms,
        request=request,
        meta={"hits": len(results)},
    )
    return {"success": True, "data": [r.model_dump() for r in results]}


@router.get("/unions/{union_id}/detail")
async def get_union_detail(
    union_id: int,
    request: Request,
    days: int = Query(default=30, ge=7, le=90),
    hours: int = Query(default=24, ge=12, le=168),
):
    if union_id <= 0:
        return JSONResponse(status_code=400, content={"success": False, "error": "无效的军队 ID。"})
    t0 = time.perf_counter()
    detail = await RankService.get_union_detail(union_id, days=days, hours=hours)
    if detail is None:
        return JSONResponse(
            status_code=404,
            content={"success": False, "error": f"未找到军队 ID: {union_id} 的相关记录。"},
        )
    elapsed_ms = int((time.perf_counter() - t0) * 1000)
    union_label = f"{detail.profile.name} (#{union_id})"
    if hours != 24:
        track_event_async(
            event_type="union_detail",
            feature_key="union:detail_hourly",
            target_label=f"{union_label} · {hours}h",
            duration_ms=elapsed_ms,
            request=request,
            meta={"hours": hours, "unionId": union_id},
        )
    else:
        track_event_async(
            event_type="union_detail",
            feature_key="union:detail",
            target_label=union_label,
            duration_ms=elapsed_ms,
            request=request,
            meta={"days": days, "hours": hours, "unionId": union_id},
        )
    return {"success": True, "data": detail.model_dump()}


@router.get("/unions/{union_id}/hourly")
async def get_union_hourly(
    union_id: int,
    request: Request,
    hours: int = Query(default=72, ge=12, le=168),
):
    if union_id <= 0:
        return JSONResponse(status_code=400, content={"success": False, "error": "无效的军队 ID。"})
    t0 = time.perf_counter()
    points = await RankService.get_union_hourly(union_id, hours)
    track_event_async(
        event_type="union_detail",
        feature_key="union:detail_hourly",
        target_label=f"#{union_id} · {hours}h",
        duration_ms=int((time.perf_counter() - t0) * 1000),
        request=request,
        meta={"hours": hours, "unionId": union_id},
    )
    return {"success": True, "data": [point.model_dump() for point in points]}
