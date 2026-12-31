
from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime


class TopicCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    description: str | None = None
    subject_id: int = Field(..., gt=0)


class TopicUpdate(BaseModel):
    name: str | None = Field(None, min_length=2, max_length=100)
    description: str | None = None


class TopicResponse(BaseModel):
    id: int
    name: str
    description: str | None
    subject_id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
