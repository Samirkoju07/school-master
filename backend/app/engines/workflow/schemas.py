from pydantic import BaseModel, Field
import uuid
from typing import Dict, Any, Optional

class WorkflowRuleBase(BaseModel):
    name: str = Field(..., description="Name of the workflow rule")
    trigger_event: str = Field(..., description="Event that triggers the workflow (e.g. 'student_absent')")
    action_type: str = Field(..., description="Action to perform (e.g. 'send_email')")
    action_payload: Dict[str, Any] = Field(default_factory=dict, description="JSON payload for the action")
    is_active: bool = Field(True, description="Whether the rule is active")

class WorkflowRuleCreate(WorkflowRuleBase):
    tenant_id: uuid.UUID

class WorkflowRuleUpdate(BaseModel):
    name: Optional[str] = None
    trigger_event: Optional[str] = None
    action_type: Optional[str] = None
    action_payload: Optional[Dict[str, Any]] = None
    is_active: Optional[bool] = None

class WorkflowRuleResponse(WorkflowRuleBase):
    id: uuid.UUID
    tenant_id: uuid.UUID

    class Config:
        from_attributes = True
