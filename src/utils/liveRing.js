/* Live Classes ringing (pure helpers, no imports):
   when a lesson a student/learner can join goes live, their app rings like a phone.
   "Seen" session ids are kept on the device (localStorage) so the same lesson does
   not ring again after it was answered or postponed — but it rings again tomorrow
   for the next lesson. */

export const RUNG_KEY = "dv:live-rung";
export const REMIND_KEY = "dv:live-remind";
export const SOON_MS = 10 * 60 * 1000;
export const soonKey = (sessionId) => `soon:${sessionId}`;
const WEEK_MS = 7 * 24 * 3600 * 1000;

export function parseRung(raw) {
  try {
    const v = JSON.parse(raw || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}
export function markRung(map, sessionId, now = Date.now()) {
  const out = {};
  for (const [k, t] of Object.entries(map || {})) if (now - Number(t || 0) < WEEK_MS) out[k] = t;
  if (sessionId) out[String(sessionId)] = now;
  return out;
}
/* One flat list from GET /live/my/classes ({ public, school }): each item carries its next lesson. */
export function liveNowItems(data) {
  if (!data) return [];
  const items = [];
  for (const r of data.school || []) if (r.next?.status === "live") items.push({ sessionId: r.next.id, roomId: r.id, title: r.title, subject: r.subject || "", teacher: r.ownerName || "", school: true, next: r.next, lms: r.lms || null });
  for (const r of data.public || []) if (r.next?.status === "live") items.push({ sessionId: r.next.id, roomId: r.id, title: r.title, subject: r.subject || "", teacher: r.ownerName || "", school: false, next: r.next, lms: r.lms || null });
  return items;
}
/* Lessons that should ring right now: live, and this device has not answered/postponed them yet. */
export function pickRinging(data, rungMap) {
  const seen = rungMap || {};
  return liveNowItems(data).filter((x) => !seen[String(x.sessionId)]);
}

/* ---------------- "Remind me" ----------------
   A student can ask to be reminded about an upcoming lesson. Reminders live on the device
   (sessionId -> chosen-at timestamp, pruned after a week like the rung map). Ten minutes
   before the lesson starts, the ringer shows a gentle "starting soon" card once. */
export function parseReminds(raw) { return parseRung(raw); }
export function setRemind(map, sessionId, on, now = Date.now()) {
  const out = {};
  for (const [k, t] of Object.entries(map || {})) if (now - Number(t || 0) < WEEK_MS) out[k] = t;
  if (sessionId) { if (on) out[String(sessionId)] = now; else delete out[String(sessionId)]; }
  return out;
}
/* Every scheduled next lesson from /live/my/classes, soonest first. */
export function upcomingItems(data) {
  if (!data) return [];
  const items = [];
  const take = (r, school) => {
    const n = r?.next;
    if (!n || n.status !== "scheduled") return;
    const starts = new Date(n.startsAt).getTime();
    if (!Number.isFinite(starts)) return;
    items.push({ sessionId: n.id, roomId: r.id, title: r.title, subject: r.subject || "", teacher: r.ownerName || "", school, startsAt: n.startsAt, startsMs: starts, next: n, lms: r.lms || null });
  };
  for (const r of data.school || []) take(r, true);
  for (const r of data.public || []) take(r, false);
  return items.sort((a, b) => a.startsMs - b.startsMs);
}
/* Reminded lessons starting within SOON_MS that this device has not been told about yet
   (the ringer records `soon:<id>` in the rung map once it shows/dismisses the card). */
export function soonItems(data, remindMap, rungMap = {}, now = Date.now()) {
  const seen = rungMap || {};
  return upcomingItems(data).filter((x) => remindMap?.[String(x.sessionId)]
    && x.startsMs - now >= 0 && x.startsMs - now <= SOON_MS
    && !seen[soonKey(x.sessionId)]);
}
