import { initPortal, el, toast } from "/js/portal.js";
import { getSchoolNotices, getClasses, saveSchoolNotice, removeSchoolNotice } from "/js/store.js";

const session = initPortal();
const dialog = document.getElementById("notice-dialog");
const form = document.getElementById("notice-form");
const typeSelect = document.getElementById("notice-type");
const audienceSelect = document.getElementById("notice-audience");
const classField = document.getElementById("notice-class-field");
const meetingFields = document.getElementById("meeting-fields");
let classes = [];

if (session) loadNotices();

async function loadNotices() {
  try {
    const [notices, schoolClasses] = await Promise.all([getSchoolNotices(), getClasses()]);
    classes = schoolClasses;
    fillClassOptions();
    renderNotices(notices);
  } catch (error) {
    showError("Could not load notices. Please refresh the page.");
  }
}

function fillClassOptions() {
  const select = document.getElementById("notice-class");
  select.replaceChildren(new Option("Choose a class", ""));
  classes.forEach((item) => select.add(new Option(item.name, item.id)));
}

function formatMeeting(notice) {
  if (!notice.meetingDate) return "";
  const date = new Date(notice.meetingDate + "T12:00:00").toLocaleDateString("en-NG", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos",
  });
  return date + (notice.meetingTime ? " · " + notice.meetingTime : "");
}

function renderNotices(notices) {
  const feed = document.getElementById("notice-feed");
  feed.replaceChildren();
  document.getElementById("notice-count").textContent = String(notices.length);
  document.getElementById("meeting-count").textContent = String(notices.filter((item) => item.type === "Meeting").length);
  document.getElementById("performance-count").textContent = String(notices.filter((item) => item.type === "Performance").length);
  if (!notices.length) {
    feed.append(el("article", "panel table-empty", "No messages have been published. Create one for families, teachers, or both."));
    return;
  }
  notices.forEach((notice) => {
    const card = el("article", "panel notice-card");
    const head = el("div", "notice-card__head");
    const kind = el("span", "notice-kind notice-kind--" + notice.type.toLowerCase(), notice.type);
    const date = el("time", "notice-card__date", notice.type === "Meeting" ? formatMeeting(notice) : "Published");
    head.append(kind, date);
    card.append(head, el("h2", "", notice.title), el("p", "notice-card__message", notice.message));
    const details = el("div", "notice-card__foot");
    details.append(
      el("span", "", notice.audience),
      el("span", "", "Posted by " + (notice.authorName || "School Admin"))
    );
    const remove = el("button", "notice-remove", "Remove");
    remove.type = "button";
    remove.addEventListener("click", async () => {
      if (!window.confirm("Remove this published message from the school portals?")) return;
      await removeSchoolNotice(notice.id);
      await loadNotices();
      toast("Notice removed.");
    });
    details.append(remove);
    card.append(details);
    feed.append(card);
  });
}

function syncConditionalFields() {
  meetingFields.hidden = typeSelect.value !== "Meeting";
  classField.hidden = audienceSelect.value !== "Selected class";
  const heading = document.querySelector("#notice-dialog-title + p");
  if (heading) heading.textContent = audienceSelect.value === "All teachers"
    ? "Teachers will see this message in their portal."
    : audienceSelect.value === "Everyone"
      ? "Families and teachers will see this message in their portals."
      : "Families will see this message in the parent portal.";
}

function showError(message) {
  const note = document.getElementById("notice-form-error");
  note.textContent = message;
  note.classList.toggle("form-note--success", message === "");
}

function openForm() {
  form.reset();
  document.getElementById("notice-form-error").textContent = "";
  syncConditionalFields();
  dialog.showModal();
  document.getElementById("notice-title").focus();
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const notice = {
    title: document.getElementById("notice-title").value,
    type: typeSelect.value,
    audience: audienceSelect.value,
    classId: document.getElementById("notice-class").value,
    meetingDate: document.getElementById("meeting-date").value,
    meetingTime: document.getElementById("meeting-time").value,
    message: document.getElementById("notice-message").value,
    authorName: session?.user?.fullName || "School Admin",
    authorRole: "SCHOOL_ADMIN",
  };
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  submitButton.textContent = "Publishing…";
  try {
    await saveSchoolNotice(notice);
    dialog.close();
    await loadNotices();
    toast(audienceSelect.value === "All teachers" ? "Message published for teachers."
      : audienceSelect.value === "Everyone" ? "Message published for teachers and families."
        : "Message published for families.");
  } catch (error) {
    showError(error.message || "Could not publish the notice.");
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Publish notice";
  }
});

typeSelect.addEventListener("change", syncConditionalFields);
audienceSelect.addEventListener("change", syncConditionalFields);
document.getElementById("add-notice").addEventListener("click", openForm);
document.getElementById("close-notice").addEventListener("click", () => dialog.close());
document.getElementById("cancel-notice").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});
