"""FastAPI 路由、分页契约与 Excel 生成单元测试（无需真实 PG 即可跑通）。"""

from __future__ import annotations

import asyncio
from io import BytesIO
from unittest.mock import AsyncMock, patch

import httpx
from openpyxl import load_workbook

from app.main import app
from app.schemas import (
    ChartDataResponse,
    ChartDataset,
    PaginationInfo,
    RankBoardItem,
    RankBoardMeta,
    RankBoardResponse,
    RankBoardSummary,
)
from app.services.excel_service import ExcelService


async def _get(path: str) -> httpx.Response:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        return await client.get(path)


def _sample_item(uid: int, rank: int, growth: int = 50000) -> RankBoardItem:
    return RankBoardItem(
        unionId=uid,
        name=f"测试军团_{uid}",
        global_rank=rank,
        growth_rank=rank,
        today_rank=rank,
        prev_rank=rank + 2,
        rank_change=2,
        is_new=False,
        total_contribution=100_000_000 - rank * 100_000,
        prev_contribution=99_950_000 - rank * 100_000,
        growth=growth,
        daily_avg=growth,
        level=80,
        members_num=95,
        members_change=1,
    )


def test_health_endpoint():
    res = asyncio.run(_get("/api/health"))
    assert res.status_code == 200
    body = res.json()
    assert body["success"] is True
    assert body["data"]["database"] == "postgresql"


def test_unknown_api_returns_404_json():
    res = asyncio.run(_get("/api/does-not-exist"))
    assert res.status_code == 404
    body = res.json()
    assert body["success"] is False


def test_rank_invalid_period_returns_400():
    res = asyncio.run(_get("/api/rank?period=invalid_period"))
    assert res.status_code == 400
    assert res.json()["success"] is False


def test_rank_paginated_contract():
    sample_items = [_sample_item(1000 + i, i) for i in range(1, 26)]
    mock_board = RankBoardResponse(
        meta=RankBoardMeta(
            period="last_1h",
            dateRange="2026-12-18 12:00 ~ 2026-12-18 13:00 (近1小时)",
            startPoint="2026-12-18 12:00",
            endPoint="2026-12-18 13:00",
            dayCount=0.04,
            minDate="2026-12-02",
            maxDate="2026-12-18",
            latestHour=13,
            cached=False,
            cachedAt="2026-12-18T05:00:00+00:00",
        ),
        summary=RankBoardSummary(totalUnions=1000),
        topThree=sample_items[:3],
        primaryMax=50000,
        myUnionItem=sample_items[3],
        myUnionFilteredIndex=3,
        pagination=PaginationInfo(
            page=1,
            pageSize=25,
            totalFilteredCount=1000,
            totalPages=40,
        ),
        items=sample_items,
    )

    with patch(
        "app.routers.rank.RankService.get_rank_board_page",
        new=AsyncMock(return_value=mock_board),
    ) as mock_fn:
        res = asyncio.run(_get("/api/rank?period=last_1h&page=1&pageSize=25&myUnionId=1004"))
        assert res.status_code == 200
        body = res.json()
        assert body["success"] is True
        data = body["data"]
        assert len(data["items"]) == 25
        assert len(data["topThree"]) == 3
        assert data["pagination"]["totalFilteredCount"] == 1000
        assert data["myUnionItem"]["unionId"] == 1004
        assert data["items"][0]["global_rank"] == 1
        mock_fn.assert_awaited_once()


def test_excel_custom_rank_and_chart_generation():
    items = [_sample_item(1241, 1, 1275000), _sample_item(1761, 2, 860000)]
    xlsx_bytes = ExcelService.create_custom_rank_excel(
        items,
        title="2026-12-17 军队1小时增长排名",
        sheet_name="1小时增长排名",
        show_daily_avg=False,
        growth_label="1小时增长",
    )
    wb = load_workbook(BytesIO(xlsx_bytes))
    ws = wb.active
    assert ws is not None
    assert ws.cell(row=1, column=1).value == "2026-12-17 军队1小时增长排名"
    assert ws.cell(row=2, column=6).value == "1小时增长"
    assert ws.cell(row=3, column=2).value == 1241

    chart = ChartDataResponse(
        labels=["2026-12-18 12:00", "2026-12-18 13:00"],
        datasets=[ChartDataset(unionId=1241, label="绝世龙舞", data=[10000, 15000])],
    )
    chart_bytes = ExcelService.create_chart_data_excel(chart, "growth", "2026-12-18 12:00 ~ 13:00")
    wb2 = load_workbook(BytesIO(chart_bytes))
    ws2 = wb2.active
    assert ws2 is not None
    assert ws2.cell(row=6, column=1).value == "总增长量"
    assert ws2.cell(row=6, column=2).value == 25000


def test_hourly_range_only_loads_hours():
    from app.schemas import UnionHourlyPoint

    point = UnionHourlyPoint(label="12-17 01:00", date="2026-12-17", hour=1, contribution=105, growth=5)
    with (
        patch("app.routers.rank.RankService.get_union_hourly", new=AsyncMock(return_value=[point])) as hourly,
        patch("app.routers.rank.RankService.get_union_detail", new=AsyncMock()) as detail,
        patch("app.routers.rank.track_event_async"),
    ):
        response = asyncio.run(_get("/api/unions/42/hourly?hours=72"))
        assert response.status_code == 200
        assert response.json()["data"] == [point.model_dump()]
        assert asyncio.run(_get("/api/unions/42/hourly?hours=169")).status_code == 422
        hourly.assert_awaited_once_with(42, 72)
        detail.assert_not_awaited()
