"""add fee payment transaction references

Revision ID: b7421bd0c39a
Revises: a6e4b7c912fd
Create Date: 2026-12-01

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b7421bd0c39a"
down_revision: Union[str, None] = "a6e4b7c912fd"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "fee_payments",
        sa.Column("transaction_reference", sa.String(length=128), nullable=True),
    )
    op.execute(
        "UPDATE fee_payments "
        "SET transaction_reference = receipt_number "
        "WHERE transaction_reference IS NULL"
    )
    op.alter_column(
        "fee_payments",
        "transaction_reference",
        existing_type=sa.String(length=128),
        nullable=False,
    )
    op.create_unique_constraint(
        "uq_fee_payments_tenant_transaction_reference",
        "fee_payments",
        ["tenant_id", "transaction_reference"],
    )


def downgrade() -> None:
    op.drop_constraint(
        "uq_fee_payments_tenant_transaction_reference",
        "fee_payments",
        type_="unique",
    )
    op.drop_column("fee_payments", "transaction_reference")
