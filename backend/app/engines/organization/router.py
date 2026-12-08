"""
Organization router — CRUD for Classes, Students, and Staffs.
All routes require authentication (CurrentUser).
"""
from __future__ import annotations

import uuid
import random
import string
import secrets
import string as string_module
from datetime import datetime
from typing import List, Optional

from app.engines.user.models import User, TenantUser
from app.engines.auth.jwt_service import get_password_hash

def _generate_secure_password(length: int = 12) -> str:
    """Generate a cryptographically secure random password."""
    alphabet = string_module.ascii_letters + string_module.digits + "@#$!"
    while True:
        pwd = ''.join(secrets.choice(alphabet) for _ in range(length))
        if (any(c.isupper() for c in pwd) and any(c.islower() for c in pwd)
                and any(c.isdigit() for c in pwd)):
            return pwd

from fastapi import APIRouter, Depends, HTTPException, status, Response, Header
from sqlalchemy import case, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.engines.auth.deps import CurrentUser, CurrentTenantId
from app.engines.organization.models import Class, Student, Staff, StaffClass, Parent, ParentStudent, StudentEnrollment, Subject
from app.engines.tenant.models import Tenant
from app.engines.organization.schemas import (
    PromotionBulkCreate,
    ClassBulkCreate,
    ClassCreate,
    ClassResponse,
    ClassUpdate,
    ParentCreate,
    ParentResponse,
    ParentUpdate,
    ParentStudentLink,
    StudentCreate,
    StudentResponse,
    StudentUpdate,
    StaffCreate,
    StaffResponse,
    StaffUpdate,
    StaffClassCreate,
    StaffClassResponse,
    SubjectCreate,
    SubjectResponse,
    SubjectUpdate,
)

router = APIRouter()

from typing import Union

# ── Current User Profile ──────────────────────────────────────────────────────

@router.get("/profile/me", response_model=Union[StudentResponse, StaffResponse])
async def get_my_profile(
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    """Fetch the full Student or Staff profile for the currently logged in user."""
    tu_result = await db.execute(
        select(TenantUser)
        .where(TenantUser.user_id == current_user.id, TenantUser.is_active == True)
        .limit(1)
    )
    tenant_user = tu_result.scalars().first()
    if not tenant_user:
        raise HTTPException(status_code=403, detail="Not associated with a tenant.")
    
    role = tenant_user.role
    
    if role == 'student':
        result = await db.execute(
            select(Student).options(selectinload(Student.enrollments)).where(Student.user_id == current_user.id)
        )
        student = result.scalar_one_or_none()
        if not student:
            raise HTTPException(status_code=404, detail="Student profile not found")
        return student
    elif role in ['teacher', 'admin', 'staff']:
        result = await db.execute(select(Staff).where(Staff.user_id == current_user.id))
        staff = result.scalar_one_or_none()
        if not staff:
            raise HTTPException(status_code=404, detail="Staff profile not found")
        return staff
    else:
        raise HTTPException(status_code=400, detail="Unsupported user role for profile")

# ── Academic Sessions ─────────────────────────────────────────────────────────
from app.engines.organization.models import AcademicSession
from app.engines.organization.schemas import AcademicSessionCreate, AcademicSessionUpdate, AcademicSessionResponse

@router.post("/academic-sessions", response_model=AcademicSessionResponse, status_code=status.HTTP_201_CREATED)
async def create_academic_session(
    data: AcademicSessionCreate,
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db),
):
    try:
        session = AcademicSession(tenant_id=tenant_id, **data.model_dump())
        db.add(session)
        await db.commit()
        await db.refresh(session)
        return session
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Database integrity error"
        )

@router.get("/academic-sessions", response_model=List[AcademicSessionResponse])
async def list_academic_sessions(
    skip: int = 0,
    limit: int = 100,
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db),
):
    stmt = select(AcademicSession).where(AcademicSession.tenant_id == tenant_id).offset(skip).limit(limit)
    result = await db.execute(stmt)
    return result.scalars().all()


# ── Subjects ──────────────────────────────────────────────────────────────────

@router.post("/subjects", response_model=SubjectResponse, status_code=status.HTTP_201_CREATED)
async def create_subject(
    data: SubjectCreate,
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db),
):
    try:
        subject = Subject(tenant_id=tenant_id, **data.model_dump())
        db.add(subject)
        await db.commit()
        await db.refresh(subject)
        return subject
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Database integrity error"
        )


