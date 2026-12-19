"""使用统计路由（前端事件上报 + 可视化看板聚合数据）。"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Query, Request
from pydantic import BaseModel, Field

from app.services.analytics_service import AnalyticsService, track_event_async

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


class TrackEventPayload(BaseModel):
    eventType: str = Field(default="ui_action", max_length=32)
    featureKey: str = Field(..., min_length=1, max_length=64)
    featureName: str | None = Field(default=None, max_length=64)
    category: str | None = Field(default=None, max_length=32)
    targetLabel: str | None = Field(default=None, max_length=128)
    meta: dict[str, Any] | None = None


@router.post("/track")
async def track_frontend_event(payload: TrackEventPayload, request: Request):
    """接收前端轻量功能点击埋点（海报、超车计算器、收藏、绑定军队等）。"""
    track_event_async(
        event_type=payload.eventType,
        feature_key=payload.featureKey,
        feature_name=payload.featureName,
        category=payload.category,
        target_label=payload.targetLabel,
        request=request,
        meta=payload.meta,
    )
    return {"success": True}


@router.get("/overview")
async def get_analytics_overview(
    days: int = Query(default=30, ge=0, le=365),
):
    """返回「使用统计」可视化看板聚合数据（days=0 表示全部历史）。"""
    data = await AnalyticsService.get_overview(days=days)
    return {"success": True, "data": data}
