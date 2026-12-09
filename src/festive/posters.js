/* Festive themes (update 51): the poster maker's templates.
   10 designs x 6 sizes. 30 ready-made presets are offered in Doravo Finance › Festive themes › Posters; any
   design can also be switched to any size. Everything is vector (SVG), rendered to PNG / JPG in the browser
   at HD (social sizes at 2x, A4 at 300 dpi). Pure code: the tests render every preset for every festivity. */
import { LOOKS, lookOf } from "./looks.js";
import { hero, icon, sparkle, star5, rng, shade, gradients, kenyaFlag } from "./motifs.js";

const { lin, rad } = gradients;
const f = (n) => (Math.round(n * 100) / 100).toString();
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const SIZES = {
  square: { w: 1080, h: 1080, scale: 2, label: "Square post", use: "Instagram, Facebook, WhatsApp" },
  portrait: { w: 1080, h: 1350, scale: 2, label: "Portrait post", use: "Instagram and Facebook feed" },
  story: { w: 1080, h: 1920, scale: 2, label: "Story / Status", use: "WhatsApp status, Instagram, Facebook and TikTok stories" },
  landscape: { w: 1920, h: 1080, scale: 2, label: "Landscape HD", use: "X (Twitter), YouTube, TV screens and projectors" },
  banner: { w: 1200, h: 630, scale: 2, label: "Link banner", use: "Facebook, LinkedIn, website and email" },
  a4: { w: 2480, h: 3508, scale: 1, label: "A4 print, 300 dpi", use: "Printing and notice boards" },
};
export const SIZE_IDS = Object.keys(SIZES);
export const exportSize = (id) => { const s = SIZES[id] || SIZES.square; return { w: s.w * s.scale, h: s.h * s.scale }; };

export const DESIGNS = [
  { id: "royal", name: "Royal frame" },
  { id: "ribbon", name: "Ribbons" },
  { id: "bokeh", name: "Evening lights" },
  { id: "minimal", name: "Classic card" },
  { id: "split", name: "Split panel" },
  { id: "arch", name: "Arch window" },
  { id: "burst", name: "Sunburst seal" },
  { id: "confetti", name: "Celebration" },
  { id: "pattern", name: "Pattern card" },
  { id: "wave", name: "Waves" },
];
const PLAN = {
  royal: ["square", "story", "a4"], ribbon: ["landscape", "square", "portrait"], bokeh: ["story", "square", "banner"],
  minimal: ["portrait", "a4", "square"], split: ["landscape", "banner", "portrait"], arch: ["story", "portrait", "a4"],
  burst: ["square", "landscape", "story"], confetti: ["portrait", "banner", "story"], pattern: ["square", "a4", "landscape"],
  wave: ["banner", "landscape", "a4"],
};
/* The 30 ready-made posters, numbered 1 to 30: each design in three sizes. */
export const PRESETS = [0, 1, 2].flatMap((k) => DESIGNS.map((d) => ({ design: d.id, size: PLAN[d.id][k] })))
  .map((p, i) => ({ ...p, n: i + 1, name: `${DESIGNS.find((d) => d.id === p.design).name} · ${SIZES[p.size].label}` }));

/* ---------------- fonts and text fitting ---------------- */
export const FONTS = {
  display: { family: "'Playfair Display', Georgia, 'Times New Roman', serif", weight: 900, style: "normal", k: 0.6 },
  italic: { family: "'Playfair Display', Georgia, serif", weight: 700, style: "italic", k: 0.53 },
  script: { family: "'Great Vibes', 'Brush Script MT', cursive", weight: 400, style: "normal", k: 0.43 },
  sans: { family: "Montserrat, 'Segoe UI', Arial, sans-serif", weight: 800, style: "normal", k: 0.68, kUp: 0.8 },
  sansMed: { family: "Montserrat, 'Segoe UI', Arial, sans-serif", weight: 600, style: "normal", k: 0.6, kUp: 0.74 },
};
/* Rough widths when no browser is there to measure (tests); the browser passes a canvas measurer. */
export function approxMeasure(text, font, size, spacing = 0, upper = false) {
  const k = upper && font.kUp ? font.kUp : font.k;
  return String(text).length * size * (k + spacing);
}

function partitions(words, k) {
  if (k === 1) return [[words.join(" ")]];
  const out = [];
  for (let i = 1; i <= words.length - k + 1; i++) for (const rest of partitions(words.slice(i), k - 1)) out.push([words.slice(0, i).join(" "), ...rest]);
  return out;
}

