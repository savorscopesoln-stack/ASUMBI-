const EAT_OFFSET = 3 * 60 * 60 * 1000;
const pad = (n) => String(n).padStart(2, "0");

export const blankResitSchedule = () => ({ mode: "now", starts: "", expires: eatInput(new Date(Date.now() + 24 * 60 * 60 * 1000)) });

export function eatInput(value = new Date()) {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const wall = new Date(d.getTime() + EAT_OFFSET);
  return `${wall.getUTCFullYear()}-${pad(wall.getUTCMonth() + 1)}-${pad(wall.getUTCDate())}T${pad(wall.getUTCHours())}:${pad(wall.getUTCMinutes())}`;
}

export function eatInputToIso(value) {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(String(value));
  if (!m) return null;
  const [, y, mo, d, h, min, s = "0", ms = "0"] = m;
  const check = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(min), Number(s), Number(ms.padEnd(3, "0"))));
  if (check.getUTCFullYear() !== Number(y) || check.getUTCMonth() !== Number(mo) - 1 || check.getUTCDate() !== Number(d)
    || check.getUTCHours() !== Number(h) || check.getUTCMinutes() !== Number(min) || check.getUTCSeconds() !== Number(s)) return null;
  return new Date(check.getTime() - EAT_OFFSET).toISOString();
}

export function resitSchedulePayload(schedule, now = Date.now()) {
  const starts = schedule?.mode === "later" ? eatInputToIso(schedule.starts) : null;
  const expires = eatInputToIso(schedule?.expires);
  if (schedule?.mode === "later" && !starts) return { error: "Choose a valid start date and time." };
  if (starts && new Date(starts).getTime() < now - 60_000) return { error: "The start time cannot be in the past." };
  if (!expires) return { error: "Choose when the resit expires." };
  if (new Date(expires).getTime() <= now) return { error: "The expiry must be in the future." };
  if (starts && new Date(expires).getTime() <= new Date(starts).getTime()) return { error: "The expiry must be after the start time." };
  return { starts_at: starts, expires_at: expires };
}

export function resitInstant(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.getTime();
  const text = String(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const iso = eatInputToIso(`${text}T00:00`); return iso ? new Date(iso).getTime() : null;
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/.test(text)) {
    const iso = eatInputToIso(text); return iso ? new Date(iso).getTime() : null;
  }
  const d = new Date(text);
  return Number.isNaN(d.getTime()) ? null : d.getTime();
}

export function formatResitTime(value) {
  const instant = resitInstant(value);
  if (instant == null) return "";
  return new Date(instant).toLocaleString("en-KE", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Nairobi" }) + " EAT";
}

export function resitWindowState(row, now = Date.now()) {
  if (!row) return null;
  if (row.my_resit_state === "expired" || row.resit_state === "expired") return "expired";
  const starts = resitInstant(row.my_resit_starts_at || row.resit_starts_at);
  const expires = resitInstant(row.my_resit_expires_at || row.resit_expires_at);
  if (expires != null && expires <= now) return "expired";
  if (starts != null && starts > now) return "scheduled";
  return "open";
}
