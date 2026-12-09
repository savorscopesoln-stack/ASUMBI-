/* Update 51 — festive themes: small pure helpers shared by the app layer and its tests. */
export const FESTIVE_CACHE_KEY = "doravo_festive_v1";
export const FESTIVE_CACHE_MS = 30 * 60 * 1000;
/* Pages where nothing festive may show: exams need a calm, distraction-free screen. */
export const QUIET_ROUTES = [/^\/take-assessment/, /^\/e-assessments/, /^\/exam-room/, /^\/exam-timetable/];
export function festiveQuiet(path = "/", examOn = false) {
  return !!examOn || QUIET_ROUTES.some((re) => re.test(path || "/"));
}
export const hideKey = (a) => (a ? `doravo_festive_hide:${a.id}:${a.day}` : "");
export function readCache(storage, now = Date.now()) {
  try {
    const c = JSON.parse(storage.getItem(FESTIVE_CACHE_KEY) || "null");
    if (c && now - c.at < FESTIVE_CACHE_MS && "active" in c) return c;
  } catch { /* ignore */ }
  return null;
}
export function writeCache(storage, active, now = Date.now()) {
  try { storage.setItem(FESTIVE_CACHE_KEY, JSON.stringify({ at: now, active })); } catch { /* full or blocked */ }
}
/* Number of particles for an overlay type, screen area and intensity. */
export function particleCount(type, w, h, intensity = "light") {
  const base = { snow: 70, confetti: 46, petals: 30, leaves: 26, flag: 40, stars: 46, lights: 18, fireworks: 0 }[type] ?? 30;
  const area = Math.max(0.35, Math.min(1.6, (w * h) / (1440 * 860)));
  return Math.round(base * area * (intensity === "normal" ? 1 : 0.55));
}
