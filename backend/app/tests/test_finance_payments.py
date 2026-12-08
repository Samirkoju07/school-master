import asyncio
from decimal import Decimal
from types import SimpleNamespace
import uuid

import pytest
from fastapi import HTTPException

from app.engines.finance.schemas import (
    BulkInvoiceGenerateRequest,
    FeeStructureCreate,
    PaymentCreate,
)
from app.engines.finance.service import FinanceService


class PaymentSessionStub:
    def __init__(self, invoice):
        self.invoice = invoice
        self.added = []
        self.committed = False

    async def scalar(self, _query):
        return self.invoice

    def add(self, value):
        self.added.append(value)

    async def commit(self):
        self.committed = True


def test_record_payment_rejects_amount_over_balance_without_persisting():
    invoice = SimpleNamespace(
        id=uuid.uuid4(),
        total_amount=Decimal("100.00"),
        paid_amount=Decimal("80.00"),
    )
    db = PaymentSessionStub(invoice)

    with pytest.raises(HTTPException) as error:
        asyncio.run(
            FinanceService.record_payment(
                db,
                uuid.uuid4(),
                invoice.id,
                PaymentCreate(amount=Decimal("20.01"), payment_method="cash"),
            )
        )

    assert error.value.status_code == 400
    assert "remaining balance" in error.value.detail
    assert db.added == []
    assert not db.committed


def test_payment_create_defaults_payment_date_and_requires_positive_amount():
    payment = PaymentCreate(amount=Decimal("1.00"), payment_method="cash")

    assert payment.payment_date is not None
    with pytest.raises(ValueError):
        PaymentCreate(amount=Decimal("0.00"), payment_method="cash")


def test_bulk_invoice_request_accepts_category_and_class_in_json_body():
    class_id = uuid.uuid4()
    category_id = uuid.uuid4()
    request = BulkInvoiceGenerateRequest(
        class_id=class_id,
        category_id=category_id,
        title="Tuition",
        due_date="2026-12-31",
        academic_year="2026-2027",
    )

    assert request.class_id == class_id
    assert request.category_id == category_id
    assert request.due_date.isoformat() == "2026-12-31"


def test_fee_structure_requires_a_positive_amount():
    with pytest.raises(ValueError):
        FeeStructureCreate(
            class_id=uuid.uuid4(),
            category_id=uuid.uuid4(),
            amount=Decimal("0.00"),
            academic_year="2026-2027",
        )
