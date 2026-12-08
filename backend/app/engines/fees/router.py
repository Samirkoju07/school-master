"""
Fees Router — Endpoints for fee structures, concessions, student billing, bulk generation,
receipt collection, credit wallets, and aging reports.
"""
from __future__ import annotations

import uuid
from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.engines.auth.deps import CurrentTenantId, CurrentUser
from app.engines.fees.schemas import (
    BulkGenerateInvoicesRequest, ExamScheduleCreate, ExamScheduleResponse,
    FeeConcessionCreate, FeeConcessionResponse, FeeConcessionUpdate,
    FeePaymentCreate,
    FeePaymentResponse, FeeStructureCreate, FeeStructureResponse,
    FeeStructureUpdate,
    StudentFeeAssignmentCreate, StudentFeeAssignmentResponse,
    StudentFeeAssignmentUpdate,
    FeeTypeCreate, FeeTypeResponse, FeeTypeUpdate, InvoiceCreate,
    InvoiceResponse, ReceivablesAgingReport, StudentWalletResponse,
    WalletTransactionCreate
)
from app.engines.fees.service import FeesService

router = APIRouter()


# ── Fee Types ─────────────────────────────────────────────────────────────────

@router.get("/types", response_model=List[FeeTypeResponse], tags=["Fees"])
async def list_fee_types(
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FeesService.list_fee_types(db, tenant_id)

@router.post("/types", response_model=FeeTypeResponse, status_code=201, tags=["Fees"])
async def create_fee_type(
    data: FeeTypeCreate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FeesService.create_fee_type(db, tenant_id, data)

@router.put("/types/{fee_type_id}", response_model=FeeTypeResponse, tags=["Fees"])
async def update_fee_type(
    fee_type_id: uuid.UUID,
    data: FeeTypeUpdate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FeesService.update_fee_type(db, tenant_id, fee_type_id, data)


# ── Fee Structures ─────────────────────────────────────────────────────────────

@router.get("/structures", response_model=List[FeeStructureResponse], tags=["Fees"])
async def list_fee_structures(
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    academic_session_id: Optional[uuid.UUID] = Query(None),
    class_id: Optional[uuid.UUID] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    return await FeesService.list_fee_structures(db, tenant_id, academic_session_id, class_id)

@router.post("/structures", response_model=FeeStructureResponse, status_code=201, tags=["Fees"])
async def create_fee_structure(
    data: FeeStructureCreate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FeesService.create_fee_structure(db, tenant_id, data)

@router.patch("/structures/{structure_id}", response_model=FeeStructureResponse, tags=["Fees"])
async def update_fee_structure(
    structure_id: uuid.UUID,
    data: FeeStructureUpdate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FeesService.update_fee_structure(db, tenant_id, structure_id, data)


# ── Fee Concessions (Scholarships) ────────────────────────────────────────────

@router.get("/assignments", response_model=List[StudentFeeAssignmentResponse], tags=["Fees"])
async def list_student_fee_assignments(
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    student_id: Optional[uuid.UUID] = Query(None),
    academic_session_id: Optional[uuid.UUID] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    return await FeesService.list_student_fee_assignments(
        db, tenant_id, student_id, academic_session_id
    )

@router.post(
    "/assignments",
    response_model=StudentFeeAssignmentResponse,
    status_code=201,
    tags=["Fees"],
)
async def create_student_fee_assignment(
    data: StudentFeeAssignmentCreate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FeesService.create_student_fee_assignment(
        db, tenant_id, current_user.id, data
    )

@router.patch(
    "/assignments/{assignment_id}",
    response_model=StudentFeeAssignmentResponse,
    tags=["Fees"],
)
async def update_student_fee_assignment(
    assignment_id: uuid.UUID,
    data: StudentFeeAssignmentUpdate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FeesService.update_student_fee_assignment(
        db, tenant_id, current_user.id, assignment_id, data
    )

@router.get("/concessions", response_model=List[FeeConcessionResponse], tags=["Fees"])
async def list_concessions(
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    student_id: Optional[uuid.UUID] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    return await FeesService.list_concessions(db, tenant_id, student_id)

@router.post("/concessions", response_model=FeeConcessionResponse, status_code=201, tags=["Fees"])
async def create_concession(
    data: FeeConcessionCreate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FeesService.create_concession(
        db, tenant_id, current_user.id, data
    )

@router.patch(
    "/concessions/{concession_id}",
    response_model=FeeConcessionResponse,
    tags=["Fees"],
)
async def update_concession(
    concession_id: uuid.UUID,
    data: FeeConcessionUpdate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FeesService.update_concession(
        db, tenant_id, current_user.id, concession_id, data
    )


# ── Invoices ──────────────────────────────────────────────────────────────────

@router.get("/invoices", response_model=List[InvoiceResponse], tags=["Fees"])
async def list_invoices(
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    student_id: Optional[uuid.UUID] = Query(None),
    status: Optional[str] = Query(None),
    limit: int = 50,
    offset: int = 0,
    db: AsyncSession = Depends(get_db),
):
    return await FeesService.list_invoices(db, tenant_id, student_id, status, limit, offset)

@router.get("/invoices/{invoice_id}", response_model=InvoiceResponse, tags=["Fees"])
async def get_invoice(
    invoice_id: uuid.UUID,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    inv = await FeesService.get_invoice(db, tenant_id, invoice_id)
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found.")
    return inv

@router.post("/invoices", response_model=InvoiceResponse, status_code=201, tags=["Fees"])
async def create_invoice(
    data: InvoiceCreate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FeesService.create_invoice(db, tenant_id, data)

@router.post("/invoices/bulk-generate", response_model=List[InvoiceResponse], status_code=201, tags=["Fees"])
async def bulk_generate_invoices(
    data: BulkGenerateInvoicesRequest,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FeesService.bulk_generate_invoices(db, tenant_id, current_user.id, data)


# ── Payments ──────────────────────────────────────────────────────────────────

@router.post("/payments", response_model=FeePaymentResponse, status_code=201, tags=["Fees"])
async def record_payment(
    data: FeePaymentCreate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FeesService.record_payment(db, tenant_id, current_user.id, data)


# ── Student Wallets ───────────────────────────────────────────────────────────

@router.get("/students/{student_id}/wallet", response_model=StudentWalletResponse, tags=["Fees"])
async def get_student_wallet(
    student_id: uuid.UUID,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FeesService.get_or_create_wallet(db, tenant_id, student_id)

@router.post("/students/{student_id}/wallet/deposit", response_model=StudentWalletResponse, tags=["Fees"])
async def deposit_to_wallet(
    student_id: uuid.UUID,
    data: WalletTransactionCreate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FeesService.deposit_to_wallet(db, tenant_id, current_user.id, student_id, data)


# ── Exam Schedules ────────────────────────────────────────────────────────────

@router.get("/exam-schedules", response_model=List[ExamScheduleResponse], tags=["Fees"])
async def list_exam_schedules(
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FeesService.list_exam_schedules(db, tenant_id)

@router.post("/exam-schedules", response_model=ExamScheduleResponse, status_code=201, tags=["Fees"])
async def create_exam_schedule(
    data: ExamScheduleCreate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FeesService.create_exam_schedule(db, tenant_id, data)


# ── Reports ───────────────────────────────────────────────────────────────────

@router.get("/reports/aging", response_model=ReceivablesAgingReport, tags=["Fees"])
async def get_receivables_aging(
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    as_of_date: Optional[date] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    target_date = as_of_date or date.today()
    return await FeesService.get_receivables_aging(db, tenant_id, target_date)
