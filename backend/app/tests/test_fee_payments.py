import asyncio
from datetime import date
from decimal import Decimal
from types import SimpleNamespace
import uuid

import pytest
from fastapi import HTTPException

from app.engines.fees.schemas import FeePaymentCreate
from app.engines.fees.service import FeesService
from app.engines.finance.service import FinanceService


class PaymentSessionStub:
    def __init__(self, values):
        self.values = list(values)
        self.added = []
        self.committed = False
        self.commit_count = 0
        self.flush_count = 0

    async def scalar(self, _query):
        return self.values.pop(0)

    def add(self, value):
        self.added.append(value)

    async def flush(self):
        self.flush_count += 1

    async def commit(self):
        self.committed = True
        self.commit_count += 1

    async def rollback(self):
        return None

    async def refresh(self, _value):
        return None


def payment_request(**overrides):
    values = {
        "invoice_id": uuid.uuid4(),
        "deposit_account_id": uuid.uuid4(),
        "received_date": date(2026, 12, 1),
        "amount": Decimal("25.00"),
        "payment_method": "cash",
        "idempotency_key": "payment-001",
    }
    values.update(overrides)
    return FeePaymentCreate(**values)


def test_fee_payment_requires_positive_money_and_manual_method():
    with pytest.raises(ValueError):
        payment_request(amount=Decimal("0"))

    with pytest.raises(ValueError, match="gateway payments require verified confirmation"):
        payment_request(payment_method="esewa")

    payment = payment_request(payment_method="Bank Transfer")
    assert payment.payment_method == "bank_transfer"


def test_fee_payment_rejects_blank_transaction_reference():
    with pytest.raises(ValueError):
        payment_request(transaction_reference="  ")


@pytest.mark.parametrize(
    ("paid_before", "amount", "paid_after", "expected_status"),
    [
        (Decimal("20.00"), Decimal("25.00"), Decimal("45.00"), "partially_paid"),
        (Decimal("75.00"), Decimal("25.00"), Decimal("100.00"), "paid"),
    ],
)
def test_payment_updates_invoice_and_posts_ledger_atomically(
    monkeypatch, paid_before, amount, paid_after, expected_status
):
    invoice = SimpleNamespace(
        id=uuid.uuid4(),
        invoice_number="INV-001",
        receivable_account_id=uuid.uuid4(),
        total_amount=Decimal("100.00"),
        paid_amount=paid_before,
        status="partially_paid",
    )
    user_id = uuid.uuid4()
    journal_id = uuid.uuid4()
    db = PaymentSessionStub(
        [
            None,
            invoice,
            None,
            SimpleNamespace(id=uuid.uuid4()),
            SimpleNamespace(id=uuid.uuid4()),
            None,
        ]
    )
    journal_calls = []

    async def create_journal_entry(
        _db, _tenant_id, _user_id, _data, commit=True
    ):
        journal_calls.append(("create", commit))
        return SimpleNamespace(id=journal_id)

    async def post_journal_entry(
        _db, _tenant_id, _user_id, _journal_id, commit=True
    ):
        journal_calls.append(("post", commit))

    monkeypatch.setattr(
        FinanceService, "create_journal_entry", create_journal_entry
    )
    monkeypatch.setattr(FinanceService, "post_journal_entry", post_journal_entry)
    data = payment_request(
        amount=amount, transaction_reference="BANK-REF-001"
    )

    payment = asyncio.run(
        FeesService.record_payment(db, uuid.uuid4(), user_id, data)
    )

    assert invoice.paid_amount == paid_after
    assert invoice.status == expected_status
    assert payment.amount == amount
    assert payment.transaction_reference == "BANK-REF-001"
    assert payment.created_by == user_id
    assert payment.journal_entry_id == journal_id
    assert journal_calls == [("create", False), ("post", False)]
    assert db.committed
    assert db.commit_count == 1


def test_payment_replay_is_idempotent_but_rejects_a_different_payload():
    data = payment_request()
    existing = SimpleNamespace(
        invoice_id=data.invoice_id,
        deposit_account_id=data.deposit_account_id,
        received_date=data.received_date,
        amount=data.amount,
        payment_method=data.payment_method,
        transaction_reference="REC-202612-ABC123",
    )
    db = PaymentSessionStub([existing])

    assert asyncio.run(
        FeesService.record_payment(db, uuid.uuid4(), uuid.uuid4(), data)
    ) is existing
    assert not db.added
    assert not db.committed

    conflicting_data = payment_request(
        invoice_id=data.invoice_id,
        deposit_account_id=data.deposit_account_id,
        received_date=data.received_date,
        amount=Decimal("30.00"),
        payment_method=data.payment_method,
        idempotency_key="payment-001",
    )
    with pytest.raises(HTTPException) as error:
        asyncio.run(
            FeesService.record_payment(
                PaymentSessionStub([existing]),
                uuid.uuid4(),
                uuid.uuid4(),
                conflicting_data,
            )
        )

    assert error.value.status_code == 409


def test_payment_rejects_amount_over_invoice_balance_without_writing():
    data = payment_request(amount=Decimal("20.01"))
    invoice = SimpleNamespace(
        id=data.invoice_id,
        total_amount=Decimal("100.00"),
        paid_amount=Decimal("80.00"),
        status="partially_paid",
    )
    db = PaymentSessionStub([None, invoice, None])

    with pytest.raises(HTTPException) as error:
        asyncio.run(
            FeesService.record_payment(db, uuid.uuid4(), uuid.uuid4(), data)
        )

    assert error.value.status_code == 400
    assert "remaining balance" in error.value.detail
    assert not db.added
    assert not db.committed


def test_payment_requires_an_open_fiscal_period_before_writing():
    data = payment_request()
    invoice = SimpleNamespace(
        id=data.invoice_id,
        total_amount=Decimal("100.00"),
        paid_amount=Decimal("0"),
        status="issued",
    )
    db = PaymentSessionStub(
        [None, invoice, None, SimpleNamespace(id=uuid.uuid4()), None]
    )

    with pytest.raises(HTTPException) as error:
        asyncio.run(
            FeesService.record_payment(db, uuid.uuid4(), uuid.uuid4(), data)
        )

    assert error.value.status_code == 400
    assert "open fiscal period" in error.value.detail
    assert not db.added
    assert not db.committed
