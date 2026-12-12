// Update 79: pure helpers for a teacher's assessment that counts towards a main examination (TeacherAssessmentForm.jsx).
// Same rule as the backend (utils/catExamShare.js): final = paper % x (100 - N)/100 + assessment % x N/100.

/** "subject_id:class_id" — one option per subject + class the teacher teaches */
export const pairKey = (p) => `${p?.subject_id}:${p?.class_id}`;

/** N from the box: a number more than 0 and less than 100 (2 decimals), otherwise null */
export function parseCountsWeight(v) {
  if (v === null || v === undefined || String(v).trim() === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0 || n >= 100) return null;
  return Math.round(n * 100) / 100;
}

/** The final subject percentage (null = did not sit the paper). catPct null = picked but not sat = 0. */
export function blendFinal(paperPct, catPct, weight) {
  if (paperPct === null || paperPct === undefined) return null;
  const w = parseCountsWeight(weight);
  if (!w) return Number(paperPct);
  const c = catPct === null || catPct === undefined ? 0 : Math.min(100, Math.max(0, Number(catPct)));
  return Number(paperPct) * (100 - w) / 100 + c * w / 100;
}

const nice = (n) => (Math.round(n * 100) / 100).toString();

/** The worked example shown under the box: 80 % here and 60 % in the paper. */
export function blendExample(weight, catPct = 80, paperPct = 60) {
  const w = parseCountsWeight(weight);
  if (!w) return null;
  return { cat: nice(w), paper: nice(100 - w), catPct, paperPct, result: nice(Math.round(blendFinal(paperPct, catPct, w) * 100) / 100) };
}

/** "Counts for 30 marks of Mathematics in End term 3" — the line on the assessment cards */
export function countsLine(a) {
  const w = Number(a?.counts_to_weight);
  if (!(w > 0) || !a?.counts_to_exam_id) return null;
  return `Counts for ${nice(w)} marks of ${a.subject || "the subject"} in ${a.counts_to_exam_name || "the main exam"}`;
}

// Update 81: the extras the teacher's form shares with the admin's.
/** A server DATETIME as the value an <input type="datetime-local"> wants (local time, no seconds). */
export function toDatetimeLocal(v) {
  if (!v) return "";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
/** Same guesses as the server makes when a new assessment is saved (eAssessment.controller.js). */
export const isMusicSubject = (subject) => /music/i.test(String(subject || ""));
const ART_SUBJECT_RE = /\b(art|arts|craft|crafts|visual art|visual arts|creative arts?|fine art|art\s*(and|&)\s*craft|art\s*(and|&)\s*design)\b/i;
export const isArtSubject = (subject) => ART_SUBJECT_RE.test(String(subject || ""));
