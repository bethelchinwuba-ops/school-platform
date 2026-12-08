import { initPortal, el, toast } from "/js/portal.js";
import { getClasses, getStudents, promoteStudents } from "/js/store.js";

initPortal();

const sourceSelect = document.getElementById("promotion-source");
const targetSelect = document.getElementById("promotion-target");
const body = document.getElementById("promotion-students");
const selectAll = document.getElementById("promotion-select-all");
const promoteButton = document.getElementById("promote-selected");
let classes = [];
let students = [];
let selectedIds = new Set();

function currentClass() {
  return classes.find((item) => item.id === sourceSelect.value);
}

function eligibleStudents() {
  return students.filter((student) => student.classId === sourceSelect.value && student.status !== "Inactive");
}

function refreshTargets() {
  const sourceId = sourceSelect.value;
  targetSelect.replaceChildren(new Option("Choose a destination", ""));
  classes.filter((item) => item.id !== sourceId).forEach((item) => targetSelect.add(new Option(item.name, item.id)));
  targetSelect.disabled = !sourceId || classes.length < 2;
  updateControls();
}

function updateControls() {
  const eligible = eligibleStudents();
  const selected = eligible.filter((student) => selectedIds.has(student.id));
  document.getElementById("promotion-class-count").textContent = String(students.filter((student) => student.classId === sourceSelect.value).length);
  document.getElementById("promotion-eligible-count").textContent = String(eligible.length);
  document.getElementById("promotion-selected-count").textContent = String(selected.length);
  selectAll.checked = eligible.length > 0 && selected.length === eligible.length;
  selectAll.indeterminate = selected.length > 0 && selected.length < eligible.length;
  promoteButton.disabled = !selected.length || !targetSelect.value;
}

function renderStudents() {
  const source = currentClass();
  const listed = students.filter((student) => student.classId === sourceSelect.value);
  body.replaceChildren();
  document.getElementById("promotion-caption").textContent = source
    ? `${source.name} · ${listed.length} student${listed.length === 1 ? "" : "s"}`
    : "Select a source class to see its students.";

  if (!source) {
    const row = el("tr");
    const cell = el("td", "table-empty", "Choose a class to load students.");
    cell.colSpan = 5;
    row.append(cell);
    body.append(row);
    updateControls();
    return;
  }
  if (!listed.length) {
    const row = el("tr");
    const cell = el("td", "table-empty", "There are no students in this class yet.");
    cell.colSpan = 5;
    row.append(cell);
    body.append(row);
    updateControls();
    return;
  }

  listed.forEach((student) => {
    const row = el("tr");
    const eligible = student.status !== "Inactive";
    const checkCell = el("td");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = selectedIds.has(student.id);
    checkbox.disabled = !eligible;
    checkbox.setAttribute("aria-label", `Select ${student.fullName}`);
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) selectedIds.add(student.id);
      else selectedIds.delete(student.id);
      updateControls();
    });
    checkCell.append(checkbox);
    const nameCell = el("td");
    nameCell.append(el("strong", "", student.fullName));
    const statusClass = student.status === "Active" ? "badge--ok" : student.status === "Pending" ? "badge--warn" : "";
    const statusCell = el("td");
    statusCell.append(el("span", `badge ${statusClass}`, student.status));
    row.append(checkCell, nameCell, el("td", "", student.regNo), el("td", "", student.className), statusCell);
    if (!eligible) row.classList.add("promotion-row--inactive");
    body.append(row);
  });
  updateControls();
}

async function loadPromotion() {
  [classes, students] = await Promise.all([getClasses(), getStudents()]);
  sourceSelect.replaceChildren(new Option("Choose a class", ""));
  classes.forEach((item) => sourceSelect.add(new Option(item.name, item.id)));
  renderStudents();
}

sourceSelect.addEventListener("change", () => {
  selectedIds = new Set();
  refreshTargets();
  renderStudents();
});
targetSelect.addEventListener("change", updateControls);
selectAll.addEventListener("change", () => {
  if (selectAll.checked) eligibleStudents().forEach((student) => selectedIds.add(student.id));
  else eligibleStudents().forEach((student) => selectedIds.delete(student.id));
  renderStudents();
});

promoteButton.addEventListener("click", async () => {
  const selected = eligibleStudents().filter((student) => selectedIds.has(student.id));
  const source = currentClass();
  const target = classes.find((item) => item.id === targetSelect.value);
  if (!source || !target || !selected.length) return;
  const confirmed = window.confirm(`Move ${selected.length} student${selected.length === 1 ? "" : "s"} from ${source.name} to ${target.name}? Their admission numbers will stay the same.`);
  if (!confirmed) return;

  promoteButton.disabled = true;
  promoteButton.textContent = "Moving students…";
  document.getElementById("promotion-note").textContent = "";
  try {
    const result = await promoteStudents(selected.map((student) => student.id), target.id);
    document.getElementById("promotion-note").textContent = `${result.count} student${result.count === 1 ? "" : "s"} moved to ${result.targetClass}.`;
    selectedIds = new Set();
    students = await getStudents();
    renderStudents();
    toast("Class promotion saved.");
  } catch (error) {
    document.getElementById("promotion-error").textContent = error.message || "Could not promote those students.";
    document.getElementById("promotion-error").hidden = false;
  } finally {
    promoteButton.textContent = "Promote selected students";
    updateControls();
  }
});

loadPromotion().catch(() => {
  document.getElementById("promotion-error").textContent = "Could not load class records. Please refresh the page.";
  document.getElementById("promotion-error").hidden = false;
});
