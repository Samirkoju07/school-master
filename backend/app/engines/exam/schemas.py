"""
Exam schemas — Pydantic v2 models for Exam CRUD and results.
"""
from __future__ import annotations

import uuid
from datetime import date, datetime
from typing import Optional, List

from pydantic import BaseModel


class ExamCreate(BaseModel):
    class_id: uuid.UUID
    title: str
    exam_type: str = 'unit'
    academic_session_id: uuid.UUID
    start_date: Optional[date] = None
    end_date: Optional[date] = None


class ExamUpdate(BaseModel):
    title: Optional[str] = None
    exam_type: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    is_published: Optional[bool] = None


class ExamResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    class_id: uuid.UUID
    title: str
    exam_type: str
    academic_session_id: uuid.UUID
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    is_published: bool
    created_at: datetime
    model_config = {"from_attributes": True}


class ExamSubjectCreate(BaseModel):
    subject_id: uuid.UUID
    max_marks: float = 100.0
    pass_marks: float = 40.0
    exam_date: Optional[date] = None
    weightage: float = 1.0
    credit_hours: float = 1.0


class ExamSubjectResponse(BaseModel):
    id: uuid.UUID
    exam_id: uuid.UUID
    subject_id: uuid.UUID
    subject_name: Optional[str] = None
    max_marks: float
    pass_marks: float
    exam_date: Optional[date] = None
    weightage: float
    credit_hours: float
    created_at: datetime
    model_config = {"from_attributes": True}

class StudentExamMetadataBase(BaseModel):
    overall_remarks: Optional[str] = None
    behavior_conduct: Optional[str] = None
    work_habits: Optional[str] = None
    extra_curriculars: Optional[str] = None

class StudentExamMetadataCreate(StudentExamMetadataBase):
    student_id: uuid.UUID

class StudentExamMetadataUpdate(StudentExamMetadataBase):
    pass

class StudentExamMetadataResponse(StudentExamMetadataBase):
    id: uuid.UUID
    exam_id: uuid.UUID
    student_id: uuid.UUID
    created_at: datetime
    model_config = {"from_attributes": True}


class ResultEntry(BaseModel):
    student_id: uuid.UUID
    marks_obtained: Optional[float] = None
    is_absent: bool = False
    remarks: Optional[str] = None


class BulkResultSubmit(BaseModel):
    exam_subject_id: uuid.UUID
    results: List[ResultEntry]


class ExamResultResponse(BaseModel):
    id: uuid.UUID
    exam_id: uuid.UUID
    exam_subject_id: uuid.UUID
    student_id: uuid.UUID
    marks_obtained: Optional[float] = None
    is_absent: bool
    percentage: Optional[float] = None
    grade: Optional[str] = None
    remarks: Optional[str] = None
    model_config = {"from_attributes": True}


class SubjectResultDetail(BaseModel):
    subject_name: str
    max_marks: float
    pass_marks: float
    marks_obtained: Optional[float]
    percentage: Optional[float]
    grade: Optional[str]
    is_absent: bool
    is_passed: bool
    credit_hours: Optional[float] = 1.0


class StudentReportCard(BaseModel):
    student_id: uuid.UUID
    student_name: str
    admission_number: str
    class_name: str
    exam_title: str
    exam_type: str
    academic_session_id: uuid.UUID
    subjects: List[SubjectResultDetail]
    total_marks: float
    obtained_marks: float
    overall_percentage: float
    overall_grade: str
    rank: Optional[int] = None
    is_passed: bool
    attendance_percentage: Optional[float] = None
    grading_system: str = 'both'  # 'percentage', 'grade', or 'both'
    
    # Metadata
    overall_remarks: Optional[str] = None
    behavior_conduct: Optional[str] = None
    work_habits: Optional[str] = None
    extra_curriculars: Optional[str] = None


class QuestionBase(BaseModel):
    content: str
    marks: int = 1
    display_order: int = 0
    question_type: str = 'subjective'
    options: Optional[List[str]] = None

class QuestionCreate(QuestionBase):
    section_id: uuid.UUID

class QuestionUpdate(BaseModel):
    content: Optional[str] = None
    marks: Optional[int] = None
    display_order: Optional[int] = None
    question_type: Optional[str] = None
    options: Optional[List[str]] = None

class QuestionResponse(QuestionBase):
    id: uuid.UUID
    tenant_id: uuid.UUID
    section_id: uuid.UUID
    created_at: datetime
    model_config = {"from_attributes": True}


class QuestionSectionBase(BaseModel):
    title: str
    instructions: Optional[str] = None
    display_order: int = 0

class QuestionSectionCreate(QuestionSectionBase):
    paper_id: uuid.UUID

class QuestionSectionUpdate(BaseModel):
    title: Optional[str] = None
    instructions: Optional[str] = None
    display_order: Optional[int] = None

class QuestionSectionResponse(QuestionSectionBase):
    id: uuid.UUID
    tenant_id: uuid.UUID
    paper_id: uuid.UUID
    created_at: datetime
    model_config = {"from_attributes": True}


class PaperDesignSettings(BaseModel):
    header_text: Optional[str] = None
    sub_header_text: Optional[str] = None
    primary_color: str = "#000000"
    font_family: str = "sans"
    page_size: str = "A4"
    question_gap: str = "normal"
    show_logo: bool = True

class QuestionPaperBase(BaseModel):
    instructions: Optional[str] = None
    time_allowed_minutes: int = 120
    total_marks: int = 100
    design_settings: Optional[PaperDesignSettings] = None

class QuestionPaperCreate(QuestionPaperBase):
    exam_subject_id: uuid.UUID

class QuestionPaperUpdate(BaseModel):
    instructions: Optional[str] = None
    time_allowed_minutes: Optional[int] = None
    total_marks: Optional[int] = None
    design_settings: Optional[PaperDesignSettings] = None

class QuestionPaperResponse(QuestionPaperBase):
    id: uuid.UUID
    tenant_id: uuid.UUID
    exam_subject_id: uuid.UUID
    created_at: datetime
    model_config = {"from_attributes": True}

class QuestionSectionFullResponse(QuestionSectionResponse):
    questions: List[QuestionResponse] = []

class QuestionPaperFullResponse(QuestionPaperResponse):
    sections: List[QuestionSectionFullResponse] = []

# Full nested create/update schemas for upserting
class QuestionFullCreate(BaseModel):
    id: Optional[str] = None  # could be uuid string or 'new-123'
    content: str
    marks: int = 1
    question_type: str = 'subjective'
    options: Optional[List[str]] = None

class QuestionSectionFullCreate(BaseModel):
    id: Optional[str] = None
    title: str
    instructions: Optional[str] = None
    questions: List[QuestionFullCreate] = []

class QuestionPaperFullCreate(QuestionPaperBase):
    instructions: Optional[str] = None
    duration_minutes: Optional[int] = 120 # From frontend
    sections: List[QuestionSectionFullCreate] = []

