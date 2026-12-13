/* =========================================================================
   ID CARD RENDERER (update 95). Draws the front or the back of a card on a <canvas> at any resolution:
   small for the design gallery, ~300 dpi for the PDF. Every size is in millimetres times `u` (pixels per mm),
   so the same drawing serves the preview, the PVC card printer and the A4 sheets.

   data:   { type, title, schoolName, motto, name, number, numberLabel, classRole, classLabel, extra, extraLabel,
             gender, residence, expiresOn, serial, code, verifyUrl, address, phone, email, website, returnText,
             signatoryName, signatoryTitle }
   assets: { photo, logo, signature, stamp, background }  images (HTMLImageElement / canvas) or null
   The back carries the QR code that opens the online check (/verify/doc/:school/:code) and the barcode.
   update 98: every card is printed with security features, each switchable in the settings (data.security):
     guilloche  fine interlaced line-work and a rosette under the details (hard to copy or scan cleanly)
     microtext  the school name and the card number in 0.8 mm letters around the photo and along the back
     hologram   a rainbow seal over the corner of the photo (a swapped photo breaks it)
     ghost      a small faded, line-screened second copy of the photo on the back
     watermark  the school logo, very faint, behind the details
     stamp      the school stamp (School settings) pressed over the signature on the back
   and an optional background picture (data.background + assets.background) under the design, washed so the
   text stays clear and showing faintly through the coloured bands. Six more layouts (passport with a
   machine-readable zone, aurora, prestige, horizon, spotlight, vertex): 18 layouts, 180 designs.
========================================================================= */
import QRCode from "qrcode";
import { drawBarcode, encode128 } from "./code128";
import { sizeOf } from "./templates";
import { initialsOf, toHex, shade, mix, rgba, microString, mrzLines, finishOf } from "./cardSecurity";

export { shade, mix, microString, mrzCheck, mrzLines, finishOf } from "./cardSecurity";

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

/* ------------------------------------------------------------------ update 98: colour and the drawing context */
/* What the current drawing needs beyond its layout (security switches, background, the photo's place). Set by
   drawCardSide for the one side being drawn; drawing is synchronous, so one module value is safe. */
let FX = null;
const lumRgb = ([r, g, b]) => lum(toHex([r, g, b]));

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

/* The outline of a photo: rect (rounded), circle / oval (an ellipse in the box) or hex (pointy-top hexagon). */
function shapePath(ctx, shape, x, y, w, h, r = 0) {
  if (shape === "circle" || shape === "oval") { ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); return; }
  if (shape === "hex") {
    const cx = x + w / 2, cy = y + h / 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const an = -Math.PI / 2 + (i * Math.PI) / 3;
      const px = cx + (Math.cos(an) * (w / 2)) / 0.8660254, py = cy + (Math.sin(an) * h) / 2;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath();
    return;
  }
  roundRectPath(ctx, x, y, w, h, r);
}

/* Photo in a rounded box, a circle, an oval or a hexagon, with an optional ring and a soft shadow (update 98).
   The main photo's place is remembered so the microtext and the hologram seal can go round it. */
function photo(ctx, img, x, y, w, h, { r = 0, shape = "rect", ring = 0, ringColor = WHITE, pal, record = true, shadow = true }) {
  const u = FX ? FX.u : 4;
  ctx.save();
  if (shadow) {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.24)"; ctx.shadowBlur = 1.5 * u; ctx.shadowOffsetY = 0.45 * u;
    ctx.fillStyle = ring > 0 ? ringColor : WHITE;
    shapePath(ctx, shape, x - ring, y - ring, w + ring * 2, h + ring * 2, r + ring);
    ctx.fill();
    ctx.restore();
  }
  if (ring > 0) {
    ctx.fillStyle = ringColor;
    shapePath(ctx, shape, x - ring, y - ring, w + ring * 2, h + ring * 2, r + ring);
    ctx.fill();
  }
  shapePath(ctx, shape, x, y, w, h, r);
  ctx.clip();
  if (img) { rect(ctx, x, y, w, h, WHITE); drawCover(ctx, img, x, y, w, h); } else silhouette(ctx, x, y, w, h, pal);
  ctx.restore();
  if (record && FX) FX.photoRect = { x, y, w, h, shape, ring };
}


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
    case "guilloche": { // update 98: two families of interlaced waves, like bank-note line-work
      ctx.lineWidth = 0.22 * u;
      for (let fam = 0; fam < 2; fam += 1) {
        for (let yy = y - 2 * u; yy < y2 + 2 * u; yy += 1.8 * u) {
          ctx.beginPath();
          for (let xx = x - u, i = 0; xx <= x2 + u; xx += 0.6 * u, i += 1) {
            const py = yy + Math.sin((xx - x) / (2.2 * u) + fam * Math.PI + yy / (3 * u)) * 1.1 * u;
            if (i) ctx.lineTo(xx, py); else ctx.moveTo(xx, py);
          }
          ctx.stroke();
        }
      }
      break;
    }
    case "weave": { // update 98: basket weave
      const sq = 3 * u;
      ctx.lineWidth = 0.25 * u;
      for (let yy = y, row = 0; yy < y2; yy += sq, row += 1) {
        for (let xx = x, col = 0; xx < x2; xx += sq, col += 1) {
          const across = (row + col) % 2 === 0;
          for (let k = 1; k <= 3; k += 1) {
            const o = (k * sq) / 4;
            ctx.beginPath();
            if (across) { ctx.moveTo(xx, yy + o); ctx.lineTo(xx + sq, yy + o); } else { ctx.moveTo(xx + o, yy); ctx.lineTo(xx + o, yy + sq); }
            ctx.stroke();
          }
        }
      }
      break;
    }
    default: break;
  }
  ctx.restore();
}

/* Fills a shape (a path-making function) with a colour and the template's pattern on top. */
/* update 98: a band is a gradient (lighter top-left, deeper bottom-right) with the background picture showing
   faintly through it, the pattern, and a soft sheen. */
