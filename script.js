const STORAGE_KEY = "frage-des-lebens-demo-v1";
const ROUND_LENGTH = 72 * 60 * 60 * 1000;
const MAX_VOTES = 1000;

const seedQuestions = [
  { id: "q1", number: "001", text: "Nutella mit oder ohne Butter?", answerA: "MIT BUTTER", answerB: "OHNE BUTTER", total: 842, startedAt: Date.now() - (13 * 60 * 60 * 1000), priority: 0, status: "active", owner: "FRAGE DES LEBENS" },
  { id: "q2", number: "002", text: "Ist Ananas auf Pizza akzeptabel?", answerA: "JA, KLAR", answerB: "AUF KEINEN FALL", total: 318, startedAt: null, priority: 4, status: "queued", owner: "Demo Redaktion" },
  { id: "q3", number: "003", text: "Duschen morgens oder abends?", answerA: "MORGENS", answerB: "ABENDS", total: 127, startedAt: null, priority: 3, status: "queued", owner: "Demo Redaktion" },
  { id: "q4", number: "004", text: "Ketchup auf Nudeln: Ja oder Nein?", answerA: "JA", answerB: "NEIN", total: 72, startedAt: null, priority: 2, status: "queued", owner: "Demo Redaktion" },
  { id: "q5", number: "005", text: "Filmabend: Untertitel oder synchronisiert?", answerA: "ORIGINAL", answerB: "SYNCHRO", total: 44, startedAt: null, priority: 1, status: "queued", owner: "Demo Redaktion" }
];

let state = loadState();
let authMode = "login";
let toastTimer;

function loadState() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (stored && Array.isArray(stored.questions)) return stored;
  } catch (error) {
    console.warn("Demo-Daten konnten nicht geladen werden.", error);
  }
  return {
    activeId: "q1",
    questions: seedQuestions,
    votes: {},
    submitted: [],
    user: null,
    adminMode: false
  };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function activeQuestion() {
  return state.questions.find((question) => question.id === state.activeId) || state.questions[0];
}

function isVoted() {
  return Boolean(state.votes[activeQuestion().id]);
}

function formatNumber(number) {
  return new Intl.NumberFormat("de-DE").format(number);
}

function formatEuro(number) {
  return `${number.toFixed(2).replace(".", ",")} €`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#039;", '"': "&quot;" }[char]));
}

function renderQuestion() {
  const question = activeQuestion();
  document.querySelector("#question-number").textContent = question.number;
  document.querySelector("#question-heading").textContent = question.text;
  document.querySelector("#answer-with .answer-label").textContent = question.answerA;
  document.querySelector("#answer-without .answer-label").textContent = question.answerB;
  const voted = isVoted();
  document.querySelectorAll(".answer-button").forEach((button) => { button.disabled = voted; });
  document.querySelector("#vote-feedback").hidden = !voted;
  renderStats();
}

function renderStats() {
  const question = activeQuestion();
  const total = Math.min(question.total, MAX_VOTES);
  const progress = Math.min((total / MAX_VOTES) * 100, 100);
  document.querySelector("#total-votes").textContent = formatNumber(total);
  document.querySelector("#progress-percent").textContent = `${progress.toFixed(1).replace(".", ",")} %`;
  document.querySelector("#progress-bar").style.width = `${progress}%`;
}

function getRemainingMs() {
  const question = activeQuestion();
  if (!question.startedAt) return ROUND_LENGTH;
  return Math.max(0, ROUND_LENGTH - (Date.now() - question.startedAt));
}

function renderCountdown() {
  const remaining = getRemainingMs();
  const totalSeconds = Math.floor(remaining / 1000);
  const hours = Math.floor(totalSeconds / 3600).toString().padStart(2, "0");
  const minutes = Math.floor((totalSeconds % 3600) / 60).toString().padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  document.querySelector("#countdown").textContent = `${hours}:${minutes}:${seconds}`;
  if (remaining === 0 || activeQuestion().total >= MAX_VOTES) rotateQuestion();
}

