import { initPortal, el } from "/js/portal.js";
import { getAdminResults, publishTeacherResultSubmission } from "/js/store.js";

const session = initPortal();
const classFilter = document.getElementById("results-class-filter");
const body = document.getElementById("results-body");
const submissionsBody = document.getElementById("teacher-submissions-body");
const dialog = document.getElementById("report-dialog");
const search = document.getElementById("results-search");
let resultData = null;

if (session) loadResults();

async function loadResults() {
  try {
    resultData = await getAdminResults();
    classFilter.replaceChildren(new Option("All classes", ""));
    const classes = [...new Set(resultData.students.map((student) => student.className).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b));
    classes.forEach((name) => classFilter.add(new Option(name, name)));
    renderResults();
    renderSubmissions();
  } catch (error) {
    document.getElementById("results-error").hidden = false;
  }
}

function renderResults() {
  const selectedClass = classFilter.value;
  const query = search.value.trim().toLowerCase();
  const students = resultData.students.filter((student) =>
    (!selectedClass || student.className === selectedClass) &&
    `${student.fullName} ${student.regNo} ${student.className}`.toLowerCase().includes(query)
  );
  const published = students.filter((student) => student.status === "Published");
  const average = published.length
    ? Math.round(published.reduce((sum, student) => sum + student.average, 0) / published.length)
    : null;

  document.getElementById("results-student-count").textContent = String(students.length);
  document.getElementById("results-published-count").textContent = String(published.length);
  document.getElementById("results-pending-count").textContent = String(students.length - published.length);
  document.getElementById("results-average").textContent = average === null ? "—" : average + "%";
  body.replaceChildren();

  if (!students.length) {
    const row = el("tr");
    const cell = el("td", "table-empty", "No student records match this class.");
    cell.colSpan = 6;
    row.append(cell);
    body.append(row);
    return;
  }

  students.forEach((student) => {
    const row = el("tr");
    const person = el("td");
    person.append(el("strong", "results-student-name", student.fullName), el("small", "results-regno", student.regNo));
    const publishedReport = student.status === "Published";
    const badge = el("span", "results-badge " + (publishedReport ? "results-badge--published" : "results-badge--pending"), student.status);
    const actionCell = el("td");
    if (publishedReport) {
      const button = el("button", "results-view-button", "View report");
      button.type = "button";
      button.addEventListener("click", () => openReport(student));
      actionCell.append(button);
    } else {
      actionCell.append(el("span", "results-awaiting", student.status === "Submitted for review" ? "In admin review" : "Awaiting marks"));
    }
    row.append(
      person,
      el("td", "", student.className || "—"),
      el("td", "", student.publishedTerm || "—"),
      el("td", "", student.average === null ? "—" : student.average + "%"),
      el("td", "", ""),
      actionCell
    );
    row.children[4].append(badge);
    body.append(row);
  });
}

function renderSubmissions() {
  submissionsBody.replaceChildren();
  const items = resultData.teacherSubmissions || [];
  if (!items.length) {
    const row = el("tr");
    const cell = el("td", "table-empty", "Teacher submissions will appear here for admin review.");
    cell.colSpan = 7; row.append(cell); submissionsBody.append(row); return;
  }
  items.forEach((item) => {
    const row = el("tr");
    const subjectCell = el("td", "results-student-name");
    subjectCell.append(el("strong", "", `${item.className} · ${item.subjectName}`), el("small", "results-regno", `${item.scores.length} student scores`));
    const statusCell = el("td");
    statusCell.append(el("span", `results-badge ${item.status === "Published" ? "results-badge--published" : "results-badge--pending"}`, item.status));
    const action = el("td");
    if (item.status === "Submitted" && item.termStatus === "COMPLETED") {
      const button = el("button", "results-view-button", "Publish report"); button.type = "button";
      button.addEventListener("click", async () => {
        if (!window.confirm(`Publish ${item.subjectName} results for ${item.className}? Students and families will be able to see them.`)) return;
        button.disabled = true; button.textContent = "Publishing…";
        try { await publishTeacherResultSubmission(item.id); await loadResults(); }
        catch (error) {
          button.disabled = false; button.textContent = "Publish report";
          document.getElementById("results-error").textContent = error.message || "Could not publish this report.";
          document.getElementById("results-error").hidden = false;
        }
      });
      action.append(button);
    } else if (item.status === "Submitted") {
      action.append(el("span", "results-awaiting", "Available after term close"));
    } else action.textContent = "Released to portal";
    const date = item.updatedAt ? new Date(item.updatedAt).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" }) : "—";
    row.append(subjectCell, el("td", "", item.teacherName), el("td", "", item.termName), el("td", "", String(item.scores.length)), el("td", "", date), statusCell, action);
    submissionsBody.append(row);
  });
}

function openReport(student) {
  const report = resultData.reports[student.id];
  if (!report) return;
  document.getElementById("report-dialog-title").textContent = student.fullName;
  document.getElementById("report-dialog-caption").textContent =
    student.className + " · " + student.regNo + " · " + report.term;
  document.getElementById("report-average").textContent = report.average + "%";
  const rows = document.getElementById("report-subjects");
  rows.replaceChildren();
  report.subjects.forEach((subject) => {
    const row = el("tr");
    row.append(
      el("td", "", subject.subject),
      el("td", "", subject.coursework + " / 40"),
      el("td", "", subject.exam + " / 60"),
      el("td", "", subject.total + " / 100"),
      el("td", "", subject.grade),
      el("td", "", subject.remark)
    );
    rows.append(row);
  });
  dialog.showModal();
}

classFilter.addEventListener("change", renderResults);
search.addEventListener("input", renderResults);
document.getElementById("close-report").addEventListener("click", () => dialog.close());
document.getElementById("close-report-action").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});
