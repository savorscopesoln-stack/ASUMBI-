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
  for (const l of project?.lessons || []) (cardLengths(l) || []).forEach((len, i) => out.push({ id: `${l.id}-${i + 1}`, lessonId: l.id, subjectId: l.subjectId, classIds: l.classIds || [], teacherIds: l.teacherIds || [], roomId: l.roomId || null, group: l.group || "", together: l.together || "", len }));
  return out;
}

export function lookups(project) {
  const m = (list) => new Map((list || []).map((x) => [String(x.id), x]));
  return { subjects: m(project?.subjects), classes: m(project?.classes), teachers: m(project?.teachers), rooms: m(project?.rooms), cards: new Map(buildCards(project).map((c) => [c.id, c])) };
}

export const entityList = (project, kind) => (kind === "class" ? project?.classes : kind === "teacher" ? project?.teachers : kind === "department" ? departmentList(project) : project?.rooms) || [];

/* Departments for "who is where": the school's departments (Subjects tab), then every taught subject on its own.
   ids: "d:<departmentId>" | "s:<subjectId>". */
export function departmentList(project) {
  if (!project) return [];
  const taught = new Set((project.lessons || []).map((l) => String(l.subjectId)));
  const deps = (project.departments || []).filter((d) => (d.subjectIds || []).length).map((d) => ({ id: `d:${d.id}`, name: `${d.name} department` }));
  const subs = (project.subjects || []).filter((x) => taught.has(String(x.id))).map((x) => ({ id: `s:${x.id}`, name: x.name }));
  return [...deps, ...subs];
}
export function departmentSubjects(project, id) {
  const v = String(id || "");
  if (v.startsWith("s:")) return new Set([v.slice(2)]);
  const d = (project?.departments || []).find((x) => `d:${x.id}` === v);
  return new Set((d ? d.subjectIds : []).map(String));
}

/* grid[day][slot] = [{ card, placement, part }] for one class / teacher / room ("all" = every card). */
export function gridFor(project, placements, kind, id) {
  const { S } = slotMap(project?.periods);
  const L = lookups(project);
  const grid = (project?.days || []).map(() => Array.from({ length: S }, () => []));
  let depSubs = null;
  for (const p of placements || []) {
    const card = L.cards.get(p.cardId);
    if (!card) continue;
    const hit = kind === "class" ? card.classIds.includes(id) : kind === "teacher" ? card.teacherIds.includes(id) : kind === "room" ? card.roomId === id
      : kind === "department" ? (depSubs || (depSubs = departmentSubjects(project, id))).has(String(card.subjectId)) : true;
    if (!hit) continue;
    for (let k = 0; k < card.len; k++) if (grid[p.day] && grid[p.day][p.slot + k]) grid[p.day][p.slot + k].push({ card, placement: p, part: k });
  }
  return grid;
}

const names = (map, ids) => ids.map((i) => (map.get(String(i)) || {}).name || i).join(", ");
/* A teacher's short label on a card: the code set on the Teachers tab (a staff number or initials), else the name. */
export const teacherLabel = (L, id) => { const t = L.teachers.get(String(id)) || {}; return t.code || t.name || String(id); };
export const teacherLabels = (L, ids) => (ids || []).map((i) => teacherLabel(L, i)).join(", ");
/* The label of a break column. */
export const breakLabel = (p) => (p.kind === "lunch" ? "LUNCH" : p.kind === "games" ? "GAMES" : "BREAK");
export const subjectLabel = (L, card) => { const s = L.subjects.get(String(card.subjectId)) || {}; const base = s.short || s.name || card.subjectId; const g = String(card.group || "").trim(); return g && ![s.name, s.short].some((x) => String(x || "").toLowerCase() === g.toLowerCase()) ? `${base} (${g})` : base; };

/* Do the cards sharing one period clash? Only the groups of one "run together" block may share a
   period (distinct groups, distinct teachers and rooms); anything else is a clash. entries = [{card}] */
