
from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime


class QuestionCreate(BaseModel):
    question_text: str = Field(..., min_length=5)
    options: list[str] = Field(..., min_length=2)
    correct_answer: str = Field(..., min_length=1)
    explanation: str | None = None


class QuestionResponse(BaseModel):
    id: int
    question_text: str
    options: list[str]
    explanation: str | None
    quiz_id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AdminQuestionResponse(QuestionResponse):
    correct_answer: str
