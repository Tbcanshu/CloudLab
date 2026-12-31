
from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime


class SubjectCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    description: str | None = None


class SubjectUpdate(BaseModel):
    name: str | None = Field(None, min_length=2, max_length=100)
    description: str | None = None


class SubjectResponse(BaseModel):
    id: int
    name: str
    description: str | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