@router.get("/subjects", response_model=List[SubjectResponse])
async def list_subjects(
    skip: int = 0,
    limit: int = 100,
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Subject).where(Subject.tenant_id == tenant_id).offset(skip).limit(limit)
    result = await db.execute(stmt)
    return result.scalars().all()


@router.patch("/subjects/{subject_id}", response_model=SubjectResponse)
async def update_subject(
    subject_id: uuid.UUID,
    data: SubjectUpdate,
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Subject).where(Subject.id == subject_id, Subject.tenant_id == tenant_id)
    result = await db.execute(stmt)
    subject = result.scalar_one_or_none()
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")

    update_data = data.model_dump(exclude_unset=True)
    for k, v in update_data.items():
        setattr(subject, k, v)
    
    try:
        await db.commit()
        await db.refresh(subject)
        return subject
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Database integrity error"
        )

# ── Classes ───────────────────────────────────────────────────────────────────═══════════════════════════════════════════════════════════════════
#  ID GENERATION HELPERS
# ═══════════════════════════════════════════════════════════════════

async def _generate_admission_number(db: AsyncSession, tenant_id: uuid.UUID) -> str:
    """Generate a unique admission number: ADM-YYYY-NNNNN (5 random digits)."""
    year = datetime.now().year
    for _ in range(20):  # retry up to 20 times to avoid collision
        suffix = ''.join(random.choices(string.digits, k=5))
        candidate = f"ADM-{year}-{suffix}"
        result = await db.execute(
            select(Student).where(
                Student.tenant_id == tenant_id,
                Student.admission_number == candidate,
            )
        )
        if result.scalars().first() is None:
            return candidate
    raise HTTPException(status_code=500, detail="Could not generate unique admission number.")


async def _generate_employee_id(db: AsyncSession, tenant_id: uuid.UUID) -> str:
    """Generate a unique employee ID: EMP-NNNNN (5 random digits)."""
    for _ in range(20):
        suffix = ''.join(random.choices(string.digits, k=5))
        candidate = f"EMP-{suffix}"
        result = await db.execute(
            select(Staff).where(
                Staff.tenant_id == tenant_id,
                Staff.employee_id == candidate,
            )
        )
        if result.scalars().first() is None:
            return candidate
    raise HTTPException(status_code=500, detail="Could not generate unique employee ID.")



# ═══════════════════════════════════════════════════════════════════
#  CLASSES
# ═══════════════════════════════════════════════════════════════════

@router.post(
    "/classes",
    response_model=ClassResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Classes"],
)
async def create_class(
    data: ClassCreate,
    current_user: CurrentUser,
    x_tenant_id: uuid.UUID = Header(...),
    db: AsyncSession = Depends(get_db),
) -> ClassResponse:
    """Create a new class/section for a tenant."""
    try:
        obj = Class(**data.model_dump(), tenant_id=x_tenant_id)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        return obj
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Class could not be created — possible duplicate or invalid FK.",
        )



@router.post(
    "/classes/bulk",
    response_model=List[ClassResponse],
    status_code=status.HTTP_201_CREATED,
    tags=["Classes"],
)
async def bulk_create_classes(
    data: ClassBulkCreate,
    current_user: CurrentUser,
    x_tenant_id: uuid.UUID = Header(...),
    db: AsyncSession = Depends(get_db),
) -> List[ClassResponse]:
    """Create multiple classes/sections in bulk."""
    from sqlalchemy import delete
    created_classes = []
    try:
        if data.replace_existing:
            await db.execute(
                delete(Class)
                .where(Class.tenant_id == x_tenant_id)
                .where(Class.academic_session_id == data.academic_session_id)
            )
        
        for class_data in data.classes:
            obj = Class(**class_data.model_dump(), tenant_id=x_tenant_id)
            db.add(obj)
            created_classes.append(obj)
        await db.commit()
        for obj in created_classes:
            await db.refresh(obj)
        return created_classes
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Classes could not be created — possible duplicates or invalid FKs.",
        )


