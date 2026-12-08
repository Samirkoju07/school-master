from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload
from sqlalchemy import case, func, and_
from typing import List, Optional, Tuple
from datetime import date, datetime, timezone
import uuid
from decimal import Decimal
from fastapi import HTTPException

from app.engines.finance.models import (
    FeeCategory, FeeStructure, Invoice, InvoiceItem, Payment,
    Account, FiscalPeriod, JournalEntry, JournalLine
)
from app.engines.finance.schemas import (
    FeeCategoryCreate, FeeStructureCreate, BulkInvoiceGenerateRequest,
    InvoiceCreate, InvoiceItemCreate, PaymentCreate,
    AccountCreate, AccountUpdate, FiscalPeriodCreate, JournalEntryCreate,
    JournalLineInput,
    TrialBalanceLine, TrialBalanceReport,
    IncomeStatementReport, BalanceSheetReport, FinancialStatementLine,
    GeneralLedgerLine, QuickExpenseRequest
)


class FinanceService:

    # ── Fee Categories ─────────────────────────────────────────────────────────

    @staticmethod
    async def create_fee_category(db: AsyncSession, tenant_id: uuid.UUID, data: FeeCategoryCreate) -> FeeCategory:
        category = FeeCategory(tenant_id=tenant_id, **data.model_dump())
        db.add(category)
        await db.commit()
        await db.refresh(category)
        return category

    @staticmethod
    async def list_fee_categories(db: AsyncSession, tenant_id: uuid.UUID) -> List[FeeCategory]:
        result = await db.execute(
            select(FeeCategory).where(FeeCategory.tenant_id == tenant_id).order_by(FeeCategory.name)
        )
        return list(result.scalars().all())

    @staticmethod
    async def get_fee_category(db: AsyncSession, tenant_id: uuid.UUID, category_id: uuid.UUID) -> Optional[FeeCategory]:
        result = await db.execute(
            select(FeeCategory).where(FeeCategory.id == category_id, FeeCategory.tenant_id == tenant_id)
        )
        return result.scalars().first()

    @staticmethod
    async def update_fee_category(db: AsyncSession, tenant_id: uuid.UUID, category_id: uuid.UUID, data: dict) -> Optional[FeeCategory]:
        category = await FinanceService.get_fee_category(db, tenant_id, category_id)
        if not category:
            return None
        for key, val in data.items():
            if val is not None:
                setattr(category, key, val)
        await db.commit()
        await db.refresh(category)
        return category

    # ── Fee Structures ─────────────────────────────────────────────────────────

    @staticmethod
    async def create_fee_structure(db: AsyncSession, tenant_id: uuid.UUID, data: FeeStructureCreate) -> FeeStructure:
        from app.engines.organization.models import Class

        class_exists = await db.scalar(
            select(Class.id).where(Class.id == data.class_id, Class.tenant_id == tenant_id)
        )
        if not class_exists:
            raise HTTPException(status_code=404, detail="Class not found")

        category_exists = await db.scalar(
            select(FeeCategory.id).where(
                FeeCategory.id == data.category_id,
                FeeCategory.tenant_id == tenant_id,
            )
        )
        if not category_exists:
            raise HTTPException(status_code=404, detail="Fee category not found")

        existing = await db.scalar(
            select(FeeStructure.id).where(
                FeeStructure.tenant_id == tenant_id,
                FeeStructure.class_id == data.class_id,
                FeeStructure.category_id == data.category_id,
                FeeStructure.academic_year == data.academic_year,
            )
        )
        if existing:
            raise HTTPException(
                status_code=409,
                detail="A fee structure already exists for this class, category, and academic year",
            )

        structure = FeeStructure(tenant_id=tenant_id, **data.model_dump())
        db.add(structure)
        await db.commit()
        await db.refresh(structure)
        return structure

    @staticmethod
    async def list_fee_structures(db: AsyncSession, tenant_id: uuid.UUID, class_id: Optional[uuid.UUID] = None, academic_year: Optional[str] = None) -> List[FeeStructure]:
        query = select(FeeStructure).where(FeeStructure.tenant_id == tenant_id)
        if class_id:
            query = query.where(FeeStructure.class_id == class_id)
        if academic_year:
            query = query.where(FeeStructure.academic_year == academic_year)
        result = await db.execute(query)
        return list(result.scalars().all())

    # ── Invoices ───────────────────────────────────────────────────────────────

    @staticmethod
    async def create_invoice(db: AsyncSession, tenant_id: uuid.UUID, data: InvoiceCreate) -> Invoice:
        total = sum(item.amount for item in data.items)
        invoice = Invoice(
            tenant_id=tenant_id,
            student_id=data.student_id,
            title=data.title,
            total_amount=total,
            paid_amount=Decimal("0.00"),
            status="pending",
            due_date=data.due_date,
            academic_year=data.academic_year,
        )
        db.add(invoice)
        await db.flush()  # get the invoice ID

        for item_data in data.items:
            item = InvoiceItem(invoice_id=invoice.id, **item_data.model_dump())
            db.add(item)

        await db.commit()
        await db.refresh(invoice)
        # reload with relationships
        result = await db.execute(
            select(Invoice)
            .options(selectinload(Invoice.items), selectinload(Invoice.student))
            .where(Invoice.id == invoice.id)
        )
        return result.scalars().first()

    @staticmethod
    async def bulk_generate_invoices(
        db: AsyncSession,
        tenant_id: uuid.UUID,
        data: BulkInvoiceGenerateRequest,
    ) -> dict:
        """Generate one category invoice for each active student in the class's current session."""
        from app.engines.organization.models import Class, Student, StudentEnrollment

        class_record = await db.scalar(
            select(Class).where(
                Class.id == data.class_id,
                Class.tenant_id == tenant_id,
            )
        )
        if not class_record:
            raise HTTPException(status_code=404, detail="Class not found")

        students_result = await db.scalars(
            select(Student)
            .join(StudentEnrollment, StudentEnrollment.student_id == Student.id)
            .where(
                StudentEnrollment.class_id == data.class_id,
                StudentEnrollment.academic_session_id == class_record.academic_session_id,
                StudentEnrollment.tenant_id == tenant_id,
                Student.tenant_id == tenant_id,
                Student.is_active.is_(True),
            )
        )
        students = list(students_result.all())
        if not students:
            raise HTTPException(
                status_code=400,
                detail="No active students are enrolled in this class's current academic session",
            )

        structures_result = await db.execute(
            select(FeeStructure).options(selectinload(FeeStructure.category)).where(
                FeeStructure.class_id == data.class_id,
                FeeStructure.category_id == data.category_id,
                FeeStructure.academic_year == data.academic_year,
                FeeStructure.tenant_id == tenant_id,
            )
        )
        structures = list(structures_result.scalars().all())

        if not structures:
            raise HTTPException(
                status_code=400,
                detail="No fee structure is configured for this class, category, and academic year",
            )

        student_ids = [student.id for student in students]
        existing_student_ids = set(
            (
                await db.scalars(
                    select(Invoice.student_id)
                    .join(InvoiceItem, InvoiceItem.invoice_id == Invoice.id)
                    .where(
                        Invoice.tenant_id == tenant_id,
                        Invoice.student_id.in_(student_ids),
                        Invoice.academic_year == data.academic_year,
                        Invoice.title == data.title,
                        Invoice.due_date == data.due_date,
                        InvoiceItem.category_id == data.category_id,
                    )
                    .distinct()
                )
            ).all()
        )

        count = 0
        skipped = 0
        for student in students:
            if student.id in existing_student_ids:
                skipped += 1
                continue

            total = sum((structure.amount for structure in structures), Decimal("0.00"))
            invoice = Invoice(
                tenant_id=tenant_id,
                student_id=student.id,
                title=data.title,
                total_amount=total,
                paid_amount=Decimal("0.00"),
                status="pending",
                due_date=data.due_date,
                academic_year=data.academic_year,
            )
            db.add(invoice)
            await db.flush()

            for structure in structures:
                item = InvoiceItem(
                    invoice_id=invoice.id,
                    category_id=structure.category_id,
                    amount=structure.amount,
                    description=structure.category.name if structure.category else None,
                )
                db.add(item)
            count += 1

        if count:
            await db.commit()
        return {
            "status": "success",
            "invoices_generated": count,
            "duplicates_skipped": skipped,
            "students_found": len(students),
        }

    @staticmethod
    async def list_invoices(db: AsyncSession, tenant_id: uuid.UUID, student_id: Optional[uuid.UUID] = None, status: Optional[str] = None, skip: int = 0, limit: int = 50) -> List[Invoice]:
        query = (
            select(Invoice)
            .options(selectinload(Invoice.items), selectinload(Invoice.student))
            .where(Invoice.tenant_id == tenant_id)
            .order_by(Invoice.created_at.desc())
        )
        if student_id:
            query = query.where(Invoice.student_id == student_id)
        if status:
            query = query.where(Invoice.status == status)
        query = query.offset(skip).limit(limit)
        result = await db.execute(query)
        return list(result.scalars().all())

    @staticmethod
    async def get_invoice(db: AsyncSession, tenant_id: uuid.UUID, invoice_id: uuid.UUID) -> Optional[Invoice]:
        result = await db.execute(
            select(Invoice)
            .options(
                selectinload(Invoice.items),
                selectinload(Invoice.payments),
                selectinload(Invoice.student),
            )
            .where(Invoice.id == invoice_id, Invoice.tenant_id == tenant_id)
        )
        return result.scalars().first()

    # ── Payments ───────────────────────────────────────────────────────────────

    @staticmethod
    async def record_payment(
        db: AsyncSession,
        tenant_id: uuid.UUID,
        invoice_id: uuid.UUID,
        data: PaymentCreate,
    ) -> Payment:
        invoice = await db.scalar(
            select(Invoice)
            .where(Invoice.id == invoice_id, Invoice.tenant_id == tenant_id)
            .with_for_update()
        )
        if not invoice:
            raise HTTPException(status_code=404, detail="Invoice not found")

        remaining = invoice.total_amount - (invoice.paid_amount or Decimal("0.00"))
        if remaining <= Decimal("0.00"):
            raise HTTPException(status_code=400, detail="Invoice is already fully paid")
        if data.amount > remaining:
            raise HTTPException(
                status_code=400,
                detail=f"Payment exceeds the remaining balance of {remaining:.2f}",
            )

        payment = Payment(
            tenant_id=tenant_id,
            invoice_id=invoice_id,
            amount=data.amount,
            payment_method=data.payment_method,
            reference_number=data.reference_number,
            payment_date=data.payment_date,
            status="completed",
        )
        db.add(payment)

        # Update the invoice paid_amount and status
        new_paid = (invoice.paid_amount or Decimal("0.00")) + data.amount
        invoice.paid_amount = new_paid
        if new_paid >= invoice.total_amount:
            invoice.status = "paid"
        elif new_paid > Decimal("0.00"):
            invoice.status = "partial"

        await db.commit()
        await db.refresh(payment)
        return payment

    @staticmethod
    async def list_payments(db: AsyncSession, tenant_id: uuid.UUID, invoice_id: uuid.UUID) -> List[Payment]:
        result = await db.execute(
            select(Payment).where(Payment.invoice_id == invoice_id, Payment.tenant_id == tenant_id).order_by(Payment.payment_date.desc())
        )
        return list(result.scalars().all())

    # ── Revenue Report ─────────────────────────────────────────────────────────

    @staticmethod
    async def get_revenue_summary(db: AsyncSession, tenant_id: uuid.UUID, academic_year: Optional[str] = None) -> dict:
        query = select(
            func.sum(Invoice.total_amount).label("total_billed"),
            func.sum(Invoice.paid_amount).label("total_collected"),
            func.sum(
                case(
                    (
                        and_(
                            Invoice.due_date < date.today(),
                            Invoice.paid_amount < Invoice.total_amount,
                        ),
                        Invoice.total_amount - Invoice.paid_amount,
                    ),
                    else_=0,
                )
            ).label("total_overdue"),
            func.count(Invoice.id).label("invoice_count"),
        ).where(Invoice.tenant_id == tenant_id)

        if academic_year:
            query = query.where(Invoice.academic_year == academic_year)

        result = await db.execute(query)
        row = result.first()

        total_billed = float(row.total_billed or 0)
        total_collected = float(row.total_collected or 0)
        total_overdue = float(row.total_overdue or 0)
        return {
            "total_billed": total_billed,
            "total_collected": total_collected,
            "total_outstanding": round(total_billed - total_collected, 2),
            "total_overdue": round(total_overdue, 2),
            "invoice_count": row.invoice_count or 0,
            "collection_rate": round((total_collected / total_billed * 100) if total_billed > 0 else 0, 1),
        }

    # ── Chart of Accounts ──────────────────────────────────────────────────────

    @staticmethod
    async def auto_provision_coa(db: AsyncSession, tenant_id: uuid.UUID) -> dict:
        """Seed standard school chart of accounts in Nepali and English."""
        standard_coa = [
            # Assets (1000s)
            {"code": "1010", "name": "Cash in Hand (नगद मौज्दात)", "account_type": "asset"},
            {"code": "1020", "name": "Bank Current Account (बैंक चल्ती खाता)", "account_type": "asset"},
            {"code": "1030", "name": "Bank Savings Account (बैंक बचत खाता)", "account_type": "asset"},
            {"code": "1100", "name": "Accounts Receivable - Student Fees (विद्यार्थी शुल्क बक्यौता)", "account_type": "asset"},
            {"code": "1200", "name": "Staff Salary Advances (कर्मचारी पेश्की)", "account_type": "asset"},
            {"code": "1300", "name": "Inventory & Supplies Stock (स्टक तथा जिन्सी)", "account_type": "asset"},
            {"code": "1400", "name": "Prepaid Expenses & Rent (अग्रिम भुक्तानी खर्च)", "account_type": "asset"},
            {"code": "1500", "name": "Furniture & Fixtures (फर्निचर तथा फिक्स्चर्स)", "account_type": "asset"},
            {"code": "1510", "name": "Computer & Lab Equipment (कम्प्युटर तथा ल्याब उपकरण)", "account_type": "asset"},
            {"code": "1520", "name": "School Vehicles & Buses (विद्यालय सवारी साधन)", "account_type": "asset"},
            {"code": "1530", "name": "Library Books (पुस्तकालय पुस्तक)", "account_type": "asset"},
            
            # Liabilities (2000s)
            {"code": "2010", "name": "Accounts Payable - Suppliers (साहु भुक्तानी दायित्व)", "account_type": "liability"},
            {"code": "2020", "name": "Staff Salary Payable (तलब भुक्तानी दायित्व)", "account_type": "liability"},
            {"code": "2030", "name": "Student Security Deposit / Caution Money (धरौटी रकम)", "account_type": "liability"},
            {"code": "2040", "name": "Advance Fee Received (अग्रिम शुल्क भुक्तानी)", "account_type": "liability"},
            {"code": "2050", "name": "TDS Withholding Tax Payable (TDS कर दायित्व)", "account_type": "liability"},
            {"code": "2060", "name": "Social Security Fund (SSF) Payable (सामाजिक सुरक्षा कोष)", "account_type": "liability"},
            {"code": "2070", "name": "Provident Fund (PF) Payable (कर्मचारी सञ्चय कोष)", "account_type": "liability"},

            # Equity (3000s)
            {"code": "3010", "name": "School Trust Capital & Equity (संस्थागत पुँजी)", "account_type": "equity"},
            {"code": "3020", "name": "Retained Earnings / Surplus (सञ्चित नाफा / नोक्सान)", "account_type": "equity"},

            # Income (4000s)
            {"code": "4010", "name": "Monthly Tuition Fee Income (मासिक पढाइ शुल्क आम्दानी)", "account_type": "income"},
            {"code": "4020", "name": "Admission & Registration Fee Income (भर्ना शुल्क)", "account_type": "income"},
            {"code": "4030", "name": "Annual Service Charge Income (वार्षिक शुल्क)", "account_type": "income"},
            {"code": "4040", "name": "Examination Fee Income (परीक्षा शुल्क)", "account_type": "income"},
            {"code": "4050", "name": "Transportation & Bus Fee Income (यातायात शुल्क)", "account_type": "income"},
            {"code": "4060", "name": "Hostel & Boarding Fee Income (छात्रावास शुल्क)", "account_type": "income"},
            {"code": "4070", "name": "Canteen & Meal Income (क्यान्टिन आम्दानी)", "account_type": "income"},
            {"code": "4080", "name": "Computer & Science Lab Fee (कम्प्युटर/विज्ञान ल्याब शुल्क)", "account_type": "income"},
            {"code": "4090", "name": "Extracurricular & Sports Fee (अतिरिक्त क्रियाकलाप शुल्क)", "account_type": "income"},
            {"code": "4100", "name": "Book & Uniform Sales Income (पुस्तक तथा पोशाक बिक्री)", "account_type": "income"},
            {"code": "4900", "name": "Other Miscellaneous Income (अन्य विविध आम्दानी)", "account_type": "income"},

            # Expenses (5000s)
            {"code": "5010", "name": "Teachers Salary Expense (शिक्षक तलब खर्च)", "account_type": "expense"},
            {"code": "5020", "name": "Administrative Staff Salary (कर्मचारी तलब खर्च)", "account_type": "expense"},
            {"code": "5030", "name": "Employer SSF Contribution (रोजगारदाता SSF योगदान)", "account_type": "expense"},
            {"code": "5040", "name": "Staff Festival Bonus & Dashain Allowance (चाडपर्व भत्ता)", "account_type": "expense"},
            {"code": "5110", "name": "School Building Rent (घरभाडा खर्च)", "account_type": "expense"},
            {"code": "5120", "name": "Electricity & Water Charges (विद्युत तथा खानेपानी खर्च)", "account_type": "expense"},
            {"code": "5130", "name": "Internet & Communication (इन्टरनेट तथा फोन खर्च)", "account_type": "expense"},
            {"code": "5140", "name": "Vehicle Fuel & Maintenance (गाडी इन्धन तथा मर्मत)", "account_type": "expense"},
            {"code": "5150", "name": "Printing & Examination Paper (परीक्षा तथा छपाइ खर्च)", "account_type": "expense"},
            {"code": "5160", "name": "Teaching Materials & Supplies (शैक्षिक सामग्री खर्च)", "account_type": "expense"},
            {"code": "5170", "name": "Office Stationery & Supplies (स्टेशनरी खर्च)", "account_type": "expense"},
            {"code": "5180", "name": "Hospitality & Meeting Expense (अतिथि सत्कार खर्च)", "account_type": "expense"},
            {"code": "5190", "name": "Sports & Cultural Event Expenses (खेलकुद तथा कार्यक्रम खर्च)", "account_type": "expense"},
            {"code": "5200", "name": "Repairs & Maintenance (मर्मत सम्भार खर्च)", "account_type": "expense"},
            {"code": "5210", "name": "Audit & Legal Fee (लेखापरीक्षण तथा कानुनी शुल्क)", "account_type": "expense"},
            {"code": "5220", "name": "Advertisement & Publicity (प्रचारप्रसार खर्च)", "account_type": "expense"},
            {"code": "5300", "name": "Bank Charges & Commission (बैंक कमिसन तथा शुल्क)", "account_type": "expense"},
            {"code": "5400", "name": "Depreciation Expense (ह्रासकट्टी खर्च)", "account_type": "expense"},
        ]
        created = 0
        for item in standard_coa:
            exists = await db.scalar(
                select(Account.id).where(Account.tenant_id == tenant_id, Account.code == item["code"])
            )
            if not exists:
                db.add(Account(tenant_id=tenant_id, **item))
                created += 1
        await db.commit()
        return {"created": created, "total_templates": len(standard_coa)}

    @staticmethod
    async def list_accounts(db: AsyncSession, tenant_id: uuid.UUID) -> List[Account]:
        result = await db.execute(
            select(Account).where(Account.tenant_id == tenant_id).order_by(Account.code)
        )
        return list(result.scalars().all())

    @staticmethod
    async def create_account(db: AsyncSession, tenant_id: uuid.UUID, data: AccountCreate) -> Account:
        exists = await db.scalar(
            select(Account.id).where(Account.tenant_id == tenant_id, Account.code == data.code)
        )
        if exists:
            raise HTTPException(status_code=400, detail=f"Account code {data.code} already exists.")
        account = Account(tenant_id=tenant_id, **data.model_dump())
        db.add(account)
        await db.commit()
        await db.refresh(account)
        return account

    @staticmethod
    async def update_account(db: AsyncSession, tenant_id: uuid.UUID, account_id: uuid.UUID, data: AccountUpdate) -> Account:
        account = await db.scalar(
            select(Account).where(Account.id == account_id, Account.tenant_id == tenant_id)
        )
        if not account:
            raise HTTPException(status_code=404, detail="Account not found.")
        for key, val in data.model_dump(exclude_unset=True).items():
            setattr(account, key, val)
        await db.commit()
        await db.refresh(account)
        return account

    @staticmethod
    async def delete_account(db: AsyncSession, tenant_id: uuid.UUID, account_id: uuid.UUID) -> None:
        account = await db.scalar(
            select(Account).where(Account.id == account_id, Account.tenant_id == tenant_id)
        )
        if not account:
            raise HTTPException(status_code=404, detail="Account not found.")
        has_lines = await db.scalar(
            select(JournalLine.id).where(JournalLine.account_id == account_id).limit(1)
        )
        if has_lines:
            raise HTTPException(status_code=400, detail="Cannot delete an account with existing journal transactions.")
        await db.delete(account)
        await db.commit()

    # ── Fiscal Periods ────────────────────────────────────────────────────────

    @staticmethod
    async def list_fiscal_periods(db: AsyncSession, tenant_id: uuid.UUID) -> List[FiscalPeriod]:
        result = await db.execute(
            select(FiscalPeriod).where(FiscalPeriod.tenant_id == tenant_id).order_by(FiscalPeriod.start_date.desc())
        )
        return list(result.scalars().all())

    @staticmethod
    async def create_fiscal_period(db: AsyncSession, tenant_id: uuid.UUID, data: FiscalPeriodCreate) -> FiscalPeriod:
        period = FiscalPeriod(tenant_id=tenant_id, **data.model_dump())
        db.add(period)
        await db.commit()
        await db.refresh(period)
        return period

    @staticmethod
    async def close_fiscal_period(db: AsyncSession, tenant_id: uuid.UUID, period_id: uuid.UUID, user_id: uuid.UUID) -> FiscalPeriod:
        period = await db.scalar(
            select(FiscalPeriod).where(FiscalPeriod.id == period_id, FiscalPeriod.tenant_id == tenant_id)
        )
        if not period:
            raise HTTPException(status_code=404, detail="Fiscal period not found.")
        period.status = "closed"
        period.closed_at = datetime.now(timezone.utc)
        period.closed_by_user_id = user_id
        await db.commit()
        await db.refresh(period)
        return period

    # ── Journal Entries & Posting ──────────────────────────────────────────────

    @staticmethod
    async def create_journal_entry(
        db: AsyncSession,
        tenant_id: uuid.UUID,
        user_id: uuid.UUID,
        data: JournalEntryCreate,
        commit: bool = True,
    ) -> JournalEntry:
        # Validate balance: total debits must equal total credits
        total_debit = sum((line.debit for line in data.lines), Decimal("0"))
        total_credit = sum((line.credit for line in data.lines), Decimal("0"))
        if total_debit != total_credit or total_debit <= Decimal("0"):
            raise HTTPException(status_code=400, detail=f"Unbalanced journal entry: Debits ({total_debit}) != Credits ({total_credit}).")

        # Validate fiscal period
        period = await db.scalar(
            select(FiscalPeriod).where(FiscalPeriod.id == data.fiscal_period_id, FiscalPeriod.tenant_id == tenant_id)
        )
        if not period or period.status != "open":
            raise HTTPException(status_code=400, detail="Fiscal period must be active and open.")

        entry = JournalEntry(
            tenant_id=tenant_id,
            fiscal_period_id=data.fiscal_period_id,
            entry_number=data.entry_number,
            effective_date=data.effective_date,
            description=data.description,
            status="draft",
        )
        db.add(entry)
        await db.flush()

        for line in data.lines:
            db.add(JournalLine(
                journal_entry_id=entry.id,
                account_id=line.account_id,
                debit=line.debit,
                credit=line.credit,
                description=line.description,
            ))

        if commit:
            await db.commit()
        return await FinanceService.get_journal_entry(db, tenant_id, entry.id)

    @staticmethod
    async def post_journal_entry(
        db: AsyncSession,
        tenant_id: uuid.UUID,
        user_id: uuid.UUID,
        journal_id: uuid.UUID,
        commit: bool = True,
    ) -> JournalEntry:
        entry = await db.scalar(
            select(JournalEntry).where(JournalEntry.id == journal_id, JournalEntry.tenant_id == tenant_id)
        )
        if not entry:
            raise HTTPException(status_code=404, detail="Journal entry not found.")
        if entry.status == "posted":
            raise HTTPException(status_code=400, detail="Journal entry is already posted.")

        entry.status = "posted"
        entry.posted_at = datetime.now(timezone.utc)
        entry.posted_by_user_id = user_id
        if commit:
            await db.commit()
        return await FinanceService.get_journal_entry(db, tenant_id, entry.id)

    @staticmethod
    async def list_journal_entries(db: AsyncSession, tenant_id: uuid.UUID, limit: int = 50, offset: int = 0) -> List[JournalEntry]:
        result = await db.execute(
            select(JournalEntry)
            .options(selectinload(JournalEntry.lines))
            .where(JournalEntry.tenant_id == tenant_id)
            .order_by(JournalEntry.effective_date.desc(), JournalEntry.created_at.desc())
            .offset(offset).limit(limit)
        )
        return list(result.scalars().all())

    @staticmethod
    async def get_journal_entry(db: AsyncSession, tenant_id: uuid.UUID, journal_id: uuid.UUID) -> Optional[JournalEntry]:
        result = await db.execute(
            select(JournalEntry)
            .options(selectinload(JournalEntry.lines))
            .where(JournalEntry.id == journal_id, JournalEntry.tenant_id == tenant_id)
        )
        return result.scalars().first()

    # ── Financial Reports ──────────────────────────────────────────────────────

    @staticmethod
    async def get_trial_balance(db: AsyncSession, tenant_id: uuid.UUID, as_of_date: date) -> TrialBalanceReport:
        statement = (
            select(
                Account,
                func.coalesce(func.sum(JournalLine.debit), Decimal("0")).label("total_debit"),
                func.coalesce(func.sum(JournalLine.credit), Decimal("0")).label("total_credit"),
            )
            .join(JournalLine, JournalLine.account_id == Account.id)
            .join(JournalEntry, JournalEntry.id == JournalLine.journal_entry_id)
            .where(
                JournalEntry.tenant_id == tenant_id,
                JournalEntry.status == "posted",
                JournalEntry.effective_date <= as_of_date,
            )
            .group_by(Account.id)
            .order_by(Account.code)
        )
        rows = (await db.execute(statement)).all()
        lines = []
        tot_debit = Decimal("0")
        tot_credit = Decimal("0")
        for acc, d, c in rows:
            net = d - c
            if acc.account_type in ("asset", "expense"):
                rep_debit = net if net > 0 else Decimal("0")
                rep_credit = -net if net < 0 else Decimal("0")
            else:
                rep_credit = -net if -net > 0 else Decimal("0")
                rep_debit = net if -net < 0 else Decimal("0")

            tot_debit += rep_debit
            tot_credit += rep_credit
            lines.append(TrialBalanceLine(
                account_id=acc.id,
                account_code=acc.code,
                account_name=acc.name,
                account_type=acc.account_type,
                debit=rep_debit,
                credit=rep_credit,
            ))
        return TrialBalanceReport(as_of_date=as_of_date, lines=lines, total_debit=tot_debit, total_credit=tot_credit)

    @staticmethod
    async def get_income_statement(db: AsyncSession, tenant_id: uuid.UUID, start_date: date, end_date: date) -> IncomeStatementReport:
        statement = (
            select(
                Account,
                func.coalesce(func.sum(JournalLine.debit), Decimal("0")).label("debits"),
                func.coalesce(func.sum(JournalLine.credit), Decimal("0")).label("credits"),
            )
            .join(JournalLine, JournalLine.account_id == Account.id)
            .join(JournalEntry, JournalEntry.id == JournalLine.journal_entry_id)
            .where(
                JournalEntry.tenant_id == tenant_id,
                JournalEntry.status == "posted",
                JournalEntry.effective_date >= start_date,
                JournalEntry.effective_date <= end_date,
                Account.account_type.in_(["income", "expense"]),
            )
            .group_by(Account.id)
            .order_by(Account.code)
        )
        rows = (await db.execute(statement)).all()
        income_lines = []
        expense_lines = []
        for acc, d, c in rows:
            if acc.account_type == "income":
                amt = c - d
                if amt != Decimal("0"):
                    income_lines.append(FinancialStatementLine(account_id=acc.id, account_code=acc.code, account_name=acc.name, amount=amt))
            elif acc.account_type == "expense":
                amt = d - c
                if amt != Decimal("0"):
                    expense_lines.append(FinancialStatementLine(account_id=acc.id, account_code=acc.code, account_name=acc.name, amount=amt))

        tot_income = sum((l.amount for l in income_lines), Decimal("0"))
        tot_expense = sum((l.amount for l in expense_lines), Decimal("0"))
        return IncomeStatementReport(
            start_date=start_date, end_date=end_date,
            income=income_lines, expenses=expense_lines,
            total_income=tot_income, total_expenses=tot_expense,
            net_surplus=tot_income - tot_expense,
        )

    @staticmethod
    async def get_balance_sheet(db: AsyncSession, tenant_id: uuid.UUID, as_of_date: date) -> BalanceSheetReport:
        statement = (
            select(
                Account,
                func.coalesce(func.sum(JournalLine.debit), Decimal("0")).label("debits"),
                func.coalesce(func.sum(JournalLine.credit), Decimal("0")).label("credits"),
            )
            .join(JournalLine, JournalLine.account_id == Account.id)
            .join(JournalEntry, JournalEntry.id == JournalLine.journal_entry_id)
            .where(
                JournalEntry.tenant_id == tenant_id,
                JournalEntry.status == "posted",
                JournalEntry.effective_date <= as_of_date,
            )
            .group_by(Account.id)
            .order_by(Account.code)
        )
        rows = (await db.execute(statement)).all()
        assets = []
        liabs = []
        equities = []
        tot_inc = Decimal("0")
        tot_exp = Decimal("0")

        for acc, d, c in rows:
            if acc.account_type == "asset":
                assets.append(FinancialStatementLine(account_id=acc.id, account_code=acc.code, account_name=acc.name, amount=d - c))
            elif acc.account_type == "liability":
                liabs.append(FinancialStatementLine(account_id=acc.id, account_code=acc.code, account_name=acc.name, amount=c - d))
            elif acc.account_type == "equity":
                equities.append(FinancialStatementLine(account_id=acc.id, account_code=acc.code, account_name=acc.name, amount=c - d))
            elif acc.account_type == "income":
                tot_inc += (c - d)
            elif acc.account_type == "expense":
                tot_exp += (d - c)

        surplus = tot_inc - tot_exp
        return BalanceSheetReport(
            as_of_date=as_of_date,
            assets=assets, liabilities=liabs, equity=equities,
            total_assets=sum((a.amount for a in assets), Decimal("0")),
            total_liabilities=sum((l.amount for l in liabs), Decimal("0")),
            total_equity=sum((e.amount for e in equities), Decimal("0")),
            current_period_surplus=surplus,
        )

    # ── Quick Expense Entry ────────────────────────────────────────────────────

    @staticmethod
    async def record_quick_expense(
        db: AsyncSession, tenant_id: uuid.UUID, user_id: uuid.UUID, data: QuickExpenseRequest
    ) -> JournalEntry:
        """Records an expense transaction with balanced double-entry (Debit Expense, Credit Cash/Bank)."""
        import secrets
        entry_number = f"EXP-{data.effective_date.strftime('%Y%m')}-{secrets.token_hex(3).upper()}"
        journal_data = JournalEntryCreate(
            fiscal_period_id=data.fiscal_period_id,
            entry_number=entry_number,
            effective_date=data.effective_date,
            description=f"{data.description} ({data.payee_name})" if data.payee_name else data.description,
            lines=[
                JournalLineInput(account_id=data.expense_account_id, debit=data.amount, credit=Decimal("0"), description=data.description),
                JournalLineInput(account_id=data.payment_account_id, debit=Decimal("0"), credit=data.amount, description=f"Paid for {data.description}"),
            ]
        )
        entry = await FinanceService.create_journal_entry(db, tenant_id, user_id, journal_data)
        return await FinanceService.post_journal_entry(db, tenant_id, user_id, entry.id)

