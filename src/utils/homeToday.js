/* =========================================================================
   HOME PAGES (update 69) — pure helpers behind the "Today" parts of the admin, teacher and student homes.
   No React here (Node tests import it): today's lessons from a published timetable, what is on now and
   next, due-date wording with a tone, and the payment status words used by the status chips.
========================================================================= */
import { DAY_NAMES, gridFor, lookups, slotMap, subjectLabel, cellDetail, minutes } from "./timetableView.js";

export const firstName = (name, fallback = "there") => String(name || "").trim().split(/\s+/)[0] || fallback;

export const dayNameOf = (date = new Date()) => DAY_NAMES[(date.getDay() + 6) % 7];

const nowMinutes = (date) => date.getHours() * 60 + date.getMinutes();

/* Today's lessons for one class or teacher from the published timetable (fixed-timetable schools).
   A double lesson is one row from its first period's start to its last period's end.
   -> [{ key, start, end, period, title, detail }] in time order. */
export function lessonsToday(project, placements, kind, id, date = new Date()) {
  if (!project || !Array.isArray(project.days) || !Array.isArray(project.periods) || id == null) return [];
  const today = dayNameOf(date).toLowerCase();
  const di = project.days.findIndex((d) => String(d).trim().toLowerCase() === today);
  if (di < 0) return [];
  const grid = gridFor(project, placements || [], kind, String(id));
  const { lessonIdx } = slotMap(project.periods);
  const L = lookups(project);
  const out = [];
  (grid[di] || []).forEach((entries, slot) => {
    if (!entries || !entries.length) return;
    const per = project.periods[lessonIdx[slot]] || {};
    const e = entries[0];
    const prev = out[out.length - 1];
    if (e.part > 0 && prev && prev.cardId === e.card.id) { prev.end = per.end || prev.end; return; }
    const titles = [...new Set(entries.map((x) => subjectLabel(L, x.card)))];
    out.push({
      key: `${di}-${slot}-${e.card.id}`, cardId: e.card.id, start: per.start || "", end: per.end || "",
      period: per.label || "", title: titles.join(" / "), detail: cellDetail(L, e.card, kind),
    });
  });
  return out;
}

/* Today's meetings from a personal course timetable (course-registration colleges):
   rows = [{ day, start, end, code, title, venue, kind }]. */
export function coursesToday(rows, date = new Date()) {
  const today = dayNameOf(date).toLowerCase();
  return (rows || [])
    .filter((r) => String(r.day || "").trim().toLowerCase() === today)
    .map((r, i) => ({ key: `c-${i}-${r.code}`, start: r.start || "", end: r.end || "", period: r.kind || "", title: [r.code, r.title].filter(Boolean).join(" · "), detail: r.venue || "" }))
    .sort((a, b) => (minutes(a.start) ?? 0) - (minutes(b.start) ?? 0));
}

/* Which lesson is on now and which is next. Each row gets state "done" | "now" | "next" | "later". */
export function dayState(rows, date = new Date()) {
  const t = nowMinutes(date);
  let current = null, next = null;
  const list = (rows || []).map((r) => {
    const s = minutes(r.start), e = minutes(r.end);
    let state = "later";
    if (s != null && e != null && t >= s && t < e) state = "now";
    else if (e != null && t >= e) state = "done";
    return { ...r, state };
  });
  for (const r of list) {
    if (r.state === "now" && !current) current = r;
    if (r.state === "later" && !next) { next = r; r.state = "next"; }
  }
  return { rows: list, current, next, remaining: list.filter((r) => r.state !== "done").length };
}

/* "in 25 min" / "in 2 h 10 min" until a HH:MM time today (null once it has passed). */
export function startsIn(hhmm, date = new Date()) {
  const s = minutes(hhmm);
  if (s == null) return null;
  const d = s - nowMinutes(date);
  if (d <= 0) return null;
  if (d < 60) return `in ${d} min`;
  const h = Math.floor(d / 60), m = d % 60;
  return m ? `in ${h} h ${m} min` : `in ${h} h`;
}

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/* Due-date words and a tone: overdue (danger), due today / tomorrow / within 3 days (warning, the amber
   "due soon"), later (muted). */
export function dueInfo(dueAt, now = new Date()) {
  if (!dueAt) return { text: "No due date", tone: "muted", status: "open" };
  const due = new Date(dueAt);
  if (Number.isNaN(due.getTime())) return { text: "No due date", tone: "muted", status: "open" };
  const time = due.toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" });
  if (due.getTime() < now.getTime()) {
    const days = Math.round((startOfDay(now) - startOfDay(due)) / 86400000);
    return { text: days <= 0 ? `Was due today ${time}` : days === 1 ? "Was due yesterday" : `Was due ${days} days ago`, tone: "danger", status: "overdue" };
  }
  const days = Math.round((startOfDay(due) - startOfDay(now)) / 86400000);
  if (days === 0) return { text: `Due today ${time}`, tone: "warning", status: "soon" };
  if (days === 1) return { text: `Due tomorrow ${time}`, tone: "warning", status: "soon" };
  if (days <= 3) return { text: `Due in ${days} days`, tone: "warning", status: "soon" };
  return { text: `Due ${due.toLocaleDateString("en-KE", { weekday: "short", day: "numeric", month: "short" })}`, tone: "muted", status: "open" };
}

/* Status chip words, tone and icon name: always colour AND a word (never colour alone). */
export const STATUS = {
  paid: { label: "Paid", tone: "success", icon: "check" },
  pending: { label: "Pending", tone: "warning", icon: "clock" },
  overdue: { label: "Overdue", tone: "danger", icon: "alert" },
  soon: { label: "Due soon", tone: "warning", icon: "clock" },
  open: { label: "Open", tone: "info", icon: "dot" },
  unmatched: { label: "Unmatched", tone: "danger", icon: "alert" },
  reversed: { label: "Reversed", tone: "muted", icon: "undo" },
  failed: { label: "Failed", tone: "danger", icon: "x" },
  done: { label: "Done", tone: "success", icon: "check" },
  now: { label: "Now", tone: "primary", icon: "dot" },
  next: { label: "Next", tone: "teal", icon: "arrow" },
};
export const statusOf = (key) => STATUS[String(key || "").toLowerCase()] || { label: String(key || "—"), tone: "muted", icon: "dot" };

export const CHANNEL_LABEL = { mpesa: "M-Pesa", "m-pesa": "M-Pesa", bank: "Bank", cash: "Cash", cheque: "Cheque", card: "Card", manual: "Manual" };
export const channelLabel = (c) => CHANNEL_LABEL[String(c || "").toLowerCase()] || (c ? String(c) : "—");

/* Upcoming items within `days` days, soonest first: [{ date: "YYYY-MM-DD", ... }]. */
export function upcomingWithin(items, days = 14, now = new Date(), dateKey = "date") {
  const from = startOfDay(now), to = from + days * 86400000;
  return (items || [])
    .map((x) => ({ x, t: x && x[dateKey] ? startOfDay(new Date(`${String(x[dateKey]).slice(0, 10)}T00:00:00`)) : NaN }))
    .filter(({ t }) => Number.isFinite(t) && t >= from && t <= to)
    .sort((a, b) => a.t - b.t)
    .map(({ x }) => x);
}
