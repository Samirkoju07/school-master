from fastapi import APIRouter, Depends, status, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List, Optional
import uuid

from app.core.database import get_db
from app.engines.auth.deps import CurrentUser, CurrentTenantId
from app.engines.timetable.models import TimetablePeriod, TimetableEntry
from app.engines.organization.models import Class
from app.engines.timetable.schemas import (
    TimetablePeriodCreate, TimetablePeriodUpdate, TimetablePeriodResponse,
    TimetableEntryCreate, TimetableEntryResponse,
    TimetableEntryBulkCreate
)

router = APIRouter()



# ═══════════════════════════════════════════════════════════════════
#  PERIODS
# ═══════════════════════════════════════════════════════════════════

@router.post("/periods", response_model=TimetablePeriodResponse, status_code=status.HTTP_201_CREATED, tags=["Periods"])
async def create_period(
    data: TimetablePeriodCreate,
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db),
):
    class_result = await db.execute(
        select(Class.id).where(
            Class.id == data.class_id,
            Class.tenant_id == tenant_id,
            Class.is_deleted == False,
        )
    )
    if class_result.scalar_one_or_none() is None:
        raise HTTPException(status_code=404, detail="Class not found")

    period = TimetablePeriod(**data.model_dump(), tenant_id=tenant_id)
    db.add(period)
    await db.commit()
    await db.refresh(period)
    return period


@router.get("/periods", response_model=List[TimetablePeriodResponse], tags=["Periods"])
async def list_periods(
    class_id: uuid.UUID = Query(...),
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db),
):
    class_result = await db.execute(
        select(Class.id).where(
            Class.id == class_id,
            Class.tenant_id == tenant_id,
            Class.is_deleted == False,
        )
    )
    if class_result.scalar_one_or_none() is None:
        raise HTTPException(status_code=404, detail="Class not found")

    result = await db.execute(
        select(TimetablePeriod)
        .where(
            TimetablePeriod.tenant_id == tenant_id,
            TimetablePeriod.class_id == class_id,
            TimetablePeriod.is_deleted == False,
        )
        .order_by(TimetablePeriod.start_time)
    )
    return result.scalars().all()


@router.post("/classes/{target_class_id}/copy-from/{source_class_id}", tags=["Timetable"])
async def copy_class_timetable(
    target_class_id: uuid.UUID,
    source_class_id: uuid.UUID,
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db),
):
    class_result = await db.execute(
        select(Class).where(
            Class.id.in_([source_class_id, target_class_id]),
            Class.tenant_id == tenant_id,
            Class.is_deleted == False,
        )
    )
    classes_by_id = {class_item.id: class_item for class_item in class_result.scalars().all()}
    source_class = classes_by_id.get(source_class_id)
    target_class = classes_by_id.get(target_class_id)
    if source_class is None or target_class is None:
        raise HTTPException(status_code=404, detail="Class not found")
    if (
        source_class.section.strip().casefold() != "a"
        or target_class.section.strip().casefold() != "b"
        or source_class.grade != target_class.grade
        or source_class.academic_session_id != target_class.academic_session_id
    ):
        raise HTTPException(
            status_code=400,
            detail="Timetables can only be copied from Section A to Section B of the same grade and academic session",
        )

    source_periods_result = await db.execute(
        select(TimetablePeriod).where(
            TimetablePeriod.tenant_id == tenant_id,
            TimetablePeriod.class_id == source_class_id,
            TimetablePeriod.is_deleted == False,
        ).order_by(TimetablePeriod.start_time)
    )
    source_periods = source_periods_result.scalars().all()
    if not source_periods:
        raise HTTPException(status_code=400, detail="Section A has no periods to copy")

    target_entries_result = await db.execute(
        select(TimetableEntry).where(
            TimetableEntry.tenant_id == tenant_id,
            TimetableEntry.class_id == target_class_id,
            TimetableEntry.is_deleted == False,
        )
    )
    for entry in target_entries_result.scalars().all():
        entry.soft_delete()

    target_periods_result = await db.execute(
        select(TimetablePeriod).where(
            TimetablePeriod.tenant_id == tenant_id,
            TimetablePeriod.class_id == target_class_id,
            TimetablePeriod.is_deleted == False,
        )
    )
    for period in target_periods_result.scalars().all():
        period.soft_delete()

    period_ids = {
        period.id: uuid.uuid4()
        for period in source_periods
    }
    db.add_all([
        TimetablePeriod(
            id=period_ids[period.id],
            tenant_id=tenant_id,
            class_id=target_class_id,
            name=period.name,
            start_time=period.start_time,
            end_time=period.end_time,
            is_break=period.is_break,
        )
        for period in source_periods
    ])
    await db.flush()

    source_entries_result = await db.execute(
        select(TimetableEntry).where(
            TimetableEntry.tenant_id == tenant_id,
            TimetableEntry.class_id == source_class_id,
            TimetableEntry.period_id.in_(period_ids.keys()),
            TimetableEntry.is_deleted == False,
        )
    )
    source_entries = source_entries_result.scalars().all()
    db.add_all([
        TimetableEntry(
            tenant_id=tenant_id,
            class_id=target_class_id,
            period_id=period_ids[entry.period_id],
            subject_id=entry.subject_id,
            staff_id=entry.staff_id,
            room=entry.room,
            day_of_week=entry.day_of_week,
        )
        for entry in source_entries
    ])

    await db.commit()
    return {
        "detail": "Timetable copied from Section A",
        "periods_copied": len(source_periods),
        "entries_copied": len(source_entries),
    }


