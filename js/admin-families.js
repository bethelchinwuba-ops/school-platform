import { initPortal, el, initials, toast } from "/js/portal.js";
import { createFamilyLinkCode, getFamilyAccessRecords } from "/js/store.js";

initPortal();

const body = document.getElementById("family-access-body");
const search = document.getElementById("family-search");
let records = [];

function render() {
  const query = search.value.trim().toLowerCase();
  const visible = records.filter((record) =>
    `${record.fullName} ${record.regNo} ${record.className} ${record.guardianName} ${record.guardianPhone}`.toLowerCase().includes(query)
  );
  document.getElementById("family-student-count").textContent = String(records.length);
  document.getElementById("family-code-count").textContent = String(records.filter((record) => record.familyCode && record.status === "Active").length);
  document.getElementById("family-linked-count").textContent = String(records.reduce((total, record) => total + record.linkedAccounts, 0));
  document.getElementById("family-list-summary").textContent = `${visible.length} of ${records.length} student records`;
  body.replaceChildren();

  if (!visible.length) {
    const row = el("tr");
    const cell = el("td", "table-empty", records.length ? "No students match your search." : "Add students before creating family access codes.");
    cell.colSpan = 6;
    row.append(cell);
    body.append(row);
    return;
  }

  visible.forEach((record) => {
    const row = el("tr");
    const student = el("td");
    const identity = el("div", "student-person");
    identity.append(el("span", "student-avatar", initials(record.fullName)));
    const name = el("span");
    name.append(el("strong", "", record.fullName), el("small", "", record.regNo));
    identity.append(name);
    student.append(identity);

    const guardian = el("td", "family-guardian");
    guardian.append(el("strong", "", record.guardianName), el("small", "", record.guardianPhone));

    const codeCell = el("td");
    if (record.familyCode) {
      const code = el("code", "family-code", record.familyCode);
      codeCell.append(code);
      if (record.status !== "Active") codeCell.append(el("small", "family-code-note", "Unavailable while student is inactive"));
    } else {
      codeCell.append(el("span", "family-code-empty", "No code created"));
    }

    const actions = el("td");
    const group = el("div", "family-access-actions");
    const create = el("button", "btn btn--ghost family-code-button", record.familyCode ? "Replace code" : "Create code");
    create.type = "button";
    create.disabled = record.status !== "Active";
    create.setAttribute("aria-label", `${record.familyCode ? "Replace" : "Create"} family code for ${record.fullName}`);
    create.addEventListener("click", async () => {
      create.disabled = true;
      const replacing = Boolean(record.familyCode);
      try {
        await createFamilyLinkCode(record.id, replacing);
        await load();
        toast(replacing ? "Old code replaced. Share the new code with the family." : "Family link code created.");
      } catch (error) {
        document.getElementById("families-error").textContent = error.message || "Could not create this family code.";
        document.getElementById("families-error").hidden = false;
        create.disabled = false;
      }
    });
    group.append(create);
    if (record.familyCode) {
      const copy = el("button", "family-code-copy", "Copy");
      copy.type = "button";
      copy.setAttribute("aria-label", `Copy family code for ${record.fullName}`);
      copy.disabled = record.status !== "Active";
      copy.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(record.familyCode);
          toast("Family link code copied.");
        } catch (error) {
          toast(`Family code: ${record.familyCode}`);
        }
      });
      group.append(copy);
    }
    actions.append(group);

    const status = el("span", `badge ${record.status === "Active" ? "badge--ok" : "badge--warn"}`, record.status);
    const studentCell = el("td");
    studentCell.append(student, status);
    row.append(studentCell, el("td", "", record.className || "—"), guardian, el("td", "", String(record.linkedAccounts)), codeCell, actions);
    body.append(row);
  });
}

async function load() {
  document.getElementById("families-error").hidden = true;
  records = await getFamilyAccessRecords();
  render();
}

search.addEventListener("input", render);
load().catch(() => {
  document.getElementById("families-error").textContent = "Could not load family access records. Please refresh the page.";
  document.getElementById("families-error").hidden = false;
});
