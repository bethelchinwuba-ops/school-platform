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

const CODE_LIFETIME = 5 * 60; // seconds before the code expires
const RESEND_WAIT = 30;       // seconds between resends
const MAX_TRIES = 5;          // wrong tries before locking

let code = "";
let tries = 0;
let locked = false;
let secondsLeft = 0;
let resendLeft = 0;
let timerId = null;
let resendId = null;

// Show the email partly hidden: b***@gmail.com
const email = sessionStorage.getItem("pendingEmail");
if (email) {
  const parts = email.split("@");
  document.getElementById("email-masked").textContent = parts[0].charAt(0) + "***@" + parts[1];
}

// DEMO ONLY: the real server will make and email the code
function newCode() {
  code = String(Math.floor(100000 + Math.random() * 900000));
  demoEl.textContent = "Demo mode: no email is sent yet. Your code is " + code + ". The real server will email it.";
}

function getCode() {
  return boxes.map(function (box) { return box.value; }).join("");
}

function setBoxesDisabled(flag) {
  boxes.forEach(function (box) { box.disabled = flag; });
}

function refreshButton() {
  verifyBtn.disabled = locked || secondsLeft <= 0 || getCode().length < boxes.length;
}

function clearError() {
  errorEl.textContent = "";
  otpWrap.classList.remove("otp--error");
}

// Countdown
function renderTimer() {
  const m = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const s = String(secondsLeft % 60).padStart(2, "0");
  timerEl.textContent = "Code expires in " + m + ":" + s;
}

function startTimer() {
  clearInterval(timerId);
  secondsLeft = CODE_LIFETIME;
  renderTimer();

  timerId = setInterval(function () {
    secondsLeft--;
    renderTimer();
    if (secondsLeft <= 0) {
      clearInterval(timerId);
      timerEl.textContent = "Code expired. Please request a new one.";
      setBoxesDisabled(true);
      resendBtn.disabled = false;
      resendWait.textContent = "";
      refreshButton();
    }
  }, 1000);
}

// Resend wait
function startResendWait() {
  clearInterval(resendId);
  resendLeft = RESEND_WAIT;
  resendBtn.disabled = true;
  resendWait.textContent = "(" + resendLeft + "s)";

  resendId = setInterval(function () {
    resendLeft--;
    if (resendLeft <= 0) {
      clearInterval(resendId);
      resendBtn.disabled = false;
      resendWait.textContent = "";
    } else {
      resendWait.textContent = "(" + resendLeft + "s)";
    }
  }, 1000);
}

// The six boxes
boxes.forEach(function (box, i) {
  box.addEventListener("input", function () {
    box.value = box.value.replace(/\D/g, "").slice(-1); // digits only
    if (box.value && i < boxes.length - 1) {
      boxes[i + 1].focus();
    }
    clearError();
    refreshButton();
  });

  box.addEventListener("keydown", function (event) {
    if (event.key === "Backspace" && box.value === "" && i > 0) {
      boxes[i - 1].focus();
      boxes[i - 1].value = "";
      refreshButton();
    }
    if (event.key === "ArrowLeft" && i > 0) boxes[i - 1].focus();
    if (event.key === "ArrowRight" && i < boxes.length - 1) boxes[i + 1].focus();
  });

  box.addEventListener("paste", function (event) {
    event.preventDefault();
    const text = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, boxes.length);
    text.split("").forEach(function (digit, k) {
      boxes[k].value = digit;
    });
    boxes[Math.min(text.length, boxes.length - 1)].focus();
    clearError();
    refreshButton();
  });

  box.addEventListener("focus", function () {
    box.select();
  });
});

// Too many wrong tries
function lockPage() {
  locked = true;
  clearInterval(timerId);
  clearInterval(resendId);
  setBoxesDisabled(true);
  resendBtn.disabled = true;
  resendWait.textContent = "";
  timerEl.textContent = "Locked for security.";
  errorEl.textContent = "Too many wrong tries. Please try again later.";
  refreshButton();
}

// Correct code
function showSuccess() {
  clearInterval(timerId);
  clearInterval(resendId);
  setBoxesDisabled(true);
  resendBtn.disabled = true;
  resendWait.textContent = "";
  verifyBtn.disabled = true;
  clearError();
  otpWrap.classList.add("otp--success");
  timerEl.textContent = "";
  doneEl.textContent = "Email verified ✓ Next: set your school's location (coming soon).";
}

// Submit
form.addEventListener("submit", function (event) {
  event.preventDefault();
  if (locked || secondsLeft <= 0) return;

  const entered = getCode();
  if (entered.length < boxes.length) return;

  if (entered === code) {
    showSuccess();
    return;
  }

  tries++;
  const left = MAX_TRIES - tries;

  // Restart the shake animation
  otpWrap.classList.remove("otp--error");
  setTimeout(function () { otpWrap.classList.add("otp--error"); }, 10);

  boxes.forEach(function (box) { box.value = ""; });
  boxes[0].focus();

  if (left <= 0) {
    lockPage();
  } else {
    errorEl.textContent = "That code is not correct. " + left + (left === 1 ? " try left." : " tries left.");
    refreshButton();
  }
});

// Resend
resendBtn.addEventListener("click", function () {
  if (locked) return;
  newCode();
  boxes.forEach(function (box) {
    box.value = "";
    box.disabled = false;
  });
  clearError();
  startTimer();
  startResendWait();
  boxes[0].focus();
  refreshButton();
});

// Start
newCode();
startTimer();
startResendWait();
boxes[0].focus();
refreshButton();