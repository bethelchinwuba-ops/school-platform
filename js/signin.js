const form = document.getElementById("signin-form");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const submitBtn = document.getElementById("submit");
const note = document.getElementById("form-note");
const pwToggle = document.getElementById("pw-toggle");
const API_URL = window.SCHOOL_API_BASE_URL || window.location.origin;

document.querySelectorAll("[data-provider]").forEach((button) => {
  button.addEventListener("click", () => {
    showMessage(`${button.dataset.provider} sign-in is not set up yet. Continue with your school email and password.`);
  });
});

function showError(name, message) {
  document.getElementById(name + "-error").textContent = message;
  document.getElementById(name).closest(".field").classList.toggle("field--invalid", message !== "");
}

function validate() {
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.value.trim());
  showError("email", emailOk ? "" : "Enter a valid email address.");
  showError("password", "");
  return emailOk;
}

function getDeviceId() {
  let deviceId = localStorage.getItem("schoolPlatformDeviceId");
  if (!deviceId) {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    deviceId = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    localStorage.setItem("schoolPlatformDeviceId", deviceId);
  }
  return deviceId;
}

// Show text, with an optional link after it. Server text is added with
// textContent, never innerHTML, so it can never run as code.
function showMessage(text, linkText, linkHref) {
  note.textContent = text + " ";
  if (linkText) {
    const link = document.createElement("a");
    link.href = linkHref;
    link.textContent = linkText;
    note.appendChild(link);
  }
}

pwToggle.addEventListener("click", function () {
  const hidden = passwordInput.type === "password";
  passwordInput.type = hidden ? "text" : "password";
  pwToggle.textContent = hidden ? "Hide" : "Show";
  pwToggle.setAttribute("aria-label", hidden ? "Hide password" : "Show password");
});

form.addEventListener("submit", async function (event) {
  event.preventDefault();
  note.textContent = "";

  if (!validate()) return;

  submitBtn.classList.add("loading");
  submitBtn.disabled = true;

  try {
    const response = await fetch(`${API_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-device-id": getDeviceId() },
      body: JSON.stringify({
        email: emailInput.value.trim(),
        password: passwordInput.value,
      }),
    });

    const data = await response.json().catch(function () { return {}; });

    if (data.requiresOtp === true) {
      if (!data.challengeId) {
        showMessage("The server requested a one-time code but sent no challenge reference. The login route needs checking.");
        submitBtn.classList.remove("loading");
        submitBtn.disabled = false;
        return;
      }
      sessionStorage.setItem("pendingEmail", emailInput.value.trim());
      sessionStorage.setItem("pendingLoginChallenge", data.challengeId);
      window.location.href = "verify.html?flow=login";
      return;
    }

    if (!response.ok) {
      const serverMessage = data.message || data.error || "Sign in failed. Please try again.";

      if (response.status === 401) {
        showMessage("Sign-in details could not be verified.");
      } else if (response.status === 403 && /verif/i.test(serverMessage)) {
        sessionStorage.setItem("pendingEmail", emailInput.value.trim());
        showMessage("Please verify your email first.", "Enter the code", "verify.html");
      } else if (response.status === 429) {
        showMessage("Too many attempts. Please wait a few minutes and try again.");
      } else {
        showMessage(serverMessage);
      }

      submitBtn.classList.remove("loading");
      submitBtn.disabled = false;
      return;
    }

    if (!data.token) {
      showMessage("Signed in, but the server sent no token. The login route needs checking.");
      submitBtn.classList.remove("loading");
      submitBtn.disabled = false;
      return;
    }

    // TEMPORARY: the real version will keep the session in a secure cookie that
    // the server sets, so JavaScript on the page can never read it.
    sessionStorage.setItem("authToken", data.token);
    sessionStorage.setItem("authUser", JSON.stringify(data.user || {}));
    sessionStorage.removeItem("pendingLoginChallenge");
    window.location.href = "dashboard.html";
  } catch (error) {
    showMessage("Could not reach the server. Is it running?");
    submitBtn.classList.remove("loading");
    submitBtn.disabled = false;
  }
});

// If the user comes back with the Back button, reset the button
window.addEventListener("pageshow", function () {
  submitBtn.classList.remove("loading");
  submitBtn.disabled = false;
});
