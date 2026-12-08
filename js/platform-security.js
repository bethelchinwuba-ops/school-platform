import { initPortal, el, toast } from "/js/portal.js";
import { getPlatformSecurity, savePlatformSecurity } from "/js/store.js";

initPortal();
const form = document.getElementById("security-form");
const saveButton = document.getElementById("save-security");
const settings = {
  adminOtpEveryLogin: document.getElementById("security-admin-otp"),
  staffOtpNewDevice: document.getElementById("security-staff-otp"),
  parentOtpNewDevice: document.getElementById("security-parent-otp"),
  invitationExpiryDays: document.getElementById("security-invite-days"),
  sessionTimeoutMinutes: document.getElementById("security-timeout"),
};

function renderEvents(events) {
  const list = document.getElementById("security-events");
  list.replaceChildren();
  if (!events.length) { list.append(el("li", "table-empty", "No security activity has been recorded.")); return; }
  events.forEach((event) => {
    const row = el("li", "security-event");
    const icon = el("span", "security-event__icon", event.status === "Verified" ? "✓" : "⌑");
    const text = el("span", "security-event__text");
    text.append(el("strong", "", event.title), el("small", "", event.detail));
    row.append(icon, text, el("time", "", event.time));
    list.append(row);
  });
}

function updateSummary() {
  document.getElementById("security-expiry-stat").textContent = `${settings.invitationExpiryDays.value} days`;
  const minutes = Number(settings.sessionTimeoutMinutes.value);
  document.getElementById("security-timeout-stat").textContent = minutes >= 60 ? `${minutes / 60} hr` : `${minutes} min`;
}

async function load() {
  const data = await getPlatformSecurity();
  Object.keys(settings).forEach((key) => {
    if (settings[key].type === "checkbox") settings[key].checked = Boolean(data.settings[key]);
    else settings[key].value = String(data.settings[key]);
  });
  updateSummary();
  renderEvents(data.events);
}

settings.invitationExpiryDays.addEventListener("change", updateSummary);
settings.sessionTimeoutMinutes.addEventListener("change", updateSummary);
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const note = document.getElementById("security-note");
  note.textContent = "";
  saveButton.disabled = true;
  saveButton.textContent = "Saving…";
  try {
    await savePlatformSecurity({
      adminOtpEveryLogin: settings.adminOtpEveryLogin.checked,
      staffOtpNewDevice: settings.staffOtpNewDevice.checked,
      parentOtpNewDevice: settings.parentOtpNewDevice.checked,
      invitationExpiryDays: settings.invitationExpiryDays.value,
      sessionTimeoutMinutes: settings.sessionTimeoutMinutes.value,
    });
    note.textContent = "Security policy saved.";
    updateSummary();
    toast("Security policy saved.");
  } catch (error) { note.textContent = error.message || "Could not save the security policy."; }
  finally { saveButton.disabled = false; saveButton.textContent = "Save security policy"; }
});

load().catch(() => { document.getElementById("security-error").hidden = false; });
