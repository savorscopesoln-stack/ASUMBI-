import { useEffect, useState } from "react";
import API from "../api";

/* update 70: is "Marks entry" open for this teacher? (GET /api/paper-marks/status)
   It is open only while the office has asked for marks for a paper-and-pen exam and this teacher
   is the marker of at least one paper and class whose marks date has not passed. Checked when the
   portal opens, again every few minutes, and when the window comes back into focus, so the menu
   item appears after "Request marks" and goes away at the deadline or when the office stops it.
   The server checks again on every request; this only hides the menu item. */
const EVERY_MS = 5 * 60 * 1000;
let last = { loaded: false, show: false, papers: 0 };
const listeners = new Set();
let inflight = null;

export function refreshPaperMarksStatus() {
  if (inflight) return inflight;
  inflight = API.get("/paper-marks/status")
    .then((r) => { last = { loaded: true, show: !!r.data?.show, papers: Number(r.data?.papers) || 0 }; })
    .catch(() => { last = { ...last, loaded: true }; }) // a blip keeps what we knew
    .finally(() => { inflight = null; listeners.forEach((fn) => fn(last)); });
  return inflight;
}

export default function usePaperMarksStatus(enabled = true) {
  const [state, setState] = useState(last);
  useEffect(() => {
    if (!enabled) return undefined;
    listeners.add(setState);
    refreshPaperMarksStatus();
    const t = setInterval(refreshPaperMarksStatus, EVERY_MS);
    const onFocus = () => { if (document.visibilityState !== "hidden") refreshPaperMarksStatus(); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      listeners.delete(setState);
      clearInterval(t);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [enabled]);
  return state;
}
