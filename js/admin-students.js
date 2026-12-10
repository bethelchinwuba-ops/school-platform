import { initPortal, el, initials, toast } from "/js/portal.js";
import {
  getStudents,
  getClasses,
  getRegistrationPreview,
  getSchoolSettings,
  isLiveSession,
  saveStudent,
  removeStudent,
} from "/js/store.js";

const portalSession = initPortal();
const school = portalSession?.membership?.school;
const configuredAbbreviation = String(school?.abbreviation || "").trim();
let schoolAbbreviation = (configuredAbbreviation
  ? configuredAbbreviation.toLowerCase().replace(/[^a-z0-9]/g, "")
  : String(school?.name || "schoolabbr").trim().split(/\s+/).map((word) => word.replace(/[^a-z0-9]/gi, "").slice(0, 1)).join("").toLowerCase()) || "schoolabbr";

const body = document.getElementById("students-body");
const dialog = document.getElementById("student-dialog");
const form = document.getElementById("student-form");
const search = document.getElementById("student-search");
const classFilter = document.getElementById("class-filter");
const classSelect = document.getElementById("student-class");
const yearInput = document.getElementById("student-entry-year");
const statusFilter = document.getElementById("status-filter");
let students = [];
let classes = [];
let editingStudent = null;
let previewRequest = 0;
let registrationNumberEdited = false;

function studentNameParts(student) {
  if (!student) return { firstName: "", otherNames: "", surname: "" };
  const parts = String(student.fullName || "").trim().split(/\s+/).filter(Boolean);
  return {
    firstName: student.firstName || parts[0] || "",
    otherNames: student.otherNames ?? (parts.length > 2 ? parts.slice(1, -1).join(" ") : ""),
    surname: student.surname || parts.at(-1) || "",
  };
}

function fillClassSelect(selectedId = "") {
  classSelect.replaceChildren(new Option("Choose a class", ""));
  ["JUNIOR", "SENIOR"].forEach((section) => {
    const group = document.createElement("optgroup");
    group.label = section === "JUNIOR" ? "Junior classes" : "Senior classes";
    classes
      .filter((item) => item.section === section)
      .forEach((item) => group.append(new Option(item.name, item.id)));
    if (group.children.length) classSelect.append(group);
  });
  classSelect.value = selectedId;
}

async function updateRegistrationPreview(student = null) {
  const requestId = ++previewRequest;
  const input = document.getElementById("student-reg-number");
  const copyButton = document.getElementById("copy-student-reg");
  const help = document.getElementById("registration-help");

  if (student?.id) {
    input.value = student.regNo || "";
    copyButton.disabled = !input.value;
    help.textContent = "This is the student’s current admission number. You can edit it if needed.";
    return;
  }

  if (editingStudent?.id && !registrationNumberEdited) {
    input.value = editingStudent.regNo || "";
    copyButton.disabled = !input.value;
    help.textContent = "This is the student’s current admission number. You can edit it if needed.";
    return;
  }

  if (registrationNumberEdited) {
    return;
  }

  const requestedYear = yearInput.value;
  const requestedClass = classSelect.value;
  let preview;
  try {
    preview = await getRegistrationPreview(requestedYear, requestedClass);
  } catch (error) {
    if (requestId !== previewRequest) return;
    if (registrationNumberEdited) return;
    input.value = "";
    copyButton.disabled = true;
    help.textContent = "The next number will be assigned when the student is saved.";
    return;
  }
  if (requestId !== previewRequest || registrationNumberEdited || yearInput.value !== requestedYear || classSelect.value !== requestedClass) return;
  input.value = /^\d{4}\//.test(preview) ? preview : "";
  copyButton.disabled = !input.value;
  const chosenClass = classes.find((item) => item.id === classSelect.value);
  if (!chosenClass) {
    help.textContent = "Choose the entry year and class to preview the assigned number.";
  } else if (chosenClass.section === "JUNIOR") {
    help.textContent = "Junior admission numbers count separately by entry year.";
  } else {
    help.textContent = "Senior admission numbers count separately for " + chosenClass.streamCode + " by entry year.";
  }
}

