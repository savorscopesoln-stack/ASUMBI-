// Update 79: a teacher sets an e-assessment for a subject they teach, for picked students; the admin approves it; it
// can count N marks towards a main exam; the teacher's Students page shows only their students and the subjects.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { blendFinal, blendExample, parseCountsWeight, pairKey, countsLine, toDatetimeLocal, isMusicSubject, isArtSubject } from "../src/components/eassessment/teacherAssessmentMath.js";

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
  assert.match(p, /Number\(a\.assigned_only\) === 1 \|\| a\.main_exam_id/);
  assert.match(p, /\{countsLine\(a\) && <div className="tea-counts-line">/);
  assert.match(p, /<Toast toast=\{toast\} \/>/);
});

test("admin: Approve / Reject (with a reason) on a teacher's assessment, and change how it counts", () => {
  const c = src("src/components/eassessment/CountsToExam.jsx");
  assert.match(c, /API\.put\(`\/e-assessments\/admin\/\$\{a\.id\}\/review`, \{ status, admin_comment/);
  assert.match(c, /Write why, so the teacher knows what to change\./);
  assert.match(c, /API\.put\(`\/e-assessments\/admin\/\$\{a\.id\}\/counts-to-exam`/);
  const card = src("src/components/eassessment/AssessmentCard.jsx");
  assert.match(card, /\{!teacherMode && <TeacherApproval a=\{a\} onDone=\{onReviewed\} showToast=\{showToast\} \/>\}/);
  assert.match(card, /\{onCounts && <CountsToExamRow a=\{a\} onChange=\{onCounts\} \/>\}/);
  assert.match(src("src/pages/AdminEAssessments.jsx"), /<CountsToExamPanel a=\{countsFor\}/);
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

test("update 81: the teacher's form has the admin's extras (password, deadline, setters, music / art, LMS, cover page)", () => {
  assert.equal(toDatetimeLocal(""), "");
  assert.equal(toDatetimeLocal("not a date"), "");
  assert.match(toDatetimeLocal("2026-12-01T08:30:00"), /^2026-12-01T08:30$/);
  assert.equal(isMusicSubject("Music"), true);
  assert.equal(isMusicSubject("Mathematics"), false);
  assert.equal(isArtSubject("Art & Craft"), true);
  assert.equal(isArtSubject("Creative Arts"), true);
  assert.equal(isArtSubject("Partnership"), false, "whole words only");
  const f = src("src/components/eassessment/TeacherAssessmentForm.jsx");
  assert.match(f, /body\.exam_password = form\.exam_password\.trim\(\);/);
  assert.match(f, /body\.questions_deadline = form\.questions_deadline \|\| null;/);
  assert.match(f, /body\.question_setter_teacher_ids = form\.setters;/);
  assert.match(f, /API\.get\("\/e-assessments\/teacher\/colleagues"\)/);
  assert.match(f, /body\.music_paper = musicOn;/);
  assert.match(f, /applyShareToNew\(\[\{ id: res\.data\?\.assessment_id, subject: pair\.subject \}\], lmsWeight\)/);
  assert.match(f, /<LmsSharePanel key=\{assessment\.id\}/);
  assert.match(f, /API\.post\(`\/e-assessments\/\$\{assessment\.id\}\/cover-page`/);
  assert.match(f, /API\.delete\(`\/e-assessments\/\$\{assessment\.id\}\/cover-page`\)/);
});

test("update 81: the teacher runs their own assessment with the admin's card; Start waits for approval; no Approve", () => {
  const p = src("src/pages/teacher/TeacherEAssessments.jsx");
  assert.match(p, /<SharedAssessmentCard\s+a=\{a\}\s+teacherMode/);
  for (const h of ["onStart", "onStop", "onAccess", "onToggleDesktop", "onToggleMusic", "onToggleArt", "onToggleWritingAid", "onToggleSecurity", "onSaveSeb", "onUploadSebConfig", "onRemoveSebConfig", "onStats", "onAttendance", "onDelete", "onAddQuestions"]) {
    assert.match(p, new RegExp(`${h}=\\{`), h);
  }
  assert.match(p, /<AccessScheduleForm a=\{ctl\.access\.a\}/);
  assert.match(p, /return <ConfirmProvider><TeacherEAssessmentsPage \/><\/ConfirmProvider>;/);
  const card = src("src/components/eassessment/AssessmentCard.jsx");
  assert.match(card, /const startBlocked = teacherMode && String\(a\.status \|\| ""\)\.toLowerCase\(\) !== "approved";/);
  assert.match(card, /disabled=\{isActive \|\| startBlocked\}/);
  const h = src("src/components/eassessment/useAssessmentControls.js");
  assert.doesNotMatch(h, /\/review`/, "the teacher's Start never approves");
  for (const u of ["toggle-active", "desktop-only", "/access`", "/security`", "/seb`", "/seb-config`", "/quick-stats`", "/attendance-pdf`", "delete-assessments", "music-paper", "art-paper", "writing-aids"]) assert.ok(h.includes(u), u);
  assert.match(src("src/pages/AdminEAssessments.jsx"), /import AssessmentCard, \{ AccessScheduleForm \} from "\.\.\/components\/eassessment\/AssessmentCard";/);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
