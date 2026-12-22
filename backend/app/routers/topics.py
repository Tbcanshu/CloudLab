from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.security import get_db, get_current_user
from app.core.permissions import require_admin
from app.schemas.topic import TopicCreate, TopicResponse
from app.services.topic import create_topic, get_topics_by_subject

router = APIRouter(prefix="/topics", tags=["Topics"])


# Admins can create topics
@router.post("/", response_model=TopicResponse, status_code=status.HTTP_201_CREATED)
def add_topic(
    topic_data: TopicCreate,
    db: Session = Depends(get_db),
    current_user=Depends(require_admin)
):
    return create_topic(topic_data, db)


# Authenticated users can view topics by subject
@router.get("/subject/{subject_id}", response_model=list[TopicResponse])
def list_topics(
    subject_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return get_topics_by_subject(subject_id, db)