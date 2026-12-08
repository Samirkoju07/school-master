from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
import uuid
from typing import List

from app.engines.notification.models import Notification
from app.engines.notification.schemas import NotificationCreate, NoticeBroadcast
from app.engines.notification.ws_manager import manager
from app.engines.organization.models import Student

class NotificationService:
    @staticmethod
    async def create_and_send_notification(
        db: AsyncSession, tenant_id: uuid.UUID, data: NotificationCreate
    ) -> Notification:
        notif = Notification(
            tenant_id=tenant_id,
            user_id=data.user_id,
            type=data.type,
            title=data.title,
            message=data.message,
        )
        db.add(notif)
        await db.commit()
        await db.refresh(notif)
        
        await manager.send_personal_message({
            "event": "new_notification",
            "data": {
                "id": str(notif.id),
                "type": notif.type,
                "title": notif.title,
                "message": notif.message,
                "created_at": notif.created_at.isoformat()
            }
        }, data.user_id)
        
        return notif

    @staticmethod
    async def broadcast_notice(db: AsyncSession, tenant_id: uuid.UUID, data: NoticeBroadcast) -> int:
        from app.engines.notification.models import Notice

        notice = Notice(
            tenant_id=tenant_id,
            title=data.title,
            message=data.message,
            class_id=data.class_id
        )
        db.add(notice)
        await db.commit()

        # Find target user IDs
        if data.class_id:
            result = await db.execute(select(Student.user_id).where(Student.class_id == data.class_id, Student.user_id.isnot(None)))
            user_ids = result.scalars().all()
        else:
            # Broadcast to all users in tenant? For simplicity, skip.
            user_ids = []

        count = 0
        for uid in user_ids:
            notif = Notification(
                tenant_id=tenant_id,
                user_id=uid,
                type="notice",
                title=data.title,
                message=data.message,
            )
            db.add(notif)
            count += 1
        
        if count > 0:
            await db.commit()
            # In a real system, you'd send WS messages here in bulk
            
        return count

    @staticmethod
    async def list_notices(db: AsyncSession, tenant_id: uuid.UUID, class_id: uuid.UUID = None, limit: int = 50) -> List['Notice']:
        from app.engines.notification.models import Notice
        q = select(Notice).where(Notice.tenant_id == tenant_id)
        if class_id:
            # include global notices and class-specific notices
            q = q.where((Notice.class_id == None) | (Notice.class_id == class_id))
        
        q = q.order_by(Notice.created_at.desc()).limit(limit)
        result = await db.execute(q)
        return list(result.scalars().all())

    @staticmethod
    async def list_notifications(db: AsyncSession, user_id: uuid.UUID, limit: int = 50) -> List[Notification]:
        result = await db.execute(
            select(Notification).where(Notification.user_id == user_id).order_by(Notification.created_at.desc()).limit(limit)
        )
        return list(result.scalars().all())

    @staticmethod
    async def mark_as_read(db: AsyncSession, user_id: uuid.UUID, notification_id: uuid.UUID) -> Notification:
        result = await db.execute(
            select(Notification).where(
                Notification.user_id == user_id,
                Notification.id == notification_id
            )
        )
        notif = result.scalars().first()
        if notif:
            notif.is_read = True
            await db.commit()
            await db.refresh(notif)
        return notif
