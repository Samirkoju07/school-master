from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.exc import IntegrityError
import uuid

from app.core.database import get_db
from app.engines.auth.deps import CurrentUser
from app.engines.theme_branding.models import TenantBranding
from app.engines.theme_branding.schemas import TenantBrandingUpdate, TenantBrandingResponse

router = APIRouter()

async def get_current_tenant_id(user_id: uuid.UUID, db: AsyncSession) -> uuid.UUID:
    from app.engines.user.models import TenantUser
    result = await db.execute(
        select(TenantUser.tenant_id)
        .where(TenantUser.user_id == user_id, TenantUser.is_active == True)
        .limit(1)
    )
    tenant_id = result.scalars().first()
    if not tenant_id:
        raise HTTPException(status_code=403, detail="User is not associated with any active tenant")
    return tenant_id

@router.get("", response_model=TenantBrandingResponse)
async def get_tenant_branding(
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db)
):
    tenant_id = await get_current_tenant_id(current_user.id, db)
    
    result = await db.execute(
        select(TenantBranding).where(TenantBranding.tenant_id == tenant_id, TenantBranding.is_deleted == False)
    )
    branding = result.scalars().first()
    
    if not branding:
        # Return default branding if not found, or create one
        branding = TenantBranding(tenant_id=tenant_id, primary_color="#000000")
        db.add(branding)
        try:
            await db.commit()
            await db.refresh(branding)
        except IntegrityError:
            await db.rollback()
            raise HTTPException(status_code=400, detail="Database integrity error")
            
    return branding

@router.patch("", response_model=TenantBrandingResponse)
async def update_tenant_branding(
    data: TenantBrandingUpdate,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db)
):
    tenant_id = await get_current_tenant_id(current_user.id, db)
    
    result = await db.execute(
        select(TenantBranding).where(TenantBranding.tenant_id == tenant_id, TenantBranding.is_deleted == False)
    )
    branding = result.scalars().first()
    
    if not branding:
        branding = TenantBranding(tenant_id=tenant_id, primary_color="#000000")
        db.add(branding)
    
    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(branding, key, value)
        
    branding.updated_by = current_user.id

    try:
        await db.commit()
        await db.refresh(branding)
        return branding
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=400, detail="Database integrity error")
