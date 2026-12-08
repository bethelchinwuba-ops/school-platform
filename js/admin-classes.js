import { initPortal, el, toast } from "/js/portal.js";
import { getClasses, getStudents, isLiveSession, saveClass, removeClass } from "/js/store.js";

initPortal();
const body = document.getElementById("classes-body");
const dialog = document.getElementById("class-dialog");
const form = document.getElementById("class-form");
const sectionFilter = document.getElementById("class-section-filter");
let classes = [];
let students = [];

function updateStreamField() {
  document.getElementById("stream-field").hidden =
    document.getElementById("class-section").value !== "SENIOR";
}

function openForm(item) {
  form.reset();
  document.getElementById("class-form-note").textContent = "";
  document.getElementById("class-name-error").textContent = "";
  document.getElementById("class-stream-error").textContent = "";
  document.getElementById("class-id").value = item?.id || "";
  document.getElementById("class-name").value = item?.name || "";
  document.getElementById("class-section").value = item?.section || "JUNIOR";
  document.getElementById("class-stream").value = item?.streamCode || "";
  document.getElementById("class-dialog-title").textContent = item ? "Edit class" : "Add a class";
  updateStreamField();
  dialog.showModal();
  document.getElementById("class-name").focus();
}

function render() {
  const section = sectionFilter.value;
  const visible = classes.filter((item) => !section || item.section === section);
  document.getElementById("class-total").textContent = String(classes.length);
  document.getElementById("junior-total").textContent = String(classes.filter((item) => item.section === "JUNIOR").length);
  document.getElementById("senior-total").textContent = String(classes.filter((item) => item.section === "SENIOR").length);
  document.getElementById("class-caption").textContent = `${visible.length} class groups`;
  body.replaceChildren();

  if (!visible.length) {
    const row = el("tr");
    const cell = el("td", "table-empty", "No classes yet. Add your first class to get started.");
    cell.colSpan = 5;
    row.append(cell);
    body.append(row);
    return;
  }

  visible.forEach((item) => {
    const row = el("tr");
    const count = students.filter((student) => student.classId === item.id).length;
    const groupCell = el("td");
    groupCell.append(el("span", `badge ${item.section === "JUNIOR" ? "badge--ok" : "badge--warn"}`, item.section === "JUNIOR" ? "Junior" : "Senior"));
    const actionCell = el("td");
    const actions = el("div", "student-actions");
    const edit = el("button", "", "Edit");
    edit.type = "button";
    edit.addEventListener("click", () => openForm(item));
    const remove = el("button", "delete-student", "Remove");
    remove.type = "button";
    remove.addEventListener("click", async () => {
      if (!window.confirm(`Remove ${item.name}?`)) return;
      try {
        await removeClass(item.id);
        await loadClasses();
        toast("Class removed.");
      } catch (error) {
        toast(error.message);
      }
    });
    actions.append(edit, remove);
    actionCell.append(actions);
    const streamName = { SCI: "Science", ART: "Arts", COM: "Commercial" }[item.streamCode] || "—";
    row.append(el("td", "", item.name), groupCell, el("td", "", streamName), el("td", "", String(count)), actionCell);
    body.append(row);
  });
}

async function loadClasses() {
  document.querySelector(".student-page-note").textContent = isLiveSession()
    ? "Class groups are saved in your school database."
    : "Classes created here appear in the student enrolment form.";
  document.getElementById("classes-load-error").hidden = true;
  [classes, students] = await Promise.all([getClasses(), getStudents()]);
  render();
}

document.getElementById("add-class").addEventListener("click", () => openForm());
document.getElementById("close-class-dialog").addEventListener("click", () => dialog.close());
document.getElementById("cancel-class-dialog").addEventListener("click", () => dialog.close());
document.getElementById("class-section").addEventListener("change", updateStreamField);
sectionFilter.addEventListener("change", render);
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = document.getElementById("class-name").value.trim();
  const section = document.getElementById("class-section").value;
  const streamCode = document.getElementById("class-stream").value;
  const nameError = name.length < 2 ? "Enter a class name." : "";
  const streamError = section === "SENIOR" && !streamCode ? "Choose Science, Arts, or Commercial." : "";
  document.getElementById("class-name-error").textContent = nameError;
  document.getElementById("class-stream-error").textContent = streamError;
  if (nameError || streamError) return;

  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = "Saving…";
  try {
    await saveClass({ id: document.getElementById("class-id").value || undefined, name, section, streamCode });
    dialog.close();
    await loadClasses();
    toast("Class saved. It is now available in student enrolment.");
  } catch (error) {
    document.getElementById("class-form-note").textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = "Save class";
  }
});

loadClasses().catch(() => {
  document.getElementById("classes-load-error").textContent = "Could not load classes. Check your connection and refresh the page.";
  document.getElementById("classes-load-error").hidden = false;
});
