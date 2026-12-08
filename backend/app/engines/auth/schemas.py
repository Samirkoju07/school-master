import uuid
from typing import Optional
from pydantic import BaseModel, EmailStr, Field

class Token(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str
    role: Optional[str] = None
    tenant_id: Optional[uuid.UUID] = None
    force_password_change: bool = False
    is_superadmin: bool = False

class RefreshTokenRequest(BaseModel):
    refresh_token: str

class TokenData(BaseModel):
    user_id: Optional[str] = None
    email: Optional[str] = None

class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=8)

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserRegister(BaseModel):
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8)

class UserResponse(BaseModel):
    id: uuid.UUID
    email: str
    first_name: str
    last_name: str
    is_active: bool
    is_verified: bool
    force_password_change: bool = False
    is_superadmin: bool = False
    tenant_id: Optional[uuid.UUID] = None
    role: Optional[str] = None

    class Config:
        from_attributes = True

class TenantUserResponse(BaseModel):
    tenant_id: uuid.UUID
    role: str
    is_active: bool

    class Config:
        from_attributes = True