function studentSignInEmail(student = null) {
  if (student?.studentEmail) return student.studentEmail;
  const clean = (value) => String(value || "").trim().toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
  const firstName = clean(student?.firstName || document.getElementById("student-first-name").value);
  const surname = clean(student?.surname || document.getElementById("student-surname").value);
  if (!firstName || !surname) return "";
  return firstName + "." + surname + "@" + schoolAbbreviation + ".schoolplatform.com";
}

function updateStudentEmailPreview(student = null) {
  const email = studentSignInEmail(student);
  document.getElementById("student-login-email").value = email;
  document.getElementById("copy-student-email").disabled = !email;
}

function openForm(student) {
  editingStudent = student || null;
  registrationNumberEdited = false;
  form.reset();
  document.getElementById("student-form-note").textContent = "";
  document.querySelectorAll(".student-field .field__error").forEach((node) => { node.textContent = ""; });
  document.getElementById("student-id").value = student?.id || "";
  const names = studentNameParts(student);
  document.getElementById("student-first-name").value = names.firstName;
  document.getElementById("student-surname").value = names.surname;
  document.getElementById("student-other-names").value = names.otherNames;
  document.getElementById("student-gender").value = student?.gender || "";
  yearInput.value = student?.entryYear || String(new Date().getFullYear());
  yearInput.readOnly = Boolean(student);
  classSelect.value = student?.classId || classes.find((item) => item.name === student?.className)?.id || "";
  document.getElementById("student-dob").value = student?.dateOfBirth || "";
  document.getElementById("student-status").value = student?.status || "Active";
  document.getElementById("student-temp-password").value = "";
  document.getElementById("student-confirm-password").value = "";
  document.getElementById("student-password-help").textContent = student?.hasLogin
    ? "Leave blank to keep the current password. Enter a new temporary password only if you need to reset it."
    : "Create a starter password and share it privately. The student must replace it at first sign-in.";
  document.getElementById("guardian-name").value = student?.guardianName || "";
  document.getElementById("student-address").value = student?.address || "";
  document.getElementById("guardian-phone").value = student?.guardianPhone || "";
  document.getElementById("student-dialog-title").textContent = student ? "Edit student" : "Add a student";
  updateRegistrationPreview(student);
  updateStudentEmailPreview(editingStudent);
  dialog.showModal();
  document.getElementById("student-first-name").focus();
}

function refreshClassFilter() {
  const selected = classFilter.value;
  const names = [...new Set(students.map((student) => student.className).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));
  classFilter.replaceChildren(new Option("All classes", ""));
  names.forEach((name) => classFilter.add(new Option(name, name)));
  classFilter.value = names.includes(selected) ? selected : "";
}

