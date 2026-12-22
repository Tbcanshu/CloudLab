from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.models.models import Subject
from app.schemas.subject import SubjectCreate


def create_subject(subject_data: SubjectCreate, db: Session):
    existing_subject = db.query(Subject).filter(
        Subject.name.ilike(subject_data.name)
    ).first()

    if existing_subject:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Subject already exists"
        )

    new_subject = Subject(
        name=subject_data.name.strip(),
        description=subject_data.description
    )

    try:
        db.add(new_subject)
        db.commit()
        db.refresh(new_subject)
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to create subject"
        )

    return new_subject


def get_all_subjects(db: Session):
    return db.query(Subject).order_by(Subject.name).all()