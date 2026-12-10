
const API_URL = window.SCHOOL_API_BASE_URL || window.location.origin;
const CODE_LIFETIME = 5 * 60;
const RESEND_WAIT = 30;

const boxes = [...document.querySelectorAll(".otp__box")];
const otpWrap = document.getElementById("otp");
const form = document.getElementById("otp-form");
const verifyBtn = document.getElementById("verify");
const errorEl = document.getElementById("otp-error");
const timerEl = document.getElementById("timer");
const resendBtn = document.getElementById("resend");
const resendWait = document.getElementById("resend-wait");
const doneEl = document.getElementById("done");
const emailMasked = document.getElementById("email-masked");

function getDeviceId() {
  let deviceId = localStorage.getItem("schoolPlatformDeviceId");
  if (!deviceId) {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    deviceId = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    localStorage.setItem("schoolPlatformDeviceId", deviceId);
  }
  return deviceId;
}

const email = sessionStorage.getItem("pendingEmail");
const verificationNotice = sessionStorage.getItem("verificationNotice");
const loginFlow = new URLSearchParams(window.location.search).get("flow") === "login";
let loginChallenge = sessionStorage.getItem("pendingLoginChallenge");
const hasPendingFlow = () => Boolean(email) && (!loginFlow || Boolean(loginChallenge));

if (loginFlow) {
  document.title = "Confirm sign in | School Platform";
  const headline = document.getElementById("verify-headline");
  const accent = document.createElement("span");
  accent.className = "accent";
  accent.textContent = "sign in";
  headline.replaceChildren(document.createTextNode("Confirm your "), accent);
  document.getElementById("verify-description").textContent = "Enter the one-time code to finish signing in to your school account.";
  document.getElementById("verify-back").href = "signin.html";
  document.getElementById("verify-back").textContent = "← Back to sign in";
  document.getElementById("verify-form-title").textContent = "Enter your one-time code";
  document.getElementById("verify-message-prefix").textContent = "We sent a sign-in code to";
}

let secondsLeft = CODE_LIFETIME;
let resendLeft = RESEND_WAIT;
let timerId = null;
let resendId = null;
let busy = false;
let verified = false;

function maskEmail(value) {
  const parts = value.split("@");

  if (parts.length !== 2) return "your email";

  return parts[0].charAt(0) + "***@" + parts[1];
}

if (hasPendingFlow()) {
  emailMasked.textContent = maskEmail(email);
} else {
  errorEl.textContent = loginFlow ? "This sign-in code is no longer active. Return to sign in and try again." : "No pending email found. Please register again.";
  verifyBtn.disabled = true;
  resendBtn.disabled = true;
  setBoxesDisabled(true);
}

if (verificationNotice && !loginFlow) {
  doneEl.textContent =
    "Your account was created, but the first verification email could not be sent. Wait for the resend option and request another code.";
  sessionStorage.removeItem("verificationNotice");
}

function getCode() {
  return boxes.map((box) => box.value).join("");
}

function setBoxesDisabled(disabled) {
  boxes.forEach((box) => {
    box.disabled = disabled;
  });
}

function clearError() {
  errorEl.textContent = "";
  otpWrap.classList.remove("otp--error");
}

function showError(message) {
  errorEl.textContent = message;
  otpWrap.classList.remove("otp--error");

  setTimeout(() => {
    otpWrap.classList.add("otp--error");
  }, 10);
}

function refreshButton() {
  verifyBtn.disabled =
    !hasPendingFlow() ||
    busy ||
    verified ||
    secondsLeft <= 0 ||
    getCode().length !== boxes.length;
}

function renderTimer() {
  const minutes = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const seconds = String(secondsLeft % 60).padStart(2, "0");

  timerEl.textContent =
    secondsLeft > 0
      ? `Code expires in ${minutes}:${seconds}`
      : "Code expired. Please request a new one.";
}

function startTimer() {
  clearInterval(timerId);

  secondsLeft = CODE_LIFETIME;
  setBoxesDisabled(false);
  renderTimer();

  timerId = setInterval(() => {
    secondsLeft--;

    if (secondsLeft <= 0) {
      secondsLeft = 0;
      clearInterval(timerId);
      setBoxesDisabled(true);
    }

    renderTimer();
    refreshButton();
  }, 1000);
}

function startResendWait() {
  clearInterval(resendId);

  resendLeft = RESEND_WAIT;
  resendBtn.disabled = true;
  resendWait.textContent = `(${resendLeft}s)`;

  resendId = setInterval(() => {
    resendLeft--;

    if (resendLeft <= 0) {
      clearInterval(resendId);
      resendBtn.disabled = verified || busy || !hasPendingFlow();
      resendWait.textContent = "";
    } else {
      resendWait.textContent = `(${resendLeft}s)`;
    }
  }, 1000);
}

