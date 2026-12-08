"""add billing periods to fee invoices

Revision ID: a6e4b7c912fd
Revises: 5a856fcbfe12
Create Date: 2026-12-01

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a6e4b7c912fd"
down_revision: Union[str, None] = "5a856fcbfe12"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "school_fee_structures",
        sa.Column(
            "billing_frequency",
            sa.String(length=16),
            server_default="monthly",
            nullable=False,
        ),
    )
    op.create_check_constraint(
        "ck_fee_structure_billing_frequency",
        "school_fee_structures",
        "billing_frequency IN ('monthly', 'quarterly', 'half_yearly', 'yearly', 'once')",
    )

    op.add_column(
        "student_fee_assignments",
        sa.Column("billing_frequency", sa.String(length=16), nullable=True),
    )
    op.create_check_constraint(
        "ck_student_fee_assignment_billing_frequency",
        "student_fee_assignments",
        "billing_frequency IS NULL OR billing_frequency IN "
        "('monthly', 'quarterly', 'half_yearly', 'yearly', 'once')",
    )

    op.add_column(
        "fee_invoices",
        sa.Column("billing_frequency", sa.String(length=16), nullable=True),
    )
    op.add_column(
        "fee_invoices",
        sa.Column("billing_period_start", sa.Date(), nullable=True),
    )
    op.add_column(
        "fee_invoices",
        sa.Column("billing_period_end", sa.Date(), nullable=True),
    )
    op.create_check_constraint(
        "ck_fee_invoice_billing_frequency",
        "fee_invoices",
        "billing_frequency IS NULL OR billing_frequency IN "
        "('monthly', 'quarterly', 'half_yearly', 'yearly', 'once')",
    )
    op.create_check_constraint(
        "ck_fee_invoice_billing_period",
        "fee_invoices",
        "(billing_frequency IS NULL AND billing_period_start IS NULL "
        "AND billing_period_end IS NULL) OR "
        "(billing_frequency IS NOT NULL AND billing_period_start IS NOT NULL "
        "AND billing_period_end IS NOT NULL "
        "AND billing_period_start <= billing_period_end)",
    )
    op.create_index(
        "uq_fee_invoices_billing_period",
        "fee_invoices",
        [
            "tenant_id",
            "student_id",
            "academic_session_id",
            "billing_frequency",
            "billing_period_start",
            "billing_period_end",
        ],
        unique=True,
        postgresql_where=sa.text(
            "billing_period_start IS NOT NULL AND status <> 'void'"
        ),
    )


def downgrade() -> None:
    op.drop_index("uq_fee_invoices_billing_period", table_name="fee_invoices")
    op.drop_constraint(
        "ck_fee_invoice_billing_period", "fee_invoices", type_="check"
    )
    op.drop_constraint(
        "ck_fee_invoice_billing_frequency", "fee_invoices", type_="check"
    )
    op.drop_column("fee_invoices", "billing_period_end")
    op.drop_column("fee_invoices", "billing_period_start")
    op.drop_column("fee_invoices", "billing_frequency")

    op.drop_constraint(
        "ck_student_fee_assignment_billing_frequency",
        "student_fee_assignments",
        type_="check",
    )
    op.drop_column("student_fee_assignments", "billing_frequency")

    op.drop_constraint(
        "ck_fee_structure_billing_frequency",
        "school_fee_structures",
        type_="check",
    )
    op.drop_column("school_fee_structures", "billing_frequency")
