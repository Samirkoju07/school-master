"""
Fees Schemas — Pydantic models for request and response payloads.
"""
from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Optional, List, Literal

from pydantic import BaseModel, Field, field_validator, model_validator

BillingFrequency = Literal["monthly", "quarterly", "half_yearly", "yearly", "once"]


# ── Fee Types ─────────────────────────────────────────────────────────────────

class FeeTypeBase(BaseModel):
    code: str = Field(min_length=1, max_length=32)
    name: str = Field(min_length=1, max_length=160)
    fee_category: str = Field(default="monthly", min_length=1, max_length=32)
    income_account_id: uuid.UUID
    is_active: bool = True

    @field_validator("code")
    @classmethod
    def normalize_code(cls, value: str) -> str:
        value = value.strip().upper()
        if not value:
            raise ValueError("Code must not be blank.")
        return value

    @field_validator("name", "fee_category")
    @classmethod
    def require_non_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Value must not be blank.")
        return value

class FeeTypeCreate(FeeTypeBase):
    pass

class FeeTypeUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=160)
    fee_category: Optional[str] = Field(None, min_length=1, max_length=32)
    income_account_id: Optional[uuid.UUID] = None
    is_active: Optional[bool] = None

    @field_validator("name", "fee_category")
    @classmethod
    def require_non_blank(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return value
        value = value.strip()
        if not value:
            raise ValueError("Value must not be blank.")
        return value

    @model_validator(mode="after")
    def reject_null_updates(self) -> "FeeTypeUpdate":
        if any(getattr(self, field) is None for field in self.model_fields_set):
            raise ValueError("Updated category fields cannot be null.")
        return self

class FeeTypeResponse(FeeTypeBase):
    id: uuid.UUID
    tenant_id: uuid.UUID
    created_at: datetime
    class Config:
        from_attributes = True


# ── Fee Structures ─────────────────────────────────────────────────────────────

class FeeStructureBase(BaseModel):
    academic_session_id: uuid.UUID
    class_id: uuid.UUID
    fee_type_id: uuid.UUID
    amount: Decimal = Field(gt=0)
    billing_frequency: BillingFrequency = "monthly"
    due_date: Optional[date] = None
    effective_from: date = date(2020, 1, 1)
    effective_until: Optional[date] = None

    @model_validator(mode="after")
    def validate_effective_dates(self) -> "FeeStructureBase":
        if self.effective_until and self.effective_until < self.effective_from:
            raise ValueError("effective_until must be on or after effective_from.")
        return self

class FeeStructureCreate(FeeStructureBase):
    pass

class FeeStructureUpdate(BaseModel):
    academic_session_id: Optional[uuid.UUID] = None
    class_id: Optional[uuid.UUID] = None
    fee_type_id: Optional[uuid.UUID] = None
    amount: Optional[Decimal] = Field(None, gt=0)
    billing_frequency: Optional[BillingFrequency] = None
    due_date: Optional[date] = None
    effective_from: Optional[date] = None
    effective_until: Optional[date] = None

    @model_validator(mode="after")
    def validate_update(self) -> "FeeStructureUpdate":
        required_fields = {
            "academic_session_id",
            "class_id",
            "fee_type_id",
            "amount",
            "billing_frequency",
            "effective_from",
        }
        if any(getattr(self, field) is None for field in self.model_fields_set & required_fields):
            raise ValueError("Required structure fields cannot be null.")
        if self.effective_from and self.effective_until and self.effective_until < self.effective_from:
            raise ValueError("effective_until must be on or after effective_from.")
        return self

class FeeStructureResponse(FeeStructureBase):
    id: uuid.UUID
    tenant_id: uuid.UUID
    created_at: datetime
    class Config:
        from_attributes = True


# ── Student Fee Concessions (Scholarships) ────────────────────────────────────

class StudentFeeAssignmentBase(BaseModel):
    student_id: uuid.UUID
    academic_session_id: uuid.UUID
    fee_type_id: uuid.UUID
    amount: Decimal = Field(gt=0)
    billing_frequency: Optional[BillingFrequency] = None
    due_date: Optional[date] = None
    effective_from: date = date(2020, 1, 1)
    effective_until: Optional[date] = None
    is_active: bool = True

    @model_validator(mode="after")
    def validate_effective_dates(self) -> "StudentFeeAssignmentBase":
        if self.effective_until and self.effective_until < self.effective_from:
            raise ValueError("effective_until must be on or after effective_from.")
        return self

class StudentFeeAssignmentCreate(StudentFeeAssignmentBase):
    pass

class StudentFeeAssignmentUpdate(BaseModel):
    fee_type_id: Optional[uuid.UUID] = None
    amount: Optional[Decimal] = Field(None, gt=0)
    billing_frequency: Optional[BillingFrequency] = None
    due_date: Optional[date] = None
    effective_from: Optional[date] = None
    effective_until: Optional[date] = None
    is_active: Optional[bool] = None

    @model_validator(mode="after")
    def validate_update(self) -> "StudentFeeAssignmentUpdate":
        nullable_fields = {"due_date", "effective_until"}
        if any(
            getattr(self, field) is None
            for field in self.model_fields_set - nullable_fields
        ):
            raise ValueError("Assignment fields cannot be null.")
        if self.effective_from and self.effective_until and self.effective_until < self.effective_from:
            raise ValueError("effective_until must be on or after effective_from.")
        return self

class StudentFeeAssignmentResponse(StudentFeeAssignmentBase):
    id: uuid.UUID
    tenant_id: uuid.UUID
    created_at: datetime
    class Config:
        from_attributes = True

class FeeConcessionBase(BaseModel):
    student_id: uuid.UUID
    fee_type_id: Optional[uuid.UUID] = None
    name: str = Field(min_length=1, max_length=160)
    calculation_method: Literal["fixed", "percentage"] = "fixed"
    amount: Decimal = Field(ge=0)
    effective_from: date
    effective_to: Optional[date] = None
    is_active: bool = True

    @field_validator("name")
    @classmethod
    def require_non_blank_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Concession name must not be blank.")
        return value

    @model_validator(mode="after")
    def validate_concession(self) -> "FeeConcessionBase":
        if self.calculation_method == "percentage" and self.amount > Decimal("100"):
            raise ValueError("Percentage concessions cannot exceed 100.")
        if self.effective_to and self.effective_to < self.effective_from:
            raise ValueError("effective_to must be on or after effective_from.")
        return self

class FeeConcessionCreate(FeeConcessionBase):
    pass

class FeeConcessionUpdate(BaseModel):
    fee_type_id: Optional[uuid.UUID] = None
    name: Optional[str] = Field(None, min_length=1, max_length=160)
    calculation_method: Optional[Literal["fixed", "percentage"]] = None
    amount: Optional[Decimal] = Field(None, ge=0)
    effective_from: Optional[date] = None
    effective_to: Optional[date] = None
    is_active: Optional[bool] = None

    @field_validator("name")
    @classmethod
    def require_non_blank_name(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        value = value.strip()
        if not value:
            raise ValueError("Concession name must not be blank.")
        return value

    @model_validator(mode="after")
    def validate_update(self) -> "FeeConcessionUpdate":
        nullable_fields = {"fee_type_id", "effective_to"}
        if any(
            getattr(self, field) is None
            for field in self.model_fields_set - nullable_fields
        ):
            raise ValueError("Concession fields cannot be null.")
        if (
            self.calculation_method == "percentage"
            and self.amount is not None
            and self.amount > Decimal("100")
        ):
            raise ValueError("Percentage concessions cannot exceed 100.")
        if self.effective_from and self.effective_to and self.effective_to < self.effective_from:
            raise ValueError("effective_to must be on or after effective_from.")
        return self

class FeeConcessionResponse(FeeConcessionBase):
    id: uuid.UUID
    tenant_id: uuid.UUID
    created_at: datetime
    class Config:
        from_attributes = True


# ── Invoices ──────────────────────────────────────────────────────────────────

class InvoiceLineCreate(BaseModel):
    fee_type_id: uuid.UUID
    description: str
    original_amount: Decimal
    discount_amount: Decimal = Decimal("0")
    amount: Decimal

class InvoiceLineResponse(BaseModel):
    id: uuid.UUID
    fee_type_id: uuid.UUID
    description: str
    original_amount: Decimal
    discount_amount: Decimal
    amount: Decimal
    class Config:
        from_attributes = True

class InvoiceCreate(BaseModel):
    student_id: uuid.UUID
    academic_session_id: uuid.UUID
    receivable_account_id: uuid.UUID
    invoice_number: str
    issue_date: date
    due_date: Optional[date] = None
    lines: List[InvoiceLineCreate]

class BulkGenerateInvoicesRequest(BaseModel):
    academic_session_id: uuid.UUID
    class_id: uuid.UUID
    issue_date: date
    due_date: date
    fee_type_ids: List[uuid.UUID] = Field(default_factory=list)
    receivable_account_id: uuid.UUID
    invoice_prefix: str = Field(default="INV", min_length=1, max_length=20)
    billing_frequency: BillingFrequency = "monthly"
    period_number: int = Field(default=1, ge=1)

    @model_validator(mode="after")
    def validate_invoice_dates(self) -> "BulkGenerateInvoicesRequest":
        if self.due_date < self.issue_date:
            raise ValueError("due_date must be on or after issue_date.")
        return self

class InvoiceResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    student_id: uuid.UUID
    academic_session_id: uuid.UUID
    receivable_account_id: uuid.UUID
    invoice_number: str
    issue_date: date
    due_date: Optional[date] = None
    billing_frequency: Optional[BillingFrequency] = None
    billing_period_start: Optional[date] = None
    billing_period_end: Optional[date] = None
    status: str
    total_amount: Decimal
    paid_amount: Decimal
    carry_forward_amount: Decimal
    created_at: datetime
    lines: List[InvoiceLineResponse] = []
    class Config:
        from_attributes = True


# ── Payments ──────────────────────────────────────────────────────────────────

class FeePaymentCreate(BaseModel):
    invoice_id: uuid.UUID
    deposit_account_id: uuid.UUID
    received_date: date
    amount: Decimal = Field(gt=0, max_digits=19, decimal_places=4)
    payment_method: str = Field(default="cash", min_length=1, max_length=64)
    transaction_reference: Optional[str] = Field(None, min_length=1, max_length=128)
    idempotency_key: str = Field(min_length=1, max_length=128)

    @field_validator("payment_method", mode="before")
    @classmethod
    def normalize_manual_payment_method(cls, value: str) -> str:
        if not isinstance(value, str):
            raise ValueError("Payment method must be a string.")
        normalized = value.strip().lower().replace(" ", "_")
        if normalized not in {"cash", "bank_transfer", "qr_payment", "cheque"}:
            raise ValueError(
                "Use a manually confirmed payment method; gateway payments require verified confirmation."
            )
        return normalized

    @field_validator("transaction_reference", "idempotency_key")
    @classmethod
    def normalize_payment_reference(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        value = value.strip()
        if not value:
            raise ValueError("Payment references must not be blank.")
        return value

class FeePaymentResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    invoice_id: uuid.UUID
    deposit_account_id: uuid.UUID
    receipt_number: str
    transaction_reference: str
    received_date: date
    amount: Decimal
    payment_method: str
    status: str
    journal_entry_id: Optional[uuid.UUID] = None
    created_by: Optional[uuid.UUID] = None
    created_at: datetime
    class Config:
        from_attributes = True


# ── Student Wallets ───────────────────────────────────────────────────────────

class StudentWalletResponse(BaseModel):
    id: uuid.UUID
    student_id: uuid.UUID
    balance: Decimal
    liability_account_id: uuid.UUID
    created_at: datetime
    class Config:
        from_attributes = True

class WalletTransactionCreate(BaseModel):
    transaction_type: str  # deposit, refund
    amount: Decimal
    deposit_account_id: uuid.UUID  # Bank/Cash account for receiving deposit or refund


# ── Exam Schedules ────────────────────────────────────────────────────────────

class ExamScheduleGradeInput(BaseModel):
    class_id: uuid.UUID
    fee_type_id: uuid.UUID
    amount: Decimal

class ExamScheduleCreate(BaseModel):
    academic_session_id: uuid.UUID
    name: str
    exam_date: date
    description: Optional[str] = None
    grades: List[ExamScheduleGradeInput] = []

class ExamScheduleResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    academic_session_id: uuid.UUID
    name: str
    exam_date: date
    description: Optional[str] = None
    is_active: bool
    created_at: datetime
    class Config:
        from_attributes = True


# ── Installment Plans ─────────────────────────────────────────────────────────

class InstallmentPeriodInput(BaseModel):
    name: str
    sequence: int
    start_date: date
    end_date: date
    due_date: date
    percentage_split: Decimal

class FeeInstallmentPlanCreate(BaseModel):
    academic_session_id: uuid.UUID
    name: str
    plan_type: str = "quarterly"
    periods: List[InstallmentPeriodInput]

class FeeInstallmentPlanResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    academic_session_id: uuid.UUID
    name: str
    plan_type: str
    is_active: bool
    created_at: datetime
    class Config:
        from_attributes = True


# ── Reports ───────────────────────────────────────────────────────────────────

class ReceivablesAgingItem(BaseModel):
    student_id: uuid.UUID
    student_name: str
    admission_number: str
    class_name: Optional[str] = None
    total_due: Decimal
    current_0_30: Decimal
    overdue_31_60: Decimal
    overdue_61_90: Decimal
    overdue_90_plus: Decimal

class ReceivablesAgingReport(BaseModel):
    as_of_date: date
    items: List[ReceivablesAgingItem]
    total_due: Decimal
