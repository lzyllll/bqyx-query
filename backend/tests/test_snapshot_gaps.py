from datetime import UTC, datetime

from app.services.snapshot_gaps import CST, summarize_batches


def batch(day, hour, status="completed", count=2000):
    return {
        "snap_at": datetime(2026, 12, day, hour, tzinfo=CST).astimezone(UTC),
        "status": status,
        "union_count": count,
    }


def test_first_partial_day_and_midnight_gap():
    data = summarize_batches(
        [batch(20, 1), batch(18, 22), batch(20, 2, "running")],
        datetime(2026, 12, 20, 2, 10, tzinfo=CST),
    )
    assert data["start"] == "2026-12-18 22:00"
    assert data["end"] == "2026-12-20 01:00"
    assert [len(d["gaps"]) for d in data["days"]] == [1, 24, 1]
    assert data["days"][-1]["gaps"] == [{"hour": 0, "status": "missing"}]


def test_status_only_and_missing_tail():
    rows = [batch(20, 1, count=0), batch(20, 2, "failed"), batch(20, 3, "running")]
    now = datetime(2026, 12, 20, 5, 30, tzinfo=CST)
    data = summarize_batches(rows, now)
    assert [g["status"] for g in data["days"][0]["gaps"]] == [
        "failed", "running", "missing"
    ]
    assert summarize_batches([batch(20, 5)], now)["days"][0]["gaps"] == []
    assert summarize_batches([batch(20, 5, "failed")], now)["days"][0]["gaps"]
    assert summarize_batches([batch(20, 6)], now)["days"] == []
    assert summarize_batches([], now)["days"] == []