function bandFill(ctx, color, [x, y, w, h]) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, shade(color, 0.14));
  g.addColorStop(0.55, color);
  g.addColorStop(1, shade(color, -0.24));
  return g;
}
function sheen(ctx, [x, y, w, h]) {
  const r = Math.max(w, h) * 0.75;
  const g = ctx.createRadialGradient(x + w * 0.12, y, 0, x + w * 0.12, y, r);
  g.addColorStop(0, "rgba(255,255,255,0.16)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.save(); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); ctx.restore();
}
/* The background picture through a coloured band (soft-light keeps the band's colour and darkness). */
function bgTexture(ctx) {
  if (!FX || !FX.bg) return;
  ctx.save();
  ctx.globalCompositeOperation = "soft-light";
  ctx.globalAlpha = Math.min(0.6, (FX.bgStrength / 100) * 1.3);
  drawCover(ctx, FX.bg, 0, 0, FX.W, FX.H);
  ctx.restore();
}
function patterned(ctx, makePath, bbox, color, tpl, u, { patColor, alpha = 0.13 } = {}) {
  ctx.save();
  makePath();
  ctx.fillStyle = bandFill(ctx, color, bbox);
  ctx.fill();
  ctx.clip();
  bgTexture(ctx);
  drawPattern(ctx, tpl.pattern.key, bbox[0], bbox[1], bbox[2], bbox[3], patColor || tpl.palette.on, alpha, u);
  sheen(ctx, bbox);
  ctx.restore();
}

/* ------------------------------------------------------------------ update 98: security printing */
/* A rosette of overlapping petal curves and a spirograph centre (stroke style / alpha set by the caller). */
function rosette(ctx, cx, cy, R) {
  for (let k = 0; k < 6; k += 1) {
    ctx.beginPath();
    for (let i = 0; i <= 720; i += 1) {
      const th = (i / 720) * Math.PI * 2;
      const r = R * (0.7 + 0.2 * Math.sin(14 * th + k * 0.52) + 0.08 * Math.cos(5 * th - k * 1.1));
      const px = cx + r * Math.cos(th), py = cy + r * Math.sin(th);
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.stroke();
  }
  const A = R * 0.38, B = R * 0.038, D = R * 0.16; // (A + B) / B = 11 -> the curve closes after one turn
  ctx.beginPath();
  for (let i = 0; i <= 1440; i += 1) {
    const th = (i / 1440) * Math.PI * 2;
    const px = cx + (A + B) * Math.cos(th) - D * Math.cos(((A + B) / B) * th);
    const py = cy + (A + B) * Math.sin(th) - D * Math.sin(((A + B) / B) * th);
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.stroke();
}
/* Interlaced waves over the whole side and a rosette behind the details. */
function guillocheField(ctx, W, H, u, color, dark) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.6, 0.11 * u);
  ctx.globalAlpha = dark ? 0.14 : 0.1;
  for (let fam = 0; fam < 2; fam += 1) {
    for (let y0 = -3 * u; y0 < H + 3 * u; y0 += 2.4 * u) {
      ctx.beginPath();
      for (let x = -u, i = 0; x <= W + u; x += 0.7 * u, i += 1) {
        const t = x / u;
        const y = y0 + Math.sin(t / 3.4 + y0 / (5 * u) + fam * Math.PI) * (0.8 + 0.35 * Math.sin(t / 13 + fam * 1.7)) * u;
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
  }
  ctx.globalAlpha = dark ? 0.2 : 0.15;
  const portrait = H > W;
  rosette(ctx, portrait ? W / 2 : W * 0.66, portrait ? H * 0.62 : H * 0.56, Math.min(W, H) * 0.36);
  ctx.restore();
}
function watermark(ctx, W, H, dark) {
  const portrait = H > W;
  const s = Math.min(W, H) * 0.62;
  const cx = portrait ? W / 2 : W * 0.66, cy = portrait ? H * 0.62 : H * 0.56;
  logo(ctx, FX.a.logo, cx - s / 2, cy - s / 2, s, { pal: FX.t.palette, schoolName: FX.d.schoolName, alpha: dark ? 0.09 : 0.06 });
}
/* The card's ground: a soft gradient (or `paint`), the background picture under a wash of that ground (so text
   stays clear), the guilloche and the watermark. `clip` limits it to a shape. */
function surface(ctx, W, H, base, { paint, clip } = {}) {
  const f = FX, p = f.t.palette, u = f.u;
  ctx.save();
  if (clip) { clip(); ctx.clip(); }
  let fill = paint ? paint(ctx) : null;
  if (!fill) {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, base);
    g.addColorStop(0.5, base === WHITE ? WHITE : base);
    g.addColorStop(1, base === WHITE ? p.soft : shade(base, -0.05));
    fill = g;
  }
  ctx.fillStyle = fill; ctx.fillRect(0, 0, W, H);
  if (f.bg) {
    drawCover(ctx, f.bg, 0, 0, W, H);
    ctx.globalAlpha = 1 - f.bgStrength / 100;
    ctx.fillStyle = fill; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
  const dark = textOn(base) === WHITE;
  if (f.sec.guilloche) guillocheField(ctx, W, H, u, dark ? p.accent : p.primary, dark);
  if (f.sec.watermark && !f.noWatermark) watermark(ctx, W, H, dark);
  ctx.restore();
}
function glow(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(1, rgba(color, 0));
  ctx.save(); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}

/* Repeated 0.8 mm text from (x, y) along `angle` for `len` px; the letters stand on the line (their tops
   point to the left of the direction of travel). */
function microText(ctx, str, x, y, len, color, u, angle = 0) {
  if (!(len > 0)) return;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle);
  ctx.beginPath(); ctx.rect(0, -1.1 * u, len, 1.5 * u); ctx.clip();
  ctx.fillStyle = color; ctx.globalAlpha = 0.92;
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  setFont(ctx, 700, 0.78 * u); setSpacing(ctx, 0.02 * u);
  const one = ctx.measureText(str).width || 1;
  ctx.fillText(str.repeat(Math.ceil(len / one) + 1), 0, 0);
  ctx.restore();
}
/* Reads the pixels already drawn round a box once, so microtext can pick dark or white ink for what is under it. */
function sampler(ctx, x, y, w, h) {
  try {
    const m = ctx.getTransform ? ctx.getTransform() : { a: 1, d: 1, e: 0, f: 0 };
    const X = Math.max(0, Math.floor(m.a * x + m.e)), Y = Math.max(0, Math.floor(m.d * y + m.f));
    const Wd = Math.min(ctx.canvas.width - X, Math.ceil(w * m.a)), Hd = Math.min(ctx.canvas.height - Y, Math.ceil(h * m.d));
    if (Wd <= 0 || Hd <= 0) return () => null;
    const img = ctx.getImageData(X, Y, Wd, Hd).data;
    return (px, py) => {
      const ix = Math.floor(m.a * px + m.e) - X, iy = Math.floor(m.d * py + m.f) - Y;
      if (ix < 0 || iy < 0 || ix >= Wd || iy >= Hd) return null;
      const o = (iy * Wd + ix) * 4;
      return [img[o], img[o + 1], img[o + 2]];
    };
  } catch { return () => null; }
}
function inkFor(samples, p) {
  const ok = samples.filter(Boolean);
  if (!ok.length) return shade(p.primary, -0.15);
  const L = ok.reduce((t, c) => t + lumRgb(c), 0) / ok.length;
  return L > 0.42 ? shade(p.primary, -0.15) : WHITE;
}
/* Microtext round the main photo (each side in the ink that shows on what is behind it). */
function photoMicro(ctx, pr) {
  const { x, y, w, h, shape, ring } = pr;
  const u = FX.u, p = FX.t.palette, str = FX.micro;
  const g = ring + 0.32 * u;
  const S = sampler(ctx, x - g - 1.5 * u, y - g - 1.5 * u, w + 2 * g + 3 * u, h + 2 * g + 3 * u);
  if (shape === "rect") {
    const o = g + 0.3 * u;
    const at = (pts) => inkFor(pts.map(([a, b]) => S(a, b)), p);
    microText(ctx, str, x - g, y - g, w + 2 * g, at([[x + w * 0.2, y - o], [x + w / 2, y - o], [x + w * 0.8, y - o]]), u, 0);
    microText(ctx, str, x + w + g, y - g, h + 2 * g, at([[x + w + o, y + h * 0.2], [x + w + o, y + h / 2], [x + w + o, y + h * 0.8]]), u, Math.PI / 2);
    microText(ctx, str, x + w + g, y + h + g, w + 2 * g, at([[x + w * 0.2, y + h + o], [x + w / 2, y + h + o], [x + w * 0.8, y + h + o]]), u, Math.PI);
    microText(ctx, str, x - g, y + h + g, h + 2 * g, at([[x - o, y + h * 0.2], [x - o, y + h / 2], [x - o, y + h * 0.8]]), u, -Math.PI / 2);
    return;
  }
  const cx = x + w / 2, cy = y + h / 2;
  if (shape === "hex") { // along the six edges, just outside
    const rin = w / 2 + g, R = rin / 0.8660254;
    const pts = Array.from({ length: 6 }, (_, i) => -Math.PI / 2 + (i * Math.PI) / 3);
    const ink = inkFor(pts.map((an) => S(cx + Math.cos(an + Math.PI / 6) * (rin + 0.3 * u), cy + Math.sin(an + Math.PI / 6) * (rin + 0.3 * u))), p);
    pts.forEach((an, i) => {
      const bn = pts[(i + 1) % 6];
      const ax = cx + Math.cos(an) * R, ay = cy + Math.sin(an) * R, bx = cx + Math.cos(bn) * R, by = cy + Math.sin(bn) * R;
      microText(ctx, str, ax, ay, Math.hypot(bx - ax, by - ay), ink, u, Math.atan2(by - ay, bx - ax));
    });
    return;
  }
  // circle / oval: letter by letter round the ellipse, standing outward
  const rx = w / 2 + g, ry = h / 2 + g;
  const ink = inkFor(Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4).map((an) => S(cx + Math.cos(an) * (rx + 0.3 * u), cy + Math.sin(an) * (ry + 0.3 * u))), p);
  ctx.save();
  ctx.fillStyle = ink; ctx.globalAlpha = 0.92; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  setFont(ctx, 700, 0.78 * u); setSpacing(ctx, 0);
  const rAvg = (rx + ry) / 2;
  let an = -Math.PI / 2, i = 0;
  const end = an + Math.PI * 2 - 0.02;
  while (an < end && i < 2000) {
    const ch = str[i % str.length];
    const cw = ctx.measureText(ch).width + 0.02 * u;
    const da = cw / rAvg;
    const mid = an + da / 2;
    ctx.save();
    ctx.translate(cx + Math.cos(mid) * rx, cy + Math.sin(mid) * ry);
    ctx.rotate(mid + Math.PI / 2);
    ctx.fillText(ch, -cw / 2, 0);
    ctx.restore();
    an += da; i += 1;
  }
  ctx.restore();
}
/* A rainbow "hologram" seal: colour wheel, a shine, fine rings and spokes, a star, a ring of tiny text. */
function holoSeal(ctx, cx, cy, r, u) {
  ctx.save();
  let g;
  if (typeof ctx.createConicGradient === "function") g = ctx.createConicGradient(0.7, cx, cy);
  else g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  ["#ff8ad8", "#ffd36e", "#a8f0a0", "#6fd6ff", "#9b8cff", "#ff8ad8"].forEach((c, i, l) => g.addColorStop(i / (l.length - 1), c));
  ctx.globalAlpha = 0.62;
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  const sh = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  sh.addColorStop(0, "rgba(255,255,255,0)"); sh.addColorStop(0.42, "rgba(255,255,255,0.85)"); sh.addColorStop(0.58, "rgba(255,255,255,0)");
  ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = WHITE; ctx.lineWidth = Math.max(0.5, 0.1 * u);
  for (const k of [0.95, 0.66, 0.36]) { ctx.beginPath(); ctx.arc(cx, cy, r * k, 0, Math.PI * 2); ctx.stroke(); }
  for (let i = 0; i < 40; i += 1) {
    const an = (i / 40) * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(an) * r * 0.36, cy + Math.sin(an) * r * 0.36); ctx.lineTo(cx + Math.cos(an) * r * 0.66, cy + Math.sin(an) * r * 0.66); ctx.stroke();
  }
  ctx.fillStyle = WHITE; ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const an = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.14 : r * 0.32;
    if (i) ctx.lineTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr); else ctx.moveTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr);
  }
  ctx.closePath(); ctx.fill();
  setFont(ctx, 800, Math.max(1, r * 0.17)); setSpacing(ctx, 0); ctx.textBaseline = "middle"; ctx.textAlign = "center";
  const ring = "VALID \u2022 SECURE \u2022 VERIFIED \u2022 ";
  let an = -Math.PI / 2;
  for (const ch of ring) {
    const da = (ctx.measureText(ch).width + r * 0.03) / (r * 0.81);
    ctx.save(); ctx.translate(cx + Math.cos(an + da / 2) * r * 0.81, cy + Math.sin(an + da / 2) * r * 0.81); ctx.rotate(an + da / 2 + Math.PI / 2); ctx.fillText(ch, 0, 0); ctx.restore();
    an += da;
    if (an > Math.PI * 1.5 - 0.05) break;
  }
  ctx.restore();
}
/* Where the seal sits on the photo: the lower right corner (on the edge for round and hexagon photos). */
function sealPoint({ x, y, w, h, shape }, u) {
  if (shape === "circle" || shape === "oval") return [x + w / 2 + (w / 2) * 0.72, y + h / 2 + (h / 2) * 0.72];
  if (shape === "hex") return [x + w, y + h * 0.75];
  return [x + w - 0.9 * u, y + h - 1.2 * u];
}
/* The small faded copy of the photo: grey, see-through and line-screened. */
function ghostPhoto(ctx, img, x, y, w, h, p, u) {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 0.6 * u); ctx.clip();
  ctx.globalAlpha = 0.36;
  if (img) {
    if ("filter" in ctx) ctx.filter = "grayscale(1) contrast(1.15)";
    drawCover(ctx, img, x, y, w, h);
    if ("filter" in ctx) ctx.filter = "none";
  } else silhouette(ctx, x, y, w, h, p);
  ctx.globalAlpha = 0.55; ctx.fillStyle = WHITE;
  for (let yy = y; yy < y + h; yy += 0.55 * u) ctx.fillRect(x, yy, w, 0.2 * u);
  ctx.restore();
  ctx.save(); ctx.strokeStyle = p.primary; ctx.globalAlpha = 0.4; ctx.lineWidth = Math.max(0.5, 0.15 * u); roundRectPath(ctx, x, y, w, h, 0.6 * u); ctx.stroke(); ctx.restore();
}
/* The school stamp pressed over the signature (multiply: its white paper disappears, the ink stays). */
function stampAt(ctx, img, cx, cy, size) {
  ctx.save();
  ctx.globalAlpha = 0.85; ctx.globalCompositeOperation = "multiply";
  ctx.translate(cx, cy); ctx.rotate(-0.16);
  drawContain(ctx, img, -size / 2, -size / 2, size, size);
  ctx.restore();
}
/* After the layout: microtext and the seal round the main photo. */
function finishFront(ctx) {
  const f = FX, pr = f && f.photoRect;
  if (!pr) return;
  if (f.sec.microtext) photoMicro(ctx, pr);
  if (f.sec.hologram) {
    const [cx, cy] = sealPoint(pr, f.u);
    holoSeal(ctx, cx, cy, Math.max(2.6 * f.u, Math.min(3.4 * f.u, Math.min(pr.w, pr.h) * 0.16)), f.u);
  }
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
  if (FX && (FX.bg || FX.sec.guilloche)) fillRound(ctx, x - 0.8 * u, y - 0.6 * u, w + 1.6 * u, h + 1.2 * u, 0.5 * u, WHITE); // clean ground for scanners
  drawBarcode(ctx, d.number, x, y, w, h, color);
}

