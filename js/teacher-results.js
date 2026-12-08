import { initPortal, el, toast } from "/js/portal.js";
import { getTeacherResultWorkspace, getTeacherResultRegister, saveTeacherResultSubmission } from "/js/store.js";

const session = initPortal();
const classSelect = document.getElementById("compile-class");
const subjectSelect = document.getElementById("compile-subject");
const tbody = document.getElementById("compile-rows");
const search = document.getElementById("result-search");
const saveButton = document.getElementById("save-draft");
const submitButton = document.getElementById("submit-results");
let workspace = null;
let register = null;

function showError(message) { const notice = document.getElementById("compile-error"); notice.textContent = message; notice.hidden = false; }

function fillSubjects() {
  const selectedClass = workspace?.classes.find((item) => item.id === classSelect.value);
  const subjects = (workspace?.subjects || []).filter((item) => !selectedClass || item.section === "BOTH" || item.section === selectedClass.section);
  const previous = subjectSelect.value;
  subjectSelect.replaceChildren(new Option("Choose your subject", ""));
  subjects.forEach((item) => subjectSelect.add(new Option(item.name, item.id)));
  if (subjects.some((item) => item.id === previous)) subjectSelect.value = previous;
  else if (subjects.length === 1) subjectSelect.value = subjects[0].id;
}

function scoreInput(student, kind, max, value) {
  const input = el("input", "score-entry");
  input.type = "number"; input.min = "0"; input.max = String(max); input.step = "1";
  input.setAttribute("aria-label", `${kind === "coursework" ? "Coursework" : "Exam"} score for ${student.fullName}`);
  input.placeholder = `0–${max}`; input.value = value ?? ""; input.dataset.kind = kind;
  return input;
}

function render() {
  const query = search.value.trim().toLowerCase();
  const locked = ["Submitted", "Published"].includes(register?.submission?.status);
  tbody.replaceChildren();
  if (!register) {
    const row = el("tr"); const cell = el("td", "table-empty", "Choose a class and subject to load students."); cell.colSpan = 5; row.append(cell); tbody.append(row);
    updateSummary(); return;
  }
  if (!register.students.length) {
    const row = el("tr"); const cell = el("td", "table-empty", "No active students are enrolled in this class."); cell.colSpan = 5; row.append(cell); tbody.append(row);
  }
  register.students.forEach((student) => {
    const row = el("tr"); row.dataset.studentId = student.id;
    const person = el("td", "compile-student-name"); person.append(el("strong", "", student.fullName));
    const coursework = scoreInput(student, "coursework", 40, student.coursework);
    const exam = scoreInput(student, "exam", 60, student.exam);
    coursework.disabled = locked; exam.disabled = locked;
    const totalCell = el("td", "compile-total", student.coursework !== "" && student.exam !== "" ? String(Number(student.coursework) + Number(student.exam)) : "—");
    row.append(person, el("td", "", student.regNo), el("td", "", ""), el("td", "", ""), totalCell);
    row.children[2].append(coursework); row.children[3].append(exam); tbody.append(row);
    row.hidden = !`${student.fullName} ${student.regNo}`.toLowerCase().includes(query);
  });
  const noMatch = el("tr", "compile-no-match"); noMatch.dataset.noMatch = "true";
  const noMatchCell = el("td", "table-empty", "No students match that search."); noMatchCell.colSpan = 5; noMatch.append(noMatchCell);
  noMatch.hidden = !register.students.length || register.students.some((student) => `${student.fullName} ${student.regNo}`.toLowerCase().includes(query));
  tbody.append(noMatch);
  updateSummary();
}

function updateSummary() {
  const students = register?.students || [];
  const complete = students.filter((student) => {
    const row = tbody.querySelector(`[data-student-id="${CSS.escape(student.id)}"]`);
    return row && row.querySelector('[data-kind="coursework"]').value !== "" && row.querySelector('[data-kind="exam"]').value !== "";
  });
  const average = complete.length
    ? Math.round(complete.reduce((sum, student) => {
      const row = tbody.querySelector(`[data-student-id="${CSS.escape(student.id)}"]`);
      return sum + Number(row.querySelector('[data-kind="coursework"]').value) + Number(row.querySelector('[data-kind="exam"]').value);
    }, 0) / complete.length)
    : null;
  document.getElementById("compile-student-count").textContent = String(students.length || 0);
  document.getElementById("compile-complete-count").textContent = `${complete.length} / ${students.length}`;
  document.getElementById("compile-average").textContent = average === null ? "—" : `${average}%`;
  document.getElementById("compile-status").textContent = register?.submission?.status || (register ? "Draft" : "Choose class");
  const canEdit = Boolean(register && !["Submitted", "Published"].includes(register.submission?.status) && students.length);
  saveButton.disabled = !canEdit;
  submitButton.disabled = !canEdit || complete.length !== students.length;
}

