import { initPortal, el, toast } from "/js/portal.js";
import { getAdminChangeRequests, reviewAdminChangeRequest } from "/js/store.js";

initPortal();
const rows = document.getElementById("request-rows");
const queryInput = document.getElementById("request-search");
const statusFilter = document.getElementById("request-status");
const dialog = document.getElementById("request-dialog");
const form = document.getElementById("request-review-form");
let requests = [];
let selectedRequest = null;

function dateLabel(value) {
  return new Date(value).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" });
}

function render() {
  const query = queryInput.value.trim().toLowerCase();
  const status = statusFilter.value;
  const visible = requests.filter((item) =>
    `${item.title} ${item.detail} ${item.studentName} ${item.submittedBy}`.toLowerCase().includes(query) && (!status || item.status === status)
  );
  document.getElementById("request-total").textContent = String(requests.length);
  document.getElementById("request-pending").textContent = String(requests.filter((item) => item.status === "Pending").length);
  document.getElementById("request-approved").textContent = String(requests.filter((item) => item.status === "Approved").length);
  document.getElementById("request-declined").textContent = String(requests.filter((item) => item.status === "Declined").length);
  document.getElementById("request-summary").textContent = `${visible.length} of ${requests.length} requests`;
  rows.replaceChildren();
  if (!visible.length) {
    const row = el("tr"); const cell = el("td", "table-empty", requests.length ? "No requests match those filters." : "There are no change requests yet.");
    cell.colSpan = 6; row.append(cell); rows.append(row); return;
  }
  visible.forEach((item) => {
    const row = el("tr");
    const requestCell = el("td", "request-title-cell");
    requestCell.append(el("strong", "", item.title), el("small", "", item.category || "Student record"));
    const badge = el("span", `results-badge ${item.status === "Pending" ? "results-badge--pending" : "results-badge--published"}`, item.status);
    const statusCell = el("td"); statusCell.append(badge);
    const actionCell = el("td");
    if (item.status === "Pending") {
      const button = el("button", "results-view-button", "Review"); button.type = "button";
      button.addEventListener("click", () => openReview(item)); actionCell.append(button);
    } else actionCell.textContent = item.reviewedAt ? dateLabel(item.reviewedAt) : "—";
    row.append(requestCell, el("td", "", item.studentName || "—"), el("td", "", item.submittedBy || "—"), el("td", "", dateLabel(item.createdAt)), statusCell, actionCell);
    rows.append(row);
  });
}

function openReview(item) {
  selectedRequest = item;
  document.getElementById("request-dialog-title").textContent = item.title;
  document.getElementById("request-dialog-caption").textContent = `${item.studentName || "Student record"} · ${item.category || "Change request"}`;
  const detail = document.getElementById("request-detail");
  detail.replaceChildren(el("p", "", item.detail), el("small", "", `Submitted by ${item.submittedBy || "Family account"} · ${dateLabel(item.createdAt)}`));
  document.getElementById("request-review-note").value = "";
  document.getElementById("request-review-error").textContent = "";
  dialog.showModal();
}

async function decide(decision) {
  if (!selectedRequest) return;
  try {
    await reviewAdminChangeRequest(selectedRequest.id, decision, document.getElementById("request-review-note").value);
    dialog.close();
    await loadRequests();
    toast(`Request ${decision.toLowerCase()}.`);
  } catch (error) {
    document.getElementById("request-review-error").textContent = error.message || "Could not update this request.";
  }
}

async function loadRequests() {
  try { requests = await getAdminChangeRequests(); render(); }
  catch { document.getElementById("request-error").hidden = false; }
}

queryInput.addEventListener("input", render);
statusFilter.addEventListener("change", render);
form.addEventListener("submit", (event) => { event.preventDefault(); decide("Approved"); });
document.getElementById("decline-request").addEventListener("click", () => decide("Declined"));
document.getElementById("close-request").addEventListener("click", () => dialog.close());
document.getElementById("cancel-request").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
loadRequests();
