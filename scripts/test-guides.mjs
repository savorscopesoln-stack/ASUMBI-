/* Run: node scripts/test-guides.mjs   (update 11: interactive guides)
   Checks every guide in src/guides/guides.js against the menus in src/moduleHubs.js and the routes in App.jsx,
   so a renamed page or a typo in a guide is caught before it reaches a school. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { GUIDES, GUIDE_BY_ID, CATEGORY_ORDER, guideMinutes } from "../src/guides/guides.js";
import { HUBS_BY_PORTAL, tabTarget } from "../src/moduleHubs.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = (f) => fs.readFileSync(path.join(here, "..", "src", f), "utf8");
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  ok   ${name}`); }
  catch (e) { failed += 1; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
const lc = (s) => String(s || "").toLowerCase().replace(/\/+$/, "");
const tabFor = (portal, route) => {
  for (const g of HUBS_BY_PORTAL[portal] || []) for (const h of g.hubs) {
    const t = h.tabs.find((x) => lc(tabTarget(x)) === lc(String(route).split("?")[0]));
    if (t) return { hub: h, tab: t };
  }
  return null;
};
const ACTS = new Set(["click", "type", "choose", "look"]);
const SPEC_KEYS = new Set(["guide", "tab", "button", "field", "heading", "headingOnly", "css", "text", "within", "last", "hint"]);

console.log("interactive guides (update 11)");

test("every guide has a unique kebab-case id and is in GUIDE_BY_ID", () => {
  const ids = GUIDES.map((g) => g.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate guide id");
  for (const id of ids) { assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/, id); assert.ok(GUIDE_BY_ID[id]); }
});

test("each portal has a 'Find your way around' tour and at least 8 guides", () => {
  for (const p of ["admin", "teacher", "student"]) {
    const mine = GUIDES.filter((g) => g.portal === p);
    assert.ok(mine.length >= 8, `${p}: only ${mine.length} guides`);
    assert.ok(mine.some((g) => g.cat === "Getting started"), `${p}: no Getting started guide`);
  }
});

test("portal, category, title, summary and icon are filled in", () => {
  const icons = new Set((src("pages/Guides.jsx").match(/const ICONS = \{([^}]*)\}/) || [, ""])[1].split(",").map((s) => s.trim()).filter(Boolean));
  for (const g of GUIDES) {
    assert.ok(["admin", "teacher", "student"].includes(g.portal), `${g.id}: portal`);
    assert.ok((CATEGORY_ORDER[g.portal] || []).includes(g.cat), `${g.id}: category "${g.cat}" is not in CATEGORY_ORDER.${g.portal}`);
    assert.ok(g.title && g.title.length <= 60, `${g.id}: title missing or too long`);
    assert.ok(g.summary && g.summary.length <= 110, `${g.id}: summary missing or too long`);
    assert.ok(icons.has(g.icon), `${g.id}: icon ${g.icon} is not in pages/Guides.jsx ICONS`);
    assert.ok(guideMinutes(g) >= 1);
  }
});

test("each guide's page is in that portal's menu (so it can be listed and opened)", () => {
  for (const g of GUIDES) assert.ok(tabFor(g.portal, g.route), `${g.id}: ${g.route} is not a ${g.portal} menu page`);
});

test("each guide starts by opening a menu page of its portal", () => {
  for (const g of GUIDES) {
    assert.ok(g.steps[0]?.go, `${g.id}: first step should be { go }`);
    for (const s of g.steps.filter((x) => x.go)) assert.ok(tabFor(g.portal, s.go), `${g.id}: go ${s.go} is not in the ${g.portal} menu`);
  }
});

test("every pointing step has a target, a title, a body and a known action", () => {
  for (const g of GUIDES) g.steps.forEach((s, i) => {
    if (s.go) return;
    const where = `${g.id} step ${i + 1}`;
    const specs = Array.isArray(s.to) ? s.to : [s.to];
    assert.ok(specs.length && specs.every((x) => x && typeof x === "object" && Object.keys(x).length), `${where}: target`);
    for (const x of specs) for (const k of Object.keys(x)) assert.ok(SPEC_KEYS.has(k), `${where}: unknown target key "${k}"`);
    assert.ok(s.title && s.body, `${where}: title and body`);
    assert.ok(ACTS.has(s.act), `${where}: act "${s.act}"`);
    if (s.css) assert.fail(`${where}: css belongs inside "to"`);
  });
});

test("Show me never saves: final buttons are not 'safe', and only clicks are 'safe'", () => {
  for (const g of GUIDES) g.steps.forEach((s, i) => {
    const where = `${g.id} step ${i + 1}`;
    if (s.final) assert.ok(!s.safe, `${where}: a final step can't be safe`);
    if (s.safe) assert.equal(s.act, "click", `${where}: only a click can be safe`);
  });
});

test("buttons that save, send, delete or reset are marked final (never pressed by Show me)", () => {
  // opening a form (New assessment, Create election, Record payment) is fine; saving is not
  const risky = /^(save|send|submit|admit|register|delete|remove|reset|publish|verify|assign(?!ments)|add charges|add period|match|update|use this key|upload|print|download|log out|switch (on|off)|create (assessment|examination|ceremony))/i;
  for (const g of GUIDES) g.steps.forEach((s, i) => {
    if (!s.safe) return;
    const specs = Array.isArray(s.to) ? s.to : [s.to];
    for (const x of specs) for (const b of [].concat(x.button || [])) {
      assert.ok(!risky.test(b), `${g.id} step ${i + 1}: "${b}" looks like a saving button but is marked safe`);
    }
  });
});

test("examples for type steps are short strings; date examples use today/now", () => {
  for (const g of GUIDES) g.steps.forEach((s, i) => {
    if (s.example == null) return;
    assert.equal(typeof s.example, "string", `${g.id} step ${i + 1}`);
    assert.ok(s.example.length <= 90, `${g.id} step ${i + 1}: example too long`);
    assert.ok(!/^\d{4}-\d{2}-\d{2}/.test(s.example), `${g.id} step ${i + 1}: use "today+N" instead of a fixed date`);
  });
});

test("plain words, like the manual: 'press' not 'click', no 'please'", () => {
  for (const g of GUIDES) for (const s of g.steps) {
    const t = `${s.title || ""} ${s.body || ""}`;
    assert.ok(!/\bclick(ing|ed)?\b/i.test(t), `${g.id}: "${s.title}" says click (use press)`);
    assert.ok(!/\bplease\b/i.test(t.replace(/Parents, please/g, "")), `${g.id}: "${s.title}" says please`);
  }
});

test("update 14: LMS, timetabling, teaching practice and the other pages each have a guide", () => {
  const need = {
    admin: ["/lms", "/timetable", "/course-bulletin", "/exam-timetable", "/practicum", "/teachers", "/progress-reports", "/competencies", "/cbet-marks",
      "/curriculum-setup", "/notification-settings", "/invigilation", "/wallet", "/attendance-checkin", "/kitchen", "/website"],
    teacher: ["/teacher/courses", "/teacher/timetable", "/teacher/practicum", "/teacher/attendance-checkin", "/teacher/attendance-report", "/teacher/competencies",
      "/teacher/cbet-marks", "/teacher/assessments", "/teacher/marking-leaderboard", "/teacher/students", "/teacher/notifications"],
    student: ["/student/learning", "/student/planner", "/student/announcements", "/student/courses", "/student/my-timetable", "/student/course-registration",
      "/student/attendance", "/student/results", "/student/notifications"],
  };
  for (const [p, routes] of Object.entries(need)) for (const r of routes) {
    assert.ok(GUIDES.some((g) => g.portal === p && g.route === r), `${p}: no guide for ${r}`);
  }
  // course pages are not menu pages: the guides reach them through the course card / course bar links
  const lmsT = GUIDES.filter((g) => g.portal === "teacher" && g.cat === "Courses (LMS)");
  assert.ok(lmsT.length >= 12, `only ${lmsT.length} teacher LMS guides`);
  for (const k of ["lessons", "enrolments", "assignments", "marking", "quizzes", "questions", "rubrics", "gradebook", "announcements", "discussions", "groups", "peer-review", "paths", "reports", "attention", "help"]) {
    assert.ok(lmsT.some((g) => g.steps.some((s) => [].concat(s.to || []).some((x) => x.css === `.lms-chip-link[href$="/${k}"]`))), `no teacher guide opens the ${k} chip`);
  }
});

test("the Guides page is a menu page and a route in every portal; the NavBar has the Guides button", () => {
  assert.ok(tabFor("admin", "/guides") && tabFor("teacher", "/teacher/guides") && tabFor("student", "/student/guides"));
  const app = src("App.jsx");
  assert.match(app, /path="\/guides"/);
  assert.equal((app.match(/<Route path="guides" element=\{<Guides \/>\} \/>/g) || []).length, 2, "teacher + student guides routes");
  assert.match(app, /<GuideHost \/>/);
  assert.match(src("components/NavBar.jsx"), /data-guide="navbar-guides"/);
});

test("the player follows UI_RULES: no full-screen backdrop, docked bar, nothing over the NavBar", () => {
  const css = src("guides/GuideOverlay.jsx");
  assert.ok(!/inset:\s*0/.test(css), "no inset: 0 overlay");
  assert.match(css, /\.guide-dock \{ position: fixed; left: 0; right: 0; bottom: 0;/);
  assert.ok(!/max-width:\s*\d/.test(css.split(".guide-dock")[1].split("}")[0]), "the bar is full width");
});

test("Finance switch (update 12): the guides module hides the menu entries, the NavBar button, the page and the player", () => {
  const req = createRequire(import.meta.url);
  const R = req("../../backend/utils/moduleRegistry.js");
  assert.ok(R.MODULE_DEFS.guides?.defaultOn, "backend registry has the guides module, on by default");
  for (const [k, p] of Object.entries(R.PLANS)) assert.ok(p.modules.guides, `plan ${k} includes guides`);
  for (const [portal, route] of [["admin", "/guides"], ["teacher", "/teacher/guides"], ["student", "/student/guides"]]) {
    assert.equal(tabFor(portal, route).hub.module, "guides", `${portal} hub belongs to the guides module`);
  }
  assert.equal(tabFor("admin", "/guides").tab.module, "guides", "the admin tab has no page key, so it carries the module");
  assert.match(src("hooks/useHubAccess.js"), /tab\.module && !mods\.has\(tab\.module\)/);
  assert.match(src("hooks/useModules.js"), /"guides"\]/, "guides is in the fail-open defaults");
  assert.match(src("components/NavBar.jsx"), /useGuidesEnabled\(portal\)/);
  assert.match(src("components/GuideHost.jsx"), /if \(loaded && !on\) guideState\.stop\(\)/);
  assert.match(src("pages/Guides.jsx"), /Guides are switched off for your school/);
  assert.match(src("guides/useGuidesEnabled.js"), /has\("guides"\)/);
  assert.match(src("config/componentAccess.js"), /\{ module: "guides", title: "Interactive guides"/);
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
