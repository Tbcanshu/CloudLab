
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.security import get_db, get_current_user
from app.core.permissions import require_admin

from app.schemas.question import (
    QuestionCreate,
    QuestionResponse,
    AdminQuestionResponse
)

from app.services.question import (
    create_question,
    get_questions_by_quiz
)

router = APIRouter(prefix="/quizzes", tags=["Questions"])


@router.post(
    "/{quiz_id}/questions",
    response_model=AdminQuestionResponse
)
def add_question(
    quiz_id: int,
    question_data: QuestionCreate,
    db: Session = Depends(get_db),
    current_user=Depends(require_admin)
):
    return create_question(
        quiz_id=quiz_id,
        question_data=question_data,
        db=db
    )


@router.get(
    "/{quiz_id}/questions",
    response_model=list[QuestionResponse]
)
def list_questions(
    quiz_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return get_questions_by_quiz(
        quiz_id=quiz_id,
        db=db
    )