function fit(text, o, M) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return { lines: [], size: 0 };
  const lh = o.lh || 1.12, maxLines = Math.min(o.maxLines || 3, words.length);
  let best = null;
  for (let k = 1; k <= maxLines; k++) {
    let bestP = null;
    for (const p of partitions(words, k)) {
      const w = Math.max(...p.map((l) => M(o.upper ? l.toUpperCase() : l, o.font, 100, o.spacing || 0, o.upper) / 100));
      if (!bestP || w < bestP.w) bestP = { p, w };
    }
    const size = Math.min(o.maxSize, o.maxW / bestP.w, o.maxH ? o.maxH / (1 + (k - 1) * lh) : Infinity);
    const score = size * Math.pow(0.9, k - 1);
    if (!best || score > best.score) best = { lines: bestP.p, size, score };
  }
  return { lines: best.lines, size: Math.max(o.minSize || 0, best.size) };
}

/* A text block: returns its height and a draw(yTop) function. */
function block(text, o, M) {
  const t = fit(text, o, M);
  const lh = o.lh || 1.12;
  const h = t.lines.length ? t.size * (0.98 + (t.lines.length - 1) * lh) : 0;
  return {
    h, size: t.size, lines: t.lines,
    draw: (yTop, x, anchor = "middle") => (t.lines.length ? `<text x="${f(x)}" y="${f(yTop + t.size * 0.8)}" text-anchor="${anchor}" font-family="${esc(o.font.family)}" font-weight="${o.font.weight}" font-style="${o.font.style}" font-size="${f(t.size)}"${o.spacing ? ` letter-spacing="${f(o.spacing * t.size)}"` : ""} fill="${o.fill}"${o.op != null ? ` fill-opacity="${o.op}"` : ""}${o.filter ? ` filter="url(#${o.filter})"` : ""}>${t.lines.map((l, i) => `<tspan x="${f(x)}"${i ? ` dy="${f(t.size * lh)}"` : ""}>${esc(o.upper ? l.toUpperCase() : l)}</tspan>`).join("")}</text>` : ""),
  };
}
const gap = (h) => ({ h, draw: () => "" });
/* Lay out a column of words, shrinking it until it fits between top and bottom. */
function fstack(make, top, bottom, x, anchor) {
  let items = make(1);
  for (let k = 0.94; k >= 0.5 && items.reduce((a, b) => a + b.h, 0) > bottom - top; k -= 0.06) items = make(k);
  return stack(items, top, bottom, x, anchor);
}
function stack(items, top, bottom, x, anchor) {
  const total = items.reduce((a, b) => a + b.h, 0);
  let y = top + Math.max(0, (bottom - top - total) / 2);
  let out = "";
  for (const it of items) { out += it.draw(y, x, anchor); y += it.h; }
  return out;
}
function rule(w, color, u, diamond = true) {
  return { h: 34 * u, draw: (y, x, anchor) => {
    const cx = anchor === "start" ? x + w / 2 : x, cy = y + 17 * u;
    return `<path d="M${f(cx - w / 2)} ${f(cy)} L${f(cx - 14 * u)} ${f(cy)} M${f(cx + 14 * u)} ${f(cy)} L${f(cx + w / 2)} ${f(cy)}" stroke="${color}" stroke-width="${f(2.2 * u)}" stroke-linecap="round"/>`
      + (diamond ? `<path d="M${f(cx)} ${f(cy - 8 * u)} L${f(cx + 8 * u)} ${f(cy)} L${f(cx)} ${f(cy + 8 * u)} L${f(cx - 8 * u)} ${f(cy)} Z" fill="${color}"/>` : "");
  } };
}

function footer(T, x, y, anchor, color, u, op = 0.85) {
  if (!T.brand || T.brand.show === false) return "";
  const size = 24 * u, logo = T.brand.logo, ls = 38 * u;
  const name = esc(T.brand.name || "Doravo Core"), site = T.brand.site ? ` · ${esc(T.brand.site)}` : "";
  const textW = (String(T.brand.name || "Doravo Core").length + String(T.brand.site || "").length + 3) * size * 0.58;
  const total = (logo ? ls + 12 * u : 0) + textW;
  const x0 = anchor === "middle" ? x - total / 2 : anchor === "end" ? x - total : x;
  return `<g opacity="${op}">${logo ? `<image href="${esc(logo)}" x="${f(x0)}" y="${f(y - ls * 0.72)}" width="${f(ls)}" height="${f(ls)}" preserveAspectRatio="xMidYMid meet"/>` : ""}`
    + `<text x="${f(x0 + (logo ? ls + 12 * u : 0))}" y="${f(y)}" font-family="${esc(FONTS.sansMed.family)}" font-weight="600" font-size="${f(size)}" fill="${color}"><tspan font-weight="800">${name}</tspan>${site}</text></g>`;
}

