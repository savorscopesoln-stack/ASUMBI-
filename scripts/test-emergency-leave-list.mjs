// Emergency leave list (health-desk logic) — static wiring checks.
// Rules: health-records (sick-bay) accounts keep the list in Sick Bay > Health records;
// only listed students see the auto-approved Emergency option in their student account;
// everyone else keeps the normal leave types; the Leave-out page no longer manages the list.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const frontRoot = path.join(here, "..");
const backRoot = path.join(frontRoot, "..", "backend");
const readF = (rel) => fs.readFileSync(path.join(frontRoot, rel), "utf8");
const readB = (rel) => fs.readFileSync(path.join(backRoot, rel), "utf8");

let pass = 0;
const results = [];
function check(label, cond) {
  results.push([label, !!cond]);
  if (cond) pass++;
}

const routes = readB("routes/leaveOutRoutes.js");
check("backend: healthDesk guard = canSickBay", routes.includes("canSickBay(req.user)"));
check("backend: list GET/POST/DELETE use healthDesk", routes.includes('"/auto-approve-list", healthDesk') && routes.includes('"/auto-approve-list/:studentId", healthDesk'));
check("backend: emergency refused for non-listed students", routes.includes('type === "emergency" && !onEmergencyList'));
check("backend: eligibility endpoint for the student account", routes.includes('"/emergency-eligibility"'));
check("backend: Sub-Admin 2 role guard gone", !routes.includes('authorize("sub_admin_2", "admin")'));

const sick = readF("src/pages/care/SickBay.jsx");
check("sick bay: emergency list panel present", sick.includes("Emergency leave auto-approve list"));
check("sick bay: add/remove call the list endpoints", sick.includes('API.post("/leave-outs/auto-approve-list"') && sick.includes("auto-approve-list/${studentId}"));
check("sick bay: listed students badged in health records", sick.includes("Emergency auto-approve"));
check("sick bay: panel rendered in the Health records tab", sick.includes("<EmergencyList notify={notify}"));

const student = readF("src/pages/Student/StudentLeaveOut.jsx");
check("student: asks server for emergency eligibility", student.includes("/leave-outs/emergency-eligibility"));
check("student: emergency hidden unless listed", student.includes('t.value !== "emergency"'));
check("student: special auto-approved emergency option labelled", student.includes("Emergency leave (auto-approved)"));
check("student: issued box announces auto-approval", student.includes("Emergency leave auto-approved"));

const adminPage = readF("src/pages/LeaveOut.jsx");
check("leave-out page: management UI removed", !adminPage.includes("canManageAutoApprove") && !adminPage.includes("openAutoApproveModal"));
check("leave-out page: no list endpoint calls left", !adminPage.includes('"/leave-outs/auto-approve-list"'));
check("leave-out page: Auto-approved badge kept", adminPage.includes("subadmin2_auto_approved"));

const guide = readF("src/guides/guides.js");
check("guide: points to the health desk list in Sick Bay", guide.includes('go: "/sick-bay"') && guide.includes("health desk (Sick bay"));

for (const [label, ok] of results) console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
console.log(`\n${pass}/${results.length} passed`);
process.exit(pass === results.length ? 0 : 1);
