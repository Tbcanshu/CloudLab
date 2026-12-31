const API_URL = "";

let currentUser = null;
let subjectsCache = [];
let activeSubject = null;
let activeTopic = null;
let activeQuiz = null;
let currentPage = "dashboard";
let toastTimer = null;

async function apiRequest(endpoint, options = {}) {
  const token = sessionStorage.getItem("access_token");
  const headers = { ...(options.headers || {}) };

  if (token) headers.Authorization = `Bearer ${token}`;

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
        ? detail.map((x) => x.msg).join(", ")
        : detail || `Request failed: ${response.status}`,
    );
  }

  return data;
}

function el(tag, className, text) {
  const node = document.createElement(tag);

  if (className) node.className = className;
  if (text !== undefined && text !== null) {
    node.textContent = text;
  }

  return node;
}

function showToast(message) {
  const toast = document.getElementById("toast");

  toast.textContent = message;
  toast.classList.remove("hidden");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => toast.classList.add("hidden"), 3200);
}

function setMessage(id, message, isError = false) {
  const node = document.getElementById(id);

  if (!node) return;

  node.textContent = message;
  node.style.color = isError ? "#c45e59" : "";
}

function setLoading(container, message = "Loading…") {
  container.replaceChildren(el("div", "loading-card", message));
}

function go(page, data = {}, addHistory = true) {
  if (data.subject) activeSubject = data.subject;
  if (data.topic) activeTopic = data.topic;
  if (data.quiz) activeQuiz = data.quiz;

  currentPage = page;

  document.querySelectorAll(".page").forEach((p) => p.classList.add("hidden"));

  const pageNode = document.getElementById(`${page}Page`);

  if (pageNode) pageNode.classList.remove("hidden");

  document
    .querySelectorAll(".nav-link")
    .forEach((link) =>
      link.classList.toggle(
        "active",
        link.dataset.nav === page ||
          (page === "subjectDetail" && link.dataset.nav === "subjects") ||
          (page === "topicDetail" && link.dataset.nav === "subjects") ||
          (page === "quiz" && link.dataset.nav === "quizzes"),
      ),
    );

  if (addHistory) {
    const route =
      page === "subjectDetail"
        ? `#/subject/${activeSubject?.id || ""}`
        : page === "topicDetail"
          ? `#/topic/${activeTopic?.id || ""}`
          : page === "quiz"
            ? `#/quiz/${activeQuiz?.id || ""}`
            : `#/${page}`;

    history.pushState(
      {
        page,
        subject: activeSubject?.id,
        topic: activeTopic?.id,
        quiz: activeQuiz?.id,
      },
      "",
      route,
    );
  }

  if (page === "subjects") renderSubjectsPage();
  if (page === "subjectDetail" && activeSubject) {
    renderSubjectDetail(activeSubject);
  }
  if (page === "topicDetail" && activeTopic) {
    renderTopicDetail(activeTopic);
  }
  if (page === "quizzes") loadQuizzes();
  if (page === "performance") loadAttempts(true);
  if (page === "admin") loadAdminDropdowns();

  window.scrollTo({ top: 0, behavior: "smooth" });
}

window.addEventListener("popstate", () => {
  const hash = location.hash;

  if (hash.startsWith("#/subject/")) {
    const subject = subjectsCache.find(
      (s) => String(s.id) === hash.split("/")[2],
    );

    if (subject) go("subjectDetail", { subject }, false);
  } else if (hash.startsWith("#/topic/")) {
    if (activeTopic) go("topicDetail", { topic: activeTopic }, false);
    else go("subjects", {}, false);
  } else if (hash.startsWith("#/quiz/")) {
    if (activeQuiz) go("quiz", { quiz: activeQuiz }, false);
    else go("quizzes", {}, false);
  } else {
    const page = hash.replace("#/", "") || "dashboard";

    go(
      ["dashboard", "subjects", "quizzes", "performance", "admin"].includes(
        page,
      )
        ? page
        : "dashboard",
      {},
      false,
    );
  }
});

