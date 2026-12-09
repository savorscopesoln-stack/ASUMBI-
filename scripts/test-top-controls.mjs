// update 47: controls live at the top of the screen and stick; nothing is anchored to the bottom.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src");
const src = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
let pass = 0, fail = 0;
const test = (name, fn) => { try { fn(); pass++; console.log(`  ok   ${name}`); } catch (e) { fail++; console.log(`  FAIL ${name}\n       ${e.message.split("\n")[0]}`); } };
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const files = walk(ROOT).filter((f) => /\.(jsx?|css)$/.test(f));

test("no CSS rule or inline style pins anything to the bottom of the screen", () => {
  const bad = [];
  for (const f of files) {
    const s = fs.readFileSync(f, "utf8");
    for (const m of s.matchAll(/([^{}\n]*)\{([^{}]*)\}/g)) {
      const body = m[2];
      if (/position:\s*(fixed|sticky)/.test(body) && /(^|[^-\w])bottom:\s*(?!auto)/.test(body) && !/(^|[^-\w])top:/.test(body)) bad.push(`${path.relative(ROOT, f)}: ${m[1].trim().slice(0, 50)}`);
    }
    for (const m of s.matchAll(/position:\s*"(fixed|sticky)"[^}]*\}/g)) {
      if (/(^|[^-\w])bottom:/.test(m[0]) && !/(^|[^-\w])top:/.test(m[0])) bad.push(`${path.relative(ROOT, f)}: inline style`);
    }
  }
  assert.deepEqual(bad, []);
});

test("the shared kit: sticky page header, sticky panel head, <TopActions> and <StickyBar>", () => {
  const k = src("components/dashboard/DashboardKit.jsx");
  assert.match(k, /\.dc-head\[data-sticky="true"\] \{\s*position: sticky;/);
  assert.match(k, /\.dc-panel-head:has\(\.dc-top-slot:not\(:empty\)\) \{\s*position: sticky;/);
  assert.match(k, /export function TopActions/);
  assert.match(k, /createPortal\(<span className="dc-top-group" onClick=\{submitForm\}>/, "TopActions draws the buttons in the panel head");
  assert.match(k, /form\.requestSubmit\(\)/, "a submit button moved to the head still submits its form");
  assert.match(k, /export function StickyBar/);
  assert.match(k, /\.dc-sticky-bar \{\s*position: sticky;/);
});

test("the guide player is docked at the top and the NavBar moves down under it", () => {
  assert.match(src("guides/GuideOverlay.jsx"), /\.guide-dock \{ position: fixed; left: 0; right: 0; top: 0;/);
  assert.match(src("components/NavBar.jsx"), /--guide-dock-h/);
});

test("exam taking: Previous / Next and the camera are in the sticky top bar", () => {
  const t = src("pages/Student/TakeEAssessment.jsx");
  assert.match(t, /className="te-nav te-nav-top"/);
  assert.match(t, /te-top-tools/);
});

test("live class controls, the lesson editor save bar and review Next/Back are at the top", () => {
  assert.match(src("components/live/LiveRoom.jsx"), /\.lv-bar \{[^}]*order: -1/);
  assert.match(src("pages/lms/LessonEditor.jsx"), /position: "sticky", top: "var\(--sticky-top, var\(--navbar-h, 0px\)\)"/);
  assert.match(src("components/ReviewMarkedModal.jsx"), /\.rmm-foot \{ order: 1;/);
});

test("professional documents: Prepare / Save / Generate / Preview are in the panel's top bar", () => {
  const w = src("components/profDocs/ProfDocsWorkspace.jsx");
  assert.match(w, /actions=\{<>\s*<Button size="sm" Icon=\{ArrowLeft\} onClick=\{onCancel\}>Back<\/Button>[\s\S]{0,500}Prepare the/);
  assert.match(w, /Start the \{planWord\}<\/Button>\}\s*<\/>\}>/);
  const p = src("pages/teacherDocs/TeacherDocsPortal.jsx");
  assert.match(p, /actions=\{<>[\s\S]{0,500}Preview free<\/Button>/);
  assert.match(p, /actions=\{<Button size="sm" variant="primary" Icon=\{Sparkles\}[^>]*>Generate the lesson plan/);
  assert.match(p, /<StickyUnder target=\{topRef\} \/>/);
});

test("settings and mark sheets save from the top", () => {
  for (const f of ["pages/CbetMarkSheet.jsx", "pages/CompetencyRatings.jsx", "pages/CurriculumSetup.jsx", "pages/fees/FeesImport.jsx", "pages/fees/FeesStructure.jsx", "pages/timetable/TimetableGenerator.jsx"]) {
    assert.match(src(f), /<TopActions>/, f);
  }
  assert.match(src("pages/attendanceCheckin/AttSettings.jsx"), /<StickyBar>/);
  assert.match(src("components/voting/VotingAdmin.jsx"), /<StickyBar/);
});

test("public website: WhatsApp and chat buttons sit under the header, not at the bottom", () => {
  const l = src("config/landingStyles.js");
  assert.match(l, /\.wa-float\{ position:fixed; right:80px; top:calc\(var\(--lp-head-h/);
  assert.match(l, /\.dv-chat-fab\{ position:fixed; right:16px; top:calc\(var\(--lp-head-h/);
  assert.match(src("components/LandingChrome.jsx"), /--lp-head-h/);
});

test("UI_RULES has the rule", () => {
  assert.match(fs.readFileSync(path.join(ROOT, "..", "UI_RULES.md"), "utf8"), /## 5\. CONTROLS GO AT THE TOP AND STICK/);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
