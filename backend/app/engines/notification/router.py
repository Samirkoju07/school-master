from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect, HTTPException, Query, Header
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List
import uuid
import json

from app.core.database import get_db
from app.engines.auth.deps import CurrentUser, CurrentTenantId, get_current_user
from app.engines.notification.schemas import NotificationResponse, NoticeBroadcast, NoticeResponse
from app.engines.notification.service import NotificationService
from app.engines.notification.ws_manager import manager

router = APIRouter()

@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket, token: str, db: AsyncSession = Depends(get_db)):
    try:
        user = await get_current_user(db, token)
    except Exception as e:
        await websocket.close(code=1008)
        return

    await manager.connect(websocket, user.id)
    try:
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        manager.disconnect(websocket, user.id)

@router.get("/", response_model=List[NotificationResponse])
async def list_notifications(
    limit: int = Query(50, ge=1, le=100),
    current_user: CurrentUser = None,
    db: AsyncSession = Depends(get_db)
):
    return await NotificationService.list_notifications(db, current_user.id, limit)

@router.post("/broadcast")
async def broadcast_notice(
    data: NoticeBroadcast,
    current_user: CurrentUser,
    tenant_id: CurrentTenantId,
    db: AsyncSession = Depends(get_db),
):
    """Broadcast a notice to all users in the current tenant."""
    count = await NotificationService.broadcast_notice(db, tenant_id, data)
    return {"status": "success", "count": count}

@router.get("/notices", response_model=List[NoticeResponse])
async def list_notices(
    class_id: uuid.UUID = Query(None),
    limit: int = Query(50, ge=1, le=100),
    current_user: CurrentUser = None,
    tenant_id: CurrentTenantId = None,
    db: AsyncSession = Depends(get_db)
):
    return await NotificationService.list_notices(db, tenant_id, class_id, limit)

@router.patch("/{notification_id}/read", response_model=NotificationResponse)
async def mark_notification_read(
    notification_id: uuid.UUID,
    current_user: CurrentUser,
    db: AsyncSession = Depends(get_db)
):
    return await NotificationService.mark_as_read(db, current_user.id, notification_id)