@router.patch("/periods/{period_id}", response_model=TimetablePeriodResponse, tags=["Periods"])
async def update_period(
    period_id: uuid.UUID,
    data: TimetablePeriodUpdate,
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(TimetablePeriod).where(
            TimetablePeriod.id == period_id,
            TimetablePeriod.tenant_id == tenant_id,
            TimetablePeriod.is_deleted == False,
        )
    )
    period = result.scalar_one_or_none()
    if not period:
        raise HTTPException(status_code=404, detail="Period not found")
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(period, key, value)
    await db.commit()
    await db.refresh(period)
    return period


@router.delete("/periods/{period_id}", status_code=status.HTTP_200_OK, tags=["Periods"])
async def delete_period(
    period_id: uuid.UUID,
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(TimetablePeriod).where(
            TimetablePeriod.id == period_id,
            TimetablePeriod.tenant_id == tenant_id,
            TimetablePeriod.is_deleted == False,
        )
    )
    period = result.scalar_one_or_none()
    if not period:
        raise HTTPException(status_code=404, detail="Period not found")

    entries_result = await db.execute(
        select(TimetableEntry).where(
            TimetableEntry.period_id == period.id,
            TimetableEntry.tenant_id == tenant_id,
            TimetableEntry.is_deleted == False,
        )
    )
    for entry in entries_result.scalars().all():
        entry.soft_delete()

    period.soft_delete()
    await db.commit()
    return {"detail": "Period deleted"}


# ═══════════════════════════════════════════════════════════════════
#  TIMETABLE ENTRIES
# ═══════════════════════════════════════════════════════════════════

@router.post("/entries/bulk", response_model=List[TimetableEntryResponse], status_code=status.HTTP_201_CREATED, tags=["Entries"])
async def bulk_upsert_entries(
    data: TimetableEntryBulkCreate,
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db),
):
    """Bulk create/update timetable entries for a class."""
    created = []
    for entry_data in data.entries:
        period_result = await db.execute(
            select(TimetablePeriod.id).where(
                TimetablePeriod.id == entry_data.period_id,
                TimetablePeriod.class_id == entry_data.class_id,
                TimetablePeriod.tenant_id == tenant_id,
                TimetablePeriod.is_deleted == False,
            )
        )
        if period_result.scalar_one_or_none() is None:
            raise HTTPException(
                status_code=400,
                detail="Period does not belong to the specified class",
            )

        # Delete existing entry for same class+period+day to allow upsert
        existing = await db.execute(
            select(TimetableEntry).where(
                TimetableEntry.tenant_id == tenant_id,
                TimetableEntry.class_id == entry_data.class_id,
                TimetableEntry.period_id == entry_data.period_id,
                TimetableEntry.day_of_week == entry_data.day_of_week,
            )
        )
        old = existing.scalar_one_or_none()
        if old:
            await db.delete(old)

        entry = TimetableEntry(**entry_data.model_dump(), tenant_id=tenant_id)
        db.add(entry)
        created.append(entry)

    await db.commit()
    for e in created:
        await db.refresh(e)
    return created


@router.get("/entries", response_model=List[TimetableEntryResponse], tags=["Entries"])
async def list_entries(
    class_id: Optional[uuid.UUID] = Query(None),
    staff_id: Optional[uuid.UUID] = Query(None),
    day_of_week: Optional[int] = Query(None),
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db),
):
    """List timetable entries, filterable by class, staff, or day."""
    q = select(TimetableEntry).where(
        TimetableEntry.tenant_id == tenant_id,
        TimetableEntry.is_deleted == False,
    )
    if class_id:
        q = q.where(TimetableEntry.class_id == class_id)
    if staff_id:
        q = q.where(TimetableEntry.staff_id == staff_id)
    if day_of_week is not None:
        q = q.where(TimetableEntry.day_of_week == day_of_week)

    result = await db.execute(q.order_by(TimetableEntry.day_of_week, TimetableEntry.period_id))
    return result.scalars().all()


@router.delete("/entries/{entry_id}", status_code=status.HTTP_200_OK, tags=["Entries"])
async def delete_entry(
    entry_id: uuid.UUID,
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(TimetableEntry).where(TimetableEntry.id == entry_id, TimetableEntry.tenant_id == tenant_id))
    entry = result.scalar_one_or_none()
    if not entry:
        raise HTTPException(status_code=404, detail="Entry not found")
    entry.soft_delete()
    await db.commit()
    return {"detail": "Entry deleted"}
