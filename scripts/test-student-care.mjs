// Update 91: student care — Discipline, Counselling (private), Sick bay, kitchen allergies, gate early return,
// parent portal "Conduct & health", the conduct line on the report card.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";

let n = 0;
const t = async (name, fn) => { await fn(); n += 1; console.log("  ✓", name); };
const read = (p) => fs.readFileSync(p, "utf8");
const require = createRequire(import.meta.url);

await t("option lists match the backend services", async () => {
  const opts = await import("../src/components/care/careOptions.js");
  const env = { DB_USER: "x", DB_PASSWORD: "x", DB_SERVER: "localhost", DB_NAME: "x", JWT_SECRET: "abcdefghijklmnopqrstuvwxyz0123456789" };
  Object.assign(process.env, env);
  const D = require("../../backend/services/care/discipline.js");
  const N = require("../../backend/services/care/counselling.js");
  const S = require("../../backend/services/care/sickbay.js");
  assert.deepEqual(opts.CATEGORIES, D.CATEGORIES);
  assert.deepEqual(opts.ACTIONS, D.ACTIONS);
  assert.deepEqual(opts.TOPICS, N.TOPICS);
  assert.deepEqual(opts.OUTCOMES, S.OUTCOMES);
  assert.deepEqual(opts.BLOOD, S.BLOOD);
  assert.equal(opts.MAX_SUSPENSION_DAYS, D.MAX_SUSPENSION_DAYS);
  assert.equal(opts.fmtDay("2026-11-30"), "Mon 30 Nov 2026");
  assert.equal(opts.addDays("2026-11-30", 7), "2026-12-07");
  assert.equal(opts.todayKe(Date.UTC(2026, 10, 30, 21, 30)), "2026-12-01");
});

await t("pages: keys, routes, menus, page-access switches, teacher route", () => {
  const perms = read("src/permissions.js");
  for (const [k, r] of [["Discipline", "/discipline"], ["Counselling", "/counselling"], ["Sick bay", "/sick-bay"]]) {
    assert.ok(perms.includes(`key: "${k}"`) && perms.includes(`route: "${r}"`), k);
    assert.ok(read("src/config/componentAccess.js").includes(`["admin", "${k}",`), k);
    assert.ok(read("src/moduleHubs.js").includes(`page: "${k}", route: "${r}"`), k);
    assert.ok(read("src/App.jsx").includes(`path="${r}"`) && read("src/App.jsx").includes(`page="${k}"`), k);
  }
  assert.ok(read("src/App.jsx").includes('<Route path="discipline" element={<TeacherDiscipline />} />'));
  assert.ok(read("src/moduleHubs.js").includes('path: "/teacher/discipline"'));
  assert.ok(read("src/pages/teacher/TeacherLayout.jsx").includes('path: "/teacher/discipline"'));
  assert.ok(read("src/config/componentAccess.js").includes('["teacher", "/teacher/discipline",'));
});

await t("discipline: record, decide (office only), suspension sends home, SMS, refer; conduct tab", () => {
  const d = read("src/components/care/DisciplineDesk.jsx");
  assert.ok(d.includes('API.post("/care/incidents"'));
  assert.ok(d.includes("API.put(`/care/incidents/${row.id}/action`"));
  assert.ok(d.includes("{!teacher && <ActionForm"), "teachers never see the action form");
  assert.ok(d.includes("Send the student home now") && d.includes("Send an SMS to the parents now") && d.includes("Refer to the counsellor"));
  assert.ok(d.includes("Suspensions and expulsions are always shared"));
  assert.ok(d.includes('API.get("/care/conduct"') && d.includes("<ExportButtons"));
  // update 93: the endpoint became a prop (Library / Stores search their own API); care pages keep the default
  assert.ok(read("src/components/care/CareStudentPicker.jsx").includes('endpoint = "/care/students"') && read("src/components/care/CareStudentPicker.jsx").includes("API.get(endpoint,"));
  assert.ok(read("src/pages/teacher/TeacherDiscipline.jsx").includes("<DisciplineDesk teacher"));
});

await t("counselling: private banner, own notes only edit, referrals; never in the parent portal", () => {
  const c = read("src/pages/care/Counselling.jsx");
  assert.ok(c.includes("Teachers and parents never see them"));
  assert.ok(c.includes("(n.mine || isAdmin)"));
  assert.ok(c.includes("/care/counselling/referrals/${r.id}/seen"));
  for (const f of fs.readdirSync("src/pages/parent")) assert.ok(!read(`src/pages/parent/${f}`).includes("/care/counselling"), f);
});

await t("sick bay: visits, discharge, health records; away outcomes explained", () => {
  const s = read("src/pages/care/SickBay.jsx");
  assert.ok(s.includes('API.post("/care/sickbay/visits"') && s.includes("/care/sickbay/visits/${visit.id}/discharge"));
  assert.ok(s.includes("API.put(`/care/health/${id}`") && s.includes('API.get("/care/health"'));
  assert.ok(s.includes("emergency leave-out with a gate code"));
  assert.ok(s.includes("<HealthNote health={health} />"), "allergies shown when the student is picked");
});

await t("kitchen allergy warning + list; gate early-return confirm; exit pass without a deadline", () => {
  const k = read("src/pages/KitchenPage.jsx");
  assert.ok(k.includes("allergies: res.data.allergies") && k.includes("Allergy: {result.allergies}"));
  assert.ok(k.includes('API.get("/kitchen/allergies"'));
  const g = read("src/pages/GatePage.jsx");
  assert.ok(g.includes('data.code === "EARLY_RETURN"') && g.includes("body.confirm_early = true"));
  assert.ok(g.includes("Principal agreed: record re-entry"));
  assert.ok(g.includes("exitTime && Number(leave.duration) > 0"));
});

await t("parent portal Conduct & health tab and the report-card conduct block", () => {
  const p = read("src/pages/parent/ParentPortal.jsx");
  assert.ok(p.includes('{ key: "care", label: "Conduct & health", Icon: HeartPulse, section: "care" }'));
  assert.ok(p.includes("<ParentCare"));
  assert.ok(read("src/pages/parent/ParentCare.jsx").includes("/parent/children/${child.id}/care"));
  const r = read("src/pages/Student/StudentReport.jsx");
  assert.ok(r.includes('API.get("/care/my-conduct"') && r.includes('heading: "Conduct"'));
});

await t("update 92: invigilators record cases for any student; no conduct tab without a class", () => {
  const p = read("src/pages/teacher/TeacherDiscipline.jsx");
  assert.ok(p.includes("<DisciplineDesk teacher invigilator={!!me.invigilator} notify={notify} />"));
  const d = read("src/components/care/DisciplineDesk.jsx");
  assert.ok(d.includes("You are invigilating, so you can pick any student."));
  assert.ok(d.includes('{teacher && !classes.length ? list : ('), "no Conduct tab for an invigilator without a class");
  assert.ok(d.includes('"Incidents I recorded"'));
});

console.log(`\nstudent care: ${n} passed`);
