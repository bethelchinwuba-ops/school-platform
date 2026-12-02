
const API_URL = "http://127.0.0.1:5000";

const form = document.getElementById("register-form");
const submitBtn = form.querySelector('button[type="submit"]');
const note = document.querySelector(".form-note");
const terms = document.getElementById("terms");

const fields = {
  school: document.getElementById("school"),
  admin: document.getElementById("admin"),
  email: document.getElementById("email"),
  password: document.getElementById("password"),
  confirm: document.getElementById("confirm"),
};

const rules = {
  school(value) {
    if (value.trim().length < 3 || value.trim().length > 100) {
      return "School name must be between 3 and 100 characters.";
    }
    return "";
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

function showError(name, message) {
  const field = fields[name];
  if (!field) return;

  const wrapper = field.closest(".field");
  const error = wrapper?.querySelector(".field__error");

  field.classList.add("input--error");

  if (error) {
    error.textContent = message;
  }
}

function clearError(name) {
  const field = fields[name];
  if (!field) return;

  const wrapper = field.closest(".field");
  const error = wrapper?.querySelector(".field__error");

  field.classList.remove("input--error");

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

function isFormValid() {
  const valid = Object.keys(rules).every(validateField);

  if (!terms.checked) {
    note.textContent = "Please accept the terms and conditions.";
    return false;
  }

  return valid;
}

function refreshButton() {
  submitBtn.disabled =
    !Object.keys(rules).every((name) => {
      return !rules[name](fields[name].value);
    }) || !terms.checked;
}

Object.keys(fields).forEach((name) => {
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

// Password visibility
document.querySelectorAll("[data-password-toggle]").forEach((button) => {
  button.addEventListener("click", () => {
    const targetId = button.getAttribute("data-password-toggle");
    const passwordField = document.getElementById(targetId);

    if (!passwordField) return;

    const showing = passwordField.type === "text";
    passwordField.type = showing ? "password" : "text";
    button.setAttribute("aria-label", showing ? "Show password" : "Hide password");
  });
});

// Submit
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

refreshButton();
