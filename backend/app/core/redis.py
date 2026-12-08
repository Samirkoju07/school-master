"""
Redis Client — Async Redis with connection pooling.
Provides cache, session, and pub/sub utilities.
"""
from typing import Any, Optional
import json

import redis.asyncio as aioredis
from redis.asyncio import Redis

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)

_redis_client: Optional[Redis] = None
_cache_client: Optional[Redis] = None


async def init_redis() -> None:
    """Initialize Redis connection pool."""
    global _redis_client, _cache_client

    _redis_client = aioredis.from_url(
        settings.REDIS_URL,
        encoding="utf-8",
        decode_responses=True,
        max_connections=50,
    )
    _cache_client = aioredis.from_url(
        settings.REDIS_URL.replace("/0", f"/{settings.REDIS_CACHE_DB}"),
        encoding="utf-8",
        decode_responses=True,
        max_connections=50,
    )

    # Test connection
    try:
        await _redis_client.ping()
        logger.info("Redis connected successfully")
    except Exception as e:
        logger.warning(f"Redis connection failed on startup: {e}. The application will continue without Redis but some features may not work until Redis is available.")

async def close_redis() -> None:
    """Close Redis connections."""
    global _redis_client, _cache_client
    if _redis_client:
        await _redis_client.aclose()
    if _cache_client:
        await _cache_client.aclose()
    logger.info("Redis connections closed")


def get_redis() -> Redis:
    """Get the main Redis client."""
    if _redis_client is None:
        raise RuntimeError("Redis not initialized")
    return _redis_client


def get_cache() -> Redis:
    """Get the cache Redis client."""
    if _cache_client is None:
        raise RuntimeError("Redis cache not initialized")
    return _cache_client


class CacheService:
    """
    High-level cache service with JSON serialization.
    Follows cache-aside pattern for scalable caching.
    """

    def __init__(self, prefix: str = "eduos", ttl: int = 3600):
        self.prefix = prefix
        self.default_ttl = ttl

    def _make_key(self, key: str, tenant_id: Optional[str] = None) -> str:
        """Build namespaced cache key."""
        parts = [self.prefix]
        if tenant_id:
            parts.append(f"t:{tenant_id}")
        parts.append(key)
        return ":".join(parts)

    async def get(self, key: str, tenant_id: Optional[str] = None) -> Optional[Any]:
        """Get value from cache."""
        cache = get_cache()
        full_key = self._make_key(key, tenant_id)
        value = await cache.get(full_key)
        if value is None:
            return None
        return json.loads(value)

    async def set(
        self,
        key: str,
        value: Any,
        tenant_id: Optional[str] = None,
        ttl: Optional[int] = None,
    ) -> None:
        """Set value in cache with optional TTL."""
        cache = get_cache()
        full_key = self._make_key(key, tenant_id)
        await cache.setex(
            full_key,
            ttl or self.default_ttl,
            json.dumps(value, default=str),
        )

    async def delete(self, key: str, tenant_id: Optional[str] = None) -> None:
        """Delete a cache key."""
        cache = get_cache()
        full_key = self._make_key(key, tenant_id)
        await cache.delete(full_key)

    async def invalidate_pattern(self, pattern: str, tenant_id: Optional[str] = None) -> int:
        """Invalidate all keys matching a pattern (use sparingly)."""
        cache = get_cache()
        full_pattern = self._make_key(pattern, tenant_id)
        keys = await cache.keys(full_pattern)
        if keys:
            return await cache.delete(*keys)
        return 0


# Default cache service instance
cache = CacheService()