/* the words on a poster */
function words(T, L, u0, o0) {
  const M = T.measure;
  const sc = o0.scale || 1, u = u0 * sc;
  const o = { ...o0, gMax: o0.gMax * sc };
  const items = [];
  if (o.kicker !== false && T.kicker) items.push(block(T.kicker, { font: FONTS.sansMed, maxSize: 30 * u * (o.k || 1), maxW: o.w, maxLines: 1, upper: true, spacing: 0.28, fill: o.kickerFill || L.gold }, M), gap(22 * u));
  const g = block(T.greeting, { font: o.gFont || FONTS.display, maxSize: o.gMax, maxW: o.w, maxH: o.gH, maxLines: o.gLines || 3, lh: o.gLh || 1.05, upper: !!o.gUpper, fill: o.gFill, filter: o.gFilter, spacing: o.gSpacing || 0 }, M);
  items.push(g);
  if (o.rule !== false) items.push(gap(18 * u), rule(Math.min(o.w * 0.5, 300 * u), o.ruleFill || L.gold, u));
  else items.push(gap(26 * u));
  if (T.sub) items.push(gap(14 * u), block(T.sub, { font: FONTS.sansMed, maxSize: 34 * u * (o.s || 1), minSize: 15 * u, maxW: Math.min(o.w, 900 * u * (o.s || 1)), maxLines: 3, lh: 1.35, fill: o.subFill, op: o.subOp ?? 0.85 }, M));
  if (T.from) items.push(gap(26 * u), block(T.from, { font: FONTS.italic, maxSize: 34 * u * (o.s || 1), maxW: o.w, maxLines: 2, lh: 1.25, fill: o.fromFill || L.gold }, M));
  return items;
}

/* ---------------- the ten designs ---------------- */
const D = {};

D.royal = (W, H, L, T, ctx, u, land) => {
  let s = `<rect width="${W}" height="${H}" fill="${rad(ctx, [[0, shade(L.deep, 0.14)], [0.6, L.deep], [1, L.deep2]], 0.5, 0.38, 0.8)}"/>`;
  const r = rng(3);
  for (let i = 0; i < 40; i++) s += sparkle(r() * W, r() * H, (4 + r() * 10) * u, L.gold, 0.15 + r() * 0.35);
  const m = 44 * u;
  s += `<rect x="${f(m)}" y="${f(m)}" width="${f(W - 2 * m)}" height="${f(H - 2 * m)}" fill="none" stroke="${L.gold}" stroke-width="${f(3 * u)}"/>`;
  s += `<rect x="${f(m + 14 * u)}" y="${f(m + 14 * u)}" width="${f(W - 2 * m - 28 * u)}" height="${f(H - 2 * m - 28 * u)}" fill="none" stroke="${L.gold}" stroke-width="${f(1.2 * u)}" opacity=".6"/>`;
  for (const [cx, cy] of [[m, m], [W - m, m], [m, H - m], [W - m, H - m]]) s += `<path d="M${f(cx)} ${f(cy - 16 * u)} L${f(cx + 16 * u)} ${f(cy)} L${f(cx)} ${f(cy + 16 * u)} L${f(cx - 16 * u)} ${f(cy)} Z" fill="${L.gold}"/>`;
  const glow = ctx.filter("glow");
  if (land) {
    const hs = Math.min(H * 0.62, W * 0.34);
    s += `<g filter="url(#${glow})">${hero(L.motif, W * 0.28, H * 0.5, hs, L, ctx, { shadow: ctx.filter("shadow") })}</g>`;
    s += fstack((k) => words(T, L, u, { scale: k,  w: W * 0.46, gMax: 140 * u, gH: H * 0.42, gFill: L.light, subFill: L.light }), m + 40 * u, H - m - 90 * u, W * 0.7, "middle");
    s += footer(T, W * 0.7, H - m - 46 * u, "middle", L.light, u);
  } else {
    const hs = Math.min(W * 0.44, H * 0.3);
    s += `<g filter="url(#${glow})">${hero(L.motif, W / 2, m + 60 * u + hs / 2, hs, L, ctx, { shadow: ctx.filter("shadow") })}</g>`;
    s += fstack((k) => words(T, L, u, { scale: k,  w: W - 2 * m - 120 * u, gMax: 150 * u, gH: H * 0.3, gFill: L.light, subFill: L.light }), m + 90 * u + hs, H - m - 100 * u, W / 2, "middle");
    s += footer(T, W / 2, H - m - 50 * u, "middle", L.light, u);
  }
  return s;
};

