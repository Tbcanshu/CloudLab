from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database.connection import SessionLocal
from app.schemas.auth import UserRegister, UserLogin
from app.services.auth import register_user, login_user, create_access_token
from app.core.security import get_current_user
from app.core.permissions import require_admin

router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.post(
    "/register",
    status_code=status.HTTP_201_CREATED
)
def register(
    user_data: UserRegister,
    db: Session = Depends(get_db)
):
    new_user = register_user(user_data, db)

    return {
        "message": "User registered successfully",
        "user": {
            "id": new_user.id,
            "full_name": new_user.full_name,
            "email": new_user.email,
            "role": new_user.role
        }
    }


@router.post("/login")
def login(
    user_data: UserLogin,
    db: Session = Depends(get_db)
):
    user = login_user(user_data, db)

    access_token = create_access_token(user.id)

    return {
        "message": "Login successful",
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role
        }
    }
    
@router.get("/me")
def get_my_profile(
    current_user = Depends(get_current_user)
):
    return {
        "id": current_user.id,
        "full_name": current_user.full_name,
        "email": current_user.email,
        "role": current_user.role,
        "created_at": current_user.created_at
    }
    
@router.get("/admin-test")
def admin_test(
    current_user = Depends(require_admin)
):
    return {
        "message": "Welcome, Admin!",
        "user": current_user.full_name,
        "role": current_user.role
    }