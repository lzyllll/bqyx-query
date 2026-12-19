"""数据趋势图路由（仅按总贡献与按贡献增长）。"""

from __future__ import annotations

import time

from fastapi import APIRouter, Query, Request
from fastapi.responses import JSONResponse

from app.schemas import ChartDataType, ChartQueryType, ChartScale
from app.services.analytics_service import track_event_async
from app.services.chart_service import ChartService

router = APIRouter(prefix="/api/charts", tags=["charts"])


@router.get("/union-names")
async def get_union_names(ids: str = Query(...)):
    names = await ChartService.union_names(ids)
    return {"success": True, "data": [{"unionId": uid, "name": name} for uid, name in names.items()]}


@router.get("/union-data")
async def get_union_chart_data(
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
    if not startDate or not endDate:
        return JSONResponse(
            status_code=400,
            content={"success": False, "error": "缺少必要的查询参数。"},
        )
    t0 = time.perf_counter()
    data = await ChartService.get_chart_data(
        query_type=queryType,
        start_date=startDate,
        end_date=endDate,
        scale=scale,
        data_type=type,
        query_value=queryValue,
        min_value=minValue,
        max_value=maxValue,
    )
    elapsed_ms = int((time.perf_counter() - t0) * 1000)
    feature_key = "chart:hourly" if scale == "hourly" else f"chart:{type}"
    target = f"{queryType}:{queryValue or ''}" if queryValue else f"{startDate}~{endDate}"
    track_event_async(
        event_type="chart_query",
        feature_key=feature_key,
        target_label=f"{target} ({scale})",
        duration_ms=elapsed_ms,
        request=request,
        meta={"queryType": queryType, "scale": scale, "type": type},
    )
    return {"success": True, "data": data.model_dump()}