function showLogin() {
  document.getElementById("registerSection").classList.add("hidden");
  document.getElementById("loginSection").classList.remove("hidden");
}

function showRegister() {
  document.getElementById("loginSection").classList.add("hidden");
  document.getElementById("registerSection").classList.remove("hidden");
}

function logout() {
  sessionStorage.clear();
  currentUser = null;
  location.hash = "";
  location.reload();
}

function showDashboard(user) {
  currentUser = user;

  document.getElementById("authShell").classList.add("hidden");
  document.getElementById("appShell").classList.remove("hidden");
  document.getElementById("logoutBtn").classList.remove("hidden");
  document.getElementById("topbarUser").classList.remove("hidden");

  const name = user.full_name || "Student";

  document.getElementById("userShortName").textContent = name;

  document.getElementById("userInitials").textContent = name
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0])
    .join("")
    .toUpperCase();

  document.getElementById("welcomeMessage").textContent =
    `Good to see you, ${name.split(" ")[0]}.`;

  document.getElementById("roleMessage").textContent =
    user.role === "admin"
      ? "Manage the learning content available across CloudLab."
      : "Every small step brings you closer to your learning goals.";

  const admin = user.role === "admin";

  document.getElementById("adminNav").classList.toggle("hidden", !admin);

  if (admin) {
    go("admin", {}, false);
  } else {
    go("dashboard", {}, false);
    loadDashboard();
  }
}

async function restoreSession() {
  if (!sessionStorage.getItem("access_token")) return;

  try {
    showDashboard(await apiRequest("/auth/me"));
  } catch {
    sessionStorage.clear();
  }
}

// LOGIN
document
  .getElementById("loginForm")
  .addEventListener("submit", async (event) => {
    event.preventDefault();

    setMessage("loginMessage", "Signing you in…");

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

      event.target.reset();

      showDashboard(data.user);
    } catch (error) {
      setMessage("loginMessage", error.message, true);
    }
  });

// REGISTRATION
document
  .getElementById("registerForm")
  .addEventListener("submit", async (event) => {
    event.preventDefault();

    setMessage("registerMessage", "Creating your account…");

    try {
      await apiRequest("/auth/register", {
        method: "POST",
        body: {
          full_name: document.getElementById("regName").value,
          email: document.getElementById("regEmail").value,
          password: document.getElementById("regPassword").value,
        },
      });

      event.target.reset();

      setMessage("registerMessage", "Account created. You can sign in now.");

      setTimeout(showLogin, 900);
    } catch (error) {
      setMessage("registerMessage", error.message, true);
    }
  });

async function fetchSubjects() {
  subjectsCache = await apiRequest("/subjects/");
  return subjectsCache;
}

function makeSubjectCard(subject, compact = false) {
  const card = el("article", "subject-card");

  card.tabIndex = 0;
  card.setAttribute("role", "button");

  const top = el("div", "subject-card-top");

  top.append(el("span", "subject-symbol", "▤"), el("span", "muted small", "↗"));

  const title = el("h3", "", subject.name);

  const desc = el(
    "p",
    "",
    subject.description ||
      "Explore the topics and learning materials in this subject.",
  );

  const meta = el("div", "subject-meta");

  meta.append(
    el("span", "topic-count", "Topics available"),
    el("strong", "", "Explore"),
  );

  const cta = el("div", "subject-cta");

  cta.append(el("span", "", "View subject overview"), el("span", "", "→"));

  card.append(top, title, desc, meta, cta);

  const open = () => openSubjectModal(subject);

  card.addEventListener("click", open);

  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      open();
    }
  });

  apiRequest(`/topics/subject/${subject.id}`)
    .then((topics) => {
      meta.querySelector(".topic-count").textContent =
        `${topics.length} ${topics.length === 1 ? "topic" : "topics"}`;
    })
    .catch(() => {});

  return card;
}

