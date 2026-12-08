from datetime import timedelta
import hashlib
import secrets
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.exc import IntegrityError

from app.core.config import settings
from app.core.database import get_db
from app.core.redis import get_redis
from app.engines.user.models import User, TenantUser
from app.engines.auth import schemas, jwt_service
from app.engines.auth.deps import CurrentUser

router = APIRouter()

def _refresh_token_key(token: str) -> str:
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    return f"auth:refresh:{token_hash}"


async def _create_refresh_token(user_id: UUID) -> str:
    token = secrets.token_urlsafe(48)
    ttl = settings.JWT_REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60
    await get_redis().set(_refresh_token_key(token), str(user_id), ex=ttl)
    return token


def _create_user_access_token(user: User, role: str | None, tenant_id: UUID | None) -> str:
    return jwt_service.create_access_token(
        subject=str(user.id),
        expires_delta=timedelta(minutes=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES),
        extra_claims={
            "role": role,
            "tenant_id": str(tenant_id) if tenant_id else None,
            "is_superadmin": user.is_superadmin,
        },
    )


@router.post("/login", response_model=schemas.Token)
async def login_access_token(
    db: AsyncSession = Depends(get_db),
    form_data: OAuth2PasswordRequestForm = Depends()
) -> schemas.Token:
    result = await db.execute(select(User).where(User.email == form_data.username))
    user = result.scalars().first()

    if not user or not jwt_service.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")

    # Fetch primary tenant + role
    tu_result = await db.execute(
        select(TenantUser)
        .where(TenantUser.user_id == user.id, TenantUser.is_active == True)
        .limit(1)
    )
    tenant_user = tu_result.scalars().first()
    role = tenant_user.role if tenant_user else None
    tenant_id = tenant_user.tenant_id if tenant_user else None

    access_token = _create_user_access_token(user, role, tenant_id)
    refresh_token = await _create_refresh_token(user.id)
    return schemas.Token(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        role=role,
        tenant_id=tenant_id,
        force_password_change=user.force_password_change,
        is_superadmin=user.is_superadmin,
    )


@router.post("/refresh", response_model=schemas.Token)
async def refresh_access_token(
    data: schemas.RefreshTokenRequest,
    db: AsyncSession = Depends(get_db),
) -> schemas.Token:
    redis = get_redis()
    refresh_key = _refresh_token_key(data.refresh_token)
    user_id = await redis.get(refresh_key)
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token is invalid or expired.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalars().first()
    if not user or not user.is_active:
        await redis.delete(refresh_key)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token is invalid or expired.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    tenant_result = await db.execute(
        select(TenantUser)
        .where(TenantUser.user_id == user.id, TenantUser.is_active == True)
        .limit(1)
    )
    tenant_user = tenant_result.scalars().first()
    role = tenant_user.role if tenant_user else None
    tenant_id = tenant_user.tenant_id if tenant_user else None

    return schemas.Token(
        access_token=_create_user_access_token(user, role, tenant_id),
        refresh_token=data.refresh_token,
        token_type="bearer",
        role=role,
        tenant_id=tenant_id,
        force_password_change=user.force_password_change,
        is_superadmin=user.is_superadmin,
    )


@router.post("/register", response_model=schemas.UserResponse, status_code=201)
async def register_user(
    user_in: schemas.UserRegister,
    db: AsyncSession = Depends(get_db),
) -> schemas.UserResponse:
    try:
        new_user = User(
            email=user_in.email,
            hashed_password=jwt_service.get_password_hash(user_in.password),
            first_name=user_in.first_name,
            last_name=user_in.last_name,
        )
        db.add(new_user)
        await db.commit()
        await db.refresh(new_user)
        return new_user
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=400, detail="A user with this email already exists.")

@router.get("/me", response_model=schemas.UserResponse)
async def read_users_me(
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db)
) -> schemas.UserResponse:
    tu_result = await db.execute(
        select(TenantUser).where(TenantUser.user_id == current_user.id).limit(1)
    )
    tenant_user = tu_result.scalars().first()
    return schemas.UserResponse(
        id=current_user.id,
        email=current_user.email,
        first_name=current_user.first_name,
        last_name=current_user.last_name,
        is_active=current_user.is_active,
        is_verified=current_user.is_verified,
        force_password_change=current_user.force_password_change,
        is_superadmin=current_user.is_superadmin,
        tenant_id=tenant_user.tenant_id if tenant_user else None,
        role=tenant_user.role if tenant_user else None,
    )

@router.post("/change-password")
async def change_password(
    data: schemas.ChangePasswordRequest,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Allow user to change their password. Clears force_password_change flag."""
    if not jwt_service.verify_password(data.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    current_user.hashed_password = jwt_service.get_password_hash(data.new_password)
    current_user.force_password_change = False
    await db.commit()
    return {"detail": "Password changed successfully."}
