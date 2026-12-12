/* =========================================================================
   AMBIENT BACKGROUND (update 74): the living glass backdrop of the signed-in app.
     • Soft maroon / muted-teal / amber waves drift slowly behind the pages and lift toward the pointer.
     • A faint glow follows the mouse (or finger); taps send out a ripple, moving leaves small ripples.
       The ripples also push the waves, like water.
     • Panels, cards, the sidebar, the top bar and the Back / Home bar become frosted glass over it.
   Kind to weak phones: Light mode (≤4 cores, ≤3 GB, or Data Saver) draws fewer frames and skips the
   blur; "reduce motion" in the system draws one still frame; nothing is drawn while the tab is hidden
   or a full-screen page covers it. Switch: account menu → Moving background (utils/ambient.js).
   One <canvas> behind everything (z-index -1, pointer-events none), so no click is ever blocked.
========================================================================= */
import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { ambientOn, subscribeAmbient, liteDevice, reducedMotion, ambientPalette, rgba, waveY } from "../../utils/ambient";

const CSS = `
.dc-ambient-canvas { position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; z-index: -1; pointer-events: none; display: block; }
@media print { .dc-ambient-canvas { display: none !important; } }

html.dc-ambient:has(.dc-app) body, html.dc-ambient .dc-app { background: transparent; }
html.dc-ambient .dc-app {
  --glass-fill: color-mix(in srgb, var(--card) 62%, transparent);
  --glass-fill-strong: color-mix(in srgb, var(--card) 82%, transparent);
  --glass-edge: color-mix(in srgb, var(--border) 55%, rgba(255, 255, 255, 0.75));
  --glass-shine: inset 0 1px 0 rgba(255, 255, 255, 0.7);
  --glass-blur: blur(18px) saturate(1.5);
  --glass: color-mix(in srgb, var(--card) 70%, transparent);
  --glass-border: var(--glass-edge);
}
html.dc-ambient .dc-app[data-theme='dark'] {
  --glass-fill: color-mix(in srgb, var(--card) 68%, transparent);
  --glass-fill-strong: color-mix(in srgb, var(--card) 86%, transparent);
  --glass-edge: rgba(255, 255, 255, 0.09);
  --glass-shine: inset 0 1px 0 rgba(255, 255, 255, 0.06);
}
/* weaker phones: more solid, no blur (blur over a moving picture is what costs the most) */
html.dc-ambient-lite .dc-app, html.dc-ambient-lite .dc-app[data-theme='dark'] {
  --glass-fill: color-mix(in srgb, var(--card) 86%, transparent);
  --glass-fill-strong: color-mix(in srgb, var(--card) 95%, transparent);
  --glass-blur: none;
  --glass: color-mix(in srgb, var(--card) 94%, transparent);
}

html.dc-ambient .dc-app :is(.dc-panel, .dc-metrics, .hm-welcome, .hm-stat, .hm-shortcut:not(.is-main), .hm-feeline) {
  background: var(--glass-fill); border-color: var(--glass-edge);
  -webkit-backdrop-filter: var(--glass-blur); backdrop-filter: var(--glass-blur);
  box-shadow: var(--glass-shine), var(--shadow);
}
html.dc-ambient .dc-app :is(.dc-panel, .hm-stat, .hm-shortcut) :is(.dc-panel, .hm-stat) {
  background: color-mix(in srgb, var(--card) 45%, transparent); -webkit-backdrop-filter: none; backdrop-filter: none;
}
html.dc-ambient .dc-app .dc-metric { background: transparent; }
html.dc-ambient .dc-app .dc-metric:hover { background: color-mix(in srgb, var(--card) 45%, transparent); }
html.dc-ambient .dc-app .dc-panel-head:is(:has(> .dc-panel-actions > :not(.dc-top-slot)), :has(.dc-top-slot:not(:empty))) {
  background: var(--glass-fill-strong); -webkit-backdrop-filter: var(--glass-blur); backdrop-filter: var(--glass-blur);
}
html.dc-ambient .dc-app :is(.dc-head[data-sticky="true"], .dc-sticky-bar) {
  background: color-mix(in srgb, var(--bg) 58%, transparent);
  -webkit-backdrop-filter: var(--glass-blur); backdrop-filter: var(--glass-blur);
}
html.dc-ambient-lite .dc-app :is(.dc-head[data-sticky="true"], .dc-sticky-bar) { background: color-mix(in srgb, var(--bg) 94%, transparent); }
html.dc-ambient .dc-app .dc-sidebar {
  background: color-mix(in srgb, var(--sidebar) 58%, transparent); border-right-color: var(--glass-edge);
  -webkit-backdrop-filter: var(--glass-blur); backdrop-filter: var(--glass-blur);
}
html.dc-ambient-lite .dc-app .dc-sidebar { background: color-mix(in srgb, var(--sidebar) 97%, transparent); }
html.dc-ambient:has(.dc-app) .app-navbar {
  background: color-mix(in srgb, var(--card, #fff) 66%, transparent) !important;
  -webkit-backdrop-filter: blur(16px) saturate(1.5); backdrop-filter: blur(16px) saturate(1.5);
}
html.dc-ambient-lite:has(.dc-app) .app-navbar { background: color-mix(in srgb, var(--card, #fff) 95%, transparent) !important; -webkit-backdrop-filter: none; backdrop-filter: none; }
`;