function render() {
  const query = search.value.trim().toLowerCase();
  const selectedClass = classFilter.value;
  const selectedStatus = statusFilter.value;
  const visible = students.filter((student) => {
    const matchesText = `${student.fullName} ${student.regNo} ${student.studentEmail || studentSignInEmail(student)}`.toLowerCase().includes(query);
    return matchesText && (!selectedClass || student.className === selectedClass) && (!selectedStatus || student.status === selectedStatus);
  });

  document.getElementById("total-count").textContent = String(students.length);
  document.getElementById("active-count").textContent = String(students.filter((student) => student.status === "Active").length);
  document.getElementById("class-count").textContent = String(new Set(students.map((student) => student.className)).size);
  document.getElementById("list-summary").textContent = `${visible.length} of ${students.length} students`;
  body.replaceChildren();

  if (!visible.length) {
    const row = el("tr");
    const cell = el("td", "table-empty", students.length ? "No students match those filters." : "No students yet. Add your first student to get started.");
    cell.colSpan = 6;
    row.append(cell);
    body.append(row);
    return;
  }

  visible.forEach((student) => {
    const row = el("tr");
    const personCell = el("td");
    const person = el("div", "student-person");
    person.append(el("span", "student-avatar", initials(student.fullName)));
    const personText = el("span");
    personText.append(el("strong", "", student.fullName), el("small", "", student.regNo));
    person.append(personText);
    personCell.append(person);

    const statusCell = el("td");
    const statusClass = student.status === "Active" ? "badge--ok" : student.status === "Pending" ? "badge--warn" : "";
    statusCell.append(el("span", `badge ${statusClass}`, student.status));

    const emailCell = el("td", "student-email-cell");
    const emailValue = studentSignInEmail(student);
    const emailText = el("span", "", emailValue);
    const copyEmail = el("button", "student-email-copy", "Copy");
    copyEmail.type = "button";
    copyEmail.setAttribute("aria-label", `Copy sign-in email for ${student.fullName}`);
    copyEmail.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(emailValue);
        toast("Student sign-in email copied.");
      } catch (error) {
        toast(emailValue);
      }
    });
    emailCell.append(emailText, copyEmail);

    const actions = el("td");
    const actionGroup = el("div", "student-actions");
    const edit = el("button", "", "Edit");
    edit.type = "button";
    edit.setAttribute("aria-label", `Edit ${student.fullName}`);
    edit.addEventListener("click", () => openForm(student));
    const remove = el("button", "delete-student", "Remove");
    remove.type = "button";
    remove.setAttribute("aria-label", `Remove ${student.fullName}`);
    remove.addEventListener("click", async () => {
      if (!window.confirm(`Remove ${student.fullName} from the school records?`)) return;
      await removeStudent(student.id);
      await loadStudents();
      toast("Student removed.");
    });
    actionGroup.append(edit, remove);
    actions.append(actionGroup);
    row.append(personCell, el("td", "", student.className), emailCell, el("td", "", student.guardianName || "—"), statusCell, actions);
    body.append(row);
  });
}

async function loadStudents() {
  const note = document.querySelector(".student-page-note");
  note.textContent = isLiveSession()
    ? "Student and class records are saved in your school database."
    : "Student records from your school appear here.";
  const [studentList, classList, settings] = await Promise.all([getStudents(), getClasses(), getSchoolSettings()]);
  students = studentList;
  classes = classList;
  if (settings?.abbreviation) schoolAbbreviation = settings.abbreviation;
  fillClassSelect(classSelect.value);
  refreshClassFilter();
  render();
}

document.getElementById("add-student").addEventListener("click", () => openForm());
document.getElementById("close-dialog").addEventListener("click", () => dialog.close());
document.getElementById("cancel-dialog").addEventListener("click", () => dialog.close());
search.addEventListener("input", render);
classFilter.addEventListener("change", render);
statusFilter.addEventListener("change", render);
yearInput.addEventListener("input", () => updateRegistrationPreview());
classSelect.addEventListener("change", () => updateRegistrationPreview());
document.getElementById("student-reg-number").addEventListener("input", () => {
  registrationNumberEdited = true;
  document.getElementById("copy-student-reg").disabled = !document.getElementById("student-reg-number").value.trim();
  document.getElementById("regno-error").textContent = "";
});
document.getElementById("student-first-name").addEventListener("input", () => updateStudentEmailPreview(editingStudent));
document.getElementById("student-surname").addEventListener("input", () => updateStudentEmailPreview(editingStudent));
document.getElementById("copy-student-reg").addEventListener("click", async () => {
  const regNoInput = document.getElementById("student-reg-number");
  if (!regNoInput.value.trim()) return;
  try {
    await navigator.clipboard.writeText(regNoInput.value.trim());
    toast("Registration number copied.");
  } catch (error) {
    regNoInput.focus();
    regNoInput.select();
    toast("Number selected. Copy it from the field.");
  }
});
document.getElementById("copy-student-email").addEventListener("click", async () => {
  const email = document.getElementById("student-login-email").value;
  if (!email) return;
  try {
    await navigator.clipboard.writeText(email);
    toast("Student sign-in email copied.");
  } catch (error) {
    const emailInput = document.getElementById("student-login-email");
    emailInput.focus();
    emailInput.select();
    toast("Email selected. Copy it from the field.");
  }
});

dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const firstName = document.getElementById("student-first-name").value.trim();
  const surname = document.getElementById("student-surname").value.trim();
  const gender = document.getElementById("student-gender").value;
  const regNo = document.getElementById("student-reg-number").value.trim().toUpperCase();
  const year = yearInput.value.trim();
  const classId = classSelect.value;
  const dateOfBirth = document.getElementById("student-dob").value;
  const guardianName = document.getElementById("guardian-name").value.trim();
  const guardianPhone = document.getElementById("guardian-phone").value.trim();
  const address = document.getElementById("student-address").value.trim();
  const temporaryPassword = document.getElementById("student-temp-password").value;
  const confirmTemporaryPassword = document.getElementById("student-confirm-password").value;
  const studentId = document.getElementById("student-id").value;
  const needsStudentPassword = !editingStudent?.hasLogin;
  const note = document.getElementById("student-form-note");
  const errors = {
    firstName: firstName.length < 2 ? "Enter the student’s first name." : "",
    surname: surname.length < 2 ? "Enter the student’s surname." : "",
    gender: !["Female", "Male"].includes(gender) ? "Choose the student’s gender." : "",
    regNo: !/^\d{4}\/(?:\d{3}|(?:SCI|ART|COM)\/\d{3})$/.test(regNo) ? "Use the generated number format, for example 2026/001 or 2025/SCI/006." : "",
    year: !/^\d{4}$/.test(year) ? "Enter a four-digit entry year." : "",
    class: !classId ? "Choose a class from the list." : "",
    dob: !dateOfBirth || dateOfBirth > new Date().toISOString().slice(0, 10) ? "Enter a valid date of birth." : "",
    guardianName: !guardianName ? "Enter a parent or guardian name." : "",
    guardianPhone: !/^[+0-9() -]{7,30}$/.test(guardianPhone) ? "Enter a valid phone number." : "",
    address: address.length < 5 ? "Enter the student’s home address." : "",
    password: (needsStudentPassword && (temporaryPassword.length < 8 || temporaryPassword.length > 128)) || (temporaryPassword && (temporaryPassword.length < 8 || temporaryPassword.length > 128))
      ? "Use a temporary password between 8 and 128 characters."
      : "",
    passwordConfirm: temporaryPassword && confirmTemporaryPassword !== temporaryPassword
      ? "The temporary passwords do not match."
      : "",
  };
  document.getElementById("first-name-error").textContent = errors.firstName;
  document.getElementById("surname-error").textContent = errors.surname;
  document.getElementById("gender-error").textContent = errors.gender;
  document.getElementById("regno-error").textContent = errors.regNo;
  document.getElementById("entry-year-error").textContent = errors.year;
  document.getElementById("class-error").textContent = errors.class;
  document.getElementById("dob-error").textContent = errors.dob;
  document.getElementById("guardian-name-error").textContent = errors.guardianName;
  document.getElementById("guardian-phone-error").textContent = errors.guardianPhone;
  document.getElementById("address-error").textContent = errors.address;
  document.getElementById("student-password-error").textContent = errors.password;
  document.getElementById("student-confirm-password-error").textContent = errors.passwordConfirm;
  if (Object.values(errors).some(Boolean)) return;

  const saveButton = form.querySelector('button[type="submit"]');
  saveButton.disabled = true;
  saveButton.textContent = "Saving…";
  try {
    const student = await saveStudent({
      id: studentId || undefined,
      firstName,
      surname,
      otherNames: document.getElementById("student-other-names").value,
      gender,
      regNo,
      entryYear: year,
      classId,
      studentEmail: studentSignInEmail(editingStudent),
      temporaryPassword,
      confirmTemporaryPassword,
      dateOfBirth,
      status: document.getElementById("student-status").value,
      guardianName,
      address,
      guardianPhone,
    });
    dialog.close();
    await loadStudents();
    toast(`Student saved · ${student.regNo}`);
  } catch (error) {
    note.textContent = error.message || "Could not save this student.";
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = "Save student";
  }
});

const openNewAfterLoad = new URLSearchParams(window.location.search).has("new");
loadStudents().then(() => {
  if (openNewAfterLoad) openForm();
}).catch(() => {
  const error = document.getElementById("students-load-error");
  error.textContent = "Could not load student records. Check your connection and refresh the page.";
  error.hidden = false;
});
