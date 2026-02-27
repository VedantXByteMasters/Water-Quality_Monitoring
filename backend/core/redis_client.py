"""Redis client for Pub/Sub, queuing, caching, and rate limiting"""
import logging
import redis.asyncio as redis
from core.config import settings

logger = logging.getLogger(__name__)

_redis: redis.Redis | None = None


async def init_redis():
    global _redis
    _redis = redis.from_url(settings.REDIS_URL, decode_responses=True)
    await _redis.ping()
    logger.info("Redis connected")


async def close_redis():
    if _redis:
        await _redis.close()


def get_redis() -> redis.Redis:
    return _redis


async def publish(channel: str, message: str):
    await _redis.publish(channel, message)


async def rate_limit_check(tenant_id: str, limit: int = None) -> bool:
    """Sliding window rate limit. Returns True if allowed."""
    key = f"rate:{tenant_id}"
    limit = limit or settings.RATE_LIMIT_PER_MINUTE
    current = await _redis.incr(key)
    if current == 1:
        await _redis.expire(key, 60)
    return current <= limit
