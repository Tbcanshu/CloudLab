# CloudLab question-bank seeding

This folder contains the complete question bank and an idempotent seeding script for the existing CloudLab backend.

## Files

- `backend/seed_content.py` — seeds the existing PostgreSQL database through the project's SQLAlchemy session and models.
- `backend/question_bank.json` — the complete authored question bank: 4 subjects, 20 topics, 20 quizzes and 300 multiple-choice questions.
- `backend/app/models/models.py` and `backend/app/database/connection.py` — the original project files used by the script; they are not replaced.

## Catalogue and content

The bank follows the exact subject and topic names supplied for CloudLab. Every topic has one quiz with 15 questions. Each question has four distinct options, one correct answer that exactly matches an option, and an explanation. There is no difficulty field.

The correct answer positions are mixed across A–D. Question text is unique across the 300-question bank.

## Before running

1. Keep your existing `backend/.env` file in place. The original `.env` was deliberately not included in this deliverable because it can contain database credentials.
2. Confirm that `DATABASE_URL` in `backend/.env` points to your existing PostgreSQL database.
3. Confirm that the database already contains an account whose `users.role` is `admin`.
4. Run the command from the `backend` directory so the `app` package is importable.

## Windows PowerShell commands

Open PowerShell in your CloudLab project and run:

```powershell
cd C:\path\to\CloudLab\backend

# If your existing virtual environment is in backend\.venv:
.\.venv\Scripts\Activate.ps1

# If dependencies are not installed in that environment:
python -m pip install -r requirements.txt

# Seed the database:
python seed_content.py
```

Replace `C:\path\to\CloudLab` with the actual location of your project. If PowerShell blocks activation for this session, run:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

If you do not have a virtual environment, create one first:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python seed_content.py
```

## PostgreSQL verification queries

Run these in pgAdmin Query Tool or `psql` after the script completes.

### 1. Count the four catalogue subjects

```sql
SELECT COUNT(*) AS subject_count
FROM subjects
WHERE name IN (
  'Computer Science',
  'Information Technology',
  'Artificial Intelligence',
  'Cloud Computing'
);
```

Expected: `4`.

### 2. Count the twenty catalogue topics

```sql
SELECT COUNT(*) AS topic_count
FROM topics t
JOIN subjects s ON s.id = t.subject_id
WHERE
  (s.name = 'Computer Science' AND t.name IN (
    'Introduction to Programming',
    'Data Structures and Algorithms',
    'Object-Oriented Programming',
    'Database Management Systems',
    'Software Engineering'
  ))
  OR
  (s.name = 'Information Technology' AND t.name IN (
    'Computer Fundamentals',
    'Operating Systems',
    'Computer Networks',
    'Cybersecurity Fundamentals',
    'Web Technologies'
  ))
  OR
  (s.name = 'Artificial Intelligence' AND t.name IN (
    'Introduction to Artificial Intelligence',
    'Machine Learning Fundamentals',
    'Deep Learning and Neural Networks',
    'Natural Language Processing',
    'Computer Vision'
  ))
  OR
  (s.name = 'Cloud Computing' AND t.name IN (
    'Introduction to Cloud Computing',
    'Cloud Service Models (IaaS, PaaS and SaaS)',
    'Cloud Deployment Models',
    'Cloud Storage and Virtualisation',
    'Cloud Security and Infrastructure Management'
  ));
```

Expected: `20`.

### 3. Count quizzes attached to the catalogue topics

```sql
SELECT COUNT(*) AS quiz_count
FROM quizzes q
JOIN topics t ON t.id = q.topic_id
JOIN subjects s ON s.id = t.subject_id
WHERE s.name IN (
  'Computer Science',
  'Information Technology',
  'Artificial Intelligence',
  'Cloud Computing'
);
```

Expected: `20` if the database has one quiz per catalogue topic and no extra quizzes under those subjects.

### 4. Count questions in those catalogue quizzes

```sql
SELECT COUNT(*) AS question_count
FROM questions q
JOIN quizzes z ON z.id = q.quiz_id
JOIN topics t ON t.id = z.topic_id
JOIN subjects s ON s.id = t.subject_id
WHERE s.name IN (
  'Computer Science',
  'Information Technology',
  'Artificial Intelligence',
  'Cloud Computing'
);
```

Expected: `300` if there are exactly 20 catalogue quizzes and each has 15 questions.

### 5. Verify each quiz individually

```sql
SELECT
  s.name AS subject,
  t.name AS topic,
  z.title AS quiz,
  COUNT(q.id) AS question_count
FROM subjects s
JOIN topics t ON t.subject_id = s.id
JOIN quizzes z ON z.topic_id = t.id
LEFT JOIN questions q ON q.quiz_id = z.id
WHERE s.name IN (
  'Computer Science',
  'Information Technology',
  'Artificial Intelligence',
  'Cloud Computing'
)
GROUP BY s.name, t.name, z.id, z.title
ORDER BY s.name, t.name;
```

Every catalogue quiz should show `15`.

### 6. Confirm the existing admin account

```sql
SELECT id, full_name, email, role
FROM users
WHERE LOWER(role) = 'admin';
```

The script uses the first matching admin ID. It does not create an account.

## Safety and reruns

- The script uses one database transaction. If a validation or database error occurs, the transaction is rolled back.
- Existing subjects, topics, quizzes and questions are reused; the script does not delete existing rows or overwrite their content.
- If a quiz has fewer than 15 questions, missing questions are added from the bank until it reaches 15.
- If a quiz already has exactly 15 valid questions, they are preserved.
- If a quiz has more than 15 questions, duplicate topic/quiz records, or malformed existing question options, the script stops and rolls back. It does not choose records to delete.
- Running the script again is safe: it detects existing catalogue records and question text and does not insert the same question twice.
- The script does not create tables, alter columns, add a difficulty field, modify Pydantic schemas or change API routers.

### If an error occurs

1. Read the error printed after `SEED FAILED`. The script will have rolled back its transaction.
2. For a missing admin, verify that the intended existing user has `role = 'admin'`.
3. For a connection error, check the local `backend/.env` and PostgreSQL availability. Do not share database passwords in chat.
4. For duplicate records or a quiz with more than 15 questions, inspect the affected subject/topic/quiz in pgAdmin and take a database backup before making any manual correction.
5. For malformed existing questions, correct the affected records manually after backing up. The script intentionally does not rewrite or delete them.
6. Rerun `python seed_content.py` after the issue is resolved.

**Important:** If your database already has a quiz with 15 questions, the script preserves those questions rather than replacing them with the new bank. If you want to replace existing question content, first export/backup those rows and make that a separate, deliberate migration.
