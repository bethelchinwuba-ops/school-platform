import { initPortal, el, initials, toast } from "/js/portal.js";
import { getParentChildren, getParentDashboard, addParentChildByCode } from "/js/store.js";

const session = initPortal();
const childSelect = document.getElementById("parent-child-select");
const dialog = document.getElementById("add-child-dialog");
let children = [];

if (session) loadChildren();

async function loadChildren(preferredId = "") {
  try {
    children = await getParentChildren(session.user.id);
    childSelect.replaceChildren(new Option(children.length ? "Choose a child" : "No linked children", ""));
    children.forEach((child) => childSelect.add(new Option(child.fullName + " · " + child.className, child.id)));
    if (!children.length) {
      renderEmpty();
      return;
    }
    const selected = children.find((child) => child.id === preferredId) || children[0];
    childSelect.value = selected.id;
    await loadChild(selected.id);
  } catch (error) {
    showError("Could not load linked children. Please refresh the page.");
  }
}

async function loadChild(childId) {
  const data = await getParentDashboard(session.user.id, childId);
  if (!data) {
    showError("This child link could not be verified. Contact the school for help.");
    return;
  }
  document.getElementById("child-name").textContent = data.child.fullName;
  document.getElementById("child-avatar").textContent = initials(data.child.fullName);
  document.getElementById("child-details").textContent = data.child.regNo + " · " + data.child.className;
  document.getElementById("child-class").textContent = data.child.className || "—";
  document.getElementById("child-notice-count").textContent = String(data.notices.length);
  document.getElementById("parent-notice-badge").textContent = String(data.notices.length);

  const attendance = data.attendance;
  const attendanceRate = attendance.days ? Math.round(attendance.present / attendance.days * 100) : null;
  document.getElementById("child-attendance").textContent = attendanceRate === null ? "—" : attendanceRate + "%";
  document.getElementById("child-attendance-detail").textContent = attendance.days
    ? attendance.present + " of " + attendance.days + " recorded school days"
    : "No attendance summary published yet";
  document.getElementById("child-average").textContent = data.average === null ? "—" : data.average + "%";
  document.getElementById("child-result-term").textContent = data.resultTerm || "No published report yet";
  document.getElementById("parent-report-caption").textContent = data.resultTerm
    ? "Latest released report · " + data.resultTerm
    : "The school has not published a report for this child yet.";
  renderResults(data.subjects);
  renderNotices(data.notices);
  document.getElementById("parent-error").hidden = true;
}

function renderResults(subjects) {
  const body = document.getElementById("parent-results-body");
  body.replaceChildren();
  if (!subjects.length) {
    const row = el("tr");
    const cell = el("td", "table-empty", "No report has been published for this child yet.");
    cell.colSpan = 6;
    row.append(cell);
    body.append(row);
    return;
  }
  subjects.forEach((subject) => {
    const row = el("tr");
    row.append(
      el("td", "", subject.subject),
      el("td", "", subject.coursework + " / 40"),
      el("td", "", subject.exam + " / 60"),
      el("td", "", subject.total + " / 100"),
      el("td", "", subject.grade),
      el("td", "", subject.remark)
    );
    body.append(row);
  });
}

function renderNotices(notices) {
  const list = document.getElementById("parent-notice-list");
  list.replaceChildren();
  if (!notices.length) {
    list.append(el("p", "parent-empty", "There are no notices for this child yet."));
    return;
  }
  notices.forEach((notice) => {
    const card = el("article", "parent-notice");
    const head = el("div", "parent-notice__head");
    head.append(
      el("span", "notice-kind notice-kind--" + notice.type.toLowerCase(), notice.type),
      el("span", "parent-notice__audience", notice.audience)
    );
    card.append(head, el("h3", "", notice.title), el("p", "", notice.message));
    const byline = el("div", "parent-notice__byline");
    byline.append(el("span", "", "From " + (notice.authorName || "School") + (notice.authorRole === "TEACHER" ? " · Teacher" : " · School admin")));
    if (notice.type === "Meeting" && notice.meetingDate) {
      const date = new Date(notice.meetingDate + "T12:00:00").toLocaleDateString("en-NG", {
        weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos",
      });
      byline.append(el("strong", "parent-meeting-time", date + (notice.meetingTime ? " · " + notice.meetingTime : "")));
    }
    card.append(byline);
    list.append(card);
  });
}

function renderEmpty() {
  document.getElementById("child-name").textContent = "No child linked yet";
  document.getElementById("child-avatar").textContent = "＋";
  document.getElementById("child-details").textContent = "Use the school-issued family link code to add a child.";
  ["child-attendance", "child-average", "child-class"].forEach((id) => {
    document.getElementById(id).textContent = "—";
  });
  document.getElementById("child-attendance-detail").textContent = "";
  document.getElementById("child-result-term").textContent = "";
  document.getElementById("parent-report-caption").textContent = "Link a child to see reports released by the school.";
  renderResults([]);
  renderNotices([]);
}

function showError(message) {
  const notice = document.getElementById("parent-error");
  notice.textContent = message;
  notice.hidden = false;
}

childSelect.addEventListener("change", () => {
  if (childSelect.value) loadChild(childSelect.value);
});
document.getElementById("add-child").addEventListener("click", () => {
  document.getElementById("child-link-code").value = "";
  document.getElementById("child-link-error").textContent = "";
  dialog.showModal();
  document.getElementById("child-link-code").focus();
});
document.getElementById("close-add-child").addEventListener("click", () => dialog.close());
document.getElementById("cancel-add-child").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});
document.getElementById("parent-link-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const child = await addParentChildByCode(
      session.user.id,
      document.getElementById("child-link-code").value,
      session.user.fullName || ""
    );
    dialog.close();
    await loadChildren(child.id);
    toast(child.fullName + " added to your family account.");
  } catch (error) {
    document.getElementById("child-link-error").textContent = error.message || "Could not link this child.";
  }
});
