"""
Platform schemas — request/response models for super-admin endpoints.
"""
from __future__ import annotations

import uuid
from datetime import datetime
from typing import Optional, List, Dict

from pydantic import BaseModel, EmailStr


# ── Plans ─────────────────────────────────────────────────────────────────────

class PlanCreate(BaseModel):
    code: str
    name: str
    tier: str = "basic"
    description: Optional[str] = None
    features: List[str] = []


class PlanResponse(BaseModel):
    id: uuid.UUID
    code: str
    name: str
    tier: str
    description: Optional[str] = None
    features: List[str] = []
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


# ── School / Tenant creation ─────────────────────────────────────────────────

class SchoolCreateRequest(BaseModel):
    school_name: str
    contact_email: EmailStr
    contact_phone: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    country: str = "Nepal"
    timezone: str = "Asia/Kathmandu"
    # Admin user to create
    admin_first_name: str
    admin_last_name: str
    admin_email: EmailStr
    admin_password: str
    # Plan
    plan_id: uuid.UUID


class SchoolCreateResponse(BaseModel):
    tenant_id: uuid.UUID
    school_name: str
    subdomain: str
    admin_email: str
    plan_name: str
    features: List[str]


# ── School listing ────────────────────────────────────────────────────────────

class SchoolListItem(BaseModel):
    id: uuid.UUID
    name: str
    subdomain: str
    contact_email: Optional[str]
    city: Optional[str]
    is_active: bool
    is_suspended: bool
    plan_name: Optional[str]
    plan_tier: Optional[str]
    subscription_status: Optional[str]
    feature_count: int
    created_at: datetime

    class Config:
        from_attributes = True


# ── Subscription management ───────────────────────────────────────────────────

class SubscriptionUpdate(BaseModel):
    plan_id: uuid.UUID
    feature_overrides: Dict[str, bool] = {}  # {"hostel": True, "library": False}


class EntitlementsResponse(BaseModel):
    plan_code: Optional[str]
    plan_name: Optional[str]
    subscription_status: Optional[str]
    features: List[str]


# ── Super-admin stats ─────────────────────────────────────────────────────────

class PlatformStatsResponse(BaseModel):
    total_schools: int
    active_schools: int
    suspended_schools: int
    total_users: int
    total_students: int
    total_classes: int
    plans: List[dict]
