from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime


class ResourceCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    description: str | None = None
    topic_id: int = Field(..., gt=0)


class ResourceResponse(BaseModel):
    id: int
    title: str
    description: str | None
    file_name: str
    file_type: str
    topic_id: int
    uploaded_by: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)