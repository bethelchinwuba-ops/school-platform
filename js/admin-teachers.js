import { initPortal, el, initials, toast } from "/js/portal.js";
import { getTeachers, getClasses, getSubjects, saveTeacher, removeTeacher } from "/js/store.js";

initPortal();

const body = document.getElementById("teachers-body");
const dialog = document.getElementById("teacher-dialog");
const form = document.getElementById("teacher-form");
const search = document.getElementById("teacher-search");
const statusFilter = document.getElementById("teacher-status-filter");
const classOptions = document.getElementById("teacher-class-options");
const subjectOptions = document.getElementById("teacher-subject-options");
let teachers = [];
let classes = [];
let subjects = [];

function assignedClassNames(teacher) {
  const classIds = new Set(teacher.classIds || []);
  return classes.filter((item) => classIds.has(item.id)).map((item) => item.name);
}

function assignedSubjectNames(teacher) {
  const subjectIds = new Set(teacher.subjectIds || []);
  return subjects.filter((item) => subjectIds.has(item.id)).map((item) => item.name);
}

function renderSubjectOptions(selectedIds = []) {
  const selected = new Set(selectedIds);
  subjectOptions.replaceChildren();
  if (!subjects.length) {
    const message = el("p", "table-empty", "Add subjects before assigning them to teachers.");
    const link = el("a", "", "Manage subjects");
    link.href = "/admin/subjects.html";
    message.append(" ", link, ".");
    subjectOptions.append(message);
    return;
  }
  subjects
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .forEach((item) => {
      const label = el("label", "teacher-subject-option");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.name = "teacher-subject";
      checkbox.value = item.id;
      checkbox.checked = selected.has(item.id);
      const section = item.section === "BOTH" ? "Junior & Senior" : item.section === "JUNIOR" ? "Junior" : "Senior";
      label.append(checkbox, el("span", "", item.name), el("small", "", section));
      subjectOptions.append(label);
    });
}

function renderClassOptions(selectedIds = []) {
  const selected = new Set(selectedIds);
  classOptions.replaceChildren();
  if (!classes.length) {
    classOptions.append(el("p", "table-empty", "Create a class before assigning teachers."));
    return;
  }

  classes.forEach((item) => {
    const label = el("label", "teacher-class-option");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.name = "teacher-class";
    checkbox.value = item.id;
    checkbox.checked = selected.has(item.id);
    const group = item.section === "SENIOR" ? `Senior · ${{ SCI: "Science", ART: "Arts", COM: "Commercial" }[item.streamCode] || "Senior"}` : "Junior";
    label.append(checkbox, el("span", "", `${group} · ${item.name}`));
    classOptions.append(label);
  });
}

function openForm(teacher) {
  form.reset();
  document.getElementById("teacher-form-note").textContent = "";
  document.querySelectorAll("#teacher-form .field__error").forEach((node) => { node.textContent = ""; });
  document.getElementById("teacher-id").value = teacher?.id || "";
  document.getElementById("teacher-first-name").value = teacher?.firstName || "";
  document.getElementById("teacher-surname").value = teacher?.surname || "";
  document.getElementById("teacher-other-names").value = teacher?.otherNames || "";
  document.getElementById("teacher-email").value = teacher?.email || "";
  document.getElementById("teacher-phone").value = teacher?.phone || "";
  document.getElementById("teacher-temp-password").value = "";
  document.getElementById("teacher-confirm-password").value = "";
  document.getElementById("teacher-status").value = teacher?.status || "Active";
  document.getElementById("teacher-dialog-title").textContent = teacher ? "Edit teacher" : "Add a teacher";
  document.getElementById("teacher-password-help").textContent = teacher
    ? "Leave blank to keep the current password. Enter a new temporary password only if you need to reset it."
    : "Create a starter password and share it privately. The teacher must replace it at first sign-in.";
  renderClassOptions(teacher?.classIds || []);
  renderSubjectOptions(teacher?.subjectIds || []);
  dialog.showModal();
  document.getElementById("teacher-first-name").focus();
}

