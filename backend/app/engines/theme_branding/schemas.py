from pydantic import BaseModel, Field
import uuid
from typing import Optional
from app.engines.exam.schemas import PaperDesignSettings

class TenantBrandingBase(BaseModel):
    primary_color: str = Field(..., description="Primary color hex code")
    logo_url: Optional[str] = Field(None, description="URL of the tenant logo")
    paper_design_settings: Optional[PaperDesignSettings] = None

class TenantBrandingUpdate(BaseModel):
    primary_color: Optional[str] = None
    logo_url: Optional[str] = None
    paper_design_settings: Optional[PaperDesignSettings] = None

class TenantBrandingResponse(TenantBrandingBase):
    id: uuid.UUID
    tenant_id: uuid.UUID

    class Config:
        from_attributes = True
