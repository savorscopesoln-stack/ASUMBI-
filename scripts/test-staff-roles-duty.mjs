// Premade staff accounts + teacher-held roles + duty roster — wiring checks.
// Rules: templates carry a suggested preset inside a hard page limit (server-enforced);
// a teacher can hold Kitchen/Gate/TOD Office/Nurse/Counselling on their own login;
// the roster rotates weekly duty teams + senior supervisors and the TOD role
// switches on automatically inside a teacher's roster week.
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
const check = (label, cond) => { results.push([label, !!cond]); if (cond) pass++; };

const tpl = readB("utils/accountTemplates.js");
for (const key of ["kitchen", "gate", "tod_office", "nurse", "counselling", "tod", "custom", "full_admin"]) {
  check(`backend template: ${key}`, tpl.includes(`key: "${key}"`));
}
check("backend: TOD is not a standalone login", tpl.includes('key: "tod"') && /standalone: false/.test(tpl.slice(tpl.indexOf('key: "tod"'), tpl.indexOf('key: "tod"') + 500)));
check("backend: sanitizer intersects with the template limit", tpl.includes("sanitizeForTemplate"));

const reg = readB("routes/register.js");
check("register: stores account_template, enforces limit", reg.includes("account_template") && reg.includes("sanitizeForTemplate"));
const routes = readB("routes/staffRoles.js");
check("routes: teacher-roles + duty roster + me + access edit", ["/teacher-roles", "/duty-roster/generate", '"/me"', "/users/:id/access"].every((s) => routes.includes(s)));
const svc = readB("services/staffRoles/service.js");
check("service: weekly team rotation + senior supervisors", svc.includes("buildRosterPlan") && svc.includes("seniorPool"));
check("service: TOD role derives from the roster week", svc.includes("activeDutyForTeacher") && svc.includes('key: "tod"'));
const auth = readB("routes/auth.js");
check("auth: teacher login/refresh carries secondaryRoles", auth.includes("activeRolesForTeacher") && auth.includes("secondaryRoles"));
check("kitchen+gate desks are page-gated", readB("routes/kitchen.js").includes('requirePage("Kitchen")') && readB("routes/gate.js").includes('requirePage("Gate")'));
check("care: teacher nurse/counsellor overlays honoured", readB("services/care/access.js").includes("hasTeacherRolePage"));
check("schema: new tables + Users.account_template", ["teacher_account_roles", "duty_roster_weeks", "duty_roster_assignments", "account_template"].every((s) => readB("utils/ensureSchema.js").includes(s)));

const perms = readF("src/permissions.js");
check("frontend templates mirror", ["kitchen", "gate", "tod_office", "nurse", "counselling"].every((k) => perms.includes(`key: "${k}"`)));
check("frontend: Duty Roster page key", perms.includes('key: "Duty Roster"'));
const regPage = readF("src/pages/RegistrationPage.jsx");
check("registration: premade picker + teacher-role mode", regPage.includes("Premade account type") && regPage.includes("Add role to a teacher") && regPage.includes("/staff-roles/teacher-roles"));
check("registration: page limit disables out-of-template pages", regPage.includes("allowedPages.includes(p.key)"));
const users = readF("src/pages/Users.jsx");
check("users: edit page access later", users.includes("Edit pages") && users.includes("/staff-roles/users/"));
const duty = readF("src/pages/DutyRoster.jsx");
check("duty page: generate + weekly teams + supervisors", duty.includes("/staff-roles/duty-roster/generate") && duty.includes("Week supervisors") && duty.includes("Teachers on duty"));
const dash = readF("src/pages/teacher/TeacherDutyDashboard.jsx");
check("teacher TOD dashboard exists", dash.includes("/staff-roles/me") && dash.includes("Students outside now"));
const layout = readF("src/pages/teacher/TeacherLayout.jsx");
check("teacher layout: Added roles section refreshed from server", layout.includes("Added roles") && layout.includes("/staff-roles/me") && layout.includes("/auth/refresh"));
const app = readF("src/App.jsx");
check("routes: duty roster page + teacher role sections", app.includes('page="Duty Roster"') && app.includes('roleKey="tod"') && app.includes('roleKey="tod_office"'));
check("nav: duty roster in staff hub", readF("src/moduleHubs.js").includes('page: "Duty Roster"'));

for (const [label, ok] of results) console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
console.log(`\n${pass}/${results.length} passed`);
process.exit(pass === results.length ? 0 : 1);
