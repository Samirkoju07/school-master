import asyncio
from datetime import date
from decimal import Decimal
from types import SimpleNamespace
import uuid

import pytest
from fastapi import HTTPException

from app.engines.fees.schemas import (
    FeeConcessionCreate,
    FeeStructureCreate,
    FeeTypeCreate,
    StudentFeeAssignmentCreate,
)
from app.engines.fees.service import FeesService, calculate_billing_period
from app.engines.tenant.models import Tenant


class ScalarSequenceStub:
    def __init__(self, values):
        self.values = list(values)
        self.added = []
        self.committed = False

    async def scalar(self, _query):
        return self.values.pop(0)

    def add(self, value):
        self.added.append(value)

    async def commit(self):
        self.committed = True

    async def refresh(self, _value):
        return None


def test_fee_type_code_is_normalized_and_rejects_blank_values():
    fee_type = FeeTypeCreate(
        code="  tuition ",
        name="Tuition",
        income_account_id=uuid.uuid4(),
    )

    assert fee_type.code == "TUITION"
    with pytest.raises(ValueError):
        FeeTypeCreate(code="   ", name="Tuition", income_account_id=uuid.uuid4())


def test_fee_structure_requires_positive_amount_and_valid_effective_range():
    required = {
        "academic_session_id": uuid.uuid4(),
        "class_id": uuid.uuid4(),
        "fee_type_id": uuid.uuid4(),
    }

    with pytest.raises(ValueError):
        FeeStructureCreate(**required, amount=Decimal("0"))

    with pytest.raises(ValueError):
        FeeStructureCreate(
            **required,
            amount=Decimal("100"),
            effective_from=date(2026, 8, 1),
            effective_until=date(2026, 7, 31),
        )


def test_fee_type_creation_rejects_invalid_income_account_without_writing():
    db = ScalarSequenceStub([None, None])
    fee_type = FeeTypeCreate(
        code="TUITION",
        name="Tuition",
        income_account_id=uuid.uuid4(),
    )

    with pytest.raises(HTTPException) as error:
        asyncio.run(FeesService.create_fee_type(db, uuid.uuid4(), fee_type))

    assert error.value.status_code == 400
    assert db.added == []
    assert not db.committed


def test_fee_structure_rejects_an_overlapping_effective_period():
    db = ScalarSequenceStub([uuid.uuid4()])

    with pytest.raises(HTTPException) as error:
        asyncio.run(
            FeesService._ensure_no_overlapping_structure(
                db,
                uuid.uuid4(),
                uuid.uuid4(),
                uuid.uuid4(),
                uuid.uuid4(),
                date(2026, 8, 1),
                date(2026, 12, 31),
            )
        )

    assert error.value.status_code == 409


def test_student_assignment_requires_positive_amount_and_valid_dates():
    required = {
        "student_id": uuid.uuid4(),
        "academic_session_id": uuid.uuid4(),
        "fee_type_id": uuid.uuid4(),
    }

    with pytest.raises(ValueError):
        StudentFeeAssignmentCreate(**required, amount=Decimal("-1"))

    with pytest.raises(ValueError):
        StudentFeeAssignmentCreate(
            **required,
            amount=Decimal("100"),
            effective_from=date(2026, 8, 1),
            effective_until=date(2026, 7, 31),
        )


def test_concession_percentage_is_capped_at_one_hundred():
    with pytest.raises(ValueError):
        FeeConcessionCreate(
            student_id=uuid.uuid4(),
            name="Merit scholarship",
            calculation_method="percentage",
            amount=Decimal("100.01"),
            effective_from=date(2026, 8, 1),
        )


def test_billing_periods_are_anchored_to_the_academic_session():
    session_start = date(2026, 4, 15)
    session_end = date(2027, 4, 14)

    assert calculate_billing_period(
        session_start, session_end, "monthly", 1
    ) == (date(2026, 4, 15), date(2026, 5, 14))
    assert calculate_billing_period(
        session_start, session_end, "quarterly", 4
    ) == (date(2027, 1, 15), date(2027, 4, 14))
    assert calculate_billing_period(
        session_start, session_end, "half_yearly", 2
    ) == (date(2026, 10, 15), date(2027, 4, 14))
    assert calculate_billing_period(
        session_start, session_end, "yearly", 1
    ) == (session_start, session_end)
    assert calculate_billing_period(
        session_start, session_end, "once", 1
    ) == (session_start, session_end)

    with pytest.raises(HTTPException):
        calculate_billing_period(session_start, session_end, "monthly", 13)


def test_duplicate_billing_period_invoices_are_rejected():
    db = ScalarSequenceStub([uuid.uuid4()])

    with pytest.raises(HTTPException) as error:
        asyncio.run(
            FeesService._ensure_no_duplicate_period_invoices(
                db,
                uuid.uuid4(),
                [uuid.uuid4()],
                uuid.uuid4(),
                "monthly",
                date(2026, 8, 1),
                date(2026, 8, 31),
            )
        )

    assert error.value.status_code == 409


def test_concession_discount_combines_but_never_exceeds_fee():
    concessions = [
        SimpleNamespace(calculation_method="percentage", amount=Decimal("25")),
        SimpleNamespace(calculation_method="fixed", amount=Decimal("30")),
    ]

    assert FeesService._calculate_concession_discount(
        Decimal("200"), concessions
    ) == Decimal("80.0000")


def test_student_assignment_creation_records_actor_after_scope_checks():
    student_id = uuid.uuid4()
    session_id = uuid.uuid4()
    fee_type_id = uuid.uuid4()
    user_id = uuid.uuid4()
    db = ScalarSequenceStub(
        [
            SimpleNamespace(id=student_id),
            SimpleNamespace(id=uuid.uuid4()),
            SimpleNamespace(id=fee_type_id, is_active=True),
            None,
        ]
    )
    assignment_data = StudentFeeAssignmentCreate(
        student_id=student_id,
        academic_session_id=session_id,
        fee_type_id=fee_type_id,
        amount=Decimal("125.00"),
    )

    assignment = asyncio.run(
        FeesService.create_student_fee_assignment(
            db, uuid.uuid4(), user_id, assignment_data
        )
    )

    assert assignment.created_by == user_id
    assert db.added == [assignment]
    assert db.committed
