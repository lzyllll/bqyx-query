"""按北京时间核对采集批次，不扫描军队明细表。"""

from datetime import datetime, timedelta, timezone

from app.db import get_pool

CST = timezone(timedelta(hours=8))


def summarize_batches(rows, now: datetime) -> dict:
    current = now.astimezone(CST).replace(minute=0, second=0, microsecond=0)
    batches = {
        row["snap_at"].astimezone(CST): row["status"]
        for row in rows
        if row["snap_at"] <= current
    }
    # 当前整点仍可能正在入库，只在明确成功或失败后纳入。
    end = current
    if batches.get(current) in (None, "running"):
        end -= timedelta(hours=1)
    if not batches or min(batches) > end:
        return {"start": None, "end": None, "days": []}

    start = min(batches)
    days = []
    cursor = start
    while cursor <= end:
        day = cursor.date()
        first = cursor.hour
        last = end.hour if day == end.date() else 23
        gaps = []
        while cursor.date() == day and cursor <= end:
            status = batches.get(cursor, "missing")
            if status != "completed":
                gaps.append({"hour": cursor.hour, "status": status})
            cursor += timedelta(hours=1)
        days.append({"date": day.isoformat(), "first": first, "last": last, "gaps": gaps})
    return {
        "start": start.strftime("%Y-%m-%d %H:00"),
        "end": end.strftime("%Y-%m-%d %H:00"),
        "days": days,
    }


async def get_snapshot_gaps() -> dict:
    rows = await get_pool().fetch("SELECT snap_at, status FROM snapshot_batches")
    return summarize_batches(rows, datetime.now(CST))
