/* Festive posters, update 56: 30 more designs (numbers 31 to 60 in the poster studio).
   Each design works in all 6 sizes. Every one carries the Doravo brand clearly: a large logo and the name,
   placed differently per design (a white chip in a corner, a full-width strip, or a big logo above the words).
   A design = a background + where the brand goes + how the artwork and the words sit. compose() lays it out. */
import { hero, icon, sparkle, star5, rng, shade, gradients } from "./motifs.js";
import { f, FONTS, fstack, words, brandChip, brandBand, brandStack, DORAVO } from "./posterKit.js";

const { lin, rad } = gradients;
const colsOf = (L) => (L.kenya ? [L.kenya.black, L.kenya.red, L.kenya.green, L.gold] : [L.deep, L.accent, L.accent2, L.gold]);

/* ---------------- layout ---------------- */
function drawHero(S, L, ctx, u, x, y, hs) {
  const kind = S.hero || "hero";
  let s = S.heroBack ? S.heroBack(x, y, hs, L, ctx, u) : "";
  if (kind === "hero") s += hero(L.motif, x, y, hs, L, ctx, { shadow: ctx.filter("shadow") });
  else if (kind === "icon") s += icon(L.motif, x, y, hs * 0.62, L, ctx, S.iconColor ? S.iconColor(L) : L.gold);
  else if (kind === "medal") {
    const r = hs * 0.42;
    s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${S.medalFill ? S.medalFill(L) : L.light}" stroke="${L.gold}" stroke-width="${f(5 * u)}" filter="url(#${ctx.filter("shadow")})"/>`
      + `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r - 14 * u)}" fill="none" stroke="${L.gold}" stroke-width="${f(1.5 * u)}"/>`
      + icon(L.motif, x, y, r * 1.05, L, ctx, S.iconColor ? S.iconColor(L) : L.deep);
  }
  return s;
}

function compose(W, H, L, T, ctx, u, land, S) {
  const story = H / W > 1.5;
  const m = (S.m || 64) * u;
  let s = S.bg(W, H, L, ctx, u, land, story);
  const box = { x0: m, y0: m, x1: W - m, y1: H - m };
  let brand = "";
  let B = S.brand || { kind: "chip", pos: "bottom" };
  if (land && B.kind === "stack") B = { kind: "chip", pos: "topLeft" };
  if (T.brand && T.brand.show !== false) {
    if (B.kind === "band") {
      const bh = (land ? 140 : 156) * u, top = B.pos === "top";
      brand = brandBand(T, u, { y0: top ? 0 : H - bh, w: W, h: bh, fill: B.fill(L), nameFill: B.name ? B.name(L) : "#FFFFFF", siteFill: B.site ? B.site(L) : undefined, edge: B.edge ? { color: B.edge(L), top } : null });
      if (top) box.y0 = Math.max(box.y0, bh + 36 * u); else box.y1 = Math.min(box.y1, H - bh - 36 * u);
    } else if (B.kind === "stack") {
      const st = brandStack(T, u, { d: story ? 210 : 170, nameFill: B.name ? B.name(L) : "#FFFFFF", siteFill: B.site ? B.site(L) : undefined, ring: B.ring ? B.ring(L) : undefined, maxW: W - 2 * m });
      const top = (S.brandInset || 0) * u + m * 0.75;
      brand = st.draw(W / 2, top);
      box.y0 = top + st.h + 28 * u;
    } else {
      const inset = (S.brandInset || 0) * u;
      const c = brandChip(T, u, { sc: land ? 1.2 : 1.05, maxW: W - 2 * m - 2 * inset });
      const pos = B.pos || "bottom";
      const isTop = pos.startsWith("top");
      const cy = isTop ? inset + m * 0.6 + c.h / 2 : H - inset - m * 0.6 - c.h / 2;
      const ax = /Left$/.test(pos) ? "start" : /Right$/.test(pos) ? "end" : "middle";
      const x = ax === "start" ? inset + m * 0.7 : ax === "end" ? W - inset - m * 0.7 : W / 2;
      brand = c.draw(x, cy, ax);
      if (isTop) box.y0 = Math.max(box.y0, cy + c.h / 2 + 26 * u); else box.y1 = Math.min(box.y1, cy - c.h / 2 - 26 * u);
    }
  }
  if (S.box) S.box(box, W, H, u, land, story);
  if (S.panel) s += S.panel(box, W, H, L, ctx, u, land);
  const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
  const tx = S.text || {};
  const opts = (k, w, gH) => ({
    scale: k, w, gMax: (tx.gMax || 140) * u, gH, gFont: tx.gFont, gUpper: !!tx.gUpper, gLines: tx.gLines, gLh: tx.gLh,
    gFill: tx.gFill(L, ctx), subFill: tx.subFill(L), kickerFill: tx.kickerFill ? tx.kickerFill(L) : L.gold,
    fromFill: tx.fromFill ? tx.fromFill(L) : L.gold, ruleFill: tx.ruleFill ? tx.ruleFill(L) : L.gold,
    rule: tx.rule, subOp: tx.subOp, gFilter: tx.shadow ? ctx.filter("textShadow") : undefined,
  });
  const heroOn = (S.hero || "hero") !== "none";
  const anchor = tx.align === "start" ? "start" : "middle";
  if (land && heroOn && !S.stacked) {
    const side = S.heroSide || "left";
    const hw = bw * 0.38, hs = Math.min(hw * 0.92, bh * 0.82);
    const hx = side === "left" ? box.x0 + hw / 2 : box.x1 - hw / 2;
    s += drawHero(S, L, ctx, u, hx, (box.y0 + box.y1) / 2, hs);
    const tx0 = side === "left" ? box.x0 + hw + 30 * u : box.x0, tw = bw - hw - 30 * u;
    s += fstack((k) => words(T, L, u, opts(k, tw * 0.96, bh * 0.5)), box.y0, box.y1, anchor === "start" ? tx0 : tx0 + tw / 2, anchor);
  } else if (heroOn) {
    const hs = Math.min(bw * (land ? 0.3 : 0.55), bh * (story ? 0.34 : land ? 0.36 : 0.3));
    const bottom = S.heroPos === "bottom";
    const hy = bottom ? box.y1 - hs / 2 : box.y0 + hs / 2;
    s += drawHero(S, L, ctx, u, (box.x0 + box.x1) / 2, hy, hs);
    const t0 = bottom ? box.y0 : box.y0 + hs + 22 * u, t1 = bottom ? box.y1 - hs - 22 * u : box.y1;
    s += fstack((k) => words(T, L, u, opts(k, bw * 0.94, (t1 - t0) * 0.5)), t0, t1, anchor === "start" ? box.x0 : (box.x0 + box.x1) / 2, anchor);
  } else {
    s += fstack((k) => words(T, L, u, opts(k, bw * 0.94, bh * 0.55)), box.y0, box.y1, anchor === "start" ? box.x0 : (box.x0 + box.x1) / 2, anchor);
  }
  if (S.over) s += S.over(W, H, L, ctx, u, land);
  return s + brand;
}

/* ---------------- small drawing helpers ---------------- */
const rect = (x, y, w, h, fill, extra = "") => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill}"${extra}/>`;
const circ = (x, y, r, fill, extra = "") => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}"${extra}/>`;
const poly = (pts, fill, extra = "") => `<path d="${pts.map(([x, y], i) => `${i ? "L" : "M"}${f(x)} ${f(y)}`).join(" ")} Z" fill="${fill}"${extra}/>`;
const sparkles = (W, H, n, seed, u, color, y0 = 0, y1 = 1) => { const r = rng(seed); let s = ""; for (let i = 0; i < n; i++) s += sparkle(r() * W, (y0 + r() * (y1 - y0)) * H, (4 + r() * 10) * u, color, 0.3 + r() * 0.5); return s; };
const light = (L) => L.light, deep = (L) => L.deep, ink = (L) => L.ink, gold = (L) => L.gold, accent = (L) => L.accent, white = () => "#FFFFFF", maroon = () => DORAVO.maroon;
const goldGrad = (L, ctx) => lin(ctx, [[0, shade(L.gold, 0.45)], [0.5, L.gold], [1, shade(L.gold, -0.2)]], 0, 0, 0, 1);
const TXT_DARK = { gFill: deep, subFill: ink, kickerFill: accent, fromFill: accent, subOp: 0.75 };
const TXT_LIGHT = { gFill: light, subFill: light, kickerFill: gold, fromFill: gold };

