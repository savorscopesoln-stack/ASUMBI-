/* =========================================================================
   CODE 128 (set B) barcode for the admission / staff number on ID cards (update 95). Library scanners and
   phone apps read it. encode128("ADM/2026/014") -> array of bar/space widths in modules, starting with a bar.
   Set B covers every printable ASCII character (space .. ~). Anything else is dropped.
========================================================================= */
// widths of bar, space, bar, space, bar, space for symbol values 0..105, then the stop (7 widths)
const PATTERNS = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
  "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
  "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
  "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
  "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
  "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
  "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
  "114131", "311141", "411131", "211412", "211214", "211232",
];
const STOP = "2331112";
const START_B = 104;

export const CODE128_PATTERNS = PATTERNS;
export const CODE128_STOP = STOP;

/* Pure: printable ASCII only (what set B can hold), at most 40 characters. */
export const cleanForBarcode = (text) => String(text || "").replace(/[^\x20-\x7e]/g, "").slice(0, 40);

/* Pure: symbol values (start, data, checksum) for `text`. */
export function symbols128(text) {
  const data = [...cleanForBarcode(text)].map((ch) => ch.charCodeAt(0) - 32);
  const values = [START_B, ...data];
  const check = values.reduce((sum, v, i) => sum + v * (i === 0 ? 1 : i), 0) % 103;
  return [...values, check];
}

/* Pure: the run widths (bar first). Empty when there is nothing to encode. */
export function encode128(text) {
  if (!cleanForBarcode(text)) return [];
  const widths = [];
  for (const v of symbols128(text)) for (const ch of PATTERNS[v]) widths.push(Number(ch));
  for (const ch of STOP) widths.push(Number(ch));
  return widths;
}

/* Draws the barcode in the box (x, y, w, h) on a canvas context; quiet zones are left to the caller. */
export function drawBarcode(ctx, text, x, y, w, h, color = "#000000") {
  const runs = encode128(text);
  if (!runs.length) return false;
  const modules = runs.reduce((a, b) => a + b, 0);
  const m = w / modules;
  ctx.save();
  ctx.fillStyle = color;
  let cx = x;
  runs.forEach((r, i) => {
    if (i % 2 === 0) ctx.fillRect(cx, y, r * m + 0.01, h);
    cx += r * m;
  });
  ctx.restore();
  return true;
}
