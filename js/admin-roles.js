import { initPortal, el, toast } from "/js/portal.js";
import { createAdminInvitation, getAdminInvitations, revokeAdminInvitation, getPlatformSecurity } from "/js/store.js";

initPortal();

const form = document.getElementById("admin-invite-form");
const body = document.getElementById("admin-invitations-body");
const note = document.getElementById("admin-invite-note");
const emailInput = document.getElementById("admin-invite-email");
const titleSelect = document.getElementById("admin-invite-title");
let currentInvite = null;
let inviteExpiryDays = 7;

function createdDate(value) {
  return new Date(value).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" });
}

async function loadInvitations() {
  const invitations = await getAdminInvitations();
  body.replaceChildren();
  document.getElementById("admin-invite-summary").textContent = `${invitations.length} invitation${invitations.length === 1 ? "" : "s"} created`;
  if (!invitations.length) {
    const row = el("tr");
    const cell = el("td", "table-empty", "No admin invitations yet.");
    cell.colSpan = 5;
    row.append(cell);
    body.append(row);
    return;
  }
  invitations.forEach((invitation) => {
    const statusClass = invitation.status === "Accepted" ? "badge--ok" : invitation.status === "Pending" ? "badge--warn" : "";
    const status = el("span", `badge ${statusClass}`, invitation.status);
    const actionCell = el("td");
    if (invitation.status === "Pending") {
      const revoke = el("button", "notice-remove", "Revoke");
      revoke.type = "button";
      revoke.addEventListener("click", async () => {
        if (!window.confirm(`Revoke the invitation for ${invitation.email}?`)) return;
        await revokeAdminInvitation(invitation.id);
        await loadInvitations();
        toast("Invitation revoked.");
      });
      actionCell.append(revoke);
    } else if (invitation.fullName) {
      actionCell.textContent = invitation.fullName;
    } else {
      actionCell.textContent = "—";
    }
    const row = el("tr");
    const statusCell = el("td");
    statusCell.append(status);
    row.append(el("td", "", invitation.email), el("td", "", invitation.title), statusCell, el("td", "", createdDate(invitation.createdAt)), actionCell);
    body.append(row);
  });
}

getPlatformSecurity().then(({ settings }) => {
  inviteExpiryDays = Number(settings.invitationExpiryDays) || 7;
  document.getElementById("invite-expiry-note").textContent = `Only the invited email can accept this link. It expires in ${inviteExpiryDays} day${inviteExpiryDays === 1 ? "" : "s"}.`;
}).catch(() => {});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = emailInput.value.trim().toLowerCase();
  const title = titleSelect.value;
  document.getElementById("admin-invite-email-error").textContent = "";
  document.getElementById("admin-invite-title-error").textContent = "";
  note.textContent = "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) document.getElementById("admin-invite-email-error").textContent = "Enter a valid email address.";
  if (!title) document.getElementById("admin-invite-title-error").textContent = "Choose the admin role to assign.";
  if (!email || !title || document.querySelector("#admin-invite-form .field__error:not(:empty)")) return;

  const button = document.getElementById("create-admin-invite");
  button.disabled = true;
  button.textContent = "Creating…";
  try {
    currentInvite = await createAdminInvitation({ email, title });
    const live = Boolean(sessionStorage.getItem("authToken"));
    const link = `${window.location.origin}/accept-admin-invite.html?token=${encodeURIComponent(currentInvite.token)}`;
    document.getElementById("created-invite-link").value = link;
    const subject = encodeURIComponent(`School admin invitation · ${title}`);
    const message = encodeURIComponent(`You have been invited to join the school as ${title}. Accept your invitation here:\n\n${link}\n\nThis invitation expires in ${inviteExpiryDays} day${inviteExpiryDays === 1 ? "" : "s"}.`);
    document.getElementById("email-admin-invite").href = `mailto:${encodeURIComponent(email)}?subject=${subject}&body=${message}`;
    document.getElementById("invite-link-panel").hidden = false;
    form.reset();
    note.textContent = !live
      ? "Invitation created. Share it only with the invited email address."
      : currentInvite.emailSent
        ? "The invitation email was sent. You can also share this private link with the invited person."
        : "The invitation is saved, but email delivery is not configured. Copy the private link or open your email app to send it.";
    await loadInvitations();
  } catch (error) {
    note.textContent = error.message || "Could not create this invitation.";
  } finally {
    button.disabled = false;
    button.textContent = "Create invitation";
  }
});

document.getElementById("copy-admin-invite").addEventListener("click", async () => {
  if (!currentInvite) return;
  try {
    await navigator.clipboard.writeText(document.getElementById("created-invite-link").value);
    toast("Invitation link copied.");
  } catch (error) {
    document.getElementById("created-invite-link").select();
    toast("Select and copy the invitation link.");
  }
});

loadInvitations().catch(() => { note.textContent = "Could not load admin invitations."; });