function rotateQuestion(force = false) {
  const current = activeQuestion();
  const sortedQueue = state.questions
    .filter((question) => question.status === "queued")
    .sort((a, b) => (b.priority - a.priority) || ((a.submittedAt || 0) - (b.submittedAt || 0)));
  if (!force && current.total < MAX_VOTES && getRemainingMs() > 0) return;
  if (!sortedQueue.length) return;
  current.status = "finished";
  const next = sortedQueue[0];
  next.status = "active";
  next.startedAt = Date.now();
  state.activeId = next.id;
  saveState();
  renderAll();
  showToast(`Neue Frage aktiv: ${next.text}`);
}

function castVote(answer) {
  const question = activeQuestion();
  if (isVoted()) {
    showToast("Du hast in dieser Runde bereits abgestimmt.");
    return;
  }
  state.votes[question.id] = answer;
  question.total += 1;
  saveState();
  renderQuestion();
  showToast("Deine Stimme ist gezählt.");
  if (question.total >= MAX_VOTES) setTimeout(() => rotateQuestion(), 350);
}

function renderQueue() {
  const queue = state.questions.filter((question) => question.status === "queued").sort((a, b) => (b.priority - a.priority) || ((a.submittedAt || 0) - (b.submittedAt || 0)));
  const list = document.querySelector("#queue-list");
  if (!queue.length) {
    list.innerHTML = `<div class="queue-row"><span class="queue-rank">—</span><div><p class="queue-question">Die Warteschlange ist leer.</p><p class="queue-meta">Die aktuelle Frage bleibt bestehen.</p></div></div>`;
    return;
  }
  list.innerHTML = queue.slice(0, 5).map((question, index) => `
    <div class="queue-row">
      <span class="queue-rank">${String(index + 1).padStart(2, "0")}</span>
      <div><p class="queue-question">${escapeHtml(question.text)}</p><p class="queue-meta">${question.owner === "Demo Nutzer" ? "DEINE FRAGE" : "DEMO-WARTESCHLANGE"} · ${question.answerA} / ${question.answerB}</p></div>
      <span class="queue-bid"><small>GEBOT</small>${formatEuro(question.priority || 1)}</span>
    </div>`).join("");
}

function renderAccountButton() {
  const label = document.querySelector("#account-label");
  label.textContent = state.user ? "MEIN BEREICH" : "KONTO";
}

function renderUserDashboard() {
  const dashboard = document.querySelector("#user-dashboard");
  const ownQuestions = state.questions.filter((question) => question.owner === "Demo Nutzer");
  const queue = state.questions.filter((question) => question.status === "queued").sort((a, b) => (b.priority - a.priority) || ((a.submittedAt || 0) - (b.submittedAt || 0)));
  const ownQueue = ownQuestions.filter((question) => question.status === "queued");
  const cards = ownQuestions.length ? ownQuestions.map((question) => {
    const position = queue.findIndex((item) => item.id === question.id) + 1;
    return `<div class="dashboard-card"><p class="question">${escapeHtml(question.text)}</p><div class="card-meta"><span>${question.status === "queued" ? `Platz ${position} · ${formatEuro(question.priority || 1)} Gebot` : "Aktiv / abgeschlossen"}</span><span class="status-pill ${question.status === "queued" ? "waiting" : ""}">${question.status === "queued" ? "Wartet" : question.status}</span></div></div>`;
  }).join("") : `<div class="dashboard-card"><p class="question">Noch keine eigene Frage.</p><div class="card-meta"><span>Reiche deine erste Frage ein.</span><span class="status-pill waiting">Bereit</span></div></div>`;
  dashboard.innerHTML = `<div class="dashboard-title"><h3>Meine Fragen</h3><span>${ownQuestions.length} Einreichung${ownQuestions.length === 1 ? "" : "en"}</span></div>${cards}<div class="dashboard-title" style="margin-top:28px"><h3>Demo-Gebote</h3><span>lokal simuliert</span></div>${ownQueue.length ? ownQueue.map((question) => `<div class="bid-row"><div class="bid-info"><strong>${escapeHtml(question.text)}</strong><span>Aktuelles Gebot</span></div><div><span class="bid-value">${formatEuro(question.priority || 1)}</span><button class="bid-up" type="button" data-bid-id="${question.id}">+ 0,50 €</button></div></div>`).join("") : `<p class="form-disclaimer">Deine eingereichten Fragen erscheinen hier mit ihrer Position und ihrem Gebot.</p>`}`;
}

