/* =========================================================
   STUDENT MARKS VIEW (update 77) — what the student's "Marks and grades" page shows.
   Pure functions (no React, no network) so scripts/test-student-marks.mjs can check them.

   The page has a picker:
     • "Report card" (default): the exam the admin picked under E-Assessments → Report card marks,
       every report-form subject listed; a compulsory subject with no mark is CRNM, a finished paper
       with no mark is AB, an optional subject not taken is "—" (the same rules as the report card);
     • any single exam or assessment the student has marks in (an e-assessment paper that is part of a
       main examination is grouped under that main examination);
     • "Trend": every subject across the student's exams, oldest to newest, with the change since the last one.

   Was (update 76 and before): every subject in the school was listed against ONE mark picked at random
   from all the student's marks, and the grade column showed CRNM for every mark released from an
   e-assessment, because those marks carry no stored grade (now worked out from the Grading System).
========================================================= */
import { getGradeForScore } from "./grading.js";
import { round2 } from "./format.js";

export const VIEW_REPORT = "report";
export const VIEW_TREND = "trend";

const has = (v) => v !== null && v !== undefined && v !== "" && !Number.isNaN(Number(v));
const norm = (s) => String(s || "").replace(/\s+/g, " ").trim().toLowerCase();
const isOptionalName = (name) => /\(\s*optional\s*\)/i.test(String(name || ""));

/** The exam a mark belongs to: { key, name, term, year }. */
export function examOf(m) {
  if (m && m.mainExamId != null) return { key: `exam:${m.mainExamId}`, name: m.mainExamName || "Examination" };
  if (m && m.assessmentId != null) return { key: `a:${m.assessmentId}`, name: m.assessmentName || m.examName || "Assessment" };
  return { key: "other", name: "Other marks" };
}

/** The student's exams, oldest first (by the first mark released in each). */
export function examsOf(marks) {
  const map = new Map();
  (Array.isArray(marks) ? marks : []).forEach((m, i) => {
    const e = examOf(m);
    const at = m && m.createdAt ? Date.parse(m.createdAt) : NaN;
    const order = Number.isFinite(at) ? at : i;
    const cur = map.get(e.key);
    if (!cur) map.set(e.key, { ...e, term: m?.term || "", year: m?.year || "", first: order, count: 1 });
    else { cur.count += 1; if (order < cur.first) cur.first = order; }
  });
  return [...map.values()].sort((a, b) => a.first - b.first);
}

/** Grade text for a percentage: the stored grade when there is one, otherwise the Grading System's band. */
export function gradeFor(mark, gradingSystem) {
  const stored = mark && mark.grade != null && String(mark.grade).trim() !== "" ? String(mark.grade).trim() : "";
  if (stored) return stored;
  if (!mark || !has(mark.percentage)) return "";
  const g = getGradeForScore(round2(mark.percentage), gradingSystem); // the grade of the number shown (49.5 shows 50, so its grade is 50's)
  return g.grade || g.label || ""; // like the report card: the band code first (e.g. "4", "ME2", "B")
}

/** Tone by percentage: 70+ success, pass mark+ warning, below pass danger. */
export function toneFor(pct, passMark = 40) {
  if (!has(pct)) return undefined;
  const v = Number(pct);
  if (v >= 70) return "success";
  if (v >= Number(passMark || 40)) return v >= 50 ? "info" : "warning";
  return "danger";
}

const rowFrom = (subject, m, gradingSystem) => ({
  subjectName: subject.name,
  code: subject.code || m?.subjectCode || "",
  optional: !!subject.optional,
  score: m && has(m.score) ? round2(m.score) : null,
  outOf: m && has(m.totalMarks) && Number(m.totalMarks) > 0 ? Number(m.totalMarks) : null,
  percentage: m && has(m.percentage) ? round2(m.percentage) : null,
  exact: m && has(m.percentage) ? Number(m.percentage) : null,
  grade: m && has(m.percentage) ? gradeFor(m, gradingSystem) : "",
  status: m && has(m.percentage) ? "marked" : "none",
});

/* Several marks for one subject in one view (a resit kept as a second row): the newest wins. */
const timeOf = (m) => { const t = m && m.createdAt ? Date.parse(m.createdAt) : NaN; return Number.isFinite(t) ? t : null; };
/* oldest first by the date the mark was saved (the report-card list comes newest first, the full list oldest first);
   marks without a date keep their place */
