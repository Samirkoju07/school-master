from pydantic import BaseModel
from typing import Optional

class DashboardSummaryResponse(BaseModel):
    total_students: int
    total_staffs: int
    total_classes: int
    avg_attendance: float
    recent_activities: list[dict] = []
    
    class Config:
        from_attributes = True
