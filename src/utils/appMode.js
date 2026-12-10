/* =========================================================
   APP MODE (update 44): the Doravo app as "Teacher Docs" only

   A teacher who gets the Doravo app from www.doravocore.co.ke/schemes uses it for
   schemes of work, records of work, lesson plans and the contributor marketplace,
   nothing about a school. The app is the same download (Android and Windows); the
   mode is a setting kept inside the app:

     /schemes?app=schemes   turns the mode on  (the "Open in the app" button on /schemes,
                            and the Teacher Docs card on the app's sign-in page)
     /schemes?app=core      turns it off       (Account -> "Use the full Doravo app")

   It only applies inside the Doravo apps (a normal browser is never locked). While
   it is on, every page other than the ones below goes to /schemes.
========================================================= */
export const APP_MODE_KEY = "dv:app-mode";

/* The pages of the Teacher Docs app: Teacher Docs, the contributor marketplace (sell papers,
   live classes), the live class room for a contributor's own class, and public verification links. */
const ALLOWED = [/^\/schemes(?:\/|$)/, /^\/contribute(?:\/|$)/, /^\/learn\/room\//, /^\/verify\//];

const w = () => (typeof window !== "undefined" ? window : null);
const store = () => { try { return w() && w().localStorage ? w().localStorage : null; } catch { return null; } };

/** Inside the Android or Windows Doravo app (the native bridge, or the app's user-agent tag). */
export function inDoravoApp(win = w()) {
  if (!win) return false;
  if (win.DoravoNative || win.DoravoDesktop) return true;
  return /\bDoravoApp\//.test(String(win.navigator?.userAgent || ""));
}

/** "schemes" | "core" from a query string, or null when it does not say. */
export function modeFromSearch(search) {
  const m = /[?&]app=(schemes|core)\b/i.exec(String(search || ""));
  return m ? m[1].toLowerCase() : null;
}

/** Reads ?app= from the address and keeps it (inside the app only). Returns the mode now in force. */
export function syncAppMode(search, { win = w(), storage = store() } = {}) {
  const asked = modeFromSearch(search);
  if (asked && inDoravoApp(win) && storage) {
    try { if (asked === "schemes") storage.setItem(APP_MODE_KEY, "schemes"); else storage.removeItem(APP_MODE_KEY); } catch { /* private mode */ }
  }
  return schemesMode({ win, storage }) ? "schemes" : "core";
}

/** True while the app is the Teacher Docs app. */
export function schemesMode({ win = w(), storage = store() } = {}) {
  if (!inDoravoApp(win) || !storage) return false;
  try { return storage.getItem(APP_MODE_KEY) === "schemes"; } catch { return false; }
}

/** May this page open in the Teacher Docs app? */
export const allowedInSchemes = (pathname) => ALLOWED.some((rx) => rx.test(String(pathname || "/")));

/** Where a blocked page goes: always the Teacher Docs home. */
export const SCHEMES_HOME = "/schemes";

/* Update 63: the way back to the school sign-in. It is on every Teacher Docs and marketplace
   screen (top bar and sign-in forms), with no Teacher Docs login needed, so a school teacher
   who pressed the Teacher Docs card by mistake can go back and sign in to their school.
   ?app=core also turns the Teacher Docs mode off inside the app. */
export const SCHOOL_SIGNIN = "/login?app=core";

/** Leaves Teacher Docs for the school sign-in (a full load, so the app mode is read again). */
export function goToSchoolSignIn(win = w()) {
  if (win && win.location) win.location.assign(SCHOOL_SIGNIN);
}
