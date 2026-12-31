from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.security import get_db, get_current_user
from app.schemas.attempt import (
    AttemptCreate,
    AttemptResponse,
    AttemptReviewResponse
)
from app.services.attempt import (
    submit_quiz_attempt,
    get_my_attempts,
    get_attempt_review
)

router = APIRouter(
    prefix="/quizzes",
    tags=["Quiz Attempts"]
)


@router.post(
    "/{quiz_id}/attempts",
    response_model=AttemptReviewResponse
)
def submit_attempt(
    quiz_id: int,
    attempt_data: AttemptCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return submit_quiz_attempt(
        quiz_id=quiz_id,
        user_id=current_user.id,
        attempt_data=attempt_data,
        db=db
    )


@router.get(
    "/attempts/me",
    response_model=list[AttemptResponse]
)
def my_attempt_history(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return get_my_attempts(
        user_id=current_user.id,
        db=db
    )


@router.get(
    "/attempts/{attempt_id}/review",
    response_model=AttemptReviewResponse
)
def review_attempt(
    attempt_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return get_attempt_review(
        attempt_id=attempt_id,
        user_id=current_user.id,
        db=db
    )