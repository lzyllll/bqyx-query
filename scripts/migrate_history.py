# /// script
# requires-python = ">=3.10"
# dependencies = ["pymongo>=4.10,<5", "psycopg[binary]>=3.2,<4", "python-dotenv>=1"]
# ///
"""按北京时间从新到旧迁移。默认只校验并下载一天，--apply 才写入。"""

import argparse
import logging
import os
import sqlite3
import time
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import psycopg
from bson import BSON, ObjectId
from dotenv import dotenv_values
from pymongo import MongoClient
from pymongo.errors import AutoReconnect

CST = timezone(timedelta(hours=8))
LOG = logging.getLogger("history")
BATCH = 250


def inventory(collection):
    # 日期不是索引首列，只做一次集合扫描，后续按 _id 索引范围取数。
    rows = list(
        collection.aggregate(
            [
                {
                    "$group": {
                        "_id": "$date",
                        "lo": {"$min": "$_id"},
                        "hi": {"$max": "$_id"},
                        "docs": {"$sum": 1},
                        "hours": {"$sum": {"$size": "$history"}},
                        "last": {"$max": {"$max": "$history.hour"}},
                    }
                },
                {"$sort": {"_id": -1}},
            ]
        )
    )
    if not rows:
        raise ValueError("源集合为空")
    for item in rows:
        date.fromisoformat(item["_id"])
        if not item["hours"] or not 0 <= item["last"] <= 23:
            raise ValueError(f"日期无有效快照 {item['_id']}")
    return rows


def cache(path):
    db = sqlite3.connect(path)
    db.execute(
        "CREATE TABLE IF NOT EXISTS parts(day TEXT,id BLOB PRIMARY KEY,doc BLOB)"
    )
    db.execute("CREATE TABLE IF NOT EXISTS progress(day TEXT PRIMARY KEY,stamp TEXT)")
    return db


def mark(db, key, value):
    db.execute("REPLACE INTO progress VALUES(?,?)", (key, value))


def stamp(item):
    return f"{item['lo']}:{item['hi']}:{item['docs']}:{item['hours']}:{item['last']}"


def download(collection, db, item):
    day = item["_id"]
    current = stamp(item)
    if db.execute("SELECT stamp FROM progress WHERE day='partial'").fetchone() != (
        current,
    ):
        with db:
            db.execute("DELETE FROM parts")
            mark(db, "partial", current)
    count, low = db.execute(
        "SELECT count(*),min(id) FROM parts WHERE day=?", (day,)
    ).fetchone()
    started = time.monotonic()
    initial = count
    errors = 0
    while count < item["docs"]:
        bounds = {"$gte": item["lo"]}
        if low:
            bounds["$lt"] = ObjectId(low)
        else:
            bounds["$lte"] = item["hi"]
        try:
            batch = list(
                collection.find(
                    {"date": day, "_id": bounds},
                    {"unionId": 1, "name": 1, "history": 1},
                )
                .hint("_id_")
                .sort("_id", -1)
                .limit(BATCH)
                .batch_size(BATCH)
            )
        except AutoReconnect as exc:
            errors += 1
            if errors > 8:
                raise
            LOG.warning("%s %s 网络重试 %d", day, type(exc).__name__, errors)
            time.sleep(min(60, 5 * errors))
            continue
        if not batch:
            raise ValueError(f"{day} 源记录数发生变化，停止当前日期")
        errors = 0
        with db:
            db.executemany(
                "INSERT INTO parts VALUES(?,?,?)",
                [(day, doc["_id"].binary, BSON.encode(doc)) for doc in batch],
            )
        count += len(batch)
        low = batch[-1]["_id"].binary
        speed = (count - initial) / (time.monotonic() - started)
        LOG.info(
            "%s 下载 %d/%d %.1f 文档/秒 当天剩余约 %.0f 秒",
            day,
            count,
            item["docs"],
            speed,
            (item["docs"] - count) / speed,
        )
    if count != item["docs"]:
        raise ValueError(f"{day} 文档数不匹配")
    return (
        BSON(raw).decode()
        for (raw,) in db.execute("SELECT doc FROM parts WHERE day=?", (day,))
    )


def metric(value, uid, field, at):
    n = int(value or 0)
    stored = min(2**63 - 1, max(-(2**63), n))
    if n != stored:
        LOG.warning("%s ID=%d %s=%d 超出 BIGINT，保存 %d", at, uid, field, n, stored)
    return stored


def prepare(docs, item):
    slots = defaultdict(dict)
    midnight = datetime.combine(
        date.fromisoformat(item["_id"]), datetime.min.time(), CST
    )
    for doc in docs:
        uid = int(doc["unionId"])
        name = (doc.get("name") or "").strip() or f"ID:{uid}"
        for h in doc["history"]:
            hour = h["hour"]
            if not 0 <= hour <= 23 or hour != int(hour):
                raise ValueError(f"无效小时 {hour}")
            at = midnight + timedelta(hours=int(hour))
            if uid in slots[at]:
                raise ValueError(f"重复快照 {at} ID={uid}")
            slots[at][uid] = (
                uid,
                name,
                int(h.get("contribution") or 0),
                int(h.get("level") or 0),
                int(h.get("members_num") or 0),
                *(metric(h.get(k), uid, k, at) for k in ("dps", "life", "money", "bs")),
            )
    if (
        sum(map(len, slots.values())) != item["hours"]
        or max(slots).hour != item["last"]
    ):
        raise ValueError(f"{midnight.date()} 快照数发生变化，请重新启动刷新清单")
    return slots


