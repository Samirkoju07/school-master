"""
Fees Models — Comprehensive billing, concessions, student wallets, installment plans, and receipts.
All foreign keys point directly to EduOS single source of truth entities:
- tenant_id -> tenants.id
- student_id -> students.id
- class_id -> classes.id
- academic_session_id -> academic_sessions.id
- income_account_id / receivable_account_id / deposit_account_id -> accounts.id
- journal_entry_id -> journal_entries.id
"""
from __future__ import annotations

import uuid
from datetime import date
from decimal import Decimal
from typing import Optional, List

from sqlalchemy import (
    Boolean, CheckConstraint, Date, ForeignKey, Index,
    Numeric, String, UniqueConstraint, Text, text
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import PublicBaseModel
from app.engines.organization.models import Student, Class, AcademicSession
from app.engines.finance.models import Account, JournalEntry


class FeeType(PublicBaseModel):
    """
    Categories of fees charged by the school:
    - one_time_admission (Admission / Registration)
    - monthly (Tuition, Transportation, Hostel, Food)
    - annual (Annual Service Charge, Lab, Library, Sports)
    - exam (Terminal / Board Exam Fee)
    - optional (Uniform, Books, ECA)
    """
    __tablename__ = "fee_types"
    __table_args__ = (
        UniqueConstraint("tenant_id", "code", name="uq_fee_types_tenant_code"),
    )

    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False
    )
    code: Mapped[str] = mapped_column(String(32), nullable=False)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    fee_category: Mapped[str] = mapped_column(String(32), nullable=False, default="monthly")
    income_account_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("accounts.id", ondelete="RESTRICT"), nullable=False
    )
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    # Relationships
    tenant = relationship("Tenant")
    income_account = relationship("Account")


class FeeStructure(PublicBaseModel):
    """
    Standard fee rate per Class and Academic Session.
    """
    __tablename__ = "school_fee_structures"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_fee_structure_positive_amount"),
        CheckConstraint(
            "billing_frequency IN ('monthly', 'quarterly', 'half_yearly', 'yearly', 'once')",
            name="ck_fee_structure_billing_frequency",
        ),
        Index("ix_fee_structures_lookup", "tenant_id", "academic_session_id", "class_id", "fee_type_id"),
    )

    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False
    )
    academic_session_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("academic_sessions.id", ondelete="CASCADE"), nullable=False
    )
    class_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("classes.id", ondelete="CASCADE"), nullable=False
    )
    fee_type_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("fee_types.id", ondelete="RESTRICT"), nullable=False
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(19, 4), nullable=False)
    billing_frequency: Mapped[str] = mapped_column(
        String(16), nullable=False, default="monthly", server_default="monthly"
    )
    due_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    effective_from: Mapped[date] = mapped_column(Date, nullable=False, server_default="2020-01-01")
    effective_until: Mapped[Optional[date]] = mapped_column(Date, nullable=True)

    # Relationships
    tenant = relationship("Tenant")
    academic_session = relationship("AcademicSession")
    school_class = relationship("Class")
    fee_type = relationship("FeeType")


class StudentFeeAssignment(PublicBaseModel):
    """Student-specific fee rate overriding the class rate for its effective period."""
    __tablename__ = "student_fee_assignments"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_student_fee_assignment_positive_amount"),
        CheckConstraint(
            "billing_frequency IS NULL OR billing_frequency IN "
            "('monthly', 'quarterly', 'half_yearly', 'yearly', 'once')",
            name="ck_student_fee_assignment_billing_frequency",
        ),
        Index(
            "ix_student_fee_assignments_student_session",
            "tenant_id",
            "student_id",
            "academic_session_id",
            "is_active",
        ),
    )

    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False
    )
    student_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("students.id", ondelete="CASCADE"), nullable=False
    )
    academic_session_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("academic_sessions.id", ondelete="CASCADE"), nullable=False
    )
    fee_type_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("fee_types.id", ondelete="RESTRICT"), nullable=False
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(19, 4), nullable=False)
    billing_frequency: Mapped[Optional[str]] = mapped_column(String(16), nullable=True)
    due_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    effective_from: Mapped[date] = mapped_column(Date, nullable=False, server_default="2020-01-01")
    effective_until: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    tenant = relationship("Tenant")
    student = relationship("Student")
    academic_session = relationship("AcademicSession")
    fee_type = relationship("FeeType")


