/* =========================================================
   WELCOME SCREEN AFTER SIGN-IN (update 64) — components/auth/WelcomeBack.jsx, pages/Login.jsx

   After the right password, the person sees their photo and "Welcome back, Dominic" for about two
   seconds while the dashboard's code and data download (utils/routePrefetch.js prefetchAfterLogin),
   then the dashboard opens already filled in.

     shown at least WELCOME_MIN_MS, so it never flashes;
     longer only while the dashboard is still loading, and never more than WELCOME_MAX_MS.
========================================================= */
export const WELCOME_MIN_MS = 2000;
export const WELCOME_MAX_MS = 4500;

const TITLES = new Set(["mr", "mrs", "ms", "miss", "mx", "dr", "prof", "sir", "madam", "mdm", "rev", "fr", "sr", "pastor", "tr", "teacher", "mwalimu", "eng", "hon"]);
const cap = (w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : "");

/* "Mr. Dominic Otieno" -> "Dominic"; "OTIENO" -> "Otieno"; no name -> the username's first part ("admin@hill" -> "Admin"). */
export function welcomeName(user) {
  const u = user || {};
  const words = String(u.name || "").replace(/[^\p{L}\p{M}'\s.-]/gu, " ").split(/\s+/).map((w) => w.replace(/^[.'-]+|[.'-]+$/g, "")).filter(Boolean);
  const first = words.find((w) => !TITLES.has(w.toLowerCase().replace(/\./g, "")));
  if (first) return first === first.toUpperCase() && first.length > 1 ? cap(first.toLowerCase()) : cap(first);
  const un = String(u.username || "").split(/[@\s]/)[0].replace(/[^\p{L}\p{N}]/gu, " ").trim().split(/\s+/)[0] || "";
  return /^\p{L}/u.test(un) ? cap(un.toLowerCase()) : "";
}

/* Two letters for the circle when there is no photo. */
export function welcomeInitials(user) {
  const u = user || {};
  const words = String(u.name || "").split(/\s+/).filter((w) => w && !TITLES.has(w.toLowerCase().replace(/\./g, "")) && /\p{L}/u.test(w));
  const letters = words.length ? (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : "")) : String(u.username || "?").slice(0, 2);
  return letters.toUpperCase();
}

/* First sign-in (they must still choose a password) -> "Welcome, Dominic"; otherwise "Welcome back, Dominic". */
export function welcomeTitle(user) {
  const n = welcomeName(user);
  const first = !!(user && user.mustChangePassword);
  return `${first ? "Welcome" : "Welcome back"}${n ? `, ${n}` : ""}`;
}

const ROLE_WORDS = { admin: "School admin", teacher: "Teacher", student: "Learner", finance: "Doravo Finance", module_admin: "Module administrator", sub_admin: "Office", sub_admin_2: "Office" };
export const welcomeRole = (user) => ROLE_WORDS[String((user && user.role) || "").toLowerCase()] || "";

/* Resolves when the screen may close: after min, once `ready` settled, and at the latest after max. */
export function welcomeWait(ready, { min = WELCOME_MIN_MS, max = WELCOME_MAX_MS, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const settled = Promise.resolve(ready).then(() => {}, () => {});
  return Promise.race([Promise.all([sleep(min), settled]), sleep(Math.max(min, max))]).then(() => {});
}

/* Fewer moving parts for people who asked their device for less motion. */
export const prefersLessMotion = () => {
  try { return typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; }
};
