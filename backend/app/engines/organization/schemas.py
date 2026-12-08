"""
Organization schemas — Pydantic v2 request/response models for
AcademicSession, Class, Student, StudentEnrollment, Staff, and StaffClass.
"""
from __future__ import annotations

import uuid
from datetime import date, datetime
from typing import Optional, List

from pydantic import BaseModel, EmailStr


# ── Academic Session ──────────────────────────────────────────────────────────

class AcademicSessionCreate(BaseModel):
    name: str
    start_date: date
    end_date: date
    is_active: Optional[bool] = False

class AcademicSessionUpdate(BaseModel):
    name: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    is_active: Optional[bool] = None

class AcademicSessionResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    name: str
    start_date: date
    end_date: date
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ── Subject ───────────────────────────────────────────────────────────────────

class SubjectCreate(BaseModel):
    name: str
    code: Optional[str] = None
    is_active: Optional[bool] = True

class SubjectUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    is_active: Optional[bool] = None

class SubjectResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    name: str
    code: Optional[str]
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ── Class ─────────────────────────────────────────────────────────────────────

class ClassCreate(BaseModel):
    name: str
    grade: str
    section: str
    academic_session_id: uuid.UUID
    class_staff_id: Optional[uuid.UUID] = None


class ClassBulkCreate(BaseModel):
    academic_session_id: uuid.UUID
    replace_existing: bool = False
    classes: List[ClassCreate]

class ClassUpdate(BaseModel):
    name: Optional[str] = None
    grade: Optional[str] = None
    section: Optional[str] = None
    academic_session_id: Optional[uuid.UUID] = None
    class_staff_id: Optional[uuid.UUID] = None

class ClassResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    name: str
    grade: str
    section: str
    academic_session_id: uuid.UUID
    class_staff_id: Optional[uuid.UUID] = None
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Student Enrollment ────────────────────────────────────────────────────────

class StudentEnrollmentCreate(BaseModel):
    student_id: uuid.UUID
    class_id: uuid.UUID
    academic_session_id: uuid.UUID
    roll_number: Optional[str] = None

class StudentEnrollmentResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    student_id: uuid.UUID
    class_id: uuid.UUID
    academic_session_id: uuid.UUID
    roll_number: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Student ───────────────────────────────────────────────────────────────────

class StudentCreate(BaseModel):
    # During creation, we usually enroll them immediately
    class_id: uuid.UUID
    academic_session_id: uuid.UUID
    roll_number: str

    user_id: Optional[uuid.UUID] = None
    first_name: str
    last_name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None
    
    # admission_number is auto-generated — not required from client
    guardian_name: str
    guardian_phone: str
    guardian_email: Optional[str] = None
    address: Optional[str] = None
    blood_group: Optional[str] = None
    emergency_contact: Optional[str] = None
    photo_url: Optional[str] = None


class StudentUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None
    
    guardian_name: Optional[str] = None
    guardian_phone: Optional[str] = None
    guardian_email: Optional[str] = None
    address: Optional[str] = None
    is_active: Optional[bool] = None
    blood_group: Optional[str] = None
    emergency_contact: Optional[str] = None
    photo_url: Optional[str] = None
    id_card_url: Optional[str] = None


class StudentResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    user_id: Optional[uuid.UUID] = None
    first_name: str
    last_name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None
    admission_number: str
    guardian_name: str
    guardian_phone: str
    guardian_email: Optional[str] = None
    address: Optional[str] = None
    blood_group: Optional[str] = None
    emergency_contact: Optional[str] = None
    photo_url: Optional[str] = None
    id_card_url: Optional[str] = None
    is_active: bool
    # New optional fields for class and roll number
    class_id: Optional[uuid.UUID] = None
    roll_number: Optional[str] = None
    created_at: datetime
    
    # We optionally include enrollments
    enrollments: Optional[List[StudentEnrollmentResponse]] = None

    model_config = {"from_attributes": True}


# ── Staff (Replaces Teacher) ──────────────────────────────────────────────────

class StaffCreate(BaseModel):
    user_id: Optional[uuid.UUID] = None
    first_name: str
    last_name: str
    email: EmailStr
    phone: Optional[str] = None
    
    # employee_id is auto-generated
    staff_type: str = "Teacher"
    designation: Optional[str] = None
    qualification: Optional[str] = None
    subject_specialization: Optional[str] = None
    
    employment_status: str = "Active"
    join_date: Optional[date] = None
    
    photo_url: Optional[str] = None
    blood_group: Optional[str] = None
    emergency_contact: Optional[str] = None
    address: Optional[str] = None


class StaffUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    
    employee_id: Optional[str] = None
    staff_type: Optional[str] = None
    designation: Optional[str] = None
    qualification: Optional[str] = None
    subject_specialization: Optional[str] = None
    
    employment_status: Optional[str] = None
    join_date: Optional[date] = None
    leave_date: Optional[date] = None
    
    photo_url: Optional[str] = None
    blood_group: Optional[str] = None
    emergency_contact: Optional[str] = None
    address: Optional[str] = None
    id_card_url: Optional[str] = None
    is_active: Optional[bool] = None


class StaffResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    user_id: Optional[uuid.UUID] = None
    first_name: str
    last_name: str
    email: str
    phone: Optional[str] = None
    
    employee_id: str
    staff_type: str
    designation: Optional[str] = None
    qualification: Optional[str] = None
    subject_specialization: Optional[str] = None
    
    employment_status: str
    join_date: Optional[date] = None
    leave_date: Optional[date] = None
    
    photo_url: Optional[str] = None
    blood_group: Optional[str] = None
    emergency_contact: Optional[str] = None
    address: Optional[str] = None
    id_card_url: Optional[str] = None
    is_active: bool
    created_at: datetime
    temp_password: Optional[str] = None

    model_config = {"from_attributes": True}


# ── StaffClass ────────────────────────────────────────────────────────────────

class StaffClassCreate(BaseModel):
    staff_id: uuid.UUID
    class_id: uuid.UUID
    subject_id: uuid.UUID
    academic_session_id: uuid.UUID


class StaffClassResponse(BaseModel):
    id: uuid.UUID
    staff_id: uuid.UUID
    class_id: uuid.UUID
    subject_id: uuid.UUID
    academic_session_id: uuid.UUID
    subject_: Optional[SubjectResponse] = None
    created_at: datetime

    model_config = {"from_attributes": True}

# ── Parent ────────────────────────────────────────────────────────────────────

class ParentCreate(BaseModel):
    first_name: str
    last_name: str
    email: Optional[EmailStr] = None
    phone: Optional[str] = None


class ParentUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    is_active: Optional[bool] = None


class ParentResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    user_id: Optional[uuid.UUID] = None
    first_name: str
    last_name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    is_active: bool
    created_at: datetime
    temp_password: Optional[str] = None

    model_config = {"from_attributes": True}


class ParentStudentLink(BaseModel):
    student_id: uuid.UUID
    relationship: str = "Guardian"

# ── Promotions ──────────────────────────────────────────────────────────────

class PromotionStudentAction(BaseModel):
    student_id: uuid.UUID
    status: str  # "promoted", "repeated", "graduated"
    target_class_id: Optional[uuid.UUID] = None

class PromotionBulkCreate(BaseModel):
    source_session_id: uuid.UUID
    source_class_id: uuid.UUID
    target_session_id: uuid.UUID
    promotions: List[PromotionStudentAction]
