"""
Platform router — Super-admin endpoints for managing schools, plans, and features.
All routes require is_superadmin=True on the authenticated user.
"""
from __future__ import annotations

import uuid
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.engines.auth.deps import CurrentUser
from app.engines.platform.models import (
    ALL_FEATURES, PLAN_PRESETS, PlanFeature, SubscriptionPlan,
    TenantFeatureOverride, TenantSubscription
)
from app.engines.platform.schemas import (
    EntitlementsResponse, PlanCreate, PlanResponse,
    PlatformStatsResponse, SchoolCreateRequest, SchoolCreateResponse,
    SchoolListItem, SubscriptionUpdate,
)
from app.engines.platform.service import (
    create_plan, create_school, get_tenant_features,
    list_schools_with_plans, seed_default_plans, update_subscription,
)
from app.engines.organization.models import Class, Student
from app.engines.tenant.models import Tenant
from app.engines.user.models import User

router = APIRouter()


# ── Super-admin guard ─────────────────────────────────────────────────────────

async def require_superadmin(current_user: CurrentUser) -> User:
    if not current_user.is_superadmin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super-admin access required.",
        )
    return current_user


# ── Feature catalog ───────────────────────────────────────────────────────────

@router.get("/features", tags=["Platform"])
async def list_all_features(_: User = Depends(require_superadmin)) -> dict:
    """Returns all available feature keys and preset plan bundles."""
    return {"features": ALL_FEATURES, "presets": PLAN_PRESETS}


# ── Plans ─────────────────────────────────────────────────────────────────────

@router.get("/plans", response_model=List[PlanResponse], tags=["Platform"])
async def list_plans(
    _: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
) -> List[PlanResponse]:
    """List all subscription plans with their included features."""
    plans = (await db.scalars(
        select(SubscriptionPlan).order_by(
            case(
                (SubscriptionPlan.tier == "basic", 0),
                (SubscriptionPlan.tier == "standard", 1),
                (SubscriptionPlan.tier == "premium", 2),
                else_=3,
            ),
            SubscriptionPlan.name,
        )
    )).all()
    result = []
    for plan in plans:
        keys = (await db.scalars(
            select(PlanFeature.feature_key).where(PlanFeature.plan_id == plan.id)
        )).all()
        result.append(PlanResponse(
            id=plan.id, code=plan.code, name=plan.name, tier=plan.tier,
            description=plan.description, features=sorted(keys),
            is_active=plan.is_active, created_at=plan.created_at,
        ))
    return result


@router.post("/plans", response_model=PlanResponse, status_code=status.HTTP_201_CREATED, tags=["Platform"])
async def create_plan_endpoint(
    data: PlanCreate,
    _: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
) -> PlanResponse:
    """Create a new subscription plan with selected features."""
    plan = await create_plan(db, data.code, data.name, data.tier, data.description, data.features)
    return PlanResponse(
        id=plan.id, code=plan.code, name=plan.name, tier=plan.tier,
        description=plan.description, features=data.features,
        is_active=plan.is_active, created_at=plan.created_at,
    )


