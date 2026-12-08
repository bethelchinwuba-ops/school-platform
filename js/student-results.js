import { initPortal, el } from "/js/portal.js";
import { getStudentResults } from "/js/store.js";

const session = initPortal();
if (session) loadResults();

async function loadResults() {
  try {
    const data = await getStudentResults(session.user.id);
    document.getElementById("term-label").textContent = data.profile.resultTerm || "No report has been released yet.";
    document.getElementById("report-title").textContent = data.profile.resultTerm ? `${data.profile.resultTerm} results` : "Published results";
    document.getElementById("average-score").textContent = data.stats.average === null ? "—" : `${data.stats.average}%`;
    document.getElementById("subject-count").textContent = String(data.results.length);
    document.getElementById("position").textContent = data.profile.resultTerm ? data.stats.position : "—";
    const body = document.getElementById("results-body");
    if (!data.results.length) {
      const row = el("tr"); const cell = el("td", "table-empty", "Results will appear here after the school publishes your report."); cell.colSpan = 6; row.append(cell); body.append(row);
    }
    data.results.forEach((item) => {
      const row = el("tr");
      row.append(el("td", "", item.subject), el("td", "", String(item.coursework)), el("td", "", String(item.exam)), el("td", "", String(item.total)));
      const grade = el("td");
      grade.append(el("span", `badge ${item.grade === "A" ? "badge--ok" : ""}`, item.grade));
      row.append(grade, el("td", "", item.remark));
      body.append(row);
    });
  } catch (error) {
    console.error("Student results failed to load:", error);
    document.getElementById("load-error").hidden = false;
  }
}
