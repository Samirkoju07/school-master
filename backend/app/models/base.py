"""
Base SQLAlchemy Model — Shared by all engine and module models.
Includes: UUID primary key, tenant awareness, soft delete, timestamps.
"""
import uuid
from datetime import datetime
from typing import Optional

from sqlalchemy import Boolean, DateTime, String, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class TimestampMixin:
    """Adds created_at and updated_at timestamps."""
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class SoftDeleteMixin:
    """Adds soft delete support — records are never truly deleted."""
    is_deleted: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
        index=True,
    )
    deleted_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )


class BaseModel(Base, TimestampMixin, SoftDeleteMixin):
    """
    Abstract base model for all EduOS entities.
    
    Features:
    - UUID primary key (no integer IDs exposed externally)
    - created_by / updated_by tracking
    - Soft delete
    - Timestamps
    """
    __abstract__ = True

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        index=True,
    )
    created_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        nullable=True,
        index=True,
    )
    updated_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        nullable=True,
    )

    def soft_delete(self, deleted_by: Optional[uuid.UUID] = None) -> None:
        """Mark record as deleted without removing from DB."""
        self.is_deleted = True
        self.deleted_at = datetime.utcnow()
        if deleted_by:
            self.updated_by = deleted_by

    def to_dict(self) -> dict:
        """Convert model to dictionary (excludes sensitive fields)."""
        return {
            col.name: getattr(self, col.name)
            for col in self.__table__.columns
            if col.name not in ("password_hash",)
        }


class TenantBaseModel(BaseModel):
    """
    Base model for tenant-scoped entities.
    Used in tenant schemas — tenant_id is implicit via schema.
    """
    __abstract__ = True

    # Kept for cross-tenant operations (super-admin, analytics)
    tenant_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        nullable=True,
        index=True,
    )


class PublicBaseModel(BaseModel):
    """
    Base model for platform-level entities (tenants, plans, billing).
    Lives in the 'public' schema.
    """
    __abstract__ = True
