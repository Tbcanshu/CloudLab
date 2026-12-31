from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.models.models import Resource, Topic
from app.schemas.resource import ResourceCreate


def create_resource(
    resource_data: ResourceCreate,
    file_name: str,
    file_type: str,
    s3_key: str,
    uploaded_by: int,
    db: Session
):
    # Check whether the topic exists
    topic = db.query(Topic).filter(
        Topic.id == resource_data.topic_id
    ).first()

    if not topic:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Topic not found"
        )

    new_resource = Resource(
        title=resource_data.title.strip(),
        description=resource_data.description,
        file_name=file_name,
        file_type=file_type,
        s3_key=s3_key,
        topic_id=resource_data.topic_id,
        uploaded_by=uploaded_by
    )

    try:
        db.add(new_resource)
        db.commit()
        db.refresh(new_resource)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to save resource"
        )

    return new_resource


def get_resources_by_topic(topic_id: int, db: Session):
    topic = db.query(Topic).filter(
        Topic.id == topic_id
    ).first()

    if not topic:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Topic not found"
        )

    return db.query(Resource).filter(
        Resource.topic_id == topic_id
    ).order_by(Resource.created_at.desc()).all()