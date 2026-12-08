from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional
from datetime import date
import uuid

from app.core.database import get_db
from app.engines.auth.deps import CurrentUser, CurrentTenantId
from app.engines.finance.schemas import (
    FeeCategoryCreate, FeeCategoryResponse,
    FeeStructureCreate, FeeStructureResponse,
    InvoiceCreate, InvoiceResponse, BulkInvoiceGenerateRequest,
    PaymentCreate, PaymentResponse,
    AccountCreate, AccountUpdate, AccountResponse,
    FiscalPeriodCreate, FiscalPeriodResponse,
    JournalEntryCreate, JournalEntryResponse,
    TrialBalanceReport, IncomeStatementReport, BalanceSheetReport,
    QuickExpenseRequest,
)
from app.engines.finance.service import FinanceService

router = APIRouter()

# ── Fee Categories ─────────────────────────────────────────────────────────────

@router.post("/categories", response_model=FeeCategoryResponse, status_code=201, tags=["Finance"])
async def create_fee_category(
    data: FeeCategoryCreate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FinanceService.create_fee_category(db, tenant_id, data)

@router.get("/categories", response_model=List[FeeCategoryResponse], tags=["Finance"])
async def list_fee_categories(
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FinanceService.list_fee_categories(db, tenant_id)

@router.patch("/categories/{category_id}", response_model=FeeCategoryResponse, tags=["Finance"])
async def update_fee_category(
    category_id: uuid.UUID,
    data: FeeCategoryCreate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    updated = await FinanceService.update_fee_category(db, tenant_id, category_id, data.model_dump(exclude_none=True))
    if not updated:
        raise HTTPException(status_code=404, detail="Fee category not found")
    return updated

# ── Fee Structures ─────────────────────────────────────────────────────────────

@router.post("/structures", response_model=FeeStructureResponse, status_code=201, tags=["Finance"])
async def create_fee_structure(
    data: FeeStructureCreate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FinanceService.create_fee_structure(db, tenant_id, data)

@router.get("/structures", response_model=List[FeeStructureResponse], tags=["Finance"])
async def list_fee_structures(
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    class_id: Optional[uuid.UUID] = Query(None),
    academic_year: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    return await FinanceService.list_fee_structures(db, tenant_id, class_id, academic_year)

# ── Invoices ───────────────────────────────────────────────────────────────────

@router.post("/invoices", response_model=InvoiceResponse, status_code=201, tags=["Finance"])
async def create_invoice(
    data: InvoiceCreate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FinanceService.create_invoice(db, tenant_id, data)

@router.post("/invoices/bulk-generate", tags=["Finance"])
async def bulk_generate_invoices(
    data: BulkInvoiceGenerateRequest,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FinanceService.bulk_generate_invoices(db, tenant_id, data)

@router.get("/invoices", response_model=List[InvoiceResponse], tags=["Finance"])
async def list_invoices(
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    student_id: Optional[uuid.UUID] = Query(None),
    status: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
):
    return await FinanceService.list_invoices(db, tenant_id, student_id, status, skip, limit)

@router.get("/invoices/{invoice_id}", response_model=InvoiceResponse, tags=["Finance"])
async def get_invoice(
    invoice_id: uuid.UUID,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    invoice = await FinanceService.get_invoice(db, tenant_id, invoice_id)
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    return invoice

# ── Payments ───────────────────────────────────────────────────────────────────

@router.post("/invoices/{invoice_id}/pay", response_model=PaymentResponse, tags=["Finance"])
async def record_payment(
    invoice_id: uuid.UUID,
    data: PaymentCreate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FinanceService.record_payment(db, tenant_id, invoice_id, data)

@router.get("/invoices/{invoice_id}/payments", response_model=List[PaymentResponse], tags=["Finance"])
async def list_payments(
    invoice_id: uuid.UUID,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FinanceService.list_payments(db, tenant_id, invoice_id)

# ── Revenue Report ─────────────────────────────────────────────────────────────

@router.get("/reports/revenue", tags=["Finance"])
async def get_revenue_report(
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    academic_year: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    return await FinanceService.get_revenue_summary(db, tenant_id, academic_year)


# ── Chart of Accounts ─────────────────────────────────────────────────────────

@router.post("/accounts/auto-provision", tags=["Finance - General Ledger"])
async def auto_provision_coa(
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    """Auto-provisions the standard Nepali & English Chart of Accounts for this school."""
    return await FinanceService.auto_provision_coa(db, tenant_id)

@router.get("/accounts", response_model=List[AccountResponse], tags=["Finance - General Ledger"])
async def list_accounts(
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FinanceService.list_accounts(db, tenant_id)

@router.post("/accounts", response_model=AccountResponse, status_code=201, tags=["Finance - General Ledger"])
async def create_account(
    data: AccountCreate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FinanceService.create_account(db, tenant_id, data)

@router.put("/accounts/{account_id}", response_model=AccountResponse, tags=["Finance - General Ledger"])
async def update_account(
    account_id: uuid.UUID,
    data: AccountUpdate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FinanceService.update_account(db, tenant_id, account_id, data)

@router.delete("/accounts/{account_id}", status_code=204, tags=["Finance - General Ledger"])
async def delete_account(
    account_id: uuid.UUID,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    await FinanceService.delete_account(db, tenant_id, account_id)


# ── Fiscal Periods ────────────────────────────────────────────────────────────

@router.get("/fiscal-periods", response_model=List[FiscalPeriodResponse], tags=["Finance - General Ledger"])
async def list_fiscal_periods(
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FinanceService.list_fiscal_periods(db, tenant_id)

@router.post("/fiscal-periods", response_model=FiscalPeriodResponse, status_code=201, tags=["Finance - General Ledger"])
async def create_fiscal_period(
    data: FiscalPeriodCreate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FinanceService.create_fiscal_period(db, tenant_id, data)

@router.post("/fiscal-periods/{period_id}/close", response_model=FiscalPeriodResponse, tags=["Finance - General Ledger"])
async def close_fiscal_period(
    period_id: uuid.UUID,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FinanceService.close_fiscal_period(db, tenant_id, period_id, current_user.id)


# ── Journal Entries ───────────────────────────────────────────────────────────

@router.get("/journal-entries", response_model=List[JournalEntryResponse], tags=["Finance - General Ledger"])
async def list_journal_entries(
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    limit: int = 50,
    offset: int = 0,
    db: AsyncSession = Depends(get_db),
):
    return await FinanceService.list_journal_entries(db, tenant_id, limit, offset)

@router.post("/journal-entries", response_model=JournalEntryResponse, status_code=201, tags=["Finance - General Ledger"])
async def create_journal_entry(
    data: JournalEntryCreate,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FinanceService.create_journal_entry(db, tenant_id, current_user.id, data)

@router.post("/journal-entries/{journal_id}/post", response_model=JournalEntryResponse, tags=["Finance - General Ledger"])
async def post_journal_entry(
    journal_id: uuid.UUID,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FinanceService.post_journal_entry(db, tenant_id, current_user.id, journal_id)

@router.get("/journal-entries/{journal_id}", response_model=JournalEntryResponse, tags=["Finance - General Ledger"])
async def get_journal_entry(
    journal_id: uuid.UUID,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    entry = await FinanceService.get_journal_entry(db, tenant_id, journal_id)
    if not entry:
        raise HTTPException(status_code=404, detail="Journal entry not found")
    return entry


# ── Financial Reports ─────────────────────────────────────────────────────────

@router.get("/reports/trial-balance", response_model=TrialBalanceReport, tags=["Finance - Reports"])
async def get_trial_balance(
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    as_of_date: Optional[date] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    target_date = as_of_date or date.today()
    return await FinanceService.get_trial_balance(db, tenant_id, target_date)

@router.get("/reports/income-statement", response_model=IncomeStatementReport, tags=["Finance - Reports"])
async def get_income_statement(
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    start_date: date = Query(...),
    end_date: date = Query(...),
    db: AsyncSession = Depends(get_db),
):
    return await FinanceService.get_income_statement(db, tenant_id, start_date, end_date)

@router.get("/reports/balance-sheet", response_model=BalanceSheetReport, tags=["Finance - Reports"])
async def get_balance_sheet(
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    as_of_date: Optional[date] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    target_date = as_of_date or date.today()
    return await FinanceService.get_balance_sheet(db, tenant_id, target_date)


# ── Quick Expense ─────────────────────────────────────────────────────────────

@router.post("/expenses/quick", response_model=JournalEntryResponse, status_code=201, tags=["Finance - Expenses"])
async def record_quick_expense(
    data: QuickExpenseRequest,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    return await FinanceService.record_quick_expense(db, tenant_id, current_user.id, data)

