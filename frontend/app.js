const API_URL = "";

const loginSection = document.getElementById("loginSection");
const registerSection = document.getElementById("registerSection");
const dashboardSection = document.getElementById("dashboardSection");
const logoutBtn = document.getElementById("logoutBtn");

// ==========================================
// API HELPER
// ==========================================

async function apiRequest(endpoint, options = {}) {
  const token = sessionStorage.getItem("access_token");

  const headers = {
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let body = options.body;

  if (body && !(body instanceof FormData) && typeof body === "object") {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }

  const response = await fetch(API_URL + endpoint, {
    ...options,
    headers,
    body,
  });

  let data = null;

  if (response.status !== 204) {
    data = await response.json().catch(() => null);
  }

  if (!response.ok) {
    const detail = data?.detail;

    throw new Error(
      Array.isArray(detail)
        ? detail.map((item) => item.msg).join(", ")
        : detail || `Request failed: ${response.status}`,
    );
  }

  return data;
}

// ==========================================
// AUTHENTICATION
// ==========================================

document
  .getElementById("loginForm")
  .addEventListener("submit", async (event) => {
    event.preventDefault();

    const message = document.getElementById("loginMessage");
    message.textContent = "Logging in...";

    try {
      const data = await apiRequest("/auth/login", {
        method: "POST",
        body: {
          email: document.getElementById("email").value,
          password: document.getElementById("password").value,
        },
      });

      sessionStorage.setItem("access_token", data.access_token);
      sessionStorage.setItem("refresh_token", data.refresh_token);

      showDashboard(data.user);
      event.target.reset();
    } catch (error) {
      message.textContent = error.message;
    }
  });

document
  .getElementById("registerForm")
  .addEventListener("submit", async (event) => {
    event.preventDefault();

    const message = document.getElementById("registerMessage");
    message.textContent = "Creating account...";

    try {
      await apiRequest("/auth/register", {
        method: "POST",
        body: {
          full_name: document.getElementById("regName").value,
          email: document.getElementById("regEmail").value,
          password: document.getElementById("regPassword").value,
        },
      });

      message.textContent = "Account created successfully! Please log in.";

      event.target.reset();
    } catch (error) {
      message.textContent = error.message;
    }
  });

function showDashboard(user) {
  const isAdmin = user.role === "admin";
  const isStudent = user.role === "student";

  // Hide login and registration
  loginSection.classList.add("hidden");
  document.getElementById("registerSection").classList.add("hidden");

  // Show dashboard and logout button
  dashboardSection.classList.remove("hidden");
  logoutBtn.classList.remove("hidden");

  // Display user information
  document.getElementById("welcomeMessage").textContent =
    `Welcome, ${user.full_name}!`;

  document.getElementById("roleMessage").textContent =
    `Your account role: ${user.role.toUpperCase()}`;

  // Student dashboard: Subjects, Quizzes and My Performance
  document
    .querySelector(".dashboard-grid")
    .classList.toggle("hidden", !isStudent);

  // Admin dashboard: Administrator Management
  document.getElementById("adminSection").classList.toggle("hidden", !isAdmin);

  // Hide quiz-taking section until a student opens a quiz
  document.getElementById("quizSection").classList.add("hidden");

  // Load student information only for student accounts
  if (isStudent) {
    loadSubjects();
    loadQuizzes();
    loadAttempts();
  }

  // Load admin dropdowns only for admin accounts
  if (isAdmin) {
    loadAdminDropdowns();
  }
}

function logout() {
  sessionStorage.clear();
  location.reload();
}

function showRegister() {
  loginSection.classList.add("hidden");
  registerSection.classList.remove("hidden");
}

function showLogin() {
  registerSection.classList.add("hidden");
  loginSection.classList.remove("hidden");
}

// Restore an existing login after refreshing the page.
async function restoreSession() {
  const token = sessionStorage.getItem("access_token");

  if (!token) return;

  try {
    const user = await apiRequest("/auth/me");
    showDashboard(user);
  } catch (error) {
    sessionStorage.clear();
  }
}

// ==========================================
// DISPLAY HELPERS
// ==========================================

function displayItems(containerId, items, formatter) {
  const container = document.getElementById(containerId);
  container.replaceChildren();

  if (!items.length) {
    container.textContent = "No records found.";
    return;
  }

  items.forEach((item) => {
    const div = document.createElement("div");
    div.className = "result-item";
    div.textContent = formatter(item);
    container.appendChild(div);
  });
}

function populateSelect(selectId, items, placeholder, labelFunction) {
  const select = document.getElementById(selectId);

  if (!select) return;

  select.replaceChildren();

  const defaultOption = document.createElement("option");
  defaultOption.value = "";
  defaultOption.textContent = placeholder;
  select.appendChild(defaultOption);

  items.forEach((item) => {
    const option = document.createElement("option");

    option.value = item.id;
    option.textContent = labelFunction(item);

    select.appendChild(option);
  });
}

// ==========================================
// SUBJECTS
// ==========================================

async function loadSubjects() {
  const container = document.getElementById("subjectsList");
  container.replaceChildren();

  try {
    const subjects = await apiRequest("/subjects/");

    if (!subjects.length) {
      container.textContent = "No subjects available.";
      return;
    }

    subjects.forEach((subject) => {
      const button = document.createElement("button");

      button.textContent = subject.name;
      button.className = "subject-button";
      button.style.display = "block";
      button.style.width = "100%";
      button.style.marginBottom = "10px";

      button.addEventListener("click", () => {
        loadTopics(subject);
      });

      container.appendChild(button);
    });
  } catch (error) {
    container.textContent = error.message;
  }
}

// ==========================================
// TOPICS
// ==========================================

async function loadTopics(subject) {
  const container = document.getElementById("subjectsList");
  container.replaceChildren();

  const heading = document.createElement("h3");
  heading.textContent = `${subject.name} - Topics`;
  container.appendChild(heading);

  const backButton = document.createElement("button");
  backButton.textContent = "← Back to Subjects";
  backButton.addEventListener("click", loadSubjects);
  container.appendChild(backButton);

  try {
    const topics = await apiRequest(`/topics/subject/${subject.id}`);

    if (!topics.length) {
      container.append("No topics available for this subject.");
      return;
    }

    topics.forEach((topic) => {
      const item = document.createElement("div");
      item.className = "result-item";

      const button = document.createElement("button");
      button.textContent = topic.name;
      button.style.width = "100%";

      button.addEventListener("click", () => {
        loadTopicContent(topic, subject);
      });

      const description = document.createElement("p");
      description.textContent =
        topic.description || "No description available.";

      item.appendChild(button);
      item.appendChild(description);
      container.appendChild(item);
    });
  } catch (error) {
    container.append(error.message);
  }
}

// ==========================================
// TOPIC CONTENT: RESOURCES AND QUIZZES
// ==========================================

async function loadTopicContent(topic, subject) {
  const container = document.getElementById("subjectsList");
  container.replaceChildren();

  const heading = document.createElement("h3");
  heading.textContent = topic.name;
  container.appendChild(heading);

  const backButton = document.createElement("button");
  backButton.textContent = "← Back to Topics";

  backButton.addEventListener("click", () => {
    loadTopics(subject);
  });

  container.appendChild(backButton);

  // Learning resources
  const resourceHeading = document.createElement("h4");
  resourceHeading.textContent = "Learning Resources";
  container.appendChild(resourceHeading);

  try {
    const resources = await apiRequest(`/resources/topic/${topic.id}`);

    if (!resources.length) {
      container.append("No resources available.");
    }

    resources.forEach((resource) => {
      const item = document.createElement("div");
      item.className = "result-item";

      const title = document.createElement("p");
      title.textContent = resource.title;

      const description = document.createElement("p");
      description.textContent =
        resource.description || "No description available.";

      const fileName = document.createElement("small");
      fileName.textContent = resource.file_name;

      const downloadButton = document.createElement("button");
      downloadButton.textContent = "Download Resource";

      downloadButton.addEventListener("click", async () => {
        try {
          const data = await apiRequest(`/resources/${resource.id}/download`);

          window.open(data.download_url, "_blank", "noopener");
        } catch (error) {
          alert(error.message);
        }
      });

      item.append(title, description, fileName, downloadButton);
      container.appendChild(item);
    });
  } catch (error) {
    container.append(error.message);
  }

  // Related quizzes
  const quizHeading = document.createElement("h4");
  quizHeading.textContent = "Related Quizzes";
  container.appendChild(quizHeading);

  try {
    const quizzes = await apiRequest(`/quizzes/topic/${topic.id}`);

    if (!quizzes.length) {
      container.append("No quizzes available.");
    }

    quizzes.forEach((quiz) => {
      const button = document.createElement("button");
      button.textContent = `Take Quiz: ${quiz.title}`;

      button.addEventListener("click", () => {
        openQuiz(quiz);
      });

      container.appendChild(button);
    });
  } catch (error) {
    container.append(error.message);
  }
}

// ==========================================
// QUIZZES
// ==========================================

async function loadQuizzes() {
  const container = document.getElementById("quizzesList");
  container.replaceChildren();

  try {
    const quizzes = await apiRequest("/quizzes/");

    if (!quizzes.length) {
      container.textContent = "No quizzes available.";
      return;
    }

    quizzes.forEach((quiz) => {
      const button = document.createElement("button");

      button.textContent = `Take: ${quiz.title}`;
      button.style.display = "block";
      button.style.width = "100%";
      button.style.marginBottom = "10px";

      button.addEventListener("click", () => {
        openQuiz(quiz);
      });

      container.appendChild(button);
    });
  } catch (error) {
    container.textContent = error.message;
  }
}

async function openQuiz(quiz) {
  try {
    const questions = await apiRequest(`/quizzes/${quiz.id}/questions`);

    const section = document.getElementById("quizSection");
    const container = document.getElementById("questionsContainer");

    container.replaceChildren();

    document.getElementById("quizTitle").textContent = quiz.title;
    document.getElementById("quizResult").textContent = "";

    if (!questions.length) {
      container.textContent = "This quiz has no questions yet.";
      section.classList.remove("hidden");
      return;
    }

    questions.forEach((question, index) => {
      const card = document.createElement("div");
      card.className = "result-item";
      card.dataset.questionId = question.id;

      const heading = document.createElement("h3");
      heading.textContent = `${index + 1}. ${question.question_text}`;

      card.appendChild(heading);

      question.options.forEach((option) => {
        const label = document.createElement("label");
        const radio = document.createElement("input");

        radio.type = "radio";
        radio.name = `question-${question.id}`;
        radio.value = option;
        radio.required = true;
        radio.style.width = "auto";

        label.appendChild(radio);
        label.appendChild(document.createTextNode(option));

        card.appendChild(label);
      });

      container.appendChild(card);
    });

    document.getElementById("quizForm").dataset.quizId = quiz.id;

    section.classList.remove("hidden");
    section.scrollIntoView({ behavior: "smooth" });
  } catch (error) {
    document.getElementById("dashboardMessage").textContent = error.message;
  }
}

// ==========================================
// QUIZ SUBMISSION
// ==========================================

document
  .getElementById("quizForm")
  .addEventListener("submit", async (event) => {
    event.preventDefault();

    const quizId = event.currentTarget.dataset.quizId;

    const cards = document.querySelectorAll("#questionsContainer .result-item");

    const answers = [];

    cards.forEach((card) => {
      const selected = card.querySelector("input[type='radio']:checked");

      answers.push({
        question_id: Number(card.dataset.questionId),
        selected_answer: selected ? selected.value : null,
      });
    });

    try {
      const data = await apiRequest(`/quizzes/${quizId}/attempts`, {
        method: "POST",
        body: { answers },
      });

      document.getElementById("quizResult").textContent =
        `Your score: ${data.score}/${data.total_questions}`;

      await loadAttempts();
    } catch (error) {
      document.getElementById("quizResult").textContent = error.message;
    }
  });

// ==========================================
// PERFORMANCE HISTORY
// ==========================================

async function loadAttempts() {
  const container = document.getElementById("attemptsList");
  container.replaceChildren();

  try {
    const attempts = await apiRequest("/quizzes/attempts/me");

    if (!attempts.length) {
      container.textContent = "You have not attempted any quizzes yet.";
      return;
    }

    attempts.forEach((attempt) => {
      const item = document.createElement("div");
      item.className = "result-item";

      const score = document.createElement("p");
      score.textContent = `Quiz ${attempt.quiz_id}: ${attempt.score}/${attempt.total_questions}`;

      const date = document.createElement("small");
      date.textContent = new Date(attempt.submitted_at).toLocaleString();

      item.append(score, date);
      container.appendChild(item);
    });
  } catch (error) {
    container.textContent = error.message;
  }
}

// ==========================================
// ADMIN: CREATE SUBJECT
// ==========================================

document
  .getElementById("subjectForm")
  .addEventListener("submit", async (event) => {
    event.preventDefault();

    const message = document.getElementById("subjectMessage");
    message.textContent = "Creating subject...";

    try {
      await apiRequest("/subjects/", {
        method: "POST",
        body: {
          name: document.getElementById("subjectName").value,
          description:
            document.getElementById("subjectDescription").value || null,
        },
      });

      message.textContent = "Subject created successfully!";

      event.target.reset();

      await loadSubjects();
      await loadAdminDropdowns();
    } catch (error) {
      message.textContent = error.message;
    }
  });

// ==========================================
// ADMIN DROPDOWNS
// ==========================================

async function loadAdminDropdowns() {
  try {
    const subjects = await apiRequest("/subjects/");
    const quizzes = await apiRequest("/quizzes/");

    populateSelect(
      "topicSubjectId",
      subjects,
      "Choose a subject",
      (item) => item.name,
    );

    populateSelect(
      "quizSubjectSelect",
      subjects,
      "Choose a subject",
      (item) => item.name,
    );

    populateSelect(
      "questionQuizId",
      quizzes,
      "Choose a quiz",
      (item) => item.title,
    );

    const allTopics = [];

    for (const subject of subjects) {
      const topics = await apiRequest(`/topics/subject/${subject.id}`);

      topics.forEach((topic) => {
        allTopics.push({
          ...topic,
          subjectName: subject.name,
        });
      });
    }

    populateSelect(
      "resourceTopicId",
      allTopics,
      "Choose a topic",
      (item) => `${item.subjectName} - ${item.name}`,
    );
  } catch (error) {
    document.getElementById("dashboardMessage").textContent =
      `Unable to load admin dropdowns: ${error.message}`;
  }
}

// ==========================================
// ADMIN: CREATE TOPIC
// ==========================================

document
  .getElementById("topicForm")
  .addEventListener("submit", async (event) => {
    event.preventDefault();

    const message = document.getElementById("topicMessage");
    message.textContent = "Creating topic...";

    try {
      await apiRequest("/topics/", {
        method: "POST",
        body: {
          name: document.getElementById("topicName").value,
          description:
            document.getElementById("topicDescription").value || null,
          subject_id: Number(document.getElementById("topicSubjectId").value),
        },
      });

      message.textContent = "Topic created successfully!";

      event.target.reset();

      await loadAdminDropdowns();
    } catch (error) {
      message.textContent = error.message;
    }
  });

// ==========================================
// ADMIN: SELECT TOPIC WHEN SUBJECT CHANGES
// ==========================================

document
  .getElementById("quizSubjectSelect")
  .addEventListener("change", async (event) => {
    const subjectId = event.target.value;
    const topicSelect = document.getElementById("quizTopicId");

    topicSelect.replaceChildren();

    if (!subjectId) {
      topicSelect.disabled = true;

      const option = document.createElement("option");
      option.value = "";
      option.textContent = "Select a subject first";
      topicSelect.appendChild(option);

      return;
    }

    try {
      const topics = await apiRequest(`/topics/subject/${subjectId}`);

      populateSelect(
        "quizTopicId",
        topics,
        "Choose a topic",
        (item) => item.name,
      );

      topicSelect.disabled = false;
    } catch (error) {
      topicSelect.disabled = true;
      document.getElementById("quizMessage").textContent = error.message;
    }
  });

// ==========================================
// ADMIN: CREATE QUIZ
// ==========================================

document
  .getElementById("quizFormAdmin")
  .addEventListener("submit", async (event) => {
    event.preventDefault();

    const message = document.getElementById("quizMessage");
    message.textContent = "Creating quiz...";

    try {
      await apiRequest("/quizzes/", {
        method: "POST",
        body: {
          title: document.getElementById("quizTitleInput").value,
          description: document.getElementById("quizDescription").value || null,
          topic_id: Number(document.getElementById("quizTopicId").value),
        },
      });

      message.textContent = "Quiz created successfully!";

      event.target.reset();

      document.getElementById("quizTopicId").disabled = true;

      await loadQuizzes();
      await loadAdminDropdowns();
    } catch (error) {
      message.textContent = error.message;
    }
  });

// ==========================================
// ADMIN: ADD QUIZ QUESTION
// ==========================================

document
  .getElementById("questionForm")
  .addEventListener("submit", async (event) => {
    event.preventDefault();

    const message = document.getElementById("questionMessage");
    message.textContent = "Adding question...";

    const options = document
      .getElementById("questionOptions")
      .value.split("\n")
      .map((option) => option.trim())
      .filter((option) => option.length > 0);

    const correctAnswer = document.getElementById("correctAnswer").value.trim();

    if (options.length < 2) {
      message.textContent = "Please provide at least two options.";
      return;
    }

    if (!options.includes(correctAnswer)) {
      message.textContent =
        "The correct answer must exactly match one of the options.";
      return;
    }

    const quizId = document.getElementById("questionQuizId").value;

    try {
      await apiRequest(`/quizzes/${quizId}/questions`, {
        method: "POST",
        body: {
          question_text: document.getElementById("questionText").value,
          options,
          correct_answer: correctAnswer,
          explanation:
            document.getElementById("questionExplanation").value || null,
        },
      });

      message.textContent = "Question added successfully!";
      event.target.reset();
    } catch (error) {
      message.textContent = error.message;
    }
  });

// ==========================================
// ADMIN: UPLOAD LEARNING RESOURCE TO S3
// ==========================================

document
  .getElementById("resourceForm")
  .addEventListener("submit", async (event) => {
    event.preventDefault();

    const message = document.getElementById("resourceMessage");
    message.textContent = "Uploading resource...";

    const formData = new FormData();

    formData.append("title", document.getElementById("resourceTitle").value);

    formData.append(
      "description",
      document.getElementById("resourceDescription").value,
    );

    formData.append(
      "topic_id",
      document.getElementById("resourceTopicId").value,
    );

    formData.append("file", document.getElementById("resourceFile").files[0]);

    try {
      await apiRequest("/resources/", {
        method: "POST",
        body: formData,
      });

      message.textContent = "Resource uploaded successfully to CloudLab!";

      event.target.reset();
    } catch (error) {
      message.textContent = error.message;
    }
  });

// ==========================================
// START APPLICATION
// ==========================================

restoreSession();
