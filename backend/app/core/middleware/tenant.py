"""
Tenant Resolution Middleware
Resolves tenant from subdomain or X-Tenant-ID header,
sets schema context for database session.
"""
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)

# Public paths that don't require tenant resolution
PUBLIC_PATHS = {
    "/health",
    "/",
    "/api/docs",
    "/api/redoc",
    "/api/openapi.json",
    "/api/v1/auth/login",
    "/api/v1/auth/refresh",
    "/api/v1/auth/register",
    "/api/v1/auth/forgot-password",
    "/api/v1/auth/reset-password",
    "/api/v1/auth/change-password",
    "/api/v1/auth/me",          # Global user profile
    "/api/v1/tenants",          # Super-admin tenant creation (POST)
    "/api/v1/tenants/me",       # Tenant resolution by JWT — no X-Tenant-ID needed
    "/api/v1/system/health",
}


class TenantMiddleware(BaseHTTPMiddleware):
    """
    Multi-tenant middleware — resolves tenant from:
    1. X-Tenant-ID header (API clients, mobile apps)
    2. Subdomain (e.g., school1.eduos.com → schema: tenant_school1)
    Falls back gracefully for public/system paths.
    """

    async def dispatch(self, request: Request, call_next) -> Response:
        # Skip tenant resolution for OPTIONS requests (CORS preflight) and public paths
        if request.method == "OPTIONS" or self._is_public_path(request.url.path):
            request.state.tenant_id = None
            request.state.tenant_schema = "public"
            return await call_next(request)

        tenant_id = await self._resolve_tenant(request)

        if not tenant_id:
            return JSONResponse(
                status_code=400,
                content={
                    "success": False,
                    "error": {
                        "code": "TENANT_REQUIRED",
                        "message": "Tenant identification required. Provide X-Tenant-ID header.",
                    },
                },
            )

        # Store tenant info on request state
        request.state.tenant_id = tenant_id
        request.state.tenant_schema = f"tenant_{tenant_id}"

        # Set context variable for DB session
        from app.core.database import set_tenant_schema
        set_tenant_schema(f"tenant_{tenant_id}")

        # Add tenant to structured log context
        import structlog
        structlog.contextvars.bind_contextvars(tenant_id=tenant_id)

        response = await call_next(request)

        # Add tenant header to response for debugging
        response.headers["X-Tenant-ID"] = tenant_id
        return response

    async def _resolve_tenant(self, request: Request) -> str | None:
        """Resolve tenant ID from header or subdomain."""
        # 1. Check header (priority)
        tenant_id = request.headers.get(settings.TENANT_HEADER)
        if tenant_id:
            return tenant_id.lower().strip()

        # 2. Check subdomain
        host = request.headers.get("host", "")
        suffix = settings.TENANT_SUBDOMAIN_SUFFIX
        if host.endswith(suffix):
            subdomain = host[: -len(suffix)]
            if subdomain and subdomain not in ("www", "api", "admin"):
                return subdomain.lower()

        return None

    def _is_public_path(self, path: str) -> bool:
        """Check if the path is exempt from tenant resolution."""
        if path in PUBLIC_PATHS:
            return True
        # Check prefix matches
        public_prefixes = ("/health", "/api/docs", "/api/redoc", "/api/v1/system/", "/api/v1/platform")
        return any(path.startswith(p) for p in public_prefixes)