@router.get("/classes", response_model=List[ClassResponse], tags=["Classes"])
async def list_classes(
    skip: int = 0,
    limit: int = 50,
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db),
) -> List[ClassResponse]:
    """List classes scoped to the current tenant in its configured grade order."""
    q = select(Class).where(Class.is_deleted == False)  # noqa: E712
    if tenant_id:
        q = q.where(Class.tenant_id == tenant_id)

    tenant = await db.get(Tenant, tenant_id) if tenant_id else None
    academic_config = tenant.academic_config or {} if tenant else {}
    active_grades = academic_config.get("active_grades")
    if isinstance(active_grades, str):
        active_grades = [grade.strip() for grade in active_grades.split(",") if grade.strip()]
    elif not isinstance(active_grades, list):
        active_grades = []
    if not active_grades and isinstance(academic_config.get("gradeLevels"), str):
        active_grades = [
            grade.strip()
            for grade in academic_config["gradeLevels"].split(",")
            if grade.strip()
        ]
    if not active_grades:
        active_grades = [
            "Play Group", "Nursery", "LKG", "UKG",
            "1", "2", "3", "4", "5", "6", "7", "8", "9", "10",
        ]

    grade_order = case(
        *[(Class.grade == grade, index) for index, grade in enumerate(active_grades)],
        else_=len(active_grades),
    )
    q = q.order_by(grade_order, Class.grade, Class.section).offset(skip).limit(limit)
    result = await db.execute(q)
    return list(result.scalars().all())


@router.get("/classes/{class_id}", response_model=ClassResponse, tags=["Classes"])
async def get_class(
    class_id: uuid.UUID,
    current_user: CurrentUser = None,
    db: AsyncSession = Depends(get_db),
) -> ClassResponse:
    result = await db.execute(select(Class).where(Class.id == class_id))
    obj = result.scalars().first()
    if not obj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class not found.")
    return obj


@router.patch("/classes/{class_id}", response_model=ClassResponse, tags=["Classes"])
async def update_class(
    class_id: uuid.UUID,
    data: ClassUpdate,
    current_user: CurrentUser = None,
    db: AsyncSession = Depends(get_db),
) -> ClassResponse:
    result = await db.execute(select(Class).where(Class.id == class_id))
    obj = result.scalars().first()
    if not obj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class not found.")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(obj, field, value)
    try:
        await db.commit()
        await db.refresh(obj)
        return obj
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Update conflict.")


@router.delete("/classes/{class_id}", status_code=status.HTTP_200_OK, tags=["Classes"])
async def delete_class(
    class_id: uuid.UUID,
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db),
) -> dict:
    result = await db.execute(
        select(Class).where(
            Class.id == class_id,
            Class.tenant_id == tenant_id,
            Class.is_deleted == False,
        )
    )
    obj = result.scalars().first()
    if not obj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class not found.")
    obj.soft_delete()
    await db.commit()
    return {"detail": "Class deleted successfully."}


# ═══════════════════════════════════════════════════════════════════
#  STUDENTS
# ═══════════════════════════════════════════════════════════════════

@router.post(
    "/students",
    response_model=StudentResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Students"],
)
async def create_student(
    data: StudentCreate,
    current_user: CurrentUser,
    x_tenant_id: uuid.UUID = Header(...),
    db: AsyncSession = Depends(get_db),
) -> StudentResponse:
    """Enroll a new student in a class. admission_number is auto-generated."""
    admission_number = await _generate_admission_number(db, x_tenant_id)
    payload = data.model_dump()
    payload["admission_number"] = admission_number
    
    # Extract enrollment data
    class_id = payload.pop("class_id")
    academic_session_id = payload.pop("academic_session_id")
    roll_number = payload.pop("roll_number", None)
    
    try:
        obj = Student(**payload, tenant_id=x_tenant_id)
        db.add(obj)
        await db.flush()
        
        from app.engines.organization.models import StudentEnrollment
        enrollment = StudentEnrollment(
            tenant_id=x_tenant_id,
            student_id=obj.id,
            class_id=class_id,
            academic_session_id=academic_session_id,
            roll_number=roll_number
        )
        db.add(enrollment)
        
        await db.commit()
        result = await db.execute(
            select(Student).options(selectinload(Student.enrollments)).where(Student.id == obj.id)
        )
        return result.scalars().first()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Student could not be created — check FK references.",
        )


