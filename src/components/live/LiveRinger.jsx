import React, { useCallback, useEffect, useRef, useState } from "react";
import { PhoneCall, PhoneOutgoing, Radio, BellRing } from "lucide-react";
import { REMIND_KEY, RUNG_KEY, markRung, parseReminds, parseRung, pickRinging, soonItems, soonKey } from "../../utils/liveRing";

/* Ringing for live lessons: polls "my classes" and, the moment a lesson the user can join
   goes live, rings like a phone (sound + vibration where the device allows) with Join /
   Later buttons. Joining or postponing marks the lesson as handled on this device, so it
   rings once only. Browsers only let sound play after the user has touched the page, so the
   audio context is primed on the first tap/keypress; the visual call still shows without it. */

let audioCtx = null;
function primeAudio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    return audioCtx;
  } catch { return null; }
}
function ringBurst() {
  const ctx = primeAudio();
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(0.12, t0 + 0.03);
    gain.gain.setValueAtTime(0.12, t0 + 0.55);
    gain.gain.linearRampToValueAtTime(0, t0 + 0.7);
    gain.connect(ctx.destination);
    for (const f of [440, 480]) {
      const osc = ctx.createOscillator();
      osc.type = "sine"; osc.frequency.value = f;
      osc.connect(gain); osc.start(t0); osc.stop(t0 + 0.75);
    }
  } catch { /* visual ring only */ }
}

/* One soft two-note chime for "starting soon" (the full ring is reserved for "live now"). */
function softChime() {
  const ctx = primeAudio();
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(0.08, t0 + 0.02);
    gain.gain.setValueAtTime(0.08, t0 + 0.45);
    gain.gain.linearRampToValueAtTime(0, t0 + 0.6);
    gain.connect(ctx.destination);
    [[0, 659.25], [0.22, 880]].forEach(([at, f]) => {
      const osc = ctx.createOscillator();
      osc.type = "sine"; osc.frequency.value = f;
      osc.connect(gain); osc.start(t0 + at); osc.stop(t0 + at + 0.4);
    });
  } catch { /* visual card only */ }
}

export default function LiveRinger({ api, onJoin, pollMs = 12000 }) {
  const [ringing, setRinging] = useState(null); // the live lesson item being rung
  const [soon, setSoon] = useState(null); // a reminded lesson starting within 10 minutes
  const rungRef = useRef(null);
  const timersRef = useRef([]);
  const ringingRef = useRef(null);
  ringingRef.current = ringing;
  const soonRef = useRef(null);
  soonRef.current = soon;

  const readRung = useCallback(() => {
    try { return parseRung(localStorage.getItem(RUNG_KEY)); } catch { return {}; }
  }, []);
  const writeRung = useCallback((map) => {
    rungRef.current = map;
    try { localStorage.setItem(RUNG_KEY, JSON.stringify(map)); } catch { /* private mode: rings once per page load */ }
  }, []);

  const stopSound = useCallback(() => {
    for (const t of timersRef.current) { clearInterval(t); clearTimeout(t); }
    timersRef.current = [];
    try { if (navigator.vibrate) navigator.vibrate(0); } catch { /* ignore */ }
  }, []);

  const startRinging = useCallback((item) => {
    setSoon(null);
    setRinging(item);
    stopSound();
    ringBurst();
    try { if (navigator.vibrate) navigator.vibrate([350, 180, 350, 180, 350]); } catch { /* ignore */ }
    timersRef.current.push(setInterval(ringBurst, 2100));
    timersRef.current.push(setInterval(() => { try { if (navigator.vibrate) navigator.vibrate([350, 180, 350, 180, 350]); } catch { /* ignore */ } }, 2100));
    // like a real call: ring for a while, then go quiet (the lesson stays open in My classes)
    timersRef.current.push(setTimeout(() => {
      writeRung(markRung(rungRef.current || readRung(), item.sessionId));
      stopSound(); setRinging(null);
    }, 60000));
  }, [readRung, stopSound, writeRung]);

  const startSoon = useCallback((item) => {
    setSoon(item);
    softChime();
    try { if (navigator.vibrate) navigator.vibrate([120]); } catch { /* ignore */ }
    // a reminder is a nudge, not a call: show it briefly, then remember we showed it
    timersRef.current.push(setTimeout(() => {
      writeRung(markRung(rungRef.current || readRung(), soonKey(item.sessionId)));
      setSoon(null);
    }, 30000));
  }, [readRung, writeRung]);

  const check = useCallback(async () => {
    if (ringingRef.current) return;
    try {
      const r = await api.get("/live/my/classes");
      const fresh = pickRinging(r.data, rungRef.current || readRung());
      if (fresh.length && !ringingRef.current) { startRinging(fresh[0]); return; }
      if (!soonRef.current) {
        let reminds = {};
        try { reminds = parseReminds(localStorage.getItem(REMIND_KEY)); } catch { /* private mode */ }
        const coming = soonItems(r.data, reminds, rungRef.current || readRung());
        if (coming.length) startSoon(coming[0]);
      }
    } catch { /* not signed in / offline: try again next poll */ }
  }, [api, readRung, startRinging, startSoon]);

  useEffect(() => {
    rungRef.current = readRung();
    const prime = () => { primeAudio(); if (ringingRef.current) ringBurst(); };
    window.addEventListener("pointerdown", prime);
    window.addEventListener("keydown", prime);
    check();
    const t = setInterval(check, pollMs);
    return () => { clearInterval(t); window.removeEventListener("pointerdown", prime); window.removeEventListener("keydown", prime); stopSound(); };
  }, [check, pollMs, readRung, stopSound]);

  const answer = () => {
    const item = ringing;
    writeRung(markRung(rungRef.current || readRung(), item?.sessionId));
    stopSound(); setRinging(null);
    if (item && onJoin) onJoin(item.sessionId);
  };
  const later = () => {
    writeRung(markRung(rungRef.current || readRung(), ringing?.sessionId));
    stopSound(); setRinging(null);
  };
  const openSoon = () => {
    const item = soon;
    writeRung(markRung(rungRef.current || readRung(), soonKey(item?.sessionId)));
    stopSound(); setSoon(null);
    if (item && onJoin) onJoin(item.sessionId);
  };
  const dismissSoon = () => {
    writeRung(markRung(rungRef.current || readRung(), soonKey(soon?.sessionId)));
    stopSound(); setSoon(null);
  };

  if (soon && !ringing) {
    return (
      <div className="lr-wrap" role="alertdialog" aria-label={`Lesson starting soon: ${soon.title}`}>
        <style>{CSS}</style>
        <div className="lr-card soon">
          <div className="lr-avatar soon-avatar"><BellRing size={28} /></div>
          <div className="lr-text">
            <b>Lesson starting soon</b>
            <span>{soon.title}{soon.subject ? ` · ${soon.subject}` : ""}</span>
            <small>{soon.teacher ? `${soon.teacher} · ` : ""}starts within 10 minutes — get comfortable, your app will ring when it goes live.</small>
          </div>
          <div className="lr-actions">
            <button type="button" className="lr-btn later" onClick={dismissSoon}>Not now</button>
            <button type="button" className="lr-btn open" onClick={openSoon}><Radio size={17} /> Open waiting room</button>
          </div>
        </div>
      </div>
    );
  }
  if (!ringing) return null;
  return (
    <div className="lr-wrap" role="alertdialog" aria-label={`Live lesson ringing: ${ringing.title}`}>
      <style>{CSS}</style>
      <div className="lr-card">
        <div className="lr-avatar" style={{ background: ringing.school ? "#8B1E2D" : "#1D4ED8" }}>
          <Radio size={30} />
          <span className="lr-ping" aria-hidden="true" />
        </div>
        <div className="lr-text">
          <b>Live lesson starting</b>
          <span>{ringing.title}{ringing.subject ? ` · ${ringing.subject}` : ""}</span>
          <small>{ringing.teacher ? `${ringing.teacher} is teaching now — ` : ""}{ringing.school ? "your school classroom" : "your class"}</small>
        </div>
        <div className="lr-actions">
          <button type="button" className="lr-btn later" onClick={later}><PhoneOutgoing size={17} /> Later</button>
          <button type="button" className="lr-btn join" onClick={answer}><PhoneCall size={18} /> Join now</button>
        </div>
      </div>
    </div>
  );
}

