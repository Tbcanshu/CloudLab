
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.models import Quiz, Question
from app.schemas.question import QuestionCreate


def create_question(
    quiz_id: int,
    question_data: QuestionCreate,
    db: Session
):
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()

    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")

    # Remove extra spaces and check that the correct answer
    # matches one of the available options.
    options = [option.strip() for option in question_data.options]
    correct_answer = question_data.correct_answer.strip()

    if any(not option for option in options):
        raise HTTPException(
            status_code=400,
            detail="Options cannot be empty"
        )

    if len(set(options)) != len(options):
        raise HTTPException(
            status_code=400,
            detail="Options must be different"
        )

    if correct_answer not in options:
        raise HTTPException(
            status_code=400,
            detail="Correct answer must match one of the options"
        )

    new_question = Question(
        question_text=question_data.question_text.strip(),
        options=options,
        correct_answer=correct_answer,
        explanation=question_data.explanation,
        quiz_id=quiz_id
    )

    db.add(new_question)
    db.commit()
    db.refresh(new_question)

    return new_question


def get_questions_by_quiz(quiz_id: int, db: Session):
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()

    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")

    return db.query(Question).filter(
        Question.quiz_id == quiz_id
    ).order_by(Question.id.asc()).all()