/* a white card with a soft shadow */
const card = (x, y, w, h, rx, fill, ctx, extra = "") => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${f(rx)}" fill="${fill}" filter="url(#${ctx.filter("shadow")})"${extra}/>`;

/* ---------------- the 30 designs ---------------- */
const S = {};

S.aurora = { name: "Aurora glow", brand: { kind: "chip", pos: "topLeft" }, hero: "icon", text: { ...TXT_LIGHT, gFont: FONTS.display, gMax: 150 },
  bg: (W, H, L, ctx, u) => {
    let s = rect(0, 0, W, H, lin(ctx, [[0, L.deep2], [1, shade(L.deep, 0.05)]], 0, 0, 0, 1));
    let g = "";
    [[L.accent, 0.2], [L.accent2, 0.42], [L.gold, 0.64]].forEach(([c, k], i) => {
      const y = H * k, a = H * 0.12;
      g += `<path d="M${f(-W * 0.1)} ${f(y)} C${f(W * 0.3)} ${f(y - a)} ${f(W * 0.6)} ${f(y + a * (i % 2 ? -1 : 1))} ${f(W * 1.1)} ${f(y - a * 0.4)} L${f(W * 1.1)} ${f(y + a)} C${f(W * 0.6)} ${f(y + a * 1.6)} ${f(W * 0.3)} ${f(y)} ${f(-W * 0.1)} ${f(y + a * 1.2)} Z" fill="${c}" opacity=".55"/>`;
    });
    return s + `<g filter="url(#${ctx.filter("softBlur")})">${g}</g>` + sparkles(W, H, 40, 31, u, "#FFFFFF");
  } };

S.kente = { name: "Kente border", brand: { kind: "band", pos: "bottom", fill: deep, edge: gold }, text: { ...TXT_DARK, gFont: FONTS.sans, gUpper: true, gMax: 120 },
  box: (b, W, H, u) => { b.y0 = Math.max(b.y0, 120 * u); },
  bg: (W, H, L, ctx, u) => {
    let s = rect(0, 0, W, H, rad(ctx, [[0, "#FFFFFF"], [1, L.light]], 0.5, 0.4, 0.9));
    const cs = colsOf(L), step = 54 * u, h = 84 * u;
    for (let i = 0, x = 0; x < W; x += step, i++) {
      s += rect(x, 0, step, h, cs[i % cs.length]);
      s += rect(x + step * 0.2, h * 0.22, step * 0.6, h * 0.18, cs[(i + 2) % cs.length]);
      s += rect(x + step * 0.2, h * 0.6, step * 0.6, h * 0.18, cs[(i + 1) % cs.length]);
    }
    return s + rect(0, h, W, 6 * u, L.gold);
  } };

S.marquee = { name: "Marquee lights", m: 100, brand: { kind: "chip", pos: "top" }, brandInset: 36, hero: "icon", text: { gFill: goldGrad, subFill: light, kickerFill: light, fromFill: gold, gFont: FONTS.sans, gUpper: true, gMax: 130 },
  bg: (W, H, L, ctx, u) => {
    let s = rect(0, 0, W, H, rad(ctx, [[0, shade(L.deep, 0.12)], [1, L.deep2]], 0.5, 0.5, 0.8));
    const m = 40 * u, w = W - 2 * m, h = H - 2 * m;
    s += `<rect x="${f(m)}" y="${f(m)}" width="${f(w)}" height="${f(h)}" rx="${f(30 * u)}" fill="none" stroke="${L.gold}" stroke-width="${f(6 * u)}"/>`;
    const bulb = (x, y) => circ(x, y, 18 * u, L.gold, ' opacity=".25"') + circ(x, y, 8 * u, "#FFF3C4");
    const step = 52 * u;
    for (let x = m + 30 * u; x <= W - m - 30 * u; x += step) s += bulb(x, m) + bulb(x, H - m);
    for (let y = m + 30 * u + step; y <= H - m - 30 * u - step * 0.5; y += step) s += bulb(m, y) + bulb(W - m, y);
    return s;
  } };

S.duotone = { name: "Bold halves", brand: { kind: "chip", pos: "topLeft" }, hero: "medal", heroPos: "bottom", text: { ...TXT_LIGHT, align: "start", gFont: FONTS.sans, gUpper: true, gMax: 130 },
  bg: (W, H, L, ctx, u, land) => { const a = land ? 0.8 : 0.66, b = land ? 0.97 : 0.86; return rect(0, 0, W, H, shade(L.accent, -0.25)) + poly([[0, 0], [W, 0], [W, H * a], [0, H * b]], L.deep)
    + `<path d="M0 ${f(H * b)} L${f(W)} ${f(H * a)}" stroke="${L.gold}" stroke-width="${f(8 * u)}"/>` + sparkles(W, H, 18, 34, u, L.gold, 0, 0.6); } };

S.moon = { name: "Moon window", brand: { kind: "stack", name: light, site: gold, ring: gold }, hero: "hero", text: { ...TXT_LIGHT, gFont: FONTS.italic, gMax: 140 },
  heroBack: (x, y, hs, L, ctx, u) => circ(x, y, hs * 0.62, rad(ctx, [[0, "#FFFFFF", 0.95], [0.7, L.light, 0.9], [1, L.gold, 0.6]])) + `<circle cx="${f(x)}" cy="${f(y)}" r="${f(hs * 0.62 + 12 * u)}" fill="none" stroke="${L.gold}" stroke-width="${f(3 * u)}"/>`,
  bg: (W, H, L, ctx, u) => rect(0, 0, W, H, rad(ctx, [[0, shade(L.deep, 0.15)], [1, L.deep2]], 0.5, 0.35, 0.9)) + sparkles(W, H, 50, 35, u, L.gold) };

S.stamp = { name: "Postage stamp", m: 110, brand: { kind: "chip", pos: "bottom" }, brandInset: 50, hero: "hero", text: { ...TXT_DARK, gFont: FONTS.display, gMax: 130 },
  bg: (W, H, L, ctx, u) => {
    const bgc = shade(L.accent2, -0.3);
    let s = rect(0, 0, W, H, bgc);
    for (let i = -H; i < W; i += 40 * u) s += `<path d="M${f(i)} 0 L${f(i + H)} ${f(H)}" stroke="#FFFFFF" stroke-opacity=".06" stroke-width="${f(14 * u)}"/>`;
    const m = 50 * u;
    s += card(m, m, W - 2 * m, H - 2 * m, 4 * u, L.light, ctx);
    const r = 11 * u, step = 34 * u;
    for (let x = m + step / 2; x < W - m; x += step) s += circ(x, m, r, bgc) + circ(x, H - m, r, bgc);
    for (let y = m + step / 2; y < H - m; y += step) s += circ(m, y, r, bgc) + circ(W - m, y, r, bgc);
    return s + `<rect x="${f(m + 26 * u)}" y="${f(m + 26 * u)}" width="${f(W - 2 * m - 52 * u)}" height="${f(H - 2 * m - 52 * u)}" fill="none" stroke="${L.gold}" stroke-width="${f(2 * u)}" stroke-dasharray="${f(10 * u)} ${f(6 * u)}"/>`;
  } };

S.ticket = { name: "Event ticket", m: 100, brand: { kind: "chip", pos: "bottom" }, brandInset: 46, hero: "icon", iconColor: accent, text: { ...TXT_DARK, gFont: FONTS.sans, gUpper: true, gMax: 120 },
  box: (b, W, H, u) => { b.y1 = Math.min(b.y1, H - 46 * u - 210 * u); },
  bg: (W, H, L, ctx, u) => {
    let s = rect(0, 0, W, H, lin(ctx, [[0, L.deep], [1, L.deep2]], 0, 0, 1, 1)) + sparkles(W, H, 30, 37, u, L.gold);
    const m = 46 * u, ly = H - m - 190 * u;
    s += card(m, m, W - 2 * m, H - 2 * m, 30 * u, L.light, ctx);
    s += circ(m, ly, 30 * u, L.deep2) + circ(W - m, ly, 30 * u, L.deep2);
    s += `<path d="M${f(m + 40 * u)} ${f(ly)} L${f(W - m - 40 * u)} ${f(ly)}" stroke="${L.deep}" stroke-opacity=".35" stroke-width="${f(3 * u)}" stroke-dasharray="${f(14 * u)} ${f(10 * u)}"/>`;
    return s + rect(m, m, W - 2 * m, 18 * u, L.accent, ` rx="${f(9 * u)}"`);
  } };

S.bunting = { name: "Bunting flags", brand: { kind: "band", pos: "bottom", fill: maroon, edge: gold }, text: { ...TXT_DARK, gFont: FONTS.display, gMax: 140 },
  box: (b, W, H, u, land) => { b.y0 = Math.max(b.y0, (land ? 150 : 190) * u); },
  bg: (W, H, L, ctx, u, land) => {
    let s = rect(0, 0, W, H, lin(ctx, [[0, "#FFFFFF"], [1, L.light]], 0, 0, 0, 1));
    const cs = colsOf(L);
    [[30, 0.08], [80, 0.12]].forEach(([y0, sag], row) => {
      const yA = y0 * u, n = Math.max(6, Math.round(W / (90 * u)));
      const yAt = (t) => yA + Math.sin(Math.PI * t) * H * sag * (land ? 0.6 : 1);
      s += `<path d="M0 ${f(yA)} Q${f(W / 2)} ${f(yA + H * sag * 2 * (land ? 0.6 : 1))} ${f(W)} ${f(yA)}" stroke="${L.ink}" stroke-opacity=".5" stroke-width="${f(2 * u)}" fill="none"/>`;
      for (let i = 0; i < n; i++) {
        const t0 = (i + 0.15) / n, t1 = (i + 0.85) / n, tm = (i + 0.5) / n;
        s += poly([[t0 * W, yAt(t0)], [t1 * W, yAt(t1)], [tm * W, yAt(tm) + 62 * u]], cs[(i + row) % cs.length]);
      }
    });
    return s;
  } };

S.starfield = { name: "Starry night", brand: { kind: "chip", pos: "topRight" }, hero: "icon", text: { ...TXT_LIGHT, gFont: FONTS.script, gMax: 210, gLines: 2, gLh: 0.95, rule: false },
  bg: (W, H, L, ctx, u) => {
    let s = rect(0, 0, W, H, lin(ctx, [[0, L.deep2], [0.7, L.deep], [1, shade(L.accent2, -0.2)]], 0, 0, 0, 1));
    const r = rng(39);
    for (let i = 0; i < 140; i++) s += circ(r() * W, r() * H * 0.8, (0.8 + r() * 2.4) * u, "#FFFFFF", ` opacity="${f(0.3 + r() * 0.7)}"`);
    for (let i = 0; i < 8; i++) s += star5(r() * W, r() * H * 0.6, (6 + r() * 8) * u, L.gold);
    s += `<path d="M0 ${f(H * 0.86)} Q${f(W * 0.25)} ${f(H * 0.78)} ${f(W * 0.5)} ${f(H * 0.86)} T${f(W)} ${f(H * 0.84)} L${f(W)} ${f(H)} L0 ${f(H)} Z" fill="${shade(L.deep2, -0.3)}"/>`;
    return s + `<path d="M0 ${f(H * 0.92)} Q${f(W * 0.35)} ${f(H * 0.86)} ${f(W * 0.7)} ${f(H * 0.93)} T${f(W)} ${f(H * 0.9)} L${f(W)} ${f(H)} L0 ${f(H)} Z" fill="#000" opacity=".55"/>`;
  } };

S.mosaic = { name: "Mosaic", brand: { kind: "band", pos: "top", fill: white, name: maroon, site: () => "#57534E", edge: gold }, hero: "medal", text: { ...TXT_LIGHT, gFont: FONTS.sans, gUpper: true, gMax: 130, shadow: true },
  bg: (W, H, L, ctx, u) => {
    let s = "";
    const c = 180 * u, r = rng(41);
    for (let y = 0; y < H; y += c) for (let x = 0; x < W; x += c) {
      s += poly([[x, y], [x + c, y], [x, y + c]], shade(L.deep, -0.12 + r() * 0.26));
      s += poly([[x + c, y], [x + c, y + c], [x, y + c]], shade(L.deep, -0.12 + r() * 0.26));
    }
    return rect(0, 0, W, H, L.deep) + s + rect(0, 0, W, H, rad(ctx, [[0, L.accent, 0.25], [1, L.deep2, 0.4]], 0.5, 0.5, 0.8));
  } };

S.glass = { name: "Glass card", brand: { kind: "stack", name: deep, site: ink, ring: gold }, hero: "icon", iconColor: deep, text: { ...TXT_DARK, gFont: FONTS.display, gMax: 130 },
  panel: (b, W, H, L, ctx, u) => { const p = 34 * u; return `<rect x="${f(b.x0 - p)}" y="${f(b.y0 - p * 0.6)}" width="${f(b.x1 - b.x0 + 2 * p)}" height="${f(b.y1 - b.y0 + p * 1.2)}" rx="${f(40 * u)}" fill="#FFFFFF" fill-opacity=".62" stroke="#FFFFFF" stroke-width="${f(2.5 * u)}"/>`; },
  box: (b, W, H, u) => { b.x0 += 30 * u; b.x1 -= 30 * u; b.y0 += 20 * u; b.y1 -= 20 * u; },
  bg: (W, H, L, ctx) => {
    const blobs = circ(W * 0.15, H * 0.2, W * 0.4, L.accent) + circ(W * 0.9, H * 0.45, W * 0.45, L.gold) + circ(W * 0.3, H * 0.95, W * 0.5, L.accent2);
    return rect(0, 0, W, H, L.light) + `<g filter="url(#${ctx.filter("softBlur")})" opacity=".85">${blobs}</g>`;
  } };

S.ornate = { name: "Golden corners", m: 110, brand: { kind: "chip", pos: "bottom" }, brandInset: 20, hero: "hero", text: { ...TXT_DARK, gFont: FONTS.italic, gMax: 140 },
  bg: (W, H, L, ctx, u) => {
    let s = rect(0, 0, W, H, rad(ctx, [[0, "#FFFFFF"], [1, L.light]], 0.5, 0.45, 0.9));
    const m = 40 * u;
    s += `<rect x="${f(m)}" y="${f(m)}" width="${f(W - 2 * m)}" height="${f(H - 2 * m)}" fill="none" stroke="${L.gold}" stroke-width="${f(2 * u)}"/>`;
    const corner = (x, y, sx, sy) => {
      const k = 150 * u;
      return `<g transform="translate(${f(x)} ${f(y)}) scale(${sx} ${sy})" fill="none" stroke="${L.gold}" stroke-width="${f(4 * u)}" stroke-linecap="round">`
        + `<path d="M0 ${f(k)} C0 ${f(k * 0.4)} ${f(k * 0.1)} ${f(k * 0.1)} ${f(k * 0.4)} 0 L${f(k)} 0"/>`
        + `<path d="M${f(k * 0.18)} ${f(k * 0.75)} C${f(k * 0.2)} ${f(k * 0.4)} ${f(k * 0.4)} ${f(k * 0.2)} ${f(k * 0.75)} ${f(k * 0.18)}"/>`
        + `<path d="M${f(k * 0.3)} ${f(k * 0.3)} m${f(-k * 0.08)} 0 a${f(k * 0.08)} ${f(k * 0.08)} 0 1 0 ${f(k * 0.16)} 0 a${f(k * 0.08)} ${f(k * 0.08)} 0 1 0 ${f(-k * 0.16)} 0" fill="${L.gold}"/></g>`;
    };
    return s + corner(m + 12 * u, m + 12 * u, 1, 1) + corner(W - m - 12 * u, m + 12 * u, -1, 1) + corner(m + 12 * u, H - m - 12 * u, 1, -1) + corner(W - m - 12 * u, H - m - 12 * u, -1, -1);
  } };

S.note = { name: "Taped note", m: 100, brand: { kind: "chip", pos: "bottomRight" }, brandInset: 30, hero: "hero", text: { ...TXT_DARK, gFont: FONTS.display, gMax: 130 },
  bg: (W, H, L, ctx, u) => {
    let s = rect(0, 0, W, H, shade(L.accent2, 0.55));
    for (let y = 20 * u; y < H; y += 36 * u) for (let x = 20 * u; x < W; x += 36 * u) s += circ(x, y, 2.2 * u, L.deep, ' opacity=".18"');
    const m = 54 * u;
    s += `<g transform="rotate(-1.5 ${f(W / 2)} ${f(H / 2)})">${card(m, m, W - 2 * m, H - 2 * m, 6 * u, "#FFFFFF", ctx)}</g>`;
    const tape = (x, y, rot) => `<rect x="${f(x - 90 * u)}" y="${f(y - 24 * u)}" width="${f(180 * u)}" height="${f(48 * u)}" fill="${L.accent}" opacity=".55" transform="rotate(${rot} ${f(x)} ${f(y)})"/>`;
    return s + tape(m + 40 * u, m + 10 * u, -35) + tape(W - m - 40 * u, m + 10 * u, 35);
  } };

S.spotlight = { name: "Spotlight", brand: { kind: "band", pos: "top", fill: deep, name: white, site: gold, edge: gold }, hero: "hero", heroPos: "bottom", text: { ...TXT_LIGHT, gFont: FONTS.sans, gUpper: true, gMax: 130, shadow: true },
  bg: (W, H, L, ctx) => {
    let s = rect(0, 0, W, H, L.deep2);
    const cx = W / 2, cy = H * 1.05, big = Math.hypot(W, H) * 1.2, n = 28;
    for (let i = 0; i < n; i += 2) {
      const a = Math.PI + (i / n) * Math.PI, b = Math.PI + ((i + 1) / n) * Math.PI;
      s += poly([[cx, cy], [cx + Math.cos(a) * big, cy + Math.sin(a) * big], [cx + Math.cos(b) * big, cy + Math.sin(b) * big]], L.gold, ' opacity=".08"');
    }
    return s + `<ellipse cx="${f(cx)}" cy="${f(H * 0.92)}" rx="${f(W * 0.5)}" ry="${f(H * 0.18)}" fill="${rad(ctx, [[0, L.gold, 0.45], [1, L.gold, 0]])}"/>`;
  } };

S.circle = { name: "Big circle", stacked: true, brand: { kind: "chip", pos: "bottom" }, hero: "icon", iconColor: accent, text: { ...TXT_DARK, gFont: FONTS.display, gMax: 120 },
  box: (b, W, H, u, land) => { const R = Math.min(W, H) * (land ? 0.4 : 0.42), cx = W / 2, cy = Math.min((b.y0 + b.y1) / 2, H / 2), k = R * 0.72; b.x0 = cx - k; b.x1 = cx + k; b.y0 = cy - k; b.y1 = cy + k; },
  bg: (W, H, L, ctx, u, land) => {
    let s = rect(0, 0, W, H, L.accent);
    for (let i = -H; i < W + H; i += 70 * u) s += `<path d="M${f(i)} 0 L${f(i - H)} ${f(H)}" stroke="${shade(L.accent, -0.14)}" stroke-width="${f(32 * u)}"/>`;
    const R = Math.min(W, H) * (land ? 0.4 : 0.42), chipRoom = 150 * u * (land ? 0.8 : 1);
    const cy = Math.min(H / 2, (64 * u + H - chipRoom) / 2);
    return s + circ(W / 2, cy, R + 16 * u, L.gold) + circ(W / 2, cy, R, L.light, ` filter="url(#${ctx.filter("shadow")})"`);
  } };

S.gallery = { name: "Gallery frame", m: 130, brand: { kind: "chip", pos: "bottom" }, brandInset: 60, hero: "hero", text: { ...TXT_DARK, gFont: FONTS.display, gMax: 120 },
  bg: (W, H, L, ctx, u) => {
    let s = rect(0, 0, W, H, shade(L.deep, -0.1));
    for (let x = 0; x < W; x += 24 * u) s += rect(x, 0, 2 * u, H, "#FFFFFF", ' opacity=".03"');
    const m = 44 * u, t = 40 * u;
    s += `<rect x="${f(m)}" y="${f(m)}" width="${f(W - 2 * m)}" height="${f(H - 2 * m)}" fill="${lin(ctx, [[0, shade(L.gold, 0.3)], [0.5, shade(L.gold, -0.25)], [1, shade(L.gold, 0.2)]], 0, 0, 1, 1)}" filter="url(#${ctx.filter("shadow")})"/>`;
    s += rect(m + t, m + t, W - 2 * (m + t), H - 2 * (m + t), L.light);
    return s + `<rect x="${f(m + t + 16 * u)}" y="${f(m + t + 16 * u)}" width="${f(W - 2 * (m + t + 16 * u))}" height="${f(H - 2 * (m + t + 16 * u))}" fill="none" stroke="${L.gold}" stroke-width="${f(1.5 * u)}"/>`;
  } };

S.scallop = { name: "Scalloped card", m: 110, brand: { kind: "chip", pos: "top" }, brandInset: 40, hero: "hero", text: { ...TXT_DARK, gFont: FONTS.italic, gMax: 130 },
  bg: (W, H, L, ctx, u) => {
    let s = rect(0, 0, W, H, lin(ctx, [[0, L.accent2], [1, shade(L.accent2, -0.35)]], 0, 0, 1, 1)) + sparkles(W, H, 24, 43, u, "#FFFFFF");
    const m = 60 * u, r = 22 * u;
    let edge = "";
    for (let x = m; x <= W - m; x += r * 1.6) edge += circ(x, m, r, L.light) + circ(x, H - m, r, L.light);
    for (let y = m; y <= H - m; y += r * 1.6) edge += circ(m, y, r, L.light) + circ(W - m, y, r, L.light);
    return s + `<g filter="url(#${ctx.filter("shadow")})">${edge}${rect(m, m, W - 2 * m, H - 2 * m, L.light)}</g>`;
  } };

S.balloons = { name: "Balloons", box: (b, W, H, u, land) => { const k = land ? 0.15 : 0.18; b.x0 = Math.max(b.x0, W * k); b.x1 = Math.min(b.x1, W * (1 - k)); }, brand: { kind: "band", pos: "bottom", fill: deep, name: white, site: gold, edge: gold }, hero: "icon", iconColor: accent, text: { ...TXT_DARK, gFont: FONTS.sans, gUpper: true, gMax: 130 },
  bg: (W, H, L, ctx, u, land) => {
    let s = rect(0, 0, W, H, lin(ctx, [[0, "#FFFFFF"], [1, shade(L.accent2, 0.6)]], 0, 0, 0, 1));
    const cs = colsOf(L).concat([L.accent]), r = rng(45);
    const spots = land ? [[0.06, 0.25], [0.13, 0.5], [0.05, 0.72], [0.94, 0.25], [0.87, 0.5], [0.95, 0.72]] : [[0.07, 0.14], [0.13, 0.36], [0.05, 0.56], [0.93, 0.12], [0.87, 0.34], [0.95, 0.54]];
    spots.forEach(([kx, ky], i) => {
      const x = kx * W, y = ky * H, rx = (34 + r() * 14) * u, ry = rx * 1.2, c = cs[i % cs.length];
      s += `<path d="M${f(x)} ${f(y + ry)} q${f(-30 * u)} ${f(60 * u)} 0 ${f(130 * u)} t0 ${f(120 * u)}" stroke="${L.ink}" stroke-opacity=".35" stroke-width="${f(2 * u)}" fill="none"/>`;
      s += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${c}"/>` + `<ellipse cx="${f(x - rx * 0.35)}" cy="${f(y - ry * 0.4)}" rx="${f(rx * 0.18)}" ry="${f(ry * 0.26)}" fill="#FFFFFF" opacity=".45"/>`;
      s += poly([[x - 9 * u, y + ry + 10 * u], [x + 9 * u, y + ry + 10 * u], [x, y + ry - 2 * u]], c);
    });
    return s;
  } };

S.swiss = { name: "Colour block", hero: "none", brand: { kind: "band", pos: "top", fill: deep, name: white, site: gold }, text: { ...TXT_DARK, align: "start", gFont: FONTS.sans, gUpper: true, gMax: 150 },
  box: (b, W, H, u, land) => { b.x0 = W * (land ? 0.3 : 0.24) + 50 * u; },
  bg: (W, H, L, ctx, u, land) => {
    const bw = W * (land ? 0.3 : 0.24);
    let s = rect(0, 0, W, H, "#FFFFFF") + rect(0, 0, bw, H, L.accent);
    const step = 120 * u;
    for (let y = 200 * u, i = 0; y < H - 40 * u; y += step, i++) s += icon(L.motif, bw / 2 + (i % 2 ? 18 : -18) * u, y, 70 * u, L, ctx, "#FFFFFF");
    return s + rect(bw, 0, 10 * u, H, L.gold);
  } };

S.halftone = { name: "Halftone dots", brand: { kind: "chip", pos: "bottomLeft" }, hero: "hero", heroSide: "right", text: { ...TXT_LIGHT, gFont: FONTS.display, gMax: 140 },
  bg: (W, H, L, ctx, u) => {
    let s = rect(0, 0, W, H, lin(ctx, [[0, L.deep], [1, L.deep2]], 0, 0, 1, 1));
    const step = 34 * u, D = Math.hypot(W, H);
    for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) {
      const k = 1 - Math.hypot(W - x, H - y) / (D * 0.75);
      if (k > 0.05) s += circ(x, y, step * 0.46 * k, L.gold, ' opacity=".35"');
    }
    return s;
  } };

