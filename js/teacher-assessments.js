import { initPortal, el, toast } from "/js/portal.js";
import { getTeacherAssessments, saveTeacherAssessment, setTeacherAssessmentStatus } from "/js/store.js";

const session = initPortal();
const form = document.getElementById("assessment-form");
const classSelect = document.getElementById("assessment-class");
const subjectSelect = document.getElementById("assessment-subject");
const search = document.getElementById("assessment-search");
const filter = document.getElementById("assessment-filter");
const rows = document.getElementById("assessment-rows");
let workspace = { classes: [], subjects: [], assessments: [] };

function fillSubjects() {
  const selectedClass = workspace.classes.find((item) => item.id === classSelect.value);
  const subjects = workspace.subjects.filter((item) => !selectedClass || item.section === "BOTH" || item.section === selectedClass.section);
  subjectSelect.replaceChildren(new Option("Choose subject", ""));
  subjects.forEach((item) => subjectSelect.add(new Option(item.name, item.id)));
  if (subjects.length === 1) subjectSelect.value = subjects[0].id;
}

function render() {
  const query = search.value.trim().toLowerCase();
  const status = filter.value;
  const visible = workspace.assessments.filter((item) =>
    `${item.title} ${item.className} ${item.subjectName}`.toLowerCase().includes(query) && (!status || item.status === status)
  );
  document.getElementById("assessment-summary").textContent = `${visible.length} of ${workspace.assessments.length} assessments`;
  rows.replaceChildren();
  if (!visible.length) {
    const row = el("tr"); const cell = el("td", "table-empty", workspace.assessments.length ? "No assessments match those filters." : "No assessments planned yet."); cell.colSpan = 6; row.append(cell); rows.append(row); return;
  }
  visible.forEach((item) => {
    const row = el("tr"); const title = el("td", "assessment-title-cell");
    title.append(el("strong", "", item.title), el("small", "", item.type));
    const statusCell = el("td");
    statusCell.append(el("span", `results-badge ${item.status === "Completed" ? "results-badge--published" : "results-badge--pending"}`, item.status));
    const action = el("td");
    if (item.status !== "Completed") {
      const button = el("button", "results-view-button", "Mark complete"); button.type = "button";
      button.addEventListener("click", async () => {
        try { await setTeacherAssessmentStatus(session.user.id, item.id, "Completed"); await load(); toast("Assessment marked complete."); }
        catch (error) { showError(error.message); }
      });
      action.append(button);
    } else action.textContent = "—";
    const date = new Date(`${item.dueDate}T12:00:00`).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" });
    row.append(title, el("td", "", `${item.className} · ${item.subjectName}`), el("td", "", date), el("td", "", String(item.studentCount)), statusCell, action);
    rows.append(row);
  });
}

function showError(message) {
  const notice = document.getElementById("assessment-error"); notice.textContent = message; notice.hidden = false;
}

async function load() {
  if (!session) return;
  try {
    workspace = await getTeacherAssessments(session.user.id);
    classSelect.replaceChildren(new Option("Choose class", ""));
    workspace.classes.forEach((item) => classSelect.add(new Option(item.name, item.id)));
    if (workspace.classes.length === 1) classSelect.value = workspace.classes[0].id;
    fillSubjects();
    render();
  } catch (error) { showError(error.message || "Could not load your assessments."); }
}

classSelect.addEventListener("change", fillSubjects);
search.addEventListener("input", render);
filter.addEventListener("change", render);
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const note = document.getElementById("assessment-note");
  note.textContent = "";
  const button = document.getElementById("assessment-save"); button.disabled = true; button.textContent = "Adding…";
  try {
    await saveTeacherAssessment(session.user.id, {
      title: document.getElementById("assessment-title").value,
      classId: classSelect.value,
      subjectId: subjectSelect.value,
      type: document.getElementById("assessment-type").value,
      dueDate: document.getElementById("assessment-date").value,
      points: document.getElementById("assessment-points").value,
    });
    form.reset();
    document.getElementById("assessment-points").value = "20";
    fillSubjects();
    await load();
    note.textContent = "Assessment added to your plan.";
    toast("Assessment added.");
  } catch (error) { note.textContent = error.message || "Could not add this assessment."; }
  finally { button.disabled = false; button.textContent = "Add assessment"; }
});

const defaultDue = new Date(); defaultDue.setDate(defaultDue.getDate() + 7);
document.getElementById("assessment-date").value = defaultDue.toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
load();