function render() {
  const query = search.value.trim().toLowerCase();
  const selectedStatus = statusFilter.value;
  const visible = teachers.filter((teacher) => {
    const searchable = `${teacher.fullName} ${teacher.email} ${assignedSubjectNames(teacher).join(" ")}`.toLowerCase();
    return searchable.includes(query) && (!selectedStatus || teacher.status === selectedStatus);
  });

  document.getElementById("teacher-total").textContent = String(teachers.length);
  document.getElementById("teacher-active").textContent = String(teachers.filter((teacher) => teacher.status === "Active").length);
  document.getElementById("teacher-leave").textContent = String(teachers.filter((teacher) => teacher.status === "On leave").length);
  document.getElementById("teacher-list-summary").textContent = `${visible.length} of ${teachers.length} teachers`;
  body.replaceChildren();

  if (!visible.length) {
    const row = el("tr");
    const cell = el("td", "table-empty", teachers.length ? "No teachers match those filters." : "No teachers yet. Add your first teacher to get started.");
    cell.colSpan = 5;
    row.append(cell);
    body.append(row);
    return;
  }

  visible.forEach((teacher) => {
    const row = el("tr");
    const personCell = el("td");
    const person = el("div", "student-person");
    const details = el("span");
    details.append(el("strong", "", teacher.fullName), el("small", "", teacher.email));
    person.append(el("span", "student-avatar", initials(teacher.fullName)), details);
    personCell.append(person);

    const subjectCell = el("td");
    subjectCell.append(el("span", "teacher-subject-list", assignedSubjectNames(teacher).join(", ") || "—"));
    const classCell = el("td");
    classCell.textContent = assignedClassNames(teacher).join(", ") || "—";
    const statusClass = teacher.status === "Active" ? "badge--ok" : teacher.status === "On leave" ? "badge--warn" : "";
    const statusCell = el("td");
    statusCell.append(el("span", `badge ${statusClass}`, teacher.status));

    const actionsCell = el("td");
    const actions = el("div", "student-actions");
    const edit = el("button", "", "Edit");
    edit.type = "button";
    edit.setAttribute("aria-label", `Edit ${teacher.fullName}`);
    edit.addEventListener("click", () => openForm(teacher));
    const remove = el("button", "delete-student", "Remove");
    remove.type = "button";
    remove.setAttribute("aria-label", `Remove ${teacher.fullName}`);
    remove.addEventListener("click", async () => {
      if (!window.confirm(`Remove ${teacher.fullName} from the school staff records?`)) return;
      await removeTeacher(teacher.id);
      await loadTeachers();
      toast("Teacher removed.");
    });
    actions.append(edit, remove);
    actionsCell.append(actions);
    row.append(personCell, subjectCell, classCell, statusCell, actionsCell);
    body.append(row);
  });
}

async function loadTeachers() {
  [teachers, classes, subjects] = await Promise.all([getTeachers(), getClasses(), getSubjects()]);
  render();
}

document.getElementById("add-teacher").addEventListener("click", () => openForm());
document.getElementById("close-teacher-dialog").addEventListener("click", () => dialog.close());
document.getElementById("cancel-teacher-dialog").addEventListener("click", () => dialog.close());
search.addEventListener("input", render);
statusFilter.addEventListener("change", render);
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const firstName = document.getElementById("teacher-first-name").value.trim();
  const surname = document.getElementById("teacher-surname").value.trim();
  const email = document.getElementById("teacher-email").value.trim();
  const phone = document.getElementById("teacher-phone").value.trim();
  const temporaryPassword = document.getElementById("teacher-temp-password").value;
  const confirmTemporaryPassword = document.getElementById("teacher-confirm-password").value;
  const teacherId = document.getElementById("teacher-id").value;
  const subjectIds = [...subjectOptions.querySelectorAll('input[name="teacher-subject"]:checked')].map((checkbox) => checkbox.value);
  const classIds = [...classOptions.querySelectorAll('input[name="teacher-class"]:checked')].map((checkbox) => checkbox.value);
  const errors = {
    first: firstName.length < 2 ? "Enter the teacher’s first name." : "",
    surname: surname.length < 2 ? "Enter the teacher’s surname." : "",
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? "Enter a valid email address." : "",
    phone: !/^[+0-9() -]{7,30}$/.test(phone) ? "Enter a valid phone number." : "",
    password: (!teacherId && (temporaryPassword.length < 8 || temporaryPassword.length > 128)) || (temporaryPassword && (temporaryPassword.length < 8 || temporaryPassword.length > 128))
      ? "Use a temporary password between 8 and 128 characters."
      : "",
    passwordConfirm: temporaryPassword && confirmTemporaryPassword !== temporaryPassword
      ? "The temporary passwords do not match."
      : "",
    subjects: !subjectIds.length ? "Choose at least one subject from the list." : "",
    classes: !classIds.length ? "Select at least one class." : "",
  };
  document.getElementById("teacher-first-error").textContent = errors.first;
  document.getElementById("teacher-surname-error").textContent = errors.surname;
  document.getElementById("teacher-email-error").textContent = errors.email;
  document.getElementById("teacher-phone-error").textContent = errors.phone;
  document.getElementById("teacher-password-error").textContent = errors.password;
  document.getElementById("teacher-confirm-password-error").textContent = errors.passwordConfirm;
  document.getElementById("teacher-subjects-error").textContent = errors.subjects;
  document.getElementById("teacher-classes-error").textContent = errors.classes;
  if (Object.values(errors).some(Boolean)) return;

  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = "Saving…";
  try {
    const teacher = await saveTeacher({
      id: teacherId || undefined,
      firstName,
      surname,
      otherNames: document.getElementById("teacher-other-names").value,
      email,
      phone,
      temporaryPassword,
      confirmTemporaryPassword,
      subjectIds,
      classIds,
      status: document.getElementById("teacher-status").value,
    });
    dialog.close();
    await loadTeachers();
    toast(`Teacher saved · ${teacher.fullName}`);
  } catch (error) {
    document.getElementById("teacher-form-note").textContent = error.message || "Could not save this teacher.";
  } finally {
    button.disabled = false;
    button.textContent = "Save teacher";
  }
});

const openNewAfterLoad = new URLSearchParams(window.location.search).has("new");
loadTeachers().then(() => {
  if (openNewAfterLoad) openForm();
});
