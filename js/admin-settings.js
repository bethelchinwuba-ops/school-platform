import { initPortal, toast } from "/js/portal.js";
import { getSchoolSettings, isLiveSession, saveSchoolSettings } from "/js/store.js";

const session = initPortal();
const form = document.getElementById("school-settings-form");
const saveButton = document.getElementById("save-school-settings");
const note = document.getElementById("settings-note");
const searchInput = document.getElementById("settings-search");
const fields = {
  name: document.getElementById("setting-school-name"),
  type: document.getElementById("setting-school-type"),
  abbreviation: document.getElementById("setting-abbreviation"),
  state: document.getElementById("setting-state"),
  city: document.getElementById("setting-city"),
};

const nigeriaStates = [
  "Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno",
  "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "Federal Capital Territory",
  "Gombe", "Imo", "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara",
  "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau", "Rivers",
  "Sokoto", "Taraba", "Yobe", "Zamfara",
].sort((a, b) => a === "Federal Capital Territory" ? -1 : b === "Federal Capital Territory" ? 1 : a.localeCompare(b));

nigeriaStates.forEach((state) => fields.state.add(new Option(state, state)));
fields.abbreviation.addEventListener("input", updateDomainPreview);
searchInput.addEventListener("input", () => {
  const query = searchInput.value.trim().toLowerCase();
  const sections = [...form.querySelectorAll(".settings-section")];
  let visible = 0;
  sections.forEach((section) => {
    const searchable = `${section.dataset.search || ""} ${section.textContent}`.toLowerCase();
    section.hidden = Boolean(query && !searchable.includes(query));
    if (!section.hidden) visible += 1;
  });
  document.getElementById("settings-search-empty").hidden = visible > 0;
});

function updateDomainPreview() {
  const abbreviation = fields.abbreviation.value.trim().toLowerCase().replace(/[^a-z0-9]/g, "") || "schoolabbr";
  document.getElementById("student-domain-preview").textContent = `amara.okafor@${abbreviation}.schoolplatform.com`;
}

function updateSessionSchool(settings) {
  try {
    const user = JSON.parse(sessionStorage.getItem("authUser") || "{}");
    const membership = user.memberships?.[0];
    if (!membership) return;
    membership.school = { ...(membership.school || {}), ...settings };
    sessionStorage.setItem("authUser", JSON.stringify(user));
    const chip = document.getElementById("school-chip");
    if (chip?.children[0]) chip.children[0].textContent = settings.name;
    if (chip?.children[1]) chip.children[1].textContent = settings.type;
  } catch (error) {
    // Keep the portal shell usable if session data cannot be updated locally.
  }
}

async function loadSettings() {
  const saved = await getSchoolSettings();
  const school = session?.membership?.school || {};
  document.querySelector(".student-page-note").textContent = isLiveSession()
    ? "School profile changes on this page are saved to the school database."
    : "School profile details and academic preferences.";
  fields.name.value = saved.name || school.name || "";
  fields.type.value = saved.type || "Secondary school";
  fields.abbreviation.value = saved.abbreviation || school.abbreviation || "";
  fields.state.value = saved.state || "";
  fields.city.value = saved.city || "";
  updateDomainPreview();
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  note.textContent = "";
  document.querySelectorAll(".settings-panel .field__error").forEach((item) => { item.textContent = ""; });
  const name = fields.name.value.trim();
  const abbreviation = fields.abbreviation.value.trim().toLowerCase();
  const city = fields.city.value.trim();
  let valid = true;

  if (name.length < 3 || name.length > 100) {
    document.getElementById("setting-school-name-error").textContent = "Enter a school name between 3 and 100 characters.";
    valid = false;
  }
  if (!/^[a-z0-9]{2,10}$/.test(abbreviation)) {
    document.getElementById("setting-abbreviation-error").textContent = "Use 2–10 letters or numbers, with no spaces.";
    valid = false;
  }
  if (!fields.state.value) {
    document.getElementById("setting-state-error").textContent = "Choose the school state or FCT.";
    valid = false;
  }
  if (city.length < 2 || city.length > 80) {
    document.getElementById("setting-city-error").textContent = "Enter a city or local area between 2 and 80 characters.";
    valid = false;
  }
  if (!valid) return;

  saveButton.disabled = true;
  saveButton.textContent = "Saving…";
  try {
    const saved = await saveSchoolSettings({
      name,
      abbreviation,
      type: fields.type.value,
      country: "Nigeria",
      state: fields.state.value,
      city,
    });
    updateSessionSchool(saved);
    note.textContent = isLiveSession()
      ? "School settings saved to the database."
      : "School settings saved.";
    toast("School settings saved.");
  } catch (error) {
    note.textContent = error.message || "Could not save school settings.";
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = "Save settings";
  }
});

loadSettings().catch(() => {
  note.textContent = "Could not load school settings. Please refresh the page.";
});
