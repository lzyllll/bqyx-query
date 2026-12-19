"""PostgreSQL asyncpg 连接池管理。"""

from __future__ import annotations

import logging

import asyncpg

from app.config import settings

logger = logging.getLogger("bqyx.db")

_pool: asyncpg.Pool | None = None


_USAGE_EVENTS_DDL = """
CREATE TABLE IF NOT EXISTS usage_events (
  id           BIGSERIAL    PRIMARY KEY,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  event_type   VARCHAR(32)  NOT NULL,
  feature_key  VARCHAR(64)  NOT NULL,
  feature_name VARCHAR(64)  NOT NULL,
  category     VARCHAR(32)  NOT NULL,
  target_label VARCHAR(128),
  duration_ms  INTEGER,
  visitor_hash VARCHAR(16),
  device_type  VARCHAR(16)  NOT NULL DEFAULT 'desktop',
  meta         JSONB        NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_usage_events_created_at
  ON usage_events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_usage_events_category_time
  ON usage_events (category, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_usage_events_feature_time
  ON usage_events (feature_key, created_at DESC);
"""


async def init_pool() -> asyncpg.Pool | None:
    """应用启动时初始化 asyncpg 连接池，并确保统计日志表存在。"""
    global _pool
    dsn = settings.resolved_pg_uri
    if not dsn:
        logger.warning("未检测到 PG_URI / DATABASE_URL，数据库接口将在配置后可用。")
        return None

    _pool = await asyncpg.create_pool(
        dsn=dsn,
        min_size=settings.pg_pool_min_size,
        max_size=settings.pg_pool_max_size,
        command_timeout=30.0,
        server_settings={"timezone": "Asia/Shanghai"},
    )
    try:
        async with _pool.acquire() as conn:
            await conn.execute(_USAGE_EVENTS_DDL)
    except (asyncpg.PostgresError, OSError, RuntimeError) as exc:
        logger.warning("初始化 usage_events 统计表失败（不影响主查询）: %s", exc)
    logger.info("PostgreSQL asyncpg 连接池初始化成功 (max_size=%s)", settings.pg_pool_max_size)
    return _pool


async def close_pool() -> None:
    """应用退出时优雅关闭连接池。"""
    global _pool
    if _pool is not None:
        await _pool.close()
        _pool = None
        logger.info("PostgreSQL asyncpg 连接池已关闭")


def get_pool() -> asyncpg.Pool:
    """获取当前可用连接池，未初始化时抛出 RuntimeError。"""
    if _pool is None:
        raise RuntimeError("PostgreSQL 未连接：请在 .env 中配置 PG_URI 后重启后端服务。")
    return _pool


def is_db_connected() -> bool:
    return _pool is not None