function useAmbientStyles() {
  useEffect(() => {
    if (document.getElementById("dc-ambient-css")) return;
    const el = document.createElement("style");
    el.id = "dc-ambient-css";
    el.textContent = CSS;
    document.head.appendChild(el);
  }, []);
}

export default function AmbientBackground({ theme }) {
  const on = useSyncExternalStore(subscribeAmbient, ambientOn, () => false);
  useAmbientStyles();
  if (!on || typeof document === "undefined") return null;
  return createPortal(<AmbientCanvas theme={theme} />, document.body);
}

function AmbientCanvas({ theme }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return undefined;
    const lite = liteDevice();
    const still = reducedMotion();
    const root = document.documentElement;
    root.classList.add("dc-ambient");
    if (lite) root.classList.add("dc-ambient-lite");

    const pal = ambientPalette(theme);
    const frameMs = lite ? 1000 / 24 : 1000 / 45;
    const res = lite ? 0.6 : Math.min(window.devicePixelRatio || 1, 1.25);
    let w = 0, h = 0, bands = [];
    const pointer = { x: -9999, y: -9999, ex: -9999, ey: -9999, last: -1e9, pull: 0, glow: 0 };
    const ripples = [];
    let trail = { x: -9999, y: -9999, at: 0 };

    const size = () => {
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = Math.round(w * res); canvas.height = Math.round(h * res);
      ctx.setTransform(res, 0, 0, res, 0, 0);
      const phone = w < 700;
      bands = [
        { y0: h * 0.2, amp: phone ? 14 : 22, len: w * 1.05, speed: 0.22, phase: 1.3, color: pal.maroon, up: true },
        { y0: h * 0.63, amp: phone ? 16 : 24, len: w * 0.9, speed: 0.3, phase: 0, color: pal.teal },
        { y0: h * 0.75, amp: phone ? 18 : 30, len: w * 0.7, speed: 0.24, phase: 2.1, color: pal.maroon },
        { y0: h * 0.87, amp: phone ? 14 : 20, len: w * 1.1, speed: 0.38, phase: 4.2, color: pal.amber },
      ];
      if (still) draw(12, 0);
    };

    const addRipple = (x, y, big) => {
      const phone = w < 700;
      ripples.push({
        x, y, r: big ? 6 : 2, max: big ? (phone ? 170 : 240) : (phone ? 70 : 95), speed: big ? 250 : 120,
        strength: big ? 1 : 0.38, color: ripples.length % 2 ? pal.teal : pal.maroon,
      });
      if (ripples.length > 24) ripples.shift();
    };
    const moved = (x, y) => {
      const now = performance.now();
      pointer.x = x; pointer.y = y; pointer.last = now;
      if (pointer.ex < -999) { pointer.ex = x; pointer.ey = y; }
      if (Math.hypot(x - trail.x, y - trail.y) > 70 && now - trail.at > 110) { trail = { x, y, at: now }; addRipple(x, y, false); }
    };
    const onMove = (e) => moved(e.clientX, e.clientY);
    const onDown = (e) => { moved(e.clientX, e.clientY); addRipple(e.clientX, e.clientY, true); };
    const onTouch = (e) => { const t = e.touches?.[0]; if (t) moved(t.clientX, t.clientY); };
    const onLeave = (e) => { if (!e.relatedTarget) pointer.last = -1e9; };

    function draw(t, dt) {
      ctx.clearRect(0, 0, w, h);
      const big = Math.max(w, h);
      // 1 · three slow colour clouds
      const blobs = [
        [w * (0.18 + 0.1 * Math.sin(t * 0.05)), h * (0.22 + 0.08 * Math.cos(t * 0.04)), pal.maroon],
        [w * (0.82 + 0.08 * Math.cos(t * 0.045 + 1)), h * (0.3 + 0.1 * Math.sin(t * 0.05 + 2)), pal.teal],
        [w * (0.55 + 0.14 * Math.sin(t * 0.035 + 4)), h * (0.9 + 0.05 * Math.cos(t * 0.06)), pal.amber],
      ];
      for (const [x, y, c] of blobs) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, big * 0.45);
        g.addColorStop(0, rgba(c, pal.blob)); g.addColorStop(1, rgba(c, 0));
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      }
      // 2 · the glow that follows the pointer (eases after it, fades when the pointer rests)
      const k = Math.min(1, dt * 5);
      pointer.ex += (pointer.x - pointer.ex) * k; pointer.ey += (pointer.y - pointer.ey) * k;
      const active = performance.now() - pointer.last < 2500;
      pointer.pull += ((active ? 1 : 0) - pointer.pull) * Math.min(1, dt * 2.5);
      if (pointer.pull > 0.01) {
        const g = ctx.createRadialGradient(pointer.ex, pointer.ey, 0, pointer.ex, pointer.ey, 280);
        g.addColorStop(0, rgba(pal.maroon, pal.glow * pointer.pull));
        g.addColorStop(0.55, rgba(pal.teal, pal.glow * 0.45 * pointer.pull));
        g.addColorStop(1, rgba(pal.teal, 0));
        ctx.fillStyle = g; ctx.fillRect(pointer.ex - 280, pointer.ey - 280, 560, 560);
      }
      // 3 · the waves (they bend toward the pointer and wobble where a ripple passes)
      const p = { x: pointer.ex, y: pointer.ey, pull: pointer.pull };
      const step = w < 700 ? 12 : 16;
      for (const b of bands) {
        ctx.beginPath();
        ctx.moveTo(0, b.up ? 0 : h);
        for (let x = 0; x <= w + step; x += step) ctx.lineTo(x, waveY(x, t, b, p, ripples));
        ctx.lineTo(w + step, b.up ? 0 : h);
        ctx.closePath();
        const g = b.up ? ctx.createLinearGradient(0, b.y0 + b.amp, 0, 0) : ctx.createLinearGradient(0, b.y0 - b.amp, 0, h);
        g.addColorStop(0, rgba(b.color, pal.wave)); g.addColorStop(1, rgba(b.color, pal.wave * 0.3));
        ctx.fillStyle = g; ctx.fill();
        ctx.beginPath();
        for (let x = 0; x <= w + step; x += step) { const y = waveY(x, t, b, p, ripples); if (x) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
        ctx.strokeStyle = rgba(b.color, pal.line); ctx.lineWidth = 1.2; ctx.stroke();
      }
      // 4 · ripple rings
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        r.r += r.speed * dt;
        const life = 1 - r.r / r.max;
        if (life <= 0) { ripples.splice(i, 1); continue; }
        const a = pal.ring * r.strength * life ** 1.4;
        ctx.lineWidth = r.strength > 0.5 ? 2 : 1.3;
        ctx.strokeStyle = rgba(r.color, a);
        ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
        if (r.r > 18) { ctx.strokeStyle = rgba(r.color, a * 0.55); ctx.beginPath(); ctx.arc(r.x, r.y, r.r * 0.62, 0, Math.PI * 2); ctx.stroke(); }
        if (r.strength > 0.5 && life > 0.6) {
          const g = ctx.createRadialGradient(r.x, r.y, 0, r.x, r.y, r.r);
          g.addColorStop(0, rgba(r.color, 0.1 * (life - 0.6) / 0.4)); g.addColorStop(1, rgba(r.color, 0));
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    size();
    window.addEventListener("resize", size);
    if (still) return () => { window.removeEventListener("resize", size); root.classList.remove("dc-ambient", "dc-ambient-lite"); };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    document.addEventListener("mouseout", onLeave);
    let raf = 0, lastFrame = 0, t = 0, n = 0, covered = false;
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden || now - lastFrame < frameMs - 2) return;
      const dt = Math.min(0.1, (now - (lastFrame || now)) / 1000);
      lastFrame = now; t += dt;
      if (n++ % 30 === 0) covered = !!document.querySelector(".dc-overlay-page"); // a full-screen page hides it anyway
      if (!covered) draw(t, dt);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", size);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("touchmove", onTouch);
      document.removeEventListener("mouseout", onLeave);
      root.classList.remove("dc-ambient", "dc-ambient-lite");
    };
  }, [theme]);

  return <canvas ref={ref} className="dc-ambient-canvas" aria-hidden="true" />;
}