def ranked(slots):
    for at in sorted(slots):
        ordered = sorted(slots[at].values(), key=lambda r: (-r[2], r[0]))
        for rank, row in enumerate(ordered, 1):
            yield (at, at.date(), at.hour, rank, *row)


SQL = Path(__file__).with_suffix(".sql").read_text(encoding="utf8")


def publish(pg, slots, end):
    day = min(slots).date()
    expected = (
        sum(map(len, slots.values())),
        sum(len(v) for k, v in slots.items() if not k.hour),
        len(slots),
    )
    with pg.transaction():
        pg.execute("SET LOCAL TIME ZONE 'Asia/Shanghai'")
        pg.execute("SET LOCAL lock_timeout='15s'")
        pg.execute("SET LOCAL max_parallel_workers_per_gather=0")
        pg.execute("""CREATE TEMP TABLE stage (
            snap_at timestamptz, snap_date date, snap_hour smallint,total_rank smallint,
            union_id int,name varchar(128),contribution bigint,level smallint,
            members_num smallint,dps bigint,life bigint,money bigint,bs bigint,
            source_end timestamptz,PRIMARY KEY(snap_hour,union_id)
        ) ON COMMIT DROP""")
        with pg.cursor().copy("COPY stage FROM STDIN") as stream:
            for row in ranked(slots):
                stream.write_row((*row, end))
        pg.execute(SQL)
        actual = pg.execute("""
            SELECT (SELECT count(*) FROM union_hourly_snapshots WHERE snap_at BETWEEN b.lo AND b.hi),
                   (SELECT count(*) FROM union_daily_snapshots WHERE snap_date=b.day),
                   (SELECT count(*) FROM snapshot_batches WHERE status='completed'
                       AND snap_at BETWEEN b.lo AND b.hi)
            FROM bounds b""").fetchone()
        if actual != expected:
            raise RuntimeError(f"{day} 目标统计 {actual} 与源 {expected} 不符，回滚")
    return actual


def run(collection, db, dsn, apply):
    items = inventory(collection)
    end = datetime.fromisoformat(items[0]["_id"]).replace(
        hour=items[0]["last"], tzinfo=CST
    )
    LOG.info(
        "范围 %s 至 %s，%d 天，共 %d 条小时记录",
        items[-1]["_id"],
        end,
        len(items),
        sum(i["hours"] for i in items),
    )
    for idx, item in enumerate(items, 1):
        day = item["_id"]
        if db.execute("SELECT stamp FROM progress WHERE day=?", (day,)).fetchone() == (
            stamp(item),
        ):
            continue
        started = time.monotonic()
        slots = prepare(download(collection, db, item), item)
        if not apply:
            LOG.info("%s 校验完成，%d 个整点，未写入 PG", day, len(slots))
            return
        write_start = time.monotonic()
        with psycopg.connect(dsn, autocommit=True, connect_timeout=15) as pg:
            counts = publish(pg, slots, end)
        # 只在 PG 已经提交之后推进进度。此处中断，重跑同一天也不会重复插入。
        with db:
            mark(db, day, stamp(item))
            db.execute("DELETE FROM parts")
            db.execute("DELETE FROM progress WHERE day='partial'")
        LOG.info(
            "[%d/%d] %s 已提交 小时/日/批次=%s 写入 %.1fs 合计 %.1fs",
            idx,
            len(items),
            day,
            counts,
            time.monotonic() - write_start,
            time.monotonic() - started,
        )
    LOG.info("迁移完成")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mongo-env", type=Path, default=Path("mongodb.env"))
    parser.add_argument("--pg-env", type=Path, default=Path(".env"))
    parser.add_argument("--state", type=Path, default=Path("data/mongo-history.sqlite"))
    parser.add_argument("--apply", action="store_true", help="按天覆盖并提交，不备份")
    args = parser.parse_args()
    uri = os.getenv("MONGO_URI") or dotenv_values(
        args.mongo_env, interpolate=False
    ).get("URL")
    settings = {**dotenv_values(args.pg_env, interpolate=False), **os.environ}
    dsn = settings.get("PG_URI") or settings.get("DATABASE_URL")
    if not uri or (args.apply and not dsn):
        parser.error("请提供 mongodb.env 的 URL 或 MONGO_URI；写入时还需要 PG_URI")
    os.umask(0o077)
    args.state.parent.mkdir(parents=True, exist_ok=True)
    db = cache(args.state)
    try:
        if os.name == "posix":
            import fcntl

            lock = args.state.with_suffix(".lock").open("a")
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        with MongoClient(
            uri, compressors="zlib", maxPoolSize=1, socketTimeoutMS=180000
        ) as mongo:
            run(mongo.bqyx_union.uniondailies, db, dsn, args.apply)
    finally:
        db.close()


if __name__ == "__main__":
    logging.basicConfig(
        level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s"
    )
    main()
