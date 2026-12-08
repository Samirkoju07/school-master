from pydantic import BaseModel
from typing import Optional, List
import uuid
from datetime import time, datetime



# Timetable Period Schemas
class TimetablePeriodBase(BaseModel):
    name: str
    start_time: time
    end_time: time
    is_break: bool = False

class TimetablePeriodCreate(TimetablePeriodBase):
    class_id: uuid.UUID

class TimetablePeriodUpdate(BaseModel):
    name: Optional[str] = None
    start_time: Optional[time] = None
    end_time: Optional[time] = None
    is_break: Optional[bool] = None

class TimetablePeriodResponse(TimetablePeriodBase):
    id: uuid.UUID
    tenant_id: uuid.UUID
    class_id: Optional[uuid.UUID] = None
    created_at: datetime
    updated_at: datetime
    
    model_config = {"from_attributes": True}

# Timetable Entry Schemas
class TimetableEntryBase(BaseModel):
    class_id: uuid.UUID
    period_id: uuid.UUID
    subject_id: Optional[uuid.UUID] = None
    staff_id: Optional[uuid.UUID] = None
    room: Optional[str] = None
    day_of_week: int

class TimetableEntryCreate(TimetableEntryBase):
    pass

class TimetableEntryUpdate(BaseModel):
    class_id: Optional[uuid.UUID] = None
    period_id: Optional[uuid.UUID] = None
    subject_id: Optional[uuid.UUID] = None
    staff_id: Optional[uuid.UUID] = None
    room: Optional[str] = None
    day_of_week: Optional[int] = None

class TimetableEntryResponse(TimetableEntryBase):
    id: uuid.UUID
    tenant_id: uuid.UUID
    created_at: datetime
    updated_at: datetime
    
    model_config = {"from_attributes": True}

class TimetableEntryBulkCreate(BaseModel):
    entries: List[TimetableEntryCreate]
