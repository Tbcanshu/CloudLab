from pydantic import BaseModel, Field, ConfigDict


class SubjectCreate(BaseModel):
    name: str = Field(
        ...,
        min_length=2,
        max_length=100
    )

    description: str | None = None


class SubjectResponse(BaseModel):
    id: int
    name: str
    description: str | None
    created_at: object

    model_config = ConfigDict(from_attributes=True)