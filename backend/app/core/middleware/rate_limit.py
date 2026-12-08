"""
Rate Limiting Middleware — Redis sliding window algorithm.
Protects API from abuse, per-IP and per-tenant limits.
"""
import time
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)

EXEMPT_PATHS = {"/health", "/", "/api/docs", "/api/redoc"}


class RateLimitMiddleware(BaseHTTPMiddleware):
    """
    Sliding window rate limiter using Redis.
    Limits: settings.RATE_LIMIT_PER_MINUTE requests per minute per IP.
    """

    async def dispatch(self, request: Request, call_next) -> Response:
        if request.url.path in EXEMPT_PATHS:
            return await call_next(request)

        try:
            client_ip = self._get_client_ip(request)
            is_limited, remaining, reset_at = await self._check_rate_limit(client_ip)

            if is_limited:
                return JSONResponse(
                    status_code=429,
                    content={
                        "success": False,
                        "error": {
                            "code": "RATE_LIMITED",
                            "message": "Too many requests. Please slow down.",
                        },
                    },
                    headers={
                        "X-RateLimit-Limit": str(settings.RATE_LIMIT_PER_MINUTE),
                        "X-RateLimit-Remaining": "0",
                        "X-RateLimit-Reset": str(reset_at),
                        "Retry-After": str(60),
                    },
                )
        except Exception as exc:
            # Don't block requests if Redis is down
            logger.warning("Rate limit check failed, bypassing", error=str(exc))
            return await call_next(request)

        response = await call_next(request)
        try:
            response.headers["X-RateLimit-Limit"] = str(settings.RATE_LIMIT_PER_MINUTE)
            response.headers["X-RateLimit-Remaining"] = str(remaining)
            response.headers["X-RateLimit-Reset"] = str(reset_at)
        except Exception:
            pass
        return response

    async def _check_rate_limit(self, client_id: str) -> tuple[bool, int, int]:
        """Sliding window rate limit check using Redis sorted set."""
        from app.core.redis import get_redis
        redis = get_redis()

        now = time.time()
        window_start = now - 60  # 1 minute window
        key = f"rl:{client_id}"

        pipe = redis.pipeline()
        pipe.zremrangebyscore(key, 0, window_start)  # Remove old entries
        pipe.zadd(key, {str(now): now})               # Add current request
        pipe.zcard(key)                                # Count requests
        pipe.expire(key, 60)                           # Expire key after 60s
        results = await pipe.execute()

        request_count = results[2]
        limit = settings.RATE_LIMIT_PER_MINUTE
        remaining = max(0, limit - request_count)
        is_limited = request_count > limit
        reset_at = int(now) + 60

        return is_limited, remaining, reset_at

    def _get_client_ip(self, request: Request) -> str:
        """Extract real client IP (handles proxies)."""
        forwarded = request.headers.get("X-Forwarded-For")
        if forwarded:
            return forwarded.split(",")[0].strip()
        return request.client.host if request.client else "unknown"
