/* =========================================================
   netQuality — one place that knows whether the internet is weak right now (update 39).

   Two signals, either one is enough:
     1. what the phone / browser reports (navigator.connection, Chromium, Android app, Windows app):
        data saver on, 2G / 3G, a round trip of 500 ms or more, or under ~0.8 Mbps;
     2. what the app really sees: the typical (median) time of the last API answers. A median of
        2.5 s or more, or two network failures in a row, means a weak line, whatever the phone says.
        The median is used so that one slow report does not switch the whole app to weak mode.

   Used by smartPoll (refresh timers wait longer), routePrefetch (no "get ready" downloads),
   the app-files save for offline use (waits for a better line) and api.js (retries).
   Framework-free: no React, no imports, so it is easy to test.
========================================================= */

export const SLOW_MEDIAN_MS = 2500;
export const MIN_SAMPLES = 3;
const KEEP = 9;

let samples = []; // durations (ms) of the last answered API requests
let failures = 0; // network failures since the last answer
let forced = null; // tests only
const listeners = new Set();
let last = null;

/* What the device reports. `c` = navigator.connection (or undefined). */
export function weakFromConnection(c) {
  if (!c) return false;
  const t = String(c.effectiveType || "");
  if (c.saveData === true) return true;
  if (t === "slow-2g" || t === "2g" || t === "3g") return true;
  if (typeof c.rtt === "number" && c.rtt >= 500) return true;
  if (typeof c.downlink === "number" && c.downlink > 0 && c.downlink < 0.8) return true;
  return false;
}

export function median(list) {
  if (!list.length) return 0;
  const s = [...list].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/* What the app sees. */
export function weakFromSamples(list, fails = 0) {
  if (fails >= 2) return true;
  return list.length >= MIN_SAMPLES && median(list) >= SLOW_MEDIAN_MS;
}

const conn = () => { try { return typeof navigator !== "undefined" ? navigator.connection : undefined; } catch { return undefined; } };

export function isWeak() {
  if (forced !== null) return forced;
  return weakFromConnection(conn()) || weakFromSamples(samples, failures);
}

/* Data saver is a wish to spend fewer bundles: background downloads stop completely. */
export function saveData() {
  const c = conn();
  return !!(c && c.saveData === true);
}

function notify() {
  const w = isWeak();
  if (w === last) return;
  last = w;
  for (const fn of listeners) { try { fn(w); } catch { /* a listener must never break the others */ } }
  try { if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("doravo:net-quality", { detail: { weak: w } })); } catch { /* ignore */ }
}

/* api.js reports every finished request: observe(ms) for an answer (any HTTP status), observe(null) for a
   network failure (no answer at all). */
export function observe(ms) {
  if (ms === null || ms === undefined) failures += 1;
  else if (Number.isFinite(ms) && ms >= 0) {
    failures = 0;
    samples.push(ms);
    if (samples.length > KEEP) samples = samples.slice(-KEEP);
  }
  notify();
}

export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/* How long a refresh timer should wait: 3x longer on a weak line (5 s -> 15 s, 20 s -> 60 s). */
export function pollDelay(ms, weak = isWeak()) {
  const base = Math.max(1000, Number(ms) || 0);
  return weak ? base * 3 : base;
}

/* A short summary for the status line / support. */
export function snapshot() {
  const c = conn();
  return {
    weak: isWeak(),
    medianMs: Math.round(median(samples)),
    samples: samples.length,
    failures,
    effectiveType: c ? c.effectiveType || "" : "",
    saveData: !!(c && c.saveData),
  };
}

if (typeof navigator !== "undefined") {
  try { const c = navigator.connection; if (c && c.addEventListener) c.addEventListener("change", notify); } catch { /* ignore */ }
}

/* tests */
export function _reset() { samples = []; failures = 0; forced = null; last = null; listeners.clear(); }
export function _force(v) { forced = v; notify(); }
