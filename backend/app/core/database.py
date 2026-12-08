"""
Async Database Engine — SQLAlchemy 2.0 with connection pooling
Supports schema-per-tenant multi-tenancy pattern.
"""
from contextvars import ContextVar
from typing import AsyncGenerator, Optional

from sqlalchemy import event, text
from sqlalchemy.ext.asyncio import (
    AsyncConnection,
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)

# Context variable to hold current tenant schema per request
_tenant_schema: ContextVar[str] = ContextVar("tenant_schema", default="public")

# Global engine instance
_engine: Optional[AsyncEngine] = None
_session_factory: Optional[async_sessionmaker] = None


async def create_db_engine() -> None:
    """Initialize the database engine with optimized connection pool."""
    global _engine, _session_factory

    _engine = create_async_engine(
        settings.DATABASE_URL,
        pool_size=settings.DATABASE_POOL_SIZE,
        max_overflow=settings.DATABASE_MAX_OVERFLOW,
        pool_timeout=settings.DATABASE_POOL_TIMEOUT,
        pool_recycle=settings.DATABASE_POOL_RECYCLE,
        pool_pre_ping=True,           # Detect stale connections
        echo=settings.APP_DEBUG,      # SQL logging in dev
        echo_pool=False,
        future=True,
    )

    _session_factory = async_sessionmaker(
        bind=_engine,
        class_=AsyncSession,
        expire_on_commit=False,       # Avoid lazy loading issues
        autocommit=False,
        autoflush=False,
    )

    logger.info("Database engine initialized", pool_size=settings.DATABASE_POOL_SIZE)


async def close_db_engine() -> None:
    """Dispose the database engine on shutdown."""
    global _engine
    if _engine:
        await _engine.dispose()
        logger.info("Database engine disposed")


def set_tenant_schema(schema: str) -> None:
    """Set the active tenant schema for the current async context."""
    _tenant_schema.set(schema)


def get_tenant_schema() -> str:
    """Get the active tenant schema for the current async context."""
    return _tenant_schema.get()


async def get_db_session() -> AsyncGenerator[AsyncSession, None]:
    """
    FastAPI dependency — yields an async DB session with tenant schema set.
    Automatically commits on success, rolls back on exception.
    """
    if _session_factory is None:
        raise RuntimeError("Database not initialized. Call create_db_engine() first.")

    async with _session_factory() as session:
        # Set search_path to the tenant schema for this session
        schema = get_tenant_schema()
        await session.execute(text(f'SET search_path TO "{schema}", public'))
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


async def create_tenant_schema(schema_name: str, conn: AsyncConnection) -> None:
    """
    Create a new PostgreSQL schema for a tenant.
    Called during tenant onboarding.
    """
    # Sanitize schema name to prevent SQL injection
    safe_name = "".join(c for c in schema_name if c.isalnum() or c == "_")
    await conn.execute(text(f'CREATE SCHEMA IF NOT EXISTS "{safe_name}"'))
    logger.info("Tenant schema created", schema=safe_name)


async def drop_tenant_schema(schema_name: str, conn: AsyncConnection) -> None:
    """Drop a tenant's schema (used for cleanup/offboarding)."""
    safe_name = "".join(c for c in schema_name if c.isalnum() or c == "_")
    await conn.execute(text(f'DROP SCHEMA IF EXISTS "{safe_name}" CASCADE'))
    logger.warning("Tenant schema dropped", schema=safe_name)


class Base(DeclarativeBase):
    """SQLAlchemy declarative base for all models."""
    pass


# Convenient alias used by all routers
get_db = get_db_session

