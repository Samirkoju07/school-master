from sqlalchemy import String, ForeignKey, JSON
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column
import uuid

from app.models.base import PublicBaseModel

from typing import Optional

class TenantBranding(PublicBaseModel):
    __tablename__ = "tenant_branding"

    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False, unique=True, index=True)
    primary_color: Mapped[str] = mapped_column(String(7), nullable=False, default="#000000")
    logo_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    paper_design_settings: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
