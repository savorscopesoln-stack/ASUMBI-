import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { X } from "lucide-react";
import { BASE_URL } from "../api";
import { readExamMode, examModeActive, EXAM_MODE_KEY } from "../utils/examMode";
import { lookOf } from "./looks.js";
import { festiveQuiet, hideKey, readCache, writeCache } from "./festiveUtil.js";
import { startOverlay } from "./overlayEngine.js";

/* =========================================================
   FESTIVE LAYER (update 51)
   Finance sets festive themes (Finance → Festive themes). This layer reads
   GET /api/festive/public (no login, cached 30 minutes on the device) and
   shows, across the whole app:
     • a thin greeting line under the top bar ("Happy Mashujaa Day") with a
       Hide button (hides the line and the decorations for the rest of the day);
     • light decorations (snow for Christmas, fireworks for New Year, flag
       confetti for national days …) that never block a press
       (pointer-events: none), pause when the tab is hidden and are skipped
       for people who ask for reduced motion.
   Nothing shows on exam pages or while exam mode is on.
   The Finance desk sends a "doravo-festive" window event after saving so the
   change shows at once on that computer.
========================================================= */
const CSS = `
.fst-ban { position: relative; z-index: 5; display: flex; align-items: center; justify-content: center; gap: 10px; padding: 7px 46px 7px 16px; font-size: 13.5px; line-height: 1.4; text-align: center; color: #fff; background: linear-gradient(90deg, var(--fst-a), var(--fst-b)); border-bottom: 1px solid color-mix(in srgb, var(--fst-gold) 50%, transparent); }
.fst-ban b { font-family: 'Playfair Display', Georgia, serif; font-weight: 700; font-size: 15.5px; letter-spacing: .2px; color: var(--fst-gold); }
.fst-ban .fst-sub { opacity: .92; }
.fst-ban .fst-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--fst-gold); opacity: .85; flex: none; }
.fst-ban button { position: absolute; right: 8px; top: 50%; transform: translateY(-50%); display: inline-flex; align-items: center; justify-content: center; gap: 4px; height: 30px; padding: 0 8px; border: 0; border-radius: 8px; background: transparent; color: inherit; font: inherit; font-size: 12px; cursor: pointer; opacity: .85; }
.fst-ban button:hover, .fst-ban button:focus-visible { opacity: 1; background: rgba(255,255,255,.16); }
.fst-ban button span { display: none; }
@media (min-width: 900px) { .fst-ban button span { display: inline; } .fst-ban { padding-right: 84px; } }
.fst-flag { height: 4px; background: linear-gradient(180deg, #000 0 25%, #fff 25% 37%, #bb0000 37% 63%, #fff 63% 75%, #006600 75%); }
@media (max-width: 600px) { .fst-ban { font-size: 12.5px; padding-left: 10px; } .fst-ban .fst-sub, .fst-ban .fst-dot { display: none; } }
.fst-canvas { position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; z-index: 2147483000; }
@media print { .fst-ban, .fst-canvas, .fst-flag { display: none !important; } }
`;

function useFestive() {
  const [active, setActive] = useState(() => {
    try { const c = readCache(localStorage); return c ? c.active : null; } catch { return null; }
  });
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        if (readCache(localStorage)) return;
        const r = await fetch(`${BASE_URL}/festive/public`, { credentials: "omit" });
        if (!r.ok) return;
        const j = await r.json();
        if (!alive) return;
        writeCache(localStorage, j.active || null);
        setActive(j.active || null);
      } catch { /* offline: keep what we had */ }
    };
    load();
    const id = setInterval(load, 10 * 60 * 1000);
    const onSaved = (e) => { const a = e.detail ? e.detail.active || null : null; try { writeCache(localStorage, a); } catch { /* ignore */ } setActive(a); };
    window.addEventListener("doravo-festive", onSaved);
    return () => { alive = false; clearInterval(id); window.removeEventListener("doravo-festive", onSaved); };
  }, []);
  return active;
}

function useExamOn() {
  const [on, setOn] = useState(() => { try { return examModeActive(readExamMode()); } catch { return false; } });
  useEffect(() => {
    const check = () => { try { setOn(examModeActive(readExamMode())); } catch { setOn(false); } };
    const onStorage = (e) => { if (!e.key || e.key === EXAM_MODE_KEY) check(); };
    window.addEventListener("storage", onStorage);
    const id = setInterval(check, 30000);
    return () => { window.removeEventListener("storage", onStorage); clearInterval(id); };
  }, []);
  return on;
}

function Overlay({ type, look, intensity }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !type) return undefined;
    const mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    let stop = null;
    const run = () => { if (stop) { stop(); stop = null; } if (!(mq && mq.matches)) stop = startOverlay(c, { type, look, intensity }); };
    run();
    if (mq && mq.addEventListener) mq.addEventListener("change", run);
    return () => { if (stop) stop(); if (mq && mq.removeEventListener) mq.removeEventListener("change", run); };
  }, [type, look, intensity]);
  return <canvas ref={ref} className="fst-canvas" aria-hidden="true" data-festive-overlay={type} />;
}

export default function FestiveLayer() {
  const active = useFestive();
  const examOn = useExamOn();
  const { pathname } = useLocation();
  const key = hideKey(active);
  const [hiddenKey, setHiddenKey] = useState("");
  let hidden = hiddenKey === key;
  try { if (key && localStorage.getItem(key) === "1") hidden = true; } catch { /* storage blocked */ }

  if (!active || hidden || festiveQuiet(pathname, examOn)) return null;
  const L = lookOf(active.look);
  const hide = () => { try { localStorage.setItem(key, "1"); } catch { /* ignore */ } setHiddenKey(key); };
  const style = { "--fst-a": L.banner[0], "--fst-b": L.banner[1], "--fst-gold": L.gold };
  return (
    <>
      <style>{CSS}</style>
      {active.banner !== false && (
        <div className="fst-ban" style={style} role="status" data-festive={active.id}>
          <b>{active.greeting}</b>
          {active.sub ? <><i className="fst-dot" aria-hidden="true" /><span className="fst-sub">{active.sub}</span></> : null}
          <button type="button" onClick={hide} aria-label="Hide the festive greeting for today" title="Hide for today"><X size={16} aria-hidden="true" /><span>Hide</span></button>
        </div>
      )}
      {active.banner !== false && L.kenya ? <div className="fst-flag" aria-hidden="true" /> : null}
      {active.overlay !== false && L.overlay ? <Overlay type={L.overlay} look={L} intensity={active.intensity} /> : null}
    </>
  );
}
