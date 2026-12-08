"""
Platform models — SaaS super-admin layer.
Subscription plans, feature flags, and tenant entitlements.
Stored in the shared 'public' schema.
"""
from __future__ import annotations

import uuid
from typing import Optional
from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, String, UniqueConstraint, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from typing import List

from app.models.base import PublicBaseModel


# ── All EduOS feature keys ──────────────────────────────────────────────────
# Used in plan_features and tenant_feature_overrides.
ALL_FEATURES = [
    # Core EduOS modules
    "students",
    "staff",
    "classes",
    "attendance",
    "timetable",
    "exams",
    "assignments",
    "notifications",
    "id_cards",
    # Finance / Accounting modules (from accounting merge)
    "fees",
    "payroll",
    "general_ledger",
    "banking",
    "inventory",
    "assets",
    "payables",
    "compliance",
    # Operations modules
    "hostel",
    "transport",
    "library",
    "kitchen",
    "maintenance",
    # Platform
    "ai_features",
    "parent_portal",
    "safety",
]

PLAN_PRESETS = {
    "basic": [
        "students", "staff", "classes", "attendance",
        "timetable", "exams", "assignments", "notifications", "id_cards",
    ],
    "standard": [
        "students", "staff", "classes", "attendance",
        "timetable", "exams", "assignments", "notifications", "id_cards",
        "fees", "payroll", "general_ledger", "banking", "payables",
        "parent_portal",
    ],
    "premium": ALL_FEATURES,
}


class SubscriptionPlan(PublicBaseModel):
    """
    A named tier offered by the SaaS platform (e.g. Basic, Standard, Premium).
    Defines which feature keys are included.
    """
    __tablename__ = "subscription_plans"
    __table_args__ = (UniqueConstraint("code", name="uq_subscription_plans_code"),)

    code: Mapped[str] = mapped_column(String(32), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    tier: Mapped[str] = mapped_column(String(16), nullable=False, default="basic")  # basic/standard/premium
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    features: Mapped[List["PlanFeature"]] = relationship("PlanFeature", cascade="all, delete-orphan")


class PlanFeature(PublicBaseModel):
    """Feature keys included in a subscription plan."""
    __tablename__ = "plan_features"
    __table_args__ = (UniqueConstraint("plan_id", "feature_key", name="uq_plan_features_scope"),)

    plan_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("subscription_plans.id", ondelete="CASCADE"), nullable=False
    )
    feature_key: Mapped[str] = mapped_column(String(100), nullable=False)


class TenantSubscription(PublicBaseModel):
    """Links a tenant to a subscription plan."""
    __tablename__ = "tenant_subscriptions"
    __table_args__ = (UniqueConstraint("tenant_id", name="uq_tenant_subscriptions_tenant"),)

    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False
    )
    plan_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("subscription_plans.id", ondelete="RESTRICT"), nullable=False
    )
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="active")  # active/suspended/expired
    expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    plan: Mapped["SubscriptionPlan"] = relationship("SubscriptionPlan")


class TenantFeatureOverride(PublicBaseModel):
    """
    Per-tenant feature toggle overrides (grant or revoke features individually
    without changing the plan).
    """
    __tablename__ = "tenant_feature_overrides"
    __table_args__ = (UniqueConstraint("tenant_id", "feature_key", name="uq_tenant_feature_overrides_scope"),)

    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False
    )
    feature_key: Mapped[str] = mapped_column(String(100), nullable=False)
    is_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False)
