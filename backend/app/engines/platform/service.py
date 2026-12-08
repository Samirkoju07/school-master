"""
Platform service — business logic for super-admin operations.
"""
from __future__ import annotations

import re
import uuid
from typing import List, Optional, Tuple

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.engines.platform.models import (
    PlanFeature, SubscriptionPlan, TenantFeatureOverride, TenantSubscription, PLAN_PRESETS
)
from app.engines.tenant.models import Tenant
from app.engines.user.models import User, TenantUser
from app.engines.auth.jwt_service import get_password_hash


def _make_subdomain(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug[:60] or "school"


async def get_tenant_features(db: AsyncSession, tenant_id: uuid.UUID) -> List[str]:
    """
    Returns the effective feature list for a tenant:
    - Base features from their subscription plan
    - Modified by per-tenant overrides (grant or revoke)
    """
    # Get plan features
    sub = await db.scalar(
        select(TenantSubscription).where(TenantSubscription.tenant_id == tenant_id)
    )
    features: set[str] = set()
    if sub:
        rows = await db.scalars(
            select(PlanFeature.feature_key).where(PlanFeature.plan_id == sub.plan_id)
        )
        features = set(rows.all())

    # Apply overrides
    overrides = await db.scalars(
        select(TenantFeatureOverride).where(TenantFeatureOverride.tenant_id == tenant_id)
    )
    for override in overrides.all():
        if override.is_enabled:
            features.add(override.feature_key)
        else:
            features.discard(override.feature_key)

    return sorted(features)


async def create_plan(
    db: AsyncSession,
    code: str,
    name: str,
    tier: str,
    description: Optional[str],
    feature_keys: List[str],
) -> SubscriptionPlan:
    plan = SubscriptionPlan(code=code, name=name, tier=tier, description=description)
    db.add(plan)
    await db.flush()
    for key in sorted(set(feature_keys)):
        db.add(PlanFeature(plan_id=plan.id, feature_key=key))
    await db.commit()
    await db.refresh(plan)
    return plan


async def seed_default_plans(db: AsyncSession) -> None:
    """Seed Basic, Standard, Premium plans if not already present."""
    plan_defs = [
        ("basic",    "Basic",    "basic",    "Core school management features"),
        ("standard", "Standard", "standard", "Core + Fee collection + Payroll"),
        ("premium",  "Premium",  "premium",  "All modules including Finance, Operations & Compliance"),
    ]
    for code, name, tier, description in plan_defs:
        existing = await db.scalar(select(SubscriptionPlan).where(SubscriptionPlan.code == code))
        if not existing:
            plan = SubscriptionPlan(code=code, name=name, tier=tier, description=description)
            db.add(plan)
            await db.flush()
            for key in PLAN_PRESETS.get(code, []):
                db.add(PlanFeature(plan_id=plan.id, feature_key=key))
    await db.commit()


async def create_school(
    db: AsyncSession,
    school_name: str,
    contact_email: str,
    contact_phone: Optional[str],
    address: Optional[str],
    city: Optional[str],
    country: str,
    timezone: str,
    admin_first_name: str,
    admin_last_name: str,
    admin_email: str,
    admin_password: str,
    plan_id: uuid.UUID,
) -> Tuple[Tenant, User, List[str]]:
    # Resolve unique subdomain
    base = _make_subdomain(school_name)
    subdomain = base
    suffix = 2
    while await db.scalar(select(Tenant.id).where(Tenant.subdomain == subdomain)):
        subdomain = f"{base[:58]}-{suffix}"
        suffix += 1

    # Create tenant
    schema_name = f"tenant_{subdomain.replace('-', '_')}"
    tenant = Tenant(
        name=school_name,
        subdomain=subdomain,
        schema_name=schema_name,
        contact_email=contact_email,
        contact_phone=contact_phone,
        address=address,
        city=city,
        country=country,
        timezone=timezone,
        is_active=True,
    )
    db.add(tenant)
    await db.flush()

    # Verify plan exists
    plan = await db.get(SubscriptionPlan, plan_id)
    if not plan:
        raise ValueError("Plan not found")

    # Create subscription
    db.add(TenantSubscription(tenant_id=tenant.id, plan_id=plan.id, status="active"))

    # Create or reuse admin user
    admin_user = await db.scalar(select(User).where(User.email == admin_email.lower()))
    if not admin_user:
        admin_user = User(
            email=admin_email.lower(),
            hashed_password=get_password_hash(admin_password),
            first_name=admin_first_name,
            last_name=admin_last_name,
            is_active=True,
            is_verified=True,
        )
        db.add(admin_user)
        await db.flush()

    # Link as tenant admin
    db.add(TenantUser(user_id=admin_user.id, tenant_id=tenant.id, role="admin", is_active=True))

    await db.commit()
    await db.refresh(tenant)

    features = await get_tenant_features(db, tenant.id)
    return tenant, admin_user, features


async def update_subscription(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    plan_id: uuid.UUID,
    feature_overrides: dict,
) -> List[str]:
    # Update or create subscription
    sub = await db.scalar(select(TenantSubscription).where(TenantSubscription.tenant_id == tenant_id))
    if sub:
        sub.plan_id = plan_id
        sub.status = "active"
    else:
        db.add(TenantSubscription(tenant_id=tenant_id, plan_id=plan_id, status="active"))

    # Replace overrides
    existing = await db.scalars(
        select(TenantFeatureOverride).where(TenantFeatureOverride.tenant_id == tenant_id)
    )
    for row in existing.all():
        await db.delete(row)

    for key, enabled in feature_overrides.items():
        db.add(TenantFeatureOverride(tenant_id=tenant_id, feature_key=key, is_enabled=enabled))

    await db.commit()
    return await get_tenant_features(db, tenant_id)


async def list_schools_with_plans(db: AsyncSession, skip: int = 0, limit: int = 50) -> list:
    tenants = (await db.scalars(
        select(Tenant).order_by(Tenant.created_at.desc()).offset(skip).limit(limit)
    )).all()

    result = []
    for t in tenants:
        sub = await db.scalar(
            select(TenantSubscription).where(TenantSubscription.tenant_id == t.id)
        )
        plan = await db.get(SubscriptionPlan, sub.plan_id) if sub else None
        features = await get_tenant_features(db, t.id)
        result.append({
            "id": t.id,
            "name": t.name,
            "subdomain": t.subdomain,
            "contact_email": t.contact_email,
            "city": t.city,
            "is_active": t.is_active,
            "is_suspended": t.is_suspended,
            "plan_name": plan.name if plan else None,
            "plan_tier": plan.tier if plan else None,
            "subscription_status": sub.status if sub else None,
            "feature_count": len(features),
            "created_at": t.created_at,
        })
    return result
