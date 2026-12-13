/* =========================================================================
   ID CARD DESIGNS (update 95). A design = a layout (where the logo, photo, name and details sit, landscape or
   portrait) + a colour palette + a background pattern. 12 layouts x 10 curated colour/pattern pairs = 120
   designs, every one different. Update 98: 6 more layouts (passport, aurora, prestige, horizon, spotlight,
   vertex), 5 more palettes and 2 more patterns: 18 layouts, 180 designs. Ids saved before stay the same. The id is "<layout>-<palette>-<pattern>" (the backend only checks its shape and
   stores it). The drawing itself is in renderCard.js.
========================================================================= */

/* primary = the main colour; secondary = a deeper or second colour; accent = highlights; ink = text on white;
   soft = a light tint for backgrounds; on = text on the primary colour. */
export const PALETTES = [
  { key: "navy", label: "Navy", primary: "#14306b", secondary: "#0b1d45", accent: "#e8b130", ink: "#13203b", soft: "#eef2fa", on: "#ffffff" },
  { key: "maroon", label: "Maroon", primary: "#7a1730", secondary: "#4e0d1e", accent: "#e9c46a", ink: "#2b0f17", soft: "#f9eff2", on: "#ffffff" },
  { key: "forest", label: "Forest", primary: "#1d5b3a", secondary: "#0f3a24", accent: "#f2c14e", ink: "#11281b", soft: "#edf6f0", on: "#ffffff" },
  { key: "royal", label: "Royal blue", primary: "#1f4fd1", secondary: "#13349a", accent: "#ffcf3f", ink: "#121c3a", soft: "#edf2ff", on: "#ffffff" },
  { key: "teal", label: "Teal", primary: "#0f766e", secondary: "#0a4f4a", accent: "#f59e0b", ink: "#0b2a28", soft: "#eaf7f5", on: "#ffffff" },
  { key: "charcoal", label: "Charcoal", primary: "#24272e", secondary: "#121418", accent: "#d4a73a", ink: "#1b1d22", soft: "#f2f3f5", on: "#ffffff" },
  { key: "sunset", label: "Sunset", primary: "#d9480f", secondary: "#9c2f05", accent: "#ffd166", ink: "#2d1407", soft: "#fff3ec", on: "#ffffff" },
  { key: "gold", label: "Gold", primary: "#a07514", secondary: "#6b4c08", accent: "#1f2937", ink: "#2a1f06", soft: "#fbf6e9", on: "#ffffff" },
  { key: "purple", label: "Purple", primary: "#5b2a86", secondary: "#3a1858", accent: "#f4c95d", ink: "#21122f", soft: "#f4eefa", on: "#ffffff" },
  { key: "crimson", label: "Crimson", primary: "#b3122e", secondary: "#760b1e", accent: "#1f2a44", ink: "#2c0a10", soft: "#fdecef", on: "#ffffff" },
  { key: "emerald", label: "Emerald", primary: "#047857", secondary: "#064e3b", accent: "#fbbf24", ink: "#062a20", soft: "#e9f8f2", on: "#ffffff" },
  { key: "sky", label: "Sky", primary: "#0369a1", secondary: "#074a70", accent: "#f97316", ink: "#0a2233", soft: "#eaf5fb", on: "#ffffff" },
  { key: "olive", label: "Olive", primary: "#556b2f", secondary: "#38461e", accent: "#e0a526", ink: "#1d240f", soft: "#f2f5ea", on: "#ffffff" },
  { key: "plum", label: "Plum", primary: "#8e2c6b", secondary: "#5e1b46", accent: "#ffd27a", ink: "#2c0d21", soft: "#fbeff6", on: "#ffffff" },
  { key: "slate", label: "Slate", primary: "#3b4a63", secondary: "#253246", accent: "#4fd1c5", ink: "#18202d", soft: "#eff2f6", on: "#ffffff" },
  { key: "coral", label: "Coral", primary: "#e0565b", secondary: "#a83337", accent: "#2b3a67", ink: "#2d1213", soft: "#fdf0f0", on: "#ffffff" },
  // update 98
  { key: "midnight", label: "Midnight", primary: "#1e2a4a", secondary: "#0d1426", accent: "#38bdf8", ink: "#0f172a", soft: "#eef3fb", on: "#ffffff" },
  { key: "wine", label: "Wine & rose gold", primary: "#6d1a36", secondary: "#420e20", accent: "#e7b48f", ink: "#2a0b16", soft: "#fbf0f3", on: "#ffffff" },
  { key: "jade", label: "Jade", primary: "#00715a", secondary: "#004737", accent: "#d9c27a", ink: "#06261e", soft: "#eaf6f2", on: "#ffffff" },
  { key: "copper", label: "Copper", primary: "#9a4a1c", secondary: "#5e2a0d", accent: "#2dd4bf", ink: "#2b1407", soft: "#fbf2ea", on: "#ffffff" },
  { key: "indigo", label: "Indigo", primary: "#3730a3", secondary: "#1e1b6b", accent: "#f472b6", ink: "#16143a", soft: "#efeffd", on: "#ffffff" },
];

