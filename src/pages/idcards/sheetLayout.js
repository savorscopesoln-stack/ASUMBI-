/* =========================================================================
   ID CARDS — where cards go on an A4 sheet (update 95). Pure (no imports) so node tests can check it.
========================================================================= */
const A4 = { w: 210, h: 297 };

/* Pure: where each card goes on an A4 sheet. landscape cards: 2 columns x 5 rows; portrait: 3 x 3.
   mirror = the back sheet (columns swapped). Returns [{ x, y, w, h }] in mm, card i at index i. */
export function a4Slots(orientation, { mirror = false } = {}) {
  const land = orientation !== "P";
  const card = land ? { w: 85.6, h: 54 } : { w: 54, h: 85.6 };
  const cols = land ? 2 : 3;
  const rowsN = land ? 5 : 3;
  const gapX = 6, gapY = land ? 3 : 4;
  const gridW = cols * card.w + (cols - 1) * gapX;
  const gridH = rowsN * card.h + (rowsN - 1) * gapY;
  const left = (A4.w - gridW) / 2, top = (A4.h - gridH) / 2;
  const out = [];
  for (let r = 0; r < rowsN; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const col = mirror ? cols - 1 - c : c;
      out.push({ x: +(left + col * (card.w + gapX)).toFixed(2), y: +(top + r * (card.h + gapY)).toFixed(2), w: card.w, h: card.h });
    }
  }
  return out;
}
export const perSheet = (orientation) => (orientation === "P" ? 9 : 10);
