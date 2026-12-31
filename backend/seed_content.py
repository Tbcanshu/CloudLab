"""
Seed CloudLab with the approved 4-subject / 20-topic / 20-quiz question bank.

Run from the backend directory:
    python seed_content.py

The script uses the existing .env, SQLAlchemy models and SessionLocal. It does
not create tables, alter schemas, create users, delete records or overwrite
existing question text. Existing questions are preserved; missing questions
are added until each catalogue quiz contains exactly 15.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

from sqlalchemy import func

from app.database.connection import SessionLocal
from app.models.models import Question, Quiz, Subject, Topic, User


BASE_DIR = Path(__file__).resolve().parent
BANK_PATH = BASE_DIR / "question_bank.json"
EXPECTED_SUBJECTS = 4
EXPECTED_TOPICS = 20
EXPECTED_QUIZZES = 20
QUESTIONS_PER_QUIZ = 15


def normalise_question(text: str) -> str:
    """Normalise whitespace and case for idempotent duplicate checks."""
    return re.sub(r"\s+", " ", text).strip().casefold()


def load_and_validate_bank() -> list[dict[str, Any]]:
    if not BANK_PATH.is_file():
        raise FileNotFoundError(
            f"Question bank not found: {BANK_PATH}. Keep question_bank.json "
            "in the same directory as seed_content.py."
        )

    with BANK_PATH.open("r", encoding="utf-8") as handle:
        payload = json.load(handle)

    subjects = payload.get("subjects")
    if not isinstance(subjects, list) or len(subjects) != EXPECTED_SUBJECTS:
        raise ValueError("The bank must contain exactly four subjects.")

    topic_count = quiz_count = question_count = 0
    subject_names: set[str] = set()
    topic_pairs: set[tuple[str, str]] = set()
    all_question_texts: set[str] = set()

    for subject in subjects:
        subject_name = subject.get("name", "").strip()
        if not subject_name or subject_name in subject_names:
            raise ValueError(f"Missing or duplicate subject name: {subject_name!r}")
        subject_names.add(subject_name)

        topics = subject.get("topics")
        if not isinstance(topics, list) or len(topics) != 5:
            raise ValueError(f"{subject_name} must contain exactly five topics.")

        for topic in topics:
            topic_name = topic.get("name", "").strip()
            pair = (subject_name, topic_name)
            if not topic_name or pair in topic_pairs:
                raise ValueError(f"Missing or duplicate topic: {pair!r}")
            topic_pairs.add(pair)
            topic_count += 1

            quiz = topic.get("quiz") or {}
            if not quiz.get("title"):
                raise ValueError(f"Quiz title missing for {pair!r}")
            questions = quiz.get("questions")
            if not isinstance(questions, list) or len(questions) != QUESTIONS_PER_QUIZ:
                raise ValueError(
                    f"{subject_name} / {topic_name} must have exactly "
                    f"{QUESTIONS_PER_QUIZ} bank questions."
                )
            quiz_count += 1

            seen_text: set[str] = set()
            for index, item in enumerate(questions, start=1):
                qtext = item.get("question_text")
                options = item.get("options")
                answer = item.get("correct_answer")
                explanation = item.get("explanation")
                if not isinstance(qtext, str) or len(qtext.strip()) < 10:
                    raise ValueError(f"Invalid question text at {pair}, item {index}.")
                if not isinstance(options, list) or len(options) != 4:
                    raise ValueError(f"Question {index} at {pair} must have four options.")
                if any(not isinstance(option, str) or not option.strip() for option in options):
                    raise ValueError(f"Question {index} at {pair} has an empty option.")
                if len({option.strip() for option in options}) != 4:
                    raise ValueError(f"Question {index} at {pair} has duplicate options.")
                if answer not in options:
                    raise ValueError(
                        f"Question {index} at {pair}: correct_answer must exactly "
                        "match one of its four options."
                    )
                if not isinstance(explanation, str) or not explanation.strip():
                    raise ValueError(f"Question {index} at {pair} needs an explanation.")
                key = normalise_question(qtext)
                if key in seen_text:
                    raise ValueError(f"Duplicate question text in {pair}: {qtext}")
                if key in all_question_texts:
                    raise ValueError(f"Question is repeated across quizzes: {qtext}")
                seen_text.add(key)
                all_question_texts.add(key)
                question_count += 1

    if (topic_count, quiz_count, question_count) != (
        EXPECTED_TOPICS, EXPECTED_QUIZZES, EXPECTED_QUIZZES * QUESTIONS_PER_QUIZ
    ):
        raise ValueError("Question bank totals do not match the required catalogue.")

    return subjects


def one_or_none(records: list[Any], description: str) -> Any | None:
    if len(records) > 1:
        raise RuntimeError(
            f"Found multiple existing records for {description}. "
            "No records were changed; resolve the ambiguity manually and rerun."
        )
    return records[0] if records else None


def validate_existing_question(question: Question, quiz_label: str) -> None:
    options = question.options
    if not isinstance(options, list) or len(options) != 4:
        raise RuntimeError(
            f"Existing question {question.id} in {quiz_label} does not have "
            "exactly four options. No records were changed."
        )
    if question.correct_answer not in options:
        raise RuntimeError(
            f"Existing question {question.id} in {quiz_label} has a correct_answer "
            "that is not one of its options. No records were changed."
        )


def seed() -> dict[str, int]:
    subjects_data = load_and_validate_bank()
    stats = {
        "subjects_created": 0, "subjects_reused": 0,
        "topics_created": 0, "topics_reused": 0,
        "quizzes_created": 0, "quizzes_reused": 0,
        "questions_created": 0, "questions_reused": 0,
    }
    final_quiz_counts: list[tuple[str, int]] = []

    # Session.begin() commits only if every operation and verification succeeds.
    # Any exception rolls the entire seed transaction back.
    with SessionLocal() as db:
        with db.begin():
            admin = (
                db.query(User)
                .filter(func.lower(User.role) == "admin")
                .order_by(User.id)
                .first()
            )
            if admin is None:
                raise RuntimeError(
                    "No existing user with role='admin' was found. "
                    "Register or correct the existing admin account, then rerun. "
                    "This script will not create an admin user."
                )

            for subject_data in subjects_data:
                subject_name = subject_data["name"]
                subject = one_or_none(
                    db.query(Subject).filter(Subject.name == subject_name).all(),
                    f"subject {subject_name!r}",
                )
                if subject is None:
                    subject = Subject(
                        name=subject_name,
                        description=subject_data.get("description"),
                    )
                    db.add(subject)
                    db.flush()
                    stats["subjects_created"] += 1
                else:
                    stats["subjects_reused"] += 1

                for topic_data in subject_data["topics"]:
                    topic_name = topic_data["name"]
                    topic = one_or_none(
                        db.query(Topic)
                        .filter(
                            Topic.subject_id == subject.id,
                            Topic.name == topic_name,
                        )
                        .all(),
                        f"topic {topic_name!r} under {subject_name!r}",
                    )
                    if topic is None:
                        topic = Topic(
                            name=topic_name,
                            description=topic_data.get("description"),
                            subject_id=subject.id,
                        )
                        db.add(topic)
                        db.flush()
                        stats["topics_created"] += 1
                    else:
                        stats["topics_reused"] += 1

                    quiz_data = topic_data["quiz"]
                    quiz_title = quiz_data["title"]
                    quizzes_for_topic = (
                        db.query(Quiz)
                        .filter(Quiz.topic_id == topic.id)
                        .order_by(Quiz.id)
                        .all()
                    )
                    # Reuse the sole quiz already attached to this topic even if
                    # it has a legacy title; do not create a second quiz.
                    quiz = one_or_none(
                        quizzes_for_topic,
                        f"quiz for topic {topic_name!r}",
                    )
                    if quiz is None:
                        quiz = Quiz(
                            title=quiz_title,
                            description=quiz_data.get("description"),
                            topic_id=topic.id,
                            created_by=admin.id,
                            is_active=1,
                        )
                        db.add(quiz)
                        db.flush()
                        stats["quizzes_created"] += 1
                    else:
                        stats["quizzes_reused"] += 1

                    existing_questions = (
                        db.query(Question)
                        .filter(Question.quiz_id == quiz.id)
                        .order_by(Question.id)
                        .all()
                    )
                    existing_count = len(existing_questions)
                    label = f"{subject_name} / {topic_name} (quiz id={quiz.id})"

                    if existing_count > QUESTIONS_PER_QUIZ:
                        raise RuntimeError(
                            f"{label} already has {existing_count} questions; "
                            f"the required maximum is {QUESTIONS_PER_QUIZ}. "
                            "Nothing was deleted. Review this quiz manually."
                        )

                    for existing in existing_questions:
                        validate_existing_question(existing, label)
                    stats["questions_reused"] += existing_count

                    existing_texts = {
                        normalise_question(q.question_text)
                        for q in existing_questions
                    }
                    current_count = existing_count

                    for item in quiz_data["questions"]:
                        if current_count >= QUESTIONS_PER_QUIZ:
                            break
                        key = normalise_question(item["question_text"])
                        if key in existing_texts:
                            continue
                        db.add(
                            Question(
                                question_text=item["question_text"],
                                options=item["options"],
                                correct_answer=item["correct_answer"],
                                explanation=item["explanation"],
                                quiz_id=quiz.id,
                            )
                        )
                        existing_texts.add(key)
                        current_count += 1
                        stats["questions_created"] += 1

                    db.flush()
                    verified_count = (
                        db.query(Question)
                        .filter(Question.quiz_id == quiz.id)
                        .count()
                    )
                    if verified_count != QUESTIONS_PER_QUIZ:
                        raise RuntimeError(
                            f"{label} has {verified_count} questions after seeding; "
                            f"expected {QUESTIONS_PER_QUIZ}. Transaction rolled back."
                        )
                    final_quiz_counts.append((label, verified_count))

            # Final catalogue verification: check the exact expected records
            # exist without deleting unrelated records already in the database.
            for subject_data in subjects_data:
                subject = db.query(Subject).filter(
                    Subject.name == subject_data["name"]
                ).one()
                topic_total = (
                    db.query(Topic)
                    .filter(Topic.subject_id == subject.id)
                    .count()
                )
                expected_names = {t["name"] for t in subject_data["topics"]}
                actual_names = {
                    row.name for row in db.query(Topic)
                    .filter(Topic.subject_id == subject.id).all()
                }
                if not expected_names.issubset(actual_names) or topic_total != 5:
                    raise RuntimeError(
                        f"Final topic verification failed for {subject.name!r}."
                    )

    return stats


def main() -> int:
    try:
        stats = seed()
    except Exception as exc:
        print("\nSEED FAILED — the transaction was rolled back.")
        print(f"Reason: {exc}")
        print("No existing rows were intentionally deleted or overwritten.")
        return 1

    print("\nCloudLab question bank seeding completed successfully.")
    print("Catalogue target: 4 subjects, 20 topics, 20 quizzes, 300 questions.")
    print("\nCreated:")
    print(f"  Subjects : {stats['subjects_created']}")
    print(f"  Topics   : {stats['topics_created']}")
    print(f"  Quizzes  : {stats['quizzes_created']}")
    print(f"  Questions: {stats['questions_created']}")
    print("\nReused:")
    print(f"  Subjects : {stats['subjects_reused']}")
    print(f"  Topics   : {stats['topics_reused']}")
    print(f"  Quizzes  : {stats['quizzes_reused']}")
    print(f"  Questions: {stats['questions_reused']}")
    print("\nVerified: each of the 20 catalogue quizzes has exactly 15 questions.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