async function loadDashboard() {
  const subjectsHost = document.getElementById("dashboardSubjects");
  const attemptsHost = document.getElementById("dashboardAttempts");

  setLoading(subjectsHost, "Loading your subjects…");
  setLoading(attemptsHost, "Loading recent activity…");

  try {
    const [subjects, quizzes, attempts] = await Promise.all([
      fetchSubjects(),
      apiRequest("/quizzes/"),
      apiRequest("/quizzes/attempts/me"),
    ]);

    document.getElementById("statSubjects").textContent = subjects.length;
    document.getElementById("statQuizzes").textContent = quizzes.length;
    document.getElementById("statAttempts").textContent = attempts.length;

    subjectsHost.replaceChildren();

    if (!subjects.length) {
      subjectsHost.append(
        el("div", "loading-card", "No subjects are available yet."),
      );
    } else {
      subjects
        .slice(0, 3)
        .forEach((s) => subjectsHost.append(makeSubjectCard(s, true)));
    }

    renderAttemptRows(attempts.slice(0, 3), attemptsHost);
  } catch (error) {
    setLoading(subjectsHost, error.message);
    setLoading(attemptsHost, "Activity could not be loaded.");
  }
}

async function renderSubjectsPage() {
  const host = document.getElementById("subjectsPageList");

  setLoading(host, "Loading subjects…");

  try {
    const subjects = await fetchSubjects();

    document.getElementById("subjectCount").textContent =
      `${subjects.length} ${subjects.length === 1 ? "subject" : "subjects"}`;

    host.replaceChildren();

    if (!subjects.length) {
      host.append(el("div", "loading-card", "No subjects are available yet."));
    } else {
      subjects.forEach((s) => host.append(makeSubjectCard(s)));
    }
  } catch (error) {
    setLoading(host, error.message);
  }
}

function filterSubjects() {
  const query = document
    .getElementById("subjectSearch")
    .value.trim()
    .toLowerCase();

  document
    .querySelectorAll("#subjectsPageList .subject-card")
    .forEach((card) => {
      card.classList.toggle(
        "hidden",
        !card.textContent.toLowerCase().includes(query),
      );
    });
}

function openSubjectModal(subject) {
  activeSubject = subject;

  document.getElementById("modalSubjectName").textContent = subject.name;

  document.getElementById("modalSubjectDescription").textContent =
    subject.description ||
    "Explore the topics, resources, and quizzes available in this subject.";

  document.getElementById("modalTopicCount").textContent = "Loading topics…";

  document.getElementById("subjectModal").classList.remove("hidden");

  apiRequest(`/topics/subject/${subject.id}`)
    .then((topics) => {
      if (activeSubject?.id === subject.id) {
        document.getElementById("modalTopicCount").textContent =
          `${topics.length} ${topics.length === 1 ? "topic" : "topics"}`;
      }
    })
    .catch(
      () =>
        (document.getElementById("modalTopicCount").textContent =
          "Topic details available inside"),
    );

  document.getElementById("exploreSubjectBtn").onclick = () => {
    closeSubjectModal();
    go("subjectDetail", { subject });
  };
}

function closeSubjectModal() {
  document.getElementById("subjectModal").classList.add("hidden");
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeSubjectModal();
});

