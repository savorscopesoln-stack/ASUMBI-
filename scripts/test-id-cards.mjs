// Update 95: ID cards (120 designs, Code 128, card printer / A4 PDFs, QR check), the visitor book page, and
// selling each module on its own (Finance -> Modules & plan -> Stand-alone).
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { TEMPLATES, LAYOUTS, PALETTES, PATTERNS, templateById, DEFAULT_STUDENT_TEMPLATE, DEFAULT_STAFF_TEMPLATE, sizeOf } from "../src/pages/idcards/templates.js";
import { encode128, symbols128, cleanForBarcode, CODE128_PATTERNS } from "../src/pages/idcards/code128.js";
import { a4Slots, perSheet } from "../src/pages/idcards/sheetLayout.js";
import { cardData, SAMPLE_PERSON, SAMPLE_STAFF } from "../src/pages/idcards/cardFields.js";

let n = 0;
const t = async (name, fn) => { await fn(); n += 1; console.log("  ✓", name); };
const read = (p) => fs.readFileSync(p, "utf8");
const require = createRequire(import.meta.url);
Object.assign(process.env, { DB_USER: "x", DB_PASSWORD: "x", DB_SERVER: "localhost", DB_NAME: "x", JWT_SECRET: "abcdefghijklmnopqrstuvwxyz0123456789" });

await t("at least 100 unique designs, ids the backend accepts, both shapes, every layout / colour / pattern used", () => {
  assert.ok(TEMPLATES.length >= 100, `only ${TEMPLATES.length}`);
  const ids = TEMPLATES.map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate ids");
  assert.equal(new Set(TEMPLATES.map((x) => x.name)).size, ids.length, "duplicate names");
  for (const id of ids) assert.match(id, /^[a-z0-9-]{2,40}$/); // backend services/idcards rule
  assert.ok(TEMPLATES.some((x) => x.orientation === "P") && TEMPLATES.some((x) => x.orientation === "L"));
  for (const l of LAYOUTS) assert.ok(TEMPLATES.some((x) => x.layout === l.key), l.key);
  for (const p of PALETTES) assert.ok(TEMPLATES.some((x) => x.palette.key === p.key), p.key);
  for (const p of PATTERNS) assert.ok(TEMPLATES.some((x) => x.pattern.key === p.key), p.key);
  assert.ok(ids.includes(DEFAULT_STUDENT_TEMPLATE) && ids.includes(DEFAULT_STAFF_TEMPLATE));
  assert.equal(templateById("no-such-design").id, TEMPLATES[0].id);
  assert.deepEqual(sizeOf({ orientation: "L" }), { w: 85.6, h: 54 }); // CR80
  assert.deepEqual(sizeOf({ orientation: "P" }), { w: 54, h: 85.6 });
  const renderer = read("src/pages/idcards/renderCard.js");
  for (const l of LAYOUTS) assert.ok(new RegExp(`\\n  ${l.key}\\(ctx, W, H, u, t, d, a\\)`).test(renderer), `no drawing for ${l.key}`);
});

await t("Code 128 set B: checksum, start / stop, width of every symbol", () => {
  assert.equal(CODE128_PATTERNS.length, 106);
  assert.ok(CODE128_PATTERNS.every((p) => [...p].reduce((a, b) => a + Number(b), 0) === 11));
  assert.deepEqual(symbols128("Wikipedia"), [104, 55, 73, 75, 73, 80, 69, 68, 73, 65, 88]); // known checksum 88
  const bars = encode128("ADM/2026/0142");
  assert.equal(bars.reduce((a, b) => a + b, 0), 11 * (13 + 2) + 13);
  assert.equal(cleanForBarcode("Adm\u00e9 12\n"), "Adm 12");
});

await t("A4 sheets: 10 landscape / 9 portrait cards inside the page, backs mirrored", () => {
  assert.equal(perSheet("L"), 10);
  assert.equal(perSheet("P"), 9);
  for (const o of ["L", "P"]) {
    const s = a4Slots(o);
    const m = a4Slots(o, { mirror: true });
    assert.equal(s.length, perSheet(o));
    for (const r of s) assert.ok(r.x >= 5 && r.y >= 5 && r.x + r.w <= 205 && r.y + r.h <= 292, JSON.stringify(r));
    for (let i = 0; i < s.length; i += 1) {
      assert.equal(m[i].y, s[i].y);
      assert.ok(Math.abs((s[i].x + s[i].w / 2) + (m[i].x + m[i].w / 2) - 210) < 0.05, "back not behind its front");
    }
  }
  const pdf = read("src/pages/idcards/exportPdf.js");
  assert.ok(pdf.includes('format === "pvc"') && pdf.includes("[w, h]") && pdf.includes('["front", "back"]'));
});

await t("card fields: titles, labels, privacy switches, expiry", () => {
  const s = cardData(SAMPLE_PERSON, { studentExpiry: "2027-12-31", showResidence: false }, { name: "Ojola Mixed" });
  assert.equal(s.numberLabel, "ADM NO.");
  assert.equal(s.title, "STUDENT IDENTITY CARD");
  assert.equal(s.residence, "");
  assert.equal(s.expiresOn, "2027-12-31");
  assert.equal(s.schoolName, "Ojola Mixed");
  const f = cardData(SAMPLE_STAFF, { showGender: false, staffTitle: "STAFF PASS" }, {}, { code: "IDC-1", serial: 3, expiresOn: "", verifyUrl: "https://x/verify/doc/s/IDC-1" });
  assert.equal(f.numberLabel, "STAFF NO.");
  assert.equal(f.title, "STAFF PASS");
  assert.equal(f.gender, "");
  assert.equal(f.code, "IDC-1");
  assert.equal(f.serial, 3);
  assert.equal(f.expiresOn, "");
});

