import uuid
from typing import List, Optional
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.engines.auth.deps import get_current_user
from app.engines.user.models import User
from app.engines.tenant.models import Tenant
from app.engines.organization.models import Student, Class
from app.engines.safety.models import SOSAlert, SOSLocationPing
from app.engines.safety.schemas import (
    SOSAlertStartResponse,
    SOSPingInput,
    SOSLocationPingResponse,
    SOSAlertResponse
)

router = APIRouter()

def send_push_notification(tenant_id: uuid.UUID, title: str, body: str):
    """
    Mock function to simulate sending a push notification to the Flutter mobile app.
    In a real system, this would use Firebase Cloud Messaging (FCM) or Apple Push Notification Service (APNs)
    to push directly to parent and staff devices.
    """
    print(f"\n[PUSH NOTIFICATION] Tenant: {tenant_id}")
    print(f"Title: {title}")
    print(f"Body: {body}\n")


@router.post("/scan/{student_id}", response_model=SOSAlertStartResponse)
def scan_student_id(
    student_id: uuid.UUID,
    request: Request,
    db: Session = Depends(get_db)
):
    """
    Public endpoint hit when someone scans a student's ID card QR code.
    It creates an SOS Alert session and returns public contact info.
    No authentication required.
    """
    student = db.scalar(select(Student).where(Student.id == student_id))
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    tenant = db.scalar(select(Tenant).where(Tenant.id == student.tenant_id))
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant not found")

    # Create SOS Alert
    user_agent = request.headers.get('user-agent', 'unknown')
    alert = SOSAlert(
        tenant_id=student.tenant_id,
        student_id=student.id,
        status="active",
        scanner_user_agent=user_agent
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)
    
    # Notify parents and staffs via mock Push Notification
    send_push_notification(
        tenant_id=student.tenant_id,
        title="⚠️ EMERGENCY: Student Scanned",
        body=f"{student.first_name} {student.last_name}'s ID card was just scanned by someone. Live location tracking has been requested."
    )

    return {
        "alert_id": alert.id,
        "student_name": f"{student.first_name} {student.last_name}",
        "student_photo": student.photo_url,
        "school_name": tenant.name,
        "school_phone": tenant.contact_phone,
        "parent_name": student.guardian_name,
        "parent_phone": student.guardian_phone
    }


@router.post("/ping/{alert_id}")
def receive_sos_ping(
    alert_id: uuid.UUID,
    ping: SOSPingInput,
    db: Session = Depends(get_db)
):
    """
    Public endpoint to receive continuous GPS updates for an active SOS Alert.
    No authentication required, but requires a valid alert_id.
    """
    alert = db.scalar(select(SOSAlert).where(SOSAlert.id == alert_id, SOSAlert.status == 'active'))
    if not alert:
        raise HTTPException(status_code=404, detail="Active alert not found")

    location_ping = SOSLocationPing(
        alert_id=alert.id,
        latitude=ping.latitude,
        longitude=ping.longitude,
        accuracy=ping.accuracy
    )
    db.add(location_ping)
    db.commit()

    return {"status": "success"}


@router.get("/alerts", response_model=List[SOSAlertResponse])
def get_active_alerts(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Admin dashboard endpoint to list all alerts for the tenant.
    """
    if not current_user.tenant_id:
        raise HTTPException(status_code=403, detail="Not associated with a tenant")
        
    alerts = db.scalars(
        select(SOSAlert)
        .where(SOSAlert.tenant_id == current_user.tenant_id)
        .order_by(SOSAlert.created_at.desc())
    ).all()
    
    # Enrich with student info
    result = []
    for alert in alerts:
        student = db.scalar(select(Student).where(Student.id == alert.student_id))
        alert_dict = alert.__dict__.copy()
        if student:
            alert_dict["student_name"] = f"{student.first_name} {student.last_name}"
            alert_dict["admission_number"] = student.admission_number
        result.append(alert_dict)
        
    return result


@router.get("/alerts/{alert_id}/pings", response_model=List[SOSLocationPingResponse])
def get_alert_pings(
    alert_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Admin dashboard endpoint to get breadcrumbs for an alert.
    """
    alert = db.scalar(select(SOSAlert).where(SOSAlert.id == alert_id))
    if not alert or alert.tenant_id != current_user.tenant_id:
        raise HTTPException(status_code=404, detail="Alert not found")
        
    pings = db.scalars(
        select(SOSLocationPing)
        .where(SOSLocationPing.alert_id == alert_id)
        .order_by(SOSLocationPing.timestamp.desc())
    ).all()
    return pings


@router.patch("/alerts/{alert_id}/resolve", response_model=SOSAlertResponse)
def resolve_alert(
    alert_id: uuid.UUID,
    notes: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Admin dashboard endpoint to mark an alert as resolved.
    """
    alert = db.scalar(select(SOSAlert).where(SOSAlert.id == alert_id))
    if not alert or alert.tenant_id != current_user.tenant_id:
        raise HTTPException(status_code=404, detail="Alert not found")
        
    alert.status = "resolved"
    alert.resolved_at = datetime.utcnow()
    alert.resolution_notes = notes
    db.commit()
    db.refresh(alert)
    return alert
