/* Run: node scripts/test-home.mjs   (update 69: the remodelled admin / teacher / student homes)
   Pure helpers (today's lessons, on now / next, due dates, status words) and the layout rules of the brief:
   the user's colours kept, a teal second accent, glass only on the top bar / Today card / floating menus,
   the selected menu row a quiet tint with a background marker (no accent border), the regrouped menu. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lessonsToday, coursesToday, dayState, startsIn, dueInfo, statusOf, upcomingWithin, firstName, channelLabel } from "../src/utils/homeToday.js";
import { HUBS_BY_PORTAL } from "../src/moduleHubs.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = (f) => fs.readFileSync(path.join(here, "..", "src", f), "utf8");
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  ok   ${name}`); }
  catch (e) { failed += 1; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
console.log("home pages (update 69)");

const project = {
  days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
  periods: [
    { kind: "lesson", label: "1", start: "08:00", end: "08:40" },
    { kind: "lesson", label: "2", start: "08:40", end: "09:20" },
    { kind: "break", label: "B", start: "09:20", end: "09:40" },
    { kind: "lesson", label: "3", start: "09:40", end: "10:20" },
    { kind: "lesson", label: "4", start: "10:20", end: "11:00" },
  ],
  subjects: [{ id: "s1", name: "Mathematics", short: "MAT" }, { id: "s2", name: "English", short: "ENG" }],
  classes: [{ id: "c1", name: "Form 2 East" }],
  teachers: [{ id: "t1", name: "Ms Achieng", code: "ACH" }],
  rooms: [{ id: "r1", name: "Lab 1" }],
  lessons: [
    { id: "L1", subjectId: "s1", classIds: ["c1"], teacherIds: ["t1"], roomId: "r1", pattern: "2" },
    { id: "L2", subjectId: "s2", classIds: ["c1"], teacherIds: ["t1"], pattern: "1" },
  ],
};
const placements = [{ cardId: "L1-1", day: 0, slot: 0 }, { cardId: "L2-1", day: 0, slot: 2 }, { cardId: "L2-1x", day: 1, slot: 0 }];
const MONDAY_0850 = new Date(2026, 10, 30, 8, 50); // 30 Nov 2026 is a Monday

test("today's lessons: a double lesson is one row, breaks are skipped, other days ignored", () => {
  const rows = lessonsToday(project, placements, "class", "c1", MONDAY_0850);
  assert.deepEqual(rows.map((r) => [r.title, r.start, r.end]), [["MAT", "08:00", "09:20"], ["ENG", "09:40", "10:20"]]);
  assert.match(rows[0].detail, /ACH/);
  const t = lessonsToday(project, placements, "teacher", "t1", MONDAY_0850);
  assert.match(t[0].detail, /Form 2 East/);
  assert.deepEqual(lessonsToday(project, placements, "class", "c1", new Date(2026, 10, 29, 9)), [], "Sunday has no lessons");
  assert.deepEqual(lessonsToday(null, null, "class", "c1"), []);
});

test("on now / next / done and the time until the next lesson", () => {
  const d = dayState(lessonsToday(project, placements, "class", "c1", MONDAY_0850), MONDAY_0850);
  assert.equal(d.current.title, "MAT");
  assert.equal(d.next.title, "ENG");
  assert.deepEqual(d.rows.map((r) => r.state), ["now", "next"]);
  assert.equal(d.remaining, 2);
  const later = dayState(d.rows, new Date(2026, 10, 30, 11, 0));
  assert.deepEqual(later.rows.map((r) => r.state), ["done", "done"]);
  assert.equal(later.current, null);
  assert.equal(startsIn("09:40", MONDAY_0850), "in 50 min");
  assert.equal(startsIn("10:20", MONDAY_0850), "in 1 h 30 min");
  assert.equal(startsIn("08:00", MONDAY_0850), null);
});

test("course-registration colleges: today's meetings from the personal course timetable", () => {
  const rows = coursesToday([
    { day: "Tuesday", start: "10:00", end: "12:00", code: "CS101", title: "Programming" },
    { day: "Monday", start: "14:00", end: "16:00", code: "MA110", title: "Calculus", venue: "Hall B" },
    { day: "Monday", start: "08:00", end: "10:00", code: "EN100", title: "Communication" },
  ], MONDAY_0850);
  assert.deepEqual(rows.map((r) => r.title), ["EN100 · Communication", "MA110 · Calculus"]);
  assert.equal(rows[1].detail, "Hall B");
});

test("due dates: overdue is red, today / tomorrow / 3 days amber (due soon), later muted", () => {
  const now = new Date(2026, 10, 30, 12, 0);
  assert.equal(dueInfo(new Date(2026, 10, 29, 17, 0).toISOString(), now).status, "overdue");
  assert.equal(dueInfo(new Date(2026, 10, 29, 17, 0).toISOString(), now).tone, "danger");
  assert.match(dueInfo(new Date(2026, 10, 30, 17, 0).toISOString(), now).text, /^Due today/);
  assert.equal(dueInfo(new Date(2026, 11, 1, 9, 0).toISOString(), now).tone, "warning");
  assert.equal(dueInfo(new Date(2026, 11, 3, 9, 0).toISOString(), now).status, "soon");
  assert.equal(dueInfo(new Date(2026, 11, 10, 9, 0).toISOString(), now).tone, "muted");
  assert.equal(dueInfo(null, now).text, "No due date");
});

test("status chips always pair a colour with a word", () => {
  for (const k of ["paid", "pending", "overdue", "unmatched", "reversed", "failed", "soon"]) {
    const s = statusOf(k);
    assert.ok(s.label && s.tone && s.icon, k);
  }
  assert.equal(statusOf("paid").label, "Paid");
  assert.equal(statusOf("pending").tone, "warning");
  assert.equal(statusOf("overdue").tone, "danger");
  assert.equal(channelLabel("MPESA"), "M-Pesa");
  assert.equal(firstName("  Achieng Otieno "), "Achieng");
  assert.equal(firstName(""), "there");
  const up = upcomingWithin([{ date: "2026-12-20" }, { date: "2026-12-02" }, { date: "2026-11-01" }], 14, new Date(2026, 10, 30));
  assert.deepEqual(up.map((x) => x.date), ["2026-12-02"]);
});

test("colours kept: maroon primary and warm background unchanged; teal second accent and glass tokens added", () => {
  const k = src("components/dashboard/DashboardKit.jsx");
  assert.match(k, /--primary: #8B1E2D;/);
  assert.match(k, /--bg: #F7F7F5;/);
  assert.match(k, /--warning: #B45309;/);
  assert.match(k, /--accent-2: #2F7A72;/);
  assert.match(k, /--glass: rgba\(255, 255, 255, 0\.8\);/);
  assert.match(k, /--radius: 16px;/);
});

test("glass only on the top bar, the Today card and floating menus", () => {
  const k = src("components/dashboard/DashboardKit.jsx"), h = src("utils/homeStyles.js");
  const glassy = (css) => [...css.matchAll(/([^{}]+)\{[^}]*background: var\(--glass\)/g)].map((m) => m[1].trim().split("\n").pop().trim());
  assert.deepEqual([...glassy(k), ...glassy(h)].sort(), [".dc-floating", ".dc-topbar", ".hm-today"].sort());
  assert.doesNotMatch(h, /\.hm-(stat|table|tasks|grid)[^{]*\{[^}]*backdrop-filter/, "metric cards, tables and lists stay solid");
});

test("selected menu row: quiet opaque tint with a background marker, not a solid maroon row or a border stripe", () => {
  const k = src("components/dashboard/DashboardKit.jsx");
  const pill = k.slice(k.indexOf(".dc-nav-pill {"), k.indexOf(".dc-nav-item {"));
  assert.match(pill, /background: color-mix\(in srgb, var\(--primary\) 8%, var\(--sidebar\)\)/);
  assert.match(pill, /::before \{[^}]*background: var\(--primary-solid\)/);
  assert.doesNotMatch(pill, /border-(left|right|top):/);
  assert.match(k, /width: 248px;/);
});

test("top bar: school context, page search, notifications and the account menu", () => {
  const k = src("components/dashboard/DashboardKit.jsx");
  for (const s of ["function ShellSearch", "function ProfileMenu", "className=\"dc-context\"", "dc-bell", "context, notifications,"]) assert.ok(k.includes(s), s);
  for (const f of ["components/dashboard/AdminLayout.jsx", "pages/teacher/TeacherLayout.jsx", "pages/Student/StudentLayout.jsx"]) {
    const s = src(f);
    assert.match(s, /context=\{context\}/, f);
    assert.match(s, /notifications=\{/, f);
  }
});

test("menu groups: Overview, teaching and learning, operations, More in every portal", () => {
  assert.deepEqual(HUBS_BY_PORTAL.admin.map((g) => g.group), ["Overview", "Teaching & learning", "School operations", "More"]);
  assert.deepEqual(HUBS_BY_PORTAL.teacher.map((g) => g.group), ["Overview", "Teaching & learning", "My classes", "More"]);
  assert.deepEqual(HUBS_BY_PORTAL.student.map((g) => g.group), ["Overview", "Learning", "School life", "More"]);
  const ops = HUBS_BY_PORTAL.admin[2].hubs.map((h) => h.id);
  for (const id of ["students", "attendance", "fees", "boarding"]) assert.ok(ops.includes(id), id);
  const tl = HUBS_BY_PORTAL.admin[1].hubs.map((h) => h.id);
  for (const id of ["academics", "exams", "lms", "timetable"]) assert.ok(tl.includes(id), id);
});

test("homes: admin metric cards + pulse + needs attention + payments; teacher planner; student next up + fee line", () => {
  const a = src("components/home/AdminHome.jsx"), t = src("components/home/TeacherToday.jsx"), s = src("components/home/StudentToday.jsx");
  for (const x of ["Quick action", "School pulse", "Needs attention", "Recent payments", "More insights", "aria-label=\"Recent payments\""]) assert.ok(a.includes(x), x);
  for (const x of ["Take attendance", "Create assignment", "Enter marks", "Marking queue", "Upcoming deadlines", "main: true"]) assert.ok(t.includes(x), x);
  for (const x of ["Welcome back", "Due work", "Notices", "hm-feeline", "Pay fees", "/student/my-timetable"]) assert.ok(s.includes(x), x);
  const code = s.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(code, /leaderboard|rank|points|streak/i, "no gamification on the student home");
  assert.match(src("pages/Dashboard.jsx"), /<AdminHome /);
  assert.match(src("components/dashboard/TeacherOverview.jsx"), /<TeacherToday /);
  assert.match(src("pages/Student/StudentDashboard.jsx"), /<StudentInsights pageOn=\{pageOn\} hideFees onData=\{setInsights\} \/>/);
});

/* update 74: admin Quick action menu not clipped; teacher quick tiles; the moving glass background */
test("update 74: the greeting banner does not clip the Quick action menu, which stays on screen on phones", () => {
  const css = src("utils/homeStyles.js");
  const welcome = css.slice(css.indexOf(".hm-welcome {"), css.indexOf("}", css.indexOf(".hm-welcome {"))).replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(welcome, /overflow:\s*hidden/);
  assert.match(welcome, /z-index:\s*\d/);
  assert.match(css, /\.hm-actions \.dc-floating\[data-align='right'\] \{ left: 0; right: auto;/);
});
test("update 74: teachers get the everyday jobs as tiles, each behind its page switch, no menu button", () => {
  const t = src("components/home/TeacherToday.jsx");
  for (const [label, page] of [["New lesson plan", "/teacher/professional-documents"], ["Mark scripts", "/teacher/e-assessments"], ["Live class", "/teacher/live"],
    ["My timetable", "/teacher/timetable"], ["My students", "/teacher/students"], ["Notices", "/teacher/notifications"]]) {
    assert.match(t, new RegExp(`can\\("${page}"\\) && \\{ key: "[a-z]+", label: "${label}"`), label);
  }
  assert.doesNotMatch(t, /Quick action/);
});
const { waveY, liteDevice, ambientPalette } = await import("../src/utils/ambient.js");
test("update 74: ambient waves bend toward the pointer, ripples push them, house colours only", () => {
  const band = { y0: 500, amp: 20, len: 900, speed: 0.3, phase: 0 };
  const flat = waveY(400, 1, band, null, null);
  assert.ok(waveY(400, 1, band, { x: 400, y: 500, pull: 1 }, null) < flat - 30, "lifts under the pointer");
  assert.equal(waveY(400, 1, band, { x: 400, y: 2000, pull: 1 }, null).toFixed(3), flat.toFixed(3), "far pointer: no bend");
  const pushed = waveY(400, 1, band, null, [{ x: 400, y: 560, r: 50, strength: 1 }]);
  assert.ok(Math.abs(pushed - flat) <= 14 && pushed !== flat, "a ripple moves the wave a little");
  assert.equal(liteDevice({ hardwareConcurrency: 4 }), true);
  assert.equal(liteDevice({ hardwareConcurrency: 8, deviceMemory: 8 }), false);
  assert.equal(liteDevice({ hardwareConcurrency: 8, connection: { saveData: true } }), true);
  assert.deepEqual(ambientPalette("light").maroon, [139, 30, 45]);
  assert.deepEqual(ambientPalette("light").teal, [47, 122, 114]);
});
test("update 74: the background never blocks a press, never prints, stops for reduced motion, has a switch", () => {
  const a = src("components/dashboard/AmbientBackground.jsx");
  assert.match(a, /\.dc-ambient-canvas \{[^}]*z-index: -1; pointer-events: none;/);
  assert.match(a, /@media print \{ \.dc-ambient-canvas \{ display: none !important; \} \}/);
  assert.match(a, /if \(still\) return/);
  assert.match(a, /document\.hidden/);
  assert.match(src("components/dashboard/DashboardKit.jsx"), /role="menuitemcheckbox"[\s\S]{0,240}<Waves size=\{15\} \/> Moving background/);
});

test("update 76: students get their everyday pages as tiles under the greeting, each behind its page switch, no menu", () => {
  const t = src("components/home/StudentToday.jsx");
  // update 78: Leave-out in place of Marks & grades, Attendance in place of Notices, Meals & dining added
  for (const [label, page] of [["E-assessments", "/student/e-assessments"], ["Leave-out", "/student/leave"], ["Report card", "/student/report"],
    ["My timetable", "/student/my-timetable"], ["Live classes", "/student/live"], ["Attendance", "/student/attendance"], ["Meals & dining", "/student/meals"]]) {
    assert.match(t, new RegExp(`pageOn\\("${page}"\\) (&&|\\?) \\{ key: "[a-z]+", label: "${label}"`), label);
  }
  assert.doesNotMatch(t, /label: "Marks & grades"/);
  assert.doesNotMatch(t, /key: "notices", label: "Notices"/);
  assert.match(t, /!featureOff\.leave && pageOn\("\/student\/leave"\)/, "Leave-out also needs the feature on");
  assert.match(t, /!featureOff\.meals && pageOn\("\/student\/meals"\)/, "Meals also needs the feature on");
  // update 79: the Leave-out tile opens the request form, not just the list
  assert.match(t, /key: "leave", label: "Leave-out"[^\n]*navigate\("\/student\/leave\?new=1"\)/);
  const lv = src("pages/Student/StudentLeaveOut.jsx");
  assert.match(lv, /get\("new"\) === "1"/);
  assert.match(lv, /className="lv-new"/);
  assert.match(lv, /\.lv-asking > \.lv-new \{ order: -1; \}/);
  assert.match(lv, /ref=\{reasonRef\}/);
  const order = ["\"learn\"", "\"eas\"", "\"leave\"", "\"report\"", "\"tt\"", "\"live\"", "\"fees\"", "\"attendance\"", "\"meals\""].map((k) => t.indexOf(`key: ${k}`));
  assert.deepEqual([...order].sort((x, y) => x - y), order, "tile order");
  assert.match(t, /lmsOn && \{ key: "learn", label: "My learning"/);
  assert.match(t, /pageOn\("\/student\/fees"\) && \{ key: "fees", label: balance > 0 \? "Pay fees" : "Fees"/);
  assert.ok(t.indexOf("{children}") < t.indexOf("<Shortcuts items={shortcuts} />"), "an exam in progress stays above the tiles");
  assert.doesNotMatch(t, /Quick action/);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
