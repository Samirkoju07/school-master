import uuid
from datetime import datetime
from sqlalchemy import String, DateTime, Boolean, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import PublicBaseModel

class Notification(PublicBaseModel):
    """
    User Notifications.
    """
    __tablename__ = "notifications"

    tenant_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("tenants.id"), index=True, nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    
    type: Mapped[str] = mapped_column(String(50), nullable=False) # e.g. 'assignment', 'attendance'
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    message: Mapped[str] = mapped_column(String(1000), nullable=False)
    
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

class Notice(PublicBaseModel):
    """
    Broadcast Announcements (Notices).
    """
    __tablename__ = "notices"

    tenant_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("tenants.id"), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    message: Mapped[str] = mapped_column(String(2000), nullable=False)
    class_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("classes.id"), index=True, nullable=True)