/* ------------------------------------------------------------------ fronts */
const FRONTS = {
  classic(ctx, W, H, u, t, d, a) {
    const p = t.palette;
    surface(ctx, W, H, WHITE);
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
    surface(ctx, W, H, WHITE);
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
    surface(ctx, W, H, p.primary, { paint: (c) => { const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, shade(p.secondary, -0.15)); g.addColorStop(0.6, p.primary); g.addColorStop(1, shade(p.primary, 0.12)); return g; } });
    glow(ctx, W * 0.82, H * 0.2, 30 * u, p.accent, 0.16);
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
    surface(ctx, W, H, WHITE);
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
    surface(ctx, W, H, WHITE);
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
    surface(ctx, W, H, p.soft);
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
    patterned(ctx, box(ctx, 0, 0, W, H), [0, 0, W, H], p.primary, t, u, { patColor: p.accent, alpha: 0.55 });
    const m = 3.2 * u;
    surface(ctx, W, H, "#fffaf0", { clip: () => roundRectPath(ctx, m, m, W - 2 * m, H - 2 * m, 1.6 * u) });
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
    surface(ctx, W, H, WHITE);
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
    surface(ctx, W, H, WHITE);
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
    surface(ctx, W, H, WHITE);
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
    surface(ctx, W, H, WHITE);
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
    surface(ctx, W, H, WHITE);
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
  /* ---------------- update 98: six more layouts ---------------- */
  passport(ctx, W, H, u, t, d, a) {
    const p = t.palette;
    surface(ctx, W, H, WHITE);
    if (!FX.sec.guilloche) { ctx.save(); ctx.strokeStyle = p.primary; ctx.globalAlpha = 0.09; ctx.lineWidth = Math.max(0.6, 0.1 * u); rosette(ctx, W * 0.7, H * 0.48, H * 0.42); ctx.restore(); }
    const hH = 10 * u;
    patterned(ctx, box(ctx, 0, 0, W, hH), [0, 0, W, hH], p.primary, t, u);
    rect(ctx, 0, hH, W, 0.5 * u, p.accent);
    logo(ctx, a.logo, 2.6 * u, 1.2 * u, 7.6 * u, { disc: true, pal: p, schoolName: d.schoolName });
    const dy = heading(ctx, d.schoolName, 12.2 * u, 5.5 * u, { size: 3.4 * u, color: p.on, maxW: W - 15 * u });
    if (!dy) text(ctx, d.motto, 12.2 * u, 8.6 * u, { size: 1.6 * u, style: "italic", color: p.on, alpha: 0.82, maxW: W - 15 * u });
    photo(ctx, a.photo, 4 * u, 13.4 * u, 19 * u, 23.6 * u, { r: 0.8 * u, ring: 0.4 * u, ringColor: p.primary, pal: p });
    const x = 27.5 * u, nameW = W - x - 15 * u;
    text(ctx, d.title, x, 14.8 * u, { size: 1.75 * u, weight: 800, color: p.secondary, spacing: 0.35 * u, maxW: nameW });
    text(ctx, "NAME", x, 18 * u, { size: 1.5 * u, weight: 700, color: p.primary, spacing: 0.12 * u });
    text(ctx, d.name, x, 21.4 * u, { size: 3.7 * u, weight: 800, color: p.ink, maxW: nameW });
    const list = [[d.type === "staff" ? "ROLE" : "CLASS", d.classRole], ...detailRows(d)].filter(([, v]) => v).slice(0, 4);
    list.forEach(([l, v], i) => {
      const cx = x + (i % 2) * 26 * u, cy = 26.2 * u + Math.floor(i / 2) * 5.3 * u;
      text(ctx, l, cx, cy, { size: 1.5 * u, weight: 700, color: p.primary, spacing: 0.12 * u, maxW: 24 * u });
      text(ctx, v, cx, cy + 2.6 * u, { size: 2.35 * u, weight: 600, color: p.ink, maxW: 24.5 * u });
    });
    if (FX.sec.ghost) ghostPhoto(ctx, a.photo, W - 13.5 * u, 13.4 * u, 9.5 * u, 11.6 * u, p, u);
    barcode(ctx, d, x, 37.2 * u, W - x - 4 * u, 3.8 * u, u, p.ink);
    const mz = H - 9.8 * u;
    rect(ctx, 0, mz, W, H - mz, "rgba(255,255,255,0.88)");
    rect(ctx, 0, mz, W, 0.25 * u, p.primary);
    const [l1, l2] = mrzLines(d);
    text(ctx, l1, 3 * u, mz + 4.2 * u, { size: 3.3 * u, weight: 600, color: p.ink, family: MONO, maxW: W - 6 * u, min: 0.4 });
    text(ctx, l2, 3 * u, mz + 8.2 * u, { size: 3.3 * u, weight: 600, color: p.ink, family: MONO, maxW: W - 6 * u, min: 0.4 });
  },
  aurora(ctx, W, H, u, t, d, a) {
    const p = t.palette;
    surface(ctx, W, H, p.secondary, { paint: (c) => { const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, shade(p.primary, 0.1)); g.addColorStop(0.55, p.secondary); g.addColorStop(1, mix(p.secondary, p.accent, 0.4)); return g; } });
    glow(ctx, W * 0.1, H * 0.02, 34 * u, p.accent, 0.38);
    glow(ctx, W * 0.98, H, 40 * u, shade(p.primary, 0.35), 0.5);
    glow(ctx, W * 0.55, H * 0.1, 22 * u, WHITE, 0.12);
    drawPattern(ctx, t.pattern.key, 0, 0, W, H, p.on, 0.06, u);
    logo(ctx, a.logo, 3.5 * u, 3.2 * u, 8.5 * u, { disc: true, pal: p, schoolName: d.schoolName });
    const dy = heading(ctx, d.schoolName, 14 * u, 7.2 * u, { size: 3.5 * u, color: p.on, maxW: W - 18 * u });
    text(ctx, d.motto, 14 * u, 10.6 * u + dy, { size: 1.85 * u, style: "italic", color: p.on, alpha: 0.8, maxW: W - 18 * u });
    const r = 10.8 * u, cx = 16 * u, cy = 30.6 * u;
    ctx.save(); ctx.strokeStyle = p.accent; ctx.lineWidth = 0.45 * u; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(cx, cy, r + 2.4 * u, -Math.PI * 0.2, Math.PI * 1.1); ctx.stroke(); ctx.restore();
    photo(ctx, a.photo, cx - r, cy - r, r * 2, r * 2, { shape: "circle", ring: 0.8 * u, ringColor: WHITE, pal: p });
    const gx = 31 * u, gy = 15.5 * u, gw = W - gx - 3.5 * u, gh = 30.5 * u;
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,0.28)"; ctx.shadowBlur = 2.2 * u; ctx.shadowOffsetY = 0.6 * u; fillRound(ctx, gx, gy, gw, gh, 2.2 * u, "rgba(255,255,255,0.92)"); ctx.restore();
    fillRound(ctx, gx + 3 * u, gy - 0.35 * u, 14 * u, 0.9 * u, 0.45 * u, p.accent);
    text(ctx, d.name, gx + 3 * u, gy + 6.4 * u, { size: 3.9 * u, weight: 800, color: p.ink, maxW: gw - 6 * u });
    text(ctx, d.classRole, gx + 3 * u, gy + 10.4 * u, { size: 2.6 * u, weight: 700, color: p.primary, maxW: gw - 6 * u });
    rows(ctx, d, gx + 3 * u, gy + 14.8 * u, u, { colW: (gw / u - 6) / 2, maxRows: 2, label: p.primary, value: p.ink, valueSize: 2.3 });
    barcode(ctx, d, gx + 3 * u, gy + gh - 5.4 * u, gw - 6 * u, 3.4 * u, u, p.ink);
    text(ctx, d.title, 4 * u, H - 3.2 * u, { size: 2.1 * u, weight: 800, color: p.on, spacing: 0.45 * u, maxW: W - 8 * u });
  },
  prestige(ctx, W, H, u, t, d, a) {
    const p = t.palette;
    const goldText = shade(p.accent, 0.25);
    const gold = (c) => { const g = c.createLinearGradient(0, 0, W, H); [[0, shade(p.accent, -0.3)], [0.22, shade(p.accent, 0.5)], [0.45, p.accent], [0.7, shade(p.accent, -0.35)], [1, shade(p.accent, 0.4)]].forEach(([o, col]) => g.addColorStop(o, col)); return g; };
    surface(ctx, W, H, p.secondary, { paint: (c) => { const g = c.createRadialGradient(W * 0.5, H * 0.3, 2 * u, W * 0.5, H * 0.5, W * 0.7); g.addColorStop(0, shade(p.primary, -0.05)); g.addColorStop(1, shade(p.secondary, -0.45)); return g; } });
    ctx.save(); ctx.strokeStyle = p.accent; ctx.globalAlpha = 0.16; ctx.lineWidth = Math.max(0.6, 0.1 * u); rosette(ctx, W * 0.8, H * 0.62, H * 0.5); ctx.restore();
    drawPattern(ctx, t.pattern.key, 0, 0, W, H, p.accent, 0.07, u);
    ctx.save();
    ctx.strokeStyle = gold(ctx);
    ctx.lineWidth = 0.55 * u; roundRectPath(ctx, 2 * u, 2 * u, W - 4 * u, H - 4 * u, 1.6 * u); ctx.stroke();
    ctx.lineWidth = Math.max(0.5, 0.15 * u); roundRectPath(ctx, 3.1 * u, 3.1 * u, W - 6.2 * u, H - 6.2 * u, 1 * u); ctx.stroke();
    ctx.restore();
    for (const [cx, cy] of [[3.1 * u, 3.1 * u], [W - 3.1 * u, 3.1 * u], [3.1 * u, H - 3.1 * u], [W - 3.1 * u, H - 3.1 * u]]) poly(ctx, [[cx, cy - 1 * u], [cx + 1 * u, cy], [cx, cy + 1 * u], [cx - 1 * u, cy]], goldText);
    logo(ctx, a.logo, W / 2 - 4.2 * u, 4.4 * u, 8.4 * u, { disc: true, pal: p, schoolName: d.schoolName });
    const dy = heading(ctx, d.schoolName, W / 2, 16.6 * u, { size: 3.5 * u, weight: 700, color: goldText, family: SERIF, align: "center", maxW: W - 14 * u, lift: 1.4 * u });
    text(ctx, d.motto, W / 2, 19.6 * u + dy, { size: 1.8 * u, style: "italic", color: p.on, alpha: 0.78, family: SERIF, align: "center", maxW: W - 16 * u });
    photo(ctx, a.photo, 6.5 * u, 22.6 * u, 18 * u, 22.8 * u, { r: 0.6 * u, ring: 0.6 * u, ringColor: shade(p.accent, 0.1), pal: p });
    text(ctx, d.name, 29 * u, 28 * u, { size: 3.9 * u, weight: 700, color: p.on, family: SERIF, maxW: W - 35 * u });
    text(ctx, d.classRole, 29 * u, 32 * u, { size: 2.6 * u, style: "italic", color: goldText, family: SERIF, maxW: W - 35 * u });
    rows(ctx, d, 29 * u, 36.4 * u, u, { colW: 24.5, maxRows: 2, label: goldText, value: p.on, family: SERIF, valueSize: 2.3 });
    text(ctx, d.title, W - 6 * u, H - 5.4 * u, { size: 1.85 * u, weight: 700, color: goldText, family: SERIF, align: "right", spacing: 0.4 * u, maxW: W - 36 * u });
  },
  horizon(ctx, W, H, u, t, d, a) {
    const p = t.palette;
    surface(ctx, W, H, WHITE);
    ctx.save(); ctx.fillStyle = rgba(p.primary, 0.1); ctx.beginPath(); ctx.arc(W - 15.5 * u, 17 * u, 15 * u, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    glow(ctx, W - 4 * u, 4 * u, 7 * u, p.accent, 0.55);
    logo(ctx, a.logo, 4 * u, 3.6 * u, 8.5 * u, { pal: p, schoolName: d.schoolName });
    const dy = heading(ctx, d.schoolName, 14.5 * u, 7.4 * u, { size: 3.4 * u, color: p.primary, maxW: W - 44 * u });
    text(ctx, d.motto, 14.5 * u, 10.7 * u + dy, { size: 1.8 * u, style: "italic", color: p.ink, alpha: 0.65, maxW: W - 44 * u });
    photo(ctx, a.photo, W - 26 * u, 5 * u, 21 * u, 26 * u, { r: 1.6 * u, ring: 0.7 * u, ringColor: WHITE, pal: p });
    text(ctx, d.name, 4 * u, 20.6 * u, { size: 4.4 * u, weight: 800, color: p.ink, maxW: W - 34 * u });
    text(ctx, d.classRole, 4 * u, 25 * u, { size: 2.7 * u, weight: 700, color: p.primary, maxW: W - 34 * u });
    rows(ctx, d, 4 * u, 29.6 * u, u, { colW: 25, maxRows: 2, label: p.primary, value: p.ink });
    const wave = (y0, c1, c2, y1) => () => { ctx.beginPath(); ctx.moveTo(0, H - y0 * u); ctx.bezierCurveTo(W * 0.32, H - c1 * u, W * 0.66, H - c2 * u, W, H - y1 * u); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); };
    ctx.save(); wave(12, 16.5, 7, 14.5)(); ctx.fillStyle = p.accent; ctx.fill(); ctx.restore();
    patterned(ctx, wave(9.6, 13, 5, 11.4), [0, H - 13 * u, W, 13 * u], p.secondary, t, u, { alpha: 0.08 });
    patterned(ctx, wave(7, 10.5, 3.5, 9), [0, H - 10.5 * u, W, 10.5 * u], p.primary, t, u);
    text(ctx, d.title, 4 * u, H - 2.4 * u, { size: 2.2 * u, weight: 800, color: p.on, spacing: 0.45 * u, maxW: W - 40 * u });
    if (encode128(d.number).length) {
      fillRound(ctx, W - 31.5 * u, H - 7.2 * u, 28 * u, 5 * u, 0.6 * u, WHITE);
      barcode(ctx, d, W - 30.5 * u, H - 6.6 * u, 26 * u, 3.8 * u, u, "#000");
    }
  },
  spotlight(ctx, W, H, u, t, d, a) {
    const p = t.palette;
    surface(ctx, W, H, WHITE);
    const ph = 46 * u;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, ph); ctx.clip();
    if (a.photo) { rect(ctx, 0, 0, W, ph, p.soft); drawCover(ctx, a.photo, 0, 0, W, ph); } else silhouette(ctx, 0, 0, W, ph, p);
    const top = ctx.createLinearGradient(0, 0, 0, 17 * u);
    top.addColorStop(0, rgba(p.secondary, 0.94)); top.addColorStop(1, rgba(p.secondary, 0));
    ctx.fillStyle = top; ctx.fillRect(0, 0, W, 17 * u);
    ctx.restore();
    logo(ctx, a.logo, 3 * u, 2.6 * u, 8 * u, { disc: true, pal: p, schoolName: d.schoolName });
    const dy = heading(ctx, d.schoolName, 12.6 * u, 6.4 * u, { size: 2.9 * u, color: WHITE, maxW: W - 15.5 * u });
    text(ctx, d.motto, 12.6 * u, 9.4 * u + dy, { size: 1.55 * u, style: "italic", color: WHITE, alpha: 0.88, maxW: W - 15.5 * u });
    const band = [[0, 39 * u], [W, 44.5 * u], [W, 51 * u], [0, 51 * u]];
    patterned(ctx, () => polyPath(ctx, band), [0, 39 * u, W, 12 * u], p.primary, t, u);
    poly(ctx, [[0, 37.6 * u], [W, 43.1 * u], [W, 44.5 * u], [0, 39 * u]], p.accent);
    if (FX.sec.microtext) microText(ctx, FX.micro, 0, 40.2 * u, Math.hypot(W, 5.5 * u), p.on, u, Math.atan2(5.5 * u, W));
    text(ctx, d.title, W / 2, 48.8 * u, { size: 2 * u, weight: 800, color: p.on, align: "center", spacing: 0.35 * u, maxW: W - 6 * u });
    if (FX.sec.hologram) holoSeal(ctx, W - 6.5 * u, 36 * u, 3.4 * u, u);
    text(ctx, d.name, W / 2, 56.8 * u, { size: 4 * u, weight: 800, color: p.ink, align: "center", maxW: W - 6 * u });
    text(ctx, d.classRole, W / 2, 61 * u, { size: 2.6 * u, weight: 700, color: p.primary, align: "center", maxW: W - 6 * u });
    rows(ctx, d, 4.5 * u, 65.6 * u, u, { colW: 23, maxRows: 2, label: p.primary, value: p.ink, valueSize: 2.3 });
    barcode(ctx, d, 4.5 * u, H - 9.4 * u, W - 9 * u, 4 * u, u, p.ink);
    patterned(ctx, box(ctx, 0, H - 1.8 * u, W, 1.8 * u), [0, H - 1.8 * u, W, 1.8 * u], p.primary, t, u);
  },
  vertex(ctx, W, H, u, t, d, a) {
    const p = t.palette;
    surface(ctx, W, H, WHITE);
    patterned(ctx, () => polyPath(ctx, [[0, 0], [W, 0], [W, 21 * u], [0, 33 * u]]), [0, 0, W, 33 * u], p.primary, t, u);
    poly(ctx, [[0, 33 * u], [W, 21 * u], [W, 22.6 * u], [0, 34.6 * u]], p.accent);
    patterned(ctx, () => polyPath(ctx, [[0, H - 5.5 * u], [W, H - 11 * u], [W, H], [0, H]]), [0, H - 11 * u, W, 11 * u], p.secondary, t, u);
    poly(ctx, [[0, H - 5.5 * u], [W, H - 11 * u], [W, H - 12.2 * u], [0, H - 6.7 * u]], p.accent);
    logo(ctx, a.logo, 3 * u, 3 * u, 8.5 * u, { disc: true, pal: p, schoolName: d.schoolName });
    const dy = heading(ctx, d.schoolName, 13.2 * u, 6.9 * u, { size: 2.9 * u, color: p.on, maxW: W - 16 * u });
    text(ctx, d.motto, 13.2 * u, 9.9 * u + dy, { size: 1.55 * u, style: "italic", color: p.on, alpha: 0.82, maxW: W - 16 * u });
    const R = 12.4 * u, cx = W / 2, cy = 32 * u, hw = R * 0.8660254;
    ctx.save(); ctx.fillStyle = p.accent; ctx.shadowColor = "rgba(0,0,0,0.22)"; ctx.shadowBlur = 1.5 * u; ctx.shadowOffsetY = 0.45 * u;
    shapePath(ctx, "hex", cx - (R + 2.6 * u) * 0.8660254, cy - R - 2.6 * u, (R + 2.6 * u) * 2 * 0.8660254, (R + 2.6 * u) * 2); ctx.fill(); ctx.restore();
    photo(ctx, a.photo, cx - hw, cy - R, hw * 2, R * 2, { shape: "hex", ring: 0.8 * u, ringColor: WHITE, pal: p, shadow: false });
    text(ctx, d.title, W / 2, 51.2 * u, { size: 1.85 * u, weight: 800, color: p.primary, align: "center", spacing: 0.4 * u, maxW: W - 6 * u });
    text(ctx, d.name, W / 2, 55.8 * u, { size: 4 * u, weight: 800, color: p.ink, align: "center", maxW: W - 6 * u });
    text(ctx, d.classRole, W / 2, 59.8 * u, { size: 2.6 * u, weight: 700, color: p.secondary, align: "center", maxW: W - 6 * u });
    rows(ctx, d, 4.5 * u, 64 * u, u, { colW: 23, maxRows: 2, label: p.primary, value: p.ink, valueSize: 2.3 });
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

/* update 98: a white quiet zone round the QR code (scanners need it on a patterned or pictured card). */
function quietPanel(ctx, x, y, size, u, p) {
  fillRound(ctx, x - 1.8 * u, y - 1.8 * u, size + 3.6 * u, size + 3.6 * u, 1.2 * u, WHITE);
  ctx.save(); ctx.strokeStyle = rgba(p.primary, 0.3); ctx.lineWidth = Math.max(0.5, 0.15 * u); roundRectPath(ctx, x - 1.8 * u, y - 1.8 * u, size + 3.6 * u, size + 3.6 * u, 1.2 * u); ctx.stroke(); ctx.restore();
}
/* update 98: the ghost photo with its own microtext frame and a small seal. */
function backGhost(ctx, a, x, y, w, h, u, p) {
  const S = FX.sec;
  ghostPhoto(ctx, a.photo, x, y, w, h, p, u);
  if (S.microtext) photoMicro(ctx, { x, y, w, h, shape: "rect", ring: 0 });
  if (S.hologram) holoSeal(ctx, x + 0.5 * u, y + h - 0.5 * u, 2.2 * u, u);
}

function backLandscape(ctx, W, H, u, t, d, a) {
  const p = t.palette, S = FX.sec;
  surface(ctx, W, H, WHITE);
  patterned(ctx, box(ctx, 0, 0, W, 9 * u), [0, 0, W, 9 * u], p.primary, t, u);
  rect(ctx, 0, 9 * u, W, 0.45 * u, p.accent);
  logo(ctx, a.logo, 3 * u, 1.2 * u, 6.6 * u, { disc: true, pal: p, schoolName: d.schoolName });
  heading(ctx, d.schoolName, 11 * u, 5.9 * u, { size: 2.9 * u, color: p.on, maxW: W - 15 * u });
  const qs = 24 * u, qx = 4 * u, qy = 12 * u;
  quietPanel(ctx, qx, qy, qs, u, p);
  if (!qr(ctx, d.verifyUrl, qx, qy, qs, "#000")) qrMissing(ctx, qx, qy, qs, u, p);
  text(ctx, "Scan to check this card", qx + qs / 2, qy + qs + 3.4 * u, { size: 1.65 * u, color: p.ink, align: "center", maxW: qs + 2 * u });
  text(ctx, d.code || "", qx + qs / 2, qy + qs + 6.1 * u, { size: 1.9 * u, weight: 700, color: p.primary, family: MONO, align: "center", maxW: qs + 2 * u });
  if (encode128(d.number).length) barcode(ctx, d, qx, H - 9.4 * u, qs, 4.2 * u, u, "#000");
  const x = 31 * u, w = W - 35 * u;
  const cw = S.ghost ? w - 12 * u : w;
  text(ctx, "IF FOUND, PLEASE RETURN TO", x, 14 * u, { size: 1.75 * u, weight: 800, color: p.primary, spacing: 0.2 * u, maxW: w });
  const n = paragraph(ctx, d.returnText, x, 17.2 * u, { size: 2.05 * u, lineH: 2.75 * u, maxW: w, maxLines: 3, color: p.ink });
  let cy = 17.2 * u + n * 2.75 * u + 1.4 * u;
  for (const line of contactLines(d).slice(0, 4)) {
    if (cy > H - 18.5 * u) break;
    text(ctx, line, x, cy, { size: 1.9 * u, weight: 600, color: p.ink, maxW: cw });
    cy += 2.65 * u;
  }
  signature(ctx, d, a, x, H - 17.2 * u, 25 * u, u, p);
  if (S.stamp && a.stamp) stampAt(ctx, a.stamp, x + 20 * u, H - 12 * u, 13 * u);
  if (S.ghost) backGhost(ctx, a, W - 13 * u, H - 22.6 * u, 9 * u, 11.5 * u, u, p);
  text(ctx, d.serial ? `Card No. ${d.serial}` : "", W - 4 * u, H - 7.5 * u, { size: 1.75 * u, weight: 700, color: p.ink, align: "right", maxW: 20 * u });
  text(ctx, d.expiresOn ? `Valid until ${fmtExpiry(d.expiresOn)}` : "", W - 4 * u, H - 5.2 * u, { size: 1.65 * u, color: p.ink, align: "right", maxW: 22 * u });
  rect(ctx, 0, H - 1.6 * u, W, 1.6 * u, p.accent);
  if (S.microtext) microText(ctx, FX.micro, 0, H - 2.15 * u, W, shade(p.primary, -0.15), u);
}

function backPortrait(ctx, W, H, u, t, d, a) {
  const p = t.palette, S = FX.sec;
  surface(ctx, W, H, WHITE);
  patterned(ctx, box(ctx, 0, 0, W, 10 * u), [0, 0, W, 10 * u], p.primary, t, u);
  rect(ctx, 0, 10 * u, W, 0.45 * u, p.accent);
  logo(ctx, a.logo, 3 * u, 1.5 * u, 7 * u, { disc: true, pal: p, schoolName: d.schoolName });
  heading(ctx, d.schoolName, 11.5 * u, 6.4 * u, { size: 2.6 * u, color: p.on, maxW: W - 14 * u });
  const qs = 26 * u, qx = (W - qs) / 2, qy = 13.2 * u;
  quietPanel(ctx, qx, qy, qs, u, p);
  if (!qr(ctx, d.verifyUrl, qx, qy, qs, "#000")) qrMissing(ctx, qx, qy, qs, u, p);
  text(ctx, "Scan to check this card", W / 2, qy + qs + 3.4 * u, { size: 1.65 * u, color: p.ink, align: "center", maxW: W - 6 * u });
  text(ctx, d.code || "", W / 2, qy + qs + 6 * u, { size: 1.9 * u, weight: 700, color: p.primary, family: MONO, align: "center", maxW: W - 6 * u });
  text(ctx, "IF FOUND, PLEASE RETURN TO", W / 2, 49.6 * u, { size: 1.7 * u, weight: 800, color: p.primary, align: "center", spacing: 0.2 * u, maxW: W - 6 * u });
  const n = paragraph(ctx, d.returnText, W / 2, 52.5 * u, { size: 1.95 * u, lineH: 2.6 * u, maxW: W - 8 * u, maxLines: 3, color: p.ink, align: "center" });
  let cy = 52.5 * u + n * 2.6 * u + 1 * u;
  for (const line of contactLines(d).slice(0, 3)) {
    if (cy > 66 * u) break;
    text(ctx, line, W / 2, cy, { size: 1.8 * u, weight: 600, color: p.ink, align: "center", maxW: W - 6 * u });
    cy += 2.5 * u;
  }
  signature(ctx, d, a, W / 2, 67.4 * u, 26 * u, u, p, "center");
  if (S.stamp && a.stamp) stampAt(ctx, a.stamp, W / 2 + 7 * u, 72 * u, 12 * u);
  if (S.ghost) backGhost(ctx, a, 3.4 * u, 66.8 * u, 8 * u, 10 * u, u, p);
  const tail = [d.serial ? `Card No. ${d.serial}` : "", d.expiresOn ? `Valid until ${fmtExpiry(d.expiresOn)}` : ""].filter(Boolean).join("  ·  ");
  text(ctx, tail, W / 2, H - 2.9 * u, { size: 1.6 * u, weight: 600, color: p.ink, align: "center", maxW: W - 6 * u });
  rect(ctx, 0, H - 1.4 * u, W, 1.4 * u, p.accent);
  if (S.microtext) microText(ctx, FX.micro, 0, H - 1.75 * u, W, shade(p.primary, -0.15), u);
}

/* ------------------------------------------------------------------ public */
export function drawCardSide(ctx, side, tpl, data, assets, u) {
  const { w, h } = sizeOf(tpl);
  const W = w * u, H = h * u;
  const a = assets || {};
  const d = data || {};
  const fin = finishOf(d, side, !!a.background);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  FX = { u, W, H, t: tpl, d, a, side, sec: fin.sec, bg: fin.bgOn ? a.background : null, bgStrength: fin.bgStrength, photoRect: null, noWatermark: tpl.layout === "campus", micro: microString(d) };
  try {
    if (side === "back") (tpl.orientation === "P" ? backPortrait : backLandscape)(ctx, W, H, u, tpl, d, a);
    else {
      (FRONTS[tpl.layout] || FRONTS.classic)(ctx, W, H, u, tpl, d, a);
      finishFront(ctx);
    }
  } finally {
    FX = null;
    ctx.restore();
  }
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
