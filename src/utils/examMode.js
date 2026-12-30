/* =========================================================================
   EXAM MODE on this device (update 10; kiosk upgrade).

   The SCHOOL's exam-mode switch + schedule comes from the server
   (/api/exam-mode/status). What "remembering" it means depends on where
   Doravo is running:

     • In a normal BROWSER nothing is stored on the device. The status is
       fetched live, kept only in memory for this tab, and the lock applies
       only while a student is signed in — sign out (or close the tab) and
       the browser has forgotten exam mode completely.
     • In the APPS (Android phone, Windows desktop, Exam Kiosk EXE) the
       status is remembered by the app itself (native storage, through the
       bridge below), so a scheduled period locks the device on time even
       offline and signed out — and the app's native kiosk engages (see
       engageExamKiosk). Older apps without the native store fall back to
       the localStorage copy (utils/deviceKeep.js).

   While exam mode is on, students get only the Take exam page
   (/take-assessment). Staff who sign in with their password get the
   normal app. Pure functions here; components/ExamModeGate.jsx applies
   them. Server: backend/routes/examMode.js + utils/examMode.js.
========================================================================= */
export const EXAM_MODE_KEY = "doravo_exam_mode";
export const EXAM_MODE_REFRESH_MS = 5 * 60 * 1000;
const STAFF = new Set(["admin", "module_admin", "sub_admin", "sub_admin_2", "finance", "teacher"]);

const G = () => (typeof window !== "undefined" ? window : globalThis);

/* Which native shell (if any) hosts this page: "android" | "desktop" |
   "kiosk" | null (a plain browser). */
export function examNativeKind() {
  const w = G();
  if (w?.DoravoNative) return "android";
  if (w?.DoravoDesktop) return "desktop";
  if (w?.DoravoKiosk) return "kiosk";
  return null;
}
const inNativeApp = () => examNativeKind() !== null;

/* The bridge object with exam functions, or null. Android and the desktop
   app expose examKiosk/examModeStore*; the Exam Kiosk EXE exposes
   DoravoKiosk.examMode/examModeStore*. */
function examBridge() {
  const w = G();
  const n = w?.DoravoNative || w?.DoravoDesktop || null;
  if (n && (typeof n.examKiosk === "function" || typeof n.examModeStored === "function")) return n;
  const k = w?.DoravoKiosk || null;
  return k || n;
}
const bridgeCall = (name, ...args) => {
  const b = examBridge();
  if (!b || typeof b[name] !== "function") return undefined;
  try { return b[name](...args); } catch { return undefined; }
};
const bridgeHas = (name) => {
  const b = examBridge();
  return !!b && typeof b[name] === "function";
};

/* Ask the app what it remembered (synchronous in every shell). */
export function nativeExamModeStored() {
  const raw = bridgeCall("examModeStored");
  if (raw == null || raw === "") return null;
  try { const v = typeof raw === "string" ? JSON.parse(raw) : raw; return v && typeof v === "object" ? v : null; } catch { return null; }
}

/* Tell the app to remember this status (its own native storage). */
export function nativeExamModeStore(saved) {
  try { bridgeCall("examModeStore", JSON.stringify(saved)); } catch { /* old app */ }
}

/* Engage or release the app's native kiosk. Called by the gate whenever
   the remembered status or the signed-in user changes. Browsers: no-op. */
export function engageExamKiosk(saved, user, now = Date.now()) {
  const on = examModeActive(saved, now) && lockedUser(user);
  if (examNativeKind() === "kiosk") {
    const p = bridgeCall("examMode", on);
    if (p && typeof p.catch === "function") p.catch(() => {});
  } else {
    bridgeCall("examKiosk", on);
  }
  return on;
}

const ms = (v) => (v == null ? NaN : new Date(v).getTime());

/* Device clock vs server clock when it was saved, so a wrong device clock does not move the lock. */
export function serverNow(saved, now = Date.now()) {
  if (!saved || !saved.serverTime || !saved.savedAt) return now;
  const skew = ms(saved.serverTime) - Number(saved.savedAt);
  return Number.isFinite(skew) && Math.abs(skew) < 7 * 864e5 ? now + skew : now;
}