S.arcs = { name: "Rainbow arcs", brand: { kind: "chip", pos: "topRight" }, hero: "icon", iconColor: accent, text: { ...TXT_DARK, gFont: FONTS.sans, gUpper: true, gMax: 130 },
  bg: (W, H, L, ctx, u) => {
    let s = rect(0, 0, W, H, L.light);
    const cs = colsOf(L), R = Math.min(W, H) * 0.24, t = 24 * u;
    cs.forEach((c, i) => {
      const r = R - i * t * 1.25;
      if (r > 0) s += `<path d="M${f(-r)} ${f(H)} A${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(H)}" fill="none" stroke="${c}" stroke-width="${f(t)}" transform="translate(0 0)"/>`;
      const r2 = R * 0.75 - i * t * 0.9;
      if (r2 > 0) s += `<path d="M${f(W - r2)} 0 A${f(r2)} ${f(r2)} 0 0 0 ${f(W + r2)} 0" fill="none" stroke="${c}" stroke-width="${f(t * 0.7)}"/>`;
    });
    return s;
  } };

S.wreath = { name: "Leaf wreath", brand: { kind: "band", pos: "bottom", fill: white, name: maroon, site: () => "#57534E", edge: gold }, hero: "icon", iconColor: gold, text: { ...TXT_LIGHT, gFont: FONTS.italic, gMax: 140 },
  heroBack: (x, y, hs, L) => {
    const R = hs * 0.5;
    let s = "";
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2, lx = x + Math.cos(a) * R, ly = y + Math.sin(a) * R, rot = (a * 180) / Math.PI + 60;
      s += `<ellipse cx="${f(lx)}" cy="${f(ly)}" rx="${f(hs * 0.09)}" ry="${f(hs * 0.035)}" fill="${i % 2 ? L.accent2 : shade(L.accent2, -0.25)}" transform="rotate(${f(rot)} ${f(lx)} ${f(ly)})"/>`;
      if (i % 4 === 0) s += circ(x + Math.cos(a + 0.12) * R * 1.1, y + Math.sin(a + 0.12) * R * 1.1, hs * 0.02, L.accent);
    }
    return s;
  },
  bg: (W, H, L, ctx, u) => rect(0, 0, W, H, rad(ctx, [[0, shade(L.deep, 0.12)], [1, L.deep2]], 0.5, 0.4, 0.85)) + sparkles(W, H, 30, 47, u, L.gold) };

