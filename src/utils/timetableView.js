/* =========================================================================
   Timetable views (frontend). The same slot model as the generator
   (backend utils/timetableSolver.js): a position is (day, slot) where slot
   counts only LESSON periods; breaks and lunch sit between slots.
========================================================================= */

export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function slotMap(periods) {
  const lessonIdx = [];
  (periods || []).forEach((p, i) => { if (p.kind === "lesson") lessonIdx.push(i); });
  const slotOfPeriod = new Map(lessonIdx.map((pi, s) => [pi, s]));
  return { lessonIdx, slotOfPeriod, S: lessonIdx.length };
}

/* "2111" -> [2,1,1,1]; else perWeek/doubles (mirrors the backend). */
export function cardLengths(l) {
  const pattern = String(l.pattern || "").replace(/\s+/g, "");
  if (pattern) return /^[1-4]+$/.test(pattern) ? pattern.split("").map(Number).sort((a, b) => b - a) : null;
  const perWeek = Number.parseInt(l.perWeek, 10) || 0, doubles = Number.parseInt(l.doubles, 10) || 0;
  if (perWeek < 1 || doubles < 0 || doubles * 2 > perWeek) return null;
  return [...Array(doubles).fill(2), ...Array(perWeek - doubles * 2).fill(1)];
}
export const lessonPeriods = (l) => (cardLengths(l) || []).reduce((a, b) => a + b, 0);

export function buildCards(project) {
  const out = [];
  for (const l of project?.lessons || []) (cardLengths(l) || []).forEach((len, i) => out.push({ id: `${l.id}-${i + 1}`, lessonId: l.id, subjectId: l.subjectId, classIds: l.classIds || [], teacherIds: l.teacherIds || [], roomId: l.roomId || null, len }));
  return out;
}

export function lookups(project) {
  const m = (list) => new Map((list || []).map((x) => [String(x.id), x]));
  return { subjects: m(project?.subjects), classes: m(project?.classes), teachers: m(project?.teachers), rooms: m(project?.rooms), cards: new Map(buildCards(project).map((c) => [c.id, c])) };
}

export const entityList = (project, kind) => (kind === "class" ? project?.classes : kind === "teacher" ? project?.teachers : project?.rooms) || [];

/* grid[day][slot] = [{ card, placement, part }] for one class / teacher / room ("all" = every card). */
export function gridFor(project, placements, kind, id) {
  const { S } = slotMap(project?.periods);
  const L = lookups(project);
  const grid = (project?.days || []).map(() => Array.from({ length: S }, () => []));
  for (const p of placements || []) {
    const card = L.cards.get(p.cardId);
    if (!card) continue;
    const hit = kind === "class" ? card.classIds.includes(id) : kind === "teacher" ? card.teacherIds.includes(id) : kind === "room" ? card.roomId === id : true;
    if (!hit) continue;
    for (let k = 0; k < card.len; k++) if (grid[p.day] && grid[p.day][p.slot + k]) grid[p.day][p.slot + k].push({ card, placement: p, part: k });
  }
  return grid;
}

const names = (map, ids) => ids.map((i) => (map.get(String(i)) || {}).name || i).join(", ");
export const subjectLabel = (L, card) => { const s = L.subjects.get(String(card.subjectId)) || {}; return s.short || s.name || card.subjectId; };

/* The second line of a cell: what the viewer does not already know. */
export function cellDetail(L, card, kind) {
  const parts = [];
  if (kind !== "class") parts.push(names(L.classes, card.classIds));
  if (kind !== "teacher" && card.teacherIds.length) parts.push(names(L.teachers, card.teacherIds));
  if (kind !== "room" && card.roomId) parts.push((L.rooms.get(String(card.roomId)) || {}).name || card.roomId);
  return parts.filter(Boolean).join(" · ");
}

/* { head, body } for PDF / CSV: one row per day, one column per period (breaks included). */
export function tableData(project, placements, kind, id) {
  const L = lookups(project);
  const { slotOfPeriod } = slotMap(project.periods);
  const grid = gridFor(project, placements, kind, id);
  const head = ["Day", ...project.periods.map((p) => `${p.label}${p.start ? ` ${p.start}-${p.end}` : ""}`)];
  const body = project.days.map((d, di) => [d, ...project.periods.map((p, pi) => {
    if (p.kind !== "lesson") return p.kind === "lunch" ? "LUNCH" : "BREAK";
    const cell = grid[di][slotOfPeriod.get(pi)] || [];
    return cell.map((x) => [subjectLabel(L, x.card), cellDetail(L, x.card, kind)].filter(Boolean).join(" - ")).join(" / ");
  })]);
  return { head, body };
}

/* Minutes from "HH:MM". */
export const minutes = (t) => { const m = /^(\d{2}):(\d{2})$/.exec(String(t || "")); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };

/* Course meetings [{day,start,end,...}] grouped per day in day order. */
export function byDay(rows, days = DAY_NAMES) {
  const out = days.map((d) => ({ day: d, items: [] }));
  for (const r of rows || []) { const g = out.find((x) => x.day === r.day); if (g) g.items.push(r); }
  out.forEach((g) => g.items.sort((a, b) => minutes(a.start) - minutes(b.start)));
  return out;
}