@router.get("/students", response_model=List[StudentResponse], tags=["Students"])
async def list_students(
    class_id: Optional[uuid.UUID] = None,
    academic_session_id: Optional[uuid.UUID] = None,
    skip: int = 0,
    limit: int = 50,
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db),
) -> List[StudentResponse]:
    """List students scoped to the current tenant."""
    q = select(Student).where(Student.is_deleted == False)  # noqa: E712
    if academic_session_id is None:
        q = q.where(Student.is_active == True)  # noqa: E712
    if tenant_id:
        q = q.where(Student.tenant_id == tenant_id)
    if class_id or academic_session_id:
        from app.engines.organization.models import StudentEnrollment
        q = q.join(StudentEnrollment, Student.id == StudentEnrollment.student_id)
        if class_id:
            q = q.where(StudentEnrollment.class_id == class_id)
        if academic_session_id:
            q = q.where(StudentEnrollment.academic_session_id == academic_session_id)
    q = q.offset(skip).limit(limit).order_by(Student.first_name, Student.last_name).options(selectinload(Student.enrollments))
    result = await db.execute(q)
    students = list(result.scalars().all())
    # Enrich each student with the enrollment matching the requested filters.
    for s in students:
        enrollment = next(
            (
                item
                for item in s.enrollments
                if (class_id is None or item.class_id == class_id)
                and (
                    academic_session_id is None
                    or item.academic_session_id == academic_session_id
                )
            ),
            None,
        )
        if enrollment:
            s.class_id = enrollment.class_id
            s.roll_number = enrollment.roll_number
        else:
            s.class_id = None
            s.roll_number = None
    return students


@router.get("/students/{student_id}", response_model=StudentResponse, tags=["Students"])
async def get_student(
    student_id: uuid.UUID,
    current_user: CurrentUser = None,
    db: AsyncSession = Depends(get_db),
) -> StudentResponse:
    result = await db.execute(select(Student).options(selectinload(Student.enrollments)).where(Student.id == student_id))
    obj = result.scalars().first()
    if not obj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found.")
    # Enrich with primary class_id and roll_number from enrollments (if any)
    if obj.enrollments:
        enrollment = obj.enrollments[0]
        obj.class_id = enrollment.class_id
        obj.roll_number = enrollment.roll_number
    else:
        obj.class_id = None
        obj.roll_number = None
    return obj


@router.patch("/students/{student_id}", response_model=StudentResponse, tags=["Students"])
async def update_student(
    student_id: uuid.UUID,
    data: StudentUpdate,
    current_user: CurrentUser = None,
    db: AsyncSession = Depends(get_db),
) -> StudentResponse:
    result = await db.execute(select(Student).where(Student.id == student_id))
    obj = result.scalars().first()
    if not obj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found.")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(obj, field, value)
    try:
        await db.commit()
        result = await db.execute(
            select(Student).options(selectinload(Student.enrollments)).where(Student.id == obj.id)
        )
        return result.scalars().first()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Update conflict.")


