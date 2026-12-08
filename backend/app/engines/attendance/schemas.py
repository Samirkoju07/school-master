"""
Attendance schemas — Pydantic v2 request/response models.
"""
from __future__ import annotations

import uuid
from datetime import date, datetime
from typing import List, Optional

from pydantic import BaseModel, field_validator

VALID_STATUSES = {"present", "absent", "late", "excused"}


# ── Session ───────────────────────────────────────────────────────────────────

class AttendanceSessionCreate(BaseModel):
    tenant_id: uuid.UUID
    class_id: uuid.UUID
    date: date
    subject_id: Optional[uuid.UUID] = None
    taken_by_staff_id: Optional[uuid.UUID] = None


class AttendanceSessionResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    class_id: uuid.UUID
    date: date
    subject_id: Optional[uuid.UUID] = None
    taken_by_staff_id: Optional[uuid.UUID] = None
    is_finalized: bool
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Record ────────────────────────────────────────────────────────────────────

class AttendanceRecordInput(BaseModel):
    """Single student record in a bulk submit."""
    student_id: uuid.UUID
    status: str
    note: Optional[str] = None

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: str) -> str:
        if v not in VALID_STATUSES:
            raise ValueError(f"status must be one of {sorted(VALID_STATUSES)}")
        return v


class BulkAttendanceSubmit(BaseModel):
    """Payload for bulk-submitting attendance for an entire session."""
    session_id: uuid.UUID
    records: List[AttendanceRecordInput]


class AttendanceRecordResponse(BaseModel):
    id: uuid.UUID
    session_id: uuid.UUID
    student_id: uuid.UUID
    status: str
    note: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Summary ───────────────────────────────────────────────────────────────────

class ClassAttendanceSummary(BaseModel):
    """Aggregated daily attendance statistics for a class."""
    class_id: uuid.UUID
    date: date
    total_students: int
    present: int
    absent: int
    late: int
    excused: int
    percentage: float  # (present + late) / total_students * 100


# ── Student Monthly ───────────────────────────────────────────────────────────

class StudentMonthlyAttendance(BaseModel):
    """Per-student monthly attendance breakdown."""
    student_id: uuid.UUID
    year: int
    month: int
    total_sessions: int
    present: int
    absent: int
    late: int
    excused: int
    attendance_percentage: float
