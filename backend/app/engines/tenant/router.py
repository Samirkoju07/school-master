"""
Tenant router — HTTP endpoints for tenant management.
"""
from __future__ import annotations

import uuid
from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.engines.auth.deps import CurrentUser
from app.engines.tenant.schemas import TenantCreate, TenantResponse, TenantUpdate
from app.engines.tenant.service import tenant_service

router = APIRouter()


@router.post(
    "/",
    response_model=TenantResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Onboard a new tenant (public)",
)
async def create_tenant(
    data: TenantCreate,
    db: AsyncSession = Depends(get_db),
) -> TenantResponse:
    """
    Public endpoint — registers a new school/organization and creates the
    initial admin user in one transaction.
    """
    tenant = await tenant_service.create_tenant(db, data)
    return tenant


@router.get(
    "/",
    response_model=List[TenantResponse],
    summary="List all tenants",
)
async def list_tenants(
    skip: int = 0,
    limit: int = 20,
    current_user: CurrentUser = None,
    db: AsyncSession = Depends(get_db),
) -> List[TenantResponse]:
    """Return paginated list of all tenants. Requires authentication."""
    return await tenant_service.list_tenants(db, skip=skip, limit=limit)


@router.get(
    "/me",
    response_model=TenantResponse,
    summary="Get current user's tenant",
)
async def get_my_tenant(
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
) -> TenantResponse:
    """Retrieve the tenant of the currently authenticated user via TenantUser junction."""
    from fastapi import HTTPException
    from sqlalchemy.future import select
    from app.engines.user.models import TenantUser

    result = await db.execute(
        select(TenantUser.tenant_id)
        .where(TenantUser.user_id == current_user.id, TenantUser.is_active == True)
        .limit(1)
    )
    tenant_id = result.scalars().first()
    if not tenant_id:
        raise HTTPException(status_code=404, detail="No active tenant found for this user.")
    return await tenant_service.get_tenant_by_id(db, tenant_id)



@router.get(
    "/{tenant_id}",
    response_model=TenantResponse,
    summary="Get a tenant by ID",
)
async def get_tenant(
    tenant_id: uuid.UUID,
    current_user: CurrentUser = None,
    db: AsyncSession = Depends(get_db),
) -> TenantResponse:
    """Retrieve a single tenant. Requires authentication."""
    return await tenant_service.get_tenant_by_id(db, tenant_id)


@router.patch(
    "/{tenant_id}",
    response_model=TenantResponse,
    summary="Update a tenant",
)
async def update_tenant(
    tenant_id: uuid.UUID,
    data: TenantUpdate,
    current_user: CurrentUser = None,
    db: AsyncSession = Depends(get_db),
) -> TenantResponse:
    """Partially update a tenant record. Requires authentication."""
    return await tenant_service.update_tenant(db, tenant_id, data)


@router.post(
    "/{tenant_id}/suspend",
    response_model=TenantResponse,
    summary="Suspend a tenant",
)
async def suspend_tenant(
    tenant_id: uuid.UUID,
    current_user: CurrentUser = None,
    db: AsyncSession = Depends(get_db),
) -> TenantResponse:
    """Mark a tenant as suspended, disabling access. Requires authentication."""
    return await tenant_service.suspend_tenant(db, tenant_id)
