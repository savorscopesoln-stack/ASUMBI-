/* Update 51 — festive overlay engine (plain canvas, no React).
   startOverlay(canvas, { type, look, intensity }) -> stop()
   Types: snow, fireworks, stars, petals, confetti, flag, leaves, lights.
   Light by design: few particles, low alpha, capped device pixel ratio, paused while the tab is hidden. */
import { particleCount } from "./festiveUtil.js";

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

function hexA(hex, a) {
  const h = String(hex).replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function makeFaller(type, w, h, colors, fromTop) {
  const p = { x: rand(0, w), y: fromTop ? rand(-60, -10) : rand(-h * 0.1, h), rot: rand(0, TAU), vr: rand(-0.03, 0.03), ph: rand(0, TAU), c: pick(colors) };
  if (type === "snow") Object.assign(p, { r: rand(1.2, 3.4), vy: rand(0.35, 1.1), sway: rand(0.2, 0.7), a: rand(0.55, 0.95) });
  else if (type === "petals") Object.assign(p, { r: rand(4, 7), vy: rand(0.4, 0.9), sway: rand(0.6, 1.3), a: rand(0.55, 0.85) });
  else if (type === "leaves") Object.assign(p, { r: rand(5, 9), vy: rand(0.45, 1), sway: rand(0.7, 1.4), a: rand(0.55, 0.85) });
  else Object.assign(p, { r: rand(3, 6), vy: rand(0.8, 1.7), sway: rand(0.3, 0.9), a: rand(0.6, 0.9), vr: rand(-0.12, 0.12) });
  return p;
}

function drawFaller(ctx, type, p, k) {
  ctx.globalAlpha = p.a * k;
  if (type === "snow") {
    ctx.fillStyle = "rgba(110,140,170,.45)"; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 0.9, 0, TAU); ctx.fill();
    ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
    return;
  }
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c;
  if (type === "petals") { ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, TAU); ctx.fill(); }
  else if (type === "leaves") {
    ctx.beginPath(); ctx.moveTo(0, -p.r); ctx.quadraticCurveTo(p.r * 0.9, 0, 0, p.r); ctx.quadraticCurveTo(-p.r * 0.9, 0, 0, -p.r); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,.18)"; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(0, -p.r); ctx.lineTo(0, p.r); ctx.stroke();
  } else {
    const flip = Math.abs(Math.cos(p.ph)); // confetti turning over
    if (p.c.toUpperCase() === "#FFFFFF") { ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.lineWidth = 0.6; ctx.strokeRect(-p.r, (-p.r * 0.45) * flip, p.r * 2, p.r * 0.9 * flip); }
    ctx.fillRect(-p.r, (-p.r * 0.45) * flip, p.r * 2, p.r * 0.9 * flip);
  }
  ctx.restore();
}

