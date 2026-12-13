/* =========================================================================
   ID CARD RENDERER (update 95). Draws the front or the back of a card on a <canvas> at any resolution:
   small for the design gallery, ~300 dpi for the PDF. Every size is in millimetres times `u` (pixels per mm),
   so the same drawing serves the preview, the PVC card printer and the A4 sheets.

   data:   { type, title, schoolName, motto, name, number, numberLabel, classRole, classLabel, extra, extraLabel,
             gender, residence, expiresOn, serial, code, verifyUrl, address, phone, email, website, returnText,
             signatoryName, signatoryTitle }
   assets: { photo, logo, signature }  images (HTMLImageElement / canvas) or null
   The back carries the QR code that opens the online check (/verify/doc/:school/:code) and the barcode.
========================================================================= */
import QRCode from "qrcode";
import { drawBarcode, encode128 } from "./code128";
import { sizeOf } from "./templates";

const SANS = "'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";
const MONO = "Consolas, 'Courier New', monospace";
const WHITE = "#ffffff";

/* ------------------------------------------------------------------ helpers */
function lum(hex) {
  const h = String(hex || "#000").replace("#", "");
  const n = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.padEnd(6, "0");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/* Pure: dark or light text for a background colour. */
export const textOn = (bg) => (lum(bg) > 0.42 ? "#16181d" : WHITE);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/* Pure: "2027-12-31" -> "31 Dec 2027". */
export function fmtExpiry(day) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day || ""));
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : "";
}

