/* =========================================================================
   ID CARDS — the pure parts of the card finish (update 98): colours, which security features and background
   apply, the microtext line and the passport layout's machine-readable zone (ICAO 9303 check digits).
   No imports, so node tests can check it; renderCard.js draws with it.
========================================================================= */
export const initialsOf = (name) => String(name || "").split(/\s+/).filter((w) => /^[A-Za-z]/.test(w) && !/^(of|the|and|&)$/i.test(w)).slice(0, 3).map((w) => w[0].toUpperCase()).join("") || "S";

export function hexRgb(hex) {
  const h = String(hex || "#000").replace("#", "");
  const n = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.padEnd(6, "0");
  return [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) || 0);
}
export const toHex = (rgb) => `#${rgb.map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, "0")).join("")}`;
/* Pure: a colour moved toward white (amt > 0) or black (amt < 0); amt 0..1. */
export function shade(hex, amt) {
  const t = amt < 0 ? 0 : 255;
  const k = Math.min(1, Math.abs(amt));
  return toHex(hexRgb(hex).map((c) => c + (t - c) * k));
}
/* Pure: k of the way from colour a to colour b. */
export function mix(a, b, k) {
  const A = hexRgb(a), B = hexRgb(b);
  return toHex(A.map((c, i) => c + (B[i] - c) * k));
}
export const rgba = (hex, al) => { const [r, g, b] = hexRgb(hex); return `rgba(${r},${g},${b},${al})`; };

/* Pure: the microtext line: the school name and the card number, repeated. */
export function microString(d) {
  const school = String((d && d.schoolName) || "SCHOOL").toUpperCase();
  const num = d && d.number ? ` \u2022 ${String(d.number).toUpperCase()}` : "";
  return `${school}${num} \u2022 `;
}
/* Pure: ICAO 9303 check digit (weights 7 3 1; 0-9, A-Z = 10-35, < = 0). */
export function mrzCheck(str) {
  const W3 = [7, 3, 1];
  let t = 0;
  [...String(str)].forEach((c, i) => {
    const v = c >= "0" && c <= "9" ? Number(c) : (c >= "A" && c <= "Z" ? c.charCodeAt(0) - 55 : 0);
    t += v * W3[i % 3];
  });
  return String(t % 10);
}
const mrzClean = (s) => String(s || "").toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Z0-9]+/g, "<").replace(/^<+|<+$/g, "");
const mrzPad = (s, n) => `${s}${"<".repeat(n)}`.slice(0, n);
/* Pure: the two lines of the passport layout's machine-readable zone:
   I + S(tudent)/T(staff) < school initials < SURNAME << GIVEN<NAMES
   number(12) check < expiry YYMMDD check < card no.(3) ... overall check */
export function mrzLines(d, len = 36) {
  const words = String(d.name || "").trim().split(/\s+/).filter(Boolean);
  const surname = words.length > 1 ? words[words.length - 1] : (words[0] || "");
  const given = words.length > 1 ? words.slice(0, -1).join(" ") : "";
  const l1 = mrzPad(`I${d.type === "staff" ? "T" : "S"}<${mrzClean(initialsOf(d.schoolName))}<${mrzClean(surname)}<<${mrzClean(given)}`, len);
  const num = mrzPad(mrzClean(d.number).replace(/</g, ""), 12);
  const exp = /^\d{4}-\d{2}-\d{2}$/.test(d.expiresOn || "") ? d.expiresOn.slice(2).replace(/-/g, "") : "<<<<<<";
  const ser = mrzPad(String(d.serial || "").replace(/\D/g, ""), 3);
  const cn = mrzCheck(num), ce = mrzCheck(exp);
  const l2 = mrzPad(`${num}${cn}<${exp}${ce}<${ser}`, len - 1) + mrzCheck(`${num}${cn}${exp}${ce}${ser}`);
  return [l1, l2];
}

/* Pure (update 98): which security features and background apply. data.security / data.background come from
   cardData (the settings); anything missing means "on" for security and "off" for the background. */
export function finishOf(data, side, hasBackgroundImage) {
  const sec = { guilloche: true, microtext: true, hologram: true, ghost: true, watermark: true, stamp: true, ...((data && data.security) || {}) };
  const b = (data && data.background) || {};
  const bgOn = !!(hasBackgroundImage && b.on && (side !== "back" || b.sides === "both"));
  return { sec, bgOn, bgStrength: Math.min(60, Math.max(10, Number(b.strength) || 30)) };
}