class StudentFeeConcession(PublicBaseModel):
    """
    Student-specific fee discount or scholarship.
    Directly references EduOS students.id — single source of truth!
    """
    __tablename__ = "student_fee_concessions"
    __table_args__ = (
        CheckConstraint("calculation_method IN ('fixed', 'percentage')", name="ck_fee_concession_method"),
        CheckConstraint("amount >= 0", name="ck_fee_concession_amount"),
        Index("ix_student_fee_concessions_student", "tenant_id", "student_id", "is_active"),
    )

    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False
    )
    student_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("students.id", ondelete="CASCADE"), nullable=False
    )
    fee_type_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("fee_types.id", ondelete="RESTRICT"), nullable=True
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False) # e.g. "Merit Scholarship 50%"
    calculation_method: Mapped[str] = mapped_column(String(16), nullable=False) # fixed or percentage
    amount: Mapped[Decimal] = mapped_column(Numeric(19, 4), nullable=False)
    effective_from: Mapped[date] = mapped_column(Date, nullable=False)
    effective_to: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    # Relationships
    tenant = relationship("Tenant")
    student = relationship("Student")
    fee_type = relationship("FeeType")


class FeeInvoice(PublicBaseModel):
    """
    Official student fee invoice.
    Can be generated individually or bulk-generated for an entire class.
    """
    __tablename__ = "fee_invoices"
    __table_args__ = (
        UniqueConstraint("tenant_id", "invoice_number", name="uq_fee_invoices_tenant_number"),
        CheckConstraint("status IN ('draft', 'issued', 'partially_paid', 'paid', 'void')", name="ck_fee_invoice_status"),
        CheckConstraint("total_amount >= 0", name="ck_fee_invoice_total_non_negative"),
        CheckConstraint(
            "billing_frequency IS NULL OR billing_frequency IN "
            "('monthly', 'quarterly', 'half_yearly', 'yearly', 'once')",
            name="ck_fee_invoice_billing_frequency",
        ),
        CheckConstraint(
            "(billing_frequency IS NULL AND billing_period_start IS NULL AND billing_period_end IS NULL) "
            "OR (billing_frequency IS NOT NULL AND billing_period_start IS NOT NULL "
            "AND billing_period_end IS NOT NULL AND billing_period_start <= billing_period_end)",
            name="ck_fee_invoice_billing_period",
        ),
        Index(
            "uq_fee_invoices_billing_period",
            "tenant_id",
            "student_id",
            "academic_session_id",
            "billing_frequency",
            "billing_period_start",
            "billing_period_end",
            unique=True,
            postgresql_where=text(
                "billing_period_start IS NOT NULL AND status <> 'void'"
            ),
        ),
        Index("ix_fee_invoices_tenant_status", "tenant_id", "status"),
        Index("ix_fee_invoices_student_session", "student_id", "academic_session_id"),
    )

    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False
    )
    student_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("students.id", ondelete="CASCADE"), nullable=False
    )
    academic_session_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("academic_sessions.id", ondelete="CASCADE"), nullable=False
    )
    receivable_account_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("accounts.id", ondelete="RESTRICT"), nullable=False
    )
    invoice_number: Mapped[str] = mapped_column(String(64), nullable=False)
    issue_date: Mapped[date] = mapped_column(Date, nullable=False)
    due_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    billing_frequency: Mapped[Optional[str]] = mapped_column(String(16), nullable=True)
    billing_period_start: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    billing_period_end: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="draft")
    total_amount: Mapped[Decimal] = mapped_column(Numeric(19, 4), nullable=False, default=Decimal("0"))
    paid_amount: Mapped[Decimal] = mapped_column(Numeric(19, 4), nullable=False, default=Decimal("0"))
    carry_forward_amount: Mapped[Decimal] = mapped_column(Numeric(19, 4), nullable=False, default=Decimal("0"))
    installment_period_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("fee_installment_periods.id", ondelete="SET NULL"), nullable=True
    )
    issuance_journal_entry_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("journal_entries.id", ondelete="RESTRICT"), nullable=True
    )

    # Relationships
    tenant = relationship("Tenant")
    student = relationship("Student")
    academic_session = relationship("AcademicSession")
    receivable_account = relationship("Account")
    installment_period = relationship("FeeInstallmentPeriod")
    issuance_journal_entry = relationship("JournalEntry")
    lines: Mapped[List["FeeInvoiceLine"]] = relationship(
        "FeeInvoiceLine", back_populates="invoice", cascade="all, delete-orphan"
    )
    payments: Mapped[List["FeePayment"]] = relationship(
        "FeePayment", back_populates="invoice", cascade="all, delete-orphan"
    )


