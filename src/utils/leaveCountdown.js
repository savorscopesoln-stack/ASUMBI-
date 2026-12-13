/* Update 89: leave-out countdown (office "Students outside" panel, the student's Leave page and home).
   Pure helpers; the clock comes from hooks/useNow.js. A student is due back at the gate at
   exit time + the leave's duration (the time on the exit pass); before they go out there is no clock. */

const MIN = 60 * 1000;
export const WARN_MS = 30 * MIN; // amber in the last 30 minutes, like the student's reminder

/** When the student must be back (ms), or null. Accepts the API's due_at, else exit_time + duration. */
export function dueAtOf(l) {
  if (!l) return null;
  if (l.due_at) { const t = Date.parse(l.due_at); return Number.isFinite(t) ? t : null; }
  const mins = Number(l.duration);
  if (!l.exit_time || !Number.isFinite(mins) || mins <= 0) return null;
  const t = Date.parse(l.exit_time);
  return Number.isFinite(t) ? t + mins * MIN : null;
}

/** Out through the gate and not scanned back in. */
export const isOutside = (l) => !!(l && l.exit_time && !l.reentry_time);

const pad = (n) => String(n).padStart(2, "0");

/** { overdue, ms, clock, text, tone } for a due time and "now" (both ms). */
export function countdown(dueMs, nowMs, warnMs = WARN_MS) {
  if (dueMs === null || dueMs === undefined || !Number.isFinite(dueMs)) return null;
  const diff = dueMs - nowMs;
  const overdue = diff <= 0;
  const ms = Math.abs(diff);
  const totalSec = Math.floor(ms / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const clock = d > 0 ? `${d}d ${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(h)}:${pad(m)}:${pad(s)}`;
  const words = d > 0 ? `${d}d ${h}h ${pad(m)}m` : h > 0 ? `${h}h ${pad(m)}m` : m > 0 ? `${m}m ${pad(s)}s` : `${s}s`;
  return {
    overdue,
    ms,
    clock,
    text: overdue ? `Overdue by ${words}` : `${words} left`,
    tone: overdue ? "danger" : diff <= warnMs ? "warning" : "success",
  };
}

/** Share of the leave used, 0..1 (for a progress bar). */
export function usedFraction(exitMs, dueMs, nowMs) {
  if (!Number.isFinite(exitMs) || !Number.isFinite(dueMs) || dueMs <= exitMs) return 1;
  return Math.min(1, Math.max(0, (nowMs - exitMs) / (dueMs - exitMs)));
}

/** Server clock minus this device's clock (ms), from an ISO time or an HTTP Date header; 0 when unknown.
    Keeps a phone with a wrong clock from showing the wrong countdown. */
export function clockOffset(serverTime, deviceNow) {
  const t = serverTime ? Date.parse(serverTime) : NaN;
  if (!Number.isFinite(t) || !Number.isFinite(deviceNow)) return 0;
  const off = t - deviceNow;
  return Math.abs(off) < 1500 ? 0 : off; // HTTP Date has 1 s precision: ignore tiny differences
}

/** wa.me link for a number in international digits (or null), with a ready-made text. */
export function waLink(digits, text) {
  const d = String(digits || "").replace(/\D/g, "");
  if (d.length < 8) return null;
  return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

/** 13:05, or "Tue 2 Dec, 13:05" when not today. */
export function fmtDue(ms, nowMs) {
  if (!Number.isFinite(ms)) return "—";
  const d = new Date(ms);
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (new Date(nowMs).toDateString() === d.toDateString()) return time;
  return `${d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })}, ${time}`;
}
