import { initPortal, el } from "/js/portal.js";
import { getAdminActivity } from "/js/store.js";

initPortal();
const search = document.getElementById("activity-search");
const filter = document.getElementById("activity-filter");
const list = document.getElementById("activity-list");
let records = [];

function category(item) {
  const text = `${item.title} ${item.detail}`.toLowerCase();
  if (text.includes("attendance")) return "attendance";
  if (text.includes("result")) return "result";
  if (text.includes("student")) return "student";
  if (text.includes("message") || text.includes("notice")) return "message";
  if (text.includes("setting") || text.includes("timetable")) return "settings";
  return "other";
}

function timeLabel(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently";
  return date.toLocaleString("en-NG", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" });
}

function render() {
  const query = search.value.trim().toLowerCase();
  const type = filter.value;
  const visible = records.filter((item) => `${item.title} ${item.detail} ${item.actor}`.toLowerCase().includes(query) && (!type || category(item) === type));
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
  document.getElementById("activity-total").textContent = String(records.length);
  document.getElementById("activity-today").textContent = String(records.filter((item) => new Date(item.createdAt).toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" }) === today).length);
  document.getElementById("activity-actors").textContent = String(new Set(records.map((item) => item.actor).filter(Boolean)).size);
  document.getElementById("activity-caption").textContent = `${visible.length} of ${records.length} activity records`;
  list.replaceChildren();
  if (!visible.length) { list.append(el("li", "table-empty", records.length ? "No activity matches that search." : "School activity will appear here as the team works.")); return; }
  visible.forEach((item) => {
    const row = el("li", "admin-activity-item");
    const marker = el("span", "admin-activity-marker"); marker.setAttribute("aria-hidden", "true");
    const content = el("div", "admin-activity-copy");
    content.append(el("strong", "", item.title), el("span", "", item.detail), el("small", "", `By ${item.actor || "School team"}`));
    row.append(marker, content, el("time", "", timeLabel(item.createdAt)));
    list.append(row);
  });
}

search.addEventListener("input", render);
filter.addEventListener("change", render);
getAdminActivity().then((data) => { records = data; render(); }).catch(() => { document.getElementById("activity-error").hidden = false; });