async function renderSubjectDetail(subject) {
  const host = document.getElementById("subjectDetailContent");

  setLoading(host, "Loading subject topics…");

  try {
    const topics = await apiRequest(`/topics/subject/${subject.id}`);

    host.replaceChildren();

    const hero = el("div", "detail-hero");

    hero.append(
      el("div", "eyebrow", "SUBJECT OVERVIEW"),
      el("h1", "", subject.name),
      el(
        "p",
        "",
        subject.description ||
          "Explore the topics and resources available in this subject.",
      ),
    );

    const stats = el("div", "detail-stats");

    stats.append(
      el("span", "", `${topics.length} topics`),
      el("span", "", "Structured revision and practice"),
    );

    hero.append(stats);

    host.append(
      hero,
      el("h2", "topic-section-title", "Topics in this subject"),
    );

    const list = el("div", "topic-list");

    if (!topics.length) {
      list.append(
        el("div", "loading-card", "There are no topics in this subject yet."),
      );
    }

    topics.forEach((topic, index) => {
      const row = el("article", "topic-card");

      row.append(el("div", "topic-number", String(index + 1).padStart(2, "0")));

      const main = el("div", "topic-card-main");

      main.append(
        el("h3", "", topic.name),
        el(
          "p",
          "",
          topic.description ||
            "Open this topic to view study resources and related quizzes.",
        ),
      );

      row.append(main);

      const button = el(
        "button",
        "btn btn-outline btn-small",
        "Explore topic →",
      );

      button.type = "button";

      button.addEventListener("click", () =>
        go("topicDetail", { topic, subject }),
      );

      row.append(button);
      list.append(row);
    });

    host.append(list);
  } catch (error) {
    setLoading(host, error.message);
  }
}

async function renderTopicDetail(topic) {
  const host = document.getElementById("topicDetailContent");

  setLoading(host, "Loading topic resources and quizzes…");

  const subject =
    activeSubject || subjectsCache.find((s) => s.id === topic.subject_id);

  document.getElementById("backToSubject").onclick = () =>
    subject ? go("subjectDetail", { subject }) : go("subjects");

  try {
    const [resources, quizzes] = await Promise.all([
      apiRequest(`/resources/topic/${topic.id}`),
      apiRequest(`/quizzes/topic/${topic.id}`),
    ]);

    host.replaceChildren();

    const hero = el("div", "detail-hero");

    hero.append(
      el("div", "eyebrow", subject?.name || "TOPIC"),
      el("h1", "", topic.name),
      el(
        "p",
        "",
        topic.description ||
          "Study the materials below and check your understanding with a practice quiz.",
      ),
    );

    host.append(hero);

    host.append(el("h2", "topic-section-title", "Learning resources"));

    const resourceList = el("div", "resource-list");

    if (!resources.length) {
      resourceList.append(
        el(
          "div",
          "loading-card",
          "No learning resources have been added to this topic yet.",
        ),
      );
    }

    resources.forEach((resource) => {
      const row = el("article", "resource-card");

      const ext = (
        resource.file_type ||
        resource.file_name?.split(".").pop() ||
        "FILE"
      )
        .toUpperCase()
        .replace(".", "");

      row.append(el("div", "file-icon", ext.slice(0, 4)));

      const main = el("div", "resource-main");

      main.append(
        el("strong", "", resource.title),
        el(
          "p",
          "",
          resource.description || "Learning material for this topic.",
        ),
        el("small", "", resource.file_name || "Attached resource"),
      );

      row.append(main);

      const button = el("button", "btn btn-outline btn-small", "Download");

      button.addEventListener("click", async () => {
        try {
          const data = await apiRequest(`/resources/${resource.id}/download`);

          window.open(data.download_url, "_blank", "noopener");
        } catch (error) {
          showToast(error.message);
        }
      });

      row.append(button);
      resourceList.append(row);
    });

    host.append(resourceList);

    host.append(el("h2", "topic-section-title", "Related quizzes"));

    const quizList = el("div", "quiz-grid");

    if (!quizzes.length) {
      quizList.append(
        el(
          "div",
          "loading-card",
          "No quizzes have been added to this topic yet.",
        ),
      );
    }

    quizzes.forEach((quiz) => quizList.append(makeQuizCard(quiz)));

    host.append(quizList);
  } catch (error) {
    setLoading(host, error.message);
  }
}

