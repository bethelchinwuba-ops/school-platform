import { initPortal, el } from "/js/portal.js";
import { getPlatformOverview } from "/js/store.js";

const session = initPortal();
if (session) loadOverview();

async function loadOverview() {
  try {
    const data = await getPlatformOverview();
    document.getElementById("platform-school-count").textContent = data.stats.schools.toLocaleString();
    document.getElementById("platform-user-count").textContent = data.stats.activeUsers.toLocaleString();
    document.getElementById("platform-login-count").textContent = data.stats.loginsToday.toLocaleString();
    document.getElementById("platform-new-school-count").textContent = data.stats.newSchools.toLocaleString();
    renderLoginChart(data.loginWeek);
    renderActivity(data.activity);
    renderSchools(data.schoolsList);
  } catch (error) {
    document.getElementById("platform-load-error").hidden = false;
  }
}

function renderLoginChart(days) {
  const chart = document.getElementById("platform-login-chart");
  chart.replaceChildren();
  const highest = Math.max(...days.map((item) => item.count), 1);
  days.forEach((item) => {
    const column = el("div", "platform-bar-column");
    column.setAttribute("aria-label", `${item.day}: ${item.count.toLocaleString()} sign-ins`);
    const value = el("span", "platform-bar-value", item.count.toLocaleString());
    const track = el("div", "platform-bar-track");
    const bar = el("span", "platform-bar");
    bar.style.height = `${Math.max(8, item.count / highest * 100)}%`;
    track.append(bar);
    column.append(value, track, el("span", "platform-bar-day", item.day));
    chart.append(column);
  });
}

function renderActivity(items) {
  const list = document.getElementById("platform-activity");
  list.replaceChildren();
  items.forEach((item) => {
    const row = el("li", "platform-activity-item");
    const marker = el("span", "platform-activity-marker", "");
    marker.setAttribute("aria-hidden", "true");
    const copy = el("span", "platform-activity-copy");
    copy.append(el("strong", "", item.title), el("small", "", item.detail));
    row.append(marker, copy, el("time", "", item.time));
    list.append(row);
  });
}

function renderSchools(schools) {
  const body = document.getElementById("platform-schools");
  body.replaceChildren();
  schools.forEach((school) => {
    const row = el("tr");
    row.append(
      el("td", "platform-school-name", school.name),
      el("td", "", school.location),
      el("td", "", school.students.toLocaleString()),
      el("td", "", school.staff.toLocaleString()),
      el("td", "", ""),
      el("td", "", school.lastActive)
    );
    const status = el("span", `platform-status ${school.status === "Active" ? "platform-status--active" : "platform-status--review"}`, school.status);
    row.children[4].append(status);
    body.append(row);
  });
}
