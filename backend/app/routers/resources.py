
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session

from app.core.security import get_db, get_current_user
from app.core.permissions import require_admin
from app.schemas.resource import ResourceCreate, ResourceResponse
from app.services.resource import create_resource, get_resources_by_topic
from app.resources.s3_service import upload_file, generate_download_url,delete_file

from app.models.models import Resource

router = APIRouter(prefix="/resources", tags=["Resources"])

ALLOWED_EXTENSIONS = {".pdf", ".doc", ".docx", ".ppt", ".pptx"}


@router.post("/", response_model=ResourceResponse)
def upload_resource(
    title: str = Form(...),
    description: str = Form(""),
    topic_id: int = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user=Depends(require_admin)
):
    extension = Path(file.filename).suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Only PDF, Word and PowerPoint files are allowed"
        )

    s3_key = f"resources/{uuid.uuid4()}{extension}"

    try:
        upload_file(
            file.file,
            s3_key,
            file.content_type or "application/octet-stream"
        )

        resource_data = ResourceCreate(
            title=title,
            description=description,
            topic_id=topic_id
        )

        return create_resource(
            resource_data=resource_data,
            file_name=file.filename,
            file_type=extension,
            s3_key=s3_key,
            uploaded_by=current_user.id,
            db=db
        )

    except HTTPException:
        raise
    except Exception as error:
        print(
            f"Resource upload error: {type(error).__name__}: {error}"
        )
        raise HTTPException(
            status_code=500,
            detail="Resource upload failed. Check backend terminal."
        )
    finally:
        file.file.close()


@router.get("/topic/{topic_id}", response_model=list[ResourceResponse])
def list_resources(
    topic_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return get_resources_by_topic(topic_id, db)


@router.get("/{resource_id}/download")
def download_resource(
    resource_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    resource = db.query(Resource).filter(
        Resource.id == resource_id
    ).first()

    if not resource:
        raise HTTPException(
            status_code=404,
            detail="Resource not found"
        )

    try:
        url = generate_download_url(resource.s3_key)
        return {"download_url": url}

    except Exception as error:
        print(
            f"Resource download error: {type(error).__name__}: {error}"
        )
        raise HTTPException(
            status_code=500,
            detail="Unable to generate download link"
        )
        
@router.delete("/{resource_id}")
def delete_resource(
    resource_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(require_admin)
):
    resource = db.query(Resource).filter(
        Resource.id == resource_id
    ).first()

    if not resource:
        raise HTTPException(
            status_code=404,
            detail="Resource not found"
        )

    try:
        # Delete the file from S3 first
        delete_file(resource.s3_key)

        # Then delete its database record
        db.delete(resource)
        db.commit()

        return {
            "message": "Resource deleted successfully",
            "resource_id": resource_id
        }

    except Exception as error:
        db.rollback()
        print(f"Resource deletion error: {error}")

        raise HTTPException(
            status_code=500,
            detail="Unable to delete resource"
        )