function makeQuizCard(quiz) {
  const card = el("article", "quiz-card");

  card.append(el("div", "file-icon", "✓"));

  const main = el("div", "quiz-main");

  main.append(
    el("strong", "", quiz.title),
    el("p", "", quiz.description || "Test your understanding of this topic."),
  );

  card.append(main);

  const btn = el("button", "btn btn-primary btn-small", "Start quiz →");

  btn.addEventListener("click", () => openQuiz(quiz));

  card.append(btn);

  return card;
}

async function loadQuizzes() {
  const host = document.getElementById("quizzesList");

  setLoading(host, "Loading quizzes…");

  try {
    const quizzes = await apiRequest("/quizzes/");

    host.replaceChildren();

    if (!quizzes.length) {
      host.append(el("div", "loading-card", "No quizzes are available yet."));
    } else {
      quizzes.forEach((q) => host.append(makeQuizCard(q)));
    }
  } catch (error) {
    setLoading(host, error.message);
  }
}

async function openQuiz(quiz) {
  activeQuiz = quiz;

  go("quiz", { quiz });

  const host = document.getElementById("questionsContainer");

  setLoading(host, "Loading quiz questions…");

  document.getElementById("quizTitle").textContent = quiz.title;
  document.getElementById("quizResult").replaceChildren();

  const submitButton = document.querySelector("#quizForm button[type=submit]");

  if (submitButton) submitButton.disabled = false;

  try {
    const questions = await apiRequest(`/quizzes/${quiz.id}/questions`);

    host.replaceChildren();

    if (!questions.length) {
      host.append(el("div", "loading-card", "This quiz has no questions yet."));
      return;
    }

    questions.forEach((question, index) => {
      const card = el("article", "question-card");

      card.dataset.questionId = question.id;

      card.append(el("h3", "", `${index + 1}. ${question.question_text}`));

      question.options.forEach((option) => {
        const label = el("label", "answer-option");

        const radio = document.createElement("input");

        radio.type = "radio";
        radio.name = `question-${question.id}`;
        radio.value = option;
        radio.required = true;

        label.append(radio, document.createTextNode(option));

        card.append(label);
      });

      host.append(card);
    });

    document.getElementById("quizForm").dataset.quizId = quiz.id;
  } catch (error) {
    setLoading(host, error.message);
  }
}

// RENDER QUESTION-BY-QUESTION QUIZ REVIEW
function renderAttemptReview(review, host) {
  const reviewContainer = el("div", "quiz-review");

  const summary = el("div", "review-summary");

  summary.append(
    el("h2", "", "Quiz Review"),
    el(
      "p",
      "",
      `You scored ${review.score} out of ${review.total_questions}. Review your answers below.`,
    ),
  );

  reviewContainer.append(summary);

  review.answers.forEach((answer, index) => {
    const questionCard = el("article", "review-question");

    const status = el(
      "span",
      `review-status ${answer.is_correct ? "correct" : "incorrect"}`,
      answer.is_correct ? "✓ Correct" : "✕ Incorrect",
    );

    questionCard.append(
      status,
      el("h3", "", `${index + 1}. ${answer.question_text}`),
    );

    answer.options.forEach((option) => {
      let optionClass = "review-option";

      if (option === answer.correct_answer) {
        optionClass += " correct";
      } else if (option === answer.selected_answer && !answer.is_correct) {
        optionClass += " incorrect";
      }

      const optionElement = el("div", optionClass, option);

      if (option === answer.correct_answer) {
        optionElement.append(document.createTextNode(" — Correct answer"));
      } else if (option === answer.selected_answer) {
        optionElement.append(document.createTextNode(" — Your answer"));
      }

      questionCard.append(optionElement);
    });

    if (answer.explanation) {
      const explanation = el("div", "review-explanation");

      explanation.append(
        el("strong", "", "Explanation: "),
        document.createTextNode(answer.explanation),
      );

      questionCard.append(explanation);
    }

    reviewContainer.append(questionCard);
  });

  host.append(reviewContainer);
}

// STUDENT QUIZ SUBMISSION
const quizForm = document.getElementById("quizForm");

