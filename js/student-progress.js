import { initPortal, el } from "/js/portal.js";
import { getStudentProgress } from "/js/store.js";

const session = initPortal();
if (session) loadProgress();

async function loadProgress() {
  try {
    const data = await getStudentProgress(session.user.id);
    document.getElementById("term-label").textContent = data.profile.resultTerm ? `Results: ${data.profile.resultTerm}` : "No published report yet.";
    document.getElementById("attendance-value").textContent = `${data.stats.attendance}%`;
    document.getElementById("average-value").textContent = data.stats.average === null ? "—" : `${data.stats.average}%`;
    document.getElementById("assignment-value").textContent = `${data.assignmentsDone} / ${data.assignmentsTotal}`;

    const subjects = document.getElementById("subject-progress");
    if (!data.subjects.length) subjects.append(el("p", "table-empty", "Subject progress appears after a report is released."));
    data.subjects.forEach((item) => {
      const row = el("div");
      const head = el("div", "subject-progress__head");
      head.append(el("strong", "", item.subject), el("span", "", `${item.score}%`));
      const track = el("div", "score-track");
      track.setAttribute("role", "meter");
      track.setAttribute("aria-label", `${item.subject} score`);
      track.setAttribute("aria-valuemin", "0");
      track.setAttribute("aria-valuemax", "100");
      track.setAttribute("aria-valuenow", String(item.score));
      const fill = el("span");
      fill.style.width = `${item.score}%`;
      track.append(fill);
      const changeText = item.change === 0 ? "At your term average" : `${Math.abs(item.change)} points ${item.change > 0 ? "above" : "below"} your term average`;
      const change = el("p", item.change < 0 ? "progress-change progress-change--down" : "progress-change", changeText);
      row.append(head, track, change);
      subjects.append(row);
    });

    const attendance = document.getElementById("attendance-record");
    const present = el("div", "student-attendance__number");
    present.append(el("strong", "", String(data.attendance.present)), el("span", "", "days present"));
    const absent = el("div", "student-attendance__number");
    absent.append(el("strong", "", String(data.attendance.absent)), el("span", "", "days absent"));
    attendance.append(present, absent);
    document.getElementById("attendance-caption").textContent = `${data.attendance.present} of ${data.attendance.days} school days attended.`;
  } catch (error) {
    console.error("Student progress failed to load:", error);
    document.getElementById("load-error").hidden = false;
  }
}