function ribbons(W, H, L, ctx, y0, u, tilt) {
  const k = L.kenya;
  const bands = k ? [[k.black, 60], [k.white, 12], [k.red, 44], [k.white, 12], [k.green, 60]] : [[L.deep, 60], [L.gold, 10], [L.accent, 44], [L.gold, 10], [L.accent2, 60]];
  let y = y0, out = `<g transform="rotate(${tilt} ${f(W / 2)} ${f(y0)})">`;
  for (const [c, t] of bands) {
    const h = t * u, a = 46 * u;
    out += `<path d="M${f(-W * 0.3)} ${f(y)} C${f(W * 0.15)} ${f(y - a)} ${f(W * 0.55)} ${f(y + a)} ${f(W * 1.3)} ${f(y - a * 0.4)} L${f(W * 1.3)} ${f(y - a * 0.4 + h)} C${f(W * 0.55)} ${f(y + a + h)} ${f(W * 0.15)} ${f(y - a + h)} ${f(-W * 0.3)} ${f(y + h)} Z" fill="${c}"/>`;
    y += h;
  }
  return out + "</g>";
}
D.ribbon = (W, H, L, T, ctx, u, land) => {
  let s = `<rect width="${W}" height="${H}" fill="${rad(ctx, [[0, "#FFFFFF"], [1, L.light]], 0.3, 0.2, 1)}"/>`;
  s += ribbons(W, H, L, ctx, H * (land ? 0.78 : 0.8), u, -8) + ribbons(W, H, L, ctx, -H * 0.02, u * 0.7, -8).replace(/<g /, `<g opacity=".18" `);
  if (land) {
    const hs = H * 0.42;
    s += hero(L.motif, W * 0.76, H * 0.4, hs, L, ctx, { shadow: ctx.filter("shadow") });
    s += fstack((k) => words(T, L, u, { scale: k,  w: W * 0.52, gFont: FONTS.sans, gUpper: true, gMax: 120 * u, gH: H * 0.36, gFill: L.ink, kickerFill: L.accent, subFill: L.ink, subOp: 0.72, fromFill: L.accent }), 70 * u, H * 0.7, 90 * u, "start");
    s += footer(T, 90 * u, H * 0.72, "start", L.ink, u, 0.7);
  } else {
    const hs = Math.min(W * 0.36, H * 0.24);
    s += hero(L.motif, W / 2, 80 * u + hs / 2, hs, L, ctx, { shadow: ctx.filter("shadow") });
    s += fstack((k) => words(T, L, u, { scale: k,  w: W * 0.82, gFont: FONTS.sans, gUpper: true, gMax: 120 * u, gH: H * 0.3, gFill: L.ink, kickerFill: L.accent, subFill: L.ink, subOp: 0.72, fromFill: L.accent }), 110 * u + hs, H * 0.72, W / 2, "middle");
    s += footer(T, W / 2, H * 0.75, "middle", L.ink, u, 0.7);
  }
  return s;
};

D.bokeh = (W, H, L, T, ctx, u, land) => {
  let s = `<rect width="${W}" height="${H}" fill="${lin(ctx, [[0, shade(L.deep, 0.08)], [1, L.deep2]], 0, 0, 1, 1)}"/>`;
  const blur = ctx.filter("blur"), r = rng(9);
  let dots = "";
  for (let i = 0; i < 46; i++) dots += `<circle cx="${f(r() * W)}" cy="${f(r() * H)}" r="${f((14 + r() * 90) * u)}" fill="${[L.gold, L.accent, L.accent2, "#FFFFFF"][i % 4]}" opacity="${f(0.06 + r() * 0.22)}"/>`;
  s += `<g filter="url(#${blur})">${dots}</g>`;
  for (let i = 0; i < 26; i++) s += sparkle(r() * W, r() * H, (5 + r() * 12) * u, L.gold, 0.4 + r() * 0.5);
  const gold = lin(ctx, [[0, shade(L.gold, 0.45)], [0.5, L.gold], [1, shade(L.gold, -0.2)]], 0, 0, 0, 1);
  const hs = Math.min(W, H) * (land ? 0.26 : 0.22);
  const top = land ? H * 0.08 : H * 0.1;
  s += icon(L.motif, W / 2, top + hs * 0.35, hs * 0.7, L, ctx, L.gold);
  s += fstack((k) => words(T, L, u, { scale: k,  w: W * 0.84, gFont: FONTS.script, gMax: 230 * u, gH: H * (land ? 0.42 : 0.3), gLines: 2, gLh: 0.95, gFill: gold, rule: false, subFill: L.light, kicker: true }), top + hs * 0.8, H - 120 * u, W / 2, "middle");
  s += footer(T, W / 2, H - 60 * u, "middle", L.light, u, 0.75);
  return s;
};

D.minimal = (W, H, L, T, ctx, u, land) => {
  let s = `<rect width="${W}" height="${H}" fill="${L.light}"/>`;
  const m = 56 * u;
  s += `<rect x="${f(m)}" y="${f(m)}" width="${f(W - 2 * m)}" height="${f(H - 2 * m)}" fill="none" stroke="${L.deep}" stroke-width="${f(1.6 * u)}" opacity=".5"/>`;
  for (const [cx, cy] of [[m, m], [W - m, m], [m, H - m], [W - m, H - m]]) s += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(26 * u)}" fill="${L.light}"/>` + icon(L.motif, cx, cy, 40 * u, L, ctx, L.gold);
  if (land) {
    const hs = H * 0.5;
    s += hero(L.motif, W * 0.3, H * 0.5, hs, L, ctx);
    s += fstack((k) => words(T, L, u, { scale: k,  w: W * 0.44, gFont: FONTS.italic, gMax: 130 * u, gH: H * 0.4, gFill: L.deep, kickerFill: L.accent, subFill: L.ink, subOp: 0.7, fromFill: L.accent }), m + 40 * u, H - m - 90 * u, W * 0.7, "middle");
    s += footer(T, W * 0.7, H - m - 40 * u, "middle", L.ink, u, 0.6);
  } else {
    const hs = Math.min(W * 0.4, H * 0.27);
    s += hero(L.motif, W / 2, m + 70 * u + hs / 2, hs, L, ctx);
    s += fstack((k) => words(T, L, u, { scale: k,  w: W - 2 * m - 140 * u, gFont: FONTS.italic, gMax: 140 * u, gH: H * 0.3, gFill: L.deep, kickerFill: L.accent, subFill: L.ink, subOp: 0.7, fromFill: L.accent }), m + 100 * u + hs, H - m - 100 * u, W / 2, "middle");
    s += footer(T, W / 2, H - m - 46 * u, "middle", L.ink, u, 0.6);
  }
  return s;
};

