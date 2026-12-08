from app.models.base import PublicBaseModel
import uuid
from datetime import time
from sqlalchemy import String, Time, ForeignKey, Integer, Boolean
from sqlalchemy.orm import Mapped, mapped_column



class TimetablePeriod(PublicBaseModel):
    __tablename__ = "timetable_periods"
    tenant_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("tenants.id"), index=True)
    class_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("classes.id", ondelete="CASCADE"), nullable=True, index=True)
    name: Mapped[str] = mapped_column(String(50)) # e.g. "Period 1", "Lunch"
    start_time: Mapped[time] = mapped_column(Time)
    end_time: Mapped[time] = mapped_column(Time)
    is_break: Mapped[bool] = mapped_column(Boolean, default=False)

class TimetableEntry(PublicBaseModel):
    __tablename__ = "timetable_entries"
    tenant_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("tenants.id"), index=True)
    class_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("classes.id"), index=True)
    period_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("timetable_periods.id"), index=True)
    subject_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("subjects.id"), nullable=True)
    staff_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("staff.id"), nullable=True)
    room: Mapped[str | None] = mapped_column(String(50), nullable=True)
    day_of_week: Mapped[int] = mapped_column(Integer) # 0=Monday, 6=Sunday
