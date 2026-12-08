"""
Fees Service — Business logic for student billing, concessions, bulk invoice generation,
receipt issuing, credit wallet management, and automated general ledger posting.
"""
from __future__ import annotations

import secrets
import uuid
import calendar
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from typing import List, Optional

from fastapi import HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.engines.fees.models import (
    ExamSchedule, ExamScheduleGrade, FeeInstallmentPeriod, FeeInstallmentPlan,
    FeeInvoice, FeeInvoiceLine, FeePayment, FeeStructure, FeeType,
    StudentCreditTransaction, StudentCreditWallet, StudentFeeAssignment,
    StudentFeeConcession
)
from app.engines.fees.schemas import (
    BulkGenerateInvoicesRequest, ExamScheduleCreate, FeeConcessionCreate,
    FeeConcessionUpdate, FeeInstallmentPlanCreate, FeePaymentCreate,
    FeeStructureCreate, FeeStructureUpdate, FeeTypeCreate, FeeTypeUpdate,
    InvoiceCreate, ReceivablesAgingItem, ReceivablesAgingReport,
    StudentFeeAssignmentCreate, StudentFeeAssignmentUpdate,
    WalletTransactionCreate
)
from app.engines.finance.models import Account, FiscalPeriod
from app.engines.finance.schemas import JournalEntryCreate, JournalLineInput
from app.engines.finance.service import FinanceService
from app.engines.organization.models import AcademicSession, Class, Student, StudentEnrollment


def _add_months(anchor: date, months: int) -> date:
    month_index = anchor.month - 1 + months
    year = anchor.year + month_index // 12
    month = month_index % 12 + 1
    day = min(anchor.day, calendar.monthrange(year, month)[1])
    return date(year, month, day)


def calculate_billing_period(
    session_start: date,
    session_end: date,
    billing_frequency: str,
    period_number: int,
) -> tuple[date, date]:
    if period_number < 1:
        raise HTTPException(status_code=400, detail="period_number must be at least one.")
    if session_end < session_start:
        raise HTTPException(status_code=400, detail="Academic session dates are invalid.")
    if billing_frequency == "once":
        if period_number != 1:
            raise HTTPException(status_code=400, detail="A one-time fee has only one billing period.")
        return session_start, session_end

    months_per_period = {
        "monthly": 1,
        "quarterly": 3,
        "half_yearly": 6,
        "yearly": 12,
    }.get(billing_frequency)
    if months_per_period is None:
        raise HTTPException(status_code=400, detail="Unsupported billing frequency.")

    period_start = _add_months(session_start, (period_number - 1) * months_per_period)
    if period_start > session_end:
        raise HTTPException(
            status_code=400,
            detail="Billing period number falls outside the academic session.",
        )
    next_period_start = _add_months(session_start, period_number * months_per_period)
    period_end = min(next_period_start - timedelta(days=1), session_end)
    return period_start, period_end