S.hexagon = { name: "Hexagon", brand: { kind: "chip", pos: "top" }, hero: "icon", iconColor: deep, text: { ...TXT_LIGHT, gFont: FONTS.sans, gUpper: true, gMax: 130 },
  heroBack: (x, y, hs, L, ctx) => {
    const hex = (r) => Array.from({ length: 6 }, (_, i) => [x + Math.cos(Math.PI / 6 + (i * Math.PI) / 3) * r, y + Math.sin(Math.PI / 6 + (i * Math.PI) / 3) * r]);
    return poly(hex(hs * 0.6), L.gold) + poly(hex(hs * 0.54), L.light, ` filter="url(#${ctx.filter("shadow")})"`);
  },
  bg: (W, H, L, ctx, u) => {
    let s = rect(0, 0, W, H, lin(ctx, [[0, L.deep], [1, L.deep2]], 0, 0, 0, 1));
    const r = 60 * u, w = r * Math.sqrt(3);
    for (let row = 0, y = 0; y < H + r; y += r * 1.5, row++) for (let x = row % 2 ? w / 2 : 0; x < W + w; x += w) {
      const pts = Array.from({ length: 6 }, (_, i) => [x + Math.cos(Math.PI / 6 + (i * Math.PI) / 3) * r * 0.94, y + Math.sin(Math.PI / 6 + (i * Math.PI) / 3) * r * 0.94]);
      s += `<path d="${pts.map(([a, b], i) => `${i ? "L" : "M"}${f(a)} ${f(b)}`).join(" ")} Z" fill="none" stroke="${L.gold}" stroke-opacity=".12" stroke-width="${f(2 * u)}"/>`;
    }
    return s;
  } };

