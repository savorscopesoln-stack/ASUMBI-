/* =========================================================
   pwaInstall — "Install Doravo on this phone" (update 8)

   Chrome / Edge / Samsung Internet fire `beforeinstallprompt` once the site
   qualifies (public/manifest.webmanifest + the service worker). It is caught
   here as early as possible (imported by main.jsx) and kept until the Install
   button asks for it. iPhone / iPad Safari has no such event: the card shows
   the two "Add to Home Screen" steps instead. It is a web app on the home
   screen (no store, no APK); it updates itself with every release.
========================================================= */
let deferred = null;
let installed = false;
const listeners = new Set();
const emit = () => listeners.forEach((fn) => { try { fn(); } catch { /* ignore */ } });

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // our own button asks, at a moment the person chooses
    deferred = e;
    emit();
  });
  window.addEventListener("appinstalled", () => { installed = true; deferred = null; emit(); });
}

export const canPromptInstall = () => !!deferred;
export const wasInstalled = () => installed;
export const onInstallChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

/** Shows the browser's own install sheet. Resolves "accepted" | "dismissed" | "unavailable". */
export async function promptInstall() {
  if (!deferred) return "unavailable";
  const e = deferred;
  deferred = null;
  emit();
  try {
    await e.prompt();
    const choice = await e.userChoice;
    if (choice?.outcome === "accepted") { installed = true; emit(); return "accepted"; }
    return "dismissed";
  } catch { return "unavailable"; }
}

/* Which instructions to show when the browser can't open its own install sheet. */
export function installPlatform(ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "", touchPoints = typeof navigator !== "undefined" ? navigator.maxTouchPoints || 0 : 0) {
  const iOS = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && touchPoints > 1); // iPadOS reports a Mac
  if (iOS) return /crios|fxios|edgios/i.test(ua) ? "ios-other" : "ios-safari";
  if (/android/i.test(ua)) return "android";
  return "desktop";
}

export const INSTALL_STEPS = {
  "ios-safari": ["Tap the Share button at the bottom of Safari (the square with an arrow).", "Choose Add to Home Screen, then Add."],
  "ios-other": ["Open this page in Safari: on iPhone and iPad only Safari can add apps to the Home Screen.", "In Safari, tap Share, then Add to Home Screen."],
  android: ["Open the browser menu (the three dots at the top right).", "Choose Install app or Add to Home screen, then Install."],
  desktop: ["In Chrome or Edge, click the install icon at the right end of the address bar.", "Or open the browser menu and choose Install Doravo."],
};
