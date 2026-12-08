import { initPortal, el, toast } from "/js/portal.js";
import { getClasses, getStudents, getAttendanceRegister, saveAttendanceRegister } from "/js/store.js";

const session = initPortal();
const classSelect = document.getElementById("attendance-class");
const dateInput = document.getElementById("attendance-date");
const body = document.getElementById("attendance-body");
const saveButton = document.getElementById("save-attendance");
let classes = [];
let students = [];

function todayInLagos() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return value.year + "-" + value.month + "-" + value.day;
}

if (session) {
  dateInput.value = todayInLagos();
  loadClasses();
}

async function loadClasses() {
  try {
    [classes, students] = await Promise.all([getClasses(), getStudents()]);
    classSelect.replaceChildren(new Option("Choose a class", ""));
    ["JUNIOR", "SENIOR"].forEach((section) => {
      const group = document.createElement("optgroup");
      group.label = section === "JUNIOR" ? "Junior classes" : "Senior classes";
      classes.filter((item) => item.section === section)
        .forEach((item) => group.append(new Option(item.name, item.id)));
      if (group.children.length) classSelect.append(group);
    });
    const preferred = classes.find((item) => item.id === "jss2-a" && students.some((student) => student.classId === item.id))
      || classes.find((item) => students.some((student) => student.classId === item.id));
    if (preferred) classSelect.value = preferred.id;
    await loadRegister();
  } catch (error) {
    showError("Could not load classes. Please refresh and try again.");
  }
}

async function loadRegister() {
  const classId = classSelect.value;
  const date = dateInput.value;
  if (!classId || !date) {
    body.replaceChildren();
    const row = el("tr");
    const cell = el("td", "table-empty", "Choose a class and date to see the register.");
    cell.colSpan = 3;
    row.append(cell);
    body.append(row);
    refreshSummary([]);
    return;
  }
  try {
    const entries = await getAttendanceRegister(classId, date);
    renderEntries(entries);
    const chosenClass = classes.find((item) => item.id === classId);
    document.getElementById("attendance-caption").textContent =
      (chosenClass?.name || "Class") + " · " + new Date(date + "T12:00:00").toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
    document.getElementById("attendance-error").hidden = true;
  } catch (error) {
    showError("Could not load this class register.");
  }
}

function renderEntries(entries) {
  body.replaceChildren();
  if (!entries.length) {
    const row = el("tr");
    const cell = el("td", "table-empty", "No students are enrolled in this class yet.");
    cell.colSpan = 3;
    row.append(cell);
    body.append(row);
    refreshSummary([]);
    return;
  }
  entries.forEach((entry) => {
    const row = el("tr");
    const nameCell = el("td");
    nameCell.append(el("strong", "attendance-student-name", entry.fullName));
    const statusCell = el("td");
    const status = document.createElement("select");
    status.className = "attendance-status-select";
    status.setAttribute("aria-label", "Attendance status for " + entry.fullName);
    ["Unmarked", "Present", "Late", "Absent", "Excused"].forEach((value) => status.add(new Option(value, value)));
    status.value = entry.status;
    status.dataset.studentId = entry.studentId;
    status.addEventListener("change", () => refreshSummary(entries.map((item) => ({
      ...item,
      status: body.querySelector('[data-student-id="' + item.studentId + '"]')?.value || "Unmarked",
    }))));
    statusCell.append(status);
    row.append(nameCell, el("td", "", entry.regNo), statusCell);
    body.append(row);
  });
  refreshSummary(entries);
}

function currentEntries() {
  return [...body.querySelectorAll("[data-student-id]")].map((select) => ({
    studentId: select.dataset.studentId,
    status: select.value,
  }));
}

function refreshSummary(entries) {
  const counts = { Present: 0, Late: 0, Absent: 0, Unmarked: 0 };
  entries.forEach((entry) => { counts[entry.status] = (counts[entry.status] || 0) + 1; });
  document.getElementById("present-count").textContent = String(counts.Present);
  document.getElementById("late-count").textContent = String(counts.Late);
  document.getElementById("absent-count").textContent = String(counts.Absent);
  document.getElementById("unmarked-count").textContent = String(counts.Unmarked);
  saveButton.disabled = !entries.length || counts.Unmarked > 0;
}

function showError(message) {
  const notice = document.getElementById("attendance-error");
  notice.textContent = message;
  notice.hidden = false;
}

classSelect.addEventListener("change", loadRegister);
dateInput.addEventListener("change", loadRegister);
document.getElementById("mark-all-present").addEventListener("click", () => {
  body.querySelectorAll("[data-student-id]").forEach((select) => { select.value = "Present"; });
  refreshSummary(currentEntries());
});
saveButton.addEventListener("click", async () => {
  const entries = currentEntries();
  if (entries.some((entry) => entry.status === "Unmarked")) {
    showError("Mark every student before saving the register.");
    return;
  }
  saveButton.disabled = true;
  try {
    await saveAttendanceRegister(classSelect.value, dateInput.value, entries);
    document.getElementById("attendance-error").hidden = true;
    toast("Attendance register saved.");
  } catch (error) {
    showError(error.message || "Could not save attendance.");
  } finally {
    refreshSummary(currentEntries());
  }
});
