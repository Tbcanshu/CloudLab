
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.models import (
    Quiz,
    Question,
    QuizAttempt,
    QuizAttemptAnswer
)
from app.schemas.attempt import AttemptCreate


def get_attempt_review(
    attempt_id: int,
    user_id: int,
    db: Session
):
    attempt = db.query(QuizAttempt).filter(
        QuizAttempt.id == attempt_id,
        QuizAttempt.user_id == user_id
    ).first()

    if not attempt:
        raise HTTPException(
            status_code=404,
            detail="Quiz attempt not found"
        )

    quiz = db.query(Quiz).filter(
        Quiz.id == attempt.quiz_id
    ).first()

    saved_answers = (
        db.query(QuizAttemptAnswer, Question)
        .join(
            Question,
            QuizAttemptAnswer.question_id == Question.id
        )
        .filter(
            QuizAttemptAnswer.attempt_id == attempt.id
        )
        .order_by(Question.id.asc())
        .all()
    )

    answers = []

    for saved_answer, question in saved_answers:
        answers.append({
            "question_id": question.id,
            "question_text": question.question_text,
            "options": question.options,
            "selected_answer": saved_answer.selected_answer,
            "correct_answer": question.correct_answer,
            "is_correct": saved_answer.is_correct,
            "explanation": question.explanation
        })

    return {
        "id": attempt.id,
        "quiz_id": attempt.quiz_id,
        "quiz_title": quiz.title if quiz else "Quiz",
        "score": attempt.score,
        "total_questions": attempt.total_questions,
        "submitted_at": attempt.submitted_at,
        "answers": answers
    }


def submit_quiz_attempt(
    quiz_id: int,
    user_id: int,
    attempt_data: AttemptCreate,
    db: Session
):
    quiz = db.query(Quiz).filter(
        Quiz.id == quiz_id,
        Quiz.is_active == 1
    ).first()

    if not quiz:
        raise HTTPException(
            status_code=404,
            detail="Active quiz not found"
        )

    questions = db.query(Question).filter(
        Question.quiz_id == quiz_id
    ).all()

    if not questions:
        raise HTTPException(
            status_code=400,
            detail="This quiz has no questions"
        )

    submitted_ids = [
        answer.question_id
        for answer in attempt_data.answers
    ]

    if len(submitted_ids) != len(set(submitted_ids)):
        raise HTTPException(
            status_code=400,
            detail="Duplicate question answers found"
        )

    question_map = {
        question.id: question
        for question in questions
    }

    if any(
        question_id not in question_map
        for question_id in submitted_ids
    ):
        raise HTTPException(
            status_code=400,
            detail="One or more questions do not belong to this quiz"
        )

    answers_map = {
        answer.question_id: answer.selected_answer
        for answer in attempt_data.answers
    }

    score = 0

    try:
        attempt = QuizAttempt(
            quiz_id=quiz_id,
            user_id=user_id,
            score=0,
            total_questions=len(questions)
        )

        db.add(attempt)
        db.flush()

        for question in questions:
            selected = answers_map.get(question.id)

            if selected is not None:
                selected = selected.strip() or None

            is_correct = (
                selected is not None
                and selected == question.correct_answer
            )

            if is_correct:
                score += 1

            db.add(
                QuizAttemptAnswer(
                    attempt_id=attempt.id,
                    question_id=question.id,
                    selected_answer=selected,
                    is_correct=is_correct
                )
            )

        attempt.score = score

        db.commit()
        db.refresh(attempt)

        return get_attempt_review(
            attempt_id=attempt.id,
            user_id=user_id,
            db=db
        )

    except Exception:
        db.rollback()
        raise



def get_my_attempts(user_id: int, db: Session):
    attempts = (
        db.query(QuizAttempt, Quiz.title)
        .join(
            Quiz,
            QuizAttempt.quiz_id == Quiz.id
        )
        .filter(
            QuizAttempt.user_id == user_id
        )
        .order_by(
            QuizAttempt.submitted_at.desc()
        )
        .all()
    )

    return [
        {
            "id": attempt.id,
            "quiz_id": attempt.quiz_id,
            "quiz_title": quiz_title,
            "score": attempt.score,
            "total_questions": attempt.total_questions,
            "submitted_at": attempt.submitted_at
        }
        for attempt, quiz_title in attempts
    ]

