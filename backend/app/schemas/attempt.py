
from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime


class AnswerSubmission(BaseModel):
    question_id: int = Field(..., gt=0)
    selected_answer: str | None = None


class AttemptCreate(BaseModel):
    answers: list[AnswerSubmission] = Field(..., min_length=1)


class AttemptResponse(BaseModel):
    id: int
    quiz_id: int
    quiz_title: str
    score: int
    total_questions: int
    submitted_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AttemptAnswerReview(BaseModel):
    question_id: int
    question_text: str
    options: list[str]
    selected_answer: str | None
    correct_answer: str
    is_correct: bool
    explanation: str | None


class AttemptReviewResponse(BaseModel):
    id: int
    quiz_id: int
    quiz_title: str
    score: int
    total_questions: int
    submitted_at: datetime
    answers: list[AttemptAnswerReview]