if (quizForm) {
  quizForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const form = event.currentTarget;
    const quizId = form.dataset.quizId;

    const cards = [
      ...document.querySelectorAll("#questionsContainer .question-card"),
    ];

    if (!quizId || cards.length === 0) {
      showToast("Quiz questions could not be found. Please reload the quiz.");
      return;
    }

    const answers = cards.map((card) => {
      const selectedInput = card.querySelector('input[type="radio"]:checked');

      return {
        question_id: Number(card.dataset.questionId),
        selected_answer: selectedInput ? selectedInput.value : null,
      };
    });

    const result = document.getElementById("quizResult");

    const submitButton = form.querySelector('button[type="submit"]');

    if (result) {
      result.replaceChildren(el("div", "", "Submitting your answers…"));
    }

    if (submitButton) {
      submitButton.disabled = true;
    }

    try {
      const data = await apiRequest(`/quizzes/${quizId}/attempts`, {
        method: "POST",
        body: { answers },
      });

      if (result) {
        result.replaceChildren();

        result.append(
          el(
            "div",
            "quiz-result",
            `Your score: ${data.score}/${data.total_questions}`,
          ),
        );

        renderAttemptReview(data, result);
      }

      showToast("Quiz submitted successfully.");
    } catch (error) {
      if (result) {
        result.textContent = error.message;
      } else {
        showToast(error.message);
      }

      if (submitButton) {
        submitButton.disabled = false;
      }
    }
  });
}

// QUIZ ATTEMPT HISTORY

function renderAttemptRows(attempts, host) {
  host.replaceChildren();

  if (!attempts.length) {
    host.append(
      el("div", "loading-card", "You have not attempted any quizzes yet."),
    );
    return;
  }

  attempts.forEach((attempt) => {
    const row = el("article", "activity-row");

    const left = el("div", "");

    left.append(
      el(
        "div",
        "activity-title",
        attempt.quiz_title || `Quiz ${attempt.quiz_id}`,
      ),
      el(
        "div",
        "activity-date",
        attempt.submitted_at
          ? new Date(attempt.submitted_at).toLocaleString()
          : "Submitted",
      ),
    );

    row.append(
      left,
      el("span", "score-pill", `${attempt.score}/${attempt.total_questions}`),
    );

    // Make previous attempts clickable on the Performance page
    if (host.id === "attemptsList") {
      row.classList.add("clickable");
      row.tabIndex = 0;
      row.setAttribute("role", "button");
      row.setAttribute("aria-label", "Review this quiz attempt");

      const arrow = el("span", "attempt-arrow", "→");
      row.append(arrow);

      const openReview = () => openAttemptReview(attempt);

      row.addEventListener("click", openReview);

      row.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openReview();
        }
      });
    }

    host.append(row);
  });
}

async function openAttemptReview(attempt) {
  const attemptsList = document.getElementById("attemptsList");

  if (!attemptsList) return;

  // Create a review area if it does not already exist
  let reviewHost = document.getElementById("attemptReviewHost");

  if (!reviewHost) {
    reviewHost = el("div", "attempt-review-host");
    reviewHost.id = "attemptReviewHost";
    attemptsList.parentNode.insertBefore(reviewHost, attemptsList);
  }

  reviewHost.replaceChildren(
    el("div", "loading-card", "Loading your previous quiz review…"),
  );

  reviewHost.scrollIntoView({
    behavior: "smooth",
    block: "start",
  });

  try {
    const review = await apiRequest(`/quizzes/attempts/${attempt.id}/review`);

    reviewHost.replaceChildren();

    const header = el("div", "attempt-review-header");

    header.append(el("h2", "", "Previous Attempt Review"));

    const closeButton = el(
      "button",
      "btn btn-outline btn-small",
      "Close review",
    );

    closeButton.type = "button";

    closeButton.addEventListener("click", () => {
      reviewHost.replaceChildren();
      reviewHost.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });

    header.append(closeButton);
    reviewHost.append(header);

    renderAttemptReview(review, reviewHost);

    reviewHost.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  } catch (error) {
    reviewHost.replaceChildren(
      el("div", "loading-card", `Unable to load review: ${error.message}`),
    );
  }
}

