import { firebaseConfig } from "./firebase-config.js";

const FIREBASE_VERSION = "11.0.2";
const MAX_VOTES = 1000;
const ROUND_LENGTH = 72 * 60 * 60 * 1000;
const PAGE_SIZE = 12;

let auth = null;
let db = null;
let functions = null;
let firebaseApi = null;
let currentUser = null;
let isAdmin = false;
let activeQuestion = null;
let archiveCursor = null;
let archiveQuestions = [];
let archiveLoading = false;
let authMode = "login";
let toastTimer;

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

function hasFirebaseConfig() {
  return Boolean(firebaseConfig?.apiKey && firebaseConfig?.projectId && !String(firebaseConfig.projectId).includes("DEIN_"));
}

function showToast(message, error = false) {
  const toast = $("#toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.toggle("toast-error", error);
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4800);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#039;", '"': "&quot;" }[char]));
}

function formatNumber(number) {
  return new Intl.NumberFormat("de-DE").format(Number(number || 0));
}

function formatDate(value) {
  const date = value?.toDate ? value.toDate() : new Date(value || 0);
  if (!date.getTime()) return "—";
  return new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
}

function formatDateTime(value) {
  const date = value?.toDate ? value.toDate() : new Date(value || 0);
  if (!date.getTime()) return "—";
  return new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function toMillis(value) {
  return value?.toMillis ? value.toMillis() : new Date(value || 0).getTime();
}

function errorMessage(error) {
  const code = error?.code || "";
  const messages = {
    "auth/email-already-in-use": "Für diese E-Mail-Adresse existiert bereits ein Konto.",
    "auth/invalid-credential": "E-Mail oder Passwort ist nicht korrekt.",
    "auth/weak-password": "Das Passwort muss mindestens sechs Zeichen enthalten.",
    "auth/too-many-requests": "Zu viele Versuche. Bitte später erneut versuchen.",
    "permission-denied": "Diese Aktion ist für dein Konto nicht erlaubt.",
    "functions/unauthenticated": "Bitte melde dich zuerst an.",
    "functions/already-exists": "Du hast für diese Frage bereits abgestimmt.",
    "functions/failed-precondition": "Diese Frage ist nicht mehr aktiv.",
    "functions/unavailable": "Der Dienst ist gerade nicht erreichbar. Bitte später erneut versuchen."
  };
  return messages[code] || error?.message || "Die Aktion konnte nicht abgeschlossen werden.";
}

function statusLabel(status) {
  return ({
    payment_pending: "Zahlung offen",
    submitted: "Wartend",
    approved: "Freigegeben",
    rejected: "Abgelehnt",
    withdrawn: "Zurückgezogen",
    queued: "Warteschlange"
  }[status] || status || "Unbekannt");
}

function setRuntimeState(label, title) {
  const badge = $("#runtime-badge");
  if (badge) badge.textContent = label;
  document.body.dataset.backendState = label.toLowerCase().replaceAll(" ", "-");
  if (title) document.title = `FRAGE DES LEBENS — ${title}`;
}

function setResultMeta(question = null) {
  const title = question ? `FRAGE DES LEBENS — ${question.text}` : "FRAGE DES LEBENS — Die tägliche Abstimmung";
  const description = question ? `${question.answerA} oder ${question.answerB}? Sieh dir das vollständige Ergebnis an.` : "Eine Frage. Zwei Seiten. Deine Stimme zählt.";
  document.title = title;
  document.querySelector('meta[name="description"]')?.setAttribute("content", description);
  document.querySelector('meta[property="og:title"]')?.setAttribute("content", title);
  document.querySelector('meta[property="og:description"]')?.setAttribute("content", description);
  document.querySelector('meta[property="og:url"]')?.setAttribute("content", window.location.href);
}

async function loadFirebase() {
  if (!hasFirebaseConfig()) {
    setRuntimeState("FIREBASE EINRICHTEN", "Für Live-Daten muss zuerst Firebase eingerichtet werden.");
    return false;
  }
  try {
    const [appModule, authModule, firestoreModule, functionsModule] = await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-auth.js`),
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-firestore.js`),
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-functions.js`)
    ]);
    firebaseApi = { ...appModule, ...authModule, ...firestoreModule, ...functionsModule };
    const app = firebaseApi.initializeApp(firebaseConfig);
    auth = firebaseApi.getAuth(app);
    db = firebaseApi.getFirestore(app);
    functions = firebaseApi.getFunctions(app);
    await firebaseApi.setPersistence(auth, firebaseApi.browserLocalPersistence);
    firebaseApi.onAuthStateChanged(auth, handleAuthState);
    setRuntimeState("LIVE-DATEN", "Eine Frage. Zwei Seiten. Deine Stimme zählt.");
    return true;
  } catch (error) {
    console.error(error);
    setRuntimeState("FIREBASE FEHLER", "Firebase konnte nicht geladen werden.");
    showToast(errorMessage(error), true);
    return false;
  }
}

async function handleAuthState(user) {
  currentUser = user;
  isAdmin = false;
  if (user) {
    try { isAdmin = Boolean((await user.getIdTokenResult()).claims.admin); } catch (error) { console.warn("Admin-Claim konnte nicht gelesen werden.", error); }
  }
  updateAccountUi();
  renderVoteAvailability();
  if (currentUser) await loadUserSubmissions();
}

function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.hidden = false;
  document.body.classList.add("modal-open");
  const focusable = modal.querySelector("input, button");
  if (focusable) setTimeout(() => focusable.focus(), 20);
  if (id === "submit-modal") updateSubmitState();
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.hidden = true;
  if (!$$('.modal-backdrop').some((item) => !item.hidden)) document.body.classList.remove("modal-open");
}

function updateSubmitState() {
  const note = $("#submit-login-note");
  const form = $("#submit-form");
  if (!note || !form) return;
  const ready = Boolean(currentUser?.emailVerified);
  note.hidden = ready;
  form.hidden = !ready;
  if (currentUser && !currentUser.emailVerified) {
    note.querySelector("strong").textContent = "Bestätige zuerst deine E-Mail-Adresse.";
    note.querySelector("span").textContent = "Für kostenpflichtige Einreichungen wird ein verifiziertes Konto benötigt.";
    note.querySelector("[data-open=account-modal]").textContent = "Verifizierungsmail senden →";
  }
}

function updateAccountUi() {
  const accountLabel = $("#account-label");
  if (accountLabel) accountLabel.textContent = currentUser ? "MEIN BEREICH" : "KONTO";
  $("#auth-view").hidden = Boolean(currentUser);
  $("#account-view").hidden = !currentUser;
  if (!currentUser) { updateSubmitState(); return; }
  const name = currentUser.displayName || currentUser.email?.split("@")[0] || "Mitglied";
  $("#account-name").textContent = name;
  $("#account-email").textContent = currentUser.email || "";
  $(".avatar").textContent = name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  $(".demo-chip").textContent = currentUser.emailVerified ? "VERIFIZIERT" : "E-MAIL OFFEN";
  $("#verify-email-button").hidden = currentUser.emailVerified;
  $("#admin-dashboard").hidden = !isAdmin;
  $("[data-account-view=admin]").hidden = !isAdmin;
  updateSubmitState();
}

function renderVoteAvailability() {
  const disabled = !activeQuestion || !currentUser?.emailVerified || activeQuestion.status !== "active";
  $$(".answer-button").forEach((button) => { button.disabled = disabled; });
  const note = $("#vote-feedback");
  if (!note) return;
  if (!currentUser && activeQuestion) {
    note.hidden = false;
    note.innerHTML = `<span class="feedback-icon">i</span><span>Bitte melde dich an, um sicher abzustimmen.</span>`;
  } else if (currentUser && !currentUser.emailVerified) {
    note.hidden = false;
    note.innerHTML = `<span class="feedback-icon">i</span><span>Bestätige deine E-Mail-Adresse, um abzustimmen.</span>`;
  } else if (!activeQuestion) {
    note.hidden = false;
    note.innerHTML = `<span class="feedback-icon">i</span><span>Es ist derzeit keine aktive Frage veröffentlicht.</span>`;
  }
}

function renderActiveQuestion() {
  if (!activeQuestion) {
    $("#question-heading").textContent = "Noch keine aktive Frage.";
    $("#question-number").textContent = "—";
    $("#answer-with .answer-label").textContent = "NICHT VERFÜGBAR";
    $("#answer-without .answer-label").textContent = "NICHT VERFÜGBAR";
    $("#total-votes").textContent = "—";
    $("#progress-percent").textContent = "—";
    $("#progress-bar").style.width = "0%";
    $("#countdown").textContent = "--:--:--";
    renderVoteAvailability();
    renderAllQuestions();
    return;
  }
  const question = activeQuestion;
  $("#question-number").textContent = question.publicNumber || question.id.slice(0, 3).toUpperCase();
  $("#question-heading").textContent = question.text;
  $("#answer-with .answer-label").textContent = question.answerA;
  $("#answer-without .answer-label").textContent = question.answerB;
  const total = Number(question.totalVotes || 0);
  const progress = Math.min((total / MAX_VOTES) * 100, 100);
  $("#total-votes").textContent = formatNumber(total);
  $("#progress-percent").textContent = `${progress.toFixed(1).replace(".", ",")} %`;
  $("#progress-bar").style.width = `${progress}%`;
  renderVoteAvailability();
  renderAllQuestions();
}

function renderTimer() {
  if (!activeQuestion?.startedAt) { $("#countdown").textContent = "--:--:--"; return; }
  const remaining = Math.max(0, ROUND_LENGTH - (Date.now() - toMillis(activeQuestion.startedAt)));
  const seconds = Math.floor(remaining / 1000);
  const hours = Math.floor(seconds / 3600).toString().padStart(2, "0");
  const minutes = Math.floor((seconds % 3600) / 60).toString().padStart(2, "0");
  const secs = (seconds % 60).toString().padStart(2, "0");
  $("#countdown").textContent = `${hours}:${minutes}:${secs}`;
}

async function loadActiveQuestion() {
  if (!db) { renderActiveQuestion(); return; }
  try {
    const query = firebaseApi.query(firebaseApi.collection(db, "questions"), firebaseApi.where("status", "==", "active"), firebaseApi.where("visibility", "==", "public"), firebaseApi.limit(1));
    const snapshot = await firebaseApi.getDocs(query);
    activeQuestion = snapshot.empty ? null : { id: snapshot.docs[0].id, ...snapshot.docs[0].data() };
    renderActiveQuestion();
    renderTimer();
  } catch (error) {
    console.error(error);
    showToast("Die aktive Frage konnte nicht geladen werden.", true);
    renderActiveQuestion();
  }
}

async function castVote(answer) {
  if (!currentUser) { openModal("account-modal"); showToast("Bitte melde dich zuerst an."); return; }
  if (!currentUser.emailVerified) { openModal("account-modal"); showToast("Bitte bestätige zuerst deine E-Mail-Adresse."); return; }
  if (!activeQuestion || !functions) { showToast("Die Abstimmung ist noch nicht eingerichtet.", true); return; }
  $$(".answer-button").forEach((button) => { button.disabled = true; });
  try {
    const castVoteCall = firebaseApi.httpsCallable(functions, "castVote");
    await castVoteCall({ questionId: activeQuestion.id, answer: answer === "with" ? "a" : "b" });
    $("#vote-feedback").hidden = false;
    $("#vote-feedback").innerHTML = `<span class="feedback-icon">✓</span><span>Deine Stimme ist sicher gespeichert.</span>`;
    await loadActiveQuestion();
  } catch (error) {
    renderVoteAvailability();
    showToast(errorMessage(error), true);
  }
}

async function loadCompletedQuestions(reset = false) {
  if (!db) { renderArchive(); renderRecentResults(); renderAllQuestions(); return; }
  if (archiveLoading) return;
  archiveLoading = true;
  if (reset) { archiveCursor = null; archiveQuestions = []; }
  try {
    const constraints = [firebaseApi.where("status", "==", "completed"), firebaseApi.where("visibility", "==", "public"), firebaseApi.orderBy("endedAt", "desc"), firebaseApi.limit(PAGE_SIZE)];
    if (archiveCursor) constraints.splice(3, 0, firebaseApi.startAfter(archiveCursor));
    const snapshot = await firebaseApi.getDocs(firebaseApi.query(firebaseApi.collection(db, "questions"), ...constraints));
    archiveCursor = snapshot.docs.at(-1) || null;
    archiveQuestions = [...archiveQuestions, ...snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }))];
    renderArchive(); renderRecentResults(); renderAllQuestions();
    $("#archive-more").hidden = snapshot.size < PAGE_SIZE;
  } catch (error) {
    console.error(error);
    showToast("Das Ergebnisarchiv konnte nicht geladen werden. Prüfe die Firestore-Indizes.", true);
  } finally { archiveLoading = false; }
}

function resultCard(question, compact = false, rank = "") {
  const a = Number(question.answerCounts?.a || 0);
  const b = Number(question.answerCounts?.b || 0);
  const total = Number(question.totalVotes || a + b || 0);
  const percent = total ? Math.round((a / total) * 100) : 0;
  return `<a class="result-card ${compact ? "result-card-compact" : ""}" href="?result=${encodeURIComponent(question.id)}#result-page" data-result-id="${escapeHtml(question.id)}"><span class="queue-rank">${rank || formatDate(question.endedAt)}</span><div><p class="queue-question">${escapeHtml(question.text)}</p><p class="queue-meta">${escapeHtml(question.answerA)} / ${escapeHtml(question.answerB)} · ${formatNumber(total)} Stimmen</p></div><span class="queue-bid result-preview"><small>${escapeHtml(question.answerA)}</small>${percent}%</span></a>`;
}

function renderRecentResults() {
  const list = $("#recent-results-list");
  if (!list) return;
  const recent = archiveQuestions.slice(0, 3);
  list.innerHTML = recent.length ? recent.map((question, index) => resultCard(question, true, String(index + 1).padStart(2, "0"))).join("") : `<div class="queue-row empty-state"><span class="queue-rank">—</span><div><p class="queue-question">Noch keine abgeschlossenen Fragen.</p><p class="queue-meta">Nach der ersten beendeten Runde erscheinen hier Ergebnisse.</p></div></div>`;
}

function renderArchive() {
  const list = $("#archive-list");
  if (!list) return;
  if (!db) {
    list.innerHTML = `<div class="empty-state"><p class="eyebrow">FIREBASE EINRICHTEN</p><p>Das Ergebnisarchiv wird nach Verbindung eines Firebase-Projekts geladen.</p></div>`;
    $("#archive-more").hidden = true;
    return;
  }
  const search = $("#archive-search")?.value.trim().toLowerCase() || "";
  const filter = $("#archive-filter")?.value || "all";
  const filtered = archiveQuestions.filter((question) => {
    const matchesSearch = !search || [question.text, question.answerA, question.answerB].some((value) => String(value || "").toLowerCase().includes(search));
    const matchesFilter = filter === "all" || question.category === filter;
    return matchesSearch && matchesFilter;
  });
  list.innerHTML = filtered.length ? filtered.map((question, index) => resultCard(question, false, String(index + 1).padStart(2, "0"))).join("") : `<div class="empty-state"><p>Noch keine passenden Ergebnisse in den geladenen Archivseiten.</p></div>`;
}

function renderAllQuestions() {
  const list = $("#all-questions-list");
  if (!list) return;
  const active = activeQuestion ? `<a class="question-list-card active-question-card" href="#top" data-route="home"><span class="status-pill">Aktiv</span><strong>${escapeHtml(activeQuestion.text)}</strong><span>${escapeHtml(activeQuestion.answerA)} oder ${escapeHtml(activeQuestion.answerB)} · ${formatNumber(activeQuestion.totalVotes)} Stimmen</span></a>` : `<div class="empty-state"><p>Derzeit ist keine aktive Frage veröffentlicht.</p></div>`;
  const completed = archiveQuestions.slice(0, 6).map((question) => `<a class="question-list-card" href="?result=${encodeURIComponent(question.id)}#result-page" data-result-id="${escapeHtml(question.id)}"><span class="status-pill waiting">Abgeschlossen · ${formatDate(question.endedAt)}</span><strong>${escapeHtml(question.text)}</strong><span>${escapeHtml(question.answerA)} / ${escapeHtml(question.answerB)}</span></a>`).join("");
  list.innerHTML = active + (completed || `<div class="empty-state"><p>Abgeschlossene Fragen erscheinen nach der Firebase-Einrichtung.</p></div>`);
}

async function openResult(id) {
  if (!db) {
    $("#result-content").innerHTML = `<div class="empty-state"><p class="eyebrow">FIREBASE EINRICHTEN</p><h2>Ergebnisse sind noch nicht verfügbar.</h2><p>Für permanente Ergebnislinks muss zuerst ein eigenes Firebase-Projekt verbunden werden.</p></div>`;
    setResultMeta(); return;
  }
  if (!id) { $("#result-content").innerHTML = `<div class="empty-state"><p>Kein Ergebnislink angegeben.</p></div>`; setResultMeta(); return; }
  try {
    const snapshot = await firebaseApi.getDoc(firebaseApi.doc(db, "questions", id));
    if (!snapshot.exists() || snapshot.data().status !== "completed" || snapshot.data().visibility !== "public") {
      $("#result-content").innerHTML = `<div class="empty-state"><p>Dieses öffentliche Ergebnis wurde nicht gefunden.</p></div>`;
      setResultMeta(); return;
    }
    const question = { id: snapshot.id, ...snapshot.data() };
    setResultMeta(question);
    const a = Number(question.answerCounts?.a || 0);
    const b = Number(question.answerCounts?.b || 0);
    const total = Number(question.totalVotes || a + b || 0);
    const aPercent = total ? Math.round(a / total * 100) : 0;
    const bPercent = total ? 100 - aPercent : 0;
    $("#result-content").innerHTML = `<div class="result-header"><p class="eyebrow">ERGEBNIS · ${formatDate(question.endedAt)}</p><h2 id="result-heading">${escapeHtml(question.text)}</h2><p class="result-lead">Überrascht dich das Ergebnis? Teile es mit deinen Freunden!</p><div class="result-share-actions"><button class="solid-button" type="button" id="share-result">ERGEBNIS TEILEN <span>↗</span></button><button class="outline-button" type="button" id="copy-result">LINK KOPIEREN <span>⧉</span></button></div></div><div class="result-chart"><div class="result-option"><div class="result-option-head"><strong>${escapeHtml(question.answerA)}</strong><span>${aPercent}%</span></div><div class="result-bar"><span style="width:${aPercent}%"></span></div><small>${formatNumber(a)} Stimmen</small></div><div class="result-option"><div class="result-option-head"><strong>${escapeHtml(question.answerB)}</strong><span>${bPercent}%</span></div><div class="result-bar result-bar-secondary"><span style="width:${bPercent}%"></span></div><small>${formatNumber(b)} Stimmen</small></div><div class="result-total"><span>STIMMEN GESAMT</span><strong>${formatNumber(total)}</strong></div></div>`;
    $("#share-result").addEventListener("click", () => shareResult(question));
    $("#copy-result").addEventListener("click", () => copyResultLink(question));
  } catch (error) { console.error(error); showToast("Das Ergebnis konnte nicht geladen werden.", true); }
}

async function shareResult(question) {
  const url = new URL(`?result=${encodeURIComponent(question.id)}#result-page`, window.location.href).href;
  const shareData = { title: `FRAGE DES LEBENS — ${question.text}`, text: `Überrascht dich das Ergebnis? ${question.answerA} oder ${question.answerB}?`, url };
  try {
    if (navigator.share) await navigator.share(shareData);
    else await navigator.clipboard.writeText(url);
    showToast(navigator.share ? "Teilen geöffnet." : "Ergebnislink kopiert.");
  } catch (error) { if (error.name !== "AbortError") showToast("Der Link konnte nicht geteilt werden.", true); }
}

async function copyResultLink(question) {
  const url = new URL(`?result=${encodeURIComponent(question.id)}#result-page`, window.location.href).href;
  try { await navigator.clipboard.writeText(url); showToast("Permanenter Ergebnislink kopiert."); } catch (error) { showToast("Kopieren ist in diesem Browser nicht möglich.", true); }
}

function showRoute(route) {
  const archive = $("#archive-page");
  const result = $("#result-page");
  const allQuestions = $("#all-questions-page");
  const homeSections = $$('main > section:not(#archive-page):not(#result-page):not(#all-questions-page)');
  if (route === "archive") {
    homeSections.forEach((section) => { section.hidden = true; });
    archive.hidden = false; result.hidden = true; allQuestions.hidden = true;
    loadCompletedQuestions(!archiveQuestions.length); archive.scrollIntoView({ behavior: "smooth", block: "start" });
  } else if (route === "all-questions") {
    homeSections.forEach((section) => { section.hidden = true; });
    archive.hidden = true; result.hidden = true; allQuestions.hidden = false; renderAllQuestions();
    allQuestions.scrollIntoView({ behavior: "smooth", block: "start" });
  } else if (route === "result") {
    homeSections.forEach((section) => { section.hidden = true; });
    archive.hidden = true; allQuestions.hidden = true; result.hidden = false;
    openResult(new URLSearchParams(window.location.search).get("result")); result.scrollIntoView({ behavior: "smooth", block: "start" });
  } else {
    homeSections.forEach((section) => { section.hidden = false; });
    archive.hidden = true; result.hidden = true; allQuestions.hidden = true; setResultMeta();
  }
}

async function submitQuestion(event) {
  event.preventDefault();
  if (!currentUser) { openModal("account-modal"); showToast("Bitte melde dich zuerst an."); return; }
  if (!currentUser.emailVerified) { showToast("Bitte bestätige zuerst deine E-Mail-Adresse.", true); return; }
  if (!functions) { showToast("Stripe ist noch nicht eingerichtet. Es wurde nichts gespeichert und nichts berechnet.", true); return; }
  const form = event.currentTarget;
  const text = $("#new-question").value.trim();
  const answerA = $("#new-answer-a").value.trim();
  const answerB = $("#new-answer-b").value.trim();
  if (!text || !answerA || !answerB || answerA.toLowerCase() === answerB.toLowerCase()) { showToast("Bitte fülle beide unterschiedlichen Antwortmöglichkeiten aus.", true); return; }
  const button = form.querySelector("button[type=submit]"); button.disabled = true;
  try {
    const checkout = firebaseApi.httpsCallable(functions, "createQuestionCheckout");
    const successUrl = new URL(`${window.location.pathname}?payment=success#account`, window.location.origin).href;
    const cancelUrl = new URL(`${window.location.pathname}#submit-question`, window.location.origin).href;
    const response = await checkout({ text, answerA, answerB, successUrl, cancelUrl });
    if (!response.data?.url) throw new Error("Stripe hat keine Checkout-URL zurückgegeben.");
    showToast("Weiterleitung zur sicheren Stripe-Zahlung …"); window.location.assign(response.data.url);
  } catch (error) { showToast(errorMessage(error), true); button.disabled = false; }
}

async function loadUserSubmissions() {
  if (!db || !currentUser) return;
  try {
    const query = firebaseApi.query(firebaseApi.collection(db, "submissions"), firebaseApi.where("ownerId", "==", currentUser.uid), firebaseApi.orderBy("createdAt", "desc"));
    const snapshot = await firebaseApi.getDocs(query);
    const dashboard = $("#user-dashboard");
    const submissions = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    dashboard.innerHTML = `<div class="dashboard-title"><h3>Meine Fragen</h3><span>${submissions.length} Einreichung${submissions.length === 1 ? "" : "en"}</span></div>${submissions.length ? submissions.map((item) => `<div class="dashboard-card"><p class="question">${escapeHtml(item.text)}</p><div class="card-meta"><span>${formatDateTime(item.createdAt)} · ${escapeHtml(item.answerA)} / ${escapeHtml(item.answerB)}</span><span class="status-pill ${["submitted", "payment_pending"].includes(item.status) ? "waiting" : ""}">${escapeHtml(statusLabel(item.status))}</span></div>${item.moderationNote ? `<p class="form-disclaimer">Hinweis: ${escapeHtml(item.moderationNote)}</p>` : ""}</div>`).join("") : `<div class="dashboard-card"><p class="question">Noch keine eingereichte Frage.</p><div class="card-meta"><span>Deine Fragen erscheinen nach bestätigter Zahlung und Moderation hier.</span></div></div>`}`;
    if (isAdmin) renderAdminDashboard();
  } catch (error) {
    console.warn("Eigene Einreichungen konnten nicht geladen werden.", error);
    $("#user-dashboard").innerHTML = `<p class="form-disclaimer">Deine Einreichungen konnten gerade nicht geladen werden.</p>`;
  }
}

async function renderAdminDashboard() {
  if (!db || !isAdmin) return;
  try {
    const query = firebaseApi.query(firebaseApi.collection(db, "submissions"), firebaseApi.where("status", "==", "submitted"), firebaseApi.orderBy("createdAt", "asc"), firebaseApi.limit(30));
    const snapshot = await firebaseApi.getDocs(query);
    const dashboard = $("#admin-dashboard");
    dashboard.innerHTML = `<div class="dashboard-title"><h3>Moderationswarteschlange</h3><span>${snapshot.size} offen</span></div>${snapshot.empty ? `<p class="form-disclaimer">Keine offenen Einreichungen.</p>` : snapshot.docs.map((doc) => { const item = doc.data(); return `<div class="dashboard-card admin-card"><p class="question">${escapeHtml(item.text)}</p><p class="queue-meta">${escapeHtml(item.answerA)} / ${escapeHtml(item.answerB)} · ${formatDateTime(item.createdAt)}</p><div class="admin-action-row"><button class="admin-action" type="button" data-admin-action="approve" data-submission-id="${escapeHtml(doc.id)}">Freigeben</button><button class="admin-action" type="button" data-admin-action="edit" data-submission-id="${escapeHtml(doc.id)}">Bearbeiten</button><button class="admin-action" type="button" data-admin-action="reject" data-submission-id="${escapeHtml(doc.id)}">Ablehnen</button><button class="admin-action" type="button" data-admin-action="delete" data-submission-id="${escapeHtml(doc.id)}">Löschen</button></div></div>`; }).join("")}`;
  } catch (error) {
    console.error(error);
    $("#admin-dashboard").innerHTML = `<p class="form-disclaimer">Admin-Daten konnten nicht geladen werden. Prüfe Query-Indizes und Admin-Claim.</p>`;
  }
}

async function moderateSubmission(submissionId, action) {
  if (!functions || !isAdmin) return;
  const payload = { submissionId, action };
  if (action === "edit") {
    const text = window.prompt("Neue Frage (leer lassen = nicht ändern):", ""); if (text === null) return;
    const answerA = window.prompt("Neue Antwort 01 (leer lassen = nicht ändern):", ""); if (answerA === null) return;
    const answerB = window.prompt("Neue Antwort 02 (leer lassen = nicht ändern):", ""); if (answerB === null) return;
    payload.text = text.trim(); payload.answerA = answerA.trim(); payload.answerB = answerB.trim();
  }
  if (action === "reject") { const note = window.prompt("Optionaler Moderationshinweis:", ""); if (note === null) return; payload.moderationNote = note.trim(); }
  if (action === "delete" && !window.confirm("Diese Einreichung dauerhaft löschen?")) return;
  try {
    const call = firebaseApi.httpsCallable(functions, "moderateSubmission");
    await call(payload); showToast(action === "approve" ? "Frage freigegeben." : "Moderationsaktion gespeichert.");
    await renderAdminDashboard(); await loadUserSubmissions();
  } catch (error) { showToast(errorMessage(error), true); }
}

function setAuthMode(mode) {
  authMode = mode;
  $$(".auth-tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.authMode === mode));
  $("#auth-submit").innerHTML = mode === "login" ? "ANMELDEN <span>↗</span>" : "KONTO ANLEGEN <span>↗</span>";
  $("#auth-name").required = mode === "register";
  document.querySelector('label[for="auth-name"]')?.toggleAttribute("hidden", mode === "login");
  $("#auth-name").toggleAttribute("hidden", mode === "login");
}

function bindEvents() {
  $("#menu-button").addEventListener("click", () => {
    const drawer = $("#menu-drawer"); const open = drawer.getAttribute("aria-hidden") === "true";
    drawer.setAttribute("aria-hidden", String(!open)); $("#menu-button").setAttribute("aria-expanded", String(open)); drawer.classList.toggle("open", open);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") { $$(".modal-backdrop").filter((modal) => !modal.hidden).forEach((modal) => closeModal(modal.id)); $("#menu-drawer").classList.remove("open"); }
  });
  document.addEventListener("click", (event) => {
    const route = event.target.closest("[data-route]");
    if (route) {
      event.preventDefault(); const target = route.dataset.route; const result = new URLSearchParams(window.location.search).get("result");
      if (target === "archive") { history.pushState({}, "", "#archive-page"); showRoute("archive"); }
      else if (target === "all-questions") { history.pushState({}, "", "#all-questions-page"); showRoute("all-questions"); }
      else if (target === "result" && result) showRoute("result");
      else { history.pushState({}, "", "#top"); showRoute("home"); }
      $("#menu-drawer").classList.remove("open"); return;
    }
    const openTarget = event.target.closest("[data-open]");
    if (openTarget) { const current = openTarget.dataset.closeCurrent; if (current) closeModal(current); openModal(openTarget.dataset.open); return; }
    const closeTarget = event.target.closest("[data-close]");
    if (closeTarget) { closeModal(closeTarget.dataset.close); return; }
    if (event.target.classList.contains("modal-backdrop")) { closeModal(event.target.id); return; }
    const answer = event.target.closest("[data-answer]"); if (answer) castVote(answer.dataset.answer);
    const resultCardTarget = event.target.closest("[data-result-id]"); if (resultCardTarget) { history.pushState({}, "", resultCardTarget.getAttribute("href")); showRoute("result"); }
    const adminAction = event.target.closest("[data-admin-action]"); if (adminAction) moderateSubmission(adminAction.dataset.submissionId, adminAction.dataset.adminAction);
    const accountView = event.target.closest("[data-account-view]");
    if (accountView) { const admin = accountView.dataset.accountView === "admin"; $$(".account-tab").forEach((tab) => tab.classList.toggle("active", tab === accountView)); $("#user-dashboard").hidden = admin; $("#admin-dashboard").hidden = !admin; if (admin) renderAdminDashboard(); }
  });
  $$(".auth-tab").forEach((tab) => tab.addEventListener("click", () => setAuthMode(tab.dataset.authMode)));
  $("#auth-form").addEventListener("submit", async (event) => {
    event.preventDefault(); if (!auth) { showToast("Firebase ist noch nicht eingerichtet.", true); return; }
    const email = $("#auth-email").value.trim(); const password = $("#auth-password").value;
    try {
      if (authMode === "register") { const credential = await firebaseApi.createUserWithEmailAndPassword(auth, email, password); const name = $("#auth-name").value.trim(); if (name) await firebaseApi.updateProfile(credential.user, { displayName: name }); await firebaseApi.sendEmailVerification(credential.user); showToast("Konto angelegt. Bitte bestätige deine E-Mail-Adresse."); }
      else { await firebaseApi.signInWithEmailAndPassword(auth, email, password); showToast("Anmeldung erfolgreich."); }
      closeModal("account-modal");
    } catch (error) { showToast(errorMessage(error), true); }
  });
  $("#password-reset").addEventListener("click", async () => {
    if (!auth) { showToast("Firebase ist noch nicht eingerichtet.", true); return; }
    const email = $("#auth-email").value.trim(); if (!email) { showToast("Bitte zuerst deine E-Mail-Adresse eingeben.", true); return; }
    try { await firebaseApi.sendPasswordResetEmail(auth, email); showToast("E-Mail zum Zurücksetzen wurde angefordert."); } catch (error) { showToast(errorMessage(error), true); }
  });
  $("#logout-button").addEventListener("click", async () => { if (auth) await firebaseApi.signOut(auth); closeModal("account-modal"); });
  $("#delete-account-button").addEventListener("click", async () => {
    if (!currentUser || !functions || !window.confirm("Konto und eigene Einreichungen, Stimmen sowie Zahlungsdaten endgültig löschen?")) return;
    try {
      const call = firebaseApi.httpsCallable(functions, "deleteMyAccount");
      await call({});
      if (auth) await firebaseApi.signOut(auth);
      closeModal("account-modal");
      showToast("Dein Konto wurde gelöscht.");
    } catch (error) { showToast(errorMessage(error), true); }
  });
  $("#verify-email-button").addEventListener("click", async () => { try { await firebaseApi.sendEmailVerification(currentUser); showToast("Verifizierungsmail wurde gesendet."); } catch (error) { showToast(errorMessage(error), true); } });
  $("#submit-form").addEventListener("submit", submitQuestion);
  ["#new-question", "#new-answer-a", "#new-answer-b"].forEach((selector) => $(selector).addEventListener("input", () => { $("#preview-question").textContent = $("#new-question").value.trim() || "Deine Frage?"; $("#preview-a").textContent = ($("#new-answer-a").value.trim() || "ANTWORT 01").toUpperCase(); $("#preview-b").textContent = ($("#new-answer-b").value.trim() || "ANTWORT 02").toUpperCase(); }));
  $("#archive-search").addEventListener("input", renderArchive); $("#archive-filter").addEventListener("change", renderArchive); $("#archive-more").addEventListener("click", () => loadCompletedQuestions(false));
  $("#cookie-dismiss")?.addEventListener("click", () => { localStorage.setItem("frageleben-cookie-choice", "necessary"); $("#cookie-banner").hidden = true; });
  $("#cookie-settings")?.addEventListener("click", () => openModal("privacy-modal"));
  window.addEventListener("popstate", showRouteFromLocation); window.addEventListener("hashchange", showRouteFromLocation);
}

function showRouteFromLocation() {
  const params = new URLSearchParams(window.location.search);
  showRoute(params.has("result") ? "result" : window.location.hash === "#archive-page" ? "archive" : window.location.hash === "#all-questions-page" ? "all-questions" : "home");
}

function handlePaymentReturn() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("payment") === "success") { showToast("Stripe hat dich zurückgeleitet. Der Einreichungsstatus erscheint nach der serverseitigen Zahlungsbestätigung."); history.replaceState({}, "", "#top"); }
}

async function init() {
  bindEvents(); setAuthMode("login"); showRouteFromLocation(); handlePaymentReturn();
  if (!localStorage.getItem("frageleben-cookie-choice")) $("#cookie-banner").hidden = false;
  const configured = await loadFirebase();
  if (configured) { await Promise.all([loadActiveQuestion(), loadCompletedQuestions(true)]); showRouteFromLocation(); }
  else { renderActiveQuestion(); renderRecentResults(); renderAllQuestions(); }
  setInterval(renderTimer, 1000);
}

init();
