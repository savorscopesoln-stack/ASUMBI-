// Update 79: a teacher sets an e-assessment for a subject they teach, for picked students; the admin approves it; it
// can count N marks towards a main exam; the teacher's Students page shows only their students and the subjects.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { blendFinal, blendExample, parseCountsWeight, pairKey, countsLine } from "../src/components/eassessment/teacherAssessmentMath.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = (f) => fs.readFileSync(path.join(here, "..", f), "utf8");
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  ok   ${name}`); }
  catch (e) { failed += 1; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
console.log("teacher assessments counting towards the main exam (update 79)");

test("the split: N = 30, assessment 80 %, exam 60 % -> 66 %; not sat = 0 for the part; no N = exam in full", () => {
  assert.equal(Math.round(blendFinal(60, 80, 30) * 100) / 100, 66);
  assert.equal(Math.round(blendFinal(60, null, 30) * 100) / 100, 42);
  assert.equal(blendFinal(60, 80, ""), 60);
  assert.equal(blendFinal(null, 80, 30), null);
  assert.deepEqual(blendExample(30), { cat: "30", paper: "70", catPct: 80, paperPct: 60, result: "66" });
  assert.equal(blendExample(0), null);
  assert.equal(parseCountsWeight("100"), null);
  assert.equal(parseCountsWeight("12.5"), 12.5);
  assert.equal(pairKey({ subject_id: 4, class_id: 9 }), "4:9");
  assert.equal(countsLine({ counts_to_weight: 30, counts_to_exam_id: 2, subject: "Mathematics", counts_to_exam_name: "End term 3" }), "Counts for 30 marks of Mathematics in End term 3");
  assert.equal(countsLine({ counts_to_weight: null, counts_to_exam_id: 2 }), null);
});

test("teacher form: only their subjects + classes, 'Ask the admin…' when none, picked students, counting fields", () => {
  const f = src("src/components/eassessment/TeacherAssessmentForm.jsx");
  assert.match(f, /API\.get\("\/e-assessments\/teacher\/setup"\)/);
  assert.match(f, /Ask the admin to assign you your subjects and classes\./);
  assert.match(f, /\/e-assessments\/teacher\/class-students\?class_id=\$\{classId\}/);
  assert.match(f, /Pick at least one student who sits this assessment\./);
  assert.match(f, /student_ids: \[\.\.\.picked\]/);
  assert.match(f, /counts_to_exam_id: form\.counts \? Number\(form\.exam_id\) : null, counts_to_weight: form\.counts \? weightN : null/);
  assert.match(f, /only the admin can change how it counts/);
  assert.match(f, /Students you didn&apos;t pick keep the exam paper out of 100/);
  assert.match(f, /\{editing \? "Save changes" : "Send for approval"\}/);
  assert.doesNotMatch(f, /#2F7F7A/, "the house teal comes from --accent-2");
});

test("teacher page: New assessment button, edit own assessments, the counting line on the card", () => {
  const p = src("src/pages/teacher/TeacherEAssessments.jsx");
  assert.match(p, /onClick=\{\(\) => setFormFor\("new"\)\}>New assessment<\/Button>/);
  assert.match(p, /Number\(a\.assigned_only\) !== 1 && !a\.main_exam_id && \(/);
  assert.match(p, /\{countsLine\(a\) && <div className="tea-counts-line">/);
  assert.match(p, /<Toast toast=\{toast\} \/>/);
});

test("admin: Approve / Reject (with a reason) on a teacher's assessment, and change how it counts", () => {
  const c = src("src/components/eassessment/CountsToExam.jsx");
  assert.match(c, /API\.put\(`\/e-assessments\/admin\/\$\{a\.id\}\/review`, \{ status, admin_comment/);
  assert.match(c, /Write why, so the teacher knows what to change\./);
  assert.match(c, /API\.put\(`\/e-assessments\/admin\/\$\{a\.id\}\/counts-to-exam`/);
  const a = src("src/pages/AdminEAssessments.jsx");
  assert.match(a, /<TeacherApproval a=\{a\} onDone=\{onReviewed\} showToast=\{showToast\} \/>/);
  assert.match(a, /\{onCounts && <CountsToExamRow a=\{a\} onChange=\{onCounts\} \/>\}/);
  assert.match(a, /<CountsToExamPanel a=\{countsFor\}/);
});

test("Students page: only the students the teacher teaches, the subject column, class teacher tag, filters", () => {
  const s = src("src/pages/teacher/TeacherStudents.jsx");
  assert.match(s, /API\.get\("\/teacher\/my-students"\)/);
  assert.doesNotMatch(s, /API\.get\("\/students"\)/);
  assert.match(s, /<th>Subject you teach<\/th>/);
  assert.match(s, /<Badge tone="info">Class teacher<\/Badge>/);
  assert.match(s, /aria-label="Filter by subject"/);
  assert.match(s, /aria-label="Filter by class"/);
  assert.match(src("src/utils/routePrefetch.js"), /\["\/teacher\/students", \[P\.TeacherStudents\], \(\) => \[\["\/teacher\/my-students"\]\]\]/);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