// PERFORMANCE PAGE
async function loadAttempts(full = false) {
  const host = document.getElementById(
    full ? "attemptsList" : "dashboardAttempts",
  );

  if (!host) return;

  setLoading(host, "Loading quiz attempts…");

  try {
    const attempts = await apiRequest("/quizzes/attempts/me");

    renderAttemptRows(attempts, host);

    if (full) {
      const total = attempts.length;

      const average = total
        ? Math.round(
            attempts.reduce(
              (sum, a) =>
                sum +
                (a.total_questions ? (100 * a.score) / a.total_questions : 0),
              0,
            ) / total,
          )
        : 0;

      const summary = document.getElementById("performanceSummary");

      summary.replaceChildren();

      const a = el("article", "stat-card");

      a.append(el("span", "stat-icon purple", "✓"));

      const ad = el("div", "");

      ad.append(
        el("span", "stat-label", "Quiz attempts"),
        el("strong", "", String(total)),
        el("small", "", "Submitted practice sessions"),
      );

      a.append(ad);

      const b = el("article", "stat-card");

      b.append(el("span", "stat-icon teal", "↗"));

      const bd = el("div", "");

      bd.append(
        el("span", "stat-label", "Average score"),
        el("strong", "", `${average}%`),
        el("small", "", "Across your attempts"),
      );

      b.append(bd);

      summary.append(a, b);
    }
  } catch (error) {
    setLoading(host, error.message);
  }
}

// ADMIN DROPDOWNS
function populateSelect(id, items, placeholder, labelFn) {
  const select = document.getElementById(id);

  if (!select) return;

  select.replaceChildren();

  const first = document.createElement("option");

  first.value = "";
  first.textContent = placeholder;

  select.append(first);

  items.forEach((item) => {
    const option = document.createElement("option");

    option.value = item.id;
    option.textContent = labelFn(item);

    select.append(option);
  });
}

async function loadAdminDropdowns() {
  try {
    const [subjects, quizzes] = await Promise.all([
      apiRequest("/subjects/"),
      apiRequest("/quizzes/"),
    ]);

    populateSelect(
      "topicSubjectId",
      subjects,
      "Choose a subject",
      (x) => x.name,
    );

    populateSelect(
      "quizSubjectSelect",
      subjects,
      "Choose a subject",
      (x) => x.name,
    );

    populateSelect("questionQuizId", quizzes, "Choose a quiz", (x) => x.title);

    const allTopics = [];

    for (const subject of subjects) {
      const topics = await apiRequest(`/topics/subject/${subject.id}`);

      topics.forEach((t) =>
        allTopics.push({
          ...t,
          subjectName: subject.name,
        }),
      );
    }

    populateSelect(
      "resourceTopicId",
      allTopics,
      "Choose a topic",
      (x) => `${x.subjectName} — ${x.name}`,
    );
  } catch (error) {
    setMessage(
      "dashboardMessage",
      `Unable to load admin options: ${error.message}`,
      true,
    );
  }
}

// CREATE SUBJECT
document
  .getElementById("subjectForm")
  .addEventListener("submit", async (event) => {
    event.preventDefault();

    setMessage("subjectMessage", "Creating subject…");

    try {
      await apiRequest("/subjects/", {
        method: "POST",
        body: {
          name: document.getElementById("subjectName").value,
          description:
            document.getElementById("subjectDescription").value || null,
        },
      });

      event.target.reset();

      setMessage("subjectMessage", "Subject created successfully.");

      await loadAdminDropdowns();

      showToast("Subject created.");
    } catch (error) {
      setMessage("subjectMessage", error.message, true);
    }
  });

