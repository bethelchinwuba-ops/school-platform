import { initPortal, el, initials, toast } from "/js/portal.js";
import { getTeacherDashboard, getTeacherNotices, saveSchoolNotice } from "/js/store.js";

const session = initPortal();
if (session) loadDashboard(session.user.id);

async function loadDashboard(teacherId) {
  const data = await getTeacherDashboard(teacherId);
  if (!data) {
    document.getElementById("teacher-notice").textContent = "No teaching assignments are available for this account yet.";
    document.getElementById("teacher-notice").hidden = false;
    return;
  }

  const { teacher, classes, subjects, schedule, stats } = data;
  setupFamilyNotice(teacher, classes);
  renderSchoolMessages(await getTeacherNotices(teacher.id));
  document.getElementById("teacher-greeting").textContent = `Welcome back, ${teacher.firstName}`;
  document.getElementById("user-name").textContent = teacher.fullName;
  document.getElementById("avatar").textContent = initials(teacher.fullName);
  document.getElementById("teacher-date").textContent = new Date().toLocaleDateString("en-NG", {
    weekday: "long", month: "long", day: "numeric", timeZone: "Africa/Lagos",
  });
  document.getElementById("teacher-class-count").textContent = String(stats.classes);
  document.getElementById("teacher-subject-count").textContent = String(stats.subjects);
  document.getElementById("teacher-student-count").textContent = String(stats.students);
  document.getElementById("teacher-lesson-count").textContent = String(stats.lessonsToday);

  const insightFields = [
    ["attendanceRate", "teacher-attendance-rate", "teacher-attendance-bar"],
    ["assessmentCompletion", "teacher-assessment-rate", "teacher-assessment-bar"],
    ["averageScore", "teacher-average-score", "teacher-average-bar"],
  ];
  insightFields.forEach(([key, valueId, barId]) => {
    const value = Math.max(0, Math.min(100, Number(data.insights?.[key]) || 0));
    document.getElementById(valueId).textContent = `${value}%`;
    const bar = document.getElementById(barId);
    bar.style.width = `${value}%`;
    const meter = bar.parentElement;
    meter.setAttribute("aria-valuenow", String(value));
  });

  const notice = document.getElementById("teacher-notice");
  if (teacher.status !== "Active") {
    notice.textContent = `Your profile is marked ${teacher.status.toLowerCase()}. The timetable is unavailable until the school publishes it.`;
    notice.hidden = false;
  }

  renderSchedule(schedule);
  renderSubjects(subjects);
  renderClasses(classes);
}

function renderSchoolMessages(messages) {
  const list = document.getElementById("teacher-school-messages");
  list.replaceChildren();
  if (!messages.length) {
    list.append(el("p", "teacher-empty", "There are no school messages for your classes yet."));
    return;
  }
  messages.slice(0, 4).forEach((message) => {
    const item = el("article", "teacher-school-message");
    const type = el("span", "teacher-school-message__type", message.type);
    const head = el("div", "teacher-school-message__head");
    head.append(el("h3", "", message.title), type);
    item.append(head, el("p", "", message.message), el("small", "", `From ${message.authorName || "School Admin"}`));
    list.append(item);
  });
}

function setupFamilyNotice(teacher, classes) {
  const dialog = document.getElementById("family-notice-dialog");
  const form = document.getElementById("family-notice-form");
  const button = document.getElementById("message-families");
  const classSelect = document.getElementById("family-notice-class");
  const typeSelect = document.getElementById("family-notice-type");
  const meetingFields = document.getElementById("family-meeting-fields");
  classSelect.replaceChildren(new Option("Choose your class", ""));
  classes.forEach((item) => classSelect.add(new Option(item.name, item.id)));
  button.disabled = !classes.length || teacher.status !== "Active";

  typeSelect.addEventListener("change", () => {
    meetingFields.hidden = typeSelect.value !== "Meeting";
  });
  button.addEventListener("click", () => {
    form.reset();
    document.getElementById("family-notice-error").textContent = "";
    meetingFields.hidden = true;
    dialog.showModal();
  });
  document.getElementById("close-family-notice").addEventListener("click", () => dialog.close());
  document.getElementById("cancel-family-notice").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      await saveSchoolNotice({
        title: document.getElementById("family-notice-subject").value,
        message: document.getElementById("family-notice-message").value,
        type: typeSelect.value,
        audience: "Selected class",
        classId: classSelect.value,
        meetingDate: document.getElementById("family-meeting-date").value,
        meetingTime: document.getElementById("family-meeting-time").value,
        authorName: teacher.fullName,
        authorRole: "TEACHER",
      });
      dialog.close();
      toast("Class update sent to families.");
    } catch (error) {
      document.getElementById("family-notice-error").textContent = error.message || "Could not send this update.";
    }
  });
}

function renderSchedule(schedule) {
  const list = document.getElementById("teacher-schedule");
  list.replaceChildren();
  if (!schedule.length) {
    list.append(el("p", "teacher-empty", "No lessons are scheduled for this account."));
    return;
  }

  schedule.forEach((lesson, index) => {
    const item = el("article", "teacher-agenda-item");
    const time = el("div", "teacher-agenda-time");
    time.append(el("strong", "", lesson.time), el("span", "", `Period ${index + 1}`));
    const detail = el("div", "teacher-agenda-detail");
    detail.append(el("strong", "", lesson.subjectName), el("span", "", `${lesson.className} · ${lesson.room}`));
    item.append(time, el("span", "teacher-agenda-line"), detail);
    list.append(item);
  });
}

function renderSubjects(subjects) {
  const list = document.getElementById("teacher-subject-list");
  list.replaceChildren();
  if (!subjects.length) {
    list.append(el("p", "teacher-empty", "No subjects have been assigned yet."));
    return;
  }
  subjects.forEach((subject) => {
    const card = el("div", "teacher-subject-card");
    card.append(el("span", "teacher-subject-symbol", subject.name.slice(0, 1)), el("strong", "", subject.name));
    list.append(card);
  });
}

function renderClasses(classes) {
  const body = document.getElementById("teacher-classes");
  body.replaceChildren();
  if (!classes.length) {
    const row = el("tr");
    const cell = el("td", "table-empty", "No classes have been assigned yet.");
    cell.colSpan = 3;
    row.append(cell);
    body.append(row);
    return;
  }
  classes.forEach((item) => {
    const group = item.section === "JUNIOR" ? "Junior" : `Senior · ${{ SCI: "Science", ART: "Arts", COM: "Commercial" }[item.streamCode] || "Senior"}`;
    const row = el("tr");
    row.append(el("td", "", item.name), el("td", "", group), el("td", "", String(item.studentCount)));
    body.append(row);
  });
}
