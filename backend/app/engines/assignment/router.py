from fastapi import APIRouter, Depends, HTTPException, Query, File, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from typing import List
import uuid

from app.core.database import get_db
from app.engines.auth.deps import CurrentUser, CurrentTenantId
from app.engines.assignment.schemas import (
    AssignmentCreate, AssignmentResponse, SubmissionCreate, 
    SubmissionGrade, SubmissionResponse
)
from app.engines.assignment.service import AssignmentService
from app.engines.file_media.storage import get_storage_provider
from app.engines.assignment.models import AssignmentAttachment, SubmissionAttachment

router = APIRouter()

@router.post("", response_model=AssignmentResponse)
async def create_assignment(
    data: AssignmentCreate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db)
):
    return await AssignmentService.create_assignment(db, tenant_id, data)

@router.get("", response_model=List[AssignmentResponse])
async def list_assignments(
    class_id: uuid.UUID = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db)
):
    return await AssignmentService.list_assignments(db, tenant_id, class_id, skip, limit)

@router.get("/{assignment_id}", response_model=AssignmentResponse)
async def get_assignment(
    assignment_id: uuid.UUID,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db)
):
    return await AssignmentService.get_assignment(db, tenant_id, assignment_id)

@router.post("/{assignment_id}/submit", response_model=SubmissionResponse)
async def submit_assignment(
    assignment_id: uuid.UUID,
    data: SubmissionCreate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db)
):
    from app.engines.organization.models import Student
    result = await db.execute(select(Student).where(Student.user_id == current_user.id))
    student = result.scalars().first()
    if not student:
        result = await db.execute(select(Student).where(Student.tenant_id == tenant_id))
        student = result.scalars().first()
        if not student:
            raise HTTPException(status_code=400, detail="No student profile found")

    return await AssignmentService.submit_assignment(db, tenant_id, assignment_id, student.id, data)

@router.post("/submissions/{submission_id}/grade", response_model=SubmissionResponse)
async def grade_submission(
    submission_id: uuid.UUID,
    data: SubmissionGrade,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db)
):
    return await AssignmentService.grade_submission(db, tenant_id, submission_id, data)

@router.get("/{assignment_id}/submissions", response_model=List[SubmissionResponse])
async def list_submissions(
    assignment_id: uuid.UUID,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db)
):
    return await AssignmentService.list_submissions(db, tenant_id, assignment_id)

@router.post("/{assignment_id}/attachments", tags=["Assignments"])
async def upload_assignment_files(
    assignment_id: uuid.UUID,
    files: List[UploadFile] = File(...),
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Upload up to 5 files for an assignment. Returns list of file URLs."""
    if len(files) > 5:
        raise HTTPException(status_code=400, detail="Maximum 5 files allowed per assignment.")
    
    storage = get_storage_provider()
    uploaded = []
    directory = f"assignments/{assignment_id}"
    
    for file in files:
        # 10MB limit
        content = await file.read()
        if len(content) > 10 * 1024 * 1024:
            raise HTTPException(status_code=400, detail=f"File {file.filename} exceeds 10MB limit.")
        await file.seek(0)
        
        url = await storage.upload(file, directory)
        attachment = AssignmentAttachment(
            assignment_id=assignment_id,
            file_url=url,
            file_name=file.filename or "file",
            file_size=len(content),
            file_type=file.content_type or "application/octet-stream",
        )
        db.add(attachment)
        uploaded.append({"url": url, "name": file.filename, "type": file.content_type})
    
    await db.commit()
    return {"uploaded": uploaded, "count": len(uploaded)}


@router.post("/{assignment_id}/submit-with-files", tags=["Assignments"])
async def submit_assignment_with_files(
    assignment_id: uuid.UUID,
    files: List[UploadFile] = File(default=[]),
    content_text: str = "",
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Submit an assignment with optional file attachments."""
    from app.engines.organization.models import Student
    
    result = await db.execute(select(Student).where(Student.user_id == current_user.id))
    student = result.scalars().first()
    if not student:
        raise HTTPException(status_code=400, detail="No student profile found for this user.")
    
    submission_data = SubmissionCreate(content_text=content_text, content_url=None)
    submission = await AssignmentService.submit_assignment(db, tenant_id, assignment_id, student.id, submission_data)
    
    if files:
        if len(files) > 5:
            raise HTTPException(status_code=400, detail="Maximum 5 files per submission.")
        storage = get_storage_provider()
        directory = f"submissions/{submission.id}"
        for file in files:
            content = await file.read()
            if len(content) > 10 * 1024 * 1024:
                raise HTTPException(status_code=400, detail=f"{file.filename} exceeds 10MB.")
            await file.seek(0)
            url = await storage.upload(file, directory)
            att = SubmissionAttachment(
                submission_id=submission.id,
                file_url=url,
                file_name=file.filename or "file",
                file_size=len(content),
                file_type=file.content_type or "application/octet-stream",
            )
            db.add(att)
        await db.commit()
    
    return {"submission_id": str(submission.id), "status": "submitted"}
