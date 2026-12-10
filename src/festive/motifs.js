/* Festive themes (update 51): vector artwork for the posters. Pure functions that return SVG markup, so the
   same drawing is crisp at phone size and at A4 300 dpi. ctx = { id(prefix), defs: [] } collects gradients. */

const f = (n) => (Math.round(n * 100) / 100).toString();
const P = (pts) => pts.map(([x, y], i) => `${i ? "L" : "M"}${f(x)} ${f(y)}`).join(" ") + " Z";

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const lin = (ctx, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) => {
  const id = ctx.id("lg");
  ctx.defs.push(`<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(([o, c, op = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${op}"/>`).join("")}</linearGradient>`);
  return `url(#${id})`;
};
const rad = (ctx, stops, cx = 0.5, cy = 0.5, r = 0.5) => {
  const id = ctx.id("rg");
  ctx.defs.push(`<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, op = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${op}"/>`).join("")}</radialGradient>`);
  return `url(#${id})`;
};
export const gradients = { lin, rad };

/* ---------- small shapes ---------- */
export function sparkle(x, y, s, fill, op = 1) {
  const a = s, b = s * 0.22;
  return `<path d="M${f(x)} ${f(y - a)} C${f(x + b * 0.3)} ${f(y - b)} ${f(x + b)} ${f(y - b * 0.3)} ${f(x + a)} ${f(y)} C${f(x + b)} ${f(y + b * 0.3)} ${f(x + b * 0.3)} ${f(y + b)} ${f(x)} ${f(y + a)} C${f(x - b * 0.3)} ${f(y + b)} ${f(x - b)} ${f(y + b * 0.3)} ${f(x - a)} ${f(y)} C${f(x - b)} ${f(y - b * 0.3)} ${f(x - b * 0.3)} ${f(y - b)} ${f(x)} ${f(y - a)} Z" fill="${fill}" opacity="${op}"/>`;
}
export function star5(x, y, r, fill, rot = -90, op = 1) {
  const pts = [];
  for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.42 : r; const a = ((rot + i * 36) * Math.PI) / 180; pts.push([x + rr * Math.cos(a), y + rr * Math.sin(a)]); }
  return `<path d="${P(pts)}" fill="${fill}" opacity="${op}" stroke-linejoin="round"/>`;
}
export function snowflake(x, y, s, stroke, op = 1) {
  const w = Math.max(1, s * 0.07);
  let d = "";
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3, c = Math.cos(a), si = Math.sin(a);
    const ex = x + c * s, ey = y + si * s;
    d += `M${f(x)} ${f(y)} L${f(ex)} ${f(ey)} `;
    for (const t of [0.45, 0.72]) {
      const bx = x + c * s * t, by = y + si * s * t, l = s * (t === 0.45 ? 0.28 : 0.2);
      for (const sg of [1, -1]) { const b = a + sg * 0.75; d += `M${f(bx)} ${f(by)} L${f(bx + Math.cos(b) * l)} ${f(by + Math.sin(b) * l)} `; }
    }
  }
  return `<path d="${d}" stroke="${stroke}" stroke-width="${f(w)}" stroke-linecap="round" fill="none" opacity="${op}"/>`;
}
export function crescent(x, y, r, fill, ctx, op = 1) {
  const id = ctx.id("cm");
  ctx.defs.push(`<mask id="${id}" maskUnits="userSpaceOnUse" x="${f(x - r * 1.2)}" y="${f(y - r * 1.2)}" width="${f(r * 2.4)}" height="${f(r * 2.4)}"><rect x="${f(x - r * 1.2)}" y="${f(y - r * 1.2)}" width="${f(r * 2.4)}" height="${f(r * 2.4)}" fill="#fff"/><circle cx="${f(x + r * 0.38)}" cy="${f(y - r * 0.2)}" r="${f(r * 0.82)}" fill="#000"/></mask>`);
  return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}" mask="url(#${id})" opacity="${op}"/>`;
}
function leaf(x, y, s, rot, fill, vein, op = 1) {
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})" opacity="${op}"><path d="M0 0 C${f(s * 0.35)} ${f(-s * 0.3)} ${f(s * 0.75)} ${f(-s * 0.25)} ${f(s)} 0 C${f(s * 0.75)} ${f(s * 0.25)} ${f(s * 0.35)} ${f(s * 0.3)} 0 0 Z" fill="${fill}"/>${vein ? `<path d="M${f(s * 0.06)} 0 L${f(s * 0.9)} 0" stroke="${vein}" stroke-width="${f(s * 0.03)}" opacity=".6"/>` : ""}</g>`;
}
function gearPath(x, y, r, teeth = 12) {
  const pts = [];
  for (let i = 0; i < teeth * 4; i++) {
    const a = (i / (teeth * 4)) * Math.PI * 2, rr = i % 4 < 2 ? r : r * 0.84;
    pts.push([x + rr * Math.cos(a), y + rr * Math.sin(a)]);
  }
  return P(pts);
}
function bauble(x, y, r, color, L, ctx) {
  const g = rad(ctx, [[0, "#FFFFFF", 0.9], [0.25, color], [1, shade(color, -0.45)]], 0.35, 0.3, 0.75);
  return `<g><path d="M${f(x)} ${f(y - r * 1.75)} L${f(x)} ${f(y - r * 1.2)}" stroke="${L.gold}" stroke-width="${f(r * 0.06)}"/><rect x="${f(x - r * 0.28)}" y="${f(y - r * 1.22)}" width="${f(r * 0.56)}" height="${f(r * 0.3)}" rx="${f(r * 0.06)}" fill="${L.gold}"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${g}"/><path d="M${f(x - r * 0.92)} ${f(y + r * 0.1)} Q${f(x)} ${f(y + r * 0.45)} ${f(x + r * 0.92)} ${f(y + r * 0.1)}" stroke="${L.gold}" stroke-width="${f(r * 0.07)}" fill="none" opacity=".8"/><ellipse cx="${f(x - r * 0.35)}" cy="${f(y - r * 0.4)}" rx="${f(r * 0.22)}" ry="${f(r * 0.12)}" fill="#fff" opacity=".55" transform="rotate(-35 ${f(x - r * 0.35)} ${f(y - r * 0.4)})"/></g>`;
}

