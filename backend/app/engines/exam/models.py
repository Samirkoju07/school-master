"""
Exam & Results engine — Exams, subjects, and student results.
"""
from __future__ import annotations

import uuid
from datetime import date, datetime
from typing import Optional

from sqlalchemy import Boolean, Date, Float, ForeignKey, Integer, String, Text, JSON
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import PublicBaseModel
from app.engines.organization.models import Subject


EXAM_TYPES = ('unit', 'half-yearly', 'final', 'internal', 'mock', 'other')

# Nepal grading scale
GRADE_SCALE = [
    (90, 'A+'), (80, 'A'), (70, 'B+'), (60, 'B'),
    (50, 'C+'), (40, 'C'), (35, 'D'), (0, 'NG')
]

def compute_grade(percentage: float) -> str:
    for threshold, grade in GRADE_SCALE:
        if percentage >= threshold:
            return grade
    return 'NG'


class Exam(PublicBaseModel):
    __tablename__ = "exams"

    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("tenants.id"), index=True, nullable=False)
    class_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("classes.id"), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    exam_type: Mapped[str] = mapped_column(String(50), nullable=False, default='unit')  # unit/half-yearly/final/internal/mock
    academic_session_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("academic_sessions.id"), index=True, nullable=False)
    start_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    end_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    is_published: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)


class ExamSubject(PublicBaseModel):
    __tablename__ = "exam_subjects"

    exam_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("exams.id", ondelete="CASCADE"), index=True, nullable=False)
    subject_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("subjects.id", ondelete="CASCADE"), index=True, nullable=False)
    max_marks: Mapped[float] = mapped_column(Float, nullable=False, default=100.0)
    pass_marks: Mapped[float] = mapped_column(Float, nullable=False, default=40.0)
    exam_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    weightage: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)  # for weighted average
    credit_hours: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)

    # Relationships
    subject_: Mapped["Subject"] = relationship("Subject")


class StudentExamMetadata(PublicBaseModel):
    __tablename__ = "student_exam_metadata"

    exam_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("exams.id", ondelete="CASCADE"), index=True, nullable=False)
    student_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("students.id", ondelete="CASCADE"), index=True, nullable=False)
    
    overall_remarks: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    behavior_conduct: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    work_habits: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    extra_curriculars: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)


class ExamResult(PublicBaseModel):
    __tablename__ = "exam_results"

    exam_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("exams.id", ondelete="CASCADE"), index=True, nullable=False)
    exam_subject_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("exam_subjects.id", ondelete="CASCADE"), index=True, nullable=False)
    student_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("students.id"), index=True, nullable=False)
    marks_obtained: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    is_absent: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    remarks: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    # Auto-computed fields
    percentage: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    grade: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)


class QuestionPaper(PublicBaseModel):
    __tablename__ = "question_papers"

    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("tenants.id"), index=True, nullable=False)
    exam_subject_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("exam_subjects.id", ondelete="CASCADE"), index=True, nullable=False)
    instructions: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    time_allowed_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=120)
    total_marks: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    design_settings: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)

    exam_subject: Mapped["ExamSubject"] = relationship("ExamSubject")
    sections: Mapped[list["QuestionSection"]] = relationship("QuestionSection", back_populates="paper", cascade="all, delete-orphan")


class QuestionSection(PublicBaseModel):
    __tablename__ = "question_sections"

    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("tenants.id"), index=True, nullable=False)
    paper_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("question_papers.id", ondelete="CASCADE"), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    instructions: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    paper: Mapped["QuestionPaper"] = relationship("QuestionPaper", back_populates="sections")
    questions: Mapped[list["Question"]] = relationship("Question", back_populates="section", cascade="all, delete-orphan")


class Question(PublicBaseModel):
    __tablename__ = "questions"

    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("tenants.id"), index=True, nullable=False)
    section_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("question_sections.id", ondelete="CASCADE"), index=True, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    marks: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    question_type: Mapped[str] = mapped_column(String(20), nullable=False, default='subjective')
    options: Mapped[Optional[list[str]]] = mapped_column(JSON, nullable=True)

    section: Mapped["QuestionSection"] = relationship("QuestionSection", back_populates="questions")
