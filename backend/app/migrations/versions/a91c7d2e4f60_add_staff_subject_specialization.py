"""Add subject specialization to staff

Revision ID: a91c7d2e4f60
Revises: 75876f69b243
Create Date: 2026-11-30
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a91c7d2e4f60"
down_revision: Union[str, None] = "75876f69b243"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "staff",
        sa.Column("subject_specialization", sa.String(length=255), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("staff", "subject_specialization")
