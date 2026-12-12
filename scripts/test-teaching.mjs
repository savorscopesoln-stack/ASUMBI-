// Update 80: Staff & Users → Who teaches what (TeacherSubjects), one class teacher per class (also under Ranks),
// and no circle around the fingerprint on the login page.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cellTeacherIds, classRows, teacherRows, classTeacherOf, teachingSummary } from "../src/components/teaching/teachingMath.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = (f) => fs.readFileSync(path.join(here, "..", f), "utf8");
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  ok   ${name}`); }
  catch (e) { failed += 1; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
console.log("who teaches what (update 80)");

const DATA = {
  classes: [{ id: 1, name: "Form 2 East" }, { id: 2, name: "Form 3 West" }, { id: 3, name: "Form 1 North" }],
  subjects: [{ id: 10, name: "Mathematics" }, { id: 11, name: "Chemistry" }, { id: 12, name: "English" }],
  teachers: [{ id: 5, name: "Peter Ouma" }, { id: 6, name: "Mary Akinyi" }, { id: 7, name: "John Kamau" }],
  assignments: [
    { id: 100, teacher_id: 5, subject_id: 10, class_id: 1 }, { id: 101, teacher_id: 5, subject_id: 11, class_id: 1 },
    { id: 102, teacher_id: 6, subject_id: 10, class_id: 1 }, { id: 103, teacher_id: 5, subject_id: 10, class_id: 2 },
    { id: 104, teacher_id: 5, subject_id: 10, class_id: 1 },
  ],
  class_teachers: [{ class_id: 1, class_name: "Form 2 East", teacher_id: 5, name: "Peter Ouma" }, { class_id: 2, class_name: "Form 3 West", teacher_id: null, name: null }, { class_id: 3, class_name: "Form 1 North", teacher_id: 6, name: "Mary Akinyi" }],
};

test("by class: every subject with its teacher(s), each once; only-set filter", () => {
  assert.deepEqual(cellTeacherIds(DATA.assignments, 1, 10), [5, 6]);
  const rows = classRows(DATA, "1");
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0], { subject_id: 10, subject: "Mathematics", teacher_ids: [5, 6], teachers: [{ id: 5, name: "Peter Ouma" }, { id: 6, name: "Mary Akinyi" }] });
  assert.deepEqual(classRows(DATA, 1, { onlySet: true }).map((r) => r.subject), ["Mathematics", "Chemistry"]);
});

test("by teacher: classes in order with subjects and the entry ids; class teacher of", () => {
  const g = teacherRows(DATA, 5);
  assert.deepEqual(g.map((x) => x.class_name), ["Form 2 East", "Form 3 West"]);
  assert.deepEqual(g[0].subjects.map((s) => s.subject), ["Chemistry", "Mathematics", "Mathematics"]);
  assert.equal(g[0].subjects[0].id, 101);
  assert.deepEqual(teacherRows(DATA, 7), []);
  assert.deepEqual(classTeacherOf(DATA, 6), ["Form 1 North"]);
});

test("summary strip", () => {
  const s = teachingSummary(DATA);
  assert.deepEqual(s, { entries: 5, classesWith: 2, classes: 3, teachersWith: 2, teachers: 3, classTeachers: 2, teachersWithout: ["John Kamau"] });
  assert.equal(teachingSummary(undefined).entries, 0);
});

test("the page: Staff & Users tab, Teachers page, both views, class teacher box, never cached", () => {
  const p = src("src/pages/TeachingAssignments.jsx");
  assert.match(p, /useApiQuery\("teaching:overview", \(\) => API\.get\("\/teaching"\), \{ maxAgeMs: 0 \}\)/);
  assert.match(p, /API\.put\("\/teaching\/cell", \{ class_id: Number\(classId\), subject_id: row\.subject_id, teacher_ids: ids \}\)/);
  assert.match(p, /API\.post\("\/teaching\/add", \{ teacher_ids: \[Number\(teacherId\)\], subject_ids: addSubjects, class_ids: addClasses \}\)/);
  assert.match(p, /API\.delete\("\/teaching", \{ data: \{ ids: \[entryId\] \} \}\)/);
  assert.match(p, /API\.put\("\/teaching\/class-teacher"/);
  assert.match(p, /<option value="">No class teacher<\/option>/);
  assert.match(src("src/moduleHubs.js"), /\{ label: "Who teaches what", page: "Teachers", route: "\/teaching-assignments" \}/);
  assert.match(src("src/App.jsx"), /path="\/teaching-assignments"[\s\S]{0,260}page="Teachers"[\s\S]{0,80}<TeachingAssignments \/>/);
  assert.match(src("src/utils/apiCache.js"), /"\/teaching", "\/teacher\/my-students",/);
  assert.match(src("src/guides/guides.js"), /id: "who-teaches-what"/);
});

test("Ranks: Class teachers panel on the Teachers tab (on top of the one rank); School Settings says one per class", () => {
  const r = src("src/pages/Ranks.jsx");
  assert.match(r, /\{kind === "teacher" && canManage && <ClassTeachersPanel notify=\{notify\} \/>\}/);
  const c = src("src/components/teaching/ClassTeachersPanel.jsx");
  assert.match(c, /One class teacher per class, on top of any rank above\./);
  assert.match(c, /API\.put\("\/teaching\/class-teacher", \{ class_id: c\.class_id, teacher_id: v \? Number\(v\) : null \}\)/);
  assert.match(src("src/pages/SchoolSettings.jsx"), /Each class has one class teacher, so the old one was replaced\./);
});

test("login: no circle around the fingerprint", () => {
  const css = src("src/components/dashboard/DashboardKit.jsx");
  const rule = css.match(/\.lg-bio-btn \{[^}]*\}/)[0];
  assert.match(rule, /border: 0;/);
  assert.match(rule, /background: transparent;/);
  assert.match(rule, /box-shadow: none;/);
  assert.doesNotMatch(rule, /border-radius: 50%/);
  assert.match(css, /\.lg-bio-btn\.is-scanning svg \{ animation: lgBioPulse/);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