S.fireworks = { name: "Fireworks", hero: "none", brand: { kind: "chip", pos: "bottom" }, text: { ...TXT_LIGHT, gFont: FONTS.sans, gUpper: true, gMax: 170, shadow: true },
  box: (b, W, H) => { b.y0 = Math.max(b.y0, H * 0.2); },
  bg: (W, H, L, ctx, u) => {
    let s = rect(0, 0, W, H, lin(ctx, [[0, L.deep2], [1, L.deep]], 0, 0, 0, 1));
    const r = rng(49), cs = [L.gold, L.accent, L.accent2, "#FFFFFF"];
    for (let k = 0; k < 6; k++) {
      const bx = (0.1 + r() * 0.8) * W, by = (0.06 + r() * 0.22) * H, br = (60 + r() * 90) * u, c = cs[k % 4];
      for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; s += `<path d="M${f(bx + Math.cos(a) * br * 0.25)} ${f(by + Math.sin(a) * br * 0.25)} L${f(bx + Math.cos(a) * br)} ${f(by + Math.sin(a) * br)}" stroke="${c}" stroke-width="${f(3.5 * u)}" stroke-linecap="round" opacity=".9"/>`; }
      s += circ(bx, by, 6 * u, c);
    }
    let x = 0;
    while (x < W) { const w = (50 + r() * 90) * u, h = (60 + r() * 160) * u; s += rect(x, H - h, w - 4 * u, h, "#000", ' opacity=".55"'); x += w; }
    return s;
  } };