export function startOverlay(canvas, { type = "snow", look, intensity = "light" } = {}) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const colors = (look && look.particles && look.particles.length ? look.particles : ["#FFFFFF"]);
  const gold = (look && look.gold) || "#F3C969";
  const k = intensity === "normal" ? 1 : 0.8;
  let w = 0, h = 0, raf = 0, running = true, items = [], bursts = [], nextBurst = 0, t = 0;

  function size() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = particleCount(type, w, h, intensity);
    if (["snow", "petals", "leaves", "confetti", "flag"].includes(type)) {
      while (items.length < n) items.push(makeFaller(type, w, h, colors, false));
      items.length = n;
    } else if (type === "stars") {
      items = Array.from({ length: n }, () => ({ x: rand(0, w), y: rand(0, h * 0.55), r: rand(1.5, 4.2), ph: rand(0, TAU), sp: rand(0.01, 0.035), c: pick(colors) }));
    } else if (type === "lights") {
      const gap = Math.max(46, w / Math.max(8, n));
      items = Array.from({ length: Math.ceil(w / gap) + 1 }, (_, i) => ({ x: i * gap + gap / 2, ph: i * 1.3, c: colors[i % colors.length] }));
    }
  }

  function burst() {
    const x = rand(w * 0.12, w * 0.88), y = rand(h * 0.12, h * 0.45), c = pick(colors), n = intensity === "normal" ? 46 : 30, sp = rand(2.2, 3.6);
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rand(-0.05, 0.05), v = sp * rand(0.6, 1); bursts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, c }); }
  }

  function frame() {
    if (!running) return;
    t++;
    ctx.clearRect(0, 0, w, h);
    if (["snow", "petals", "leaves", "confetti", "flag"].includes(type)) {
      for (const p of items) {
        p.ph += 0.02; p.y += p.vy; p.x += Math.sin(p.ph) * p.sway * 0.6; p.rot += p.vr;
        if (p.y > h + 20) Object.assign(p, makeFaller(type, w, h, colors, true));
        drawFaller(ctx, type, p, k);
      }
    } else if (type === "stars") {
      for (const s of items) {
        s.ph += s.sp; const a = (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(s.ph))) * 0.75 * k;
        ctx.globalAlpha = a; ctx.fillStyle = s.c;
        ctx.beginPath(); // four-point sparkle
        ctx.moveTo(s.x, s.y - s.r * 2); ctx.quadraticCurveTo(s.x, s.y, s.x + s.r * 2, s.y); ctx.quadraticCurveTo(s.x, s.y, s.x, s.y + s.r * 2); ctx.quadraticCurveTo(s.x, s.y, s.x - s.r * 2, s.y); ctx.quadraticCurveTo(s.x, s.y, s.x, s.y - s.r * 2);
        ctx.fill();
      }
    } else if (type === "lights") {
      const sag = 14, y0 = 2;
      ctx.globalAlpha = 0.55 * k; ctx.strokeStyle = "#5b4636"; ctx.lineWidth = 1.2; ctx.beginPath();
      for (let x = 0; x <= w; x += 8) { const y = y0 + sag * Math.abs(Math.sin((x / Math.max(1, items[1] ? items[1].x - items[0].x : 60)) * Math.PI)); x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
      for (const b of items) {
        const glow = 0.55 + 0.45 * Math.sin(t * 0.04 + b.ph), y = y0 + sag + 4;
        const g = ctx.createRadialGradient(b.x, y, 0, b.x, y, 16);
        g.addColorStop(0, hexA(b.c, 0.55 * glow * k)); g.addColorStop(1, hexA(b.c, 0));
        ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, y, 16, 0, TAU); ctx.fill();
        ctx.globalAlpha = (0.65 + 0.35 * glow) * k; ctx.fillStyle = b.c; ctx.beginPath(); ctx.ellipse(b.x, y, 3.6, 5.2, 0, 0, TAU); ctx.fill();
      }
    } else if (type === "fireworks") {
      if (t >= nextBurst) { burst(); nextBurst = t + (intensity === "normal" ? rand(60, 120) : rand(110, 200)); }
      for (const b of bursts) {
        b.x += b.vx; b.y += b.vy; b.vy += 0.035; b.vx *= 0.985; b.vy *= 0.985; b.life -= 0.014;
        ctx.globalAlpha = Math.max(0, b.life) * 0.85 * k; ctx.fillStyle = b.life > 0.75 ? gold : b.c;
        ctx.beginPath(); ctx.arc(b.x, b.y, 1.8, 0, TAU); ctx.fill();
      }
      bursts = bursts.filter((b) => b.life > 0);
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  }

  const onVis = () => {
    if (document.hidden) { running = false; cancelAnimationFrame(raf); }
    else if (!running) { running = true; raf = requestAnimationFrame(frame); }
  };
  size();
  window.addEventListener("resize", size);
  document.addEventListener("visibilitychange", onVis);
  raf = requestAnimationFrame(frame);
  return () => {
    running = false; cancelAnimationFrame(raf);
    window.removeEventListener("resize", size);
    document.removeEventListener("visibilitychange", onVis);
    ctx.clearRect(0, 0, w, h);
  };
}
