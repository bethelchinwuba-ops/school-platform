import { initPortal, el, toast } from "/js/portal.js";
import { getTimetableData, saveTimetableEntry, removeTimetableEntry } from "/js/store.js";

initPortal();

const form = document.getElementById("timetable-form");
const classSelect = document.getElementById("lesson-class");
const subjectSelect = document.getElementById("lesson-subject");
const teacherSelect = document.getElementById("lesson-teacher");
const dayFilter = document.getElementById("timetable-day-filter");
const classFilter = document.getElementById("timetable-class-filter");
const body = document.getElementById("timetable-body");
let data = { classes: [], subjects: [], teachers: [], entries: [] };

function renderSelectors() {
  classSelect.replaceChildren(new Option("Choose a class", ""));
  data.classes.forEach((item) => classSelect.add(new Option(item.name, item.id)));
  classFilter.replaceChildren(new Option("All classes", ""));
  data.classes.forEach((item) => classFilter.add(new Option(item.name, item.id)));
  refreshSubjectTeacherOptions();
}

function refreshSubjectTeacherOptions() {
  const classId = classSelect.value;
  const classRecord = data.classes.find((item) => item.id === classId);
  const subjectType = classRecord?.section === "JUNIOR" ? "JUNIOR" : "SENIOR";
  const subjects = data.subjects.filter((item) => item.section === "BOTH" || item.section === subjectType);
  const selectedSubject = subjectSelect.value;
  subjectSelect.replaceChildren(new Option(classRecord ? "Choose a subject" : "Choose a class first", ""));
  subjects.forEach((item) => subjectSelect.add(new Option(item.name, item.id)));
  subjectSelect.disabled = !classRecord;
  if (subjects.some((item) => item.id === selectedSubject)) subjectSelect.value = selectedSubject;
  refreshTeacherOptions();
}

function refreshTeacherOptions() {
  const classId = classSelect.value;
  const subjectId = subjectSelect.value;
  const selectedTeacher = teacherSelect.value;
  const matching = data.teachers.filter((teacher) => teacher.classIds.includes(classId) && teacher.subjectIds.includes(subjectId));
  teacherSelect.replaceChildren(new Option(classId && subjectId ? "Choose an assigned teacher" : "Choose class and subject first", ""));
  matching.forEach((item) => teacherSelect.add(new Option(item.fullName, item.id)));
  teacherSelect.disabled = !classId || !subjectId || !matching.length;
  if (matching.some((item) => item.id === selectedTeacher)) teacherSelect.value = selectedTeacher;
}

function renderEntries() {
  const day = dayFilter.value;
  const classId = classFilter.value;
  const entries = data.entries.filter((item) => (!day || item.day === day) && (!classId || item.classId === classId))
    .sort((a, b) => a.day.localeCompare(b.day) || a.startTime.localeCompare(b.startTime));
  document.getElementById("timetable-summary").textContent = `${entries.length} lesson${entries.length === 1 ? "" : "s"} shown`;
  body.replaceChildren();
  if (!entries.length) {
    const row = el("tr");
    const cell = el("td", "table-empty", data.entries.length ? "No lessons match those filters." : "No lessons scheduled yet. Add the first lesson above.");
    cell.colSpan = 7;
    row.append(cell);
    body.append(row);
    return;
  }
  entries.forEach((entry) => {
    const action = el("td");
    const remove = el("button", "notice-remove", "Remove");
    remove.type = "button";
    remove.setAttribute("aria-label", `Remove ${entry.subjectName} from ${entry.className}`);
    remove.addEventListener("click", async () => {
      await removeTimetableEntry(entry.id);
      await load();
      toast("Lesson removed from the timetable.");
    });
    action.append(remove);
    const row = el("tr");
    row.append(el("td", "", entry.day), el("td", "", `${entry.startTime}–${entry.endTime}`), el("td", "", entry.className), el("td", "", entry.subjectName), el("td", "", entry.teacherName), el("td", "", entry.room || "—"), action);
    body.append(row);
  });
}

async function load() {
  data = await getTimetableData();
  renderSelectors();
  renderEntries();
}

classSelect.addEventListener("change", () => {
  subjectSelect.value = "";
  refreshSubjectTeacherOptions();
});
subjectSelect.addEventListener("change", refreshTeacherOptions);
dayFilter.addEventListener("change", renderEntries);
classFilter.addEventListener("change", renderEntries);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const note = document.getElementById("timetable-form-note");
  note.textContent = "";
  const button = document.getElementById("save-lesson");
  button.disabled = true;
  button.textContent = "Saving…";
  try {
    await saveTimetableEntry({
      classId: classSelect.value,
      subjectId: subjectSelect.value,
      teacherId: teacherSelect.value,
      day: document.getElementById("lesson-day").value,
      startTime: document.getElementById("lesson-start").value,
      endTime: document.getElementById("lesson-end").value,
      room: document.getElementById("lesson-room").value,
    });
    note.textContent = "Lesson added to the timetable.";
    form.reset();
    document.getElementById("lesson-start").value = "08:00";
    document.getElementById("lesson-end").value = "08:40";
    await load();
    toast("Lesson added to the timetable.");
  } catch (error) {
    note.textContent = error.message || "Could not save this lesson.";
  } finally {
    button.disabled = false;
    button.textContent = "Add to timetable";
  }
});

load().catch(() => {
  document.getElementById("timetable-error").textContent = "Could not load timetable settings.";
  document.getElementById("timetable-error").hidden = false;
});