function renderAdminDashboard() {
  const dashboard = document.querySelector("#admin-dashboard");
  const question = activeQuestion();
  const queue = state.questions.filter((item) => item.status === "queued").sort((a, b) => (b.priority - a.priority) || ((a.submittedAt || 0) - (b.submittedAt || 0)));
  dashboard.innerHTML = `<div class="dashboard-title"><h3>Aktuelle Frage</h3><span>Live-Demo</span></div><div class="dashboard-card"><p class="question">${escapeHtml(question.text)}</p><div class="card-meta"><span>${formatNumber(question.total)} Stimmen · ${question.status}</span><span class="status-pill">Aktiv</span></div></div><div class="admin-action-row"><button class="admin-action" type="button" data-admin-action="finish">Aktive Frage beenden</button><button class="admin-action" type="button" data-admin-action="seed">Demo-Frage hinzufügen</button></div><div class="dashboard-title"><h3>Gebotswarteschlange</h3><span>${queue.length} Fragen</span></div>${queue.length ? queue.map((item, index) => `<div class="bid-row"><div class="bid-info"><strong>${index + 1}. ${escapeHtml(item.text)}</strong><span>${item.owner} · ${item.answerA} / ${item.answerB}</span></div><span class="bid-value">${formatEuro(item.priority || 1)}</span></div>`).join("") : `<p class="form-disclaimer">Keine Fragen in der Warteschlange.</p>`}`;
}

function renderAll() {
  renderQuestion();
  renderQueue();
  renderAccountButton();
  if (state.user) {
    document.querySelector("#auth-view").hidden = true;
    document.querySelector("#account-view").hidden = false;
    document.querySelector("#account-name").textContent = state.user.name;
    document.querySelector("#account-email").textContent = state.user.email;
    document.querySelector(".avatar").textContent = state.user.name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
    renderUserDashboard();
    renderAdminDashboard();
  } else {
    document.querySelector("#auth-view").hidden = false;
    document.querySelector("#account-view").hidden = true;
  }
  const loginNote = document.querySelector("#submit-login-note");
  const form = document.querySelector("#submit-form");
  loginNote.hidden = Boolean(state.user);
  form.hidden = !state.user;
}

function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.hidden = false;
  document.body.classList.add("modal-open");
  const focusable = modal.querySelector("input, button");
  if (focusable) setTimeout(() => focusable.focus(), 20);
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.hidden = true;
  if (!Array.from(document.querySelectorAll(".modal-backdrop")).some((item) => !item.hidden)) document.body.classList.remove("modal-open");
}

function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3600);
}

