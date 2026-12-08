import { initPortal, el, toast } from "/js/portal.js";
import {
  getAcademicSessions,
  saveAcademicSession,
  removeAcademicSession,
  saveAcademicTerm,
  removeAcademicTerm,
} from "/js/store.js";

initPortal();

const sessionSelect = document.getElementById("calendar-session-select");
const termsBody = document.getElementById("terms-body");
const sessionDialog = document.getElementById("session-dialog");
const sessionForm = document.getElementById("session-form");
const termDialog = document.getElementById("term-dialog");
const termForm = document.getElementById("term-form");
let sessions = [];
let selectedSessionId = "";

function selectedSession() {
  return sessions.find((session) => session.id === selectedSessionId) || null;
}

function formatDate(value) {
  if (!value) return "—";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-NG", {
    day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos",
  });
}

function renderSessionOptions() {
  const selected = selectedSessionId;
  sessionSelect.replaceChildren();
  sessions.forEach((session) => {
    const label = session.isCurrent ? `${session.name} · Current` : session.name;
    sessionSelect.add(new Option(label, session.id));
  });
  if (!sessions.length) sessionSelect.add(new Option("No sessions yet", ""));
  selectedSessionId = sessions.some((session) => session.id === selected)
    ? selected
    : sessions.find((session) => session.isCurrent)?.id || sessions[0]?.id || "";
  sessionSelect.value = selectedSessionId;
}

function render() {
  const current = sessions.find((session) => session.isCurrent);
  const currentTerm = current?.terms.find((term) => term.status === "CURRENT");
  const session = selectedSession();
  document.getElementById("current-session-summary").textContent = current?.name || "Not set";
  document.getElementById("current-term-summary").textContent = currentTerm?.name || "Not set";
  document.getElementById("term-count-summary").textContent = String(session?.terms.length || 0);
  document.getElementById("calendar-caption").textContent = session
    ? `${session.terms.length} terms in ${session.name}`
    : "Create an academic session to add term dates.";

  const status = document.getElementById("calendar-session-status");
  status.textContent = session ? (session.isCurrent ? "Current session" : "Not current") : "";
  status.className = `calendar-session-status${session?.isCurrent ? " calendar-session-status--current" : ""}`;
  document.getElementById("calendar-session-dates").textContent = session
    ? `${formatDate(session.startDate)} – ${formatDate(session.endDate)}`
    : "";
  const addTermButton = document.getElementById("add-term");
  addTermButton.disabled = !session || session.terms.length >= 3;
  addTermButton.title = session?.terms.length >= 3 ? "All three terms are already set up" : "Add term";
  document.getElementById("edit-session").disabled = !session;
  document.getElementById("set-current-session").hidden = !session || session.isCurrent;
  const removeButton = document.getElementById("remove-session");
  removeButton.disabled = !session || session.isCurrent || session.terms.length > 0;
  removeButton.title = session?.terms.length ? "Remove the session terms first" : session?.isCurrent ? "Set another session as current first" : "Remove this session";

  termsBody.replaceChildren();
  if (!session?.terms.length) {
    const row = el("tr");
    const cell = el("td", "table-empty", "No terms yet. Add the first term for this session.");
    cell.colSpan = 5;
    row.append(cell);
    termsBody.append(row);
    return;
  }

  session.terms.slice().sort((a, b) => a.startDate.localeCompare(b.startDate)).forEach((term) => {
    const row = el("tr");
    const badgeClass = term.status === "CURRENT" ? "badge--ok" : term.status === "UPCOMING" ? "badge--warn" : "";
    const statusCell = el("td");
    statusCell.append(el("span", `badge ${badgeClass}`, term.status.charAt(0) + term.status.slice(1).toLowerCase()));
    const actionsCell = el("td");
    const actions = el("div", "student-actions");
    const edit = el("button", "", "Edit");
    edit.type = "button";
    edit.setAttribute("aria-label", `Edit ${term.name}`);
    edit.addEventListener("click", () => openTermForm(term));
    const remove = el("button", "delete-student", "Remove");
    remove.type = "button";
    remove.setAttribute("aria-label", `Remove ${term.name}`);
    remove.addEventListener("click", async () => {
      if (!window.confirm(`Remove ${term.name} from ${session.name}?`)) return;
      try {
        await removeAcademicTerm(session.id, term.id);
        await loadCalendar(session.id);
        toast("Term removed.");
      } catch (error) {
        toast(error.message);
      }
    });
    actions.append(edit, remove);
    actionsCell.append(actions);
    row.append(el("td", "", term.name), el("td", "", formatDate(term.startDate)), el("td", "", formatDate(term.endDate)), statusCell, actionsCell);
    termsBody.append(row);
  });
}

async function loadCalendar(preferredSessionId) {
  sessions = await getAcademicSessions();
  if (preferredSessionId) selectedSessionId = preferredSessionId;
  renderSessionOptions();
  render();
}

function openSessionForm(session) {
  sessionForm.reset();
  document.getElementById("session-form-note").textContent = "";
  sessionForm.querySelectorAll(".field__error").forEach((node) => { node.textContent = ""; });
  document.getElementById("session-id").value = session?.id || "";
  document.getElementById("session-name").value = session?.name || "";
  document.getElementById("session-start").value = session?.startDate || "";
  document.getElementById("session-end").value = session?.endDate || "";
  document.getElementById("session-current").checked = Boolean(session?.isCurrent);
  document.getElementById("session-dialog-title").textContent = session ? "Edit academic session" : "Add an academic session";
  sessionDialog.showModal();
  document.getElementById("session-name").focus();
}

