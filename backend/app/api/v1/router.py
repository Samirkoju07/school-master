"""
API v1 Router — Aggregates all engine and module routers.
"""
from fastapi import APIRouter

# ── Engine Routers ────────────────────────────────────────────────────────────
from app.engines.tenant.router import router as tenant_router
from app.engines.organization.router import router as org_router
from app.engines.attendance.router import router as attendance_router
from app.engines.assignment.router import router as assignment_router
from app.engines.notification.router import router as notification_router
from app.engines.dashboard.router import router as dashboard_router
from app.engines.finance.router import router as finance_router
from app.engines.timetable.router import router as timetable_router
from app.engines.exam.router import router as exam_router
from app.engines.ai.router import router as ai_router
from app.engines.workflow.router import router as workflow_router
from app.engines.theme_branding.router import router as theme_branding_router
from app.engines.safety.router import router as safety_router
from app.engines.file_media.router import router as media_router
from app.engines.platform.router import router as platform_router
from app.engines.fees.router import router as fees_router

api_router = APIRouter()

# ── Health / System ───────────────────────────────────────────────────────────
@api_router.get("/system/health", tags=["System"])
async def system_health():
    """Detailed system health check."""
    from app.core.redis import get_redis
    from app.core.database import _engine

    health = {
        "api": "healthy",
        "database": "unknown",
        "redis": "unknown",
    }

    try:
        redis = get_redis()
        await redis.ping()
        health["redis"] = "healthy"
    except Exception:
        health["redis"] = "unhealthy"

    try:
        if _engine:
            async with _engine.connect() as conn:
                from sqlalchemy import text
                await conn.execute(text("SELECT 1"))
            health["database"] = "healthy"
    except Exception:
        health["database"] = "unhealthy"

    overall = "healthy" if all(v == "healthy" for v in health.values()) else "degraded"
    return {"status": overall, "services": health}


# ── Tenant Engine ─────────────────────────────────────────────────────────────
api_router.include_router(tenant_router, prefix="/tenants", tags=["Tenants"])

# ── Organization Engine ───────────────────────────────────────────────────────
api_router.include_router(org_router, prefix="/org", tags=["Organization"])

# ── Attendance Engine ─────────────────────────────────────────────────────────
api_router.include_router(attendance_router, prefix="/attendance", tags=["Attendance"])
api_router.include_router(assignment_router, prefix="/assignments", tags=["Assignments"])
api_router.include_router(notification_router, prefix="/notifications", tags=["Notifications"])
api_router.include_router(dashboard_router, prefix="/dashboard", tags=["Dashboard"])

# ── Finance & Fees Engines ─────────────────────────────────────────────────────
api_router.include_router(finance_router, prefix="/finance", tags=["Finance"])
api_router.include_router(fees_router, prefix="/fees", tags=["Fees"])

# ── Timetable Engine ───────────────────────────────────────────────────────────
api_router.include_router(timetable_router, prefix="/timetable", tags=["Timetable"])

# ── Exam Engine ────────────────────────────────────────────────────────────────
api_router.include_router(exam_router, prefix="/exams", tags=["Exams", "Results"])

# ── AI Engine ──────────────────────────────────────────────────────────────────
api_router.include_router(ai_router, prefix="/ai", tags=["AI", "Lesson Plan"])

# ── Workflow Engine ────────────────────────────────────────────────────────────
api_router.include_router(workflow_router, prefix="/workflows", tags=["Workflows"])

# ── Theme Branding Engine ──────────────────────────────────────────────────────
api_router.include_router(theme_branding_router, prefix="/branding", tags=["Branding"])

# ── Safety Engine ──────────────────────────────────────────────────────────────
api_router.include_router(safety_router, prefix="/safety", tags=["Safety"])

# ── File Media Engine ──────────────────────────────────────────────────────────
api_router.include_router(media_router, prefix="/media", tags=["Media"])

# ── Platform Engine (Super-Admin) ──────────────────────────────────────────────
api_router.include_router(platform_router, prefix="/platform", tags=["Platform"])

# NOTE: Add more engine routers below as subsequent phases are implemented.