D.split = (W, H, L, T, ctx, u, land) => {
  let s = `<rect width="${W}" height="${H}" fill="${L.light}"/>`;
  const panelFill = lin(ctx, [[0, shade(L.deep, 0.1)], [1, L.deep2]], 0, 0, 1, 1);
  const r = rng(5);
  const faint = (x0, y0, x1, y1) => { let o = ""; for (let i = 0; i < 14; i++) o += icon(L.motif, x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), (30 + r() * 30) * u, L, ctx, L.gold); return `<g opacity=".16">${o}</g>`; };
  if (land) {
    const pw = W * 0.44;
    s += `<path d="M0 0 L${f(pw)} 0 C${f(pw + 60 * u)} ${f(H * 0.35)} ${f(pw - 60 * u)} ${f(H * 0.65)} ${f(pw)} ${f(H)} L0 ${f(H)} Z" fill="${panelFill}"/>`;
    s += `<path d="M${f(pw + 14 * u)} 0 C${f(pw + 74 * u)} ${f(H * 0.35)} ${f(pw - 46 * u)} ${f(H * 0.65)} ${f(pw + 14 * u)} ${f(H)}" stroke="${L.gold}" stroke-width="${f(4 * u)}" fill="none"/>`;
    s += faint(0, 0, pw * 0.9, H) + hero(L.motif, pw * 0.5, H * 0.5, Math.min(H * 0.6, pw * 0.8), L, ctx, { shadow: ctx.filter("shadow") });
    const x = pw + 90 * u;
    s += fstack((k) => words(T, L, u, { scale: k,  w: W - x - 70 * u, gMax: 120 * u, gH: H * 0.42, gFill: L.deep, kickerFill: L.accent, subFill: L.ink, subOp: 0.72, fromFill: L.accent }), 50 * u, H - 100 * u, x, "start");
    s += footer(T, x, H - 50 * u, "start", L.ink, u, 0.65);
  } else {
    const ph = H * 0.5;
    s += `<path d="M0 0 L${f(W)} 0 L${f(W)} ${f(ph)} C${f(W * 0.65)} ${f(ph + 70 * u)} ${f(W * 0.35)} ${f(ph - 70 * u)} 0 ${f(ph)} Z" fill="${panelFill}"/>`;
    s += `<path d="M${f(W)} ${f(ph + 16 * u)} C${f(W * 0.65)} ${f(ph + 86 * u)} ${f(W * 0.35)} ${f(ph - 54 * u)} 0 ${f(ph + 16 * u)}" stroke="${L.gold}" stroke-width="${f(4 * u)}" fill="none"/>`;
    s += faint(0, 0, W, ph * 0.9) + hero(L.motif, W / 2, ph * 0.48, Math.min(ph * 0.66, W * 0.6), L, ctx, { shadow: ctx.filter("shadow") });
    s += fstack((k) => words(T, L, u, { scale: k,  w: W * 0.82, gMax: 130 * u, gH: H * 0.2, gFill: L.deep, kickerFill: L.accent, subFill: L.ink, subOp: 0.72, fromFill: L.accent }), ph + 70 * u, H - 100 * u, W / 2, "middle");
    s += footer(T, W / 2, H - 50 * u, "middle", L.ink, u, 0.65);
  }
  return s;
};

