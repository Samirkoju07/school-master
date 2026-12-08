from __future__ import annotations

import uuid
from datetime import datetime
from typing import Optional, List

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import PublicBaseModel


class SOSAlert(PublicBaseModel):
    """
    Represents an active emergency tracking session started by scanning a student's ID card.
    """
    __tablename__ = "sos_alerts"

    tenant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), nullable=False, index=True
    )
    student_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    
    status: Mapped[str] = mapped_column(String(20), default="active", nullable=False) # 'active', 'resolved', 'false_alarm'
    scanner_user_agent: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    resolution_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Relationships
    student: Mapped["Student"] = relationship("Student", foreign_keys=[student_id]) # type: ignore
    pings: Mapped[List["SOSLocationPing"]] = relationship("SOSLocationPing", back_populates="alert", cascade="all, delete-orphan")


class SOSLocationPing(PublicBaseModel):
    """
    Stores individual GPS coordinates (breadcrumbs) for an active SOS Alert.
    """
    __tablename__ = "sos_location_pings"

    alert_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("sos_alerts.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    accuracy: Mapped[Optional[float]] = mapped_column(Float, nullable=True) # Accuracy in meters
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    # Relationships
    alert: Mapped["SOSAlert"] = relationship("SOSAlert", back_populates="pings")
