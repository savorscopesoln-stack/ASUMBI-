/* update 74: the moving glass background behind the signed-in app (components/dashboard/AmbientBackground.jsx).
   The choice is kept on this device (localStorage "dc-ambient": "on" | "off"; on unless switched off).
   Light mode = weaker phones / Data Saver: fewer frames and no backdrop blur on the glass.
   Still mode = the system asks for reduced motion: one quiet frame, no movement, no ripples. */

const KEY = "dc-ambient";
const EVT = "dc-ambient-change";

export function ambientOn() {
  try { return localStorage.getItem(KEY) !== "off"; } catch { return true; }
}

export function setAmbientOn(on) {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* private mode: this visit only */ }
  try { window.dispatchEvent(new Event(EVT)); } catch { /* not in a browser */ }
}

/** For useSyncExternalStore: calls back when the choice changes here or in another tab. */
export function subscribeAmbient(cb) {
  const onStorage = (e) => { if (!e || e.key === KEY) cb(); };
  window.addEventListener(EVT, cb);
  window.addEventListener("storage", onStorage);
  return () => { window.removeEventListener(EVT, cb); window.removeEventListener("storage", onStorage); };
}

export function liteDevice(nav = typeof navigator !== "undefined" ? navigator : {}) {
  const cores = Number(nav.hardwareConcurrency) || 8;
  const memory = Number(nav.deviceMemory) || 8;
  const saveData = !!nav.connection?.saveData;
  return saveData || cores <= 4 || memory <= 3;
}

export function reducedMotion() {
  try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; }
}

/* Colours: the house maroon, the muted teal and the amber, as [r, g, b] with a strength per theme. */
export function ambientPalette(theme) {
  return theme === "dark"
    ? { maroon: [235, 169, 177], teal: [124, 196, 186], amber: [251, 191, 36], blob: 0.085, wave: 0.07, line: 0.16, ring: 0.32, glow: 0.10 }
    : { maroon: [139, 30, 45], teal: [47, 122, 114], amber: [214, 140, 52], blob: 0.11, wave: 0.075, line: 0.16, ring: 0.30, glow: 0.10 };
}

export const rgba = ([r, g, b], a) => `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a)).toFixed(3)})`;

/* Height of one wave band at x: two sine layers, lifted toward the pointer and pushed by the ripples.
   band: { y0, amp, len, speed, phase }; pointer: { x, y, pull } (pull 0..1); ripples: [{ x, y, r, strength }] */
export function waveY(x, t, band, pointer, ripples) {
  const { y0, amp, len, speed, phase } = band;
  let y = y0
    + amp * Math.sin((x / len) * Math.PI * 2 + t * speed + phase)
    + amp * 0.45 * Math.sin((x / (len * 0.47)) * Math.PI * 2 - t * speed * 1.3 + phase * 2);
  if (pointer && pointer.pull > 0) {
    const dx = x - pointer.x;
    const near = Math.exp(-((pointer.y - y0) ** 2) / (2 * 220 * 220)); // only bands close to the pointer bend
    y -= 46 * pointer.pull * near * Math.exp(-(dx * dx) / (2 * 140 * 140));
  }
  if (ripples) {
    for (const rp of ripples) {
      const d = Math.hypot(x - rp.x, y0 - rp.y);
      const off = d - rp.r;
      if (off > -80 && off < 80) y += 14 * rp.strength * Math.sin(off / 11) * Math.exp(-(off * off) / (2 * 34 * 34));
    }
  }
  return y;
}
