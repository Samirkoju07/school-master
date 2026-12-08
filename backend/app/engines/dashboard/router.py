from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import func, case

from app.core.database import get_db
from app.engines.auth.deps import CurrentUser, CurrentTenantId
from app.engines.organization.models import Student, Staff, Class
from app.engines.dashboard import schemas

router = APIRouter()

@router.get("/summary", response_model=schemas.DashboardSummaryResponse, tags=["Dashboard"])
async def get_dashboard_summary(
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db)
) -> schemas.DashboardSummaryResponse:
    """Get aggregated statistics for the dashboard, scoped to the current tenant."""

    # Count students
    students_res = await db.execute(
        select(func.count(Student.id)).where(
            Student.is_deleted == False,  # noqa: E712
            Student.tenant_id == tenant_id
        )
    )
    total_students = students_res.scalar() or 0

    # Count staffs
    staffs_res = await db.execute(
        select(func.count(Staff.id)).where(
            Staff.is_deleted == False,  # noqa: E712
            Staff.tenant_id == tenant_id
        )
    )
    total_staffs = staffs_res.scalar() or 0

    # Count classes
    classes_res = await db.execute(
        select(func.count(Class.id)).where(
            Class.is_deleted == False,  # noqa: E712
            Class.tenant_id == tenant_id
        )
    )
    total_classes = classes_res.scalar() or 0

    # Average attendance using safe case expression
    from app.engines.attendance.models import AttendanceRecord, AttendanceSession
    att_res = await db.execute(
        select(
            func.sum(
                case((AttendanceRecord.status == "present", 1), else_=0)
            ),
            func.count(AttendanceRecord.id)
        )
        .join(AttendanceSession, AttendanceRecord.session_id == AttendanceSession.id)
        .where(
            AttendanceRecord.is_deleted == False,
            AttendanceSession.is_deleted == False,
            AttendanceSession.tenant_id == tenant_id
        )
    )
    row = att_res.first()
    present_count = row[0] if row and row[0] is not None else 0
    total_records = row[1] if row and row[1] is not None else 0

    avg_attendance = 0.0
    if total_records > 0:
        avg_attendance = round((present_count / total_records) * 100, 1)

    return schemas.DashboardSummaryResponse(
        total_students=total_students,
        total_staffs=total_staffs,
        total_classes=total_classes,
        avg_attendance=avg_attendance,
        recent_activities=[]
    )
