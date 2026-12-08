"""
Tenant models — Represents the core tenant (organization/school) entities.
"""
from __future__ import annotations

from typing import Optional

from sqlalchemy import Boolean, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import PublicBaseModel
from sqlalchemy.dialects.postgresql import JSONB


class Tenant(PublicBaseModel):
    """
    Core tenant record. Stored in the shared 'public' schema.
    Each tenant gets its own dedicated schema (e.g., tenant_{id}).
    """
    __tablename__ = "tenants"

    name: Mapped[str] = mapped_column(String(100), nullable=False)
    subdomain: Mapped[str] = mapped_column(String(63), unique=True, index=True, nullable=False)
    custom_domain: Mapped[Optional[str]] = mapped_column(String(255), unique=True, nullable=True)
    schema_name: Mapped[str] = mapped_column(String(63), unique=True, nullable=False)

    # Status flags
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_suspended: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    # Contact info
    contact_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    contact_phone: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)

    # Address / location
    address: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    city: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    country: Mapped[str] = mapped_column(String(100), nullable=False, default="Nepal")

    # Branding / config
    logo_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    timezone: Mapped[str] = mapped_column(String(50), nullable=False, default="Asia/Kathmandu")
    id_card_theme: Mapped[str] = mapped_column(String(50), nullable=False, default="modern")
    signature_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    id_card_config: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True, server_default='{}')
    academic_config: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True, server_default='{}')

    # Plan / capacity
    max_students: Mapped[int] = mapped_column(Integer, nullable=False, default=500)
    max_teachers: Mapped[int] = mapped_column(Integer, nullable=False, default=50)
    plan_type: Mapped[str] = mapped_column(String(50), nullable=False, default="basic")

    # Features
    attendance_type: Mapped[str] = mapped_column(String(50), default="daily", nullable=False) # 'daily' or 'period'
    working_days: Mapped[str] = mapped_column(String(50), default="1,2,3,4,5,6", nullable=False) # 1=Mon, 7=Sun
    grading_system: Mapped[str] = mapped_column(String(20), default='both', nullable=False)  # 'percentage', 'grade', 'both'