export function cellClash(entries, kind) {
  if (!entries || entries.length < 2) return false;
  if (kind === "department") { // several teachers of a department at once is normal; one teacher twice is not
    const t = new Set();
    for (const { card } of entries) {
      if (card.together && entries.some((o) => o.card !== card && o.card.together === card.together)) continue;
      for (const x of card.teacherIds) { if (t.has(x)) return true; t.add(x); }
    }
    return false;
  }
  const first = entries[0].card.together;
  if (!first || entries.some(({ card }) => card.together !== first)) return true;
  if (kind === "class" && new Set(entries.map(({ card }) => card.group || "")).size !== entries.length) return true;
  const t = new Set(), r = new Set();
  for (const { card } of entries) {
    for (const x of card.teacherIds) { if (t.has(x)) return true; t.add(x); }
    if (card.roomId) { if (r.has(card.roomId)) return true; r.add(card.roomId); }
  }
  return kind === "teacher" || kind === "room"; // one teacher / room in two cards of a block is still a clash
}

/* Same cards (by id) in two cells? Used to draw a split double as one wide cell. */
export const sameCards = (a, b) => (a || []).length > 0 && (a || []).length === (b || []).length && (a || []).every((x) => (b || []).some((y) => y.card.id === x.card.id));

/* Periods a week a class needs: every lesson once, except that the lessons of one "run together" block share their periods. */
export function classNeed(lessons, classId) {
  const blocks = new Map();
  for (const l of lessons || []) if (l.together) blocks.set(l.together, (blocks.get(l.together) || 0) + 1);
  let n = 0;
  const seen = new Set();
  for (const l of lessons || []) {
    if (!(l.classIds || []).includes(classId)) continue;
    if (blocks.get(l.together) > 1) { if (seen.has(l.together)) continue; seen.add(l.together); }
    n += lessonPeriods(l);
  }
  return n;
}

/* How many periods of each lesson one class / teacher / room has in the week, against what the setup asks for.
   -> [{ key, label, detail, placed, needed }] sorted by label. Run-together lessons of one class count once each (they are its groups). */
export function periodCounts(project, placements, kind, id) {
  const L = lookups(project);
  const out = new Map();
  const lessonById = new Map((project?.lessons || []).map((l) => [String(l.id), l]));
  const mine = (l) => (kind === "class" ? (l.classIds || []).includes(id) : kind === "teacher" ? (l.teacherIds || []).includes(id) : kind === "room" ? l.roomId === id
    : kind === "department" ? departmentSubjects(project, id).has(String(l.subjectId)) : false);
  for (const l of project?.lessons || []) {
    if (!mine(l)) continue;
    const s = L.subjects.get(String(l.subjectId)) || {};
    const label = subjectLabel(L, { subjectId: l.subjectId, group: l.group });
    const detail = kind === "class" ? names(L.teachers, l.teacherIds || []) : names(L.classes, l.classIds || []);
    const key = kind === "class" ? `${l.subjectId}|${l.group || ""}` : `${l.subjectId}|${l.group || ""}|${(l.classIds || []).join(",")}`;
    const row = out.get(key) || { key, label, name: s.name || label, detail, placed: 0, needed: 0 };
    row.needed += lessonPeriods(l);
    out.set(key, row);
  }
  for (const p of placements || []) {
    const card = L.cards.get(p.cardId);
    const l = card && lessonById.get(String(card.lessonId));
    if (!l || !mine(l)) continue;
    const key = kind === "class" ? `${l.subjectId}|${l.group || ""}` : `${l.subjectId}|${l.group || ""}|${(l.classIds || []).join(",")}`;
    if (out.has(key)) out.get(key).placed += card.len;
  }
  return [...out.values()].sort((a, b) => a.label.localeCompare(b.label) || a.detail.localeCompare(b.detail));
}

/* The second line of a cell: what the viewer does not already know. */
export function cellDetail(L, card, kind) {
  if (kind === "department") return [names(L.classes, card.classIds), ((L.subjects.get(String(card.subjectId)) || {}).short || (L.subjects.get(String(card.subjectId)) || {}).name || "")].filter(Boolean).join(" · ");
  const parts = [];
  if (kind !== "class") parts.push(names(L.classes, card.classIds));
  if (kind !== "teacher" && card.teacherIds.length) parts.push(teacherLabels(L, card.teacherIds));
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
    if (p.kind !== "lesson") return breakLabel(p);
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
