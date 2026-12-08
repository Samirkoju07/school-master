from __future__ import annotations

import uuid
from datetime import datetime
from typing import Optional, List

from pydantic import BaseModel


class SOSPingInput(BaseModel):
    latitude: float
    longitude: float
    accuracy: Optional[float] = None

class SOSAlertStartResponse(BaseModel):
    alert_id: uuid.UUID
    student_name: str
    student_photo: Optional[str]
    school_name: str
    school_phone: Optional[str]
    parent_name: str
    parent_phone: str

class SOSLocationPingResponse(BaseModel):
    id: uuid.UUID
    alert_id: uuid.UUID
    latitude: float
    longitude: float
    accuracy: Optional[float]
    timestamp: datetime
    
    class Config:
        from_attributes = True

class SOSAlertResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    student_id: uuid.UUID
    status: str
    scanner_user_agent: Optional[str]
    created_at: datetime
    resolved_at: Optional[datetime]
    resolution_notes: Optional[str]
    
    # Nested student info for dashboard
    student_name: Optional[str] = None
    admission_number: Optional[str] = None
    
    class Config:
        from_attributes = True
