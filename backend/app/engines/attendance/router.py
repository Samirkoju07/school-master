"""
Attendance router — session management, bulk submit, and reporting.
All routes require authentication (CurrentUser).
"""
from __future__ import annotations

import uuid
from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, and_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.core.database import get_db
from app.engines.auth.deps import CurrentUser, CurrentTenantId
from app.engines.attendance.models import AttendanceRecord, AttendanceSession
from app.engines.attendance.schemas import (
    AttendanceRecordResponse,
    AttendanceSessionCreate,
    AttendanceSessionResponse,
    BulkAttendanceSubmit,
    ClassAttendanceSummary,
    StudentMonthlyAttendance,
)
from app.engines.organization.models import Student

router = APIRouter()


# ── Sessions ──────────────────────────────────────────────────────────────────

@router.post(
    "/sessions",
    response_model=AttendanceSessionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create an attendance session",
)
async def create_session(
    data: AttendanceSessionCreate,
    current_user: CurrentUser = None,
    db: AsyncSession = Depends(get_db),
) -> AttendanceSessionResponse:
    """Open a new attendance session for a class on a given date."""
    try:
        session = AttendanceSession(**data.model_dump())
        db.add(session)
        await db.commit()
        await db.refresh(session)
        return session
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Session already exists for this class/date, or invalid FK.",
        )


@router.get("/sessions", response_model=List[AttendanceSessionResponse], summary="List sessions")
async def list_sessions(
    class_id: Optional[uuid.UUID] = None,
    date: Optional[date] = None,
    subject: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    skip: int = 0,
    limit: int = 50,
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db),
) -> List[AttendanceSessionResponse]:
    """List attendance sessions scoped to the current tenant."""
    q = select(AttendanceSession).where(AttendanceSession.is_deleted == False)  # noqa: E712
    if tenant_id:
        q = q.where(AttendanceSession.tenant_id == tenant_id)
    if class_id:
        q = q.where(AttendanceSession.class_id == class_id)
    if date:
        q = q.where(AttendanceSession.date == date)
    if subject:
        q = q.where(AttendanceSession.subject == subject)
    if start_date:
        q = q.where(AttendanceSession.date >= start_date)
    if end_date:
        q = q.where(AttendanceSession.date <= end_date)
    q = q.offset(skip).limit(limit).order_by(AttendanceSession.date.desc())
    result = await db.execute(q)
    return list(result.scalars().all())


@router.post(
    "/sessions/{session_id}/submit",
    response_model=List[AttendanceRecordResponse],
    summary="Bulk submit attendance records",
)
async def submit_attendance(
    session_id: uuid.UUID,
    payload: BulkAttendanceSubmit,
    current_user: CurrentUser = None,
    db: AsyncSession = Depends(get_db),
) -> List[AttendanceRecordResponse]:
    """
    Bulk-submit all attendance records for a session at once.
    Overwrites any existing records for this session.
    Marks the session as finalized.
    """
    # Verify session exists
    result = await db.execute(
        select(AttendanceSession).where(AttendanceSession.id == session_id)
    )
    session = result.scalars().first()
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")
    if session.is_finalized:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This attendance session has already been finalized.",
        )

    # Ensure session_id in payload matches URL param
    if payload.session_id != session_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="session_id in body must match URL parameter.",
        )

    try:
        # Delete any existing draft records for this session
        existing = await db.execute(
            select(AttendanceRecord).where(AttendanceRecord.session_id == session_id)
        )
        for rec in existing.scalars().all():
            await db.delete(rec)

        # Insert new records
        new_records: list[AttendanceRecord] = []
        for item in payload.records:
            rec = AttendanceRecord(
                session_id=session_id,
                student_id=item.student_id,
                status=item.status,
                note=item.note,
            )
            db.add(rec)
            new_records.append(rec)

        # Finalize the session
        session.is_finalized = True
        await db.commit()

        # Refresh all records
        for rec in new_records:
            await db.refresh(rec)

        return new_records
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Attendance submission failed — check student IDs.",
        )


@router.get(
    "/sessions/{session_id}/records",
    response_model=List[AttendanceRecordResponse],
    summary="Get all records for a session",
)
async def get_session_records(
    session_id: uuid.UUID,
    current_user: CurrentUser = None,
    db: AsyncSession = Depends(get_db),
) -> List[AttendanceRecordResponse]:
    """Return all individual attendance records for a given session."""
    result = await db.execute(
        select(AttendanceRecord)
        .where(AttendanceRecord.session_id == session_id)
        .order_by(AttendanceRecord.created_at)
    )
    return list(result.scalars().all())


# ── Summary / Reporting ───────────────────────────────────────────────────────

@router.get(
    "/summary",
    response_model=ClassAttendanceSummary,
    summary="Daily attendance summary for a class",
)
async def get_daily_summary(
    class_id: uuid.UUID,
    date: date,
    current_user: CurrentUser = None,
    db: AsyncSession = Depends(get_db),
) -> ClassAttendanceSummary:
    """Return aggregated attendance statistics for a class on a specific date."""
    # Get the session
    sess_result = await db.execute(
        select(AttendanceSession).where(
            AttendanceSession.class_id == class_id,
            AttendanceSession.date == date,
        )
    )
    session = sess_result.scalars().first()
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No attendance session found for this class and date.",
        )

    # Count by status
    records_result = await db.execute(
        select(AttendanceRecord).where(AttendanceRecord.session_id == session.id)
    )
    records = records_result.scalars().all()

    total = len(records)
    counts = {"present": 0, "absent": 0, "late": 0, "excused": 0}
    for r in records:
        if r.status in counts:
            counts[r.status] += 1

    percentage = round((counts["present"] + counts["late"]) / total * 100, 2) if total else 0.0

    return ClassAttendanceSummary(
        class_id=class_id,
        date=date,
        total_students=total,
        present=counts["present"],
        absent=counts["absent"],
        late=counts["late"],
        excused=counts["excused"],
        percentage=percentage,
    )


@router.get(
    "/student/{student_id}",
    response_model=StudentMonthlyAttendance,
    summary="Student monthly attendance",
)
async def get_student_monthly(
    student_id: uuid.UUID,
    month: int,
    year: int,
    current_user: CurrentUser = None,
    db: AsyncSession = Depends(get_db),
) -> StudentMonthlyAttendance:
    """Return a student's attendance breakdown for a specific month/year."""
    from sqlalchemy import extract

    # Get all records for this student in the given month/year
    records_result = await db.execute(
        select(AttendanceRecord)
        .join(AttendanceSession, AttendanceRecord.session_id == AttendanceSession.id)
        .where(
            AttendanceRecord.student_id == student_id,
            extract("year", AttendanceSession.date) == year,
            extract("month", AttendanceSession.date) == month,
        )
    )
    records = records_result.scalars().all()

    total = len(records)
    counts = {"present": 0, "absent": 0, "late": 0, "excused": 0}
    for r in records:
        if r.status in counts:
            counts[r.status] += 1

    percentage = round(
        (counts["present"] + counts["late"]) / total * 100, 2
    ) if total else 0.0

    return StudentMonthlyAttendance(
        student_id=student_id,
        year=year,
        month=month,
        total_sessions=total,
        present=counts["present"],
        absent=counts["absent"],
        late=counts["late"],
        excused=counts["excused"],
        attendance_percentage=percentage,
    )