class FeesService:

    # ── Fee Types ─────────────────────────────────────────────────────────────

    @staticmethod
    async def _validate_income_account(
        db: AsyncSession, tenant_id: uuid.UUID, account_id: uuid.UUID
    ) -> None:
        account = await db.scalar(
            select(Account).where(
                Account.id == account_id,
                Account.tenant_id == tenant_id,
                Account.account_type == "income",
                Account.is_active.is_(True),
                Account.is_postable.is_(True),
            )
        )
        if not account:
            raise HTTPException(
                status_code=400,
                detail="Select an active, postable income account belonging to this school.",
            )

    @staticmethod
    async def _validate_receivable_account(
        db: AsyncSession, tenant_id: uuid.UUID, account_id: uuid.UUID
    ) -> None:
        account = await db.scalar(
            select(Account).where(
                Account.id == account_id,
                Account.tenant_id == tenant_id,
                Account.account_type == "asset",
                Account.is_active.is_(True),
                Account.is_postable.is_(True),
            )
        )
        if not account:
            raise HTTPException(
                status_code=400,
                detail="Select an active, postable receivable account belonging to this school.",
            )

    @staticmethod
    async def _validate_deposit_account(
        db: AsyncSession, tenant_id: uuid.UUID, account_id: uuid.UUID
    ) -> None:
        account = await db.scalar(
            select(Account).where(
                Account.id == account_id,
                Account.tenant_id == tenant_id,
                Account.account_type == "asset",
                Account.is_active.is_(True),
                Account.is_postable.is_(True),
            )
        )
        if not account:
            raise HTTPException(
                status_code=400,
                detail="Select an active, postable deposit account belonging to this school.",
            )

    @staticmethod
    def _calculate_concession_discount(
        base_amount: Decimal, concessions: List[StudentFeeConcession]
    ) -> Decimal:
        percentage = sum(
            (
                concession.amount
                for concession in concessions
                if concession.calculation_method == "percentage"
            ),
            Decimal("0"),
        )
        fixed = sum(
            (
                concession.amount
                for concession in concessions
                if concession.calculation_method == "fixed"
            ),
            Decimal("0"),
        )
        percentage = min(percentage, Decimal("100"))
        percentage_discount = (base_amount * percentage / Decimal("100")).quantize(
            Decimal("0.0001")
        )
        return min(base_amount, percentage_discount + fixed)

    @staticmethod
    async def _validate_fee_structure_scope(
        db: AsyncSession,
        tenant_id: uuid.UUID,
        academic_session_id: uuid.UUID,
        class_id: uuid.UUID,
        fee_type_id: uuid.UUID,
        require_active_fee_type: bool = True,
    ) -> None:
        session = await db.scalar(
            select(AcademicSession).where(
                AcademicSession.id == academic_session_id,
                AcademicSession.tenant_id == tenant_id,
            )
        )
        if not session:
            raise HTTPException(status_code=400, detail="Academic session not found for this school.")

        school_class = await db.scalar(
            select(Class).where(
                Class.id == class_id,
                Class.tenant_id == tenant_id,
                Class.academic_session_id == academic_session_id,
            )
        )
        if not school_class:
            raise HTTPException(
                status_code=400,
                detail="Class must belong to this school and academic session.",
            )
        await FeesService._validate_fee_type(
            db, tenant_id, fee_type_id, require_active_fee_type
        )

    @staticmethod
    async def _validate_student_fee_scope(
        db: AsyncSession,
        tenant_id: uuid.UUID,
        student_id: uuid.UUID,
        academic_session_id: uuid.UUID,
        fee_type_id: uuid.UUID,
        require_active_fee_type: bool = True,
    ) -> None:
        student = await db.scalar(
            select(Student).where(
                Student.id == student_id,
                Student.tenant_id == tenant_id,
                Student.is_active.is_(True),
                Student.is_deleted.is_(False),
            )
        )
        if not student:
            raise HTTPException(status_code=400, detail="Active student not found for this school.")

        enrollment = await db.scalar(
            select(StudentEnrollment).where(
                StudentEnrollment.tenant_id == tenant_id,
                StudentEnrollment.student_id == student_id,
                StudentEnrollment.academic_session_id == academic_session_id,
                StudentEnrollment.is_deleted.is_(False),
            )
        )
        if not enrollment:
            raise HTTPException(
                status_code=400,
                detail="Student must be enrolled in this academic session.",
            )

        await FeesService._validate_fee_type(
            db, tenant_id, fee_type_id, require_active_fee_type
        )

    @staticmethod
    async def _validate_fee_type(
        db: AsyncSession,
        tenant_id: uuid.UUID,
        fee_type_id: uuid.UUID,
        require_active: bool = True,
    ) -> None:
        fee_type_query = select(FeeType).where(
            FeeType.id == fee_type_id,
            FeeType.tenant_id == tenant_id,
            FeeType.is_deleted.is_(False),
        )
        fee_type = await db.scalar(fee_type_query)
        if not fee_type or (require_active and not fee_type.is_active):
            raise HTTPException(
                status_code=400,
                detail="Select an active fee category belonging to this school.",
            )

    @staticmethod
    async def _validate_concession_scope(
        db: AsyncSession,
        tenant_id: uuid.UUID,
        student_id: uuid.UUID,
        fee_type_id: Optional[uuid.UUID],
        require_active_fee_type: bool = True,
    ) -> None:
        student = await db.scalar(
            select(Student).where(
                Student.id == student_id,
                Student.tenant_id == tenant_id,
                Student.is_active.is_(True),
                Student.is_deleted.is_(False),
            )
        )
        if not student:
            raise HTTPException(status_code=400, detail="Active student not found for this school.")
        if fee_type_id is None:
            return
        await FeesService._validate_fee_type(
            db, tenant_id, fee_type_id, require_active_fee_type
        )

    @staticmethod
    async def _ensure_no_overlapping_student_assignment(
        db: AsyncSession,
        tenant_id: uuid.UUID,
        student_id: uuid.UUID,
        academic_session_id: uuid.UUID,
        fee_type_id: uuid.UUID,
        effective_from: date,
        effective_until: Optional[date],
        exclude_id: Optional[uuid.UUID] = None,
    ) -> None:
        query = select(StudentFeeAssignment.id).where(
            StudentFeeAssignment.tenant_id == tenant_id,
            StudentFeeAssignment.student_id == student_id,
            StudentFeeAssignment.academic_session_id == academic_session_id,
            StudentFeeAssignment.fee_type_id == fee_type_id,
            StudentFeeAssignment.is_active.is_(True),
            StudentFeeAssignment.is_deleted.is_(False),
            StudentFeeAssignment.effective_from <= (effective_until or date.max),
            or_(
                StudentFeeAssignment.effective_until.is_(None),
                StudentFeeAssignment.effective_until >= effective_from,
            ),
        )
        if exclude_id:
            query = query.where(StudentFeeAssignment.id != exclude_id)
        if await db.scalar(query):
            raise HTTPException(
                status_code=409,
                detail="An active student fee assignment already overlaps this effective period.",
            )

    @staticmethod
    async def _ensure_no_duplicate_period_invoices(
        db: AsyncSession,
        tenant_id: uuid.UUID,
        student_ids: List[uuid.UUID],
        academic_session_id: uuid.UUID,
        billing_frequency: str,
        period_start: date,
        period_end: date,
    ) -> None:
        existing_invoice_id = await db.scalar(
            select(FeeInvoice.id)
            .where(
                FeeInvoice.tenant_id == tenant_id,
                FeeInvoice.student_id.in_(student_ids),
                FeeInvoice.academic_session_id == academic_session_id,
                FeeInvoice.billing_frequency == billing_frequency,
                FeeInvoice.billing_period_start == period_start,
                FeeInvoice.billing_period_end == period_end,
                FeeInvoice.is_deleted.is_(False),
                FeeInvoice.status != "void",
            )
            .limit(1)
        )
        if existing_invoice_id:
            raise HTTPException(
                status_code=409,
                detail="Invoices already exist for one or more students in this billing period.",
            )

    @staticmethod
    async def _ensure_no_overlapping_structure(
        db: AsyncSession,
        tenant_id: uuid.UUID,
        academic_session_id: uuid.UUID,
        class_id: uuid.UUID,
        fee_type_id: uuid.UUID,
        effective_from: date,
        effective_until: Optional[date],
        exclude_id: Optional[uuid.UUID] = None,
    ) -> None:
        upper_bound = effective_until or date.max
        query = select(FeeStructure.id).where(
            FeeStructure.tenant_id == tenant_id,
            FeeStructure.is_deleted.is_(False),
            FeeStructure.academic_session_id == academic_session_id,
            FeeStructure.class_id == class_id,
            FeeStructure.fee_type_id == fee_type_id,
            FeeStructure.effective_from <= upper_bound,
            or_(
                FeeStructure.effective_until.is_(None),
                FeeStructure.effective_until >= effective_from,
            ),
        )
        if exclude_id:
            query = query.where(FeeStructure.id != exclude_id)
        if await db.scalar(query):
            raise HTTPException(
                status_code=409,
                detail="A fee structure already exists for this class, session, category, and effective period.",
            )

    @staticmethod
    async def list_fee_types(db: AsyncSession, tenant_id: uuid.UUID) -> List[FeeType]:
        result = await db.execute(
            select(FeeType)
            .where(FeeType.tenant_id == tenant_id, FeeType.is_deleted.is_(False))
            .order_by(FeeType.code)
        )
        return list(result.scalars().all())

    @staticmethod
    async def create_fee_type(db: AsyncSession, tenant_id: uuid.UUID, data: FeeTypeCreate) -> FeeType:
        exists = await db.scalar(
            select(FeeType.id).where(FeeType.tenant_id == tenant_id, FeeType.code == data.code)
        )
        if exists:
            raise HTTPException(status_code=400, detail=f"Fee type code {data.code} already exists.")
        await FeesService._validate_income_account(db, tenant_id, data.income_account_id)
        fee_type = FeeType(tenant_id=tenant_id, **data.model_dump())
        db.add(fee_type)
        await db.commit()
        await db.refresh(fee_type)
        return fee_type

    @staticmethod
    async def update_fee_type(db: AsyncSession, tenant_id: uuid.UUID, fee_type_id: uuid.UUID, data: FeeTypeUpdate) -> FeeType:
        fee_type = await db.scalar(
            select(FeeType).where(FeeType.id == fee_type_id, FeeType.tenant_id == tenant_id)
        )
        if not fee_type:
            raise HTTPException(status_code=404, detail="Fee type not found.")
        updates = data.model_dump(exclude_unset=True)
        if not updates:
            raise HTTPException(status_code=400, detail="Provide at least one field to update.")
        if "income_account_id" in updates:
            if updates["income_account_id"] is None:
                raise HTTPException(status_code=400, detail="Income account cannot be empty.")
            await FeesService._validate_income_account(db, tenant_id, updates["income_account_id"])
        for key, val in updates.items():
            setattr(fee_type, key, val)
        await db.commit()
        await db.refresh(fee_type)
        return fee_type

    # ── Fee Structures ─────────────────────────────────────────────────────────

    @staticmethod
    async def list_fee_structures(db: AsyncSession, tenant_id: uuid.UUID, academic_session_id: Optional[uuid.UUID] = None, class_id: Optional[uuid.UUID] = None) -> List[FeeStructure]:
        query = select(FeeStructure).where(
            FeeStructure.tenant_id == tenant_id,
            FeeStructure.is_deleted.is_(False),
        )
        if academic_session_id:
            query = query.where(FeeStructure.academic_session_id == academic_session_id)
        if class_id:
            query = query.where(FeeStructure.class_id == class_id)
        result = await db.execute(query.order_by(FeeStructure.created_at.desc()))
        return list(result.scalars().all())

    @staticmethod
    async def create_fee_structure(db: AsyncSession, tenant_id: uuid.UUID, data: FeeStructureCreate) -> FeeStructure:
        await FeesService._validate_fee_structure_scope(
            db,
            tenant_id,
            data.academic_session_id,
            data.class_id,
            data.fee_type_id,
        )
        await FeesService._ensure_no_overlapping_structure(
            db,
            tenant_id,
            data.academic_session_id,
            data.class_id,
            data.fee_type_id,
            data.effective_from,
            data.effective_until,
        )
        structure = FeeStructure(tenant_id=tenant_id, **data.model_dump())
        db.add(structure)
        await db.commit()
        await db.refresh(structure)
        return structure

    @staticmethod
    async def update_fee_structure(
        db: AsyncSession,
        tenant_id: uuid.UUID,
        structure_id: uuid.UUID,
        data: FeeStructureUpdate,
    ) -> FeeStructure:
        structure = await db.scalar(
            select(FeeStructure).where(
                FeeStructure.id == structure_id,
                FeeStructure.tenant_id == tenant_id,
                FeeStructure.is_deleted.is_(False),
            )
        )
        if not structure:
            raise HTTPException(status_code=404, detail="Fee structure not found.")

        updates = data.model_dump(exclude_unset=True)
        if not updates:
            raise HTTPException(status_code=400, detail="Provide at least one field to update.")

        academic_session_id = updates.get("academic_session_id", structure.academic_session_id)
        class_id = updates.get("class_id", structure.class_id)
        fee_type_id = updates.get("fee_type_id", structure.fee_type_id)
        effective_from = updates.get("effective_from", structure.effective_from)
        effective_until = updates.get("effective_until", structure.effective_until)
        if effective_until is not None and effective_until < effective_from:
            raise HTTPException(
                status_code=400,
                detail="Effective end date must be on or after the effective start date.",
            )

        await FeesService._validate_fee_structure_scope(
            db,
            tenant_id,
            academic_session_id,
            class_id,
            fee_type_id,
            require_active_fee_type="fee_type_id" in updates,
        )
        await FeesService._ensure_no_overlapping_structure(
            db,
            tenant_id,
            academic_session_id,
            class_id,
            fee_type_id,
            effective_from,
            effective_until,
            exclude_id=structure.id,
        )

        for key, value in updates.items():
            setattr(structure, key, value)
        await db.commit()
        await db.refresh(structure)
        return structure

    # ── Student Fee Concessions (Scholarships) ────────────────────────────────

    @staticmethod
    async def list_student_fee_assignments(
        db: AsyncSession,
        tenant_id: uuid.UUID,
        student_id: Optional[uuid.UUID] = None,
        academic_session_id: Optional[uuid.UUID] = None,
    ) -> List[StudentFeeAssignment]:
        query = select(StudentFeeAssignment).where(
            StudentFeeAssignment.tenant_id == tenant_id,
            StudentFeeAssignment.is_deleted.is_(False),
        )
        if student_id:
            query = query.where(StudentFeeAssignment.student_id == student_id)
        if academic_session_id:
            query = query.where(
                StudentFeeAssignment.academic_session_id == academic_session_id
            )
        result = await db.execute(query.order_by(StudentFeeAssignment.created_at.desc()))
        return list(result.scalars().all())

    @staticmethod
    async def create_student_fee_assignment(
        db: AsyncSession,
        tenant_id: uuid.UUID,
        user_id: uuid.UUID,
        data: StudentFeeAssignmentCreate,
    ) -> StudentFeeAssignment:
        await FeesService._validate_student_fee_scope(
            db,
            tenant_id,
            data.student_id,
            data.academic_session_id,
            data.fee_type_id,
        )
        if data.is_active:
            await FeesService._ensure_no_overlapping_student_assignment(
                db,
                tenant_id,
                data.student_id,
                data.academic_session_id,
                data.fee_type_id,
                data.effective_from,
                data.effective_until,
            )
        assignment = StudentFeeAssignment(
            tenant_id=tenant_id,
            created_by=user_id,
            **data.model_dump(),
        )
        db.add(assignment)
        await db.commit()
        await db.refresh(assignment)
        return assignment

    @staticmethod
    async def update_student_fee_assignment(
        db: AsyncSession,
        tenant_id: uuid.UUID,
        user_id: uuid.UUID,
        assignment_id: uuid.UUID,
        data: StudentFeeAssignmentUpdate,
    ) -> StudentFeeAssignment:
        assignment = await db.scalar(
            select(StudentFeeAssignment).where(
                StudentFeeAssignment.id == assignment_id,
                StudentFeeAssignment.tenant_id == tenant_id,
                StudentFeeAssignment.is_deleted.is_(False),
            )
        )
        if not assignment:
            raise HTTPException(status_code=404, detail="Student fee assignment not found.")

        updates = data.model_dump(exclude_unset=True)
        if not updates:
            raise HTTPException(status_code=400, detail="Provide at least one field to update.")
        fee_type_id = updates.get("fee_type_id", assignment.fee_type_id)
        effective_from = updates.get("effective_from", assignment.effective_from)
        effective_until = updates.get("effective_until", assignment.effective_until)
        if effective_until is not None and effective_until < effective_from:
            raise HTTPException(
                status_code=400,
                detail="Effective end date must be on or after the effective start date.",
            )

        will_be_active = updates.get("is_active", assignment.is_active)
        if will_be_active:
            await FeesService._validate_student_fee_scope(
                db,
                tenant_id,
                assignment.student_id,
                assignment.academic_session_id,
                fee_type_id,
                require_active_fee_type="fee_type_id" in updates,
            )
            await FeesService._ensure_no_overlapping_student_assignment(
                db,
                tenant_id,
                assignment.student_id,
                assignment.academic_session_id,
                fee_type_id,
                effective_from,
                effective_until,
                exclude_id=assignment.id,
            )
        elif "fee_type_id" in updates:
            await FeesService._validate_fee_type(
                db, tenant_id, fee_type_id, require_active=False
            )

        for key, value in updates.items():
            setattr(assignment, key, value)
        assignment.updated_by = user_id
        await db.commit()
        await db.refresh(assignment)
        return assignment

    @staticmethod
    async def list_concessions(db: AsyncSession, tenant_id: uuid.UUID, student_id: Optional[uuid.UUID] = None) -> List[StudentFeeConcession]:
        query = select(StudentFeeConcession).where(
            StudentFeeConcession.tenant_id == tenant_id,
            StudentFeeConcession.is_deleted.is_(False),
        )
        if student_id:
            query = query.where(StudentFeeConcession.student_id == student_id)
        result = await db.execute(query.order_by(StudentFeeConcession.created_at.desc()))
        return list(result.scalars().all())

    @staticmethod
    async def create_concession(
        db: AsyncSession,
        tenant_id: uuid.UUID,
        user_id: uuid.UUID,
        data: FeeConcessionCreate,
    ) -> StudentFeeConcession:
        await FeesService._validate_concession_scope(
            db, tenant_id, data.student_id, data.fee_type_id
        )
        concession = StudentFeeConcession(
            tenant_id=tenant_id,
            created_by=user_id,
            **data.model_dump(),
        )
        db.add(concession)
        await db.commit()
        await db.refresh(concession)
        return concession

    @staticmethod
    async def update_concession(
        db: AsyncSession,
        tenant_id: uuid.UUID,
        user_id: uuid.UUID,
        concession_id: uuid.UUID,
        data: FeeConcessionUpdate,
    ) -> StudentFeeConcession:
        concession = await db.scalar(
            select(StudentFeeConcession).where(
                StudentFeeConcession.id == concession_id,
                StudentFeeConcession.tenant_id == tenant_id,
                StudentFeeConcession.is_deleted.is_(False),
            )
        )
        if not concession:
            raise HTTPException(status_code=404, detail="Fee concession not found.")

        updates = data.model_dump(exclude_unset=True)
        if not updates:
            raise HTTPException(status_code=400, detail="Provide at least one field to update.")
        fee_type_id = updates.get("fee_type_id", concession.fee_type_id)
        calculation_method = updates.get("calculation_method", concession.calculation_method)
        amount = updates.get("amount", concession.amount)
        effective_from = updates.get("effective_from", concession.effective_from)
        effective_to = updates.get("effective_to", concession.effective_to)
        if calculation_method == "percentage" and amount > Decimal("100"):
            raise HTTPException(
                status_code=400,
                detail="Percentage concessions cannot exceed 100.",
            )
        if effective_to is not None and effective_to < effective_from:
            raise HTTPException(
                status_code=400,
                detail="Effective end date must be on or after the effective start date.",
            )
        if updates.get("is_active", concession.is_active):
            await FeesService._validate_concession_scope(
                db,
                tenant_id,
                concession.student_id,
                fee_type_id,
                require_active_fee_type="fee_type_id" in updates and fee_type_id is not None,
            )
        elif "fee_type_id" in updates and fee_type_id is not None:
            await FeesService._validate_fee_type(
                db, tenant_id, fee_type_id, require_active=False
            )
        for key, value in updates.items():
            setattr(concession, key, value)
        concession.updated_by = user_id
        await db.commit()
        await db.refresh(concession)
        return concession

    # ── Invoices ──────────────────────────────────────────────────────────────

    @staticmethod
    async def create_invoice(db: AsyncSession, tenant_id: uuid.UUID, data: InvoiceCreate) -> FeeInvoice:
        invoice = FeeInvoice(
            tenant_id=tenant_id,
            student_id=data.student_id,
            academic_session_id=data.academic_session_id,
            receivable_account_id=data.receivable_account_id,
            invoice_number=data.invoice_number,
            issue_date=data.issue_date,
            due_date=data.due_date,
            status="draft",
        )
        db.add(invoice)
        await db.flush()

        total = Decimal("0")
        for line in data.lines:
            db.add(FeeInvoiceLine(
                invoice_id=invoice.id,
                fee_type_id=line.fee_type_id,
                description=line.description,
                original_amount=line.original_amount,
                discount_amount=line.discount_amount,
                amount=line.amount,
            ))
            total += line.amount

        invoice.total_amount = total
        await db.commit()
        return await FeesService.get_invoice(db, tenant_id, invoice.id)

    @staticmethod
    async def get_invoice(db: AsyncSession, tenant_id: uuid.UUID, invoice_id: uuid.UUID) -> Optional[FeeInvoice]:
        result = await db.execute(
            select(FeeInvoice)
            .options(selectinload(FeeInvoice.lines), selectinload(FeeInvoice.payments))
            .where(FeeInvoice.id == invoice_id, FeeInvoice.tenant_id == tenant_id)
        )
        return result.scalars().first()

    @staticmethod
    async def list_invoices(db: AsyncSession, tenant_id: uuid.UUID, student_id: Optional[uuid.UUID] = None, status: Optional[str] = None, limit: int = 50, offset: int = 0) -> List[FeeInvoice]:
        query = select(FeeInvoice).options(selectinload(FeeInvoice.lines)).where(FeeInvoice.tenant_id == tenant_id)
        if student_id:
            query = query.where(FeeInvoice.student_id == student_id)
        if status:
            query = query.where(FeeInvoice.status == status)
        result = await db.execute(query.order_by(FeeInvoice.issue_date.desc()).offset(offset).limit(limit))
        return list(result.scalars().all())

    @staticmethod
    async def bulk_generate_invoices(
        db: AsyncSession, tenant_id: uuid.UUID, user_id: uuid.UUID, data: BulkGenerateInvoicesRequest
    ) -> List[FeeInvoice]:
        session = await db.scalar(
            select(AcademicSession).where(
                AcademicSession.id == data.academic_session_id,
                AcademicSession.tenant_id == tenant_id,
            )
        )
        if not session:
            raise HTTPException(status_code=400, detail="Academic session not found for this school.")

        school_class = await db.scalar(
            select(Class)
            .where(
                Class.id == data.class_id,
                Class.tenant_id == tenant_id,
                Class.academic_session_id == data.academic_session_id,
            )
            .with_for_update()
        )
        if not school_class:
            raise HTTPException(
                status_code=400,
                detail="Class must belong to this school and academic session.",
            )
        await FeesService._validate_receivable_account(
            db, tenant_id, data.receivable_account_id
        )
        period_start, period_end = calculate_billing_period(
            session.start_date,
            session.end_date,
            data.billing_frequency,
            data.period_number,
        )

        enrollments = (
            await db.scalars(
                select(StudentEnrollment)
                .join(Student, Student.id == StudentEnrollment.student_id)
                .where(
                    StudentEnrollment.tenant_id == tenant_id,
                    StudentEnrollment.class_id == data.class_id,
                    StudentEnrollment.academic_session_id == data.academic_session_id,
                    StudentEnrollment.is_deleted.is_(False),
                    Student.tenant_id == tenant_id,
                    Student.is_active.is_(True),
                    Student.is_deleted.is_(False),
                )
                .with_for_update()
            )
        ).all()
        if not enrollments:
            raise HTTPException(
                status_code=400,
                detail="No active student enrollments found for this class and session.",
            )

        student_ids = [enrollment.student_id for enrollment in enrollments]
        structures = (
            await db.scalars(
                select(FeeStructure).where(
                    FeeStructure.tenant_id == tenant_id,
                    FeeStructure.class_id == data.class_id,
                    FeeStructure.academic_session_id == data.academic_session_id,
                    FeeStructure.is_deleted.is_(False),
                    FeeStructure.effective_from <= period_start,
                    or_(
                        FeeStructure.effective_until.is_(None),
                        FeeStructure.effective_until >= period_end,
                    ),
                )
            )
        ).all()
        assignment_query = select(StudentFeeAssignment).where(
            StudentFeeAssignment.tenant_id == tenant_id,
            StudentFeeAssignment.student_id.in_(student_ids),
            StudentFeeAssignment.academic_session_id == data.academic_session_id,
            StudentFeeAssignment.is_active.is_(True),
            StudentFeeAssignment.is_deleted.is_(False),
            StudentFeeAssignment.effective_from <= period_start,
            or_(
                StudentFeeAssignment.effective_until.is_(None),
                StudentFeeAssignment.effective_until >= period_end,
            ),
        )
        if data.fee_type_ids:
            assignment_query = assignment_query.where(
                StudentFeeAssignment.fee_type_id.in_(data.fee_type_ids)
            )
        assignments = (await db.scalars(assignment_query)).all()

        selected_fee_type_ids = set(data.fee_type_ids)
        candidate_fee_type_ids = {
            structure.fee_type_id for structure in structures
        } | {assignment.fee_type_id for assignment in assignments}
        if selected_fee_type_ids:
            candidate_fee_type_ids &= selected_fee_type_ids
        if not candidate_fee_type_ids:
            raise HTTPException(
                status_code=400,
                detail="No fee structures or student assignments cover this billing period.",
            )

        fee_types = (
            await db.scalars(
                select(FeeType).where(
                    FeeType.tenant_id == tenant_id,
                    FeeType.id.in_(candidate_fee_type_ids),
                    FeeType.is_active.is_(True),
                    FeeType.is_deleted.is_(False),
                )
            )
        ).all()
        fee_type_map = {fee_type.id: fee_type for fee_type in fee_types}
        missing_selected_types = selected_fee_type_ids - fee_type_map.keys()
        if missing_selected_types:
            raise HTTPException(
                status_code=400,
                detail="One or more selected fee categories are inactive or belong to another school.",
            )

        all_structures_by_type: dict[uuid.UUID, FeeStructure] = {}
        structures_by_type: dict[uuid.UUID, FeeStructure] = {}
        for structure in structures:
            if structure.fee_type_id in fee_type_map:
                if structure.fee_type_id in all_structures_by_type:
                    raise HTTPException(
                        status_code=409,
                        detail="Overlapping class fee structures make this billing period ambiguous.",
                    )
                all_structures_by_type[structure.fee_type_id] = structure
                if structure.billing_frequency == data.billing_frequency:
                    structures_by_type[structure.fee_type_id] = structure

        assignments_by_student: dict[uuid.UUID, dict[uuid.UUID, StudentFeeAssignment]] = {}
        for assignment in assignments:
            if assignment.fee_type_id not in fee_type_map:
                continue
            class_structure = all_structures_by_type.get(assignment.fee_type_id)
            assignment_frequency = assignment.billing_frequency or (
                class_structure.billing_frequency
                if class_structure
                else data.billing_frequency
            )
            if assignment_frequency != data.billing_frequency:
                continue
            student_assignments = assignments_by_student.setdefault(
                assignment.student_id, {}
            )
            if assignment.fee_type_id in student_assignments:
                raise HTTPException(
                    status_code=409,
                    detail="Overlapping student fee assignments make this billing period ambiguous.",
                )
            student_assignments[assignment.fee_type_id] = assignment

        concessions = (
            await db.scalars(
                select(StudentFeeConcession).where(
                    StudentFeeConcession.tenant_id == tenant_id,
                    StudentFeeConcession.student_id.in_(student_ids),
                    StudentFeeConcession.is_active.is_(True),
                    StudentFeeConcession.is_deleted.is_(False),
                    StudentFeeConcession.effective_from <= period_start,
                    or_(
                        StudentFeeConcession.effective_to.is_(None),
                        StudentFeeConcession.effective_to >= period_end,
                    ),
                )
            )
        ).all()
        concessions_by_student: dict[uuid.UUID, list[StudentFeeConcession]] = {}
        for concession in concessions:
            concessions_by_student.setdefault(concession.student_id, []).append(concession)

        invoice_lines_by_student: dict[
            uuid.UUID, list[tuple[uuid.UUID, Decimal, Decimal, Decimal]]
        ] = {}
        for student_id in student_ids:
            student_assignments = assignments_by_student.get(student_id, {})
            fee_type_ids = set(structures_by_type) | set(student_assignments)
            student_lines = []
            student_concessions = concessions_by_student.get(student_id, [])
            for fee_type_id in sorted(
                fee_type_ids, key=lambda identifier: fee_type_map[identifier].code
            ):
                fee_type = fee_type_map[fee_type_id]
                assignment = student_assignments.get(fee_type_id)
                structure = structures_by_type.get(fee_type_id)
                base_amount = assignment.amount if assignment else (
                    structure.amount if structure else None
                )
                if base_amount is None:
                    continue
                applicable_concessions = [
                    concession
                    for concession in student_concessions
                    if concession.fee_type_id is None
                    or concession.fee_type_id == fee_type_id
                ]
                discount = FeesService._calculate_concession_discount(
                    base_amount, applicable_concessions
                )
                net_amount = base_amount - discount
                student_lines.append(
                    (fee_type_id, base_amount, discount, net_amount)
                )
            if student_lines:
                invoice_lines_by_student[student_id] = student_lines

        if not invoice_lines_by_student:
            raise HTTPException(
                status_code=400,
                detail="No eligible fee lines are configured for this billing period.",
            )

        eligible_student_ids = list(invoice_lines_by_student)
        await FeesService._ensure_no_duplicate_period_invoices(
            db,
            tenant_id,
            eligible_student_ids,
            data.academic_session_id,
            data.billing_frequency,
            period_start,
            period_end,
        )

        period_label = (
            period_start.strftime("%b %d, %Y")
            if period_start == period_end
            else f"{period_start:%b %d, %Y} - {period_end:%b %d, %Y}"
        )
        created_invoices = []
        for student_id, lines in invoice_lines_by_student.items():
            invoice = FeeInvoice(
                tenant_id=tenant_id,
                student_id=student_id,
                academic_session_id=data.academic_session_id,
                receivable_account_id=data.receivable_account_id,
                invoice_number=(
                    f"{data.invoice_prefix}-{period_start:%Y%m%d}-"
                    f"{secrets.token_hex(3).upper()}"
                ),
                issue_date=data.issue_date,
                due_date=data.due_date,
                billing_frequency=data.billing_frequency,
                billing_period_start=period_start,
                billing_period_end=period_end,
                status="issued",
                created_by=user_id,
            )
            db.add(invoice)
            await db.flush()
            total = Decimal("0")
            for fee_type_id, base_amount, discount, net_amount in lines:
                fee_type = fee_type_map[fee_type_id]
                db.add(
                    FeeInvoiceLine(
                        invoice_id=invoice.id,
                        fee_type_id=fee_type_id,
                        description=f"{fee_type.name} ({period_label})",
                        original_amount=base_amount,
                        discount_amount=discount,
                        amount=net_amount,
                        created_by=user_id,
                    )
                )
                total += net_amount
            invoice.total_amount = total
            created_invoices.append(invoice)

        await db.commit()
        return created_invoices

    # ── Payments & Receipts ───────────────────────────────────────────────────

    @staticmethod
    async def record_payment(
        db: AsyncSession, tenant_id: uuid.UUID, user_id: uuid.UUID, data: FeePaymentCreate
    ) -> FeePayment:
        existing = await db.scalar(
            select(FeePayment).where(
                FeePayment.tenant_id == tenant_id,
                FeePayment.idempotency_key == data.idempotency_key,
                FeePayment.is_deleted.is_(False),
            )
        )

        def replay_or_conflict(payment: FeePayment) -> FeePayment:
            same_request = (
                payment.invoice_id == data.invoice_id
                and payment.deposit_account_id == data.deposit_account_id
                and payment.received_date == data.received_date
                and payment.amount == data.amount
                and payment.payment_method == data.payment_method
                and (
                    data.transaction_reference is None
                    or payment.transaction_reference == data.transaction_reference
                )
            )
            if not same_request:
                raise HTTPException(
                    status_code=409,
                    detail="This idempotency key was already used for a different payment.",
                )
            return payment

        if existing:
            return replay_or_conflict(existing)

        invoice = await db.scalar(
            select(FeeInvoice)
            .where(FeeInvoice.id == data.invoice_id, FeeInvoice.tenant_id == tenant_id)
            .with_for_update()
        )
        if not invoice:
            raise HTTPException(status_code=404, detail="Invoice not found.")

        existing = await db.scalar(
            select(FeePayment).where(
                FeePayment.tenant_id == tenant_id,
                FeePayment.idempotency_key == data.idempotency_key,
                FeePayment.is_deleted.is_(False),
            )
        )
        if existing:
            return replay_or_conflict(existing)

        if invoice.status not in {"issued", "partially_paid"}:
            raise HTTPException(
                status_code=400,
                detail="Payments can only be recorded against issued invoices.",
            )
        remaining = invoice.total_amount - (invoice.paid_amount or Decimal("0"))
        if remaining <= Decimal("0"):
            raise HTTPException(status_code=400, detail="Invoice is already fully paid.")
        if data.amount > remaining:
            raise HTTPException(
                status_code=400,
                detail=f"Payment exceeds the remaining balance of {remaining:.4f}.",
            )

        await FeesService._validate_deposit_account(
            db, tenant_id, data.deposit_account_id
        )
        fiscal_period = await db.scalar(
            select(FiscalPeriod)
            .where(
                FiscalPeriod.tenant_id == tenant_id,
                FiscalPeriod.start_date <= data.received_date,
                FiscalPeriod.end_date >= data.received_date,
                FiscalPeriod.status == "open",
            )
            .with_for_update()
        )
        if not fiscal_period:
            raise HTTPException(
                status_code=400,
                detail="No open fiscal period covers the payment date.",
            )

        transaction_reference = data.transaction_reference
        if transaction_reference:
            duplicate_reference = await db.scalar(
                select(FeePayment.id).where(
                    FeePayment.tenant_id == tenant_id,
                    FeePayment.transaction_reference == transaction_reference,
                    FeePayment.is_deleted.is_(False),
                )
            )
            if duplicate_reference:
                raise HTTPException(
                    status_code=409,
                    detail="This transaction reference has already been recorded.",
                )

        receipt_number = f"REC-{data.received_date.strftime('%Y%m')}-{secrets.token_hex(6).upper()}"
        transaction_reference = transaction_reference or receipt_number
        payment = FeePayment(
            tenant_id=tenant_id,
            invoice_id=data.invoice_id,
            deposit_account_id=data.deposit_account_id,
            receipt_number=receipt_number,
            transaction_reference=transaction_reference,
            idempotency_key=data.idempotency_key,
            received_date=data.received_date,
            amount=data.amount,
            payment_method=data.payment_method,
            status="received",
            created_by=user_id,
        )
        db.add(payment)

        new_paid_amount = (invoice.paid_amount or Decimal("0")) + data.amount
        invoice.paid_amount = new_paid_amount
        invoice.status = (
            "paid" if new_paid_amount == invoice.total_amount else "partially_paid"
        )

        try:
            await db.flush()
            gl_entry = await FinanceService.create_journal_entry(
                db,
                tenant_id,
                user_id,
                JournalEntryCreate(
                    fiscal_period_id=fiscal_period.id,
                    entry_number=f"JRN-{payment.receipt_number}",
                    effective_date=payment.received_date,
                    description=(
                        f"Fee Collection: Receipt #{payment.receipt_number} "
                        f"for Invoice #{invoice.invoice_number}"
                    ),
                    lines=[
                        JournalLineInput(
                            account_id=payment.deposit_account_id,
                            debit=payment.amount,
                            credit=Decimal("0"),
                            description="Cash/Bank deposit",
                        ),
                        JournalLineInput(
                            account_id=invoice.receivable_account_id,
                            debit=Decimal("0"),
                            credit=payment.amount,
                            description="Student fee receivable reduction",
                        ),
                    ],
                ),
                commit=False,
            )
            await FinanceService.post_journal_entry(
                db, tenant_id, user_id, gl_entry.id, commit=False
            )
            payment.journal_entry_id = gl_entry.id
            await db.commit()
        except IntegrityError as error:
            await db.rollback()
            orig = error.orig
            constraint_name = getattr(
                getattr(orig, "diag", None), "constraint_name", None
            ) or getattr(orig, "constraint_name", None)
            if constraint_name == "uq_fee_payments_idempotency":
                existing = await db.scalar(
                    select(FeePayment).where(
                        FeePayment.tenant_id == tenant_id,
                        FeePayment.idempotency_key == data.idempotency_key,
                        FeePayment.is_deleted.is_(False),
                    )
                )
                if existing:
                    return replay_or_conflict(existing)
            if constraint_name == "uq_fee_payments_tenant_transaction_reference":
                raise HTTPException(
                    status_code=409,
                    detail="This transaction reference has already been recorded.",
                ) from error
            raise

        await db.refresh(payment)
        return payment

    # ── Student Credit Wallets ─────────────────────────────────────────────────

    @staticmethod
    async def get_or_create_wallet(db: AsyncSession, tenant_id: uuid.UUID, student_id: uuid.UUID) -> StudentCreditWallet:
        wallet = await db.scalar(
            select(StudentCreditWallet).where(StudentCreditWallet.tenant_id == tenant_id, StudentCreditWallet.student_id == student_id)
        )
        if not wallet:
            # Locate Caution / Advance Fee liability account
            accounts = await FinanceService.list_accounts(db, tenant_id)
            liability = next((a for a in accounts if a.code == "2040"), None) or accounts[0]
            wallet = StudentCreditWallet(
                tenant_id=tenant_id,
                student_id=student_id,
                balance=Decimal("0"),
                liability_account_id=liability.id,
            )
            db.add(wallet)
            await db.commit()
            await db.refresh(wallet)
        return wallet

    @staticmethod
    async def deposit_to_wallet(
        db: AsyncSession, tenant_id: uuid.UUID, user_id: uuid.UUID, student_id: uuid.UUID, data: WalletTransactionCreate
    ) -> StudentCreditWallet:
        wallet = await FeesService.get_or_create_wallet(db, tenant_id, student_id)
        wallet.balance += data.amount

        txn = StudentCreditTransaction(
            wallet_id=wallet.id,
            transaction_type=data.transaction_type,
            amount=data.amount,
        )
        db.add(txn)

        # GL Posting: Debit Bank/Cash, Credit Advance Fee Liability
        periods = await FinanceService.list_fiscal_periods(db, tenant_id)
        open_period = next((p for p in periods if p.status == "open"), None)
        if open_period:
            gl_entry = await FinanceService.create_journal_entry(
                db, tenant_id, user_id,
                JournalEntryCreate(
                    fiscal_period_id=open_period.id,
                    entry_number=f"WLT-DEP-{secrets.token_hex(3).upper()}",
                    effective_date=date.today(),
                    description=f"Student Advance Deposit for student {student_id}",
                    lines=[
                        JournalLineInput(account_id=data.deposit_account_id, debit=data.amount, credit=Decimal("0"), description="Deposit received"),
                        JournalLineInput(account_id=wallet.liability_account_id, debit=Decimal("0"), credit=data.amount, description="Student wallet liability credit"),
                    ]
                )
            )
            await FinanceService.post_journal_entry(db, tenant_id, user_id, gl_entry.id)
            txn.journal_entry_id = gl_entry.id

        await db.commit()
        await db.refresh(wallet)
        return wallet

    # ── Exam Schedules ────────────────────────────────────────────────────────

    @staticmethod
    async def list_exam_schedules(db: AsyncSession, tenant_id: uuid.UUID) -> List[ExamSchedule]:
        result = await db.execute(
            select(ExamSchedule).options(selectinload(ExamSchedule.grades)).where(ExamSchedule.tenant_id == tenant_id).order_by(ExamSchedule.exam_date.desc())
        )
        return list(result.scalars().all())

    @staticmethod
    async def create_exam_schedule(db: AsyncSession, tenant_id: uuid.UUID, data: ExamScheduleCreate) -> ExamSchedule:
        schedule = ExamSchedule(
            tenant_id=tenant_id,
            academic_session_id=data.academic_session_id,
            name=data.name,
            exam_date=data.exam_date,
            description=data.description,
        )
        db.add(schedule)
        await db.flush()

        for g in data.grades:
            db.add(ExamScheduleGrade(
                exam_schedule_id=schedule.id,
                class_id=g.class_id,
                fee_type_id=g.fee_type_id,
                amount=g.amount,
            ))

        await db.commit()
        return schedule

    # ── Receivables Aging Report ───────────────────────────────────────────────

    @staticmethod
    async def get_receivables_aging(db: AsyncSession, tenant_id: uuid.UUID, as_of_date: date) -> ReceivablesAgingReport:
        invoices = (await db.scalars(
            select(FeeInvoice)
            .where(FeeInvoice.tenant_id == tenant_id, FeeInvoice.status.in_(["issued", "partially_paid"]))
        )).all()

        items = []
        tot_due = Decimal("0")

        for inv in invoices:
            balance = inv.total_amount - inv.paid_amount
            if balance <= Decimal("0"):
                continue

            tot_due += balance
            student = await db.get(Student, inv.student_id)
            days_overdue = (as_of_date - (inv.due_date or inv.issue_date)).days

            c_0_30 = balance if days_overdue <= 30 else Decimal("0")
            o_31_60 = balance if 31 <= days_overdue <= 60 else Decimal("0")
            o_61_90 = balance if 61 <= days_overdue <= 90 else Decimal("0")
            o_90_plus = balance if days_overdue > 90 else Decimal("0")

            items.append(ReceivablesAgingItem(
                student_id=inv.student_id,
                student_name=f"{student.first_name} {student.last_name}" if student else "Unknown",
                admission_number=student.admission_number if student else "N/A",
                total_due=balance,
                current_0_30=c_0_30,
                overdue_31_60=o_31_60,
                overdue_61_90=o_61_90,
                overdue_90_plus=o_90_plus,
            ))

        return ReceivablesAgingReport(as_of_date=as_of_date, items=items, total_due=tot_due)
