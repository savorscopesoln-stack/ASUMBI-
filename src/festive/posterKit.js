/* Festive posters: shared pieces (update 56) — text fitting, the words block and the Doravo brand marks.
   Used by posters.js (the first 10 designs) and posterDesigns2.js (30 more). Pure code, no DOM. */
export const f = (n) => (Math.round(n * 100) / 100).toString();
export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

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

export function fit(text, o, M) {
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
export function block(text, o, M) {
  const t = fit(text, o, M);
  const lh = o.lh || 1.12;
  const h = t.lines.length ? t.size * (0.98 + (t.lines.length - 1) * lh) : 0;
  return {
    h, size: t.size, lines: t.lines,
    draw: (yTop, x, anchor = "middle") => (t.lines.length ? `<text x="${f(x)}" y="${f(yTop + t.size * 0.8)}" text-anchor="${anchor}" font-family="${esc(o.font.family)}" font-weight="${o.font.weight}" font-style="${o.font.style}" font-size="${f(t.size)}"${o.spacing ? ` letter-spacing="${f(o.spacing * t.size)}"` : ""} fill="${o.fill}"${o.op != null ? ` fill-opacity="${o.op}"` : ""}${o.filter ? ` filter="url(#${o.filter})"` : ""}>${t.lines.map((l, i) => `<tspan x="${f(x)}"${i ? ` dy="${f(t.size * lh)}"` : ""}>${esc(o.upper ? l.toUpperCase() : l)}</tspan>`).join("")}</text>` : ""),
  };
}
export const gap = (h) => ({ h, draw: () => "" });
/* Lay out a column of words, shrinking it until it fits between top and bottom. */
export function fstack(make, top, bottom, x, anchor) {
  let items = make(1);
  for (let k = 0.94; k >= 0.5 && items.reduce((a, b) => a + b.h, 0) > bottom - top; k -= 0.06) items = make(k);
  return stack(items, top, bottom, x, anchor);
}
export function stack(items, top, bottom, x, anchor) {
  const total = items.reduce((a, b) => a + b.h, 0);
  let y = top + Math.max(0, (bottom - top - total) / 2);
  let out = "";
  for (const it of items) { out += it.draw(y, x, anchor); y += it.h; }
  return out;
}
export function rule(w, color, u, diamond = true) {
  return { h: 34 * u, draw: (y, x, anchor) => {
    const cx = anchor === "start" ? x + w / 2 : x, cy = y + 17 * u;
    return `<path d="M${f(cx - w / 2)} ${f(cy)} L${f(cx - 14 * u)} ${f(cy)} M${f(cx + 14 * u)} ${f(cy)} L${f(cx + w / 2)} ${f(cy)}" stroke="${color}" stroke-width="${f(2.2 * u)}" stroke-linecap="round"/>`
      + (diamond ? `<path d="M${f(cx)} ${f(cy - 8 * u)} L${f(cx + 8 * u)} ${f(cy)} L${f(cx)} ${f(cy + 8 * u)} L${f(cx - 8 * u)} ${f(cy)} Z" fill="${color}"/>` : "");
  } };
}

/* the words on a poster */
export function words(T, L, u0, o0) {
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


/* ---------------- the Doravo brand marks (update 56) ----------------
   Every poster shows clearly that it comes from Doravo: a LARGE logo on a white disc (the logo reads on any
   background) next to the name in bold capitals, with the website under it. Three kinds:
     chip  — a white pill (any position);   band — a full-width strip at the top or bottom;
     stack — a big logo disc with the name centred under it.
   The name, website and logo come from the poster studio (default Doravo Core · doravocore.co.ke · Doravo logo). */
export const DORAVO = Object.freeze({ maroon: "#7B1C38", name: "Doravo Core", site: "doravocore.co.ke" });

export function brandOf(T) {
  const b = T.brand;
  if (!b || b.show === false) return null;
  return { name: String(b.name || DORAVO.name), site: String(b.site || ""), logo: b.logo ? String(b.logo) : "" };
}

/* the logo on a white disc of diameter d, centred on (cx, cy) */
export function logoDisc(B, cx, cy, d, ring) {
  let s = `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(d / 2)}" fill="#FFFFFF"${ring ? ` stroke="${ring}" stroke-width="${f(d * 0.035)}"` : ""}/>`;
  if (B.logo) s += `<image href="${esc(B.logo)}" x="${f(cx - d * 0.37)}" y="${f(cy - d * 0.37)}" width="${f(d * 0.74)}" height="${f(d * 0.74)}" preserveAspectRatio="xMidYMid meet"/>`;
  else s += `<text x="${f(cx)}" y="${f(cy + d * 0.2)}" text-anchor="middle" font-family="${esc(FONTS.sans.family)}" font-weight="800" font-size="${f(d * 0.56)}" fill="${DORAVO.maroon}">${esc(B.name.trim().charAt(0).toUpperCase() || "D")}</text>`;
  return s;
}

/* name (bold capitals) + website lines, left-aligned at x, vertically centred on cy */
function nameLines(B, M, x, cy, nameSize, siteSize, nameFill, siteFill, anchor = "start") {
  const nameW = M(B.name.toUpperCase(), FONTS.sans, nameSize, 0.04, true);
  const siteW = B.site ? M(B.site, FONTS.sansMed, siteSize, 0.02) : 0;
  const gapY = B.site ? siteSize * 0.55 : 0;
  const hh = nameSize * 0.74 + (B.site ? gapY + siteSize * 0.74 : 0);
  const top = cy - hh / 2;
  let s = `<text x="${f(x)}" y="${f(top + nameSize * 0.74)}" text-anchor="${anchor}" font-family="${esc(FONTS.sans.family)}" font-weight="800" font-size="${f(nameSize)}" letter-spacing="${f(nameSize * 0.04)}" fill="${nameFill}">${esc(B.name.toUpperCase())}</text>`;
  if (B.site) s += `<text x="${f(x)}" y="${f(top + nameSize * 0.74 + gapY + siteSize * 0.74)}" text-anchor="${anchor}" font-family="${esc(FONTS.sansMed.family)}" font-weight="600" font-size="${f(siteSize)}" letter-spacing="${f(siteSize * 0.02)}" fill="${siteFill}">${esc(B.site)}</text>`;
  return { s, w: Math.max(nameW, siteW) };
}

/* chip: returns { w, h, draw(x, cy, anchor) } — a white pill with the logo and the name */
export function brandChip(T, u, { sc = 1, maxW = Infinity, nameFill = DORAVO.maroon, siteFill = "#57534E", fill = "#FFFFFF" } = {}) {
  const B = brandOf(T);
  if (!B) return { w: 0, h: 0, draw: () => "" };
  const M = T.measure || approxMeasure;
  const size = (k) => {
    const h = 124 * u * k, d = h - 14 * u * k, ns = 50 * u * k, ss = 25 * u * k;
    const tw = Math.max(M(B.name.toUpperCase(), FONTS.sans, ns, 0.04, true), B.site ? M(B.site, FONTS.sansMed, ss, 0.02) : 0);
    return { k, h, d, ns, ss, w: 7 * u * k + d + 18 * u * k + tw * 1.04 + 34 * u * k }; // 4% spare: browsers draw a little wider than they measure
  };
  let z = size(sc);
  if (z.w > maxW) z = size(sc * maxW / z.w);
  return {
    w: z.w, h: z.h,
    draw: (x, cy, anchor = "middle") => {
      const x0 = anchor === "middle" ? x - z.w / 2 : anchor === "end" ? x - z.w : x;
      const sh = T.ctx ? ` filter="url(#${T.ctx.filter("chipShadow")})"` : "";
      let s = `<g data-brand="chip"><rect x="${f(x0)}" y="${f(cy - z.h / 2)}" width="${f(z.w)}" height="${f(z.h)}" rx="${f(z.h / 2)}" fill="${fill}" stroke="#000" stroke-opacity=".08" stroke-width="${f(1.5 * u)}"${sh}/>`;
      s += logoDisc(B, x0 + 7 * u * z.k + z.d / 2, cy, z.d, "#EEE7E1");
      s += nameLines(B, M, x0 + 7 * u * z.k + z.d + 18 * u * z.k, cy, z.ns, z.ss, nameFill, siteFill).s;
      return s + "</g>";
    },
  };
}

/* band: a full-width strip (x0, y0, w, h) with the logo and name centred */
export function brandBand(T, u, { x0 = 0, y0, w, h, fill, nameFill = "#FFFFFF", siteFill, edge }) {
  const B = brandOf(T);
  if (!B) return "";
  const M = T.measure || approxMeasure;
  let d = h * 0.74, ns = Math.min(h * 0.34, 54 * u), ss = ns * 0.5;
  const tw = () => Math.max(M(B.name.toUpperCase(), FONTS.sans, ns, 0.04, true), B.site ? M(B.site, FONTS.sansMed, ss, 0.02) : 0);
  let total = d + 24 * u + tw();
  if (total > w * 0.9) { const k = (w * 0.9) / total; d *= k; ns *= k; ss *= k; total = d + 24 * u + tw(); }
  const left = x0 + (w - total) / 2, cy = y0 + h / 2;
  let s = `<g data-brand="band"><rect x="${f(x0)}" y="${f(y0)}" width="${f(w)}" height="${f(h)}" fill="${fill}"/>`;
  if (edge) s += `<rect x="${f(x0)}" y="${f(edge.top ? y0 + h - 5 * u : y0)}" width="${f(w)}" height="${f(5 * u)}" fill="${edge.color}"/>`;
  s += logoDisc(B, left + d / 2, cy, d, edge ? edge.color : null);
  s += nameLines(B, M, left + d + 24 * u, cy, ns, ss, nameFill, siteFill || nameFill).s;
  return s + "</g>";
}

/* stack: big logo disc with the name centred under it. Returns { h, draw(cx, top) } */
export function brandStack(T, u, { d = 150, nameFill = "#FFFFFF", siteFill, ring, maxW = Infinity } = {}) {
  const B = brandOf(T);
  if (!B) return { h: 0, draw: () => "" };
  const M = T.measure || approxMeasure;
  let D = d * u, ns = 54 * u, ss = 26 * u;
  const nw = M(B.name.toUpperCase(), FONTS.sans, ns, 0.04, true);
  if (nw > maxW) { const k = maxW / nw; ns *= k; ss *= k; }
  const h = D + 18 * u + ns * 0.74 + (B.site ? ss * 0.55 + ss * 0.74 : 0);
  return {
    h,
    draw: (cx, top) => {
      const sh = T.ctx ? ` filter="url(#${T.ctx.filter("chipShadow")})"` : "";
      return `<g data-brand="stack"><g${sh}>${logoDisc(B, cx, top + D / 2, D, ring)}</g>`
        + nameLines(B, M, cx, top + D + 18 * u + (h - D - 18 * u) / 2, ns, ss, nameFill, siteFill || nameFill, "middle").s + "</g>";
    },
  };
}

/* The first 10 designs call this where their small footer line used to be: now a large white brand chip,
   kept inside the poster. */
export function footer(T, x, y, anchor, color, u) {
  const c = brandChip(T, u, { sc: (T.W || 1080) / (T.H || 1080) > 1.25 ? 1.05 : 0.9, maxW: (T.W || 1080) - 60 * u });
  if (!c.h) return "";
  const cy = Math.min(y - 12 * u, (T.H || 1080) - 8 * u - c.h / 2);
  if (T.footTop == null || cy - c.h / 2 < T.footTop) T.footTop = cy - c.h / 2;
  const W = T.W || 1080;
  const xx = anchor === "middle" ? Math.min(Math.max(x, c.w / 2 + 10 * u), W - c.w / 2 - 10 * u) : anchor === "start" ? Math.min(x, W - c.w - 10 * u) : Math.max(x, c.w + 10 * u);
  return c.draw(xx, cy, anchor);
}