const CSS = `
.lr-wrap { position: fixed; inset: auto 12px 12px 12px; z-index: 120; display: flex; justify-content: center; pointer-events: none; }
.lr-card { pointer-events: auto; display: flex; align-items: center; gap: 14px; max-width: 560px; width: 100%; background: #10151d; color: #f3f4f6; border: 1px solid #2b3240; border-radius: 18px; padding: 14px 16px; box-shadow: 0 18px 50px rgba(0,0,0,.55); animation: lrslide .35s ease-out; }
@keyframes lrslide { from { transform: translateY(24px); opacity: 0; } to { transform: none; opacity: 1; } }
.lr-avatar { position: relative; flex: 0 0 auto; width: 58px; height: 58px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #fff; animation: lrring 1.2s ease-in-out infinite; }
@keyframes lrring { 0%,100% { transform: rotate(0); } 10% { transform: rotate(8deg); } 20% { transform: rotate(-8deg); } 30% { transform: rotate(6deg); } 40% { transform: rotate(-6deg); } 50% { transform: rotate(0); } }
.lr-ping { position: absolute; inset: -6px; border-radius: 50%; border: 2px solid rgba(52,211,153,.7); animation: lrp 1.6s ease-out infinite; }
@keyframes lrp { from { transform: scale(.85); opacity: 1; } to { transform: scale(1.25); opacity: 0; } }
.lr-text { display: flex; flex-direction: column; min-width: 0; flex: 1; }
.lr-text b { font-size: 15px; } .lr-text span { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lr-text small { color: #9aa3b2; }
.lr-actions { display: flex; gap: 8px; flex: 0 0 auto; }
.lr-btn { display: inline-flex; align-items: center; gap: 7px; height: 44px; padding: 0 16px; border-radius: 999px; border: 1px solid #334155; background: #1b2029; color: #e7e9ee; font: inherit; font-weight: 700; cursor: pointer; }
.lr-btn.join { background: #16a34a; border-color: #16a34a; color: #fff; animation: lrglow 1.4s ease-in-out infinite; }
.lr-btn.join:hover { background: #15803d; }
.lr-btn.open { background: #b45309; border-color: #b45309; color: #fff; }
.lr-avatar.soon-avatar { background: #b45309; animation: none; }
@keyframes lrglow { 0%,100% { box-shadow: 0 0 0 0 rgba(22,163,74,.5); } 50% { box-shadow: 0 0 0 8px rgba(22,163,74,0); } }
@media (max-width: 560px) { .lr-card { flex-wrap: wrap; } .lr-actions { width: 100%; } .lr-btn { flex: 1; justify-content: center; } }
`;