export const PATTERNS = [
  { key: "plain", label: "Plain" },
  { key: "waves", label: "Waves" },
  { key: "lines", label: "Diagonal lines" },
  { key: "dots", label: "Dots" },
  { key: "chevrons", label: "Chevrons" },
  { key: "rings", label: "Rings" },
  { key: "hexagons", label: "Honeycomb" },
  { key: "grid", label: "Grid" },
  { key: "triangles", label: "Triangles" },
  { key: "kitenge", label: "Kitenge" },
  { key: "contours", label: "Contours" },
  { key: "guilloche", label: "Guilloche" }, // update 98
  { key: "weave", label: "Weave" },         // update 98
];

/* orientation: L = landscape (85.6 x 54 mm), P = portrait (54 x 85.6 mm) */
export const LAYOUTS = [
  { key: "classic", label: "Classic band", orientation: "L", desc: "A coloured band with the logo and school name across the top, photo on the left." },
  { key: "sidebar", label: "Side band", orientation: "L", desc: "A tall coloured band on the left with the logo and card title." },
  { key: "executive", label: "Executive", orientation: "L", desc: "Full colour with a round photo and a gold ring." },
  { key: "split", label: "Diagonal split", orientation: "L", desc: "A slanted colour panel holding the photo." },
  { key: "minimal", label: "Minimal", orientation: "L", desc: "Mostly white, a large name and a clean line." },
  { key: "ribbon", label: "Corner ribbon", orientation: "L", desc: "White card with coloured corner triangles." },
  { key: "heritage", label: "Heritage frame", orientation: "L", desc: "A patterned frame, serif lettering and an oval photo." },
  { key: "campus", label: "Campus crest", orientation: "L", desc: "A faint crest behind the details and a bold footer." },
  { key: "portrait", label: "Portrait classic", orientation: "P", desc: "Upright card: logo and school on top, large photo in the middle." },
  { key: "arc", label: "Portrait arc", orientation: "P", desc: "Upright card with a curved colour top and a round photo." },
  { key: "badge", label: "Lanyard badge", orientation: "P", desc: "Upright badge with a colour top half and a big photo." },
  { key: "tower", label: "Portrait column", orientation: "P", desc: "Upright card with a side column of colour and stacked details." },
  // update 98
  { key: "passport", label: "Passport", orientation: "L", desc: "Government-style card: fine line-work, a ghost photo and a machine-readable zone with check digits." },
  { key: "aurora", label: "Aurora glass", orientation: "L", desc: "Glowing colour with a round photo and the details on a frosted glass panel." },
  { key: "prestige", label: "Prestige gold", orientation: "L", desc: "Deep colour, a double gold frame, a rosette and serif lettering." },
  { key: "horizon", label: "Horizon waves", orientation: "L", desc: "Clean white top, a big name and layered colour waves along the bottom." },
  { key: "spotlight", label: "Photo spotlight", orientation: "P", desc: "Upright card with the photo across the whole top and a slanted colour band." },
  { key: "vertex", label: "Hexagon vertex", orientation: "P", desc: "Upright card with slanted bands and a hexagon photo." },
];

const P = (k) => PALETTES.find((p) => p.key === k);
const PAT = (k) => PATTERNS.find((p) => p.key === k);
const L = (k) => LAYOUTS.find((l) => l.key === k);