D.arch = (W, H, L, T, ctx, u, land) => {
  let s = `<rect width="${W}" height="${H}" fill="${lin(ctx, [[0, L.light], [1, shade(L.accent2, 0.82)]])}"/>`;
  const archFill = lin(ctx, [[0, shade(L.deep, 0.12)], [1, L.deep2]]);
  const arch = (x, y, w, h) => `M${f(x)} ${f(y + h)} L${f(x)} ${f(y + w / 2)} A${f(w / 2)} ${f(w / 2)} 0 0 1 ${f(x + w)} ${f(y + w / 2)} L${f(x + w)} ${f(y + h)} Z`;
  const r = rng(13);
  const inside = (x, y, w, h) => {
    let o = `<path d="${arch(x, y, w, h)}" fill="${archFill}"/><path d="${arch(x - 16 * u, y - 16 * u, w + 32 * u, h + 16 * u)}" fill="none" stroke="${L.gold}" stroke-width="${f(3 * u)}"/>`;
    for (let i = 0; i < 18; i++) o += sparkle(x + w * 0.1 + r() * w * 0.8, y + w * 0.2 + r() * h * 0.5, (4 + r() * 9) * u, L.gold, 0.5 + r() * 0.4);
    return o + hero(L.motif, x + w / 2, y + h * 0.56, Math.min(w * 0.72, h * 0.6), L, ctx, { shadow: ctx.filter("shadow") });
  };
  if (land) {
    const h = H * 0.8, w = Math.min(h * 0.72, W * 0.36), x = W * 0.08, y = (H - h) / 2;
    s += inside(x, y, w, h);
    const tx = x + w + 100 * u;
    s += fstack((k) => words(T, L, u, { scale: k,  w: W - tx - 70 * u, gMax: 120 * u, gH: H * 0.4, gFill: L.deep, kickerFill: L.accent, subFill: L.ink, subOp: 0.72, fromFill: L.accent }), 60 * u, H - 100 * u, tx, "start");
    s += footer(T, tx, H - 56 * u, "start", L.ink, u, 0.65);
  } else {
    const w = W * 0.64, h = Math.min(H * 0.5, w * 1.35), x = (W - w) / 2, y = 90 * u;
    s += inside(x, y, w, h);
    s += fstack((k) => words(T, L, u, { scale: k,  w: W * 0.84, gMax: 130 * u, gH: H * 0.2, gFill: L.deep, kickerFill: L.accent, subFill: L.ink, subOp: 0.72, fromFill: L.accent }), y + h + 50 * u, H - 100 * u, W / 2, "middle");
    s += footer(T, W / 2, H - 50 * u, "middle", L.ink, u, 0.65);
  }
  return s;
};

D.burst = (W, H, L, T, ctx, u, land) => {
  let s = `<rect width="${W}" height="${H}" fill="${rad(ctx, [[0, shade(L.deep, 0.18)], [1, L.deep2]], 0.5, 0.45, 0.75)}"/>`;
  const R = Math.min(W, H) * (land ? 0.34 : 0.31), cx = W / 2, cy = land ? H * 0.46 : H * 0.42, n = 40, big = Math.hypot(W, H);
  for (let i = 0; i < n; i += 2) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
    s += `<path d="M${f(cx)} ${f(cy)} L${f(cx + Math.cos(a) * big)} ${f(cy + Math.sin(a) * big)} L${f(cx + Math.cos(b) * big)} ${f(cy + Math.sin(b) * big)} Z" fill="${L.gold}" opacity=".07"/>`;
  }
  for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; s += `<circle cx="${f(cx + Math.cos(a) * (R + 34 * u))}" cy="${f(cy + Math.sin(a) * (R + 34 * u))}" r="${f(4 * u)}" fill="${L.gold}"/>`; }
  s += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(R + 14 * u)}" fill="none" stroke="${L.gold}" stroke-width="${f(3 * u)}"/>`;
  s += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(R)}" fill="${rad(ctx, [[0, "#FFFFFF"], [1, L.light]])}" filter="url(#${ctx.filter("shadow")})"/>`;
  s += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(R - 16 * u)}" fill="none" stroke="${L.gold}" stroke-width="${f(1.5 * u)}"/>`;
  s += icon(L.motif, cx, cy - R * 0.62, R * 0.28, L, ctx, L.deep);
  const inner = [];
  if (T.kicker) inner.push(block(T.kicker, { font: FONTS.sansMed, maxSize: 24 * u, maxW: R * 1.2, maxLines: 1, upper: true, spacing: 0.25, fill: L.accent }, T.measure), gap(14 * u));
  inner.push(block(T.greeting, { font: FONTS.display, maxSize: 120 * u, maxW: R * 1.5, maxH: R * 0.8, maxLines: 3, lh: 1.02, fill: L.deep }, T.measure), gap(10 * u), rule(R * 0.6, L.gold, u));
  s += stack(inner, cy - R * 0.42, cy + R * 0.62, cx, "middle");
  const below = (k) => {
    const b = [];
    if (T.sub) b.push(block(T.sub, { font: FONTS.sansMed, maxSize: 32 * u * k, minSize: 14 * u, maxW: W * 0.8, maxLines: 2, lh: 1.3, fill: L.light, op: 0.88 }, T.measure));
    if (T.from) b.push(gap(16 * u * k), block(T.from, { font: FONTS.italic, maxSize: 32 * u * k, maxW: W * 0.8, maxLines: 1, fill: L.gold }, T.measure));
    return b;
  };
  s += fstack(below, cy + R + 50 * u, H - 80 * u, W / 2, "middle");
  s += footer(T, W / 2, H - 44 * u, "middle", L.light, u, 0.75);
  return s;
};

