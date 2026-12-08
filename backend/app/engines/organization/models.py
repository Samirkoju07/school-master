"""
Organization models — AcademicSessions, Class, Student, StudentEnrollment, Staff, and StaffClass.
All models live in the public schema and use tenant_id for scoping.
"""
from __future__ import annotations

import uuid
from datetime import date
from typing import Optional, List

from sqlalchemy import Boolean, Date, ForeignKey, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.engines.attendance.models import AttendanceRecord
from app.models.base import PublicBaseModel


class AcademicSession(PublicBaseModel):
    """
    An academic session (year or term) for a tenant.
    Only one session should be active at a time.
    """
    __tablename__ = "academic_sessions"

    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)  # e.g., "2024-2025" or "Fall 2024"
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    # Relationships
    classes: Mapped[List["Class"]] = relationship("Class", back_populates="academic_session")


class Subject(PublicBaseModel):
    """
    Centralized master list of subjects offered in the school.
    """
    __tablename__ = "subjects"

    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    code: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    # Relationships
    staff_classes: Mapped[List["StaffClass"]] = relationship("StaffClass", back_populates="subject_")


class Class(PublicBaseModel):
    """
    A class/section within a tenant for a specific academic session.
    """
    __tablename__ = "classes"

    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    academic_session_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("academic_sessions.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)        # e.g. '10A'
    grade: Mapped[str] = mapped_column(String(50), nullable=False)        # e.g. '10' or 'Semester 1'
    section: Mapped[str] = mapped_column(String(50), nullable=False)      # e.g. 'A'
    
    class_staff_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("staff.id", ondelete="SET NULL"),
        nullable=True,
    )

    # Relationships
    academic_session: Mapped["AcademicSession"] = relationship("AcademicSession", back_populates="classes")
    enrollments: Mapped[List["StudentEnrollment"]] = relationship("StudentEnrollment", back_populates="class_")
    staff_classes: Mapped[List["StaffClass"]] = relationship("StaffClass", back_populates="class_")


class Student(PublicBaseModel):
    """
    Student profile entity — linked to a User account if they have app access.
    """
    __tablename__ = "students"

    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    
    # Identity
    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    last_name: Mapped[str] = mapped_column(String(100), nullable=False)
    email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    phone: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    date_of_birth: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    gender: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)

    # Admission
    admission_number: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    admission_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)

    # Guardian
    guardian_name: Mapped[str] = mapped_column(String(150), nullable=False)
    guardian_phone: Mapped[str] = mapped_column(String(20), nullable=False)
    guardian_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    # ID Card / Extra info
    blood_group: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    emergency_contact: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    photo_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    id_card_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    address: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    # Relationships
    enrollments: Mapped[List["StudentEnrollment"]] = relationship("StudentEnrollment", back_populates="student")
    parent_links: Mapped[List["ParentStudent"]] = relationship("ParentStudent", back_populates="student")
    
    # Needs string import because it's in another module
    attendance_records: Mapped[List["AttendanceRecord"]] = relationship(
        "AttendanceRecord", back_populates="student"
    )


class StudentEnrollment(PublicBaseModel):
    """
    Tracks a student's enrollment in a specific class for a specific academic session.
    """
    __tablename__ = "student_enrollments"

    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    student_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    class_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("classes.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    academic_session_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("academic_sessions.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    roll_number: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    
    __table_args__ = (
        UniqueConstraint('student_id', 'academic_session_id', name='uq_student_session_enrollment'),
    )

    # Relationships
    student: Mapped["Student"] = relationship("Student", back_populates="enrollments")
    class_: Mapped["Class"] = relationship("Class", back_populates="enrollments")


class Staff(PublicBaseModel):
    """
    Staff entity — replaces Teacher to encompass all employees.
    """
    __tablename__ = "staff"

    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    # Identity
    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    last_name: Mapped[str] = mapped_column(String(100), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    phone: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)

    # Professional & Lifecycle
    employee_id: Mapped[str] = mapped_column(String(50), nullable=False)
    staff_type: Mapped[str] = mapped_column(String(50), nullable=False, default="Teacher") # Teacher, Admin, Driver...
    designation: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    qualification: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    subject_specialization: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    
    employment_status: Mapped[str] = mapped_column(String(50), nullable=False, default="Active") # Active, Resigned, On Leave
    join_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    leave_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)

    # ID Card / Extra info
    blood_group: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    emergency_contact: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    address: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)

    photo_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    id_card_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    # Relationships
    staff_classes: Mapped[List["StaffClass"]] = relationship("StaffClass", back_populates="staff")


class StaffClass(PublicBaseModel):
    """
    Junction table — maps staff (teachers) to classes/subjects they teach for a specific session.
    """
    __tablename__ = "staff_classes"

    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    staff_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("staff.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    class_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("classes.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    subject_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("subjects.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    academic_session_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("academic_sessions.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    # Relationships
    staff: Mapped["Staff"] = relationship("Staff", back_populates="staff_classes")
    class_: Mapped["Class"] = relationship("Class", back_populates="staff_classes")
    subject_: Mapped["Subject"] = relationship("Subject", back_populates="staff_classes")


class Parent(PublicBaseModel):
    """
    Parent/Guardian entity linked to one or more Students.
    """
    __tablename__ = "parents"

    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    last_name: Mapped[str] = mapped_column(String(100), nullable=False)
    email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    phone: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    # Relationships
    student_links: Mapped[List["ParentStudent"]] = relationship("ParentStudent", back_populates="parent")


class ParentStudent(PublicBaseModel):
    """
    Junction table for many-to-many relationship between Parents and Students.
    """
    __tablename__ = "parent_students"

    parent_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("parents.id", ondelete="CASCADE"), nullable=False, index=True)
    student_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    relationship: Mapped[str] = mapped_column(String(50), nullable=False, default="Guardian")  # Mother, Father, Guardian

    # Relationships
    import sqlalchemy.orm as orm
    parent: Mapped["Parent"] = orm.relationship("Parent", back_populates="student_links")
    student: Mapped["Student"] = orm.relationship("Student", back_populates="parent_links")