// CREATE TOPIC
document
  .getElementById("topicForm")
  .addEventListener("submit", async (event) => {
    event.preventDefault();

    setMessage("topicMessage", "Creating topic…");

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

      event.target.reset();

      setMessage("topicMessage", "Topic created successfully.");

      await loadAdminDropdowns();

      showToast("Topic created.");
    } catch (error) {
      setMessage("topicMessage", error.message, true);
    }
  });

// SUBJECT CHANGE IN QUIZ FORM
document
  .getElementById("quizSubjectSelect")
  .addEventListener("change", async (event) => {
    const id = event.target.value;

    const select = document.getElementById("quizTopicId");

    if (!id) {
      select.disabled = true;

      populateSelect(
        "quizTopicId",
        [],
        "Select a subject first",
        (x) => x.name,
      );

      return;
    }

    try {
      const topics = await apiRequest(`/topics/subject/${id}`);

      populateSelect("quizTopicId", topics, "Choose a topic", (x) => x.name);

      select.disabled = false;
    } catch (error) {
      select.disabled = true;
      setMessage("quizMessage", error.message, true);
    }
  });

// CREATE QUIZ
document
  .getElementById("quizFormAdmin")
  .addEventListener("submit", async (event) => {
    event.preventDefault();

    setMessage("quizMessage", "Creating quiz…");

    try {
      await apiRequest("/quizzes/", {
        method: "POST",
        body: {
          title: document.getElementById("quizTitleInput").value,
          description: document.getElementById("quizDescription").value || null,
          topic_id: Number(document.getElementById("quizTopicId").value),
        },
      });

      event.target.reset();

      document.getElementById("quizTopicId").disabled = true;

      setMessage("quizMessage", "Quiz created successfully.");

      await loadAdminDropdowns();

      showToast("Quiz created.");
    } catch (error) {
      setMessage("quizMessage", error.message, true);
    }
  });

// ADD QUESTION
document
  .getElementById("questionForm")
  .addEventListener("submit", async (event) => {
    event.preventDefault();

    setMessage("questionMessage", "Adding question…");

    const options = document
      .getElementById("questionOptions")
      .value.split("\n")
      .map((x) => x.trim())
      .filter(Boolean);

    const correct = document.getElementById("correctAnswer").value.trim();

    if (options.length < 2) {
      setMessage(
        "questionMessage",
        "Please provide at least two options.",
        true,
      );

      return;
    }

    if (!options.includes(correct)) {
      setMessage(
        "questionMessage",
        "The correct answer must exactly match one of the options.",
        true,
      );

      return;
    }

    const id = document.getElementById("questionQuizId").value;

    try {
      await apiRequest(`/quizzes/${id}/questions`, {
        method: "POST",
        body: {
          question_text: document.getElementById("questionText").value,
          options,
          correct_answer: correct,
          explanation:
            document.getElementById("questionExplanation").value || null,
        },
      });

      event.target.reset();

      setMessage("questionMessage", "Question added successfully.");

      showToast("Question added.");
    } catch (error) {
      setMessage("questionMessage", error.message, true);
    }
  });

// UPLOAD RESOURCE
document
  .getElementById("resourceForm")
  .addEventListener("submit", async (event) => {
    event.preventDefault();

    setMessage("resourceMessage", "Uploading resource…");

    const form = new FormData();

    form.append("title", document.getElementById("resourceTitle").value);

    form.append(
      "description",
      document.getElementById("resourceDescription").value,
    );

    form.append("topic_id", document.getElementById("resourceTopicId").value);

    form.append("file", document.getElementById("resourceFile").files[0]);

    try {
      await apiRequest("/resources/", {
        method: "POST",
        body: form,
      });

      event.target.reset();

      setMessage("resourceMessage", "Resource uploaded successfully.");

      showToast("Resource uploaded.");
    } catch (error) {
      setMessage("resourceMessage", error.message, true);
    }
  });

// RESTORE LOGIN SESSION
restoreSession();