function clearBoxes() {
  boxes.forEach((box) => {
    box.value = "";
  });

  if (boxes.length) {
    boxes[0].focus();
  }

  refreshButton();
}

function fillBoxes(value) {
  const digits = value.replace(/\D/g, "").slice(0, boxes.length);

  boxes.forEach((box, index) => {
    box.value = digits[index] || "";
  });

  boxes[Math.min(digits.length, boxes.length - 1)].focus();
  refreshButton();
}

// OTP input, including autofill and paste.
boxes.forEach((box, index) => {
  box.addEventListener("input", () => {
    const digits = box.value.replace(/\D/g, "");

    if (digits.length > 1) {
      fillBoxes(digits);
    } else {
      box.value = digits;

      if (digits && index < boxes.length - 1) {
        boxes[index + 1].focus();
      }
    }

    clearError();
    refreshButton();
  });

  box.addEventListener("keydown", (event) => {
    if (event.key === "Backspace" && box.value === "" && index > 0) {
      boxes[index - 1].focus();
      boxes[index - 1].value = "";
      refreshButton();
    }

    if (event.key === "ArrowLeft" && index > 0) {
      boxes[index - 1].focus();
    }

    if (event.key === "ArrowRight" && index < boxes.length - 1) {
      boxes[index + 1].focus();
    }
  });

  box.addEventListener("paste", (event) => {
    event.preventDefault();
    fillBoxes(event.clipboardData.getData("text"));
    clearError();
  });

  box.addEventListener("focus", () => {
    box.select();
  });
});

// Verify email through the backend.
form.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!hasPendingFlow() || busy || verified || secondsLeft <= 0) return;

  const code = getCode();

  if (!/^\d{6}$/.test(code)) {
    showError("Enter all six digits.");
    return;
  }

  busy = true;
  verifyBtn.disabled = true;
  verifyBtn.textContent = "Verifying...";
  clearError();

  try {
    const response = await fetch(`${API_URL}${loginFlow ? "/api/auth/verify-login" : "/api/auth/verify-email"}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-device-id": getDeviceId(),
      },
      body: JSON.stringify(loginFlow ? { email, challengeId: loginChallenge, code } : { email, code }),
    });

    const data = await response.json();

    if (!response.ok) {
      showError(data.error || "Verification failed. Please try again.");
      clearBoxes();
      return;
    }

    if (loginFlow) {
      if (!data.token) {
        showError("The code was accepted, but the server sent no sign-in session. The login route needs checking.");
        return;
      }
      sessionStorage.setItem("authToken", data.token);
      sessionStorage.setItem("authUser", JSON.stringify(data.user || {}));
      ["pendingEmail", "pendingLoginChallenge", "verificationNotice"].forEach((key) => sessionStorage.removeItem(key));
      window.location.href = "dashboard.html";
      return;
    }

    verified = true;

    clearInterval(timerId);
    clearInterval(resendId);

    setBoxesDisabled(true);
    resendBtn.disabled = true;
    verifyBtn.disabled = true;

    timerEl.textContent = "";
    resendWait.textContent = "";
    doneEl.textContent =
      data.message || "Email verified successfully.";

    sessionStorage.removeItem("pendingEmail");
    sessionStorage.removeItem("verificationNotice");
  } catch (error) {
    showError("Could not reach the server. Please try again.");
  } finally {
    busy = false;
    verifyBtn.textContent = "Verify";
    refreshButton();

    if (verified) {
      verifyBtn.disabled = true;
    }
  }
});

// Request another verification email.
resendBtn.addEventListener("click", async () => {
  if (!hasPendingFlow() || busy || verified || resendLeft > 0) return;

  busy = true;
  resendBtn.disabled = true;
  verifyBtn.disabled = true;
  clearError();

  try {
    const response = await fetch(
      `${API_URL}${loginFlow ? "/api/auth/resend-login-code" : "/api/auth/resend-verification"}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-device-id": getDeviceId(),
        },
        body: JSON.stringify(loginFlow ? { email, challengeId: loginChallenge } : { email }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      showError(data.error || "Unable to request another code.");
      return;
    }

    if (loginFlow && data.challengeId) {
      loginChallenge = data.challengeId;
      sessionStorage.setItem("pendingLoginChallenge", loginChallenge);
    }

    clearBoxes();
    startTimer();
    startResendWait();

    doneEl.textContent =
      data.message ||
      "If your account is eligible, a new verification email will be sent.";
  } catch (error) {
    showError("Could not reach the server. Please try again.");
  } finally {
    busy = false;
    resendBtn.disabled = !hasPendingFlow() || verified || resendLeft > 0;
    refreshButton();
  }
});

// Initial page setup.
if (hasPendingFlow()) {
  startTimer();
  startResendWait();

  if (boxes.length) {
    boxes[0].focus();
  }
}

refreshButton();
