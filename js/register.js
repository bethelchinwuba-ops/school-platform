const form = document.getElementById("register-form");
const submitBtn = document.getElementById("submit");
const note = document.getElementById("form-note");
const terms = document.getElementById("terms");

const fields = {
  school: document.getElementById("school"),
  admin: document.getElementById("admin"),
  email: document.getElementById("email"),
  password: document.getElementById("password"),
  confirm: document.getElementById("confirm"),
};

// Each rule returns an error message, or "" when the value is fine
const rules = {
  school: (v) => (v.trim().length < 3 ? "Enter your school's full name." : ""),
  admin: (v) => (v.trim().length < 3 ? "Enter your full name." : ""),
  email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "" : "Enter a valid email address."),
  password: (v) => (v.length < 8 ? "Use at least 8 characters." : ""),
  confirm: (v) => (v !== fields.password.value ? "The passwords do not match." : ""),
};

function showError(name, message) {
  document.getElementById(name + "-error").textContent = message;
  fields[name].closest(".field").classList.toggle("field--invalid", message !== "");
}

function validateField(name) {
  const message = rules[name](fields[name].value);
  showError(name, message);
  return message === "";
}

// Checks quietly, without showing messages
function isFormValid() {
  const fieldsOk = Object.keys(rules).every((name) => rules[name](fields[name].value) === "");
  return fieldsOk && terms.checked;
}

function refreshButton() {
  submitBtn.disabled = !isFormValid();
}

// Validate when leaving a field, and keep checking while typing
Object.keys(fields).forEach(function (name) {
  const input = fields[name];

  input.addEventListener("blur", function () {
    validateField(name);
  });

  input.addEventListener("input", function () {
    if (input.closest(".field").classList.contains("field--invalid")) {
      validateField(name);
    }
    refreshButton();
  });
});

terms.addEventListener("change", refreshButton);

// Password strength meter
const bar = document.getElementById("meter-bar");
const label = document.getElementById("meter-label");
const defaultHint = label.textContent;

const levels = [
  { width: "10%", color: "#dc2626", text: "Very weak" },
  { width: "25%", color: "#dc2626", text: "Weak" },
  { width: "50%", color: "#f59e0b", text: "Fair" },
  { width: "75%", color: "#22c55e", text: "Good" },
  { width: "90%", color: "#16a34a", text: "Strong" },
  { width: "100%", color: "#16a34a", text: "Very strong" },
];

function scorePassword(pw) {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  return score;
}

fields.password.addEventListener("input", function () {
  const pw = fields.password.value;

  if (pw === "") {
    bar.style.width = "0%";
    label.textContent = defaultHint;
  } else {
    const level = levels[scorePassword(pw)];
    bar.style.width = level.width;
    bar.style.background = level.color;
    label.textContent = "Strength: " + level.text;
  }

  if (fields.confirm.value !== "") {
    validateField("confirm");
  }
});

// Show / hide password
const pwToggle = document.getElementById("pw-toggle");

pwToggle.addEventListener("click", function () {
  const isHidden = fields.password.type === "password";
  fields.password.type = isHidden ? "text" : "password";
  fields.confirm.type = isHidden ? "text" : "password";
  pwToggle.textContent = isHidden ? "Hide" : "Show";
  pwToggle.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
});

// Submit
form.addEventListener("submit", function (event) {
  event.preventDefault();

  const results = Object.keys(rules).map(validateField);

  if (results.includes(false) || !terms.checked) {
    note.textContent = "Please fix the highlighted fields.";
    return;
  }

  note.textContent = "";
  submitBtn.classList.add("loading");
  submitBtn.disabled = true;

  // Keep only the email (never the password) for the next page
  sessionStorage.setItem("pendingEmail", fields.email.value.trim());

  setTimeout(function () {
    window.location.href = "verify.html";
  }, 1200);
});

// If the user comes back with the Back button, reset the button
window.addEventListener("pageshow", function () {
  submitBtn.classList.remove("loading");
  refreshButton();
});

refreshButton();