export function shade(hex, amt) {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const t = amt < 0 ? 0 : 255, p = Math.abs(amt);
  r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

/* ---------- the Maasai shield and two crossed spears of Kenya's flag and coat of arms (update 58 redraw) ----------
   Drawn in a box of height h centred on (x, y). P = { rim, body, mark, spear }:
   rim = the shield's outer sides (black on the flag), body = the centre band (red), mark = the white pattern,
   spear = shafts and leaf-shaped blades. The shield is a tall lens pointed at both ends, not an oval. */
export function maasaiShield(x, y, h, P) {
  const lens = (cx, cy, rx, ry) => `M${f(cx)} ${f(cy - ry)} C${f(cx + rx * 1.333)} ${f(cy - ry * 0.55)} ${f(cx + rx * 1.333)} ${f(cy + ry * 0.55)} ${f(cx)} ${f(cy + ry)} C${f(cx - rx * 1.333)} ${f(cy + ry * 0.55)} ${f(cx - rx * 1.333)} ${f(cy - ry * 0.55)} ${f(cx)} ${f(cy - ry)} Z`;
  const ry = h * 0.4, rx = h * 0.17;
  const spear = (dir) => {
    const a = (dir * 31 * Math.PI) / 180;                        // lean from upright
    const len = h * 0.98, dx = Math.sin(a), dy = -Math.cos(a);
    const bx = x - dx * len * 0.5, by = y - dy * len * 0.5;      // butt
    const tx = x + dx * len * 0.5, ty = y + dy * len * 0.5;      // tip
    const bl = h * 0.24, bw = h * 0.034, sw = h * 0.024;
    const px = tx - dx * bl, py = ty - dy * bl;                  // blade base
    const nx = -dy, ny = dx;                                     // across the shaft
    // a long leaf blade: widest a third of the way up, tapering to a sharp point
    const w1 = bw * 1.55, at = (k, side) => [px + dx * bl * k + nx * side, py + dy * bl * k + ny * side];
    const [a1x, a1y] = at(0.18, w1), [a2x, a2y] = at(0.6, w1 * 0.95), [b1x, b1y] = at(0.6, -w1 * 0.95), [b2x, b2y] = at(0.18, -w1);
    const blade = `M${f(px)} ${f(py)} C${f(a1x)} ${f(a1y)} ${f(a2x)} ${f(a2y)} ${f(tx)} ${f(ty)} C${f(b1x)} ${f(b1y)} ${f(b2x)} ${f(b2y)} ${f(px)} ${f(py)} Z`;
    const rib = `M${f(px + dx * bl * 0.1)} ${f(py + dy * bl * 0.1)} L${f(px + dx * bl * 0.78)} ${f(py + dy * bl * 0.78)}`;
    const cx2 = px - dx * h * 0.018, cy2 = py - dy * h * 0.018;  // collar just under the blade
    return `<path d="M${f(bx)} ${f(by)} L${f(px)} ${f(py)}" stroke="${P.spear}" stroke-width="${f(sw)}" stroke-linecap="round"/>`
      + `<path d="${blade}" fill="${P.spear}"/>`
      + (P.rib ? `<path d="${rib}" stroke="${P.rib}" stroke-width="${f(sw * 0.35)}" stroke-linecap="round" opacity=".55"/>` : "")
      + `<path d="M${f(cx2 + dx * h * 0.012)} ${f(cy2 + dy * h * 0.012)} L${f(cx2 - dx * h * 0.012)} ${f(cy2 - dy * h * 0.012)}" stroke="${P.spear}" stroke-width="${f(sw * 1.7)}" stroke-linecap="round"/>`;
  };
  const m = P.mark, mw = h * 0.013;
  let s = spear(1) + spear(-1);
  s += `<path d="${lens(x, y, rx, ry)}" fill="${P.rim}"/>`;
  s += `<path d="${lens(x, y, rx * 0.58, ry * 0.985)}" fill="${P.body}"/>`;
  // white lines along both edges of the centre band
  s += `<path d="${lens(x, y, rx * 0.62, ry * 0.97)}" fill="none" stroke="${m}" stroke-width="${f(mw)}"/>`;
  // the centre: a pointed white lens with a small band-coloured eye, and a white drop above and below
  s += `<path d="${lens(x, y, rx * 0.2, ry * 0.3)}" fill="${m}"/>`;
  s += `<path d="${lens(x, y, rx * 0.08, ry * 0.13)}" fill="${P.body}"/>`;
  s += `<path d="${lens(x, y - ry * 0.56, rx * 0.11, ry * 0.12)}" fill="${m}"/>`;
  s += `<path d="${lens(x, y + ry * 0.56, rx * 0.11, ry * 0.12)}" fill="${m}"/>`;
  // a white tick at the top and bottom points of the band
  s += `<path d="M${f(x)} ${f(y - ry * 0.97)} L${f(x)} ${f(y - ry * 0.8)} M${f(x)} ${f(y + ry * 0.97)} L${f(x)} ${f(y + ry * 0.8)}" stroke="${m}" stroke-width="${f(mw)}" stroke-linecap="round"/>`;
  return `<g data-motif="maasai-shield">${s}</g>`;
}

/* ---------- the Kenyan flag (2:3, black-white-red-white-green 6:1:4:1:6, Maasai shield and two spears) ---------- */
export function kenyaFlag(x, y, w, ctx, opts = {}) {
  const h = (w * 2) / 3, K = { black: "#111111", red: "#BB0000", green: "#006600", white: "#FFFFFF" };
  const u = h / 18, cx = x + w / 2, cy = y + h / 2;
  const clip = ctx.id("fc");
  ctx.defs.push(`<clipPath id="${clip}"><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${f(opts.round ? h * 0.04 : 0)}"/></clipPath>`);
  return `<g${opts.shadow ? ` filter="url(#${opts.shadow})"` : ""}><g clip-path="url(#${clip})">`
    + `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(6 * u)}" fill="${K.black}"/>`
    + `<rect x="${f(x)}" y="${f(y + 6 * u)}" width="${f(w)}" height="${f(u)}" fill="${K.white}"/>`
    + `<rect x="${f(x)}" y="${f(y + 7 * u)}" width="${f(w)}" height="${f(4 * u)}" fill="${K.red}"/>`
    + `<rect x="${f(x)}" y="${f(y + 11 * u)}" width="${f(w)}" height="${f(u)}" fill="${K.white}"/>`
    + `<rect x="${f(x)}" y="${f(y + 12 * u)}" width="${f(w)}" height="${f(6 * u)}" fill="${K.green}"/>`
    + maasaiShield(cx, cy, h * 0.98, { rim: K.black, body: K.red, mark: K.white, spear: K.white })
    + `</g></g>`;
}

/* ---------- hero artwork, one per festivity: drawn inside a box of height s centred on (x, y) ---------- */
export function hero(kind, x, y, s, L, ctx, opt = {}) {
  const gold = L.gold;
  switch (kind) {
    case "christmas": {
      const h = s, w = s * 0.78, top = y - h / 2, base = y + h * 0.38;
      const g1 = lin(ctx, [[0, shade(L.accent2, 0.15)], [1, shade(L.accent2, -0.35)]]);
      const tier = (ty, tw, th) => `<path d="M${f(x)} ${f(ty)} C${f(x + tw * 0.15)} ${f(ty + th * 0.35)} ${f(x + tw * 0.35)} ${f(ty + th * 0.75)} ${f(x + tw / 2)} ${f(ty + th)} Q${f(x)} ${f(ty + th * 1.12)} ${f(x - tw / 2)} ${f(ty + th)} C${f(x - tw * 0.35)} ${f(ty + th * 0.75)} ${f(x - tw * 0.15)} ${f(ty + th * 0.35)} ${f(x)} ${f(ty)} Z" fill="${g1}"/>`;
      let out = `<rect x="${f(x - w * 0.07)}" y="${f(base - h * 0.02)}" width="${f(w * 0.14)}" height="${f(h * 0.13)}" rx="${f(w * 0.02)}" fill="#6B3E26"/>`;
      out += tier(top + h * 0.5, w, h * 0.38) + tier(top + h * 0.3, w * 0.8, h * 0.34) + tier(top + h * 0.12, w * 0.58, h * 0.3);
      out += `<path d="M${f(x - w * 0.32)} ${f(top + h * 0.5)} Q${f(x)} ${f(top + h * 0.62)} ${f(x + w * 0.36)} ${f(top + h * 0.48)} M${f(x - w * 0.42)} ${f(top + h * 0.74)} Q${f(x)} ${f(top + h * 0.88)} ${f(x + w * 0.44)} ${f(top + h * 0.72)}" stroke="${gold}" stroke-width="${f(s * 0.012)}" stroke-dasharray="${f(s * 0.004)} ${f(s * 0.028)}" stroke-linecap="round" fill="none"/>`;
      const balls = [[-0.18, 0.36, L.accent], [0.14, 0.3, gold], [-0.05, 0.47, gold], [0.24, 0.58, L.accent], [-0.27, 0.62, gold], [0.03, 0.7, L.accent], [0.34, 0.82, gold], [-0.36, 0.84, L.accent], [-0.08, 0.86, gold]];
      for (const [bx, by, c] of balls) out += bauble(x + bx * w, top + by * h, s * 0.03, c, L, ctx);
      const sg = rad(ctx, [[0, "#FFF6C9"], [0.5, gold, 1], [1, gold, 0]]);
      out += `<circle cx="${f(x)}" cy="${f(top + h * 0.1)}" r="${f(s * 0.12)}" fill="${sg}" opacity=".55"/>` + star5(x, top + h * 0.1, s * 0.07, gold);
      return out;
    }
    case "newyear": {
      let out = "";
      const r = rng(7), cols = [gold, L.accent, L.accent2, "#FFFFFF"];
      const burst = (bx, by, br, c, n) => {
        let d = "";
        for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; d += `<path d="M${f(bx + Math.cos(a) * br * 0.25)} ${f(by + Math.sin(a) * br * 0.25)} L${f(bx + Math.cos(a) * br * 0.86)} ${f(by + Math.sin(a) * br * 0.86)}" stroke="${c}" stroke-width="${f(br * 0.035)}" stroke-linecap="round"/><circle cx="${f(bx + Math.cos(a) * br)}" cy="${f(by + Math.sin(a) * br)}" r="${f(br * 0.04)}" fill="${c}"/>`; }
        return `<g opacity=".95">${d}</g>`;
      };
      out += burst(x, y - s * 0.1, s * 0.36, gold, 22) + burst(x - s * 0.42, y + s * 0.12, s * 0.2, L.accent, 16) + burst(x + s * 0.42, y + s * 0.02, s * 0.24, L.accent2, 18);
      for (let i = 0; i < 18; i++) out += sparkle(x + (r() - 0.5) * s * 1.3, y + (r() - 0.5) * s * 0.9, s * (0.012 + r() * 0.025), cols[i % 4], 0.9);
      return out;
    }
    case "eid": {
      const glow = rad(ctx, [[0, gold, 0.5], [1, gold, 0]]);
      let out = `<circle cx="${f(x - s * 0.06)}" cy="${f(y - s * 0.06)}" r="${f(s * 0.42)}" fill="${glow}"/>`;
      out += crescent(x - s * 0.06, y - s * 0.06, s * 0.3, lin(ctx, [[0, shade(gold, 0.35)], [1, shade(gold, -0.15)]], 0, 0, 1, 1), ctx);
      out += star5(x + s * 0.17, y - s * 0.17, s * 0.075, gold, -90);
      out += lantern(x - s * 0.38, y - s * 0.5, s * 0.42, L, ctx) + lantern(x + s * 0.4, y - s * 0.5, s * 0.32, L, ctx);
      return out;
    }
    case "easter": {
      let out = "";
      const rays = 24, R = s * 0.55;
      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * Math.PI * 2, b = a + Math.PI / rays / 1.6;
        out += `<path d="M${f(x)} ${f(y - s * 0.05)} L${f(x + Math.cos(a) * R)} ${f(y - s * 0.05 + Math.sin(a) * R)} L${f(x + Math.cos(b) * R)} ${f(y - s * 0.05 + Math.sin(b) * R)} Z" fill="${gold}" opacity=".18"/>`;
      }
      const glow = rad(ctx, [[0, "#FFFFFF", 0.9], [0.4, gold, 0.5], [1, gold, 0]]);
      out += `<circle cx="${f(x)}" cy="${f(y - s * 0.05)}" r="${f(s * 0.35)}" fill="${glow}"/>`;
      const cw = s * 0.09, cg = lin(ctx, [[0, "#FFFFFF"], [1, shade(gold, 0.2)]]);
      out += `<rect x="${f(x - cw / 2)}" y="${f(y - s * 0.4)}" width="${f(cw)}" height="${f(s * 0.8)}" rx="${f(cw * 0.15)}" fill="${cg}"/><rect x="${f(x - s * 0.25)}" y="${f(y - s * 0.2)}" width="${f(s * 0.5)}" height="${f(cw)}" rx="${f(cw * 0.15)}" fill="${cg}"/>`;
      out += `<path d="M${f(x - s * 0.55)} ${f(y + s * 0.4)} Q${f(x)} ${f(y + s * 0.28)} ${f(x + s * 0.55)} ${f(y + s * 0.4)} L${f(x + s * 0.55)} ${f(y + s * 0.5)} L${f(x - s * 0.55)} ${f(y + s * 0.5)} Z" fill="${L.accent}" opacity=".55"/>`;
      return out;
    }
    case "labour": {
      const g = lin(ctx, [[0, shade(gold, 0.2)], [1, shade(gold, -0.25)]]);
      let out = `<path d="${gearPath(x, y - s * 0.02, s * 0.32, 14)}" fill="${g}"/><circle cx="${f(x)}" cy="${f(y - s * 0.02)}" r="${f(s * 0.13)}" fill="${L.deep}"/>`;
      for (const sg of [-1, 1]) for (let i = 0; i < 7; i++) {
        const a = Math.PI / 2 + sg * (0.55 + i * 0.27), rr = s * 0.44;
        out += leaf(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.95, s * 0.12, (a * 180) / Math.PI + sg * 70 + 180, L.accent, null, 0.9);
      }
      return out;
    }
    case "kenya": {
      const w = s * 1.15;
      return kenyaFlag(x - w / 2, y - (w / 3), w, ctx, { round: true, shadow: opt.shadow });
    }
    case "mazingira": {
      let out = "";
      const g = lin(ctx, [[0, shade(L.accent, 0.2)], [1, shade(L.accent2, -0.3)]]);
      out += `<rect x="${f(x - s * 0.04)}" y="${f(y)}" width="${f(s * 0.08)}" height="${f(s * 0.42)}" rx="${f(s * 0.02)}" fill="#6B4A2B"/>`;
      out += `<circle cx="${f(x)}" cy="${f(y - s * 0.12)}" r="${f(s * 0.26)}" fill="${g}"/><circle cx="${f(x - s * 0.22)}" cy="${f(y - s * 0.02)}" r="${f(s * 0.17)}" fill="${g}"/><circle cx="${f(x + s * 0.22)}" cy="${f(y - s * 0.02)}" r="${f(s * 0.18)}" fill="${g}"/>`;
      const r = rng(11);
      for (let i = 0; i < 9; i++) out += leaf(x + (r() - 0.5) * s, y - s * 0.4 + r() * s * 0.5, s * (0.06 + r() * 0.05), r() * 360, i % 2 ? L.accent : gold, null, 0.85);
      out += `<path d="M${f(x - s * 0.5)} ${f(y + s * 0.43)} Q${f(x)} ${f(y + s * 0.36)} ${f(x + s * 0.5)} ${f(y + s * 0.43)}" stroke="${L.accent2}" stroke-width="${f(s * 0.03)}" fill="none" stroke-linecap="round"/>`;
      return out;
    }
    case "diwali": {
      let out = rangoli(x, y + s * 0.16, s * 0.42, L, 0.35);
      out += diya(x, y + s * 0.08, s * 0.62, L, ctx);
      out += diya(x - s * 0.42, y + s * 0.28, s * 0.3, L, ctx) + diya(x + s * 0.42, y + s * 0.28, s * 0.3, L, ctx);
      return out;
    }
    case "teachers": {
      let out = "";
      const pg = lin(ctx, [[0, "#FFFFFF"], [1, "#EDE7DB"]]);
      out += `<path d="M${f(x)} ${f(y + s * 0.05)} C${f(x - s * 0.18)} ${f(y - s * 0.05)} ${f(x - s * 0.38)} ${f(y - s * 0.03)} ${f(x - s * 0.5)} ${f(y + s * 0.02)} L${f(x - s * 0.5)} ${f(y + s * 0.36)} C${f(x - s * 0.38)} ${f(y + s * 0.31)} ${f(x - s * 0.18)} ${f(y + s * 0.3)} ${f(x)} ${f(y + s * 0.4)} Z" fill="${pg}"/>`;
      out += `<path d="M${f(x)} ${f(y + s * 0.05)} C${f(x + s * 0.18)} ${f(y - s * 0.05)} ${f(x + s * 0.38)} ${f(y - s * 0.03)} ${f(x + s * 0.5)} ${f(y + s * 0.02)} L${f(x + s * 0.5)} ${f(y + s * 0.36)} C${f(x + s * 0.38)} ${f(y + s * 0.31)} ${f(x + s * 0.18)} ${f(y + s * 0.3)} ${f(x)} ${f(y + s * 0.4)} Z" fill="${pg}"/>`;
      for (let i = 1; i <= 4; i++) for (const sg of [-1, 1]) out += `<path d="M${f(x + sg * s * 0.08)} ${f(y + s * (0.06 + i * 0.055))} L${f(x + sg * s * 0.42)} ${f(y + s * (0.05 + i * 0.05))}" stroke="${L.deep}" stroke-width="${f(s * 0.008)}" opacity=".25"/>`;
      out += `<path d="M${f(x)} ${f(y - s * 0.42)} L${f(x + s * 0.36)} ${f(y - s * 0.28)} L${f(x)} ${f(y - s * 0.14)} L${f(x - s * 0.36)} ${f(y - s * 0.28)} Z" fill="${L.ink}"/>`;
      out += `<path d="M${f(x - s * 0.2)} ${f(y - s * 0.22)} L${f(x - s * 0.2)} ${f(y - s * 0.1)} Q${f(x)} ${f(y - s * 0.02)} ${f(x + s * 0.2)} ${f(y - s * 0.1)} L${f(x + s * 0.2)} ${f(y - s * 0.22)} L${f(x)} ${f(y - s * 0.14)} Z" fill="${shade(L.ink, 0.15)}"/>`;
      out += `<path d="M${f(x + s * 0.3)} ${f(y - s * 0.3)} L${f(x + s * 0.3)} ${f(y - s * 0.12)}" stroke="${gold}" stroke-width="${f(s * 0.014)}"/><circle cx="${f(x + s * 0.3)}" cy="${f(y - s * 0.1)}" r="${f(s * 0.025)}" fill="${gold}"/>`;
      return out;
    }
    default:
      return star5(x, y, s * 0.4, gold);
  }
}

