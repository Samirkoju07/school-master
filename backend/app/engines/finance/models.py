from sqlalchemy import (
    Column, String, Boolean, ForeignKey, Numeric, Date, Integer,
    DateTime, UniqueConstraint, CheckConstraint, Index, Text
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship, Mapped, mapped_column
from typing import Optional, List
from datetime import date, datetime
from decimal import Decimal
import uuid

from app.models.base import PublicBaseModel
from app.engines.organization.models import Class, Student

class FeeCategory(PublicBaseModel):
    __tablename__ = "fee_categories"
    
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(100), nullable=False)
    description = Column(String(255), nullable=True)
    default_amount = Column(Numeric(10, 2), nullable=False, default=0.00)
    is_mandatory = Column(Boolean, default=True)
    
    # Relationships
    tenant = relationship("Tenant")

class FeeStructure(PublicBaseModel):
    __tablename__ = "fee_structures"
    
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    class_id = Column(UUID(as_uuid=True), ForeignKey("classes.id", ondelete="CASCADE"), nullable=False)
    category_id = Column(UUID(as_uuid=True), ForeignKey("fee_categories.id", ondelete="CASCADE"), nullable=False)
    amount = Column(Numeric(10, 2), nullable=False)
    academic_year = Column(String(20), nullable=False)

    # Relationships
    category = relationship("FeeCategory")
    school_class = relationship("Class")

class Invoice(PublicBaseModel):
    __tablename__ = "invoices"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    student_id = Column(UUID(as_uuid=True), ForeignKey("students.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(200), nullable=False)
    total_amount = Column(Numeric(10, 2), nullable=False, default=0.00)
    paid_amount = Column(Numeric(10, 2), nullable=False, default=0.00)
    status = Column(String(20), nullable=False, default="pending")  # pending, partial, paid, overdue
    due_date = Column(Date, nullable=False)
    academic_year = Column(String(20), nullable=False)

    # Relationships
    student = relationship("Student")
    items = relationship("InvoiceItem", back_populates="invoice", cascade="all, delete-orphan")
    payments = relationship("Payment", back_populates="invoice", cascade="all, delete-orphan")

class InvoiceItem(PublicBaseModel):
    __tablename__ = "invoice_items"

    invoice_id = Column(UUID(as_uuid=True), ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False)
    category_id = Column(UUID(as_uuid=True), ForeignKey("fee_categories.id", ondelete="SET NULL"), nullable=True)
    amount = Column(Numeric(10, 2), nullable=False)
    description = Column(String(255), nullable=True)

    # Relationships
    invoice = relationship("Invoice", back_populates="items")
    category = relationship("FeeCategory")

class Payment(PublicBaseModel):
    __tablename__ = "payments"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    invoice_id = Column(UUID(as_uuid=True), ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False)
    amount = Column(Numeric(10, 2), nullable=False)
    payment_method = Column(String(50), nullable=False) # cash, bank_transfer, online
    reference_number = Column(String(100), nullable=True)
    payment_date = Column(Date, nullable=False)
    status = Column(String(20), nullable=False, default="completed") # completed, failed, refunded

    # Relationships
    invoice = relationship("Invoice", back_populates="payments")


# ── Double-Entry General Ledger (Chart of Accounts & Journals) ────────────────

class Account(PublicBaseModel):
    """
    Chart of Accounts entity.
    Accounts belong to a tenant and are structured by standard accounting types.
    """
    __tablename__ = "accounts"
    __table_args__ = (
        UniqueConstraint("tenant_id", "code", name="uq_accounts_tenant_code"),
        CheckConstraint("account_type IN ('asset', 'liability', 'equity', 'income', 'expense')", name="ck_account_type"),
        Index("ix_accounts_tenant_active", "tenant_id", "is_active"),
    )

    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False
    )
    code: Mapped[str] = mapped_column(String(32), nullable=False)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    account_type: Mapped[str] = mapped_column(String(16), nullable=False) # asset, liability, equity, income, expense
    parent_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("accounts.id", ondelete="RESTRICT"), nullable=True
    )
    is_postable: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    # Relationships
    tenant = relationship("Tenant")
    parent = relationship("Account", remote_side="Account.id")


class FiscalPeriod(PublicBaseModel):
    """
    Accounting financial year / period (Bikram Sambat or Gregorian).
    """
    __tablename__ = "fiscal_periods"
    __table_args__ = (
        UniqueConstraint("tenant_id", "name", name="uq_fiscal_periods_tenant_name"),
        CheckConstraint("start_date <= end_date", name="ck_fiscal_period_dates"),
        CheckConstraint("status IN ('open', 'closed')", name="ck_fiscal_period_status"),
        Index("ix_fiscal_periods_tenant_dates", "tenant_id", "start_date", "end_date"),
    )

    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False) # e.g. "FY 2081/82"
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="open") # open, closed
    closed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    closed_by_user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    # Relationships
    tenant = relationship("Tenant")


class JournalEntry(PublicBaseModel):
    """
    Double-entry journal header.
    Contains balanced journal lines (total debits == total credits).
    """
    __tablename__ = "journal_entries"
    __table_args__ = (
        UniqueConstraint("tenant_id", "entry_number", name="uq_journal_entries_tenant_number"),
        CheckConstraint("status IN ('draft', 'posted', 'reversed')", name="ck_journal_entry_status"),
        Index("ix_journal_entries_tenant_date", "tenant_id", "effective_date"),
        Index("ix_journal_entries_tenant_status_date", "tenant_id", "status", "effective_date"),
    )

    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False
    )
    fiscal_period_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("fiscal_periods.id", ondelete="RESTRICT"), nullable=False
    )
    entry_number: Mapped[str] = mapped_column(String(64), nullable=False)
    effective_date: Mapped[date] = mapped_column(Date, nullable=False)
    description: Mapped[str] = mapped_column(String(500), nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="draft") # draft, posted, reversed
    source_type: Mapped[Optional[str]] = mapped_column(String(100), nullable=True) # fee_invoice, fee_payment, payroll, expense, manual
    source_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), nullable=True)
    posted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    posted_by_user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    # Relationships
    tenant = relationship("Tenant")
    fiscal_period = relationship("FiscalPeriod")
    lines: Mapped[List["JournalLine"]] = relationship(
        "JournalLine", back_populates="journal_entry", cascade="all, delete-orphan"
    )


class JournalLine(PublicBaseModel):
    """
    Individual debit or credit line in a journal entry.
    """
    __tablename__ = "journal_lines"
    __table_args__ = (
        CheckConstraint("debit >= 0 AND credit >= 0", name="ck_journal_line_non_negative"),
        CheckConstraint("(debit = 0) <> (credit = 0)", name="ck_journal_line_one_sided"),
        Index("ix_journal_lines_entry", "journal_entry_id"),
        Index("ix_journal_lines_account", "account_id"),
    )

    journal_entry_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("journal_entries.id", ondelete="CASCADE"), nullable=False
    )
    account_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("accounts.id", ondelete="RESTRICT"), nullable=False
    )
    description: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    debit: Mapped[Decimal] = mapped_column(Numeric(19, 4), nullable=False, default=Decimal("0"))
    credit: Mapped[Decimal] = mapped_column(Numeric(19, 4), nullable=False, default=Decimal("0"))

    # Relationships
    journal_entry: Mapped["JournalEntry"] = relationship("JournalEntry", back_populates="lines")
    account = relationship("Account")

