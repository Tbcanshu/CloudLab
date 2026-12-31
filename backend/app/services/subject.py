
from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.models.models import Subject, Topic
from app.schemas.subject import SubjectCreate, SubjectUpdate


def create_subject(subject_data: SubjectCreate, db: Session):
    name = subject_data.name.strip()

    if len(name) < 2:
        raise HTTPException(status_code=422, detail="Subject name must contain at least 2 characters")

    existing = db.query(Subject).filter(
        Subject.name.ilike(name)
    ).first()

    if existing:
        raise HTTPException(status_code=409, detail="Subject already exists")

    new_subject = Subject(
        name=name,
        description=subject_data.description
    )

    try:
        db.add(new_subject)
        db.commit()
        db.refresh(new_subject)
    except Exception:
        db.rollback()
        raise HTTPException(status_code=500, detail="Unable to create subject")

    return new_subject


def get_all_subjects(db: Session):
    return db.query(Subject).order_by(Subject.name).all()


def update_subject(subject_id: int, subject_data: SubjectUpdate, db: Session):
    subject = db.query(Subject).filter(
        Subject.id == subject_id
    ).first()

    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")

    changes = subject_data.model_dump(exclude_unset=True)

    if "name" in changes:
        if changes["name"] is None or len(changes["name"].strip()) < 2:
            raise HTTPException(status_code=422, detail="Invalid subject name")

        changes["name"] = changes["name"].strip()

        existing = db.query(Subject).filter(
            Subject.name.ilike(changes["name"]),
            Subject.id != subject_id
        ).first()

        if existing:
            raise HTTPException(status_code=409, detail="Subject already exists")

    try:
        for key, value in changes.items():
            setattr(subject, key, value)

        db.commit()
        db.refresh(subject)
    except Exception:
        db.rollback()
        raise HTTPException(status_code=500, detail="Unable to update subject")

    return subject


def delete_subject(subject_id: int, db: Session):
    subject = db.query(Subject).filter(
        Subject.id == subject_id
    ).first()

    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")

    has_topics = db.query(Topic).filter(
        Topic.subject_id == subject_id
    ).first()

    if has_topics:
        raise HTTPException(
            status_code=409,
            detail="Cannot delete a subject that contains topics. Delete or move its topics first."
        )

    try:
        db.delete(subject)
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(status_code=500, detail="Unable to delete subject")

    return {"message": "Subject deleted successfully"}