function setFont(ctx, weight, size, family = SANS, style = "") {
  ctx.font = `${style ? `${style} ` : ""}${weight} ${Math.max(1, size).toFixed(2)}px ${family}`;
}
function setSpacing(ctx, px) {
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${(px || 0).toFixed(2)}px`;
}

/* Text that shrinks to fit maxW (down to `min` of the size), then ends with "…". Returns the size used. */
function text(ctx, str, x, y, o = {}) {
  const s = String(str ?? "");
  if (!s) return 0;
  const { size, weight = 400, color = "#000", align = "left", family = SANS, maxW = 0, min = 0.62, style = "", spacing = 0, alpha = 1 } = o;
  ctx.save();
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.globalAlpha = alpha;
  let sz = size;
  setFont(ctx, weight, sz, family, style);
  setSpacing(ctx, spacing);
  let out = s;
  if (maxW > 0) {
    while (sz > size * min && ctx.measureText(out).width > maxW) { sz -= size * 0.03; setFont(ctx, weight, sz, family, style); }
    if (ctx.measureText(out).width > maxW) {
      while (out.length > 1 && ctx.measureText(`${out}…`).width > maxW) out = out.slice(0, -1);
      out = `${out.trimEnd()}…`;
    }
  }
  ctx.fillText(out, x, y);
  ctx.restore();
  return sz;
}

/* Word-wrapped lines (at most maxLines; the last one ends with "…" when cut). */
function wrapLines(ctx, str, maxW, maxLines) {
  const words = String(str || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width <= maxW || !cur) cur = t;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const keep = lines.slice(0, maxLines);
    let last = keep[maxLines - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxW) last = last.slice(0, -1);
    keep[maxLines - 1] = `${last}…`;
    return keep;
  }
  return lines;
}
/* A heading (school name) on one line when it fits at 85% of its size, otherwise on two smaller lines.
   Returns how far (in px) the text below it should move down. */
function heading(ctx, str, x, y, o) {
  const { size, maxW, weight = 800, color = "#000", family = SANS, align = "left", style = "", lineGap = 1.08, lift = 0 } = o;
  const s = String(str || "");
  if (!s) return 0;
  ctx.save();
  setSpacing(ctx, 0);
  setFont(ctx, weight, size * 0.85, family, style);
  const fits = ctx.measureText(s).width <= maxW;
  let sz = size * 0.78;
  if (!fits) {
    for (const f of [0.78, 0.71, 0.64, 0.58]) {
      sz = size * f;
      setFont(ctx, weight, sz, family, style);
      const lines = wrapLines(ctx, s, maxW, 3);
      if (lines.length <= 2 && lines.every((l) => ctx.measureText(l).width <= maxW)) break;
    }
  }
  ctx.restore();
  if (fits || !/\s/.test(s)) { text(ctx, s, x, y, { size, weight, color, maxW, family, align, style, min: 0.6 }); return 0; }
  const lh = sz * lineGap;
  if (align === "center") { // centred under a logo: the second line goes below
    paragraph(ctx, s, x, y - lift, { size: sz, lineH: lh, maxW, maxLines: 2, color, weight, family, align, style });
    return lh * 0.92 - lift;
  }
  paragraph(ctx, s, x, y - lh * 0.6, { size: sz, lineH: lh, maxW, maxLines: 2, color, weight, family, align, style });
  return lh * 0.4;
}
function paragraph(ctx, str, x, y, o) {
  const { size, lineH, maxW, maxLines = 3, color = "#000", weight = 400, align = "left", family = SANS, style = "" } = o;
  ctx.save();
  ctx.fillStyle = color;
  ctx.textAlign = align;
  setFont(ctx, weight, size, family, style);
  setSpacing(ctx, 0);
  const lines = wrapLines(ctx, str, maxW, maxLines);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineH));
  ctx.restore();
  return lines.length;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}
function fillRound(ctx, x, y, w, h, r, color) { ctx.save(); ctx.fillStyle = color; roundRectPath(ctx, x, y, w, h, r); ctx.fill(); ctx.restore(); }
function rect(ctx, x, y, w, h, color) { ctx.save(); ctx.fillStyle = color; ctx.fillRect(x, y, w, h); ctx.restore(); }
function poly(ctx, pts, color) {
  ctx.save(); ctx.fillStyle = color; ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath(); ctx.fill(); ctx.restore();
}
function polyPath(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
}

const imgSize = (img) => ({ w: img.naturalWidth || img.videoWidth || img.width || 1, h: img.naturalHeight || img.videoHeight || img.height || 1 });

/* The image fills the box (cropped), centred a little high so faces are not cut. */
function drawCover(ctx, img, x, y, w, h) {
  const { w: iw, h: ih } = imgSize(img);
  const s = Math.max(w / iw, h / ih);
  const dw = iw * s, dh = ih * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) * 0.35, dw, dh);
}
/* The whole image fits inside the box. */
function drawContain(ctx, img, x, y, w, h) {
  const { w: iw, h: ih } = imgSize(img);
  const s = Math.min(w / iw, h / ih);
  const dw = iw * s, dh = ih * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

/* A neat stand-in when there is no photo: a soft tile with a silhouette. */
function silhouette(ctx, x, y, w, h, pal) {
  rect(ctx, x, y, w, h, pal.soft);
  ctx.save();
  ctx.fillStyle = pal.primary;
  ctx.globalAlpha = 0.28;
  const cx = x + w / 2;
  const head = Math.min(w, h) * 0.2;
  ctx.beginPath(); ctx.arc(cx, y + h * 0.4, head, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx, y + h * 0.98, w * 0.42, h * 0.32, 0, Math.PI, 0); ctx.fill();
  ctx.restore();
}

/* Photo in a rounded box, a circle or an oval, with an optional ring. */
function photo(ctx, img, x, y, w, h, { r = 0, shape = "rect", ring = 0, ringColor = WHITE, pal }) {
  ctx.save();
  if (ring > 0) {
    ctx.fillStyle = ringColor;
    if (shape === "circle" || shape === "oval") { ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2 + ring, h / 2 + ring, 0, 0, Math.PI * 2); ctx.fill(); }
    else { roundRectPath(ctx, x - ring, y - ring, w + ring * 2, h + ring * 2, r + ring); ctx.fill(); }
  }
  if (shape === "circle" || shape === "oval") { ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); }
  else roundRectPath(ctx, x, y, w, h, r);
  ctx.clip();
  if (img) { rect(ctx, x, y, w, h, WHITE); drawCover(ctx, img, x, y, w, h); } else silhouette(ctx, x, y, w, h, pal);
  ctx.restore();
}

const initialsOf = (name) => String(name || "").split(/\s+/).filter((w) => /^[A-Za-z]/.test(w) && !/^(of|the|and|&)$/i.test(w)).slice(0, 3).map((w) => w[0].toUpperCase()).join("") || "S";

/* The school logo (or a crest with the school's initials), optionally on a white disc. */
function logo(ctx, img, x, y, size, { disc = false, pal, schoolName, alpha = 1 }) {
  ctx.save();
  ctx.globalAlpha = alpha;
  if (disc) { ctx.fillStyle = WHITE; ctx.beginPath(); ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2); ctx.fill(); }
  const pad = disc ? size * 0.14 : 0;
  if (img) drawContain(ctx, img, x + pad, y + pad, size - pad * 2, size - pad * 2);
  else {
    const s = size - pad * 2, sx = x + pad, sy = y + pad;
    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.moveTo(sx + s * 0.5, sy);
    ctx.lineTo(sx + s * 0.92, sy + s * 0.14);
    ctx.lineTo(sx + s * 0.88, sy + s * 0.58);
    ctx.quadraticCurveTo(sx + s * 0.8, sy + s * 0.86, sx + s * 0.5, sy + s);
    ctx.quadraticCurveTo(sx + s * 0.2, sy + s * 0.86, sx + s * 0.12, sy + s * 0.58);
    ctx.lineTo(sx + s * 0.08, sy + s * 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = pal.accent; ctx.lineWidth = s * 0.05; ctx.stroke();
    ctx.fillStyle = pal.on; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const ini = initialsOf(schoolName);
    setFont(ctx, 700, s * (ini.length > 2 ? 0.26 : 0.34));
    ctx.fillText(ini, sx + s * 0.5, sy + s * 0.48);
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ patterns */
/* Draws `key` over the box in `color` at `alpha`; the caller clips to the shape first. */
export function drawPattern(ctx, key, x, y, w, h, color, alpha, u) {
  if (!key || key === "plain") return;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 0.35 * u;
  const x2 = x + w, y2 = y + h;
  switch (key) {
    case "waves": {
      for (let yy = y - 2 * u; yy < y2 + 3 * u; yy += 2.6 * u) {
        ctx.beginPath();
        for (let xx = x; xx <= x2 + u; xx += 0.8 * u) { const py = yy + Math.sin((xx - x) / (3.2 * u)) * 0.9 * u; if (xx === x) ctx.moveTo(xx, py); else ctx.lineTo(xx, py); }
        ctx.stroke();
      }
      break;
    }
    case "lines": {
      for (let k = -h; k < w + h; k += 2.4 * u) { ctx.beginPath(); ctx.moveTo(x + k, y2); ctx.lineTo(x + k + h, y); ctx.stroke(); }
      break;
    }
    case "dots": {
      let row = 0;
      for (let yy = y + u; yy < y2 + u; yy += 2.2 * u, row += 1) {
        for (let xx = x + (row % 2 ? 1.1 * u : 0) + u; xx < x2 + u; xx += 2.2 * u) { ctx.beginPath(); ctx.arc(xx, yy, 0.42 * u, 0, Math.PI * 2); ctx.fill(); }
      }
      break;
    }
    case "chevrons": {
      for (let yy = y - 2 * u; yy < y2 + 2 * u; yy += 2.8 * u) {
        ctx.beginPath();
        let up = true;
        for (let xx = x - 2 * u; xx <= x2 + 2 * u; xx += 1.6 * u, up = !up) { const py = yy + (up ? 0 : 1.4 * u); if (xx === x - 2 * u) ctx.moveTo(xx, py); else ctx.lineTo(xx, py); }
        ctx.stroke();
      }
      break;
    }
    case "rings": {
      const cx = x2, cy = y;
      for (let r = 2.5 * u; r < Math.hypot(w, h) + 3 * u; r += 2.3 * u) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); }
      break;
    }
    case "hexagons": {
      const s = 1.7 * u, hw = Math.sqrt(3) * s;
      let row = 0;
      for (let yy = y - s; yy < y2 + 2 * s; yy += 1.5 * s, row += 1) {
        for (let xx = x - hw + (row % 2 ? hw / 2 : 0); xx < x2 + hw; xx += hw) {
          ctx.beginPath();
          for (let i = 0; i < 6; i += 1) { const a = Math.PI / 6 + (i * Math.PI) / 3; const px = xx + s * Math.cos(a), py = yy + s * Math.sin(a); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
          ctx.closePath(); ctx.stroke();
        }
      }
      break;
    }
    case "grid": {
      ctx.lineWidth = 0.25 * u;
      for (let xx = x; xx <= x2; xx += 2.6 * u) { ctx.beginPath(); ctx.moveTo(xx, y); ctx.lineTo(xx, y2); ctx.stroke(); }
      for (let yy = y; yy <= y2; yy += 2.6 * u) { ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x2, yy); ctx.stroke(); }
      break;
    }
    case "triangles": {
      const s = 3.2 * u, th = s * 0.866;
      let row = 0;
      for (let yy = y - th; yy < y2 + th; yy += th, row += 1) {
        for (let xx = x - s + (row % 2 ? s / 2 : 0); xx < x2 + s; xx += s) {
          ctx.beginPath(); ctx.moveTo(xx, yy + th); ctx.lineTo(xx + s / 2, yy); ctx.lineTo(xx + s, yy + th); ctx.closePath(); ctx.stroke();
        }
      }
      break;
    }
    case "kitenge": {
      // bands of diamonds with a dot in each, between thin rules: a nod to East African printed cloth
      const band = 4.4 * u;
      for (let yy = y; yy < y2 + band; yy += band) {
        ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x2, yy); ctx.stroke();
        const my = yy + band / 2;
        for (let xx = x; xx < x2 + 3 * u; xx += 3 * u) {
          ctx.beginPath(); ctx.moveTo(xx, my - 1.4 * u); ctx.lineTo(xx + 1.2 * u, my); ctx.lineTo(xx, my + 1.4 * u); ctx.lineTo(xx - 1.2 * u, my); ctx.closePath(); ctx.stroke();
          ctx.beginPath(); ctx.arc(xx, my, 0.35 * u, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(xx + 1.5 * u, my, 0.22 * u, 0, Math.PI * 2); ctx.fill();
        }
      }
      break;
    }
    case "contours": {
      for (let k = 0; k < 16; k += 1) {
        ctx.beginPath();
        for (let xx = x - u; xx <= x2 + u; xx += 0.9 * u) {
          const t = (xx - x) / u;
          const py = y + k * 2.4 * u + Math.sin(t / 5 + k * 0.7) * 1.3 * u + Math.sin(t / 2.3 + k) * 0.45 * u;
          if (xx === x - u) ctx.moveTo(xx, py); else ctx.lineTo(xx, py);
        }
        ctx.stroke();
      }
      break;
    }
    default: break;
  }
  ctx.restore();
}

/* Fills a shape (a path-making function) with a colour and the template's pattern on top. */
function patterned(ctx, makePath, bbox, color, tpl, u, { patColor, alpha = 0.13 } = {}) {
  ctx.save();
  makePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.clip();
  drawPattern(ctx, tpl.pattern.key, bbox[0], bbox[1], bbox[2], bbox[3], patColor || tpl.palette.on, alpha, u);
  ctx.restore();
}
const box = (ctx, x, y, w, h) => () => { ctx.beginPath(); ctx.rect(x, y, w, h); };

/* ------------------------------------------------------------------ details */
/* Pure: the label / value pairs printed under the name, most important first (class / role is shown on its
   own, larger). */
export function detailRows(d) {
  return [
    [d.numberLabel || (d.type === "staff" ? "STAFF NO." : "ADM NO."), d.number],
    ["VALID UNTIL", d.expiresOn ? fmtExpiry(d.expiresOn) : ""],
    [d.extraLabel || (d.type === "staff" ? "DEPARTMENT" : "UPI NO."), d.extra],
    [d.type === "staff" ? "" : "RESIDENCE", d.type === "staff" ? "" : d.residence],
    ["GENDER", d.gender],
  ].filter(([l, v]) => l && v);
}

function rows(ctx, d, x, y, u, { cols = 2, colW = 24, maxRows = 3, label = "#667085", value = "#111", family = SANS, lineH = 5.15, labelSize = 1.6, valueSize = 2.45 } = {}) {
  const list = detailRows(d).slice(0, cols * maxRows);
  list.forEach(([l, v], i) => {
    const cx = x + (i % cols) * colW * u;
    const cy = y + Math.floor(i / cols) * lineH * u;
    text(ctx, l, cx, cy, { size: labelSize * u, weight: 700, color: label, spacing: 0.12 * u, maxW: (colW - 1.5) * u, family: SANS });
    text(ctx, v, cx, cy + 2.65 * u, { size: valueSize * u, weight: 600, color: value, maxW: (colW - 1.5) * u, family });
  });
}

function barcode(ctx, d, x, y, maxW, h, u, color = "#000") {
  const runs = encode128(d.number);
  if (!runs.length) return;
  const modules = runs.reduce((a, b) => a + b, 0);
  const w = Math.min(maxW, modules * 0.3 * u);
  drawBarcode(ctx, d.number, x, y, w, h, color);
}

/* ------------------------------------------------------------------ fronts */
const FRONTS = {
  classic(ctx, W, H, u, t, d, a) {
    const p = t.palette;
    rect(ctx, 0, 0, W, H, WHITE);
    const hH = 15 * u;
    patterned(ctx, box(ctx, 0, 0, W, hH), [0, 0, W, hH], p.primary, t, u);
    rect(ctx, 0, hH, W, 0.9 * u, p.accent);
    logo(ctx, a.logo, 3 * u, 2.5 * u, 10 * u, { disc: true, pal: p, schoolName: d.schoolName });
    const dy = heading(ctx, d.schoolName, 15.5 * u, 7.4 * u, { size: 3.9 * u, color: p.on, maxW: W - 18.5 * u });
    text(ctx, d.motto, 15.5 * u, 11.4 * u + dy, { size: 2 * u, style: "italic", color: p.on, alpha: 0.85, maxW: W - 18.5 * u });
    photo(ctx, a.photo, 4 * u, hH + 3.6 * u, 21 * u, 25.5 * u, { r: 1.2 * u, ring: 0.5 * u, ringColor: p.primary, pal: p });
    text(ctx, d.name, 29 * u, hH + 7.6 * u, { size: 4.3 * u, weight: 800, color: p.ink, maxW: W - 32 * u });
    text(ctx, d.classRole, 29 * u, hH + 11.8 * u, { size: 2.8 * u, weight: 700, color: p.primary, maxW: W - 32 * u });
    rows(ctx, d, 29 * u, hH + 16.4 * u, u, { colW: 26, label: p.primary, value: p.ink });
    rect(ctx, 0, H - 5.4 * u, W, 5.4 * u, p.secondary);
    text(ctx, d.title, W / 2, H - 1.75 * u, { size: 2.4 * u, weight: 800, color: textOn(p.secondary) === WHITE ? p.accent : p.ink, align: "center", spacing: 0.45 * u, maxW: W - 8 * u });
  },
  sidebar(ctx, W, H, u, t, d, a) {
    const p = t.palette;
    rect(ctx, 0, 0, W, H, WHITE);
    const bw = 21 * u;
    patterned(ctx, box(ctx, 0, 0, bw, H), [0, 0, bw, H], p.primary, t, u);
    logo(ctx, a.logo, bw / 2 - 6 * u, 3 * u, 12 * u, { disc: true, pal: p, schoolName: d.schoolName });
    ctx.save(); ctx.translate(bw / 2 + 1.1 * u, H - 3.5 * u); ctx.rotate(-Math.PI / 2);
    text(ctx, d.title, 0, 0, { size: 2.6 * u, weight: 800, color: textOn(p.primary) === WHITE ? p.accent : p.ink, spacing: 0.5 * u, maxW: H - 21 * u });
    ctx.restore();
    const dy = heading(ctx, d.schoolName, 24 * u, 7 * u, { size: 3.7 * u, color: p.primary, maxW: W - 27 * u });
    text(ctx, d.motto, 24 * u, 10.5 * u + dy, { size: 1.95 * u, style: "italic", color: p.ink, alpha: 0.7, maxW: W - 27 * u });
    rect(ctx, 24 * u, 12.5 * u + dy, W - 27 * u, 0.4 * u, p.accent);
    photo(ctx, a.photo, 24 * u, 16 * u, 19 * u, 24 * u, { r: 1 * u, ring: 0.4 * u, ringColor: p.primary, pal: p });
    text(ctx, d.name, 46 * u, 19.6 * u, { size: 3.8 * u, weight: 800, color: p.ink, maxW: W - 49 * u });
    text(ctx, d.classRole, 46 * u, 23.6 * u, { size: 2.6 * u, weight: 700, color: p.primary, maxW: W - 49 * u });
    rows(ctx, d, 46 * u, 28 * u, u, { colW: 19.5, maxRows: 3, label: p.primary, value: p.ink, valueSize: 2.3 });
    barcode(ctx, d, 24 * u, H - 8.6 * u, W - 27 * u, 5 * u, u, p.ink);
  },
  executive(ctx, W, H, u, t, d, a) {
    const p = t.palette;
    ctx.save();
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, p.secondary); g.addColorStop(1, p.primary);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
    drawPattern(ctx, t.pattern.key, 0, 0, W, H, p.on, 0.07, u);
    logo(ctx, a.logo, 3.5 * u, 3.5 * u, 9 * u, { disc: true, pal: p, schoolName: d.schoolName });
    const dy = heading(ctx, d.schoolName, 14.5 * u, 7.6 * u, { size: 3.4 * u, color: p.on, maxW: W - 18 * u });
    text(ctx, d.motto, 14.5 * u, 10.9 * u + dy, { size: 1.9 * u, style: "italic", color: p.on, alpha: 0.75, maxW: W - 18 * u });
    const r = 11.2 * u, cx = W - 17.5 * u, cy = 29.5 * u;
    ctx.save(); ctx.strokeStyle = p.accent; ctx.lineWidth = 0.8 * u; ctx.beginPath(); ctx.arc(cx, cy, r + 1.4 * u, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    photo(ctx, a.photo, cx - r, cy - r, r * 2, r * 2, { shape: "circle", pal: p });
    text(ctx, d.name, 4 * u, 23.6 * u, { size: 4.4 * u, weight: 800, color: p.on, maxW: W - 36 * u });
    text(ctx, d.classRole, 4 * u, 28 * u, { size: 2.7 * u, weight: 700, color: p.accent, maxW: W - 36 * u });
    rows(ctx, d, 4 * u, 32.6 * u, u, { colW: 22, maxRows: 2, label: p.accent, value: p.on });
    rect(ctx, 0, H - 5.8 * u, W, 5.8 * u, p.secondary);
    text(ctx, d.title, 4 * u, H - 2 * u, { size: 2.3 * u, weight: 800, color: p.accent, spacing: 0.45 * u, maxW: W - 8 * u });
  },
  split(ctx, W, H, u, t, d, a) {
    const p = t.palette;
    rect(ctx, 0, 0, W, H, WHITE);
    const pts = [[0, 0], [36 * u, 0], [26 * u, H], [0, H]];
    patterned(ctx, () => polyPath(ctx, pts), [0, 0, 36 * u, H], p.primary, t, u);
    poly(ctx, [[36 * u, 0], [39 * u, 0], [29 * u, H], [26 * u, H]], p.accent);
    photo(ctx, a.photo, 4 * u, 8.5 * u, 19 * u, 24 * u, { r: 1 * u, ring: 0.7 * u, ringColor: WHITE, pal: p });
    const [first, ...rest] = String(d.title || "").split(" ");
    text(ctx, first, 13.5 * u, 39 * u, { size: 3 * u, weight: 800, color: textOn(p.primary) === WHITE ? p.accent : p.ink, align: "center", spacing: 0.3 * u, maxW: 22 * u });
    text(ctx, rest.join(" "), 13.5 * u, 42.4 * u, { size: 1.75 * u, weight: 700, color: p.on, align: "center", spacing: 0.25 * u, maxW: 22 * u });
    logo(ctx, a.logo, W - 12.5 * u, 3 * u, 9.5 * u, { pal: p, schoolName: d.schoolName });
    const dy = heading(ctx, d.schoolName, 40 * u, 7.2 * u, { size: 3.3 * u, color: p.primary, maxW: W - 55 * u });
    text(ctx, d.motto, 40 * u, 10.5 * u + dy, { size: 1.8 * u, style: "italic", color: p.ink, alpha: 0.7, maxW: W - 55 * u });
    text(ctx, d.name, 37 * u, 20.8 * u, { size: 4 * u, weight: 800, color: p.ink, maxW: W - 40 * u });
    text(ctx, d.classRole, 37 * u, 25 * u, { size: 2.7 * u, weight: 700, color: p.primary, maxW: W - 40 * u });
    rows(ctx, d, 37 * u, 29.6 * u, u, { colW: 23.5, maxRows: 2, label: p.primary, value: p.ink });
    barcode(ctx, d, 37 * u, H - 7.4 * u, W - 41 * u, 4.4 * u, u, p.ink);
  },
  minimal(ctx, W, H, u, t, d, a) {
    const p = t.palette;
    rect(ctx, 0, 0, W, H, WHITE);
    logo(ctx, a.logo, 4 * u, 3.8 * u, 7.2 * u, { pal: p, schoolName: d.schoolName });
    const dy = heading(ctx, d.schoolName, 12.8 * u, 7.3 * u, { size: 3.1 * u, color: p.primary, maxW: 44 * u });
    text(ctx, d.motto, 12.8 * u, 10.3 * u + dy, { size: 1.75 * u, style: "italic", color: p.ink, alpha: 0.6, maxW: 44 * u });
    text(ctx, d.title, W - 4 * u, 6.4 * u, { size: 1.7 * u, weight: 800, color: p.secondary, align: "right", spacing: 0.35 * u, maxW: W - 62 * u });
    patterned(ctx, box(ctx, W - 24 * u, 16 * u, 21 * u, 29 * u), [W - 24 * u, 16 * u, 21 * u, 29 * u], p.primary, t, u);
    photo(ctx, a.photo, W - 27 * u, 13 * u, 21 * u, 27.5 * u, { r: 1.6 * u, pal: p });
    text(ctx, d.name, 4 * u, 22 * u, { size: 5 * u, weight: 800, color: p.ink, maxW: W - 34 * u });
    text(ctx, d.classRole, 4 * u, 26.6 * u, { size: 2.8 * u, weight: 700, color: p.primary, maxW: W - 34 * u });
    rows(ctx, d, 4 * u, 32 * u, u, { colW: 24, maxRows: 2, label: p.primary, value: p.ink });
    rect(ctx, 0, H - 2.2 * u, W * 0.7, 2.2 * u, p.primary);
    rect(ctx, W * 0.7, H - 2.2 * u, W * 0.3, 2.2 * u, p.accent);
  },
  ribbon(ctx, W, H, u, t, d, a) {
    const p = t.palette;
    rect(ctx, 0, 0, W, H, p.soft);
    const tr = [[W - 30 * u, 0], [W, 0], [W, 22 * u]];
    patterned(ctx, () => polyPath(ctx, tr), [W - 30 * u, 0, 30 * u, 22 * u], p.primary, t, u);
    poly(ctx, [[W - 12 * u, 0], [W, 0], [W, 9 * u]], p.accent);
    const bl = [[0, H - 18 * u], [0, H], [26 * u, H]];
    patterned(ctx, () => polyPath(ctx, bl), [0, H - 18 * u, 26 * u, 18 * u], p.secondary, t, u);
    poly(ctx, [[0, H - 7 * u], [0, H], [10 * u, H]], p.accent);
    logo(ctx, a.logo, 4 * u, 3.4 * u, 9 * u, { pal: p, schoolName: d.schoolName });
    const dy = heading(ctx, d.schoolName, 14.5 * u, 7.3 * u, { size: 3.4 * u, color: p.primary, maxW: W - 46 * u });
    text(ctx, d.motto, 14.5 * u, 10.6 * u + dy, { size: 1.85 * u, style: "italic", color: p.ink, alpha: 0.7, maxW: W - 46 * u });
    photo(ctx, a.photo, 5 * u, 15 * u, 20 * u, 25 * u, { r: 1.4 * u, ring: 0.6 * u, ringColor: p.accent, pal: p });
    text(ctx, d.name, 29 * u, 19.6 * u, { size: 4.1 * u, weight: 800, color: p.ink, maxW: W - 33 * u });
    text(ctx, d.classRole, 29 * u, 23.8 * u, { size: 2.7 * u, weight: 700, color: p.primary, maxW: W - 33 * u });
    rows(ctx, d, 29 * u, 28.4 * u, u, { colW: 25, maxRows: 3, label: p.primary, value: p.ink });
    text(ctx, d.title, W - 4 * u, H - 3 * u, { size: 2.2 * u, weight: 800, color: p.primary, align: "right", spacing: 0.4 * u, maxW: W - 34 * u });
  },
  heritage(ctx, W, H, u, t, d, a) {
    const p = t.palette;
    rect(ctx, 0, 0, W, H, p.primary);
    drawPattern(ctx, t.pattern.key, 0, 0, W, H, p.accent, 0.55, u);
    const m = 3.2 * u;
    fillRound(ctx, m, m, W - 2 * m, H - 2 * m, 1.6 * u, "#fffaf0");
    ctx.save(); ctx.strokeStyle = p.accent; ctx.lineWidth = 0.3 * u; roundRectPath(ctx, m + 0.9 * u, m + 0.9 * u, W - 2 * m - 1.8 * u, H - 2 * m - 1.8 * u, 1 * u); ctx.stroke(); ctx.restore();
    logo(ctx, a.logo, 6 * u, 5.4 * u, 8 * u, { pal: p, schoolName: d.schoolName });
    const dy = heading(ctx, d.schoolName, 16 * u, 8.9 * u, { size: 3.6 * u, weight: 700, color: p.primary, family: SERIF, maxW: W - 22 * u });
    text(ctx, d.motto, 16 * u, 12.1 * u + dy, { size: 2 * u, style: "italic", color: p.secondary, family: SERIF, maxW: W - 22 * u });
    rect(ctx, 6 * u, 14.2 * u + dy, W - 12 * u, 0.3 * u, p.accent);
    poly(ctx, [[W / 2, 13.1 * u + dy], [W / 2 + 1.2 * u, 14.35 * u + dy], [W / 2, 15.6 * u + dy], [W / 2 - 1.2 * u, 14.35 * u + dy]], p.accent);
    photo(ctx, a.photo, 7.5 * u, 19 * u, 17 * u, 23 * u, { shape: "oval", ring: 0.5 * u, ringColor: p.primary, pal: p });
    text(ctx, d.name, 29 * u, 21.6 * u, { size: 4 * u, weight: 700, color: p.ink, family: SERIF, maxW: W - 35 * u });
    text(ctx, d.classRole, 29 * u, 25.8 * u, { size: 2.7 * u, style: "italic", weight: 400, color: p.primary, family: SERIF, maxW: W - 35 * u });
    rows(ctx, d, 29 * u, 30.4 * u, u, { colW: 24, maxRows: 2, label: p.secondary, value: p.ink, family: SERIF });
    text(ctx, d.title, W / 2, H - 5.2 * u, { size: 2.1 * u, weight: 700, color: p.primary, family: SERIF, align: "center", spacing: 0.45 * u, maxW: W - 14 * u });
  },
  campus(ctx, W, H, u, t, d, a) {
    const p = t.palette;
    rect(ctx, 0, 0, W, H, WHITE);
    logo(ctx, a.logo, W * 0.62 - 19 * u, H * 0.52 - 19 * u, 38 * u, { pal: p, schoolName: d.schoolName, alpha: 0.07 });
    rect(ctx, 0, 0, W, 2 * u, p.primary);
    rect(ctx, 0, 2 * u, W, 0.5 * u, p.accent);
    logo(ctx, a.logo, 4 * u, 4.6 * u, 9 * u, { pal: p, schoolName: d.schoolName });
    const dy = heading(ctx, d.schoolName, 15 * u, 8.6 * u, { size: 3.6 * u, color: p.primary, maxW: W - 19 * u });
    text(ctx, d.motto, 15 * u, 12 * u + dy, { size: 1.9 * u, style: "italic", color: p.ink, alpha: 0.65, maxW: W - 19 * u });
    photo(ctx, a.photo, 4 * u, 16.2 * u, 20 * u, 25 * u, { r: 0.8 * u, ring: 0.4 * u, ringColor: p.primary, pal: p });
    text(ctx, d.name, 28 * u, 20.8 * u, { size: 4.1 * u, weight: 800, color: p.ink, maxW: W - 32 * u });
    text(ctx, d.classRole, 28 * u, 25 * u, { size: 2.7 * u, weight: 700, color: p.primary, maxW: W - 32 * u });
    rows(ctx, d, 28 * u, 29.6 * u, u, { colW: 26, maxRows: 2, label: p.primary, value: p.ink });
    const fy = H - 7 * u;
    patterned(ctx, box(ctx, 0, fy, W, 7 * u), [0, fy, W, 7 * u], p.primary, t, u);
    text(ctx, d.title, 4 * u, H - 2.5 * u, { size: 2.4 * u, weight: 800, color: p.on, spacing: 0.45 * u, maxW: W - 42 * u });
    if (encode128(d.number).length) {
      fillRound(ctx, W - 34 * u, fy + 0.9 * u, 30.5 * u, 5.2 * u, 0.6 * u, WHITE);
      barcode(ctx, d, W - 33 * u, fy + 1.5 * u, 28.5 * u, 4 * u, u, "#000");
    }
  },
  portrait(ctx, W, H, u, t, d, a) {
    const p = t.palette;
    rect(ctx, 0, 0, W, H, WHITE);
    const hH = 21 * u;
    patterned(ctx, box(ctx, 0, 0, W, hH), [0, 0, W, hH], p.primary, t, u);
    logo(ctx, a.logo, W / 2 - 4.5 * u, 1.8 * u, 9 * u, { disc: true, pal: p, schoolName: d.schoolName });
    const dy = heading(ctx, d.schoolName, W / 2, 15 * u, { size: 3.3 * u, color: p.on, align: "center", maxW: W - 6 * u, lift: 1.3 * u });
    text(ctx, d.motto, W / 2, 18.4 * u + dy, { size: 1.7 * u, style: "italic", color: p.on, alpha: 0.82, align: "center", maxW: W - 6 * u });
    rect(ctx, 0, hH, W, 5 * u, p.accent);
    text(ctx, d.title, W / 2, hH + 3.5 * u, { size: 2.15 * u, weight: 800, color: textOn(p.accent), align: "center", spacing: 0.35 * u, maxW: W - 6 * u });
    photo(ctx, a.photo, (W - 25 * u) / 2, 29.5 * u, 25 * u, 30 * u, { r: 1.2 * u, ring: 0.5 * u, ringColor: p.primary, pal: p });
    text(ctx, d.name, W / 2, 65 * u, { size: 4 * u, weight: 800, color: p.ink, align: "center", maxW: W - 6 * u });
    text(ctx, d.classRole, W / 2, 69.2 * u, { size: 2.7 * u, weight: 700, color: p.primary, align: "center", maxW: W - 6 * u });
    rows(ctx, d, 4.5 * u, 73.8 * u, u, { colW: 23, maxRows: 2, label: p.primary, value: p.ink, valueSize: 2.3 });
    rect(ctx, 0, H - 2.4 * u, W, 2.4 * u, p.primary);
  },
  arc(ctx, W, H, u, t, d, a) {
    const p = t.palette;
    rect(ctx, 0, 0, W, H, WHITE);
    const arcPath = () => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, 23 * u); ctx.quadraticCurveTo(W / 2, 37 * u, 0, 23 * u); ctx.closePath(); };
    patterned(ctx, arcPath, [0, 0, W, 31 * u], p.primary, t, u);
    ctx.save(); ctx.strokeStyle = p.accent; ctx.lineWidth = 0.8 * u; ctx.beginPath(); ctx.moveTo(0, 24.6 * u); ctx.quadraticCurveTo(W / 2, 38.6 * u, W, 24.6 * u); ctx.stroke(); ctx.restore();
    logo(ctx, a.logo, W / 2 - 4.5 * u, 2.4 * u, 9 * u, { disc: true, pal: p, schoolName: d.schoolName });
    const dy = heading(ctx, d.schoolName, W / 2, 15 * u, { size: 3 * u, color: p.on, align: "center", maxW: W - 6 * u });
    text(ctx, d.motto, W / 2, 18.2 * u + dy, { size: 1.6 * u, style: "italic", color: p.on, alpha: 0.82, align: "center", maxW: W - 8 * u });
    const r = 10.6 * u, cx = W / 2, cy = 35.2 * u;
    ctx.save(); ctx.fillStyle = p.accent; ctx.beginPath(); ctx.arc(cx, cy, r + 1.5 * u, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    photo(ctx, a.photo, cx - r, cy - r, r * 2, r * 2, { shape: "circle", ring: 0.8 * u, ringColor: WHITE, pal: p });
    text(ctx, d.title, W / 2, 52 * u, { size: 1.85 * u, weight: 800, color: p.primary, align: "center", spacing: 0.4 * u, maxW: W - 6 * u });
    text(ctx, d.name, W / 2, 57.4 * u, { size: 4 * u, weight: 800, color: p.ink, align: "center", maxW: W - 6 * u });
    text(ctx, d.classRole, W / 2, 61.6 * u, { size: 2.6 * u, weight: 700, color: p.secondary, align: "center", maxW: W - 6 * u });
    rows(ctx, d, 4.5 * u, 66.4 * u, u, { colW: 23, maxRows: 2, label: p.primary, value: p.ink, valueSize: 2.3 });
    const wave = () => { ctx.beginPath(); ctx.moveTo(0, H - 6 * u); ctx.bezierCurveTo(W * 0.3, H - 9.5 * u, W * 0.6, H - 2.5 * u, W, H - 7 * u); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); };
    patterned(ctx, wave, [0, H - 10 * u, W, 10 * u], p.secondary, t, u);
  },
  badge(ctx, W, H, u, t, d, a) {
    const p = t.palette;
    rect(ctx, 0, 0, W, H, WHITE);
    patterned(ctx, box(ctx, 0, 0, W, 40 * u), [0, 0, W, 40 * u], p.primary, t, u);
    fillRound(ctx, W / 2 - 6 * u, 2.4 * u, 12 * u, 2.2 * u, 1.1 * u, p.soft);
    logo(ctx, a.logo, 3.5 * u, 6.6 * u, 7.5 * u, { disc: true, pal: p, schoolName: d.schoolName });
    const dy = heading(ctx, d.schoolName, 12.6 * u, 9.8 * u, { size: 2.8 * u, color: p.on, maxW: W - 15.5 * u });
    text(ctx, d.motto, 12.6 * u, 12.7 * u + dy, { size: 1.55 * u, style: "italic", color: p.on, alpha: 0.82, maxW: W - 15.5 * u });
    photo(ctx, a.photo, (W - 27 * u) / 2, 16.5 * u, 27 * u, 31 * u, { r: 2 * u, ring: 1 * u, ringColor: WHITE, pal: p });
    text(ctx, d.name, W / 2, 55 * u, { size: 4 * u, weight: 800, color: p.ink, align: "center", maxW: W - 6 * u });
    if (d.classRole) {
      ctx.save(); setFont(ctx, 700, 2.3 * u); setSpacing(ctx, 0);
      const tw = Math.min(ctx.measureText(d.classRole).width + 5 * u, W - 8 * u); ctx.restore();
      fillRound(ctx, (W - tw) / 2, 57.6 * u, tw, 4.6 * u, 2.3 * u, p.accent);
      text(ctx, d.classRole, W / 2, 60.75 * u, { size: 2.3 * u, weight: 700, color: textOn(p.accent), align: "center", maxW: tw - 3 * u });
    }
    rows(ctx, d, 4.5 * u, 67 * u, u, { colW: 23, maxRows: 2, label: p.primary, value: p.ink, valueSize: 2.3 });
    text(ctx, d.title, W / 2, H - 3.4 * u, { size: 1.95 * u, weight: 800, color: p.primary, align: "center", spacing: 0.4 * u, maxW: W - 6 * u });
  },
  tower(ctx, W, H, u, t, d, a) {
    const p = t.palette;
    rect(ctx, 0, 0, W, H, WHITE);
    const cw = 14 * u;
    patterned(ctx, box(ctx, 0, 0, cw, H), [0, 0, cw, H], p.primary, t, u);
    rect(ctx, cw, 0, 1 * u, H, p.accent);
    logo(ctx, a.logo, 2 * u, 3 * u, 10 * u, { disc: true, pal: p, schoolName: d.schoolName });
    ctx.save(); ctx.translate(cw / 2 + 1 * u, H - 4 * u); ctx.rotate(-Math.PI / 2);
    text(ctx, d.title, 0, 0, { size: 2.5 * u, weight: 800, color: textOn(p.primary) === WHITE ? p.accent : p.ink, spacing: 0.5 * u, maxW: H - 20 * u });
    ctx.restore();
    const dy = heading(ctx, d.schoolName, 18 * u, 7.4 * u, { size: 3 * u, color: p.primary, maxW: W - 21 * u });
    text(ctx, d.motto, 18 * u, 10.5 * u + dy, { size: 1.6 * u, style: "italic", color: p.ink, alpha: 0.7, maxW: W - 21 * u });
    photo(ctx, a.photo, 18 * u, 13.8 * u, W - 22 * u, 37 * u, { r: 1.2 * u, pal: p });
    text(ctx, d.name, 18 * u, 57.4 * u, { size: 3.6 * u, weight: 800, color: p.ink, maxW: W - 21 * u });
    text(ctx, d.classRole, 18 * u, 61.5 * u, { size: 2.5 * u, weight: 700, color: p.primary, maxW: W - 21 * u });
    rows(ctx, d, 18 * u, 65.8 * u, u, { colW: 17.5, maxRows: 2, label: p.primary, value: p.ink, valueSize: 2.15 });
    barcode(ctx, d, 18 * u, H - 7 * u, W - 22 * u, 4.2 * u, u, p.ink);
  },
};

/* ------------------------------------------------------------------ backs */
function qr(ctx, value, x, y, size, dark = "#000") {
  rect(ctx, x, y, size, size, WHITE);
  if (!value) return false;
  let q;
  try { q = QRCode.create(value, { errorCorrectionLevel: "M" }); } catch { return false; }
  const n = q.modules.size;
  const cell = size / n;
  ctx.save();
  ctx.fillStyle = dark;
  for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) if (q.modules.get(r, c)) ctx.fillRect(x + c * cell, y + r * cell, cell + 0.4, cell + 0.4);
  ctx.restore();
  return true;
}
function qrMissing(ctx, x, y, size, u, p) {
  fillRound(ctx, x, y, size, size, 1 * u, p.soft);
  paragraph(ctx, "The QR code is added when the card is printed.", x + size / 2, y + size / 2 - 1 * u, { size: 1.7 * u, lineH: 2.3 * u, maxW: size - 3 * u, maxLines: 3, color: p.ink, align: "center" });
}
const contactLines = (d) => [d.address, d.phone ? `Tel: ${d.phone}` : "", d.email, d.website].filter(Boolean);

function signature(ctx, d, a, x, y, w, u, p, align = "left") {
  if (a.signature) drawContain(ctx, a.signature, align === "center" ? x - w / 2 : x, y, w, 6.6 * u);
  const lx = align === "center" ? x - w / 2 : x;
  rect(ctx, lx, y + 7.2 * u, w, 0.25 * u, p.ink);
  text(ctx, d.signatoryName || "", align === "center" ? x : x, y + 9.7 * u, { size: 1.85 * u, weight: 700, color: p.ink, align, maxW: w });
  text(ctx, d.signatoryTitle || "Principal", align === "center" ? x : x, y + 12 * u, { size: 1.65 * u, color: p.ink, alpha: 0.75, align, maxW: w });
}

function backLandscape(ctx, W, H, u, t, d, a) {
  const p = t.palette;
  rect(ctx, 0, 0, W, H, WHITE);
  patterned(ctx, box(ctx, 0, 0, W, 9 * u), [0, 0, W, 9 * u], p.primary, t, u);
  logo(ctx, a.logo, 3 * u, 1.2 * u, 6.6 * u, { disc: true, pal: p, schoolName: d.schoolName });
  heading(ctx, d.schoolName, 11 * u, 5.9 * u, { size: 2.9 * u, color: p.on, maxW: W - 15 * u });
  const qs = 24 * u, qx = 4 * u, qy = 12 * u;
  if (!qr(ctx, d.verifyUrl, qx, qy, qs, "#000")) qrMissing(ctx, qx, qy, qs, u, p);
  text(ctx, "Scan to check this card", qx + qs / 2, qy + qs + 3 * u, { size: 1.65 * u, color: p.ink, align: "center", maxW: qs + 2 * u });
  text(ctx, d.code || "", qx + qs / 2, qy + qs + 5.8 * u, { size: 1.9 * u, weight: 700, color: p.primary, family: MONO, align: "center", maxW: qs + 2 * u });
  if (encode128(d.number).length) barcode(ctx, d, qx, H - 9.4 * u, qs, 4.2 * u, u, "#000");
  const x = 31 * u, w = W - 35 * u;
  text(ctx, "IF FOUND, PLEASE RETURN TO", x, 14 * u, { size: 1.75 * u, weight: 800, color: p.primary, spacing: 0.2 * u, maxW: w });
  const n = paragraph(ctx, d.returnText, x, 17.2 * u, { size: 2.05 * u, lineH: 2.75 * u, maxW: w, maxLines: 3, color: p.ink });
  let cy = 17.2 * u + n * 2.75 * u + 1.4 * u;
  for (const line of contactLines(d).slice(0, 4)) {
    if (cy > H - 18.5 * u) break;
    text(ctx, line, x, cy, { size: 1.9 * u, weight: 600, color: p.ink, maxW: w });
    cy += 2.65 * u;
  }
  signature(ctx, d, a, x, H - 17.2 * u, 25 * u, u, p);
  text(ctx, d.serial ? `Card No. ${d.serial}` : "", W - 4 * u, H - 7.5 * u, { size: 1.75 * u, weight: 700, color: p.ink, align: "right", maxW: 20 * u });
  text(ctx, d.expiresOn ? `Valid until ${fmtExpiry(d.expiresOn)}` : "", W - 4 * u, H - 5.2 * u, { size: 1.65 * u, color: p.ink, align: "right", maxW: 22 * u });
  rect(ctx, 0, H - 1.6 * u, W, 1.6 * u, p.accent);
}

function backPortrait(ctx, W, H, u, t, d, a) {
  const p = t.palette;
  rect(ctx, 0, 0, W, H, WHITE);
  patterned(ctx, box(ctx, 0, 0, W, 10 * u), [0, 0, W, 10 * u], p.primary, t, u);
  logo(ctx, a.logo, 3 * u, 1.5 * u, 7 * u, { disc: true, pal: p, schoolName: d.schoolName });
  heading(ctx, d.schoolName, 11.5 * u, 6.4 * u, { size: 2.6 * u, color: p.on, maxW: W - 14 * u });
  const qs = 26 * u, qx = (W - qs) / 2, qy = 12.8 * u;
  if (!qr(ctx, d.verifyUrl, qx, qy, qs, "#000")) qrMissing(ctx, qx, qy, qs, u, p);
  text(ctx, "Scan to check this card", W / 2, qy + qs + 2.8 * u, { size: 1.65 * u, color: p.ink, align: "center", maxW: W - 6 * u });
  text(ctx, d.code || "", W / 2, qy + qs + 5.6 * u, { size: 1.9 * u, weight: 700, color: p.primary, family: MONO, align: "center", maxW: W - 6 * u });
  text(ctx, "IF FOUND, PLEASE RETURN TO", W / 2, 49.2 * u, { size: 1.7 * u, weight: 800, color: p.primary, align: "center", spacing: 0.2 * u, maxW: W - 6 * u });
  const n = paragraph(ctx, d.returnText, W / 2, 52.2 * u, { size: 1.95 * u, lineH: 2.6 * u, maxW: W - 8 * u, maxLines: 3, color: p.ink, align: "center" });
  let cy = 52.2 * u + n * 2.6 * u + 1 * u;
  for (const line of contactLines(d).slice(0, 3)) {
    if (cy > 66 * u) break;
    text(ctx, line, W / 2, cy, { size: 1.8 * u, weight: 600, color: p.ink, align: "center", maxW: W - 6 * u });
    cy += 2.5 * u;
  }
  signature(ctx, d, a, W / 2, 67.4 * u, 26 * u, u, p, "center");
  const tail = [d.serial ? `Card No. ${d.serial}` : "", d.expiresOn ? `Valid until ${fmtExpiry(d.expiresOn)}` : ""].filter(Boolean).join("  ·  ");
  text(ctx, tail, W / 2, H - 2.9 * u, { size: 1.6 * u, weight: 600, color: p.ink, align: "center", maxW: W - 6 * u });
  rect(ctx, 0, H - 1.4 * u, W, 1.4 * u, p.accent);
}

/* ------------------------------------------------------------------ public */
export function drawCardSide(ctx, side, tpl, data, assets, u) {
  const { w, h } = sizeOf(tpl);
  const W = w * u, H = h * u;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  const a = assets || {};
  if (side === "back") (tpl.orientation === "P" ? backPortrait : backLandscape)(ctx, W, H, u, tpl, data, a);
  else (FRONTS[tpl.layout] || FRONTS.classic)(ctx, W, H, u, tpl, data, a);
  ctx.restore();
}

/* A new canvas with one side drawn at `pxPerMm` (12 ≈ 305 dpi for printing). */
export function renderCardSide(side, tpl, data, assets, pxPerMm = 6) {
  const { w, h } = sizeOf(tpl);
  const c = document.createElement("canvas");
  c.width = Math.round(w * pxPerMm);
  c.height = Math.round(h * pxPerMm);
  const ctx = c.getContext("2d");
  drawCardSide(ctx, side, tpl, data, assets, pxPerMm);
  return c;
}

export const LAYOUT_KEYS = Object.keys(FRONTS);