class FeeInvoiceLine(PublicBaseModel):
    """
    Individual fee charge breakdown on an invoice.
    """
    __tablename__ = "fee_invoice_lines"
    __table_args__ = (
        CheckConstraint("amount >= 0", name="ck_fee_invoice_line_non_negative"),
        Index("ix_fee_invoice_lines_invoice", "invoice_id"),
    )

    invoice_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("fee_invoices.id", ondelete="CASCADE"), nullable=False
    )
    fee_type_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("fee_types.id", ondelete="RESTRICT"), nullable=False
    )
    description: Mapped[str] = mapped_column(String(500), nullable=False)
    original_amount: Mapped[Decimal] = mapped_column(Numeric(19, 4), nullable=False, default=Decimal("0"))
    discount_amount: Mapped[Decimal] = mapped_column(Numeric(19, 4), nullable=False, default=Decimal("0"))
    amount: Mapped[Decimal] = mapped_column(Numeric(19, 4), nullable=False)

    # Relationships
    invoice: Mapped["FeeInvoice"] = relationship("FeeInvoice", back_populates="lines")
    fee_type = relationship("FeeType")


class FeePayment(PublicBaseModel):
    """
    Fee collection receipt.
    Generates a unique receipt number and auto-posts a balanced journal entry
    (Debit Bank/Cash, Credit Fee Receivable).
    """
    __tablename__ = "fee_payments"
    __table_args__ = (
        UniqueConstraint("tenant_id", "idempotency_key", name="uq_fee_payments_idempotency"),
        UniqueConstraint("tenant_id", "receipt_number", name="uq_fee_payments_receipt_number"),
        UniqueConstraint(
            "tenant_id",
            "transaction_reference",
            name="uq_fee_payments_tenant_transaction_reference",
        ),
        CheckConstraint("amount > 0", name="ck_fee_payment_positive_amount"),
        CheckConstraint("status IN ('received', 'reversed')", name="ck_fee_payment_status"),
        Index("ix_fee_payments_invoice", "invoice_id", "received_date"),
    )

    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False
    )
    invoice_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("fee_invoices.id", ondelete="CASCADE"), nullable=False
    )
    deposit_account_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("accounts.id", ondelete="RESTRICT"), nullable=False
    )
    journal_entry_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("journal_entries.id", ondelete="RESTRICT"), nullable=True
    )
    receipt_number: Mapped[str] = mapped_column(String(64), nullable=False)
    transaction_reference: Mapped[str] = mapped_column(String(128), nullable=False)
    idempotency_key: Mapped[str] = mapped_column(String(128), nullable=False)
    received_date: Mapped[date] = mapped_column(Date, nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(19, 4), nullable=False)
    payment_method: Mapped[str] = mapped_column(String(64), nullable=False) # cash, bank_transfer, esewa, khalti, fonepay, cheque
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="received")

    # Relationships
    tenant = relationship("Tenant")
    invoice: Mapped["FeeInvoice"] = relationship("FeeInvoice", back_populates="payments")
    deposit_account = relationship("Account")
    journal_entry = relationship("JournalEntry")


class StudentCreditWallet(PublicBaseModel):
    """
    Student Overpayment / Advance Credit Balance.
    When a parent pays more than the invoice or pays advance, it is credited here.
    """
    __tablename__ = "student_credit_wallets"
    __table_args__ = (
        UniqueConstraint("student_id", name="uq_student_credit_wallets_student"),
        CheckConstraint("balance >= 0", name="ck_student_credit_balance_non_negative"),
    )

    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False
    )
    student_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("students.id", ondelete="CASCADE"), nullable=False
    )
    balance: Mapped[Decimal] = mapped_column(Numeric(19, 4), nullable=False, default=Decimal("0"))
    liability_account_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("accounts.id", ondelete="RESTRICT"), nullable=False
    )

    # Relationships
    tenant = relationship("Tenant")
    student = relationship("Student")
    liability_account = relationship("Account")