@router.post("/plans/seed-defaults", tags=["Platform"])
async def seed_plans(
    _: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Seed the 3 default plans (Basic, Standard, Premium) if not already present."""
    await seed_default_plans(db)
    return {"message": "Default plans seeded successfully."}


# ── Schools ───────────────────────────────────────────────────────────────────

@router.get("/schools", tags=["Platform"])
async def list_schools(
    skip: int = 0,
    limit: int = 50,
    _: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
) -> list:
    """List all schools with their subscription plan and feature count."""
    return await list_schools_with_plans(db, skip=skip, limit=limit)


@router.post("/schools", response_model=SchoolCreateResponse, status_code=status.HTTP_201_CREATED, tags=["Platform"])
async def create_school_endpoint(
    data: SchoolCreateRequest,
    _: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
) -> SchoolCreateResponse:
    """
    Create a new school with an admin user and assign a subscription plan.
    This is the main super-admin action for onboarding a new client school.
    """
    try:
        tenant, admin_user, features = await create_school(
            db,
            school_name=data.school_name,
            contact_email=str(data.contact_email),
            contact_phone=data.contact_phone,
            address=data.address,
            city=data.city,
            country=data.country,
            timezone=data.timezone,
            admin_first_name=data.admin_first_name,
            admin_last_name=data.admin_last_name,
            admin_email=str(data.admin_email),
            admin_password=data.admin_password,
            plan_id=data.plan_id,
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

    plan = await db.get(SubscriptionPlan, (
        await db.scalar(
            select(TenantSubscription.plan_id).where(TenantSubscription.tenant_id == tenant.id)
        )
    ))

    return SchoolCreateResponse(
        tenant_id=tenant.id,
        school_name=tenant.name,
        subdomain=tenant.subdomain,
        admin_email=admin_user.email,
        plan_name=plan.name if plan else "Unknown",
        features=features,
    )


@router.get("/schools/{tenant_id}", tags=["Platform"])
async def get_school(
    tenant_id: uuid.UUID,
    _: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Get details for a specific school including features."""
    tenant = await db.get(Tenant, tenant_id)
    if not tenant:
        raise HTTPException(status_code=404, detail="School not found.")
    sub = await db.scalar(select(TenantSubscription).where(TenantSubscription.tenant_id == tenant_id))
    plan = await db.get(SubscriptionPlan, sub.plan_id) if sub else None
    features = await get_tenant_features(db, tenant_id)
    overrides = (await db.scalars(
        select(TenantFeatureOverride).where(TenantFeatureOverride.tenant_id == tenant_id)
    )).all()

    return {
        "id": str(tenant.id),
        "name": tenant.name,
        "subdomain": tenant.subdomain,
        "contact_email": tenant.contact_email,
        "contact_phone": tenant.contact_phone,
        "address": tenant.address,
        "city": tenant.city,
        "country": tenant.country,
        "timezone": tenant.timezone,
        "is_active": tenant.is_active,
        "is_suspended": tenant.is_suspended,
        "plan": {"id": str(plan.id), "code": plan.code, "name": plan.name, "tier": plan.tier} if plan else None,
        "subscription_status": sub.status if sub else None,
        "features": features,
        "feature_overrides": [
            {"feature_key": o.feature_key, "is_enabled": o.is_enabled} for o in overrides
        ],
        "created_at": tenant.created_at.isoformat() if tenant.created_at else None,
    }


@router.patch("/schools/{tenant_id}/suspend", tags=["Platform"])
async def suspend_school(
    tenant_id: uuid.UUID,
    _: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Suspend a school — blocks all access."""
    tenant = await db.get(Tenant, tenant_id)
    if not tenant:
        raise HTTPException(status_code=404, detail="School not found.")
    tenant.is_suspended = True
    tenant.is_active = False
    sub = await db.scalar(select(TenantSubscription).where(TenantSubscription.tenant_id == tenant_id))
    if sub:
        sub.status = "suspended"
    await db.commit()
    return {"message": f"{tenant.name} has been suspended."}


@router.patch("/schools/{tenant_id}/reactivate", tags=["Platform"])
async def reactivate_school(
    tenant_id: uuid.UUID,
    _: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Reactivate a suspended school."""
    tenant = await db.get(Tenant, tenant_id)
    if not tenant:
        raise HTTPException(status_code=404, detail="School not found.")
    tenant.is_suspended = False
    tenant.is_active = True
    sub = await db.scalar(select(TenantSubscription).where(TenantSubscription.tenant_id == tenant_id))
    if sub:
        sub.status = "active"
    await db.commit()
    return {"message": f"{tenant.name} has been reactivated."}


# ── Subscription / Feature management ────────────────────────────────────────

@router.put("/schools/{tenant_id}/subscription", tags=["Platform"])
async def update_school_subscription(
    tenant_id: uuid.UUID,
    data: SubscriptionUpdate,
    _: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """
    Change a school's plan and/or set individual feature overrides.
    Use feature_overrides to grant/revoke specific features independent of the plan.
    Example: {"hostel": true, "ai_features": false}
    """
    tenant = await db.get(Tenant, tenant_id)
    if not tenant:
        raise HTTPException(status_code=404, detail="School not found.")
    plan = await db.get(SubscriptionPlan, data.plan_id)
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found.")
    features = await update_subscription(db, tenant_id, data.plan_id, data.feature_overrides)
    return {"message": "Subscription updated.", "plan": plan.name, "features": features}


# ── Entitlements (used by school dashboard) ──────────────────────────────────

@router.get("/entitlements", response_model=EntitlementsResponse, tags=["Platform"])
async def get_my_entitlements(
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
) -> EntitlementsResponse:
    """
    Returns the feature list for the current user's tenant.
    Called by the school dashboard to know which modules to show in the sidebar.
    """
    from sqlalchemy.future import select as sa_select
    from app.engines.user.models import TenantUser
    result = await db.scalar(
        sa_select(TenantUser.tenant_id)
        .where(TenantUser.user_id == current_user.id, TenantUser.is_active == True)
        .limit(1)
    )
    if not result:
        return EntitlementsResponse(plan_code=None, plan_name=None, subscription_status=None, features=[])

    tenant_id = result
    sub = await db.scalar(select(TenantSubscription).where(TenantSubscription.tenant_id == tenant_id))
    plan = await db.get(SubscriptionPlan, sub.plan_id) if sub else None
    features = await get_tenant_features(db, tenant_id)

    return EntitlementsResponse(
        plan_code=plan.code if plan else None,
        plan_name=plan.name if plan else None,
        subscription_status=sub.status if sub else None,
        features=features,
    )


# ── Stats ─────────────────────────────────────────────────────────────────────

@router.get("/stats", response_model=PlatformStatsResponse, tags=["Platform"])
async def platform_stats(
    _: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_db),
) -> PlatformStatsResponse:
    """Platform-wide statistics for the super-admin dashboard."""
    from app.engines.user.models import User as UserModel
    total = await db.scalar(select(func.count()).select_from(Tenant))
    active = await db.scalar(select(func.count()).select_from(Tenant).where(Tenant.is_active == True))
    suspended = await db.scalar(select(func.count()).select_from(Tenant).where(Tenant.is_suspended == True))
    total_users = await db.scalar(select(func.count()).select_from(UserModel))
    total_students = await db.scalar(
        select(func.count()).select_from(Student).where(Student.is_deleted == False)
    )
    total_classes = await db.scalar(
        select(func.count()).select_from(Class).where(Class.is_deleted == False)
    )

    plans = (await db.scalars(select(SubscriptionPlan).where(SubscriptionPlan.is_active == True))).all()
    plan_stats = []
    for p in plans:
        school_count = await db.scalar(
            select(func.count()).select_from(TenantSubscription).where(TenantSubscription.plan_id == p.id)
        )
        plan_stats.append({"id": str(p.id), "name": p.name, "tier": p.tier, "school_count": school_count or 0})

    return PlatformStatsResponse(
        total_schools=total or 0,
        active_schools=active or 0,
        suspended_schools=suspended or 0,
        total_users=total_users or 0,
        total_students=total_students or 0,
        total_classes=total_classes or 0,
        plans=plan_stats,
    )