D.confetti = (W, H, L, T, ctx, u, land) => {
  const base = L.kenya ? L.deep : L.accent;
  let s = `<rect width="${W}" height="${H}" fill="${lin(ctx, [[0, shade(base, 0.08)], [1, shade(base, -0.35)]], 0, 0, 1, 1)}"/>`;
  const r = rng(21), cols = L.kenya ? ["#FFFFFF", L.kenya.red, L.kenya.green, L.gold, "#111111"] : [L.gold, L.light, L.deep, L.accent2, "#FFFFFF"];
  for (let i = 0; i < 150; i++) {
    const x = r() * W, y = r() * H, c = cols[i % cols.length], k = r(), sz = (8 + r() * 16) * u, rot = r() * 360;
    if (Math.abs(x - W / 2) < W * 0.3 && Math.abs(y - H / 2) < H * 0.22 && r() < 0.75) continue;
    if (k < 0.45) s += `<rect x="${f(x)}" y="${f(y)}" width="${f(sz)}" height="${f(sz * 0.45)}" fill="${c}" transform="rotate(${f(rot)} ${f(x)} ${f(y)})" opacity=".9"/>`;
    else if (k < 0.75) s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(sz * 0.32)}" fill="${c}" opacity=".9"/>`;
    else s += `<path d="M${f(x)} ${f(y)} q${f(sz * 0.4)} ${f(-sz * 0.5)} ${f(sz * 0.8)} 0 t${f(sz * 0.8)} 0" stroke="${c}" stroke-width="${f(3.5 * u)}" fill="none" stroke-linecap="round" transform="rotate(${f(rot)} ${f(x)} ${f(y)})"/>`;
  }
  const sh = ctx.filter("textShadow");
  const items = words(T, L, u, { w: W * 0.86, gFont: FONTS.sans, gUpper: true, gMax: (land ? 150 : 170) * u, gH: H * (land ? 0.5 : 0.42), gLines: 4, gLh: 0.98, gFill: "#FFFFFF", gFilter: sh, kickerFill: L.kenya ? L.gold : L.deep, ruleFill: "#FFFFFF", subFill: "#FFFFFF", fromFill: L.kenya ? L.gold : L.light, subOp: 0.95 });
  s += stack(items, 70 * u, H - 120 * u, W / 2, "middle");
  s += footer(T, W / 2, H - 56 * u, "middle", "#FFFFFF", u, 0.85);
  return s;
};

D.pattern = (W, H, L, T, ctx, u, land) => {
  let s = `<rect width="${W}" height="${H}" fill="${lin(ctx, [[0, L.deep], [1, L.deep2]], 0, 0, 1, 1)}"/>`;
  const step = 130 * u;
  let pat = "";
  for (let row = 0, y = step / 2; y < H + step; y += step * 0.86, row++) for (let x = (row % 2 ? step / 2 : 0); x < W + step; x += step) pat += icon(L.motif, x, y, 48 * u, L, ctx, L.gold);
  s += `<g opacity=".14">${pat}</g>`;
  const cw = land ? W * 0.62 : W * 0.8, ch = land ? H * 0.7 : H * (H / W > 1.5 ? 0.56 : 0.62), cx = (W - cw) / 2, cy = (H - ch) / 2 - 20 * u;
  s += `<rect x="${f(cx)}" y="${f(cy)}" width="${f(cw)}" height="${f(ch)}" rx="${f(36 * u)}" fill="${L.light}" filter="url(#${ctx.filter("shadow")})"/>`;
  s += `<rect x="${f(cx + 16 * u)}" y="${f(cy + 16 * u)}" width="${f(cw - 32 * u)}" height="${f(ch - 32 * u)}" rx="${f(26 * u)}" fill="none" stroke="${L.gold}" stroke-width="${f(2 * u)}"/>`;
  const br = 74 * u;
  s += `<circle cx="${f(W / 2)}" cy="${f(cy)}" r="${f(br)}" fill="${L.deep}" stroke="${L.gold}" stroke-width="${f(4 * u)}"/>` + icon(L.motif, W / 2, cy, br * 0.95, L, ctx, L.gold);
  s += fstack((k) => words(T, L, u, { scale: k,  w: cw - 120 * u, gMax: 130 * u, gH: ch * 0.42, gFill: L.deep, kickerFill: L.accent, subFill: L.ink, subOp: 0.72, fromFill: L.accent }), cy + br + 20 * u, cy + ch - 50 * u, W / 2, "middle");
  s += footer(T, W / 2, Math.min(H - 40 * u, cy + ch + (H - cy - ch) / 2 + 10 * u), "middle", L.light, u, 0.8);
  return s;
};