@router.delete("/students/{student_id}", status_code=status.HTTP_200_OK, tags=["Students"])
async def delete_student(
    student_id: uuid.UUID,
    current_user: CurrentUser = None,
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Soft-delete a student record."""
    result = await db.execute(select(Student).where(Student.id == student_id))
    obj = result.scalars().first()
    if not obj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found.")
    obj.soft_delete()
    await db.commit()
    return {"detail": "Student deleted successfully."}


@router.post("/students/{student_id}/create-login", tags=["Students"])
async def create_student_login(
    student_id: uuid.UUID,
    current_user: CurrentUser,
    x_tenant_id: uuid.UUID = Header(...),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Create a login account for a student. Returns a one-time password shown once."""
    result = await db.execute(select(Student).where(Student.id == student_id))
    student = result.scalars().first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")
    if not student.email:
        raise HTTPException(status_code=400, detail="Student has no email address. Add an email first.")
    
    # Check if user already exists
    user_result = await db.execute(select(User).where(User.email == student.email))
    existing = user_result.scalars().first()
    if existing:
        raise HTTPException(status_code=409, detail="A login account already exists for this email.")
    
    temp_password = _generate_secure_password()
    user = User(
        email=student.email,
        hashed_password=get_password_hash(temp_password),
        first_name=student.first_name,
        last_name=student.last_name,
        is_active=True,
        is_verified=True,
        force_password_change=True,
    )
    db.add(user)
    await db.flush()
    
    tenant_user = TenantUser(
        user_id=user.id,
        tenant_id=x_tenant_id,
        role='student',
        is_active=True,
    )
    db.add(tenant_user)
    
    student.user_id = user.id
    await db.commit()
    
    return {
        "detail": "Login created successfully.",
        "email": student.email,
        "temp_password": temp_password,
        "note": "Share this password securely with the student. They will be asked to change it on first login."
    }


# ═══════════════════════════════════════════════════════════════════
#  TEACHERS
# ═══════════════════════════════════════════════════════════════════

@router.post(
    "/staff",
    response_model=StaffResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Staffs"],
)
async def create_staff(
    data: StaffCreate,
    current_user: CurrentUser,
    x_tenant_id: uuid.UUID = Header(...),
    db: AsyncSession = Depends(get_db),
) -> StaffResponse:
    """Register a new staff."""
    employee_id = await _generate_employee_id(db, x_tenant_id)
    
    # Staff login is no longer auto-created. Admin must call create_staff_login.
    
    payload = data.model_dump()
    payload['email'] = str(data.email)
    payload['employee_id'] = employee_id
    payload['user_id'] = None
    
    try:
        obj = Staff(**payload, tenant_id=x_tenant_id)
        db.add(obj)
        await db.commit()
        await db.refresh(obj)
        response = StaffResponse.model_validate(obj)
        return response
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=409, detail="Staff could not be created — possible duplicate email.")

