import { initPortal, el } from "/js/portal.js";
import { getAdminReports } from "/js/store.js";

const session = initPortal();
if (session) loadReports();

async function loadReports() {
  try {
    const data = await getAdminReports();
    document.getElementById("report-students").textContent = data.stats.students.toLocaleString();
    document.getElementById("report-active-students").textContent = data.stats.activeStudents.toLocaleString() + " active";
    document.getElementById("report-teachers").textContent = data.stats.teachers.toLocaleString();
    document.getElementById("report-classes").textContent = data.stats.classes.toLocaleString();
    document.getElementById("report-attendance").textContent = data.stats.attendanceAverage + "%";
    document.getElementById("report-result-average").textContent = data.stats.publishedAverage == null ? "—" : data.stats.publishedAverage + "%";
    document.getElementById("report-subject-count").textContent = data.stats.publishedSubjects + " subjects across the latest published reports.";
    renderAttendance(data.attendanceWeek);
    renderGrades(data.gradeMix);
    renderClasses(data.classEnrollment);
  } catch (error) {
    document.getElementById("reports-error").hidden = false;
  }
}

function renderAttendance(days) {
  const chart = document.getElementById("report-attendance-chart");
  chart.replaceChildren();
  days.forEach((item) => {
    const column = el("div", "report-attendance-column");
    const value = el("span", "report-attendance-value", item.percent + "%");
    const track = el("div", "report-attendance-track");
    const bar = el("span", "report-attendance-bar");
    bar.style.height = Math.max(4, Math.min(100, item.percent)) + "%";
    track.append(bar);
    column.append(value, track, el("span", "report-attendance-day", item.day));
    chart.append(column);
  });
}

function renderGrades(grades) {
  const list = document.getElementById("report-grade-list");
  list.replaceChildren();
  const total = Math.max(1, grades.reduce((sum, item) => sum + item.count, 0));
  grades.forEach((item) => {
    const row = el("div", "report-grade-row");
    const label = el("span", "report-grade-label", item.grade);
    const track = el("div", "report-grade-track");
    const bar = el("span", "report-grade-bar");
    bar.style.width = (item.count / total * 100) + "%";
    track.append(bar);
    row.append(label, track, el("strong", "report-grade-count", String(item.count)));
    list.append(row);
  });
}

function renderClasses(classes) {
  const body = document.getElementById("report-classes-body");
  body.replaceChildren();
  classes.forEach((item) => {
    const row = el("tr");
    row.append(
      el("td", "", item.name),
      el("td", "", item.section === "JUNIOR" ? "Junior" : "Senior"),
      el("td", "", String(item.students)),
      el("td", "", String(item.teachers))
    );
    body.append(row);
  });
}

document.getElementById("print-report").addEventListener("click", () => window.print());
