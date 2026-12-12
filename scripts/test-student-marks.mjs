// Student "Subject breakdown" (update 77): marks show (no false CRNM), nearest whole number, report card / one exam / trend.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const { VIEW_REPORT, VIEW_TREND, examOf, examsOf, gradeFor, toneFor, reportRows, examRows, trendOf, summaryOf } = await import("../src/utils/studentMarksView.js");
const { round2, fmt2 } = await import("../src/utils/format.js");

const here = path.dirname(fileURLToPath(import.meta.url));
const src = (f) => fs.readFileSync(path.join(here, "..", "src", f), "utf8");
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  ok   ${name}`); }
  catch (e) { failed += 1; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
console.log("student marks (update 77)");

const GS = { gradeBands: [{ minScore: 80, grade: "EE", label: "Exceeding" }, { minScore: 50, grade: "ME", label: "Meeting" }, { minScore: 0, grade: "BE", label: "Below" }] };
const mk = (o) => ({ subjectName: "Mathematics", score: 40, totalMarks: 60, percentage: 66.67, grade: null, createdAt: "2026-03-01T08:00:00Z", ...o });
const marks = [
  mk({ subjectName: "Mathematics", percentage: 60, mainExamId: 1, mainExamName: "Opener", createdAt: "2026-01-20T08:00:00Z" }),
  mk({ subjectName: "English", percentage: 49.5, mainExamId: 1, mainExamName: "Opener", createdAt: "2026-01-20T09:00:00Z", subjectCode: "101" }),
  mk({ subjectName: "Mathematics", percentage: 66.67, mainExamId: 2, mainExamName: "Mid term", createdAt: "2026-03-01T08:00:00Z", subjectCode: "121" }),
  mk({ subjectName: "English", percentage: 72.4, mainExamId: 2, mainExamName: "Mid term", createdAt: "2026-03-01T09:00:00Z", subjectCode: "101" }),
  mk({ subjectName: "Science", percentage: 80, assessmentId: 9, assessmentName: "CAT 1", createdAt: "2026-02-10T08:00:00Z" }),
];

test("scores are the nearest whole number, not rounded down", () => {
  assert.equal(round2(66.67), 67);
  assert.equal(round2(66.4), 66);
  assert.equal(round2(49.5), 50);
  assert.equal(round2(null), null);
  assert.equal(fmt2(72.5), "73");
});

test("exams: main examination, assessment, oldest first", () => {
  assert.deepEqual(examOf(marks[0]), { key: "exam:1", name: "Opener" });
  assert.deepEqual(examOf(marks[4]), { key: "a:9", name: "CAT 1" });
  assert.deepEqual(examsOf(marks).map((e) => e.key), ["exam:1", "a:9", "exam:2"]);
  assert.equal(VIEW_REPORT, "report");
  assert.equal(VIEW_TREND, "trend");
});

test("report card: a subject with a mark shows it (name matching ignores case and spaces) — no CRNM", () => {
  const source = { mode: "exam", subjects: [{ name: "Mathematics", code: "121" }, { name: " english ", code: "101" }, { name: "Kiswahili", code: "102" }, { name: "French (Optional)" }] };
  const rows = reportRows({ source, marks: marks.filter((m) => m.mainExamId === 2), gradingSystem: GS });
  const by = Object.fromEntries(rows.map((r) => [r.subjectName.trim(), r]));
  assert.equal(by.Mathematics.status, "marked");
  assert.equal(by.Mathematics.percentage, 67);
  assert.equal(by.Mathematics.exact, 66.67);
  assert.equal(by.english.percentage, 72);
  assert.equal(by.Kiswahili.status, "crnm", "a compulsory subject with no mark is CRNM");
  assert.equal(by["French (Optional)"].status, "optional");
  const over = reportRows({ source: { subjects: [{ name: "Kiswahili", over: true }] }, marks: [], gradingSystem: GS });
  assert.equal(over[0].status, "absent");
});

test("a resit: the newest mark wins whichever order the server sends", () => {
  const two = [mk({ subjectName: "Mathematics", percentage: 81, createdAt: "2026-03-05T08:00:00Z" }), mk({ subjectName: "Mathematics", percentage: 40, createdAt: "2026-03-01T08:00:00Z" })];
  const rows = reportRows({ source: { subjects: [{ name: "Mathematics" }] }, marks: two, gradingSystem: GS });
  assert.equal(rows[0].percentage, 81);
  assert.equal(reportRows({ source: { subjects: [{ name: "Mathematics" }] }, marks: [...two].reverse(), gradingSystem: GS })[0].percentage, 81);
});

test("a mark with no stored grade gets one from the Grading System", () => {
  assert.equal(gradeFor({ percentage: 66.67 }, GS), "ME");
  assert.equal(gradeFor({ percentage: 66.67, grade: "B+" }, GS), "B+");
  assert.equal(gradeFor({ percentage: null }, GS), "");
  assert.equal(gradeFor({ percentage: 49.5 }, GS), "ME", "49.5 shows as 50, so it gets 50's grade");
});

test("report card with no subject list: the school's subjects that have a mark", () => {
  const rows = reportRows({ source: { mode: "none", subjects: [] }, marks, fallbackSubjects: [{ name: "Mathematics" }, { name: "Art" }], gradingSystem: GS });
  assert.deepEqual(rows.map((r) => r.subjectName), ["Mathematics"]);
  assert.equal(rows[0].percentage, 67, "the newest mark");
});

test("one exam: only that exam's subjects, by code", () => {
  const rows = examRows({ marks, examKey: "exam:1", gradingSystem: GS, subjects: [{ name: "Mathematics", code: "121" }] });
  assert.deepEqual(rows.map((r) => [r.subjectName, r.code, r.percentage]), [["English", "101", 50], ["Mathematics", "121", 60]]);
  assert.ok(rows.every((r) => r.status === "marked"));
});

test("trend: subjects across exams with the change since the one before", () => {
  const t = trendOf({ marks });
  assert.deepEqual(t.exams.map((e) => e.name), ["Opener", "CAT 1", "Mid term"]);
  const eng = t.rows.find((r) => r.subjectName === "English");
  assert.deepEqual(eng.points, [50, null, 72]);
  assert.equal(eng.last, 72);
  assert.equal(eng.change, 22);
  const sci = t.rows.find((r) => r.subjectName === "Science");
  assert.equal(sci.change, null);
  assert.equal(trendOf({ marks, limit: 2 }).exams.length, 2);
});

test("summary: average of the exact marks, then the nearest whole number", () => {
  const s = summaryOf([{ exact: 66.67 }, { exact: 72.4 }, { exact: null }]);
  assert.equal(s.count, 2);
  assert.equal(s.avg, 70); // 69.535
  assert.equal(s.highest.exact, 72.4);
  assert.equal(summaryOf([]).avg, null);
});

test("tones follow the pass mark", () => {
  assert.equal(toneFor(75, 40), "success");
  assert.equal(toneFor(55, 40), "info");
  assert.equal(toneFor(45, 40), "warning");
  assert.equal(toneFor(30, 40), "danger");
  assert.equal(toneFor(null, 40), undefined);
});

test("the page: a picker with the report card, each exam and the trend; dashboard uses each subject's newest mark", () => {
  const page = src("pages/Student/StudentMarks.jsx");
  assert.match(page, /dc-select/);
  assert.match(page, /VIEW_TREND/);
  assert.match(page, /reportCard/);
  assert.doesNotMatch(page, /Math\.floor/);
  const dash = src("pages/Student/StudentDashboard.jsx");
  assert.match(dash, /latestBySubject/);
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
