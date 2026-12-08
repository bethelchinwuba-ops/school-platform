import { initPortal, el, toast } from "/js/portal.js";
import { getAttendanceEvents, getClasses, getTeachers, saveAttendanceEvent, removeAttendanceEvent } from "/js/store.js";

initPortal();

const form = document.getElementById("attendance-event-form");
const rows = document.getElementById("attendance-assignment-rows");
const eventList = document.getElementById("attendance-event-list");
const typeSelect = document.getElementById("event-type");
let classes = [];
let teachers = [];

function dateValue(date) {
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" });
}

function renderAssignmentRows() {
  rows.replaceChildren();
  if (!classes.length) {
    const row = el("tr");
    const cell = el("td", "table-empty", "Create classes before assigning an attendance event.");
    cell.colSpan = 3;
    row.append(cell);
    rows.append(row);
    return;
  }
  classes.forEach((item) => {
    const row = el("tr");
    const checkCell = el("td");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "event-class-check";
    checkbox.value = item.id;
    checkbox.setAttribute("aria-label", `Include ${item.name}`);
    checkCell.append(checkbox);
    const teacherSelect = document.createElement("select");
    teacherSelect.className = "event-class-teacher";
    teacherSelect.disabled = true;
    teacherSelect.setAttribute("aria-label", `Teacher assigned to ${item.name}`);
    teacherSelect.add(new Option("Choose an active teacher", ""));
    teachers.forEach((teacher) => {
      const assigned = teacher.classIds.includes(item.id);
      teacherSelect.add(new Option(`${teacher.fullName}${assigned ? " · assigned to class" : ""}`, teacher.id));
    });
    checkbox.addEventListener("change", () => { teacherSelect.disabled = !checkbox.checked; });
    row.append(checkCell, el("td", "", item.name));
    const selectCell = el("td");
    selectCell.append(teacherSelect);
    row.append(selectCell);
    rows.append(row);
  });
}

async function renderEvents() {
  const events = await getAttendanceEvents();
  eventList.replaceChildren();
  document.getElementById("attendance-events-caption").textContent = `${events.length} attendance event${events.length === 1 ? "" : "s"} created`;
  if (!events.length) {
    eventList.append(el("article", "panel table-empty", "No events yet. Create one above and assign a teacher to each class."));
    return;
  }
  events.forEach((event) => {
    const card = el("article", "panel attendance-event-card");
    const head = el("div", "attendance-event-card__head");
    const heading = el("div");
    heading.append(el("h3", "", event.title), el("p", "", `${dateValue(event.date)} · ${event.type === "GENERAL" ? "General school event" : "Class attendance"}`));
    const remove = el("button", "notice-remove", "Remove event");
    remove.type = "button";
    remove.addEventListener("click", async () => {
      if (!window.confirm(`Remove “${event.title}” and its attendance registers?`)) return;
      await removeAttendanceEvent(event.id);
      await renderEvents();
      toast("Attendance event removed.");
    });
    head.append(heading, remove);
    card.append(head);
    if (event.notes) card.append(el("p", "attendance-event-card__notes", event.notes));
    const assignments = el("div", "attendance-assignment-chips");
    event.assignments.forEach((assignment) => {
      const completed = assignment.marked === assignment.total && assignment.total > 0;
      assignments.append(el("span", `attendance-assignment-chip${completed ? " attendance-assignment-chip--done" : ""}`, `${assignment.className} · ${assignment.teacherName} · ${assignment.marked}/${assignment.total}`));
    });
    card.append(assignments);
    eventList.append(card);
  });
}

typeSelect.addEventListener("change", () => {
  document.getElementById("event-type-help").textContent = typeSelect.value === "GENERAL"
    ? "Set up a general event and assign staff to mark the classes they are responsible for."
    : "Set up class attendance and assign a teacher to each class register.";
});

document.getElementById("assign-all-classes").addEventListener("click", () => {
  rows.querySelectorAll(".event-class-check").forEach((checkbox) => {
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event("change"));
  });
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const assignments = [...rows.querySelectorAll("tr")].flatMap((row) => {
    const checkbox = row.querySelector(".event-class-check");
    const select = row.querySelector(".event-class-teacher");
    return checkbox?.checked && select?.value ? [{ classId: checkbox.value, teacherId: select.value }] : [];
  });
  const selectedCount = rows.querySelectorAll(".event-class-check:checked").length;
  const note = document.getElementById("attendance-event-note");
  note.textContent = "";
  if (!assignments.length || assignments.length !== selectedCount) {
    note.textContent = "Choose a teacher for every class you include.";
    return;
  }
  const button = document.getElementById("save-attendance-event");
  button.disabled = true;
  button.textContent = "Creating…";
  try {
    await saveAttendanceEvent({
      title: document.getElementById("event-title").value,
      date: document.getElementById("event-date").value,
      type: typeSelect.value,
      notes: document.getElementById("event-notes").value,
      assignments,
    });
    form.reset();
    rows.querySelectorAll(".event-class-teacher").forEach((select) => { select.disabled = true; });
    note.textContent = "Event created and assigned to teachers.";
    await renderEvents();
    toast("Attendance event created.");
  } catch (error) {
    note.textContent = error.message || "Could not create this event.";
  } finally {
    button.disabled = false;
    button.textContent = "Create event";
  }
});

async function load() {
  [classes, teachers] = await Promise.all([getClasses(), getTeachers()]);
  teachers = teachers.filter((teacher) => teacher.status === "Active");
  renderAssignmentRows();
  await renderEvents();
}

load().catch(() => {
  document.getElementById("attendance-event-error").textContent = "Could not load the classes and teachers. Please refresh the page.";
  document.getElementById("attendance-event-error").hidden = false;
});
