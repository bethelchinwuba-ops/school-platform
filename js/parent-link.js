const token = sessionStorage.getItem("authToken");
const authUser = JSON.parse(sessionStorage.getItem("authUser") || "{}");
const form = document.getElementById("parent-link-form");
const API_URL = window.SCHOOL_API_BASE_URL || window.location.origin;
const input = document.getElementById("family-code");
const note = document.getElementById("parent-link-error");
const button = document.getElementById("link-child");

if (!token) window.location.replace("/signin.html");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  note.textContent = "";
  button.disabled = true;
  button.textContent = "Checking code…";
  try {
    const response = await fetch(`${API_URL}/api/parent/children`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        code: input.value.trim().toUpperCase(),
        parentName: document.getElementById("parent-name").value.trim(),
      }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || "Could not link this child.");
    const sessionResponse = await fetch(`${API_URL}/api/auth/session`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const sessionPayload = await sessionResponse.json().catch(() => ({}));
    if (!sessionResponse.ok) throw new Error("Your sign-in session expired. Please sign in again.");
    sessionStorage.setItem("authUser", JSON.stringify({
      ...authUser,
      ...(sessionPayload.user || {}),
      memberships: sessionPayload.memberships || [],
    }));
    window.location.replace("/parent/dashboard.html");
  } catch (error) {
    note.textContent = error.message || "Could not link this child.";
    button.disabled = false;
    button.textContent = "Link child";
  }
});