@router.post("/staff/{staff_id}/create-login", tags=["Staffs"])
async def create_staff_login(
    staff_id: uuid.UUID,
    current_user: CurrentUser,
    x_tenant_id: uuid.UUID = Header(...),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Create a login account for a staff. Returns a one-time password shown once."""
    result = await db.execute(select(Staff).where(Staff.id == staff_id))
    staff = result.scalars().first()
    if not staff:
        raise HTTPException(status_code=404, detail="Staff not found.")
    
    user_result = await db.execute(select(User).where(User.email == staff.email))
    existing = user_result.scalars().first()
    if existing:
        raise HTTPException(status_code=409, detail="A login account already exists for this email.")
    
    temp_password = _generate_secure_password()
    user = User(
        email=staff.email,
        hashed_password=get_password_hash(temp_password),
        first_name=staff.first_name,
        last_name=staff.last_name,
        is_active=True,
        is_verified=True,
        force_password_change=True,
    )
    db.add(user)
    await db.flush()
    
    tenant_user = TenantUser(
        user_id=user.id,
        tenant_id=x_tenant_id,
        role='staff',
        is_active=True,
    )
    db.add(tenant_user)
    
    staff.user_id = user.id
    await db.commit()
    
    return {
        "detail": "Login created successfully.",
        "email": staff.email,
        "temp_password": temp_password,
        "note": "Share this password securely with the staff. They will be asked to change it on first login."
    }


@router.get("/staff", response_model=List[StaffResponse], tags=["Staffs"])
async def list_staff(
    skip: int = 0,
    limit: int = 50,
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db),
) -> List[StaffResponse]:
    q = select(Staff).where(Staff.is_deleted == False, Staff.is_active == True)  # noqa: E712
    if tenant_id:
        q = q.where(Staff.tenant_id == tenant_id)
    q = q.offset(skip).limit(limit).order_by(Staff.last_name, Staff.first_name)
    result = await db.execute(q)
    return list(result.scalars().all())


@router.get("/staff/count", tags=["Staffs"])
async def count_staff(
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
) -> dict:
    result = await db.execute(
        select(func.count(Staff.id)).where(
            Staff.tenant_id == tenant_id,
            Staff.is_deleted == False,  # noqa: E712
        )
    )
    return {"total": result.scalar_one()}


@router.get("/staff-classes", response_model=List[StaffClassResponse], tags=["Staffs"])
async def list_staff_class_assignments(
    academic_session_id: uuid.UUID,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
) -> List[StaffClassResponse]:
    result = await db.execute(
        select(StaffClass)
        .options(selectinload(StaffClass.subject_))
        .where(
            StaffClass.tenant_id == tenant_id,
            StaffClass.academic_session_id == academic_session_id,
            StaffClass.is_deleted == False,  # noqa: E712
        )
        .order_by(StaffClass.created_at)
    )
    return list(result.scalars().all())


@router.post(
    "/staff-classes",
    response_model=StaffClassResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Staffs"],
)
async def create_staff_class_assignment(
    data: StaffClassCreate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
) -> StaffClassResponse:
    staff_result = await db.execute(
        select(Staff).where(
            Staff.id == data.staff_id,
            Staff.tenant_id == tenant_id,
            Staff.is_deleted == False,  # noqa: E712
            Staff.is_active == True,  # noqa: E712
        )
    )
    staff = staff_result.scalar_one_or_none()
    if not staff:
        raise HTTPException(status_code=404, detail="Active staff member not found.")
    if staff.staff_type.lower() != "teacher":
        raise HTTPException(status_code=400, detail="Only teachers can be assigned to classes.")

    class_result = await db.execute(
        select(Class).where(
            Class.id == data.class_id,
            Class.tenant_id == tenant_id,
            Class.is_deleted == False,  # noqa: E712
        )
    )
    class_ = class_result.scalar_one_or_none()
    if not class_:
        raise HTTPException(status_code=404, detail="Class not found.")
    if class_.academic_session_id != data.academic_session_id:
        raise HTTPException(
            status_code=400,
            detail="The selected class does not belong to the selected academic session.",
        )

    subject_result = await db.execute(
        select(Subject).where(
            Subject.id == data.subject_id,
            Subject.tenant_id == tenant_id,
            Subject.is_deleted == False,  # noqa: E712
            Subject.is_active == True,  # noqa: E712
        )
    )
    subject = subject_result.scalar_one_or_none()
    if not subject:
        raise HTTPException(status_code=404, detail="Active subject not found.")
    teacher_subjects = {
        specialization.strip().casefold()
        for specialization in (staff.subject_specialization or "").split(",")
        if specialization.strip()
    }
    if subject.name.strip().casefold() not in teacher_subjects:
        raise HTTPException(
            status_code=400,
            detail="The selected teacher is not specialized in this subject.",
        )

    duplicate_result = await db.execute(
        select(StaffClass).where(
            StaffClass.tenant_id == tenant_id,
            StaffClass.staff_id == data.staff_id,
            StaffClass.class_id == data.class_id,
            StaffClass.subject_id == data.subject_id,
            StaffClass.academic_session_id == data.academic_session_id,
            StaffClass.is_deleted == False,  # noqa: E712
        )
    )
    if duplicate_result.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="This teacher is already assigned to this class and subject.")

    assignment = StaffClass(tenant_id=tenant_id, **data.model_dump())
    db.add(assignment)
    try:
        await db.commit()
        result = await db.execute(
            select(StaffClass)
            .options(selectinload(StaffClass.subject_))
            .where(StaffClass.id == assignment.id, StaffClass.tenant_id == tenant_id)
        )
        return result.scalar_one()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=409,
            detail="The teacher assignment could not be saved because a related record changed.",
        )


@router.delete("/staff-classes/{assignment_id}", tags=["Staffs"])
async def delete_staff_class_assignment(
    assignment_id: uuid.UUID,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
) -> dict:
    result = await db.execute(
        select(StaffClass).where(
            StaffClass.id == assignment_id,
            StaffClass.tenant_id == tenant_id,
            StaffClass.is_deleted == False,  # noqa: E712
        )
    )
    assignment = result.scalar_one_or_none()
    if not assignment:
        raise HTTPException(status_code=404, detail="Teacher assignment not found.")

    assignment.soft_delete()
    await db.commit()
    return {"detail": "Teacher assignment removed."}


@router.get("/staff/{staff_id}", response_model=StaffResponse, tags=["Staffs"])
async def get_staff(
    staff_id: uuid.UUID,
    current_user: CurrentUser = None,
    db: AsyncSession = Depends(get_db),
) -> StaffResponse:
    result = await db.execute(select(Staff).where(Staff.id == staff_id))
    obj = result.scalars().first()
    if not obj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Staff not found.")
    return obj


@router.patch("/staff/{staff_id}", response_model=StaffResponse, tags=["Staffs"])
async def update_staff(
    staff_id: uuid.UUID,
    data: StaffUpdate,
    current_user: CurrentUser = None,
    db: AsyncSession = Depends(get_db),
) -> StaffResponse:
    result = await db.execute(select(Staff).where(Staff.id == staff_id))
    obj = result.scalars().first()
    if not obj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Staff not found.")
    payload = data.model_dump(exclude_unset=True)
    if "email" in payload and payload["email"] is not None:
        payload["email"] = str(payload["email"])
    for field, value in payload.items():
        setattr(obj, field, value)
    try:
        await db.commit()
        await db.refresh(obj)
        return obj
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Update conflict.")


@router.delete("/staff/{staff_id}", status_code=status.HTTP_200_OK, tags=["Staffs"])
async def delete_staff(
    staff_id: uuid.UUID,
    current_user: CurrentUser = None,
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Soft-delete a staff record."""
    result = await db.execute(select(Staff).where(Staff.id == staff_id))
    obj = result.scalars().first()
    if not obj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Staff not found.")
    obj.soft_delete()
    await db.commit()
    return {"detail": "Staff deleted successfully."}


# ═══════════════════════════════════════════════════════════════════
#  PARENTS
# ═══════════════════════════════════════════════════════════════════

@router.post("/parents", response_model=ParentResponse, status_code=201, tags=["Parents"])
async def create_parent(
    data: ParentCreate,
    current_user: CurrentUser,
    x_tenant_id: uuid.UUID = Header(...),
    db: AsyncSession = Depends(get_db),
):
    obj = Parent(**data.model_dump(), tenant_id=x_tenant_id)
    db.add(obj)
    await db.commit()
    await db.refresh(obj)
    return obj


@router.get("/parents", response_model=List[ParentResponse], tags=["Parents"])
async def list_parents(
    skip: int = 0, limit: int = 50,
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db),
):
    q = select(Parent).where(Parent.tenant_id == tenant_id, Parent.is_deleted == False)
    q = q.offset(skip).limit(limit).order_by(Parent.last_name, Parent.first_name)
    result = await db.execute(q)
    return list(result.scalars().all())


