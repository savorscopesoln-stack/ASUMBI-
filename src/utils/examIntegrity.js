/* =========================================================================
   EXAM INTEGRITY reporting (client side of backend/utils/examIntegrity.js).

   The exam page counts suspicious actions locally (utils/examMode decides
   the gate; pages/Student/TakeEAssessment.jsx detects). This module sends
   every event to the server against the exam-session token so the tally
   survives a closed tab, a crashed browser or a killed app — and so the
   teacher can see flags per student. Reporting is fire-and-forget: a slow
   network must never delay or break the exam.

   Also here: the pure limit arithmetic (mirrors the server) and the map
   from native-shell events (Android app backgrounded / pin escaped,
   Exam Kiosk EXE window events, dispatched on window as
   "doravo:exam-event") to report types.
========================================================================= */
/* The API client is loaded lazily so this module stays importable (and
   testable) without the app's HTTP stack; its base URL is cached for the
   pagehide beacon below. */

const DEFAULT_MAX_SERIOUS = 3;
const MAX_SERIOUS_CAP = 20;

/* The limit for an assessment's security switches.
   lock_on_violations OFF, or a stored 0, means record-only (0). */
export function effectiveMaxViolations(security) {
  const s = security || {};
  const lockOn = s.lock_on_violations == null ? true : !!s.lock_on_violations;
  if (!lockOn) return 0;
  if (s.integrity_max_serious == null) return DEFAULT_MAX_SERIOUS;
  const n = Number(s.integrity_max_serious);
  return Number.isInteger(n) && n >= 0 ? Math.min(n, MAX_SERIOUS_CAP) : DEFAULT_MAX_SERIOUS;
}

/* What happens at the limit: "submit" the attempt (default) or "lock" the
   device for the invigilator to unlock. The teacher picks per assessment;
   the two never override each other. */
export function effectiveAction(security) {
  return security?.integrity_action === "lock" ? "lock" : "submit";
}

/* Native shell event (detail.type) -> { type, label } for the report. */
export const NATIVE_EVENT_MAP = {
  app_backgrounded: { type: "app_backgrounded", label: "Left the exam app" },
  lock_escaped: { type: "lock_escaped", label: "Tried to leave the exam kiosk" },
  window_blurred: { type: "window_blur", label: "Switched away from the exam window" },
  window_minimized: { type: "window_minimized", label: "Minimised the exam window" },
  close_attempted: { type: "close_attempted", label: "Tried to close the exam window" },
  fullscreen_exited: { type: "fullscreen_exit", label: "Exited fullscreen" },
};

/* Fallback for the exam page's existing human labels. */
export const TYPE_FOR_LABEL = {
  "left the exam tab": "tab_hidden",
  "switched away from the exam window": "window_blur",
  "exited fullscreen": "fullscreen_exit",
  "attempted a blocked shortcut": "blocked_shortcut",
};
export const typeForLabel = (label) => TYPE_FOR_LABEL[String(label || "").toLowerCase().trim()] || "other";

/* ------------------------------------------------------------ reporting */
const lastSentAt = new Map(); // `${token}:${type}` -> ms (throttle focus flicker)
const THROTTLE_MS = 2500;

let apiPromise = null;
let cachedBase = "/api";
const loadApi = () => {
  if (!apiPromise) {
    apiPromise = import("../api.js")
      .then((m) => {
        const API = m.default || m;
        try { cachedBase = API?.defaults?.baseURL || cachedBase; } catch { /* ignore */ }
        return API;
      })
      .catch(() => null);
  }
  return apiPromise;
};

/* Report one event. Resolves with the server's answer
   ({ seriousCount, threshold, action }) or null; never rejects. */
export async function reportIntegrity({ token, deviceId, type, label } = {}) {
  if (!token) return null;
  const key = `${token}:${type}`;
  const now = Date.now();
  const prev = lastSentAt.get(key) || 0;
  if (now - prev < THROTTLE_MS) return null;
  lastSentAt.set(key, now);
  try {
    const API = await loadApi();
    if (!API) return null;
    const r = await API.post(
      "/e-assessments/exam-session/integrity",
      { token, device_id: deviceId, type, label },
      { background: true, noCache: true, timeout: 8000 },
    );
    return r?.data || null;
  } catch { return null; }
}

/* Best-effort send while the page is going away (fetch keepalive can set
   the Authorization header, sendBeacon cannot). */
export function sendIntegrityBeacon({ token, deviceId, type, label } = {}) {
  try {
    if (!token || typeof fetch !== "function") return;
    const headers = { "Content-Type": "application/json" };
    try {
      const t = localStorage.getItem("token");
      if (t) headers.Authorization = `Bearer ${t}`;
    } catch { /* ignore */ }
    const base = String(cachedBase || "/api").replace(/\/+$/, "");
    fetch(`${base}/e-assessments/exam-session/integrity`, {
      method: "POST",
      headers,
      body: JSON.stringify({ token, device_id: deviceId, type, label }),
      keepalive: true,
    }).catch(() => {});
  } catch { /* ignore */ }
}