S.papercut = { name: "Paper cut", brand: { kind: "chip", pos: "bottom" }, hero: "hero", text: { ...TXT_DARK, gFont: FONTS.display, gMax: 130 },
  box: (b, W, H, u, land) => { b.y0 = Math.max(b.y0, H * (land ? 0.2 : 0.17)); },
  bg: (W, H, L, ctx, u) => {
    let s = rect(0, 0, W, H, L.light);
    const sh = ctx.filter("shadow"), layers = [[L.deep, 0.16], [L.accent, 0.11], [L.accent2, 0.06]];
    layers.forEach(([c, k], i) => {
      const y = H * k, a = 40 * u;
      s += `<path d="M0 0 L${f(W)} 0 L${f(W)} ${f(y)} C${f(W * 0.7)} ${f(y + a * (i % 2 ? -1 : 1.4))} ${f(W * 0.35)} ${f(y - a)} 0 ${f(y + a * 0.6)} Z" fill="${c}" filter="url(#${sh})"/>`;
    });
    [[L.accent2, 0.1], [L.accent, 0.06]].forEach(([c, k], i) => {
      const y = H * (1 - k), a = 36 * u;
      s += `<path d="M0 ${f(H)} L${f(W)} ${f(H)} L${f(W)} ${f(y)} C${f(W * 0.65)} ${f(y - a * (i ? 1 : 1.5))} ${f(W * 0.3)} ${f(y + a)} 0 ${f(y - a * 0.5)} Z" fill="${c}" filter="url(#${sh})"/>`;
    });
    return s;
  } };

