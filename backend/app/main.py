"""
EduOS Backend — Main Application Entry Point
Production-ready FastAPI multi-tenant SaaS platform
"""
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
import os
from pathlib import Path

from app.core.config import settings
from app.engines.auth.router import router as auth_router
from app.core.database import create_db_engine, close_db_engine
from app.core.redis import init_redis, close_redis
from app.core.logging import setup_logging
from app.core.exceptions import register_exception_handlers
from app.core.middleware.tenant import TenantMiddleware
from app.core.middleware.rate_limit import RateLimitMiddleware
from app.core.middleware.logging import RequestLoggingMiddleware
from app.api.v1.router import api_router

# Setup structured logging early
setup_logging()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan — startup and shutdown events."""
    # ── Startup ──────────────────────────────────────────────────────────────────
    await create_db_engine()
    await init_redis()
    yield
    # ── Shutdown ──────────────────────────────────────────────────────────────────
    await close_db_engine()
    await close_redis()


def create_application() -> FastAPI:
    """Factory function to create the FastAPI application."""
    app = FastAPI(
        title=settings.APP_NAME,
        description="EduOS — Complete Education Operating System API",
        version=settings.APP_VERSION,
        docs_url="/api/docs" if settings.APP_DEBUG else None,
        redoc_url="/api/redoc" if settings.APP_DEBUG else None,
        openapi_url="/api/openapi.json" if settings.APP_DEBUG else None,
        lifespan=lifespan,
    )

    # ── Middleware (order matters — LAST added = FIRST executed on request) ──────
    # Inner middlewares first (last to run on requests)
    app.add_middleware(GZipMiddleware, minimum_size=1000)
    app.add_middleware(TenantMiddleware)
    app.add_middleware(RateLimitMiddleware)
    app.add_middleware(RequestLoggingMiddleware)
    # CORS must be outermost (added last) so it intercepts OPTIONS preflight
    # before any other middleware can reject it with a non-200 response
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "http://localhost:3001",
            "http://10.0.2.2:3000",   # Android emulator → host
            "http://10.0.2.2:8000",
        ] + [o for o in settings.ALLOWED_ORIGINS if o not in ["*", ""]],
        allow_origin_regex=(
            r"^http://(?:10(?:\.\d{1,3}){3}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2}|192\.168(?:\.\d{1,3}){2}):3000$"
            if settings.APP_ENV == "development"
            else None
        ),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # ── Exception Handlers ────────────────────────────────────────────────────────
    register_exception_handlers(app)

    # ── Routers ───────────────────────────────────────────────────────────────────
    app.include_router(api_router, prefix="/api/v1")
    app.include_router(auth_router, prefix="/api/v1/auth", tags=["Auth"])

    # ── Static Files (Uploads) ────────────────────────────────────────────────────
    upload_dir = Path(os.getcwd()) / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)
    app.mount("/uploads", StaticFiles(directory=str(upload_dir)), name="uploads")

    # ── Health Check ──────────────────────────────────────────────────────────────
    @app.get("/health", tags=["System"])
    async def health_check():
        return {
            "status": "healthy",
            "app": settings.APP_NAME,
            "version": settings.APP_VERSION,
            "environment": settings.APP_ENV,
        }

    @app.get("/", tags=["System"])
    async def root():
        return {"message": f"Welcome to {settings.APP_NAME} API", "docs": "/api/docs"}

    return app


app = create_application()
