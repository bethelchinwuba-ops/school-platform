import { initPortal, el, toast, initials } from "/js/portal.js";
import { getTeacherAttendanceEvents, saveTeacherEventAttendance } from "/js/store.js";

const session = initPortal();
const container = document.getElementById("teacher-attendance-events");
let events = [];

function dateLabel(date) {
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
}

function render() {
  container.replaceChildren();
  if (!events.length) {
    container.append(el("article", "panel table-empty", "No attendance registers have been assigned to you yet. Ask the school admin to create an event and assign your classes."));
    return;
  }
  events.forEach((event) => {
    const card = el("article", "panel teacher-attendance-card");
    const heading = el("div", "teacher-attendance-card__head");
    const copy = el("div");
    copy.append(el("h2", "", event.title), el("p", "", `${event.className} · ${dateLabel(event.date)} · ${event.type === "GENERAL" ? "General event" : "Class attendance"}`));
    const status = el("span", `badge ${event.completed ? "badge--ok" : "badge--warn"}`, event.completed ? "Submitted" : "Needs attendance");
    heading.append(copy, status);
    card.append(heading);
    if (event.notes) card.append(el("p", "teacher-attendance-instructions", event.notes));
    const tableWrap = el("div", "table-wrap");
    const table = document.createElement("table");
    table.className = "table teacher-attendance-table";
    const head = document.createElement("thead");
    const headerRow = document.createElement("tr");
    ["Student", "Admission number", "Status"].forEach((label) => headerRow.append(el("th", "", label)));
    head.append(headerRow);
    const body = document.createElement("tbody");
    event.entries.forEach((entry) => {
      const row = document.createElement("tr");
      const name = el("td");
      name.append(el("span", "teacher-attendance-student", entry.fullName));
      const select = document.createElement("select");
      select.className = "attendance-status-select teacher-event-status";
      select.dataset.studentId = entry.studentId;
      select.setAttribute("aria-label", `Attendance status for ${entry.fullName}`);
      ["Present", "Late", "Absent"].forEach((value) => select.add(new Option(value, value)));
      if (entry.status !== "Unmarked") select.value = entry.status;
      const statusCell = el("td");
      statusCell.append(select);
      row.append(name, el("td", "", entry.regNo), statusCell);
      body.append(row);
    });
    table.append(head, body);
    tableWrap.append(table);
    card.append(tableWrap);
    const actions = el("div", "teacher-attendance-card__actions");
    const markPresent = el("button", "btn btn--ghost", "Mark all present");
    markPresent.type = "button";
    markPresent.addEventListener("click", () => {
      card.querySelectorAll(".teacher-event-status").forEach((select) => { select.value = "Present"; });
    });
    const save = el("button", "btn", event.completed ? "Update attendance" : "Submit attendance");
    save.type = "button";
    save.addEventListener("click", async () => {
      save.disabled = true;
      save.textContent = "Saving…";
      try {
        const entries = [...card.querySelectorAll(".teacher-event-status")].map((select) => ({ studentId: select.dataset.studentId, status: select.value }));
        await saveTeacherEventAttendance(session.user.id, event.id, event.classId, entries);
        events = await getTeacherAttendanceEvents(session.user.id);
        render();
        toast("Attendance submitted to the school admin.");
      } catch (error) {
        document.getElementById("teacher-attendance-error").textContent = error.message || "Could not save this register.";
        document.getElementById("teacher-attendance-error").hidden = false;
        save.disabled = false;
        save.textContent = event.completed ? "Update attendance" : "Submit attendance";
      }
    });
    actions.append(markPresent, save);
    card.append(actions);
    container.append(card);
  });
}

if (session) {
  document.getElementById("user-name").textContent = session.user.fullName || session.user.name || "Teacher";
  document.getElementById("avatar").textContent = initials(session.user.fullName || session.user.name || "Teacher");
  getTeacherAttendanceEvents(session.user.id).then((list) => { events = list; render(); }).catch(() => {
    document.getElementById("teacher-attendance-error").textContent = "Could not load your attendance assignments.";
    document.getElementById("teacher-attendance-error").hidden = false;
  });
}