S.bigtype = { name: "Big type", hero: "none", brand: { kind: "band", pos: "bottom", fill: gold, name: ink, site: ink }, text: { ...TXT_LIGHT, gFont: FONTS.sans, gUpper: true, gMax: 200, gLines: 4, gLh: 0.95, kickerFill: gold },
  bg: (W, H, L, ctx, u) => {
    let s = rect(0, 0, W, H, L.deep);
    const big = 260 * u;
    let rows = "";
    for (let i = 0, y = -big * 0.3; y < H * 1.3; y += big * 0.9, i++) rows += `<text x="${f(-W * 0.2 + (i % 2) * big)}" y="${f(y)}" font-family="${FONTS.sans.family}" font-weight="900" font-size="${f(big)}" fill="none" stroke="${L.gold}" stroke-opacity=".14" stroke-width="${f(3 * u)}">${"★ ".repeat(14)}</text>`;
    return s + `<g transform="rotate(-12 ${f(W / 2)} ${f(H / 2)})">${rows}</g>`;
  } };

S.tricolour = { name: "Colour stripes", m: 120, brand: { kind: "chip", pos: "topLeft" }, brandInset: 50, hero: "hero", text: { ...TXT_DARK, gFont: FONTS.display, gMax: 130 },
  bg: (W, H, L, ctx, u) => {
    let s = rect(0, 0, W, H, rad(ctx, [[0, "#FFFFFF"], [1, L.light]], 0.6, 0.5, 0.9));
    const cs = L.kenya ? [L.kenya.black, "#FFFFFF", L.kenya.red, "#FFFFFF", L.kenya.green] : [L.deep, L.gold, L.accent, L.gold, L.accent2];
    const ws = [22, 6, 16, 6, 22];
    let x = 0;
    cs.forEach((c, i) => { s += rect(x, 0, ws[i] * u, H, c); x += ws[i] * u; });
    x = W;
    cs.forEach((c, i) => { x -= ws[i] * u * 0.5; s += rect(x, 0, ws[i] * u * 0.5, H, c); });
    return s;
  } };

