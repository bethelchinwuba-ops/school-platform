import { initPortal, el, toast } from "/js/portal.js";
import { getSubjects, getTeachers, saveSubject, removeSubject } from "/js/store.js";

initPortal();

const body = document.getElementById("subjects-body");
const dialog = document.getElementById("subject-dialog");
const form = document.getElementById("subject-form");
const search = document.getElementById("subject-search");
const sectionFilter = document.getElementById("subject-section-filter");
let subjects = [];
let teachers = [];

function sectionLabel(section) {
  return section === "JUNIOR" ? "Junior" : section === "SENIOR" ? "Senior" : "Junior & Senior";
}

function openForm(subject) {
  form.reset();
  document.getElementById("subject-form-note").textContent = "";
  document.getElementById("subject-name-error").textContent = "";
  document.getElementById("subject-id").value = subject?.id || "";
  document.getElementById("subject-name").value = subject?.name || "";
  document.getElementById("subject-section").value = subject?.section || "BOTH";
  document.getElementById("subject-dialog-title").textContent = subject ? "Edit subject" : "Add a subject";
  dialog.showModal();
  document.getElementById("subject-name").focus();
}

function render() {
  const query = search.value.trim().toLowerCase();
  const selectedSection = sectionFilter.value;
  const visible = subjects.filter((subject) => {
    const sectionMatches = !selectedSection || subject.section === selectedSection ||
      (selectedSection === "JUNIOR" && subject.section === "BOTH") ||
      (selectedSection === "SENIOR" && subject.section === "BOTH");
    return subject.name.toLowerCase().includes(query) && sectionMatches;
  });

  document.getElementById("subject-total").textContent = String(subjects.length);
  document.getElementById("subject-junior").textContent = String(subjects.filter((item) => item.section !== "SENIOR").length);
  document.getElementById("subject-senior").textContent = String(subjects.filter((item) => item.section !== "JUNIOR").length);
  document.getElementById("subject-list-summary").textContent = `${visible.length} of ${subjects.length} subjects`;
  body.replaceChildren();

  if (!visible.length) {
    const row = el("tr");
    const cell = el("td", "table-empty", subjects.length ? "No subjects match those filters." : "No subjects yet. Add your first subject to get started.");
    cell.colSpan = 4;
    row.append(cell);
    body.append(row);
    return;
  }

  visible.forEach((subject) => {
    const row = el("tr");
    const assignedCount = teachers.filter((teacher) => (teacher.subjectIds || []).includes(subject.id)).length;
    const actionsCell = el("td");
    const actions = el("div", "student-actions");
    const edit = el("button", "", "Edit");
    edit.type = "button";
    edit.setAttribute("aria-label", `Edit ${subject.name}`);
    edit.addEventListener("click", () => openForm(subject));
    const remove = el("button", "delete-student", "Remove");
    remove.type = "button";
    remove.setAttribute("aria-label", `Remove ${subject.name}`);
    remove.addEventListener("click", async () => {
      if (!window.confirm(`Remove ${subject.name} from the school subject list?`)) return;
      try {
        await removeSubject(subject.id);
        await loadSubjects();
        toast("Subject removed.");
      } catch (error) {
        toast(error.message);
      }
    });
    actions.append(edit, remove);
    actionsCell.append(actions);
    const scope = el("span", `badge ${subject.section === "JUNIOR" ? "badge--ok" : subject.section === "SENIOR" ? "badge--warn" : ""}`, sectionLabel(subject.section));
    row.append(el("td", "", subject.name));
    const scopeCell = el("td");
    scopeCell.append(scope);
    row.append(scopeCell, el("td", "", String(assignedCount)), actionsCell);
    body.append(row);
  });
}

async function loadSubjects() {
  [subjects, teachers] = await Promise.all([getSubjects(), getTeachers()]);
  subjects.sort((a, b) => a.name.localeCompare(b.name));
  render();
}

document.getElementById("add-subject").addEventListener("click", () => openForm());
document.getElementById("close-subject-dialog").addEventListener("click", () => dialog.close());
document.getElementById("cancel-subject-dialog").addEventListener("click", () => dialog.close());
search.addEventListener("input", render);
sectionFilter.addEventListener("change", render);
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = document.getElementById("subject-name").value.trim();
  const nameError = name.length < 2 ? "Enter a subject name." : "";
  document.getElementById("subject-name-error").textContent = nameError;
  if (nameError) return;

  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = "Saving…";
  try {
    await saveSubject({
      id: document.getElementById("subject-id").value || undefined,
      name,
      section: document.getElementById("subject-section").value,
    });
    dialog.close();
    await loadSubjects();
    toast("Subject saved. It is now available when assigning teachers.");
  } catch (error) {
    document.getElementById("subject-form-note").textContent = error.message || "Could not save this subject.";
  } finally {
    button.disabled = false;
    button.textContent = "Save subject";
  }
});

loadSubjects();
