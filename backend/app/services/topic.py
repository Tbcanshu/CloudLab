
from sqlalchemy.orm import Session
from fastapi import HTTPException

from app.models.models import Topic, Subject, Resource, Quiz
from app.schemas.topic import TopicCreate, TopicUpdate


def create_topic(topic_data: TopicCreate, db: Session):
    name = topic_data.name.strip()

    if len(name) < 2:
        raise HTTPException(status_code=422, detail="Topic name must contain at least 2 characters")

    subject = db.query(Subject).filter(
        Subject.id == topic_data.subject_id
    ).first()

    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")

    existing = db.query(Topic).filter(
        Topic.name.ilike(name),
        Topic.subject_id == topic_data.subject_id
    ).first()

    if existing:
        raise HTTPException(
            status_code=409,
            detail="Topic already exists in this subject"
        )

    new_topic = Topic(
        name=name,
        description=topic_data.description,
        subject_id=topic_data.subject_id
    )

    try:
        db.add(new_topic)
        db.commit()
        db.refresh(new_topic)
    except Exception:
        db.rollback()
        raise HTTPException(status_code=500, detail="Unable to create topic")

    return new_topic


def get_topics_by_subject(subject_id: int, db: Session):
    subject = db.query(Subject).filter(
        Subject.id == subject_id
    ).first()

    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")

    return db.query(Topic).filter(
        Topic.subject_id == subject_id
    ).order_by(Topic.name).all()


def update_topic(topic_id: int, topic_data: TopicUpdate, db: Session):
    topic = db.query(Topic).filter(
        Topic.id == topic_id
    ).first()

    if not topic:
        raise HTTPException(status_code=404, detail="Topic not found")

    changes = topic_data.model_dump(exclude_unset=True)

    if "name" in changes:
        if changes["name"] is None or len(changes["name"].strip()) < 2:
            raise HTTPException(status_code=422, detail="Invalid topic name")

        changes["name"] = changes["name"].strip()

        existing = db.query(Topic).filter(
            Topic.name.ilike(changes["name"]),
            Topic.subject_id == topic.subject_id,
            Topic.id != topic_id
        ).first()

        if existing:
            raise HTTPException(
                status_code=409,
                detail="Topic already exists in this subject"
            )

    try:
        for key, value in changes.items():
            setattr(topic, key, value)

        db.commit()
        db.refresh(topic)
    except Exception:
        db.rollback()
        raise HTTPException(status_code=500, detail="Unable to update topic")

    return topic


def delete_topic(topic_id: int, db: Session):
    topic = db.query(Topic).filter(
        Topic.id == topic_id
    ).first()

    if not topic:
        raise HTTPException(status_code=404, detail="Topic not found")

    has_resources = db.query(Resource).filter(
        Resource.topic_id == topic_id
    ).first()

    has_quizzes = db.query(Quiz).filter(
        Quiz.topic_id == topic_id
    ).first()

    if has_resources or has_quizzes:
        raise HTTPException(
            status_code=409,
            detail="Cannot delete a topic containing resources or quizzes. Remove its learning content first."
        )

    try:
        db.delete(topic)
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(status_code=500, detail="Unable to delete topic")

    return {"message": "Topic deleted successfully"}
