/* Score formatting helpers — every score/average/mean shown anywhere is
   rounded to the NEAREST whole number, halves up (70.5 -> 71, 70.4 -> 70).
   Update 77: until then they were rounded DOWN (70.99 -> 70). Backend twin: utils/scoreRound.js. */

// Nearest whole number (returns a Number, or null for empty input).
// Name kept as round2 so existing imports keep working.
export const round2 = (n) => {
  if (n === null || n === undefined || n === "") return null;
  const v = Number(n);
  if (Number.isNaN(v)) return null;
  return Math.round(v + 1e-9);
};

// Display string, whole number only, e.g. 68.99 -> "69", 68.4 -> "68". Fallback when empty.
export const fmt2 = (n, fallback = "—") => {
  const v = round2(n);
  return v === null ? fallback : String(v);
};
