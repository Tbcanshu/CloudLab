
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.models import Quiz, Topic
from app.schemas.quiz import QuizCreate


def create_quiz(quiz_data: QuizCreate, created_by: int, db: Session):
    topic = db.query(Topic).filter(
        Topic.id == quiz_data.topic_id
    ).first()

    if not topic:
        raise HTTPException(status_code=404, detail="Topic not found")

    new_quiz = Quiz(
        title=quiz_data.title.strip(),
        description=quiz_data.description,
        topic_id=quiz_data.topic_id,
        created_by=created_by
    )

    db.add(new_quiz)
    db.commit()
    db.refresh(new_quiz)

    return new_quiz


def get_quizzes_by_topic(topic_id: int, db: Session):
    topic = db.query(Topic).filter(
        Topic.id == topic_id
    ).first()

    if not topic:
        raise HTTPException(status_code=404, detail="Topic not found")

    return db.query(Quiz).filter(
        Quiz.topic_id == topic_id,
        Quiz.is_active == 1
    ).order_by(Quiz.created_at.desc()).all()


def get_all_quizzes(db: Session):
    return db.query(Quiz).order_by(
        Quiz.created_at.desc()
    ).all()
