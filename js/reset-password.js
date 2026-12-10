const form = document.getElementById("reset-form");
const passwordInput = document.getElementById("password");
const confirmInput = document.getElementById("confirm-password");
const submitBtn = document.getElementById("submit");
const note = document.getElementById("form-note");
const token = new URLSearchParams(window.location.search).get("token") || "";

const isLocalHost = ["localhost", "127.0.0.1"].includes(window.location.hostname);
const API_URL = isLocalHost
  ? (window.location.port === "5000" ? window.location.origin : "http://127.0.0.1:5000")
  : "https://school-platform-backend-05mb.onrender.com";

if (!token) {
  note.textContent = "This password reset link is missing or invalid. Request a new link.";
  submitBtn.disabled = true;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  note.textContent = "";
  note.classList.remove("form-note--success");

  const password = passwordInput.value;
  const confirmPassword = confirmInput.value;
  const passwordError = password.length < 8 || password.length > 128
    ? "Password must contain 8 to 128 characters."
    : "";
  const confirmError = password && confirmPassword !== password
    ? "The passwords do not match."
    : "";
  document.getElementById("password-error").textContent = passwordError;
  document.getElementById("confirm-error").textContent = confirmError;
  passwordInput.closest(".field").classList.toggle("field--invalid", Boolean(passwordError));
  confirmInput.closest(".field").classList.toggle("field--invalid", Boolean(confirmError));
  if (passwordError || confirmError || !token) return;

  submitBtn.classList.add("loading");
  submitBtn.disabled = true;

  try {
    const response = await fetch(`${API_URL}/api/auth/password-reset/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.error || data.message || "This reset link is invalid or expired. Request a new one.");
    }

    form.reset();
    passwordInput.disabled = true;
    confirmInput.disabled = true;
    submitBtn.textContent = "Password updated";
    note.textContent = data.message || "Your password has been updated. You can now sign in.";
    note.classList.add("form-note--success");
    document.getElementById("signin-link").hidden = false;
    history.replaceState(null, "", window.location.pathname);
  } catch (error) {
    note.textContent = error instanceof TypeError
      ? "Could not reach the server. Please try again."
      : error.message || "We could not update your password. Please try again.";
    submitBtn.disabled = false;
  } finally {
    submitBtn.classList.remove("loading");
  }
});