await t("pages: keys, routes, menu hubs with their own module", () => {
  const perms = read("src/permissions.js");
  const app = read("src/App.jsx");
  const hubs = read("src/moduleHubs.js");
  const { PAGE_KEYS } = require("../../backend/utils/pages.js");
  for (const [k, r, mod] of [["ID Cards", "/id-cards", "idcards"], ["Visitors", "/visitors", "visitors"]]) {
    assert.ok(PAGE_KEYS.includes(k), k);
    assert.ok(perms.includes(`route: "${r}"`), k);
    assert.ok(hubs.includes(`page: "${k}", route: "${r}", module: "${mod}"`), k);
    assert.ok(app.includes(`path="${r}"`) && app.includes(`page="${k}"`), k);
  }
  assert.ok(app.includes('import("./pages/idcards/IdCards")') && app.includes('import("./pages/visitors/Visitors")'));
  assert.ok(hubs.includes('id: "library-stores", label: "Library & stores", Icon: LibraryIcon, module: "library"'));
});

await t("ID cards page: system or typed-in people, both print formats, reprint, cancel with a reason", () => {
  const s = read("src/pages/idcards/IdCards.jsx");
  for (const call of ['API.get("/id-cards/people"', 'API.post("/id-cards/issue"', 'API.get("/id-cards/cards"', "/id-cards/cards/${c.id}/revoke", 'API.put("/id-cards/settings"', 'API.get("/id-cards/summary"']) assert.ok(s.includes(call), call);
  assert.ok(s.includes('print("pvc")') && s.includes('print("a4")'));
  assert.ok(s.includes("<ManualForm") && s.includes("manual: {"));
  assert.ok(s.includes("useConfirm") && s.includes("<ConfirmProvider>") && s.includes("danger: true"));
  assert.ok(s.includes("reason.trim().length < 3"));
  assert.ok(!/position:\s*fixed/.test(s));
  const loader = read("src/pages/idcards/cardData.js");
  assert.ok(loader.includes('responseType: "blob"')); // photos come through the API, so the canvas is not tainted
});

await t("visitor book: own page on /api/visitors, the Gate page shows it only while licensed", () => {
  const v = read("src/pages/visitors/Visitors.jsx");
  assert.ok(v.includes('<GateVisitors base="/visitors" />'));
  const g = read("src/components/gate/GateVisitors.jsx");
  assert.ok(g.includes('base = "/gate/visitors"') && g.includes("API.get(base,") && g.includes("API.post(base,") && g.includes("${base}/${v.id}/out"));
  const gate = read("src/pages/GatePage.jsx");
  assert.ok(gate.includes('useModules().has("visitors", null, true)') && gate.includes("{visitorsOn && <GateVisitors />}"));
});

await t("Finance: stand-alone licence for single modules", () => {
  const s = read("src/components/finance/ModulesPanel.jsx");
  assert.ok(s.includes("/finance/institutions/${tenantKey}/standalone"));
  assert.ok(s.includes('p === "standalone"'));
  assert.ok(s.includes("Apply stand-alone"));
  const mods = read("src/hooks/useModules.js");
  for (const k of ["idcards", "visitors", "library", "stores", "care", "parents", "academics"]) assert.ok(mods.includes(`"${k}"`), k);
});

await t("landing page: every new module has a card and its own page, plans and FAQ mention them, phone layout", async () => {
  const L = await import("../src/config/landingContent.js");
  const F = await import("../src/config/featurePages.js");
  const slugs = ["id-cards", "parent-portal", "student-care", "library", "stores-assets", "visitor-book"];
  for (const slug of slugs) {
    assert.ok(L.FEATURE_INDEX.some((f) => f.slug === slug), `card ${slug}`);
    const page = F.getFeature(slug);
    assert.ok(page && page.title && page.desc.length <= 170 && page.answer && page.highlights.length >= 4 && page.faqs.length >= 2, `page ${slug}`);
    for (const r of page.related) assert.ok(F.getFeature(r), `${slug} related ${r}`);
  }
  assert.equal(L.MODULE_COUNT, L.FEATURE_INDEX.length);
  assert.equal(L.MODULE_COUNT_WORD, "Nineteen");
  assert.equal(L.lowerName("ID cards"), "ID cards");
  assert.equal(L.lowerName("Learning (LMS)"), "learning (LMS)");
  const matrix = L.PLAN_MATRIX.rows.map((r) => r[0]).join(" | ");
  for (const k of ["ID cards", "Library", "Stores & assets", "Visitor book", "Parent portal", "Student care"]) assert.ok(matrix.includes(k), k);
  assert.ok(/bought on its own/.test(L.PLAN_NOTE));
  assert.ok(L.FAQS.some(([q]) => /ID cards/.test(q)) && L.FAQS.some(([q]) => /just one module/.test(q)));
  const landing = read("src/pages/Landing.jsx");
  assert.ok(landing.includes("{MODULE_COUNT_WORD} modules") && !landing.includes("Ten modules"));
  const styles = read("src/config/landingStyles.js");
  assert.ok(/max-width:640px\)\{\s*§ \.feat-grid\{ gap:12px; \}[\s\S]*§ \.feat ul\{ display:none; \}/.test(styles), "compact module cards on phones");
  const prev = read("src/components/LandingPreviews.jsx");
  for (const k of ["idcards:", "parents:", "care:", "library:", "stores:", "visitors:"]) assert.ok(prev.includes(k), k);
});

console.log(`\n${n} ID card / visitor / stand-alone / landing checks passed`);
