from __future__ import annotations

import asyncio
from datetime import datetime, timedelta
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.services.chart_service import CST, ChartService


@pytest.mark.parametrize(
    ("data_type", "has_midnight", "expected_first", "expected_last"),
    [("growth", True, None, 10), ("growth", False, None, None), ("total", True, 100, 340)],
)
def test_hourly_chart_through_next_midnight(data_type, has_midnight, expected_first, expected_last):
    start = datetime(2026, 12, 31, tzinfo=CST)
    end = start + timedelta(days=1)
    rows = [
        {
            "union_id": 1,
            "snap_at": start + timedelta(hours=hour),
            "contribution": 100 + hour * 10,
            "hourly_growth": 50 if hour == 0 else None,
        }
        for hour in range(25 if has_midnight else 24)
        if hour != 10
    ]
    pool = MagicMock()
    connection = pool.acquire.return_value.__aenter__.return_value
    connection.fetch = AsyncMock(return_value=rows)

    with (
        patch("app.services.chart_service.get_pool", return_value=pool),
        patch.object(ChartService, "_resolve_unions", return_value=[(1, "测试军队")]),
    ):
        data = asyncio.run(
            ChartService.get_chart_data(
                query_type="id",
                query_value="1",
                scale="hourly",
                data_type=data_type,
                start_date="2026-12-31T00:00",
                end_date="2027-01-01T00:00",
            )
        )

    assert connection.fetch.await_args.args[2:] == (start, end)
    assert len(data.labels) == len(data.datasets[0].data) == 25
    assert data.labels[0] == "2026-12-31 00:00"
    assert data.labels[-1] == "2027-01-01 00:00"
    assert data.datasets[0].data[0] == expected_first
    assert data.datasets[0].data[10] is None
    assert data.datasets[0].data[-1] == expected_last


def test_union_names_keep_order_and_missing_ids():
    pool = MagicMock()
    connection = pool.acquire.return_value.__aenter__.return_value
    connection.fetch = AsyncMock(return_value=[{"union_id": 8, "name": "星辰"}])
    with patch("app.services.chart_service.get_pool", return_value=pool):
        names = asyncio.run(ChartService.union_names("9，8, 9 0 invalid 12"))
    assert list(names.items()) == [(9, None), (8, "星辰"), (12, None)]
    assert connection.fetch.await_args.args[1] == [9, 8, 12]
