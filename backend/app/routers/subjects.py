
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.security import get_db, get_current_user
from app.core.permissions import require_admin
from app.schemas.subject import SubjectCreate, SubjectUpdate, SubjectResponse
from app.services.subject import (
    create_subject,
    get_all_subjects,
    update_subject,
    delete_subject
)

router = APIRouter(prefix="/subjects", tags=["Subjects"])


@router.post("/", response_model=SubjectResponse, status_code=status.HTTP_201_CREATED)
def add_subject(
    subject_data: SubjectCreate,
    db: Session = Depends(get_db),
    current_user=Depends(require_admin)
):
    return create_subject(subject_data, db)


@router.get("/", response_model=list[SubjectResponse])
def list_subjects(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return get_all_subjects(db)


@router.patch("/{subject_id}", response_model=SubjectResponse)
def edit_subject(
    subject_id: int,
    subject_data: SubjectUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(require_admin)
):
    return update_subject(subject_id, subject_data, db)


@router.delete("/{subject_id}")
def remove_subject(
    subject_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(require_admin)
):
    return delete_subject(subject_id, db)