function lantern(x, top, s, L, ctx) {
  const w = s * 0.32, gold = L.gold, glow = rad(ctx, [[0, "#FFF4CC"], [0.6, gold, 0.9], [1, shade(gold, -0.3)]]);
  const by = top + s * 0.3;
  return `<g><path d="M${f(x)} ${f(top - s * 0.3)} L${f(x)} ${f(top + s * 0.05)}" stroke="${gold}" stroke-width="${f(s * 0.012)}"/>`
    + `<circle cx="${f(x)}" cy="${f(top + s * 0.07)}" r="${f(s * 0.03)}" fill="none" stroke="${gold}" stroke-width="${f(s * 0.012)}"/>`
    + `<path d="M${f(x - w * 0.3)} ${f(top + s * 0.18)} L${f(x)} ${f(top + s * 0.1)} L${f(x + w * 0.3)} ${f(top + s * 0.18)} Z" fill="${gold}"/>`
    + `<path d="M${f(x - w * 0.5)} ${f(by)} L${f(x - w * 0.3)} ${f(top + s * 0.18)} L${f(x + w * 0.3)} ${f(top + s * 0.18)} L${f(x + w * 0.5)} ${f(by)} L${f(x + w * 0.3)} ${f(by + s * 0.32)} L${f(x - w * 0.3)} ${f(by + s * 0.32)} Z" fill="${glow}" stroke="${gold}" stroke-width="${f(s * 0.012)}"/>`
    + `<path d="M${f(x)} ${f(top + s * 0.18)} L${f(x)} ${f(by + s * 0.32)} M${f(x - w * 0.5)} ${f(by)} L${f(x + w * 0.5)} ${f(by)}" stroke="${shade(gold, -0.3)}" stroke-width="${f(s * 0.008)}" opacity=".7"/>`
    + `<path d="M${f(x - w * 0.3)} ${f(by + s * 0.32)} L${f(x + w * 0.3)} ${f(by + s * 0.32)} L${f(x + w * 0.12)} ${f(by + s * 0.4)} L${f(x - w * 0.12)} ${f(by + s * 0.4)} Z" fill="${gold}"/>`
    + `<path d="M${f(x)} ${f(by + s * 0.4)} L${f(x)} ${f(by + s * 0.5)}" stroke="${gold}" stroke-width="${f(s * 0.012)}"/></g>`;
}