function renderHistory() {
  const rows = document.getElementById("compile-history-rows"); rows.replaceChildren();
  const submissions = workspace?.submissions || [];
  if (!submissions.length) { const row = el("tr"); const cell = el("td", "table-empty", "Your saved and submitted results will appear here."); cell.colSpan = 5; row.append(cell); rows.append(row); return; }
  submissions.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).forEach((item) => {
    const row = el("tr");
    const badge = el("span", `results-badge ${item.status === "Published" ? "results-badge--published" : "results-badge--pending"}`, item.status);
    const status = el("td"); status.append(badge);
    const date = new Date(item.updatedAt).toLocaleDateString("en-NG", { day: "numeric", month: "short", timeZone: "Africa/Lagos" });
    row.append(el("td", "", item.className), el("td", "", item.subjectName), el("td", "", item.termName), el("td", "", date), status);
    rows.append(row);
  });
}

async function loadRegister() {
  const classId = classSelect.value; const subjectId = subjectSelect.value;
  if (!classId || !subjectId) { register = null; render(); return; }
  try {
    register = await getTeacherResultRegister(session.user.id, classId, subjectId, workspace.term.id);
    render();
  } catch (error) { register = null; showError(error.message); render(); }
}

async function loadWorkspace() {
  if (!session) return;
  try {
    const previousClass = classSelect.value;
    const previousSubject = subjectSelect.value;
    workspace = await getTeacherResultWorkspace(session.user.id);
    document.getElementById("compile-term").textContent = workspace.term.name;
    classSelect.replaceChildren(new Option("Choose your class", ""));
    workspace.classes.forEach((item) => classSelect.add(new Option(item.name, item.id)));
    if (workspace.classes.some((item) => item.id === previousClass)) classSelect.value = previousClass;
    else if (workspace.classes.length === 1) classSelect.value = workspace.classes[0].id;
    fillSubjects();
    if (workspace.subjects.some((item) => item.id === previousSubject && [...subjectSelect.options].some((option) => option.value === item.id))) subjectSelect.value = previousSubject;
    else if (subjectSelect.options.length === 2) subjectSelect.selectedIndex = 1;
    renderHistory();
    if (classSelect.value && subjectSelect.value) await loadRegister();
  } catch (error) { showError(error.message || "Could not load the score register."); }
}

async function save(status) {
  if (!register || !workspace) return;
  const note = document.getElementById("compile-note"); note.textContent = "";
  const scores = [...tbody.querySelectorAll("tr[data-student-id]")].map((row) => ({
    studentId: row.dataset.studentId,
    coursework: row.querySelector('[data-kind="coursework"]').value,
    exam: row.querySelector('[data-kind="exam"]').value,
  }));
  saveButton.disabled = true; submitButton.disabled = true;
  try {
    const saved = await saveTeacherResultSubmission(session.user.id, {
      id: register.submission?.id,
      classId: classSelect.value,
      subjectId: subjectSelect.value,
      scores,
    }, status);
    note.textContent = status === "Submitted" ? "Results sent to the school admin for review." : "Draft saved in this browser.";
    toast(status === "Submitted" ? "Results submitted for review." : "Draft saved.");
    await loadWorkspace();
  } catch (error) { note.textContent = error.message || "Could not save these results."; updateSummary(); }
}

classSelect.addEventListener("change", () => { fillSubjects(); loadRegister(); });
subjectSelect.addEventListener("change", loadRegister);
search.addEventListener("input", () => {
  const query = search.value.trim().toLowerCase();
  const rows = [...tbody.querySelectorAll("tr[data-student-id]")];
  rows.forEach((row) => {
    const match = `${row.children[0].textContent} ${row.children[1].textContent}`.toLowerCase().includes(query);
    row.hidden = !match;
  });
  const noMatch = tbody.querySelector("[data-no-match]");
  if (noMatch) noMatch.hidden = !rows.length || rows.some((row) => !row.hidden);
});
tbody.addEventListener("input", (event) => {
  const row = event.target.closest("tr[data-student-id]");
  if (!row) return;
  const coursework = row.querySelector('[data-kind="coursework"]'); const exam = row.querySelector('[data-kind="exam"]');
  const total = coursework.value !== "" && exam.value !== "" ? Number(coursework.value) + Number(exam.value) : "—";
  row.querySelector(".compile-total").textContent = String(total);
  updateSummary();
});
saveButton.addEventListener("click", () => save("Draft"));
submitButton.addEventListener("click", () => save("Submitted"));
loadWorkspace();