D.wave = (W, H, L, T, ctx, u, land) => {
  let s = `<rect width="${W}" height="${H}" fill="${lin(ctx, [[0, "#FFFFFF"], [1, L.light]])}"/>`;
  const k = L.kenya, layers = k ? [[k.green, 0.36], [k.red, 0.27], [k.black, 0.18]] : [[L.accent2, 0.36], [L.accent, 0.27], [L.deep, 0.18]];
  const r = rng(17);
  for (let i = 0; i < 16; i++) s += sparkle(r() * W, r() * H * 0.55, (5 + r() * 10) * u, L.gold, 0.35 + r() * 0.4);
  layers.forEach(([c, frac], i) => {
    const y = H * (1 - frac), a = 60 * u * (1 + i * 0.2), ph = i * 0.3;
    s += `<path d="M0 ${f(y)} C${f(W * (0.25 + ph * 0.2))} ${f(y - a)} ${f(W * (0.5 - ph * 0.1))} ${f(y + a)} ${f(W)} ${f(y - a * 0.3)} L${f(W)} ${f(H)} L0 ${f(H)} Z" fill="${c}"/>`;
    if (k) s += `<path d="M0 ${f(y)} C${f(W * (0.25 + ph * 0.2))} ${f(y - a)} ${f(W * (0.5 - ph * 0.1))} ${f(y + a)} ${f(W)} ${f(y - a * 0.3)}" stroke="#fff" stroke-width="${f(8 * u)}" fill="none"/>`;
  });
  if (land) {
    const hs = H * 0.42;
    s += hero(L.motif, W * 0.77, H * 0.4, hs, L, ctx, { shadow: ctx.filter("shadow") });
    s += fstack((k) => words(T, L, u, { scale: k,  w: W * 0.5, gMax: 120 * u, gH: H * 0.34, gFill: L.deep, kickerFill: L.accent, subFill: L.ink, subOp: 0.72, fromFill: L.accent }), 50 * u, H * 0.66, 90 * u, "start");
    s += footer(T, W - 60 * u, H - 40 * u, "end", "#FFFFFF", u, 0.9);
  } else {
    const hs = Math.min(W * 0.42, H * 0.24);
    s += fstack((k) => words(T, L, u, { scale: k,  w: W * 0.84, gMax: 140 * u, gH: H * 0.24, gFill: L.deep, kickerFill: L.accent, subFill: L.ink, subOp: 0.72, fromFill: L.accent }), 90 * u, H * 0.48, W / 2, "middle");
    s += hero(L.motif, W / 2, H * 0.54, hs, L, ctx, { shadow: ctx.filter("shadow") });
    s += footer(T, W / 2, H - 50 * u, "middle", "#FFFFFF", u, 0.9);
  }
  return s;
};

/* ---------------- render one poster ---------------- */
export function renderPoster(opts) {
  const sz = SIZES[opts.size] || SIZES.square;
  const W = sz.w, H = sz.h, u = Math.min(W, H) / 1080, land = W / H > 1.25;
  const L = typeof opts.look === "object" && opts.look ? opts.look : lookOf(opts.look);
  const T = {
    greeting: opts.greeting || "Happy holidays", sub: opts.sub || "", from: opts.from || "",
    kicker: opts.kicker === undefined ? L.kicker : opts.kicker,
    brand: opts.brand || { show: true, name: "Doravo Core", site: "doravocore.co.ke" },
    measure: opts.measure || approxMeasure,
  };
  let n = 0;
  const defs = [];
  const made = {};
  const ctx = {
    defs,
    id: (p) => `${opts.idPrefix || "p"}${p}${++n}`,
    filter: (kind) => {
      if (made[kind]) return made[kind];
      const id = ctx.id(kind);
      if (kind === "shadow") defs.push(`<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="${f(10 * u)}" stdDeviation="${f(18 * u)}" flood-color="#000" flood-opacity=".28"/></filter>`);
      if (kind === "textShadow") defs.push(`<filter id="${id}" x="-10%" y="-20%" width="120%" height="150%"><feDropShadow dx="0" dy="${f(5 * u)}" stdDeviation="${f(6 * u)}" flood-color="#000" flood-opacity=".35"/></filter>`);
      if (kind === "glow") defs.push(`<filter id="${id}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="${f(14 * u)}" result="b"/><feColorMatrix in="b" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 .55 0" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`);
      if (kind === "blur") defs.push(`<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${f(10 * u)}"/></filter>`);
      made[kind] = id;
      return id;
    },
  };
  const draw = D[opts.design] || D.royal;
  const body = draw(W, H, L, T, ctx, u, land);
  const grain = opts.grain ? (() => {
    const id = ctx.id("grain");
    defs.push(`<filter id="${id}"><feTurbulence type="fractalNoise" baseFrequency="${f(0.9 / Math.max(1, u))}" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope=".07"/></feComponentTransfer></filter>`);
    return `<rect width="${W}" height="${H}" filter="url(#${id})"/>`;
  })() : "";
  const style = opts.fontCss ? `<style>${opts.fontCss}</style>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${style}<defs>${defs.join("")}</defs>${body}${grain}</svg>`;
}

export { LOOKS, kenyaFlag, star5 };
