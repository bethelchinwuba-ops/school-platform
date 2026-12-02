
const API_URL = "http://127.0.0.1:5000";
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
const demoEl = document.getElementById("demo");
const emailMasked = document.getElementById("email-masked");

const email = sessionStorage.getItem("pendingEmail");
const verificationNotice = sessionStorage.getItem("verificationNotice");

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

if (email) {
  emailMasked.textContent = maskEmail(email);
} else {
  errorEl.textContent = "No pending email found. Please register again.";
  verifyBtn.disabled = true;
  resendBtn.disabled = true;
  setBoxesDisabled(true);
}

if (verificationNotice) {
  doneEl.textContent =
    "Your account was created, but the first verification email could not be sent. Wait for the resend option and request another code.";
  sessionStorage.removeItem("verificationNotice");
}

if (demoEl) {
  demoEl.textContent = "";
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
    !email ||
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
      resendBtn.disabled = verified || busy;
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

  if (!email || busy || verified || secondsLeft <= 0) return;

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
    const response = await fetch(`${API_URL}/api/auth/verify-email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, code }),
    });

    const data = await response.json();

    if (!response.ok) {
      showError(data.error || "Verification failed. Please try again.");
      clearBoxes();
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
  if (!email || busy || verified || resendLeft > 0) return;

  busy = true;
  resendBtn.disabled = true;
  verifyBtn.disabled = true;
  clearError();

  try {
    const response = await fetch(
      `${API_URL}/api/auth/resend-verification`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      showError(data.error || "Unable to request another code.");
      return;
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
    resendBtn.disabled = verified || resendLeft > 0;
    refreshButton();
  }
});

// Initial page setup.
if (email) {
  startTimer();
  startResendWait();

  if (boxes.length) {
    boxes[0].focus();
  }
}

refreshButton();