export function diya(x, y, s, L, ctx) {
  const body = lin(ctx, [[0, "#E07B39"], [1, "#8C3B12"]]);
  const flame = rad(ctx, [[0, "#FFFFFF"], [0.35, "#FFE27A"], [0.75, "#FF9A1F"], [1, "#FF6A00", 0.9]], 0.5, 0.7, 0.6);
  const halo = rad(ctx, [[0, "#FFD35C", 0.75], [1, "#FFB000", 0]]);
  const w = s * 0.5, h = s * 0.2, fy = y - h * 0.15;
  return `<g><circle cx="${f(x)}" cy="${f(fy - s * 0.17)}" r="${f(s * 0.3)}" fill="${halo}"/>`
    + `<path d="M${f(x - w / 2)} ${f(y - h * 0.15)} Q${f(x)} ${f(y + h * 1.25)} ${f(x + w / 2)} ${f(y - h * 0.15)} Q${f(x + w * 0.62)} ${f(y - h * 0.4)} ${f(x + w * 0.56)} ${f(y - h * 0.45)} Q${f(x)} ${f(y - h * 0.05)} ${f(x - w / 2)} ${f(y - h * 0.15)} Z" fill="${body}"/>`
    + `<path d="M${f(x - w * 0.36)} ${f(y + h * 0.15)} Q${f(x)} ${f(y + h * 0.5)} ${f(x + w * 0.36)} ${f(y + h * 0.15)}" stroke="${L.gold}" stroke-width="${f(s * 0.012)}" fill="none" stroke-dasharray="${f(s * 0.004)} ${f(s * 0.03)}" stroke-linecap="round"/>`
    + `<path d="M${f(x)} ${f(fy - s * 0.32)} C${f(x + s * 0.07)} ${f(fy - s * 0.18)} ${f(x + s * 0.06)} ${f(fy - s * 0.04)} ${f(x)} ${f(fy - s * 0.02)} C${f(x - s * 0.06)} ${f(fy - s * 0.04)} ${f(x - s * 0.07)} ${f(fy - s * 0.18)} ${f(x)} ${f(fy - s * 0.32)} Z" fill="${flame}"/></g>`;
}