@router.patch("/parents/{parent_id}", response_model=ParentResponse, tags=["Parents"])
async def update_parent(
    parent_id: uuid.UUID, data: ParentUpdate,
    current_user: CurrentUser, db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Parent).where(Parent.id == parent_id))
    obj = result.scalars().first()
    if not obj: raise HTTPException(404, "Parent not found")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(obj, field, value)
    await db.commit()
    await db.refresh(obj)
    return obj


@router.post("/parents/{parent_id}/link-student", tags=["Parents"])
async def link_student_to_parent(
    parent_id: uuid.UUID,
    data: ParentStudentLink,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    link = ParentStudent(parent_id=parent_id, student_id=data.student_id, relationship=data.relationship)
    db.add(link)
    try:
        await db.commit()
        return {"detail": "Student linked successfully."}
    except IntegrityError:
        await db.rollback()
        raise HTTPException(409, "Link already exists or invalid ID.")


@router.post("/parents/{parent_id}/create-login", tags=["Parents"])
async def create_parent_login(
    parent_id: uuid.UUID,
    current_user: CurrentUser,
    x_tenant_id: uuid.UUID = Header(...),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Parent).where(Parent.id == parent_id))
    parent = result.scalars().first()
    if not parent or not parent.email:
        raise HTTPException(400, "Parent not found or missing email.")
    
    user_result = await db.execute(select(User).where(User.email == parent.email))
    if user_result.scalars().first():
        raise HTTPException(409, "A login account already exists for this email.")
    
    temp_pwd = _generate_secure_password()
    user = User(
        email=parent.email, hashed_password=get_password_hash(temp_pwd),
        first_name=parent.first_name, last_name=parent.last_name,
        is_active=True, is_verified=True, force_password_change=True,
    )
    db.add(user)
    await db.flush()
    
    db.add(TenantUser(user_id=user.id, tenant_id=x_tenant_id, role='parent', is_active=True))
    parent.user_id = user.id
    await db.commit()
    
    return {"detail": "Login created", "email": parent.email, "temp_password": temp_pwd}


