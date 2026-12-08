import { initPortal, toast } from "/js/portal.js";
import { getAccountSettings, saveAccountSettings } from "/js/store.js";

const session = initPortal();
const role = document.body.dataset.role;
const form = document.getElementById("account-settings-form");
const nameInput = document.getElementById("account-name");
const emailInput = document.getElementById("account-email");
const phoneInput = document.getElementById("account-phone");
const saveButton = document.getElementById("account-save");

if (role === "STUDENT" || role === "TEACHER") {
  nameInput.readOnly = true;
  nameInput.setAttribute("aria-describedby", "account-name-help");
  const nameHelp = document.createElement("small");
  nameHelp.id = "account-name-help";
  nameHelp.className = "field-help";
  nameHelp.textContent = role === "TEACHER" ? "Your school admin manages your staff profile." : "Your school admin manages your student record.";
  nameInput.insertAdjacentElement("afterend", nameHelp);
}
if (role === "STUDENT") {
  phoneInput?.closest(".student-field")?.remove();
} else if (role !== "TEACHER" && role !== "PARENT") {
  document.getElementById("account-error").hidden = false;
  document.getElementById("account-error").textContent = "This account settings page is not available for this role.";
}

async function loadSettings() {
  if (!session) return;
  const data = await getAccountSettings(session.user.id, role);
  nameInput.value = data.fullName || "";
  emailInput.value = data.email || "";
  if (phoneInput) phoneInput.value = data.phone || "";
  document.getElementById("pref-notices").checked = data.schoolNotices;
  document.getElementById("pref-results").checked = data.resultAlerts;
  document.getElementById("pref-email").checked = data.emailUpdates;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!session) return;
  const note = document.getElementById("account-note");
  note.textContent = "";
  saveButton.disabled = true;
  saveButton.textContent = "Saving…";
  try {
    await saveAccountSettings(session.user.id, role, {
      fullName: nameInput.value,
      phone: phoneInput?.value || "",
      schoolNotices: document.getElementById("pref-notices").checked,
      resultAlerts: document.getElementById("pref-results").checked,
      emailUpdates: document.getElementById("pref-email").checked,
    });
    note.textContent = "Your preferences were saved.";
    toast("Account preferences saved.");
    const name = nameInput.value.trim();
    if (name && role === "PARENT") {
      document.getElementById("user-name").textContent = name;
      document.getElementById("avatar").textContent = name.trim().split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase();
    }
  } catch (error) {
    note.textContent = error.message || "Could not save your preferences.";
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = "Save preferences";
  }
});

loadSettings().catch(() => { document.getElementById("account-error").hidden = false; });