class StudentCreditTransaction(PublicBaseModel):
    """
    Ledger of wallet deposits, refunds, or applications to invoices.
    """
    __tablename__ = "student_credit_transactions"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_student_credit_txn_positive"),
        CheckConstraint("transaction_type IN ('deposit', 'applied_to_invoice', 'refund', 'forfeited')", name="ck_student_credit_txn_type"),
    )

    wallet_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("student_credit_wallets.id", ondelete="CASCADE"), nullable=False
    )
    transaction_type: Mapped[str] = mapped_column(String(32), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(19, 4), nullable=False)
    reference_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), nullable=True)
    journal_entry_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("journal_entries.id", ondelete="RESTRICT"), nullable=True
    )

    # Relationships
    wallet = relationship("StudentCreditWallet")
    journal_entry = relationship("JournalEntry")


class ExamSchedule(PublicBaseModel):
    """
    School-defined exam event (e.g. 1st Terminal Exam, Final Board Exam).
    """
    __tablename__ = "fee_exam_schedules"
    __table_args__ = (
        UniqueConstraint("tenant_id", "academic_session_id", "name", name="uq_fee_exam_schedules_scope"),
    )

    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False
    )
    academic_session_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("academic_sessions.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    exam_date: Mapped[date] = mapped_column(Date, nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    # Relationships
    tenant = relationship("Tenant")
    academic_session = relationship("AcademicSession")
    grades: Mapped[List["ExamScheduleGrade"]] = relationship(
        "ExamScheduleGrade", back_populates="exam_schedule", cascade="all, delete-orphan"
    )


class ExamScheduleGrade(PublicBaseModel):
    """
    Per-class exam fee amount.
    """
    __tablename__ = "fee_exam_schedule_grades"
    __table_args__ = (
        UniqueConstraint("exam_schedule_id", "class_id", name="uq_fee_exam_schedule_grades_class"),
    )

    exam_schedule_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("fee_exam_schedules.id", ondelete="CASCADE"), nullable=False
    )
    class_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("classes.id", ondelete="CASCADE"), nullable=False
    )
    fee_type_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("fee_types.id", ondelete="RESTRICT"), nullable=False
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(19, 4), nullable=False)

    # Relationships
    exam_schedule: Mapped["ExamSchedule"] = relationship("ExamSchedule", back_populates="grades")
    school_class = relationship("Class")
    fee_type = relationship("FeeType")


class FeeInstallmentPlan(PublicBaseModel):
    """
    School-defined payment schedule plan (e.g. 4-Quarter Plan, 3-Term Plan).
    """
    __tablename__ = "fee_installment_plans"
    __table_args__ = (
        UniqueConstraint("tenant_id", "academic_session_id", "name", name="uq_fee_installment_plans_scope"),
    )

    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False
    )
    academic_session_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("academic_sessions.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    plan_type: Mapped[str] = mapped_column(String(32), nullable=False, default="custom")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    # Relationships
    tenant = relationship("Tenant")
    academic_session = relationship("AcademicSession")
    periods: Mapped[List["FeeInstallmentPeriod"]] = relationship(
        "FeeInstallmentPeriod", back_populates="installment_plan", cascade="all, delete-orphan"
    )


class FeeInstallmentPeriod(PublicBaseModel):
    """
    Installment cycle (e.g. Q1, Q2, Term 1) with due date and split percentage.
    """
    __tablename__ = "fee_installment_periods"
    __table_args__ = (
        UniqueConstraint("installment_plan_id", "sequence", name="uq_fee_installment_periods_sequence"),
    )

    installment_plan_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("fee_installment_plans.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    sequence: Mapped[int] = mapped_column(nullable=False, default=1)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    percentage_split: Mapped[Decimal] = mapped_column(Numeric(7, 4), nullable=False, default=Decimal("100.0000"))

    # Relationships
    installment_plan: Mapped["FeeInstallmentPlan"] = relationship("FeeInstallmentPlan", back_populates="periods")