function setAuthMode(mode) {
  authMode = mode;
  document.querySelectorAll(".auth-tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.authMode === mode));
  document.querySelector("#auth-submit").innerHTML = mode === "login" ? "DEMO-ANMELDUNG <span>↗</span>" : "DEMO-KONTO ANLEGEN <span>↗</span>";
}

function bindEvents() {
  document.addEventListener("click", (event) => {
    const openTarget = event.target.closest("[data-open]");
    if (openTarget) {
      const closeCurrent = openTarget.dataset.closeCurrent;
      if (closeCurrent) closeModal(closeCurrent);
      openModal(openTarget.dataset.open);
      if (openTarget.dataset.open === "submit-modal") renderAll();
      if (openTarget.dataset.open === "account-modal") renderAll();
      return;
    }
    const closeTarget = event.target.closest("[data-close]");
    if (closeTarget) { closeModal(closeTarget.dataset.close); return; }
    if (event.target.classList.contains("modal-backdrop")) { closeModal(event.target.id); return; }
    const answer = event.target.closest("[data-answer]");
    if (answer) { castVote(answer.dataset.answer); return; }
    const bid = event.target.closest("[data-bid-id]");
    if (bid) {
      const question = state.questions.find((item) => item.id === bid.dataset.bidId);
      if (question) { question.priority = (question.priority || 1) + 0.5; saveState(); renderQueue(); renderUserDashboard(); showToast(`Gebot erhöht auf ${formatEuro(question.priority)}.`); }
      return;
    }
    const accountView = event.target.closest("[data-account-view]");
    if (accountView) {
      const admin = accountView.dataset.accountView === "admin";
      document.querySelectorAll(".account-tab").forEach((tab) => tab.classList.toggle("active", tab === accountView));
      document.querySelector("#user-dashboard").hidden = admin;
      document.querySelector("#admin-dashboard").hidden = !admin;
      if (admin) renderAdminDashboard();
      return;
    }
    const adminAction = event.target.closest("[data-admin-action]");
    if (adminAction) {
      if (adminAction.dataset.adminAction === "finish") rotateQuestion(true);
      if (adminAction.dataset.adminAction === "seed") {
        state.questions.push({ id: `admin-${Date.now()}`, number: String(state.questions.length + 1).padStart(3, "0"), text: "Kaffee schwarz oder mit Milch?", answerA: "SCHWARZ", answerB: "MIT MILCH", total: 0, startedAt: null, priority: 1, status: "queued", owner: "Demo Admin", submittedAt: Date.now() });
        saveState(); renderAll(); showToast("Demo-Frage zur Warteschlange hinzugefügt.");
      }
      return;
    }
    const authTab = event.target.closest("[data-auth-mode]");
    if (authTab) { setAuthMode(authTab.dataset.authMode); }
  });

  document.querySelector("#auth-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const name = document.querySelector("#auth-name").value.trim() || "Demo Nutzer";
    const email = document.querySelector("#auth-email").value.trim() || "demo@frage-des-lebens.de";
    state.user = { name, email };
    saveState();
    renderAll();
    showToast(authMode === "login" ? "Demo-Anmeldung erfolgreich." : "Demo-Konto angelegt.");
  });

  document.querySelector("#logout-button").addEventListener("click", () => {
    state.user = null;
    saveState();
    renderAll();
    showToast("Demo-Konto abgemeldet.");
  });

  document.querySelector("#submit-form").addEventListener("submit", (event) => {
    event.preventDefault();
    if (!state.user) { showToast("Bitte zuerst ein Demo-Konto öffnen."); return; }
    const text = document.querySelector("#new-question").value.trim();
    const answerA = document.querySelector("#new-answer-a").value.trim().toUpperCase();
    const answerB = document.querySelector("#new-answer-b").value.trim().toUpperCase();
    if (!text || !answerA || !answerB) return;
    state.questions.push({ id: `user-${Date.now()}`, number: String(state.questions.length + 1).padStart(3, "0"), text, answerA, answerB, total: 0, startedAt: null, priority: 1, status: "queued", owner: "Demo Nutzer", submittedAt: Date.now() });
    state.submitted.push({ text, createdAt: Date.now(), amount: 1 });
    saveState();
    event.target.reset();
    updatePreview();
    closeModal("submit-modal");
    renderAll();
    showToast("Deine Frage wurde in die Demo-Warteschlange aufgenommen.");
    document.querySelector("#queue").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  ["#new-question", "#new-answer-a", "#new-answer-b"].forEach((selector) => document.querySelector(selector).addEventListener("input", updatePreview));
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") document.querySelectorAll(".modal-backdrop").forEach((modal) => { if (!modal.hidden) closeModal(modal.id); }); });
}

function updatePreview() {
  document.querySelector("#preview-question").textContent = document.querySelector("#new-question").value.trim() || "Deine Frage?";
  document.querySelector("#preview-a").textContent = document.querySelector("#new-answer-a").value.trim().toUpperCase() || "ANTWORT 01";
  document.querySelector("#preview-b").textContent = document.querySelector("#new-answer-b").value.trim().toUpperCase() || "ANTWORT 02";
}

bindEvents();
renderAll();
renderCountdown();
setInterval(renderCountdown, 1000);
