"""
Alembic Environment — Synchronous SQLAlchemy migrations for safety.
"""
from logging.config import fileConfig

from sqlalchemy import engine_from_config
from sqlalchemy import pool

from alembic import context

# Import all models so Alembic can detect them
from app.models.base import Base
from app.core.config import settings
# Phase 1-3: Core models
from app.engines.tenant.models import *
from app.engines.user.models import *
# Phase 5: Organization models
from app.engines.organization.models import *
# Phase 6: Attendance models
from app.engines.attendance.models import *
# Phase 7: Assignment models
from app.engines.assignment.models import *
# Phase 8: Notification models
from app.engines.notification.models import *
# Phase 10: Finance models
from app.engines.finance.models import *
# Fees Engine models (Billing, Concessions, Installments, Wallets)
from app.engines.fees.models import *
# Phase 7: Timetable models
from app.engines.timetable.models import *
# Phase 9: Exam & Results models
from app.engines.exam.models import Exam, ExamSubject, ExamResult, QuestionPaper, QuestionSection, Question, StudentExamMetadata
# Safety models
from app.engines.safety.models import *
# Phase 8: Assignment attachment models
from app.engines.assignment.models import AssignmentAttachment, SubmissionAttachment
# Phase 13: Workflow models
from app.engines.workflow.models import *
# Phase 17: Theme branding models
from app.engines.theme_branding.models import *
# Platform engine: subscription plans, feature flags
from app.engines.platform.models import SubscriptionPlan, PlanFeature, TenantSubscription, TenantFeatureOverride

config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata

def get_url():
    return settings.DATABASE_URL.replace("+asyncpg", "+psycopg2")

def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode."""
    url = get_url()
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        version_table_schema="public",
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations in 'online' mode."""
    configuration = config.get_section(config.config_ini_section)
    configuration["sqlalchemy.url"] = get_url()
    
    connectable = engine_from_config(
        configuration,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    def include_object(object, name, type_, reflected, compare_to):
        if type_ == "table" and name == "alembic_version":
            return False
        return True

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            version_table_schema="public",
            include_schemas=True,
            include_object=include_object,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
