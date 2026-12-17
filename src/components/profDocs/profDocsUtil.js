/* Professional documents (update 27): pure helpers shared by the teacher and office screens. */

export const STATUS_TONE = { draft: undefined, submitted: "warning", returned: "danger", approved: "success", missing: "danger" };
export const STATUS_LABEL = { draft: "Draft", submitted: "Submitted", returned: "Returned", approved: "Approved", missing: "Not started" };

/* "Scheme of Work" -> "Schemes of Work", "Record of Work Covered" -> "Records of Work Covered", "Unit Planner" -> "Unit Planners". */
export const plural = (t) => { const s = String(t || ""); return / of /i.test(s) ? s.replace(/^(\S+)/, "$1s") : `${s}s`; };

export const listToText = (v) => (Array.isArray(v) ? v.join("\n") : v == null ? "" : String(v));
export const textToList = (s) => String(s || "").split(/\n+/).map((x) => x.trim()).filter(Boolean);

/* The school-design outline format (Curriculum library -> Add / Copy and edit):
     ## Strand name
     - Sub strand name (6)          6 = lessons
       * specific learning outcome
       + learning experience
       ? key inquiry question
       @ teaching resources (optional, one line)
       % assessment (optional, one line)
   Returns { strands, errors }. */
export function parseOutline(text) {
  const strands = [];
  const errors = [];
  let strand = null;
  let sub = null;
  String(text || "").split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    if (line.startsWith("##")) {
      strand = { no: `${strands.length + 1}.0`, name: line.replace(/^#+\s*/, ""), subs: [] };
      if (!strand.name || strand.name.length > 200) errors.push(`Line ${i + 1}: strand name must be 1–200 characters.`);
      if (strands.length >= 60) errors.push(`Line ${i + 1}: no more than 60 strands are supported.`);
      strands.push(strand);
      sub = null;
      return;
    }
    if (line.startsWith("- ")) {
      if (!strand) { strand = { no: "1.0", name: "Strand 1", subs: [] }; strands.push(strand); }
      const m = line.slice(2).match(/^(.*?)\s*\((\d+)\)\s*$/);
      if (m && (Number(m[2]) < 1 || Number(m[2]) > 60)) errors.push(`Line ${i + 1}: lessons must be between 1 and 60.`);
      sub = { no: `${strands.length}.${strand.subs.length + 1}`, name: (m ? m[1] : line.slice(2)).trim(), lessons: m ? Number(m[2]) : 2, slo: [], exp: [], kiq: [] };
      if (!sub.name || sub.name.length > 200) errors.push(`Line ${i + 1}: topic name must be 1–200 characters.`);
      if (strand.subs.length >= 80) errors.push(`Line ${i + 1}: no more than 80 topics per strand are supported.`);
      strand.subs.push(sub);
      return;
    }
    if (line[0] === "@" || line[0] === "%") {
      if (!sub) { errors.push(`Line ${i + 1}: put resources and assessment under a topic.`); return; }
      const key = line[0] === "@" ? "resources" : "assessment";
      sub[key] = [sub[key], line.slice(1).trim()].filter(Boolean).join("; ");
      if (sub[key].length > (key === "resources" ? 600 : 300)) errors.push(`Line ${i + 1}: ${key} is too long (maximum ${key === "resources" ? 600 : 300} characters per topic).`);
      return;
    }
    const key = { "*": "slo", "+": "exp", "?": "kiq" }[line[0]];
    if (key) {
      if (!sub) { errors.push(`Line ${i + 1}: put outcomes, experiences and questions under a sub strand (a line starting with "- ").`); return; }
      const item = line.slice(1).trim();
      if (item.length > 600 || sub[key].length >= (key === "kiq" ? 6 : 20)) errors.push(`Line ${i + 1}: too many or too-long entries for this topic.`);
      sub[key].push(item);
      return;
    }
    errors.push(`Line ${i + 1}: start the line with ##, -, *, +, ?, @ or %`);
  });
  if (!strands.some((s) => s.subs.length)) errors.push("Add at least one sub strand (a line starting with \"- \").");
  return { strands, errors };
}

export function toOutline(design) {
  const out = [];
  for (const s of (design && design.strands) || []) {
    out.push(`## ${s.name}`);
    for (const sb of s.subs || []) {
      out.push(`- ${sb.name} (${sb.lessons || 2})`);
      for (const x of sb.slo || []) out.push(`  * ${x}`);
      for (const x of sb.exp || []) out.push(`  + ${x}`);
      for (const x of sb.kiq || []) out.push(`  ? ${x}`);
      if (sb.resources) out.push(`  @ ${String(sb.resources).replace(/\r?\n/g, "; ")}`);
      if (sb.assessment) out.push(`  % ${String(sb.assessment).replace(/\r?\n/g, "; ")}`);
    }
  }
  return out.join("\n");
}

