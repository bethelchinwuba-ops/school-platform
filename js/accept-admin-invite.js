import { acceptAdminInvitation, getAdminInvitationByToken } from "/js/store.js";

const params = new URLSearchParams(window.location.search);
const token = params.get("token") || "";
const form = document.getElementById("accept-admin-form");
const button = document.getElementById("accept-invite-button");
let invitation = null;

async function loadInvitation() {
  invitation = await getAdminInvitationByToken(token);
  if (!invitation) {
    document.getElementById("invite-title").textContent = "Invitation unavailable";
    document.getElementById("invite-caption").textContent = "This link may have expired or already been used. Ask your school admin for a new invitation.";
    document.getElementById("invite-form-note").textContent = "No changes were made.";
    return;
  }
  document.getElementById("invite-title").textContent = `Join as ${invitation.title}`;
  document.getElementById("invite-email").textContent = invitation.email;
  button.disabled = false;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const fullName = document.getElementById("invite-full-name").value.trim();
  const nameError = document.getElementById("invite-name-error");
  const note = document.getElementById("invite-form-note");
  if (!invitation || fullName.length < 3) {
    nameError.textContent = "Enter your full name.";
    return;
  }
  nameError.textContent = "";
  button.disabled = true;
  button.textContent = "Accepting…";
  try {
    if (invitation.source !== "live") throw new Error("This invitation is unavailable. Ask your school admin to create a new one.");
    await acceptAdminInvitation(token, fullName, true);
    note.textContent = "Invitation accepted. Sign in with your email to receive a verification code.";
    window.location.replace("/signin.html?invited=1");
  } catch (error) {
    note.textContent = error.message || "Could not accept this invitation.";
    button.disabled = false;
    button.textContent = "Accept invitation";
  }
});

loadInvitation().catch(() => {
  document.getElementById("invite-title").textContent = "Could not load invitation";
  document.getElementById("invite-caption").textContent = "Please ask your school admin for a new invitation link.";
});