const byDate = (marks) => (marks || []).map((m, i) => [m, i]).sort((a, b) => {
  const ta = timeOf(a[0]), tb = timeOf(b[0]);
  return ta !== null && tb !== null && ta !== tb ? ta - tb : a[1] - b[1];
}).map(([m]) => m);
const latestByName = (marks) => {
  const map = new Map();
  for (const m of byDate(marks)) if (m && m.subjectName) map.set(norm(m.subjectName), m);
  return map;
};

/**
 * Report-card rows. source: /report-card-source ({ mode, name, subjects:[{name, code, optional, over}] }),
 * marks: /student/marks?reportCard=1, fallbackSubjects: /subjects (used when the source lists none).
 */
export function reportRows({ source, marks, fallbackSubjects, gradingSystem, optionalNames = new Set() }) {
  const byName = latestByName(marks);
  const list = Array.isArray(source?.subjects) && source.subjects.length
    ? source.subjects
    : (Array.isArray(fallbackSubjects) ? fallbackSubjects : []).filter((s) => byName.has(norm(s.name)));
  return list.map((s) => {
    const subject = { ...s, optional: !!s.optional || optionalNames.has(s.name) || isOptionalName(s.name) };
    const row = rowFrom(subject, byName.get(norm(s.name)), gradingSystem);
    if (row.status === "marked") return row;
    if (subject.optional) return { ...row, status: "optional" };
    return { ...row, status: s.over ? "absent" : "crnm" };
  });
}

/** One exam's rows: the subjects the student has a mark for in that exam (no CRNM: not every subject is in every test). */
export function examRows({ marks, examKey, gradingSystem, subjects = [] }) {
  const mine = (marks || []).filter((m) => examOf(m).key === examKey);
  const codes = new Map((subjects || []).map((s) => [norm(s.name), s.code || ""]));
  return [...latestByName(mine).values()]
    .map((m) => rowFrom({ name: m.subjectName, code: m.subjectCode || codes.get(norm(m.subjectName)) || "" }, m, gradingSystem))
    .sort((a, b) => String(a.code || "~").localeCompare(String(b.code || "~"), undefined, { numeric: true }) || a.subjectName.localeCompare(b.subjectName));
}

/**
 * Trend: { exams: [{key, name}] (oldest → newest, the last `limit`), rows: [{ subjectName, code, points: [pct|null…], last, change }] }.
 * change = the newest mark minus the one before it (both present), whole numbers.
 */
export function trendOf({ marks, limit = 6 }) {
  const exams = examsOf(marks).slice(-limit);
  const keys = exams.map((e) => e.key);
  const cells = new Map(); // subject -> Map(examKey -> mark)
  const meta = new Map();
  for (const m of byDate(marks)) {
    if (!m || !m.subjectName || !has(m.percentage)) continue;
    const k = examOf(m).key;
    if (!keys.includes(k)) continue;
    const n = norm(m.subjectName);
    if (!cells.has(n)) { cells.set(n, new Map()); meta.set(n, { subjectName: m.subjectName, code: m.subjectCode || "" }); }
    cells.get(n).set(k, m); // newest wins (oldest first from the server)
  }
  const rows = [...cells.entries()].map(([n, byExam]) => {
    const points = keys.map((k) => (byExam.has(k) ? round2(byExam.get(k).percentage) : null));
    const present = points.filter((p) => p !== null);
    const last = present.length ? present[present.length - 1] : null;
    const change = present.length >= 2 ? last - present[present.length - 2] : null;
    return { ...meta.get(n), points, last, change };
  }).sort((a, b) => String(a.code || "~").localeCompare(String(b.code || "~"), undefined, { numeric: true }) || a.subjectName.localeCompare(b.subjectName));
  return { exams, rows };
}

/** Average / highest / lowest of the rows that have a mark (whole numbers). */
export function summaryOf(rows) {
  const scored = (rows || []).filter((r) => r.exact !== null && r.exact !== undefined);
  if (!scored.length) return { avg: null, highest: null, lowest: null, count: 0 };
  const hi = scored.reduce((a, b) => (b.exact > a.exact ? b : a));
  const lo = scored.reduce((a, b) => (b.exact < a.exact ? b : a));
  const avgExact = scored.reduce((a, r) => a + r.exact, 0) / scored.length;
  return { avg: round2(avgExact), avgExact, highest: hi, lowest: lo, count: scored.length };
}
