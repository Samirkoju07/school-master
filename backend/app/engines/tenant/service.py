"""
Tenant service — business logic for tenant lifecycle management.
"""
from __future__ import annotations

import uuid
from typing import List

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm.attributes import flag_modified
from fastapi import HTTPException, status

from app.engines.tenant.models import Tenant
from app.engines.tenant.schemas import TenantCreate, TenantUpdate
from app.engines.auth.jwt_service import get_password_hash
from app.engines.user.models import User, TenantUser


class TenantService:
    """Encapsulates all tenant management operations."""

    # ── Create ────────────────────────────────────────────────────────────────────

    async def create_tenant(self, db: AsyncSession, data: TenantCreate) -> Tenant:
        """
        Onboard a new tenant:
        1. Create the Tenant row.
        2. Create the admin User (or fetch if email already exists).
        3. Link them via TenantUser with role='admin'.
        """
        schema_name = f"tenant_{data.subdomain.replace('-', '_')}"

        try:
            # 1. Create Tenant
            tenant = Tenant(
                name=data.name,
                subdomain=data.subdomain,
                schema_name=schema_name,
                contact_email=str(data.contact_email),
                contact_phone=data.contact_phone,
                address=data.address,
                city=data.city,
                country=data.country,
                timezone=data.timezone,
                plan_type=data.plan_type,
            )
            db.add(tenant)
            await db.flush()  # get tenant.id without full commit

            # 2. Create admin User
            admin_email = str(data.contact_email)
            result = await db.execute(select(User).where(User.email == admin_email))
            admin_user = result.scalars().first()

            if not admin_user:
                admin_user = User(
                    email=admin_email,
                    hashed_password=get_password_hash(data.admin_password),
                    first_name=data.admin_first_name,
                    last_name=data.admin_last_name,
                    is_active=True,
                    is_verified=True,
                )
                db.add(admin_user)
                await db.flush()

            # 3. Link user to tenant as admin
            tenant_user = TenantUser(
                user_id=admin_user.id,
                tenant_id=tenant.id,
                role="admin",
                is_active=True,
            )
            db.add(tenant_user)
            await db.commit()
            await db.refresh(tenant)
            return tenant

        except IntegrityError as exc:
            await db.rollback()
            detail = str(exc.orig)
            if "subdomain" in detail or "schema_name" in detail:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="A tenant with this subdomain already exists.",
                )
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Tenant could not be created due to a conflict.",
            )

    # ── Read ──────────────────────────────────────────────────────────────────────

    async def get_tenant_by_id(self, db: AsyncSession, tenant_id: uuid.UUID) -> Tenant:
        """Return a single tenant or raise 404."""
        result = await db.execute(select(Tenant).where(Tenant.id == tenant_id))
        tenant = result.scalars().first()
        if not tenant:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tenant not found.")
        return tenant

    async def list_tenants(
        self, db: AsyncSession, skip: int = 0, limit: int = 20
    ) -> List[Tenant]:
        """Return paginated list of all tenants (non-deleted)."""
        result = await db.execute(
            select(Tenant)
            .where(Tenant.is_deleted == False)  # noqa: E712
            .offset(skip)
            .limit(limit)
            .order_by(Tenant.created_at.desc())
        )
        return list(result.scalars().all())

    # ── Update ────────────────────────────────────────────────────────────────────

    async def update_tenant(
        self, db: AsyncSession, tenant_id: uuid.UUID, data: TenantUpdate
    ) -> Tenant:
        """Partial update of a tenant record."""
        tenant = await self.get_tenant_by_id(db, tenant_id)
        update_data = data.model_dump(exclude_unset=True)
        if "contact_email" in update_data and update_data["contact_email"] is not None:
            update_data["contact_email"] = str(update_data["contact_email"])
        for field, value in update_data.items():
            setattr(tenant, field, value)
            if field in ["academic_config", "id_card_config"]:
                flag_modified(tenant, field)
        try:
            await db.commit()
            await db.refresh(tenant)
            return tenant
        except IntegrityError:
            await db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Update failed due to a conflict.",
            )

    # ── Suspend ───────────────────────────────────────────────────────────────────

    async def suspend_tenant(self, db: AsyncSession, tenant_id: uuid.UUID) -> Tenant:
        """Mark tenant as suspended (blocks logins)."""
        tenant = await self.get_tenant_by_id(db, tenant_id)
        tenant.is_suspended = True
        tenant.is_active = False
        await db.commit()
        await db.refresh(tenant)
        return tenant


tenant_service = TenantService()