function fillTermNameOptions(term) {
  const select = document.getElementById("term-name");
  const session = selectedSession();
  const used = new Set((session?.terms || []).filter((item) => item.id !== term?.id).map((item) => item.name));
  select.replaceChildren(new Option("Choose a term", ""));
  ["First term", "Second term", "Third term"].forEach((name) => {
    const option = new Option(name, name);
    option.disabled = used.has(name);
    select.add(option);
  });
  select.value = term?.name || "";
}

function openTermForm(term) {
  const session = selectedSession();
  if (!session) return;
  termForm.reset();
  document.getElementById("term-form-note").textContent = "";
  termForm.querySelectorAll(".field__error").forEach((node) => { node.textContent = ""; });
  document.getElementById("term-id").value = term?.id || "";
  fillTermNameOptions(term);
  document.getElementById("term-status").value = term?.status || (session.terms.some((item) => item.status === "CURRENT") ? "UPCOMING" : "CURRENT");
  document.getElementById("term-start").value = term?.startDate || session.startDate;
  document.getElementById("term-end").value = term?.endDate || session.endDate;
  document.getElementById("term-dialog-title").textContent = term ? "Edit term" : `Add a term · ${session.name}`;
  termDialog.showModal();
  document.getElementById("term-name").focus();
}

document.getElementById("add-session").addEventListener("click", () => openSessionForm());
document.getElementById("edit-session").addEventListener("click", () => openSessionForm(selectedSession()));
document.getElementById("add-term").addEventListener("click", () => openTermForm());
document.getElementById("set-current-session").addEventListener("click", async () => {
  const session = selectedSession();
  if (!session) return;
  await saveAcademicSession({ ...session, isCurrent: true });
  await loadCalendar(session.id);
  toast(`${session.name} is now the current session.`);
});
document.getElementById("remove-session").addEventListener("click", async () => {
  const session = selectedSession();
  if (!session || !window.confirm(`Remove academic session ${session.name}?`)) return;
  try {
    await removeAcademicSession(session.id);
    await loadCalendar();
    toast("Academic session removed.");
  } catch (error) {
    toast(error.message);
  }
});
sessionSelect.addEventListener("change", () => {
  selectedSessionId = sessionSelect.value;
  render();
});

sessionDialog.addEventListener("click", (event) => { if (event.target === sessionDialog) sessionDialog.close(); });
termDialog.addEventListener("click", (event) => { if (event.target === termDialog) termDialog.close(); });
document.getElementById("close-session-dialog").addEventListener("click", () => sessionDialog.close());
document.getElementById("cancel-session-dialog").addEventListener("click", () => sessionDialog.close());
document.getElementById("close-term-dialog").addEventListener("click", () => termDialog.close());
document.getElementById("cancel-term-dialog").addEventListener("click", () => termDialog.close());

sessionForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = document.getElementById("session-name").value.trim();
  const startDate = document.getElementById("session-start").value;
  const endDate = document.getElementById("session-end").value;
  const years = name.match(/^(\d{4})\/(\d{4})$/);
  const nameError = !years || Number(years[2]) !== Number(years[1]) + 1 ? "Use consecutive years, like 2026/2027." : "";
  const startError = !startDate ? "Choose a start date." : "";
  const endError = !endDate || endDate < startDate ? "Choose an end date after the start date." : "";
  document.getElementById("session-name-error").textContent = nameError;
  document.getElementById("session-start-error").textContent = startError;
  document.getElementById("session-end-error").textContent = endError;
  if (nameError || startError || endError) return;
  const button = sessionForm.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = "Saving…";
  try {
    const saved = await saveAcademicSession({
      id: document.getElementById("session-id").value || undefined,
      name, startDate, endDate, isCurrent: document.getElementById("session-current").checked,
    });
    sessionDialog.close();
    await loadCalendar(saved.id);
    toast("Academic session saved.");
  } catch (error) {
    document.getElementById("session-form-note").textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = "Save session";
  }
});

termForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const session = selectedSession();
  if (!session) return;
  const name = document.getElementById("term-name").value;
  const startDate = document.getElementById("term-start").value;
  const endDate = document.getElementById("term-end").value;
  const nameError = !name ? "Choose a term." : "";
  const startError = !startDate ? "Choose a start date." : "";
  const endError = !endDate || endDate < startDate ? "Choose an end date after the start date." : "";
  document.getElementById("term-name-error").textContent = nameError;
  document.getElementById("term-start-error").textContent = startError;
  document.getElementById("term-end-error").textContent = endError;
  if (nameError || startError || endError) return;
  const button = termForm.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = "Saving…";
  try {
    await saveAcademicTerm({
      id: document.getElementById("term-id").value || undefined,
      sessionId: session.id,
      name,
      startDate,
      endDate,
      status: document.getElementById("term-status").value,
    });
    termDialog.close();
    await loadCalendar(session.id);
    toast("Term saved to the academic calendar.");
  } catch (error) {
    document.getElementById("term-form-note").textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = "Save term";
  }
});

loadCalendar();