/* Update 84: the term's capacity, counted exactly as the generator places lessons (backend utils/profDocsGen.js):
   teaching weeks from the start week to the last week, less the no-teaching weeks in that range, times lessons a week. */
const num = (v, d = 0) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? n : d; };
export function termCapacity({ weeks, perWeek, startWeek = 1, breaks }) {
  const W = Math.max(0, Math.min(20, num(weeks)));
  const P = Math.max(0, Math.min(15, num(perWeek)));
  if (!W || !P) return 0;
  const s = Math.max(1, Math.min(W, num(startWeek, 1) || 1));
  const off = new Set((breaks || []).map((b) => num(b && b.week)).filter((w) => w >= s && w <= W)).size;
  return Math.max(0, W - s + 1 - off) * P;
}
/* Lessons (hours) one sub strand takes: the teacher's number, else the design's, else 2; 1 to 60 (same as the generator). */
export const subLessons = (sb, override) => {
  const o = override && override[sb.no];
  const n = o != null && o !== "" ? num(o) : num(sb.lessons) || 2;
  return Math.max(1, Math.min(60, n || 1));
};
const subsOf = (design) => ((design && design.strands) || []).flatMap((s) => s.subs || []);
/* need = lessons the ticked sub strands take; have = what the term holds. */
export function termTally({ design, chosen, override, weeks, perWeek, startWeek, breaks }) {
  const have = termCapacity({ weeks, perWeek, startWeek, breaks });
  let need = 0;
  for (const sb of subsOf(design)) if (chosen && chosen.has(String(sb.no))) need += subLessons(sb, override);
  return { need, have, left: have - need, full: have > 0 && need === have, over: need > have, under: need < have };
}
/* Lessons a whole typed outline takes (Teacher Docs "Type my topics"). */
export const outlineLessons = (strands) => ((strands || []).flatMap((s) => s.subs || [])).reduce((t, sb) => t + subLessons(sb, null), 0);
/* Can the sub strand be ticked without going past the term? */
export function canTick({ design, chosen, override, no, have }) {
  const sb = subsOf(design).find((x) => String(x.no) === String(no));
  if (!sb) return { ok: false, lessons: 0, left: 0 };
  const t = termTally({ design, chosen, override, weeks: 1, perWeek: 1 });
  const left = have - t.need;
  const lessons = subLessons(sb, override);
  return { ok: lessons <= left, lessons, left, sub: sb };
}
/* "Fill the term in order": tick in teaching order until the next sub strand no longer fits.
   Returns the new set, the lessons used and the first sub strand that did not fit (or null). */
export function fillInOrder({ design, override, have }) {
  const chosen = new Set();
  let used = 0;
  for (const sb of subsOf(design)) {
    const n = subLessons(sb, override);
    if (used + n > have) return { chosen, used, next: sb, nextLessons: n };
    chosen.add(String(sb.no)); used += n;
  }
  return { chosen, used, next: null, nextLessons: 0 };
}
/* The most a ticked sub strand's lessons can be set to without passing the term. */
export function maxForSub({ design, chosen, override, no, have }) {
  const sb = subsOf(design).find((x) => String(x.no) === String(no));
  if (!sb) return 60;
  const t = termTally({ design, chosen, override, weeks: 1, perWeek: 1 });
  const others = t.need - (chosen.has(String(no)) ? subLessons(sb, override) : 0);
  return Math.max(1, Math.min(60, have - others));
}
/* Kept for older callers: lessons needed vs the term (now counted like the generator). */
export function capacityNote({ design, chosen, override, weeks, perWeek, startWeek, breaks }) {
  if (!design) return null;
  const t = termTally({ design, chosen, override, weeks, perWeek, startWeek, breaks });
  return { need: t.need, have: t.have, over: t.over };
}
/* "1 hour", "3 lessons" */
export const unitText = (n, hours, lessonWord = "lesson") => `${n} ${hours ? (n === 1 ? "hour" : "hours") : n === 1 ? lessonWord : `${lessonWord}s`}`;

export const docTitle = (d, kinds) => `${(kinds && kinds[d.kind]) || d.kind} · ${d.subject} · ${d.class_name}`;
export const fmtDate = (d) => {
  if (!d) return "";
  const x = new Date(d);
  return Number.isNaN(x.getTime()) ? String(d) : x.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

/* Update 47: outcomes can start with "By the end of the lesson, the learner should be able to:" (a switch per document,
   ON unless header.sloOpener is "off"; same rule as backend utils/profDocFormats.js). */
export const sloOpenerOn = (header) => !/^(off|0|false|no)$/i.test(String((header && header.sloOpener) ?? "").trim());
export const sloOpenerText = (format) => {
  const s = ((format && format.lesson && format.lesson.sections) || []).find((x) => x.key === "slo");
  return (s && s.hint) || "";
};