# ═══════════════════════════════════════════════════════════════════
#  PASSWORD RESETS
# ═══════════════════════════════════════════════════════════════════

async def _reset_user_password(user_id: uuid.UUID, db: AsyncSession) -> str:
    """Helper to generate a new temp password and reset a user's password."""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=404, detail="User account not found.")
    
    temp_password = _generate_secure_password()
    user.hashed_password = get_password_hash(temp_password)
    user.force_password_change = True
    await db.commit()
    return temp_password

@router.post("/students/{student_id}/reset-password", tags=["Students", "Auth"])
async def reset_student_password(
    student_id: uuid.UUID,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Student).where(Student.id == student_id))
    student = result.scalars().first()
    if not student or not student.user_id:
        raise HTTPException(status_code=404, detail="Student login not found.")
    
    temp_password = await _reset_user_password(student.user_id, db)
    return {"detail": "Password reset", "email": student.email, "temp_password": temp_password}

@router.post("/staff/{staff_id}/reset-password", tags=["Staffs", "Auth"])
async def reset_staff_password(
    staff_id: uuid.UUID,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Staff).where(Staff.id == staff_id))
    staff = result.scalars().first()
    if not staff or not staff.user_id:
        raise HTTPException(status_code=404, detail="Staff login not found.")
    
    temp_password = await _reset_user_password(staff.user_id, db)
    return {"detail": "Password reset", "email": staff.email, "temp_password": temp_password}

@router.post("/parents/{parent_id}/reset-password", tags=["Parents", "Auth"])
async def reset_parent_password(
    parent_id: uuid.UUID,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Parent).where(Parent.id == parent_id))
    parent = result.scalars().first()
    if not parent or not parent.user_id:
        raise HTTPException(status_code=404, detail="Parent login not found.")
    
    temp_password = await _reset_user_password(parent.user_id, db)
    return {"detail": "Password reset", "email": parent.email, "temp_password": temp_password}


@router.get("/parents/my-children", response_model=List[StudentResponse], tags=["Parents"])
async def get_my_children(
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    # Find the Parent record for the current user
    parent_result = await db.execute(select(Parent).where(Parent.user_id == current_user.id))
    parent = parent_result.scalars().first()
    if not parent:
        raise HTTPException(404, "Parent profile not found.")
    
    # Get all linked students
    links = await db.execute(select(ParentStudent).where(ParentStudent.parent_id == parent.id))
    student_ids = [link.student_id for link in links.scalars().all()]
    if not student_ids:
        return []
    
    students_res = await db.execute(select(Student).where(Student.id.in_(student_ids)))
    return list(students_res.scalars().all())

@router.post("/promotions", tags=["Students"])
async def bulk_promote_students(
    payload: PromotionBulkCreate,
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db),
):
    # Fetch all students in the source class/session
    result = await db.execute(
        select(StudentEnrollment)
        .where(
            StudentEnrollment.tenant_id == tenant_id,
            StudentEnrollment.class_id == payload.source_class_id,
            StudentEnrollment.academic_session_id == payload.source_session_id,
            StudentEnrollment.is_active == True
        )
    )
    current_enrollments = {e.student_id: e for e in result.scalars().all()}
    
    for action in payload.promotions:
        if action.student_id not in current_enrollments:
            continue
            
        student_id = action.student_id
        if action.status in ["promoted", "repeated"]:
            target_class_id = action.target_class_id if action.target_class_id else payload.source_class_id
            # Create new enrollment
            new_enrollment = StudentEnrollment(
                tenant_id=tenant_id,
                student_id=student_id,
                class_id=target_class_id,
                academic_session_id=payload.target_session_id,
                roll_number=None  # Can be generated later or entered manually
            )
            db.add(new_enrollment)
            # Mark old enrollment as inactive
            old_enrollment = current_enrollments[student_id]
            old_enrollment.is_active = False
            
        elif action.status == "graduated":
            # Update student record to inactive / alumni
            stu_result = await db.execute(select(Student).where(Student.id == student_id))
            student = stu_result.scalars().first()
            if student:
                student.is_active = False
                
            old_enrollment = current_enrollments[student_id]
            old_enrollment.is_active = False

    await db.commit()
    return {"message": "Promotions processed successfully"}
