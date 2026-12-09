/* Update 51 — Festive poster studio: every preset x every look x every size renders a clean SVG. */
import { renderPoster, PRESETS, SIZES, SIZE_IDS, DESIGNS, exportSize } from "../src/festive/posters.js";
import { LOOK_IDS, LOOKS, lookOf } from "../src/festive/looks.js";
import { festiveQuiet, hideKey, readCache, writeCache, particleCount, FESTIVE_CACHE_MS } from "../src/festive/festiveUtil.js";
import fs from "fs";
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("  ok", name); } catch (e) { fail++; console.log("  FAIL", name, "-", e.message); } };
const ok = (c, m) => { if (!c) throw new Error(m || "assertion failed"); };

function wellFormed(svg) {
  const tags = svg.replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "").replace(/<\?[\s\S]*?\?>/g, "").replace(/<!--[\s\S]*?-->/g, "").match(/<\/?[a-zA-Z][^>]*?\/?>/g) || [];
  const st = [];
  for (const g of tags) {
    if (g.endsWith("/>")) continue;
    const name = g.match(/^<\/?([a-zA-Z][\w:-]*)/)[1];
    if (g.startsWith("</")) { if (st.pop() !== name) return `mismatched </${name}>`; } else st.push(name);
  }
  return st.length ? `unclosed <${st.at(-1)}>` : null;
}

t("30 presets over 10 designs; every preset size exists", () => {
  ok(PRESETS.length === 30, `got ${PRESETS.length}`);
  ok(DESIGNS.length === 10);
  for (const p of PRESETS) ok(SIZES[p.size], p.size);
  ok(new Set(PRESETS.map((p) => `${p.design}/${p.size}`)).size === 30, "presets are all different");
});
t("12 looks, each with full colours", () => {
  ok(LOOK_IDS.length === 12);
  for (const id of LOOK_IDS) for (const k of ["deep", "accent", "gold", "light", "ink", "motif", "overlay"]) ok(LOOKS[id][k], `${id}.${k}`);
  ok(lookOf("nope") === LOOKS.christmas);
});
t("HD export sizes", () => {
  ok(SIZE_IDS.length === 6);
  for (const id of SIZE_IDS) { const e = exportSize(id); ok(Math.min(e.w, e.h) >= 1080 * 1.1 || id === "banner", `${id} ${e.w}x${e.h}`); }
  ok(exportSize("a4").w === 2480);
});
let count = 0;
t("every design x look x size renders well-formed, no NaN/undefined", () => {
  for (const d of DESIGNS) for (const look of LOOK_IDS) for (const size of SIZE_IDS) {
    const svg = renderPoster({ design: d.id, size, look, greeting: "Happy Holidays", sub: "From our school family to yours.", from: "Kisumu Day School", brand: { show: true, name: "Kisumu Day School", site: "kisumuday.sc.ke" } });
    const tag = `${d.id}/${look}/${size}`;
    ok(svg.startsWith("<svg") && svg.trim().endsWith("</svg>"), tag + " shape");
    ok(!/NaN|undefined|null|\[object/.test(svg), tag + " bad value");
    const w = wellFormed(svg); ok(!w, `${tag} ${w}`);
    const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
    ok(new Set(ids).size === ids.length, tag + " duplicate ids");
    for (const m of svg.matchAll(/url\(#([^)]+)\)/g)) ok(ids.includes(m[1]), `${tag} missing #${m[1]}`);
    count++;
  }
  ok(count === 10 * 12 * 6);
});
t("text is escaped and long greetings still fit", () => {
  const svg = renderPoster({ design: "royal", size: "square", look: "diwali", greeting: `Tom & Jerry's <"best"> wishes`, sub: "a < b & c > d", from: "R&D", brand: { show: true, name: "A&B School", site: "x.ke" } });
  ok(!/<"best">|a < b|R&D|A&B/.test(svg), "raw text leaked");
  ok(/&amp;/.test(svg) && /&lt;/.test(svg));
  ok(!wellFormed(svg));
  const long = renderPoster({ design: "burst", size: "banner", look: "mashujaa", greeting: "Happy Mashujaa Day to every hero in our school", sub: "x ".repeat(60) });
  ok(!wellFormed(long) && !/NaN/.test(long));
});
t("custom look object, logo data URL and fontCss are embedded", () => {
  const svg = renderPoster({ design: "minimal", size: "portrait", look: { ...LOOKS.easter, label: "Prize day" }, greeting: "Well done", brand: { show: true, name: "S", logo: "data:image/png;base64,AAAA" }, fontCss: "@font-face{font-family:'X'}", idPrefix: "p7" });
  ok(svg.includes("data:image/png;base64,AAAA"));
  ok(svg.includes("@font-face"));
  ok(/id="p7/.test(svg));
});
t("rendering is deterministic", () => {
  const o = { design: "confetti", size: "story", look: "newyear", greeting: "Happy New Year" };
  ok(renderPoster(o) === renderPoster(o));
});
t("app layer: quiet on exam pages and in exam mode; hide per festival per day; cache", () => {
  for (const p of ["/take-assessment", "/take-assessment/12", "/e-assessments", "/exam-room", "/exam-timetable"]) ok(festiveQuiet(p, false), p);
  for (const p of ["/", "/finance", "/schemes", "/admin-dashboard"]) ok(!festiveQuiet(p, false), p);
  ok(festiveQuiet("/finance", true), "exam mode");
  ok(hideKey({ id: "christmas", day: "2026-12-05" }) === "doravo_festive_hide:christmas:2026-12-05" && hideKey(null) === "");
  const mem = { v: {}, getItem(k) { return this.v[k] ?? null; }, setItem(k, x) { this.v[k] = String(x); } };
  ok(readCache(mem) === null);
  writeCache(mem, { id: "diwali" }, 1000);
  ok(readCache(mem, 2000).active.id === "diwali");
  ok(readCache(mem, 1000 + FESTIVE_CACHE_MS + 1) === null, "stale cache refetches");
  ok(particleCount("snow", 1440, 860, "light") < particleCount("snow", 1440, 860, "normal"));
  ok(particleCount("snow", 390, 800, "light") < particleCount("snow", 1920, 1080, "light"), "fewer on phones");
});
t("app layer files: overlay never blocks presses, honours reduced motion, mounted in App", () => {
  const layer = fs.readFileSync(new URL("../src/festive/FestiveLayer.jsx", import.meta.url), "utf8");
  ok(/\.fst-canvas \{[^}]*pointer-events: none/.test(layer));
  ok(layer.includes("prefers-reduced-motion: reduce"));
  ok(layer.includes("/festive/public"));
  const app = fs.readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
  ok(app.includes('import FestiveLayer from "./festive/FestiveLayer";') && app.includes("<FestiveLayer />"));
  const eng = fs.readFileSync(new URL("../src/festive/overlayEngine.js", import.meta.url), "utf8");
  ok(eng.includes("visibilitychange") && eng.includes("cancelAnimationFrame"));
  for (const f of ["PlayfairDisplay.woff2", "PlayfairDisplay-Italic.woff2", "GreatVibes.woff2", "Montserrat.woff2", "OFL.txt"]) ok(fs.existsSync(new URL(`../public/fonts/posters/${f}`, import.meta.url)), f);
});
console.log(`\nfestive posters: ${pass}/${pass + fail} passed (${count} renders)`);
process.exit(fail ? 1 : 0);
