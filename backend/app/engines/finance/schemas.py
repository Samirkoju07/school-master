from pydantic import BaseModel, Field
import uuid
from typing import Optional, List
from datetime import datetime, date
from decimal import Decimal

# --- FeeCategory Schemas ---
class FeeCategoryBase(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: Optional[str] = Field(default=None, max_length=255)
    default_amount: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    is_mandatory: bool = True

class FeeCategoryCreate(FeeCategoryBase):
    pass

class FeeCategoryResponse(FeeCategoryBase):
    id: uuid.UUID
    tenant_id: uuid.UUID
    created_at: datetime
    class Config:
        from_attributes = True

# --- FeeStructure Schemas ---
class FeeStructureBase(BaseModel):
    class_id: uuid.UUID
    category_id: uuid.UUID
    amount: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    academic_year: str = Field(min_length=1, max_length=20)

class FeeStructureCreate(FeeStructureBase):
    pass

class FeeStructureResponse(FeeStructureBase):
    id: uuid.UUID
    tenant_id: uuid.UUID
    created_at: datetime
    class Config:
        from_attributes = True

# --- InvoiceItem Schemas ---
class InvoiceItemBase(BaseModel):
    category_id: Optional[uuid.UUID] = None
    amount: Decimal
    description: Optional[str] = None

class InvoiceItemCreate(InvoiceItemBase):
    pass

class InvoiceItemResponse(InvoiceItemBase):
    id: uuid.UUID
    invoice_id: uuid.UUID
    class Config:
        from_attributes = True

# --- Invoice Schemas ---
class InvoiceBase(BaseModel):
    student_id: uuid.UUID
    title: str
    total_amount: Decimal
    due_date: date
    academic_year: str

class InvoiceCreate(InvoiceBase):
    items: List[InvoiceItemCreate]

class BulkInvoiceGenerateRequest(BaseModel):
    class_id: uuid.UUID
    category_id: uuid.UUID
    title: str = Field(min_length=1, max_length=200)
    due_date: date
    academic_year: str = Field(min_length=1, max_length=20)

class InvoiceStudentSummary(BaseModel):
    first_name: str
    last_name: str
    admission_number: str

    class Config:
        from_attributes = True

class InvoiceResponse(InvoiceBase):
    id: uuid.UUID
    tenant_id: uuid.UUID
    paid_amount: Decimal
    status: str
    created_at: datetime
    student: InvoiceStudentSummary
    items: List[InvoiceItemResponse]
    class Config:
        from_attributes = True

# --- Payment Schemas ---
class PaymentBase(BaseModel):
    invoice_id: uuid.UUID
    amount: Decimal
    payment_method: str
    reference_number: Optional[str] = None
    payment_date: date

class PaymentCreate(BaseModel):
    amount: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    payment_method: str = Field(min_length=1)
    reference_number: Optional[str] = None
    payment_date: date = Field(default_factory=date.today)

class PaymentResponse(PaymentBase):
    id: uuid.UUID
    tenant_id: uuid.UUID
    status: str
    created_at: datetime
    class Config:
        from_attributes = True


# ── Chart of Accounts & General Ledger Schemas ────────────────────────────────

class AccountBase(BaseModel):
    code: str
    name: str
    account_type: str # asset, liability, equity, income, expense
    parent_id: Optional[uuid.UUID] = None
    is_postable: bool = True
    is_active: bool = True

class AccountCreate(AccountBase):
    pass

class AccountUpdate(BaseModel):
    code: Optional[str] = None
    name: Optional[str] = None
    account_type: Optional[str] = None
    is_postable: Optional[bool] = None
    is_active: Optional[bool] = None

class AccountResponse(AccountBase):
    id: uuid.UUID
    tenant_id: uuid.UUID
    created_at: datetime
    class Config:
        from_attributes = True


# ── Fiscal Period Schemas ─────────────────────────────────────────────────────

class FiscalPeriodBase(BaseModel):
    name: str
    start_date: date
    end_date: date

class FiscalPeriodCreate(FiscalPeriodBase):
    pass

class FiscalPeriodResponse(FiscalPeriodBase):
    id: uuid.UUID
    tenant_id: uuid.UUID
    status: str
    closed_at: Optional[datetime] = None
    created_at: datetime
    class Config:
        from_attributes = True


# ── Journal Entry Schemas ─────────────────────────────────────────────────────

class JournalLineInput(BaseModel):
    account_id: uuid.UUID
    debit: Decimal = Decimal("0")
    credit: Decimal = Decimal("0")
    description: Optional[str] = None

class JournalEntryCreate(BaseModel):
    fiscal_period_id: uuid.UUID
    entry_number: str
    effective_date: date
    description: str
    lines: List[JournalLineInput]

class JournalLineResponse(BaseModel):
    id: uuid.UUID
    account_id: uuid.UUID
    debit: Decimal
    credit: Decimal
    description: Optional[str] = None
    class Config:
        from_attributes = True

class JournalEntryResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    fiscal_period_id: uuid.UUID
    entry_number: str
    effective_date: date
    description: str
    status: str
    source_type: Optional[str] = None
    source_id: Optional[uuid.UUID] = None
    posted_at: Optional[datetime] = None
    created_at: datetime
    lines: List[JournalLineResponse] = []
    class Config:
        from_attributes = True


# ── Financial Statement & Report Schemas ──────────────────────────────────────

class FinancialStatementLine(BaseModel):
    account_id: uuid.UUID
    account_code: str
    account_name: str
    amount: Decimal

class TrialBalanceLine(BaseModel):
    account_id: uuid.UUID
    account_code: str
    account_name: str
    account_type: str
    debit: Decimal
    credit: Decimal

class TrialBalanceReport(BaseModel):
    as_of_date: date
    lines: List[TrialBalanceLine]
    total_debit: Decimal
    total_credit: Decimal

class IncomeStatementReport(BaseModel):
    start_date: date
    end_date: date
    income: List[FinancialStatementLine]
    expenses: List[FinancialStatementLine]
    total_income: Decimal
    total_expenses: Decimal
    net_surplus: Decimal

class BalanceSheetReport(BaseModel):
    as_of_date: date
    assets: List[FinancialStatementLine]
    liabilities: List[FinancialStatementLine]
    equity: List[FinancialStatementLine]
    total_assets: Decimal
    total_liabilities: Decimal
    total_equity: Decimal
    current_period_surplus: Decimal

class GeneralLedgerLine(BaseModel):
    journal_entry_id: uuid.UUID
    entry_number: str
    effective_date: date
    description: str
    debit: Decimal
    credit: Decimal
    running_balance: Decimal

class QuickExpenseRequest(BaseModel):
    fiscal_period_id: uuid.UUID
    effective_date: date
    expense_account_id: uuid.UUID
    payment_account_id: uuid.UUID # Cash or Bank account
    amount: Decimal
    description: str
    payee_name: Optional[str] = None

