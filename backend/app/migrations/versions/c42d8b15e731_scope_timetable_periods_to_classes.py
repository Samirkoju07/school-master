"""Scope timetable periods to classes

Revision ID: c42d8b15e731
Revises: a91c7d2e4f60
Create Date: 2026-11-30
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c42d8b15e731"
down_revision: Union[str, None] = "a91c7d2e4f60"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "timetable_periods",
        sa.Column("class_id", sa.UUID(), nullable=True),
    )
    op.create_foreign_key(
        "fk_timetable_periods_class_id_classes",
        "timetable_periods",
        "classes",
        ["class_id"],
        ["id"],
        ondelete="CASCADE",
    )
    op.create_index(
        "ix_timetable_periods_class_id",
        "timetable_periods",
        ["class_id"],
        unique=False,
    )

    op.execute(
        """
        CREATE TEMP TABLE timetable_period_class_map ON COMMIT DROP AS
        SELECT
            period.id AS source_period_id,
            class.id AS class_id,
            CASE
                WHEN ROW_NUMBER() OVER (PARTITION BY period.id ORDER BY class.id) = 1
                THEN period.id
                ELSE gen_random_uuid()
            END AS target_period_id
        FROM timetable_periods AS period
        JOIN classes AS class ON class.tenant_id = period.tenant_id
        """
    )
    op.execute(
        """
        UPDATE timetable_periods AS period
        SET class_id = mapping.class_id
        FROM timetable_period_class_map AS mapping
        WHERE period.id = mapping.source_period_id
          AND mapping.target_period_id = mapping.source_period_id
        """
    )
    op.execute(
        """
        INSERT INTO timetable_periods (
            id, tenant_id, class_id, name, start_time, end_time, is_break,
            created_by, updated_by, created_at, updated_at, is_deleted, deleted_at
        )
        SELECT
            mapping.target_period_id, period.tenant_id, mapping.class_id,
            period.name, period.start_time, period.end_time, period.is_break,
            period.created_by, period.updated_by, period.created_at,
            period.updated_at, period.is_deleted, period.deleted_at
        FROM timetable_period_class_map AS mapping
        JOIN timetable_periods AS period ON period.id = mapping.source_period_id
        WHERE mapping.target_period_id <> mapping.source_period_id
        """
    )
    op.execute(
        """
        UPDATE timetable_entries AS entry
        SET period_id = mapping.target_period_id
        FROM timetable_period_class_map AS mapping
        WHERE entry.period_id = mapping.source_period_id
          AND entry.class_id = mapping.class_id
        """
    )


def downgrade() -> None:
    op.drop_index("ix_timetable_periods_class_id", table_name="timetable_periods")
    op.drop_constraint(
        "fk_timetable_periods_class_id_classes",
        "timetable_periods",
        type_="foreignkey",
    )
    op.drop_column("timetable_periods", "class_id")
