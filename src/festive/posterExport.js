/* Update 51 — poster studio helpers (browser only): load the poster fonts, measure text with them,
   and turn a poster SVG into an HD PNG or JPG.
   An SVG drawn into an <img> cannot load outside fonts, so the downloaded poster carries its fonts
   inside (base64 @font-face). The on-screen previews are inline SVG and use the fonts registered here. */
export const POSTER_FONT_FILES = [
  { family: "Playfair Display", file: "PlayfairDisplay.woff2", weight: "400 900", style: "normal" },
  { family: "Playfair Display", file: "PlayfairDisplay-Italic.woff2", weight: "400 900", style: "italic" },
  { family: "Great Vibes", file: "GreatVibes.woff2", weight: "400", style: "normal" },
  { family: "Montserrat", file: "Montserrat.woff2", weight: "100 900", style: "normal" },
];

function toBase64(buf) {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

let fontsPromise = null;
/* Resolves to { css } — the @font-face rules to put inside a downloaded SVG. Never rejects. */
export function loadPosterFonts(base = "/fonts/posters/") {
  if (fontsPromise) return fontsPromise;
  fontsPromise = (async () => {
    const rules = [];
    await Promise.all(POSTER_FONT_FILES.map(async (f) => {
      try {
        const r = await fetch(base + f.file);
        if (!r.ok) return;
        const buf = await r.arrayBuffer();
        rules.push(`@font-face{font-family:'${f.family}';font-style:${f.style};font-weight:${f.weight};src:url(data:font/woff2;base64,${toBase64(buf)}) format('woff2')}`);
        if (typeof FontFace !== "undefined" && document.fonts) {
          const face = new FontFace(f.family, buf, { style: f.style, weight: f.weight });
          await face.load();
          document.fonts.add(face);
        }
      } catch { /* a missing font falls back to Georgia / Arial */ }
    }));
    return { css: rules.join("\n") };
  })();
  return fontsPromise;
}

/* Text measurer with the real fonts (same signature as approxMeasure in posters.js). */
export function canvasMeasurer() {
  const c = document.createElement("canvas").getContext("2d");
  const cache = new Map();
  // upper: the text is drawn in capitals, so measure it in capitals (update 58: "DORAVO CORE" ran out of its pill)
  return (text0, font, size, spacing = 0, upper = false) => {
    const text = upper ? String(text0).toUpperCase() : String(text0);
    const key = `${font.family}|${font.weight}|${font.style}|${size}|${text}`;
    if (cache.has(key)) return cache.get(key) + String(text).length * size * spacing;
    c.font = `${font.style} ${font.weight} ${size}px ${font.family}`;
    const w = c.measureText(String(text)).width;
    cache.set(key, w);
    return w + String(text).length * size * spacing;
  };
}

/* Draw an SVG string onto a canvas of w x h and return a Blob (PNG or JPG). */
export function svgToBlob(svg, w, h, type = "image/png", quality = 0.95) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
    const img = new Image();
    img.onload = () => {
      try {
        const cv = document.createElement("canvas");
        cv.width = w; cv.height = h;
        const g = cv.getContext("2d");
        g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h);
        g.imageSmoothingQuality = "high";
        g.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        cv.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not make the image"))), type, quality);
      } catch (e) { URL.revokeObjectURL(url); reject(e); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not draw the poster")); };
    img.src = url;
  });
}

export function saveBlob(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}

/* Read an uploaded logo and shrink it to at most 512 px (keeps the poster light). */
export function readLogo(file, max = 512) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) { reject(new Error("Choose a PNG or JPG picture.")); return; }
    const fr = new FileReader();
    fr.onerror = () => reject(new Error("Could not read the picture."));
    fr.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Could not read the picture."));
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement("canvas");
        cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k));
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        resolve(cv.toDataURL("image/png"));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

export async function urlToDataUrl(url) {
  try {
    const r = await fetch(url);
    if (!r.ok) return "";
    const b = await r.blob();
    return await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.onerror = () => ok(""); fr.readAsDataURL(b); });
  } catch { return ""; }
}

export const posterFileName = (lookId, design, size, ext) => `doravo-${lookId}-${design}-${size}.${ext}`;
