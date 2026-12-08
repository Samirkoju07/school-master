from fastapi import APIRouter, Depends, HTTPException, Query
import uuid
from typing import List, Optional
from sqlalchemy.future import select
from sqlalchemy.orm import joinedload
from sqlalchemy.ext.asyncio import AsyncSession
import sqlalchemy as sa

from app.core.database import get_db
from app.engines.auth.deps import CurrentUser, CurrentTenantId
from app.models.base import PublicBaseModel
from app.engines.user.models import User
from app.engines.tenant.models import Tenant
from app.engines.organization.models import Student, Class
from app.engines.exam.models import (
    Exam, ExamSubject, ExamResult, compute_grade,
    QuestionPaper, QuestionSection, Question, StudentExamMetadata
)
from app.engines.exam.schemas import (
    ExamCreate, ExamUpdate, ExamResponse,
    ExamSubjectCreate, ExamSubjectResponse,
    StudentExamMetadataCreate, StudentExamMetadataResponse,
    ResultEntry, BulkResultSubmit, ExamResultResponse,
    SubjectResultDetail, StudentReportCard,
    QuestionPaperBase, QuestionPaperCreate, QuestionPaperUpdate, QuestionPaperResponse,
    QuestionPaperFullResponse, QuestionPaperFullCreate,
    QuestionSectionFullResponse, QuestionSectionFullCreate,
    QuestionResponse, QuestionFullCreate
)

router = APIRouter()



# ── EXAMS ─────────────────────────────────────────────────────────────

@router.get("", response_model=List[ExamResponse], tags=["Exams"])
async def list_exams(
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
    skip: int = 0,
    limit: int = 50,
):
    res = await db.execute(
        select(Exam)
        .where(Exam.tenant_id == tenant_id)
        .order_by(Exam.created_at.desc())
        .offset(skip)
        .limit(limit)
    )
    return res.scalars().all()

