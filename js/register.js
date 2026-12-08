// Register page: validation, password Show/Hide, strength meter, and the
// call to the backend. The backend serves this page itself
// (http://127.0.0.1:5000), so API paths are relative and need no CORS.
const API_URL = "http://127.0.0.1:5000";

const form = document.getElementById("register-form");
const submitBtn = form.querySelector('button[type="submit"]');
const note = document.querySelector(".form-note");
const terms = document.getElementById("terms");

const fields = {
  school: document.getElementById("school"),
  country: document.getElementById("country"),
  state: document.getElementById("state"),
  city: document.getElementById("city"),
  admin: document.getElementById("admin"),
  email: document.getElementById("email"),
  password: document.getElementById("password"),
  confirm: document.getElementById("confirm"),
};

// Each rule returns an error message, or "" when the value is fine.
const rules = {
  school(value) {
    if (value.trim().length < 3 || value.trim().length > 100) {
      return "School name must be between 3 and 100 characters.";
    }
    return "";
  },

  country(value) {
    return value === "Nigeria" ? "" : "Choose a supported country.";
  },

  state(value) {
    return value ? "" : "Choose the state where the school is located.";
  },

  city(value) {
    return value.trim().length >= 2 && value.trim().length <= 80 ? "" : "Enter the school city or local area.";
  },

  admin(value) {
    if (value.trim().length < 3 || value.trim().length > 100) {
      return "Enter your full name.";
    }
    return "";
  },

  email(value) {
    if (
      value.trim().length > 200 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
    ) {
      return "Enter a valid email address.";
    }
    return "";
  },

  password(value) {
    if (value.length < 8 || value.length > 128) {
      return "Password must contain 8 to 128 characters.";
    }
    return "";
  },

  confirm(value) {
    if (value !== fields.password.value) {
      return "Passwords do not match.";
    }
    return "";
  },
};

// The red border is styled in auth.css as ".field--invalid input".
function showError(name, message) {
  const field = fields[name];
  if (!field) return;

  const wrapper = field.closest(".field");
  const error = wrapper?.querySelector(".field__error");

  wrapper?.classList.add("field--invalid");

  if (error) {
    error.textContent = message;
  }
}

function clearError(name) {
  const field = fields[name];
  if (!field) return;

  const wrapper = field.closest(".field");
  const error = wrapper?.querySelector(".field__error");

  wrapper?.classList.remove("field--invalid");

  if (error) {
    error.textContent = "";
  }
}

function validateField(name) {
  const message = rules[name](fields[name].value);

  if (message) {
    showError(name, message);
    return false;
  }

  clearError(name);
  return true;
}

// Checks EVERY field (no early stop), so all the errors show at once.
function validateAll() {
  return Object.keys(rules).map(validateField).every(Boolean);
}

function isFormValid() {
  const valid = validateAll();

  if (!terms.checked) {
    note.textContent = "Please accept the terms and conditions.";
    return false;
  }

  return valid;
}

function refreshButton() {
  const allValid = Object.keys(rules).every((name) => {
    return !rules[name](fields[name].value);
  });

  submitBtn.disabled = !allValid || !terms.checked;
}

Object.keys(rules).forEach((name) => {
  fields[name].addEventListener("input", () => {
    validateField(name);

    if (name === "password" && fields.confirm.value) {
      validateField("confirm");
    }

    refreshButton();
  });

  fields[name].addEventListener("blur", () => {
    validateField(name);
  });
});

terms.addEventListener("change", () => {
  if (terms.checked) {
    note.textContent = "";
  }
  refreshButton();
});

// ---------- Password Show / Hide (both password fields) ----------
const pwToggle = document.getElementById("pw-toggle");

if (pwToggle) {
  pwToggle.addEventListener("click", () => {
    const isShowing = fields.password.type === "text";
    const newType = isShowing ? "password" : "text";

    fields.password.type = newType;
    fields.confirm.type = newType;

    pwToggle.textContent = isShowing ? "Show" : "Hide";
    pwToggle.setAttribute(
      "aria-label",
      isShowing ? "Show password" : "Hide password"
    );
  });
}

