from pydantic import BaseModel, Field
import uuid
from typing import Optional, List
from datetime import datetime

# ── Assignment Schemas ────────────────────────────────────────────────────────

class AssignmentCreate(BaseModel):
    class_id: uuid.UUID
    staff_id: uuid.UUID
    title: str
    description: Optional[str] = None
    due_date: datetime
    max_score: float = 100.0

class AssignmentUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    due_date: Optional[datetime] = None
    max_score: Optional[float] = None

class AssignmentResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    class_id: uuid.UUID
    staff_id: uuid.UUID
    title: str
    description: Optional[str] = None
    due_date: datetime
    max_score: float
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

# ── Submission Schemas ────────────────────────────────────────────────────────

class SubmissionCreate(BaseModel):
    content_text: Optional[str] = None
    content_url: Optional[str] = None

class SubmissionGrade(BaseModel):
    score: float
    feedback: Optional[str] = None

class SubmissionResponse(BaseModel):
    id: uuid.UUID
    assignment_id: uuid.UUID
    student_id: uuid.UUID
    content_text: Optional[str] = None
    content_url: Optional[str] = None
    submitted_at: Optional[datetime] = None
    is_late: bool
    score: Optional[float] = None
    feedback: Optional[str] = None
    graded_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
