
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.security import get_db, get_current_user
from app.core.permissions import require_admin
from app.schemas.quiz import QuizCreate, QuizResponse
from app.services.quiz import (
    create_quiz,
    get_quizzes_by_topic,
    get_all_quizzes
)

router = APIRouter(prefix="/quizzes", tags=["Quizzes"])


@router.post("/", response_model=QuizResponse)
def add_quiz(
    quiz_data: QuizCreate,
    db: Session = Depends(get_db),
    current_user=Depends(require_admin)
):
    return create_quiz(
        quiz_data=quiz_data,
        created_by=current_user.id,
        db=db
    )


@router.get("/", response_model=list[QuizResponse])
def list_all_quizzes(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return get_all_quizzes(db)


@router.get("/topic/{topic_id}", response_model=list[QuizResponse])
def list_quizzes_by_topic(
    topic_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return get_quizzes_by_topic(topic_id, db)