/* Same rule as backend utils/examMode.js isActive, on the saved status. */
export function examModeActive(saved, now = Date.now()) {
  if (!saved || typeof saved !== "object") return false;
  if (saved.manual?.on) return true;
  const t = serverNow(saved, now);
  const offAt = ms(saved.manual?.offAt);
  return (saved.windows || []).some((w) => {
    const a = ms(w.start), b = ms(w.end);
    if (!(a <= t && t < b)) return false;
    return !(Number.isFinite(offAt) && offAt >= a);
  });
}

/* When does the running period end (for the notice)? null = until switched off. */
export function examModeUntil(saved, now = Date.now()) {
  if (!saved || saved.manual?.on) return null;
  const t = serverNow(saved, now);
  const w = (saved.windows || []).find((x) => ms(x.start) <= t && t < ms(x.end));
  return w ? new Date(ms(w.end) - (serverNow(saved, now) - now)).toISOString() : null;
}

/* Browser memory: this tab only, gone when the tab closes. */
let memorySaved = null;

const defaultStorage = () => { try { return G().localStorage || null; } catch { return null; } };
const parseStored = (storage) => {
  try { const v = JSON.parse(storage?.getItem(EXAM_MODE_KEY) || "null"); return v && typeof v === "object" ? v : null; } catch { return null; }
};

/* The status this device is working from. Apps: what the app remembered
   (localStorage only as a legacy fallback for old apps). Browser: this
   tab's memory only — a stale localStorage copy from before this change
   is deliberately ignored. */
export function readExamMode(storage = defaultStorage()) {
  if (inNativeApp()) {
    return nativeExamModeStored() || parseStored(storage) || memorySaved;
  }
  return memorySaved;
}

/* Save what the server said, where this device is allowed to remember it.
   Signed out, only the same school's answer replaces a saved one. */
export function saveExamMode(status, { signedIn = false, storage = defaultStorage(), now = Date.now() } = {}) {
  if (!status || typeof status !== "object" || !Array.isArray(status.windows)) return readExamMode(storage);
  const prev = readExamMode(storage);
  if (!signedIn && prev && prev.tenant && status.tenant && prev.tenant !== status.tenant) return prev;
  const v = { tenant: status.tenant || prev?.tenant || "default", serverTime: status.serverTime, manual: status.manual || { on: false, offAt: null }, windows: status.windows, savedAt: now };
  memorySaved = v;
  if (inNativeApp()) {
    if (bridgeHas("examModeStore")) nativeExamModeStore(v);
    else { try { storage?.setItem(EXAM_MODE_KEY, JSON.stringify(v)); } catch { /* ignore */ } }
  }
  return v;
}

/* Who is locked: students, exam-only sign-ins and signed-out visitors. Staff are not. */
export function lockedUser(user) {
  if (!user) return true;
  if (user.examOnly) return true;
  return !STAFF.has(String(user.role || "").toLowerCase());
}

/* The old student exam links are public aliases, not portal pages. Keep their ID through the gate. */
export const isLegacyExamPath = (path) => /^\/student\/e-assessments\/[^/]+\/?$/.test(String(path || ""));

/* Paths a locked device may still open: the exam pages, and the sign-in page so staff can sign in. */
const OPEN_PATHS = /^\/((take-assessment)(\/|$)|login\/?$|force-password-change\/?$)/;

/* A shared exam device may still have a regular student session. The staff sign-in link must
   show the form rather than bounce that student back to their portal (and then the exam picker). */
export function allowExamStaffSignIn({ saved, user, path = "/login", now = Date.now() } = {}) {
  return /^\/login\/?$/.test(String(path || "")) && examModeActive(saved, now) && lockedUser(user);
}

/* Where to send this visit, or null to let it through.
   Browsers lock only a signed-in student (they remember nothing);
   apps lock signed-out visitors too, from the remembered status. */
export function examModeRedirect({ saved, user, path = "/", now = Date.now(), nativeApp = undefined } = {}) {
  if (!examModeActive(saved, now)) return null;
  if (!lockedUser(user)) return null;
  const app = nativeApp === undefined ? inNativeApp() : nativeApp;
  if (!app && !user) return null;
  if (OPEN_PATHS.test(path) || isLegacyExamPath(path)) return null;
  return "/take-assessment";
}
