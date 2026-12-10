const form = document.getElementById("change-password-form");
const passwordInput = document.getElementById("password");
const confirmInput = document.getElementById("confirm-password");
const submitBtn = document.getElementById("submit");
const note = document.getElementById("form-note");
const API_URL = window.SCHOOL_API_BASE_URL || window.location.origin;
const token = sessionStorage.getItem("authToken");

if (!token) window.location.replace("/signin.html");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  note.textContent = "";
  const password = passwordInput.value;
  const confirmation = confirmInput.value;
  const passwordError = password.length < 8 || password.length > 128
    ? "Use a password between 8 and 128 characters."
    : "";
  const confirmationError = password !== confirmation ? "The passwords do not match." : "";
  document.getElementById("password-error").textContent = passwordError;
  document.getElementById("confirm-error").textContent = confirmationError;
  if (passwordError || confirmationError) return;

  submitBtn.disabled = true;
  submitBtn.textContent = "Saving…";
  try {
    const response = await fetch(`${API_URL}/api/auth/password/change`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ password }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not update your password.");

    const user = JSON.parse(sessionStorage.getItem("authUser") || "{}");
    user.mustChangePassword = false;
    sessionStorage.setItem("authUser", JSON.stringify(user));
    window.location.replace("/dashboard.html");
  } catch (error) {
    note.textContent = error.message || "Could not reach the server. Please try again.";
    submitBtn.disabled = false;
    submitBtn.textContent = "Save new password";
  }
});
