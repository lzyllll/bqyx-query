"""轻量级进程内 LRU + TTL 缓存。"""

from __future__ import annotations

import time
from collections import OrderedDict
from dataclasses import dataclass


@dataclass
class _Entry[T]:
    value: T
    expires_at: float
    cached_at: float


class MemoryCache:
    def __init__(self, max_entries: int = 200) -> None:
        self._store: OrderedDict[str, _Entry[object]] = OrderedDict()
        self._max_entries = max_entries

    def get(self, key: str) -> tuple[object, float] | None:
        entry = self._store.get(key)
        if entry is None:
            return None
        now = time.time()
        if now > entry.expires_at:
            self._store.pop(key, None)
            return None
        self._store.move_to_end(key)
        return entry.value, entry.cached_at

    def set(self, key: str, value: object, ttl_seconds: float) -> float:
        now = time.time()
        if key in self._store:
            self._store.move_to_end(key)
        elif len(self._store) >= self._max_entries:
            self._store.popitem(last=False)
        self._store[key] = _Entry(value=value, expires_at=now + ttl_seconds, cached_at=now)
        return now

    def delete(self, key: str) -> None:
        self._store.pop(key, None)

    def clear(self) -> None:
        self._store.clear()


app_cache = MemoryCache(max_entries=240)
