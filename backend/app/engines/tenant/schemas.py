"""
Tenant schemas — Pydantic v2 request/response models for Tenant CRUD.
"""
from __future__ import annotations

import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr


class TenantCreate(BaseModel):
    """Payload for onboarding a new tenant (school) including the initial admin user."""
    name: str
    subdomain: str  # must be slug-safe (lowercase letters, digits, hyphens)
    contact_email: EmailStr
    contact_phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    country: str = "Nepal"
    timezone: str = "Asia/Kathmandu"
    plan_type: str = "basic"
    # Admin user to create alongside the tenant
    admin_first_name: str
    admin_last_name: str
    admin_password: str
    
    attendance_type: str = "daily"
    working_days: str = "1,2,3,4,5,6"


class TenantUpdate(BaseModel):
    """Partial update payload for an existing tenant."""
    name: Optional[str] = None
    contact_email: Optional[EmailStr] = None
    contact_phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    is_active: Optional[bool] = None
    attendance_type: Optional[str] = None
    working_days: Optional[str] = None
    grading_system: Optional[str] = None
    id_card_theme: Optional[str] = None
    signature_url: Optional[str] = None
    id_card_config: Optional[dict] = None
    academic_config: Optional[dict] = None


class TenantResponse(BaseModel):
    """Public representation of a tenant record."""
    id: uuid.UUID
    name: str
    subdomain: str
    schema_name: str
    is_active: bool
    is_suspended: bool
    contact_email: Optional[str] = None
    plan_type: str
    created_at: datetime
    attendance_type: str = "daily"
    working_days: str = "1,2,3,4,5,6"
    grading_system: str = 'both'
    id_card_theme: str = 'modern'
    signature_url: Optional[str] = None
    id_card_config: Optional[dict] = None
    academic_config: Optional[dict] = None
    
    model_config = {"from_attributes": True}
