import { initPortal, el } from "/js/portal.js";
import { getPlatformOverview } from "/js/store.js";

initPortal();

const search = document.getElementById("usage-search");
let activity = [];

function renderChart(days) {
  const chart = document.getElementById("usage-login-chart");
  chart.replaceChildren();
  const highest = Math.max(...days.map((item) => item.count), 1);
  days.forEach((item) => {
    const column = el("div", "platform-bar-column");
    column.setAttribute("aria-label", `${item.day}: ${item.count.toLocaleString()} sign-ins`);
    const track = el("div", "platform-bar-track");
    const bar = el("span", "platform-bar");
    bar.style.height = `${Math.max(8, item.count / highest * 100)}%`;
    track.append(bar);
    column.append(el("span", "platform-bar-value", item.count.toLocaleString()), track, el("span", "platform-bar-day", item.day));
    chart.append(column);
  });
}

function renderActivity() {
  const query = search.value.trim().toLowerCase();
  const visible = activity.filter((item) => `${item.title} ${item.detail}`.toLowerCase().includes(query));
  const list = document.getElementById("usage-activity");
  list.replaceChildren();
  document.getElementById("usage-activity-summary").textContent = `${visible.length} recent activity record${visible.length === 1 ? "" : "s"}`;
  if (!visible.length) {
    list.append(el("li", "table-empty", "No platform activity matches that search."));
    return;
  }
  visible.forEach((item) => {
    const row = el("li", "platform-activity-item");
    const marker = el("span", "platform-activity-marker");
    marker.setAttribute("aria-hidden", "true");
    const copy = el("span", "platform-activity-copy");
    copy.append(el("strong", "", item.title), el("small", "", item.detail));
    row.append(marker, copy, el("time", "", item.time));
    list.append(row);
  });
}

search.addEventListener("input", renderActivity);
getPlatformOverview().then((data) => {
  document.getElementById("usage-schools").textContent = data.stats.schools.toLocaleString();
  document.getElementById("usage-users").textContent = data.stats.activeUsers.toLocaleString();
  document.getElementById("usage-today").textContent = data.stats.loginsToday.toLocaleString();
  document.getElementById("usage-week").textContent = data.loginWeek.reduce((sum, day) => sum + day.count, 0).toLocaleString();
  activity = data.activity;
  renderChart(data.loginWeek);
  renderActivity();
}).catch(() => {
  document.getElementById("usage-load-error").hidden = false;
});
