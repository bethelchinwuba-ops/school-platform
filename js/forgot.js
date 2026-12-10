const form = document.getElementById("forgot-form");
const emailInput = document.getElementById("email");
const errorEl = document.getElementById("email-error");
const submitBtn = document.getElementById("submit");
const note = document.getElementById("form-note");

const isLocalHost = ["localhost", "127.0.0.1"].includes(window.location.hostname);
const API_URL = isLocalHost
  ? (window.location.port === "5000" ? window.location.origin : "http://127.0.0.1:5000")
  : "https://school-platform-backend-05mb.onrender.com";

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  note.textContent = "";
  note.classList.remove("form-note--success");

  const email = emailInput.value.trim().toLowerCase();
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  errorEl.textContent = valid ? "" : "Enter a valid email address.";
  emailInput.closest(".field").classList.toggle("field--invalid", !valid);
  if (!valid) return;

  submitBtn.classList.add("loading");
  submitBtn.disabled = true;

  try {
    const response = await fetch(`${API_URL}/api/auth/password-reset/request`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.error || data.message || "We could not start the password reset. Please try again.");
    }

    note.textContent = data.message || "If an account exists for that email, a password reset link has been sent.";
    note.classList.add("form-note--success");
  } catch (error) {
    note.textContent = error instanceof TypeError
      ? "Could not reach the server. Please try again."
      : error.message || "We could not start the password reset. Please try again.";
  } finally {
    submitBtn.classList.remove("loading");
    submitBtn.disabled = false;
  }
});
