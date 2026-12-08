from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
import uuid
from datetime import datetime, timezone
from fastapi import HTTPException

from app.engines.assignment.models import Assignment, AssignmentSubmission
from app.engines.assignment.schemas import (
    AssignmentCreate, AssignmentUpdate, SubmissionCreate, SubmissionGrade
)

class AssignmentService:
    @staticmethod
    async def create_assignment(db: AsyncSession, tenant_id: uuid.UUID, data: AssignmentCreate) -> Assignment:
        assignment = Assignment(
            tenant_id=tenant_id,
            class_id=data.class_id,
            staff_id=data.staff_id,
            title=data.title,
            description=data.description,
            due_date=data.due_date,
            max_score=data.max_score,
        )
        db.add(assignment)
        await db.commit()
        await db.refresh(assignment)
        return assignment

    @staticmethod
    async def list_assignments(db: AsyncSession, tenant_id: uuid.UUID, class_id: uuid.UUID = None, skip: int = 0, limit: int = 20):
        query = select(Assignment).where(Assignment.tenant_id == tenant_id)
        if class_id:
            query = query.where(Assignment.class_id == class_id)
        query = query.order_by(Assignment.due_date.desc()).offset(skip).limit(limit)
        result = await db.execute(query)
        return list(result.scalars().all())

    @staticmethod
    async def get_assignment(db: AsyncSession, tenant_id: uuid.UUID, assignment_id: uuid.UUID) -> Assignment:
        result = await db.execute(
            select(Assignment).where(
                Assignment.tenant_id == tenant_id,
                Assignment.id == assignment_id
            )
        )
        assignment = result.scalars().first()
        if not assignment:
            raise HTTPException(status_code=404, detail="Assignment not found")
        return assignment

    @staticmethod
    async def submit_assignment(
        db: AsyncSession, tenant_id: uuid.UUID, assignment_id: uuid.UUID, student_id: uuid.UUID, data: SubmissionCreate
    ) -> AssignmentSubmission:
        assignment = await AssignmentService.get_assignment(db, tenant_id, assignment_id)
        
        # Check if already submitted
        result = await db.execute(
            select(AssignmentSubmission).where(
                AssignmentSubmission.assignment_id == assignment_id,
                AssignmentSubmission.student_id == student_id
            )
        )
        submission = result.scalars().first()

        now = datetime.now(timezone.utc)
        # Offset-naive and offset-aware datetime comparison fix: assignment.due_date could be naive if DB didn't preserve tz
        # but DateTime(timezone=True) is used in models, so it should be aware.
        is_late = now > assignment.due_date

        if submission:
            submission.content_text = data.content_text
            submission.content_url = data.content_url
            submission.submitted_at = now
            submission.is_late = is_late
        else:
            submission = AssignmentSubmission(
                tenant_id=tenant_id,
                assignment_id=assignment_id,
                student_id=student_id,
                content_text=data.content_text,
                content_url=data.content_url,
                submitted_at=now,
                is_late=is_late
            )
            db.add(submission)
            
        await db.commit()
        await db.refresh(submission)
        return submission

    @staticmethod
    async def grade_submission(
        db: AsyncSession, tenant_id: uuid.UUID, submission_id: uuid.UUID, data: SubmissionGrade
    ) -> AssignmentSubmission:
        result = await db.execute(
            select(AssignmentSubmission).where(
                AssignmentSubmission.tenant_id == tenant_id,
                AssignmentSubmission.id == submission_id
            )
        )
        submission = result.scalars().first()
        if not submission:
            raise HTTPException(status_code=404, detail="Submission not found")

        submission.score = data.score
        submission.feedback = data.feedback
        submission.graded_at = datetime.now(timezone.utc)
        
        await db.commit()
        await db.refresh(submission)
        return submission

    @staticmethod
    async def list_submissions(db: AsyncSession, tenant_id: uuid.UUID, assignment_id: uuid.UUID):
        result = await db.execute(
            select(AssignmentSubmission).where(
                AssignmentSubmission.tenant_id == tenant_id,
                AssignmentSubmission.assignment_id == assignment_id
            )
        )
        return list(result.scalars().all())