@router.post("", response_model=ExamResponse, tags=["Exams"])
async def create_exam(
    data: ExamCreate,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    exam = Exam(
        tenant_id=tenant_id,
        class_id=data.class_id,
        title=data.title,
        exam_type=data.exam_type,
        academic_session_id=data.academic_session_id,
        start_date=data.start_date,
        end_date=data.end_date
    )
    db.add(exam)
    await db.commit()
    await db.refresh(exam)
    return exam

@router.get("/{exam_id}", response_model=ExamResponse, tags=["Exams"])
async def get_exam(
    exam_id: uuid.UUID,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(Exam).where(Exam.id == exam_id, Exam.tenant_id == tenant_id))
    exam = res.scalars().first()
    if not exam:
        raise HTTPException(404, "Exam not found.")
    return exam

@router.patch("/{exam_id}", response_model=ExamResponse, tags=["Exams"])
async def update_exam(
    exam_id: uuid.UUID,
    data: ExamUpdate,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(Exam).where(Exam.id == exam_id, Exam.tenant_id == tenant_id))
    exam = res.scalars().first()
    if not exam:
        raise HTTPException(404, "Exam not found.")
    
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(exam, k, v)
    
    await db.commit()
    await db.refresh(exam)
    return exam

# ── EXAM SUBJECTS ───────────────────────────────────────────────────────

@router.get("/{exam_id}/subjects", response_model=List[ExamSubjectResponse], tags=["Exam Subjects"])
async def get_exam_subjects(
    exam_id: uuid.UUID,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(ExamSubject)
        .options(joinedload(ExamSubject.subject_))
        .where(ExamSubject.exam_id == exam_id)
    )
    subjects = res.scalars().all()
    for s in subjects:
        if s.subject_:
            s.subject_name = s.subject_.name
    return subjects

@router.post("/{exam_id}/subjects", response_model=ExamSubjectResponse, tags=["Exam Subjects"])
async def create_exam_subject(
    exam_id: uuid.UUID,
    data: ExamSubjectCreate,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    subj = ExamSubject(
        exam_id=exam_id,
        subject_id=data.subject_id,
        max_marks=data.max_marks,
        pass_marks=data.pass_marks,
        exam_date=data.exam_date,
        weightage=data.weightage,
        credit_hours=data.credit_hours
    )
    db.add(subj)
    await db.commit()
    await db.refresh(subj)
    return subj

@router.delete("/{exam_id}/subjects/{subject_id}", tags=["Exam Subjects"])
async def delete_exam_subject(
    exam_id: uuid.UUID,
    subject_id: uuid.UUID,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(ExamSubject).where(
            ExamSubject.exam_id == exam_id,
            ExamSubject.id == subject_id
        )
    )
    subj = res.scalars().first()
    if not subj:
        raise HTTPException(404, "Exam Subject not found.")
    await db.delete(subj)
    await db.commit()
    return {"ok": True}


# ── RESULTS ─────────────────────────────────────────────────────────────

@router.post("/results/bulk", tags=["Results"])
async def submit_bulk_results(
    data: BulkResultSubmit,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    # Fetch ExamSubject for max marks
    res = await db.execute(select(ExamSubject).where(ExamSubject.id == data.exam_subject_id))
    exam_subject = res.scalars().first()
    if not exam_subject:
        raise HTTPException(404, "Exam Subject not found.")
    
    for r in data.results:
        pct = None
        grd = None
        if not r.is_absent and r.marks_obtained is not None:
            pct = (r.marks_obtained / exam_subject.max_marks) * 100
            grd = compute_grade(pct)

        # Check existing
        ex_res = await db.execute(
            select(ExamResult).where(
                ExamResult.exam_subject_id == data.exam_subject_id,
                ExamResult.student_id == r.student_id
            )
        )
        existing = ex_res.scalars().first()
        if existing:
            existing.marks_obtained = r.marks_obtained
            existing.is_absent = r.is_absent
            existing.remarks = r.remarks
            existing.percentage = pct
            existing.grade = grd
        else:
            new_res = ExamResult(
                exam_id=exam_subject.exam_id,
                exam_subject_id=data.exam_subject_id,
                student_id=r.student_id,
                marks_obtained=r.marks_obtained,
                is_absent=r.is_absent,
                remarks=r.remarks,
                percentage=pct,
                grade=grd
            )
            db.add(new_res)
    await db.commit()
    return {"ok": True}

@router.get("/{exam_id}/results", response_model=List[ExamResultResponse], tags=["Results"])
async def get_exam_results(
    exam_id: uuid.UUID,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(ExamResult).where(ExamResult.exam_id == exam_id)
    )
    return res.scalars().all()


@router.get("/report-card/{student_id}", response_model=StudentReportCard, tags=["Results"])
async def get_report_card(
    student_id: uuid.UUID,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
    exam_id: uuid.UUID = Query(...),
):
    # Fetch Tenant
    t_res = await db.execute(select(Tenant).where(Tenant.id == tenant_id))
    tenant = t_res.scalars().first()
    grading_system = getattr(tenant, 'grading_system', 'both') if tenant else 'both'
    
    # Get metadata
    m_res = await db.execute(
        select(StudentExamMetadata).where(
            StudentExamMetadata.exam_id == exam_id,
            StudentExamMetadata.student_id == student_id
        )
    )
    metadata = m_res.scalars().first()

    # Get student
    s_res = await db.execute(select(Student).where(Student.id == student_id))
    student = s_res.scalars().first()
    if not student:
        raise HTTPException(404, "Student not found.")

    # Get class
    c_res = await db.execute(select(Class).where(Class.id == student.class_id))
    cls = c_res.scalars().first()

    # Get exam
    e_res = await db.execute(select(Exam).where(Exam.id == exam_id))
    exam = e_res.scalars().first()
    if not exam:
        raise HTTPException(404, "Exam not found.")

    # Get subjects and results
    subj_res = await db.execute(
        select(ExamSubject)
        .options(joinedload(ExamSubject.subject_))
        .where(ExamSubject.exam_id == exam_id)
    )
    exam_subjects = subj_res.scalars().all()

    res_q = await db.execute(
        select(ExamResult).where(
            ExamResult.exam_id == exam_id,
            ExamResult.student_id == student_id
        )
    )
    results = res_q.scalars().all()
    results_map = {r.exam_subject_id: r for r in results}

    subject_details = []
    total_max = 0.0
    total_obtained = 0.0
    all_passed = True

    for subj in exam_subjects:
        res_obj = results_map.get(subj.id)
        marks = res_obj.marks_obtained if res_obj else 0.0
        is_absent = res_obj.is_absent if res_obj else True
        pct = res_obj.percentage if res_obj else 0.0
        grade = res_obj.grade if res_obj else 'NG'

        is_passed = False
        if not is_absent and marks is not None and marks >= subj.pass_marks:
            is_passed = True
        
        if not is_passed:
            all_passed = False
            
        total_max += subj.max_marks
        if not is_absent and marks:
            total_obtained += marks
            
        subject_details.append(SubjectResultDetail(
            subject_name=subj.subject_.name if subj.subject_ else "Unknown Subject",
            max_marks=subj.max_marks,
            pass_marks=subj.pass_marks,
            marks_obtained=marks,
            percentage=pct,
            grade=grade,
            is_absent=is_absent,
            is_passed=is_passed,
            credit_hours=getattr(subj, 'credit_hours', 1.0)
        ))

    overall_pct = (total_obtained / total_max * 100) if total_max > 0 else 0
    overall_grade = compute_grade(overall_pct)

    return StudentReportCard(
        student_id=student_id,
        student_name=f"{student.first_name} {student.last_name}",
        admission_number=student.admission_number,
        class_name=cls.name if cls else "Unknown",
        exam_title=exam.title,
        exam_type=exam.exam_type,
        academic_year=exam.academic_year,
        subjects=subject_details,
        total_marks=total_max,
        obtained_marks=total_obtained,
        overall_percentage=overall_pct,
        overall_grade=overall_grade,
        is_passed=all_passed,
        grading_system=grading_system,
        overall_remarks=metadata.overall_remarks if metadata else None,
        behavior_conduct=metadata.behavior_conduct if metadata else None,
        work_habits=metadata.work_habits if metadata else None,
        extra_curriculars=metadata.extra_curriculars if metadata else None,
    )


# ── METADATA ─────────────────────────────────────────────────────────────

@router.post("/{exam_id}/metadata", response_model=StudentExamMetadataResponse, tags=["Results"])
async def create_or_update_metadata(
    exam_id: uuid.UUID,
    data: StudentExamMetadataCreate,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db)
):
    m_res = await db.execute(
        select(StudentExamMetadata).where(
            StudentExamMetadata.exam_id == exam_id,
            StudentExamMetadata.student_id == data.student_id
        )
    )
    existing = m_res.scalars().first()
    if existing:
        existing.overall_remarks = data.overall_remarks
        existing.behavior_conduct = data.behavior_conduct
        existing.work_habits = data.work_habits
        existing.extra_curriculars = data.extra_curriculars
        await db.commit()
        await db.refresh(existing)
        return existing
    else:
        new_md = StudentExamMetadata(
            exam_id=exam_id,
            student_id=data.student_id,
            overall_remarks=data.overall_remarks,
            behavior_conduct=data.behavior_conduct,
            work_habits=data.work_habits,
            extra_curriculars=data.extra_curriculars,
        )
        db.add(new_md)
        await db.commit()
        await db.refresh(new_md)
        return new_md

@router.get("/{exam_id}/metadata/{student_id}", response_model=StudentExamMetadataResponse, tags=["Results"])
async def get_metadata(
    exam_id: uuid.UUID,
    student_id: uuid.UUID,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db)
):
    m_res = await db.execute(
        select(StudentExamMetadata).where(
            StudentExamMetadata.exam_id == exam_id,
            StudentExamMetadata.student_id == student_id
        )
    )
    metadata = m_res.scalars().first()
    if not metadata:
        raise HTTPException(404, "Metadata not found.")
    return metadata


# ── QUESTION PAPERS ──────────────────────────────────────────────────────

@router.get("/{exam_id}/subjects/{exam_subject_id}/paper", response_model=QuestionPaperFullResponse, tags=["Papers"])
async def get_exam_paper(
    exam_id: uuid.UUID,
    exam_subject_id: uuid.UUID,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(QuestionPaper)
        .options(joinedload(QuestionPaper.sections).joinedload(QuestionSection.questions))
        .where(QuestionPaper.exam_subject_id == exam_subject_id, QuestionPaper.tenant_id == tenant_id)
    )
    obj = result.scalars().first()
    if not obj:
        raise HTTPException(404, "Paper not found.")
    
    obj.sections.sort(key=lambda s: s.display_order)
    for section in obj.sections:
        section.questions.sort(key=lambda q: q.display_order)
    return obj

@router.put("/{exam_id}/subjects/{exam_subject_id}/paper", response_model=QuestionPaperFullResponse, tags=["Papers"])
async def upsert_exam_paper(
    exam_id: uuid.UUID,
    exam_subject_id: uuid.UUID,
    data: QuestionPaperFullCreate,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    # Check if paper exists
    result = await db.execute(
        select(QuestionPaper)
        .options(joinedload(QuestionPaper.sections).joinedload(QuestionSection.questions))
        .where(QuestionPaper.exam_subject_id == exam_subject_id, QuestionPaper.tenant_id == tenant_id)
    )
    paper = result.scalars().first()
    
    time_allowed = data.duration_minutes if hasattr(data, 'duration_minutes') and data.duration_minutes else data.time_allowed_minutes

    if not paper:
        paper = QuestionPaper(
            tenant_id=tenant_id,
            exam_subject_id=exam_subject_id,
            instructions=data.instructions,
            time_allowed_minutes=time_allowed,
            total_marks=data.total_marks,
            design_settings=data.design_settings.model_dump() if data.design_settings else None
        )
        db.add(paper)
        await db.flush()
    else:
        paper.instructions = data.instructions
        paper.time_allowed_minutes = time_allowed
        paper.total_marks = data.total_marks
        paper.design_settings = data.design_settings.model_dump() if data.design_settings else None
    
    # Delete existing sections
    await db.execute(
        sa.delete(QuestionSection).where(QuestionSection.paper_id == paper.id)
    )
    await db.flush()
    
    # Re-insert sections and questions
    for s_idx, sec_data in enumerate(data.sections):
        section = QuestionSection(
            tenant_id=tenant_id,
            paper_id=paper.id,
            title=sec_data.title,
            instructions=sec_data.instructions,
            display_order=s_idx
        )
        db.add(section)
        await db.flush()
        
        for q_idx, q_data in enumerate(sec_data.questions):
            question = Question(
                tenant_id=tenant_id,
                section_id=section.id,
                content=q_data.content,
                marks=q_data.marks,
                display_order=q_idx,
                question_type=q_data.question_type,
                options=q_data.options
            )
            db.add(question)
            
    await db.commit()
    await db.refresh(paper)
    
    paper.sections.sort(key=lambda s: s.display_order)
    for section in paper.sections:
        section.questions.sort(key=lambda q: q.display_order)
    return paper