S.sunrise = { name: "Sunrise", hero: "none", brand: { kind: "chip", pos: "bottom" }, text: { ...TXT_DARK, gFont: FONTS.display, gMax: 140, subOp: 0.85 },
  box: (b, W, H, u, land) => { const hz = H * (land ? 0.66 : 0.64), R = Math.min(W, H) * 0.22; b.y1 = Math.min(b.y1, hz - R - 20 * u); },
  bg: (W, H, L, ctx, u, land) => {
    const hz = H * (land ? 0.66 : 0.64), R = Math.min(W, H) * 0.22;
    let s = rect(0, 0, W, H, lin(ctx, [[0, shade(L.accent2, 0.55)], [0.6, shade(L.gold, 0.35)], [1, L.gold]], 0, 0, 0, 1));
    for (let i = 0; i < 16; i++) { const a = Math.PI + (i / 15) * Math.PI; s += `<path d="M${f(W / 2 + Math.cos(a) * R * 1.15)} ${f(hz + Math.sin(a) * R * 1.15)} L${f(W / 2 + Math.cos(a) * R * 1.6)} ${f(hz + Math.sin(a) * R * 1.6)}" stroke="#FFFFFF" stroke-width="${f(6 * u)}" stroke-linecap="round" opacity=".8"/>`; }
    s += circ(W / 2, hz, R, lin(ctx, [[0, "#FFF6D5"], [1, L.gold]], 0, 0, 0, 1));
    s += rect(0, hz, W, H - hz, L.deep);
    for (let i = 1; i < 6; i++) s += rect(0, hz + i * i * 7 * u, W, 3 * u, L.gold, ' opacity=".35"');
    return s;
  } };

S.streamers = { name: "Streamers", brand: { kind: "chip", pos: "top" }, brandInset: 30, hero: "hero", text: { ...TXT_DARK, gFont: FONTS.sans, gUpper: true, gMax: 130 },
  bg: (W, H, L, ctx, u) => {
    let s = rect(0, 0, W, H, lin(ctx, [[0, "#FFFFFF"], [1, L.light]], 0, 0, 0, 1));
    const cs = colsOf(L).concat([L.accent]), r = rng(53);
    const wave = (x0, y0, x1, y1, c, amp) => {
      const n = 10, dx = (x1 - x0) / n, dy = (y1 - y0) / n, nx = -dy, ny = dx, l = Math.hypot(nx, ny) || 1;
      let d = `M${f(x0)} ${f(y0)}`;
      for (let i = 1; i <= n; i++) { const k = i % 2 ? 1 : -1; d += ` Q${f(x0 + dx * (i - 0.5) + (nx / l) * amp * k)} ${f(y0 + dy * (i - 0.5) + (ny / l) * amp * k)} ${f(x0 + dx * i)} ${f(y0 + dy * i)}`; }
      return `<path d="${d}" stroke="${c}" stroke-width="${f(10 * u)}" fill="none" stroke-linecap="round"/>`;
    };
    s += wave(0, 30 * u, W * 0.45, 0, cs[0], 22 * u) + wave(W * 0.55, 0, W, 50 * u, cs[1], 22 * u);
    s += wave(0, H - 40 * u, W * 0.5, H, cs[2], 22 * u) + wave(W * 0.5, H, W, H - 30 * u, cs[3], 22 * u);
    s += wave(16 * u, H * 0.25, 30 * u, H * 0.75, cs[4], 18 * u) + wave(W - 16 * u, H * 0.2, W - 30 * u, H * 0.7, cs[0], 18 * u);
    for (let i = 0; i < 70; i++) {
      const x = r() * W, y = r() * H;
      if (x > W * 0.12 && x < W * 0.88 && y > H * 0.1 && y < H * 0.9) continue;
      s += circ(x, y, (4 + r() * 6) * u, cs[i % cs.length]);
    }
    return s;
  } };

S.lanterns = { name: "Hanging lights", brand: { kind: "chip", pos: "bottomRight" }, hero: "icon", iconColor: gold, text: { ...TXT_LIGHT, gFont: FONTS.script, gMax: 200, gLines: 2, gLh: 0.95, rule: false },
  box: (b, W, H, u, land) => { b.y0 = Math.max(b.y0, (land ? 190 : 260) * u); },
  bg: (W, H, L, ctx, u, land) => {
    let s = rect(0, 0, W, H, rad(ctx, [[0, shade(L.deep, 0.1)], [1, L.deep2]], 0.5, 0.3, 0.9));
    const n = Math.max(5, Math.round(W / (150 * u))), r = rng(55);
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n) * W, len = (land ? 60 : 90) * u + r() * (land ? 70 : 120) * u, gl = 26 * u;
      s += `<path d="M${f(x)} 0 L${f(x)} ${f(len)}" stroke="${L.gold}" stroke-opacity=".6" stroke-width="${f(2 * u)}"/>`;
      s += circ(x, len + gl, gl * 2.2, rad(ctx, [[0, L.gold, 0.45], [1, L.gold, 0]]));
      s += `<ellipse cx="${f(x)}" cy="${f(len + gl)}" rx="${f(gl * 0.7)}" ry="${f(gl)}" fill="${i % 2 ? L.gold : "#FFF3C4"}"/>` + rect(x - gl * 0.35, len - 4 * u, gl * 0.7, 10 * u, L.deep2);
    }
    return s;
  } };

export const DESIGNS2 = Object.entries(S).map(([id, d]) => ({ id, name: d.name }));
export const D2 = Object.fromEntries(Object.entries(S).map(([id, spec]) => [id, (W, H, L, T, ctx, u, land) => compose(W, H, L, T, ctx, u, land, spec)]));
/* the size each new design is shown in among the 60 ready-made posters (any size works) */
const BEST = ["square", "portrait", "story", "landscape", "banner", "a4"];
export const PLAN2 = Object.fromEntries(DESIGNS2.map((d, i) => [d.id, BEST[i % BEST.length]]));