/* Ten colour / pattern pairs for each layout, chosen so each layout looks its best and no two designs repeat. */
const PAIRS = {
  classic: ["navy/waves", "maroon/kitenge", "forest/lines", "royal/dots", "teal/contours", "crimson/chevrons", "purple/hexagons", "sky/rings", "olive/grid", "charcoal/triangles"],
  sidebar: ["emerald/lines", "navy/chevrons", "plum/dots", "sunset/waves", "slate/hexagons", "maroon/grid", "royal/kitenge", "gold/contours", "teal/triangles", "coral/rings"],
  executive: ["charcoal/lines", "navy/contours", "maroon/rings", "forest/hexagons", "purple/waves", "slate/dots", "emerald/kitenge", "crimson/grid", "plum/triangles", "royal/chevrons"],
  split: ["royal/plain", "sunset/dots", "teal/lines", "crimson/waves", "forest/kitenge", "navy/hexagons", "coral/contours", "olive/chevrons", "sky/triangles", "purple/grid"],
  minimal: ["navy/plain", "emerald/plain", "maroon/lines", "charcoal/dots", "sky/waves", "plum/rings", "gold/grid", "teal/hexagons", "slate/chevrons", "coral/triangles"],
  ribbon: ["crimson/plain", "royal/lines", "forest/dots", "gold/waves", "purple/kitenge", "teal/rings", "navy/triangles", "sunset/hexagons", "emerald/contours", "slate/grid"],
  heritage: ["maroon/kitenge", "forest/kitenge", "navy/triangles", "gold/chevrons", "olive/kitenge", "plum/hexagons", "charcoal/kitenge", "crimson/triangles", "teal/chevrons", "sunset/kitenge"],
  campus: ["navy/rings", "forest/grid", "maroon/waves", "royal/hexagons", "charcoal/contours", "purple/lines", "sky/dots", "emerald/chevrons", "coral/kitenge", "olive/triangles"],
  portrait: ["navy/waves", "maroon/lines", "emerald/dots", "royal/contours", "teal/kitenge", "crimson/hexagons", "purple/chevrons", "sky/grid", "charcoal/rings", "gold/triangles"],
  arc: ["royal/waves", "plum/dots", "forest/contours", "sunset/rings", "navy/kitenge", "teal/hexagons", "maroon/triangles", "slate/lines", "coral/chevrons", "emerald/grid"],
  badge: ["charcoal/waves", "sky/lines", "crimson/dots", "olive/hexagons", "purple/rings", "navy/grid", "forest/chevrons", "sunset/contours", "royal/triangles", "plum/kitenge"],
  tower: ["teal/waves", "navy/dots", "maroon/hexagons", "emerald/rings", "slate/kitenge", "royal/grid", "gold/lines", "crimson/contours", "purple/triangles", "sky/chevrons"],
  // update 98
  passport: ["navy/guilloche", "maroon/guilloche", "forest/guilloche", "midnight/guilloche", "wine/weave", "jade/guilloche", "slate/lines", "royal/guilloche", "charcoal/guilloche", "teal/contours"],
  aurora: ["indigo/plain", "royal/waves", "teal/contours", "purple/dots", "midnight/rings", "sunset/plain", "emerald/guilloche", "plum/waves", "sky/hexagons", "coral/plain"],
  prestige: ["charcoal/guilloche", "navy/guilloche", "maroon/guilloche", "wine/weave", "jade/guilloche", "forest/lines", "purple/contours", "plum/weave", "olive/guilloche", "midnight/rings"],
  horizon: ["royal/plain", "crimson/waves", "teal/dots", "sunset/guilloche", "navy/weave", "emerald/lines", "copper/plain", "indigo/chevrons", "sky/contours", "maroon/hexagons"],
  spotlight: ["navy/plain", "crimson/guilloche", "emerald/waves", "indigo/lines", "copper/dots", "charcoal/weave", "royal/contours", "plum/chevrons", "teal/rings", "wine/plain"],
  vertex: ["royal/guilloche", "maroon/triangles", "forest/hexagons", "midnight/lines", "sunset/weave", "purple/plain", "jade/dots", "coral/waves", "slate/chevrons", "copper/kitenge"],
};

/* A design name people can talk about ("Classic band, Navy, Waves"). */
const nameOf = (l, p, pat) => `${l.label} · ${p.label}${pat.key === "plain" ? "" : ` · ${pat.label}`}`;

export const TEMPLATES = LAYOUTS.flatMap((layout) => PAIRS[layout.key].map((pair) => {
  const [pk, patk] = pair.split("/");
  const palette = P(pk);
  const pattern = PAT(patk);
  return {
    id: `${layout.key}-${pk}-${patk}`, layout: layout.key, palette, pattern, orientation: layout.orientation,
    name: nameOf(layout, palette, pattern), layoutLabel: layout.label,
  };
}));

export const TEMPLATE_BY_ID = new Map(TEMPLATES.map((t) => [t.id, t]));

/* Any id of the right shape works, even one not in the curated list (e.g. saved before a list change). */
export function templateById(id) {
  if (TEMPLATE_BY_ID.has(id)) return TEMPLATE_BY_ID.get(id);
  const m = /^([a-z]+)-([a-z]+)-([a-z]+)$/.exec(String(id || ""));
  if (m && L(m[1]) && P(m[2]) && PAT(m[3])) {
    const layout = L(m[1]);
    return { id, layout: layout.key, palette: P(m[2]), pattern: PAT(m[3]), orientation: layout.orientation, name: nameOf(layout, P(m[2]), PAT(m[3])), layoutLabel: layout.label };
  }
  return TEMPLATES[0];
}

export const DEFAULT_STUDENT_TEMPLATE = "classic-navy-waves";
export const DEFAULT_STAFF_TEMPLATE = "executive-charcoal-lines";

/* Card size in millimetres (ISO/IEC 7810 ID-1, the "CR80" PVC card). */
export const CARD_MM = { w: 85.6, h: 54 };
export const sizeOf = (tpl) => (tpl.orientation === "P" ? { w: CARD_MM.h, h: CARD_MM.w } : { w: CARD_MM.w, h: CARD_MM.h });
