/* Update 51 — Festive poster studio: every preset x every look x every size renders a clean SVG. */
import { renderPoster, PRESETS, SIZES, SIZE_IDS, DESIGNS, exportSize, presetsForSize } from "../src/festive/posters.js";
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

t("60 presets over 40 designs (update 56: 30 more); every preset size exists; a size shows every design", () => {
  ok(PRESETS.length === 60, `got ${PRESETS.length}`);
  ok(DESIGNS.length === 40 && new Set(DESIGNS.map((d) => d.id)).size === 40, "40 different designs");
  for (const p of PRESETS) ok(SIZES[p.size], p.size);
  ok(new Set(PRESETS.map((p) => `${p.design}/${p.size}`)).size === 60, "presets are all different");
  ok(PRESETS.map((p) => p.n).join() === Array.from({ length: 60 }, (_, i) => i + 1).join(), "numbered 1 to 60");
  ok(new Set(PRESETS.slice(30).map((p) => p.design)).size === 30, "31 to 60 are the 30 new designs");
  for (const s of SIZE_IDS) { const l = presetsForSize(s); ok(l.length === 40 && l.every((p) => p.size === s), s); }
  ok(presetsForSize("all") === PRESETS);
});
t("every design shows the brand big: logo disc and the name in capitals, inside the poster", () => {
  for (const d of DESIGNS) for (const size of SIZE_IDS) {
    const { w: W, h: H } = SIZES[size];
    const svg = renderPoster({ design: d.id, size, look: "jamhuri", greeting: "Happy Jamhuri Day", brand: { show: true, name: "Doravo Core", site: "doravocore.co.ke", logo: "data:image/png;base64,AAAA" } });
    const tag = `${d.id}/${size}`;
    ok(/data-brand="(chip|band|stack)"/.test(svg), tag + " brand mark");
    ok(svg.includes(">DORAVO CORE</text>") && svg.includes("doravocore.co.ke"), tag + " name + site");
    const img = svg.match(/<image href="data:image\/png;base64,AAAA" x="([\d.-]+)" y="([\d.-]+)" width="([\d.]+)"/);
    ok(img, tag + " logo");
    const [x, y, w] = img.slice(1).map(Number);
    ok(w >= Math.min(W, H) * 0.06, `${tag} logo too small (${w})`);
    ok(x >= 0 && y >= 0 && x + w <= W && y + w <= H, `${tag} logo outside the poster`);
    const name = [...svg.matchAll(/font-size="([\d.]+)" letter-spacing="[\d.]+" fill="[^"]+">DORAVO CORE</g)].map((m) => +m[1]);
    ok(name.length && name[0] >= Math.min(W, H) * 0.03, `${tag} name too small (${name[0]})`);
    const off = renderPoster({ design: d.id, size, look: "jamhuri", greeting: "Hi", brand: { show: false } });
    ok(!/data-brand=/.test(off), tag + " brand can be switched off");
  }
});
t("the studio uses the square Doravo mark and lists every design", () => {
  const st = fs.readFileSync(new URL("../src/components/festive/PosterStudio.jsx", import.meta.url), "utf8");
  ok(st.includes('urlToDataUrl("/assets/doravo-core-lockup.png")'), "square logo");
  ok(st.includes("presetsForSize(sizeFilter)"));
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
  ok(count === 40 * 12 * 6);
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
