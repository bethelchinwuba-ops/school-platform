import { initPortal, el, animateNumber } from "/js/portal.js";
import { getAdminDashboard } from "/js/store.js";

const session = initPortal();

if (session) {
  start(session);
}

async function start(currentSession) {
  const schoolName = currentSession.membership.school?.name || "your school";
  document.getElementById("school-name").textContent = schoolName;

  try {
    const data = await getAdminDashboard();

    renderStats(data.stats);
    renderAttendance(data.attendanceWeek);
    renderActivity(data.recentActivity);
    renderChecklist(data.setup);
    renderStudents(data.latestStudents);
  } catch (error) {
    console.error("Dashboard failed to load:", error);
    document.getElementById("load-error").hidden = false;
  }
}

function renderStats(stats) {
  document.querySelectorAll("[data-stat]").forEach((node) => {
    const key = node.dataset.stat;
    const value = Number(stats[key]) || 0;
    animateNumber(node, value, key === "presentToday" ? "%" : "");
  });
}

function renderAttendance(week) {
  const bars = document.getElementById("bars");
  const labels = document.getElementById("bar-labels");

  bars.replaceChildren();
  labels.replaceChildren();

  // Spoken summary for screen readers
  bars.setAttribute(
    "aria-label",
    "Attendance this week: " + week.map((d) => d.day + " " + d.percent + " percent").join(", ")
  );

  week.forEach(({ day, percent }) => {
    const column = el("div", "bars__col");
    const bar = el("div", "bars__bar");

    bar.title = day + ": " + percent + "% present";
    column.append(el("span", "bars__value", percent + "%"), bar);

    bars.append(column);
    labels.append(el("span", "", day));

    // Two frames later, so the browser animates the bar growing from zero.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        bar.style.height = Math.round(percent * 1.4) + "px";
      });
    });
  });
}

function renderActivity(items) {
  const list = document.getElementById("activity");
  list.replaceChildren();

  items.forEach((item) => {
    const row = el("li");
    const text = el("div");

    text.append(el("div", "", item.text), el("div", "activity__time", item.time));
    row.append(el("span", "activity__dot"), text);
    list.append(row);
  });
}

function renderChecklist(steps) {
  const list = document.getElementById("checklist");
  const done = steps.filter((step) => step.done).length;
  const percent = steps.length ? Math.round((done / steps.length) * 100) : 0;

  document.getElementById("setup-sub").textContent =
    done + " of " + steps.length + " steps done";

  list.replaceChildren();

  steps.forEach((step) => {
    const row = el("li", step.done ? "done" : "");
    row.append(
      el("span", "check", step.done ? "✓" : ""),
      el("span", "check__label", step.label)
    );
    list.append(row);
  });

  const bar = document.getElementById("setup-bar");
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      bar.style.width = percent + "%";
    });
  });
}

function renderStudents(students) {
  const body = document.getElementById("students-body");
  body.replaceChildren();

  students.forEach((student) => {
    const row = el("tr");
    const status = el(
      "span",
      "badge " + (student.status === "Active" ? "badge--ok" : "badge--warn"),
      student.status
    );

    const statusCell = el("td");
    statusCell.append(status);

    row.append(
      el("td", "", student.name),
      el("td", "", student.regNo),
      el("td", "", student.className),
      statusCell
    );

    body.append(row);
  });
}