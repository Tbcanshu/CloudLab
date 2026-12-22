from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.models.models import Topic, Subject
from app.schemas.topic import TopicCreate


def create_topic(topic_data: TopicCreate, db: Session):
    # Check whether the parent subject exists
    subject = db.query(Subject).filter(
        Subject.id == topic_data.subject_id
    ).first()

    if not subject:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subject not found"
        )

    # Check for duplicate topic within the same subject
    existing_topic = db.query(Topic).filter(
        Topic.name.ilike(topic_data.name),
        Topic.subject_id == topic_data.subject_id
    ).first()

    if existing_topic:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Topic already exists in this subject"
        )

    new_topic = Topic(
        name=topic_data.name.strip(),
        description=topic_data.description,
        subject_id=topic_data.subject_id
    )

    try:
        db.add(new_topic)
        db.commit()
        db.refresh(new_topic)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to create topic"
        )

    return new_topic


def get_topics_by_subject(subject_id: int, db: Session):
    subject = db.query(Subject).filter(
        Subject.id == subject_id
    ).first()

    if not subject:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subject not found"
        )

    return db.query(Topic).filter(
        Topic.subject_id == subject_id
    ).order_by(Topic.name).all()