// ---------- Password strength meter ----------
const meterBar = document.getElementById("meter-bar");
const meterLabel = document.getElementById("meter-label");
const meterHint = meterLabel ? meterLabel.textContent : "";

const strengthLevels = [
  { width: "10%", color: "#dc2626", text: "Very weak" },
  { width: "25%", color: "#dc2626", text: "Weak" },
  { width: "50%", color: "#f59e0b", text: "Fair" },
  { width: "75%", color: "#22c55e", text: "Good" },
  { width: "90%", color: "#16a34a", text: "Strong" },
  { width: "100%", color: "#16a34a", text: "Very strong" },
];

function scorePassword(value) {
  let score = 0;

  if (value.length >= 8) score++;
  if (value.length >= 12) score++;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score++;
  if (/\d/.test(value)) score++;
  if (/[^A-Za-z0-9]/.test(value)) score++;

  return score;
}

function updateMeter() {
  if (!meterBar || !meterLabel) return;

  const value = fields.password.value;

  if (!value) {
    meterBar.style.width = "0%";
    meterLabel.textContent = meterHint;
    return;
  }

  const level = strengthLevels[scorePassword(value)];

  meterBar.style.width = level.width;
  meterBar.style.background = level.color;
  meterLabel.textContent = "Strength: " + level.text;
}

fields.password.addEventListener("input", updateMeter);

// Nigeria is the first supported directory. City stays editable because
// school towns and local areas are not covered by a short preset list.
const nigeriaStates = [
  "Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno",
  "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "Federal Capital Territory",
  "Gombe", "Imo", "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara",
  "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau", "Rivers",
  "Sokoto", "Taraba", "Yobe", "Zamfara",
];
const stateNames = [...nigeriaStates].sort((a, b) =>
  a === "Federal Capital Territory" ? -1 : b === "Federal Capital Territory" ? 1 : a.localeCompare(b)
);
stateNames.forEach((name) => fields.state.add(new Option(name, name)));

fields.state.addEventListener("change", () => {
  clearError("state");
  refreshButton();
});

fields.country.addEventListener("change", () => {
  fields.state.value = "";
  fields.state.dispatchEvent(new Event("change"));
  refreshButton();
});

// ---------- Submit ----------
form.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!isFormValid()) {
    note.textContent = note.textContent || "Please fix the highlighted fields.";
    return;
  }

  note.textContent = "";
  submitBtn.classList.add("loading");
  submitBtn.disabled = true;

  const pendingEmail = fields.email.value.trim();

  try {
    const response = await fetch(`${API_URL}/api/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        school: fields.school.value.trim(),
        type: document.getElementById("type").value,
        location: {
          country: fields.country.value,
          state: fields.state.value,
          city: fields.city.value,
        },
        admin: fields.admin.value.trim(),
        email: pendingEmail,
        password: fields.password.value,
      }),
    });

    const data = await response.json();

    // Account created, but email delivery failed.
    // Continue to verification so the user can request another code.
    if (
      response.status === 503 &&
      typeof data.message === "string" &&
      data.message.toLowerCase().includes("account was created")
    ) {
      sessionStorage.setItem("pendingEmail", pendingEmail);
      sessionStorage.setItem("verificationNotice", data.message);

      window.location.href = "verify.html";
      return;
    }

    if (!response.ok) {
      if (data.errors) {
        Object.keys(data.errors).forEach((name) => {
          if (fields[name]) {
            showError(name, data.errors[name]);
          }
        });
      }

      note.textContent =
        data.message || data.error || "Please fix the highlighted fields.";

      submitBtn.classList.remove("loading");
      refreshButton();
      return;
    }

    // Store only the email, never the password.
    sessionStorage.setItem("pendingEmail", pendingEmail);
    sessionStorage.removeItem("verificationNotice");

    window.location.href = "verify.html";
  } catch (error) {
    note.textContent = "Could not reach the server. Is it running?";
    submitBtn.classList.remove("loading");
    refreshButton();
  }
});

// If the user comes back with the Back button, reset the button.
window.addEventListener("pageshow", () => {
  submitBtn.classList.remove("loading");
  refreshButton();
});

refreshButton();
