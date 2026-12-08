from pydantic import BaseModel
import uuid
from datetime import datetime
from typing import Optional

class NoticeBroadcast(BaseModel):
    title: str
    message: str
    class_id: Optional[uuid.UUID] = None

class NoticeResponse(BaseModel):
    id: uuid.UUID
    title: str
    message: str
    class_id: Optional[uuid.UUID] = None
    created_at: datetime

    class Config:
        from_attributes = True

class NotificationCreate(BaseModel):
    user_id: uuid.UUID
    type: str
    title: str
    message: str

class NotificationResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    type: str
    title: str
    message: str
    is_read: bool
    created_at: datetime

    class Config:
        from_attributes = True
