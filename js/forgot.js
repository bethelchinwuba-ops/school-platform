const form = document.getElementById("forgot-form");
const emailInput = document.getElementById("email");
const errorEl = document.getElementById("email-error");
const submitBtn = document.getElementById("submit");
const note = document.getElementById("form-note");

form.addEventListener("submit", function (event) {
  event.preventDefault();

  const email = emailInput.value.trim();
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  if (!valid) {
    errorEl.textContent = "Enter a valid email address.";
    emailInput.closest(".field").classList.add("field--invalid");
    return;
  }

  errorEl.textContent = "";
  emailInput.closest(".field").classList.remove("field--invalid");
  submitBtn.classList.add("loading");
  submitBtn.disabled = true;

  // Remember the email and why we are verifying it
  sessionStorage.setItem("pendingEmail", email);
  sessionStorage.setItem("otpPurpose", "reset");

  // The same message whether or not an account exists (see the note below)
  note.textContent = "If an account exists for that email, we have sent a 6-digit code.";

  setTimeout(function () {
    window.location.href = "verify.html";
  }, 1500);
});

window.addEventListener("pageshow", function () {
  submitBtn.classList.remove("loading");
  submitBtn.disabled = false;
});