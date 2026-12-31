
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

from app.database.connection import engine, Base

from app.routers.auth import router as auth_router
from app.routers.subjects import router as subjects_router
from app.routers.topics import router as topics_router
from app.routers.resources import router as resources_router

from app.routers import quizzes
from app.routers import questions
from app.routers import attempts

# Import models so SQLAlchemy knows about the tables
from app.models.models import (
    User, Subject, Topic, Resource,
    Quiz, Question, QuizAttempt, QuizAttemptAnswer
)

# Create FastAPI application
app = FastAPI(
    title="CloudLab API",
    description="Exam Revision and Learning Resource Hub",
    version="1.0.0",
    swagger_ui_parameters={
        "persistAuthorization": True
    }
)

# Register API routers
app.include_router(auth_router)
app.include_router(subjects_router)
app.include_router(topics_router)
app.include_router(resources_router)
app.include_router(quizzes.router)
app.include_router(questions.router)
app.include_router(attempts.router)

# Connect frontend
FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"

app.mount(
    "/app",
    StaticFiles(directory=FRONTEND_DIR, html=True),
    name="frontend"
)


@app.on_event("startup")
def create_database_tables():
    Base.metadata.create_all(bind=engine)


@app.get("/")
def home():
    return {
        "message": "Welcome to CloudLab!",
        "status": "Backend is running successfully"
    }


@app.get("/health")
def health_check():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))

        return {
            "status": "healthy",
            "database": "connected"
        }

    except Exception:
        return {
            "status": "unhealthy",
            "database": "disconnected"
        }
