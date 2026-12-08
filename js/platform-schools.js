import { initPortal, el } from "/js/portal.js";
import { getPlatformOverview } from "/js/store.js";

initPortal();

const search = document.getElementById("platform-school-search");
const statusFilter = document.getElementById("school-status-filter");
const body = document.getElementById("school-directory");
let schools = [];

function render() {
  const query = search.value.trim().toLowerCase();
  const status = statusFilter.value;
  const visible = schools.filter((school) => `${school.name} ${school.location}`.toLowerCase().includes(query) && (!status || school.status === status));
  document.getElementById("school-directory-summary").textContent = `${visible.length} of ${schools.length} schools`;
  body.replaceChildren();
  if (!visible.length) {
    const row = el("tr");
    const cell = el("td", "table-empty", schools.length ? "No schools match those filters." : "No schools are listed.");
    cell.colSpan = 6;
    row.append(cell);
    body.append(row);
    return;
  }
  visible.forEach((school) => {
    const row = el("tr");
    const statusCell = el("td");
    statusCell.append(el("span", `platform-status ${school.status === "Active" ? "platform-status--active" : "platform-status--review"}`, school.status));
    row.append(el("td", "platform-school-name", school.name), el("td", "", school.location), el("td", "", school.students.toLocaleString()), el("td", "", school.staff.toLocaleString()), statusCell, el("td", "", school.lastActive));
    body.append(row);
  });
}

search.addEventListener("input", render);
statusFilter.addEventListener("change", render);
getPlatformOverview().then((data) => {
  schools = data.schoolsList;
  document.getElementById("school-total").textContent = String(schools.length);
  document.getElementById("school-active").textContent = String(schools.filter((item) => item.status === "Active").length);
  document.getElementById("school-review").textContent = String(schools.filter((item) => item.status === "Review").length);
  document.getElementById("school-student-total").textContent = schools.reduce((sum, item) => sum + item.students, 0).toLocaleString();
  render();
}).catch(() => {
  document.getElementById("schools-load-error").hidden = false;
});