export function rangoli(x, y, r, L, op = 1) {
  let out = `<g opacity="${op}">`;
  const rings = [[r, 16, L.accent2], [r * 0.72, 12, L.gold], [r * 0.46, 8, L.accent]];
  for (const [rr, n, c] of rings) for (let i = 0; i < n; i++) {
    const a = (i / n) * 360;
    out += `<ellipse cx="${f(x)}" cy="${f(y - rr * 0.62)}" rx="${f(rr * 0.13)}" ry="${f(rr * 0.36)}" fill="${c}" transform="rotate(${f(a)} ${f(x)} ${f(y)})"/>`;
  }
  return out + `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 0.16)}" fill="${L.gold}"/></g>`;
}

/* ---------- small icon for patterns and corners ---------- */
export function icon(kind, x, y, s, L, ctx, color) {
  const c = color || L.gold;
  switch (kind) {
    case "christmas": return snowflake(x, y, s * 0.5, c);
    case "eid": return crescent(x, y, s * 0.35, c, ctx) + star5(x + s * 0.28, y - s * 0.2, s * 0.1, c);
    case "easter": return `<rect x="${f(x - s * 0.06)}" y="${f(y - s * 0.4)}" width="${f(s * 0.12)}" height="${f(s * 0.8)}" rx="${f(s * 0.02)}" fill="${c}"/><rect x="${f(x - s * 0.25)}" y="${f(y - s * 0.18)}" width="${f(s * 0.5)}" height="${f(s * 0.12)}" rx="${f(s * 0.02)}" fill="${c}"/>`;
    case "labour": return `<path d="${gearPath(x, y, s * 0.38, 10)}" fill="${c}"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(s * 0.14)}" fill="${L.deep}"/>`;
    case "kenya": return maasaiShield(x, y, s * 1.05, { rim: c, body: L.deep, mark: c, spear: c });
    case "mazingira": return leaf(x - s * 0.4, y, s * 0.8, -30, c, L.deep);
    case "diwali": return `<path d="M${f(x)} ${f(y - s * 0.45)} C${f(x + s * 0.18)} ${f(y - s * 0.15)} ${f(x + s * 0.15)} ${f(y + s * 0.1)} ${f(x)} ${f(y + s * 0.12)} C${f(x - s * 0.15)} ${f(y + s * 0.1)} ${f(x - s * 0.18)} ${f(y - s * 0.15)} ${f(x)} ${f(y - s * 0.45)} Z" fill="${c}"/><path d="M${f(x - s * 0.3)} ${f(y + s * 0.15)} Q${f(x)} ${f(y + s * 0.55)} ${f(x + s * 0.3)} ${f(y + s * 0.15)} Z" fill="${c}" opacity=".8"/>`;
    case "teachers": return `<path d="M${f(x)} ${f(y - s * 0.3)} L${f(x + s * 0.42)} ${f(y - s * 0.12)} L${f(x)} ${f(y + s * 0.06)} L${f(x - s * 0.42)} ${f(y - s * 0.12)} Z" fill="${c}"/><path d="M${f(x - s * 0.22)} ${f(y - s * 0.02)} L${f(x - s * 0.22)} ${f(y + s * 0.18)} Q${f(x)} ${f(y + s * 0.3)} ${f(x + s * 0.22)} ${f(y + s * 0.18)} L${f(x + s * 0.22)} ${f(y - s * 0.02)}" fill="${c}" opacity=".85"/>`;
    case "newyear": return sparkle(x, y, s * 0.45, c);
    default: return star5(x, y, s * 0.4, c);
  }
}
