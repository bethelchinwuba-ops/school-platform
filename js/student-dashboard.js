import { initPortal, el } from "/js/portal.js";
import { getStudentDashboard } from "/js/store.js";

const session = initPortal();
if (session) loadDashboard();

async function loadDashboard() {
  try {
    const data = await getStudentDashboard(session.user.id);
    document.getElementById("student-name").textContent = data.profile.fullName || session.user.fullName;
    document.getElementById("student-class").textContent = data.profile.className;
    document.getElementById("student-term").textContent = data.profile.term;
    document.getElementById("result-term-label").textContent = data.profile.resultTerm || "No published report yet.";
    document.getElementById("attendance-stat").textContent = `${data.stats.attendance}%`;
    document.getElementById("average-stat").textContent = data.stats.average === null ? "—" : `${data.stats.average}%`;
    document.getElementById("position-stat").textContent = data.profile.resultTerm ? data.stats.position : "—";

    const results = document.getElementById("results-body");
    if (!data.reportResults.length) {
      const row = el("tr"); const cell = el("td", "table-empty", "Your school has not released a report yet."); cell.colSpan = 4; row.append(cell); results.append(row);
    }
    data.reportResults.forEach((item) => {
      const row = el("tr");
      row.append(el("td", "", item.subject), el("td", "", `${item.total}%`), el("td", "", item.grade), el("td", "", item.remark));
      results.append(row);
    });

    const timetable = document.getElementById("timetable");
    data.timetable.forEach((item) => {
      const row = el("li", "student-timetable__item");
      row.append(el("time", "student-timetable__time", item.time));
      const info = el("div");
      info.append(el("strong", "", item.subject), el("span", "", item.room));
      row.append(info);
      timetable.append(row);
    });

    const reminders = document.getElementById("reminders");
    data.reminders.forEach((item) => {
      const row = el("li", "student-reminder");
      row.append(el("span", "student-reminder__dot"), el("div"));
      row.lastChild.append(el("strong", "", item.title), el("span", "", item.detail));
      reminders.append(row);
    });

    const detail = document.getElementById("attendance-detail");
    const present = el("div", "student-attendance__number");
    present.append(el("strong", "", String(data.attendance.present)), el("span", "", "days present"));
    const absent = el("div", "student-attendance__number");
    absent.append(el("strong", "", String(data.attendance.absent)), el("span", "", "days absent"));
    detail.append(present, absent);
    document.getElementById("attendance-detail").setAttribute("aria-label", `${data.attendance.present} days present out of ${data.attendance.days} school days`);
  } catch (error) {
    console.error("Student dashboard failed to load:", error);
    document.getElementById("load-error").hidden = false;
  }
}
