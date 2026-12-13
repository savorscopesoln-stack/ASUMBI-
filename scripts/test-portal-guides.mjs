/* Run: node scripts/test-portal-guides.mjs   (update 50)
   Guides of the portals outside the school menu: Teacher Docs (/schemes), contributors (/contribute),
   Live Classes for the public (/learn) and Doravo Finance (/finance).
   Every label a guide points at must exist in that portal's source, every { guide } hook must be a
   data-guide attribute there, and the player must be allowed to run on those pages. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PORTAL_GUIDES, PORTAL_GUIDE_BY_ID, PORTAL_CATEGORY_ORDER, portalGuideMinutes } from "../src/guides/guidesPortals.js";
import { STANDALONE_PORTALS, isStandalonePortal, standalonePortalFor } from "../src/guides/standalonePortals.js";
import { GUIDES } from "../src/guides/guides.js";
import { matchPage, guideCovers, startsOn, leadSkip } from "../src/guides/guideEngine.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const readAll = (dir) => fs.readdirSync(path.join(root, dir)).filter((f) => /\.(jsx?|mjs)$/.test(f)).map((f) => read(path.join(dir, f))).join("\n");
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  ok   ${name}`); }
  catch (e) { failed += 1; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
const list = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);
const ACTS = new Set(["click", "type", "choose", "look"]);
const SPEC_KEYS = new Set(["guide", "tab", "button", "field", "heading", "headingOnly", "css", "text", "within", "last", "hint"]);

const backendFormats = fs.existsSync(path.join(root, "..", "backend", "utils", "profDocFormats.js")) ? fs.readFileSync(path.join(root, "..", "backend", "utils", "profDocFormats.js"), "utf8") : "";
const SOURCES = {
  docs: [readAll("src/pages/teacherDocs"), read("src/components/profDocs/ProfDocsWorkspace.jsx"), read("src/components/profDocs/TermFit.jsx"), backendFormats].join("\n"),
  contribute: [read("src/pages/market/ContributorPortal.jsx"), readAll("src/components/market"), read("src/components/live/LiveManager.jsx")].join("\n"),
  learn: [read("src/pages/live/LearnPortal.jsx"), read("src/components/live/LearnParts.jsx")].join("\n"),
  finance: [readAll("src/pages/finance"), read("src/components/market/MarketDesk.jsx"), read("src/components/live/LiveDesk.jsx"), read("src/components/teacherDocs/TeacherDocsDesk.jsx"), read("src/components/festive/FestiveDesk.jsx"), read("src/components/festive/PosterStudio.jsx"), read("src/components/schools/SchoolsDesk.jsx"), read("src/components/schools/MiniSchoolsPanel.jsx"), readAll("src/components/finance")].join("\n"),
};
const app = read("src/App.jsx");
const appRoutes = [...app.matchAll(/path="([^"]+)"/g)].map((m) => m[1]);
const portalGuidesSrc = read("src/guides/PortalGuides.jsx");
const iconNames = new Set((portalGuidesSrc.match(/const ICONS = \{([^}]+)\}/) || [, ""])[1].split(",").map((x) => x.trim()).filter(Boolean));
const norm = (s) => String(s).replace(/\s+/g, " ").trim();

console.log("Portal guides (update 50)");

test("the portals and their pages", () => {
  assert.deepEqual(Object.keys(STANDALONE_PORTALS).sort(), ["contribute", "docs", "finance", "learn"]);
  for (const [p, want] of [["/schemes", "docs"], ["/schemes/my", "docs"], ["/schemes/doc/12", "docs"], ["/schemes/terms", "docs"], ["/contribute", "contribute"], ["/learn", "learn"], ["/learn/class/4", "learn"], ["/learn/room/9", "learn"], ["/finance", "finance"], ["/finance/", "finance"]]) {
    assert.equal(standalonePortalFor(p), want, p);
  }
  for (const p of ["/", "/login", "/schemesx", "/teacher/professional-documents", "/professional-documents", "/learning", "/financex", "/fees"]) assert.equal(standalonePortalFor(p), null, p);
  assert.ok(isStandalonePortal("docs") && !isStandalonePortal("teacher") && !isStandalonePortal(null));
  for (const [k, v] of Object.entries(STANDALONE_PORTALS)) assert.ok(appRoutes.includes(v.home), `${k} home ${v.home} is a route in App.jsx`);
});

test("every portal has guides; ids are unique and never clash with the school guides", () => {
  for (const p of Object.keys(STANDALONE_PORTALS)) assert.ok(PORTAL_GUIDES.filter((g) => g.portal === p).length >= 3, `${p} has at least 3 guides`);
  const ids = PORTAL_GUIDES.map((g) => g.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate id");
  const school = new Set(GUIDES.map((g) => g.id));
  for (const id of ids) assert.ok(!school.has(id), `${id} clashes with a school guide`);
  assert.equal(Object.keys(PORTAL_GUIDE_BY_ID).length, ids.length);
});

for (const g of PORTAL_GUIDES) {
  test(`${g.portal} · ${g.id}`, () => {
    assert.ok(isStandalonePortal(g.portal), "portal");
    assert.ok((PORTAL_CATEGORY_ORDER[g.portal] || []).includes(g.cat), `category "${g.cat}" listed for ${g.portal}`);
    assert.ok(iconNames.has(g.icon), `icon ${g.icon} is in PortalGuides ICONS`);
    assert.ok(g.title && g.title.length <= 60, `title ≤ 60 (${g.title.length})`);
    assert.ok(g.summary && g.summary.length <= 110, `summary ≤ 110 (${g.summary.length})`);
    assert.ok(!g.route, "no school menu route");
    assert.ok(g.steps.length >= 3, "at least 3 steps");
    assert.ok(g.steps[0].go, "first step opens the portal page");
    assert.ok(portalGuideMinutes(g) >= 1);
    for (const p of g.pages || []) assert.ok(appRoutes.some((r) => r.toLowerCase() === p.toLowerCase()), `pages: ${p} is a route`);
    const src = SOURCES[g.portal];
    g.steps.forEach((s, i) => {
      const at = `step ${i + 1}`;
      if (s.go) {
        assert.equal(standalonePortalFor(s.go), g.portal, `${at}: go ${s.go} is a ${g.portal} page`);
        assert.ok(appRoutes.includes(s.go.split("?")[0]), `${at}: go ${s.go} is a route in App.jsx`);
        assert.ok(s.title && s.body, `${at}: a go step without a menu writes its own title and body`);
      } else {
        assert.ok(ACTS.has(s.act), `${at}: act ${s.act}`);
        assert.ok(s.title && s.body, `${at}: title and body`);
        assert.ok(!(s.final && s.safe), `${at}: a final step is never pressed for you`);
        if (s.act === "type") assert.ok(s.example != null, `${at}: type needs an example`);
        // Show me presses a safe step's target: a fallback must never be a button that saves, pays or sends
        if (s.safe) for (const spec of list(s.to)) for (const w of list(spec.button)) assert.ok(!/^(save|submit|create|send|delete|pay|generate)/i.test(w), `${at}: safe step points at "${w}"`);
        assert.ok(list(s.to).length, `${at}: to`);
      }
      if (s.title) assert.ok(s.title.length <= 60, `${at}: title ≤ 60`);
      for (const spec of list(s.to)) {
        for (const k of Object.keys(spec)) assert.ok(SPEC_KEYS.has(k), `${at}: unknown key ${k}`);
        if (spec.guide) assert.ok(src.includes(`data-guide="${spec.guide}"`), `${at}: data-guide="${spec.guide}" exists in the ${g.portal} source`);
        if (spec.css) {
          const classes = [...spec.css.matchAll(/\.([a-z][\w-]*)/gi)].map((m) => m[1]);
          for (const c of classes) assert.ok(src.includes(c), `${at}: class ${c} exists in the ${g.portal} source`);
        }
        for (const k of ["tab", "button", "field", "heading", "text"]) {
          if (spec[k] == null) continue;
          const want = list(spec[k]);
          assert.ok(want.some((w) => src.includes(w) || norm(src).includes(norm(w))), `${at}: ${k} ${JSON.stringify(spec[k])} exists in the ${g.portal} source`);
        }
      }
    });
  });
}

test("plain words, like the manual: 'press' not 'click', no 'please'", () => {
  for (const g of PORTAL_GUIDES) for (const s of g.steps) {
    const t = `${s.title || ""} ${s.body || ""}`;
    assert.ok(!/\bclick(ing|ed)?\b/i.test(t), `${g.id}: "${s.title}" says click (use press)`);
    assert.ok(!/\bplease\b/i.test(t), `${g.id}: "${s.title}" says please`);
  }
});

test("guides are listed for the page they start on (\"For this page\")", () => {
  const docsScheme = PORTAL_GUIDE_BY_ID["docs-scheme"];
  assert.ok(guideCovers(docsScheme, "/schemes/my"));
  assert.ok(startsOn(docsScheme, "/schemes/my"));
  assert.ok(!startsOn(docsScheme, "/schemes"));
  assert.ok(guideCovers(PORTAL_GUIDE_BY_ID["learn-find"], "/learn/class/7"), "class pages are covered");
  assert.ok(guideCovers(PORTAL_GUIDE_BY_ID["learn-my"], "/learn/room/7"), "the live lesson is covered");
  assert.ok(matchPage("/learn/class/7", "/learn/class/:id"));
  assert.equal(leadSkip(docsScheme.steps, 1, "/schemes/my"), false);
});

test("the player runs on these portals (GuideHost, GuideOverlay)", () => {
  const host = read("src/components/GuideHost.jsx");
  assert.match(host, /from "\.\.\/guides\/standalonePortals"/);
  assert.match(host, /standalonePortalFor\(pathname\) === st\.portal/);
  assert.match(host, /if \(standalone\) return <Suspense fallback=\{null\}><GuideOverlay \/><\/Suspense>/);
  const ov = read("src/guides/GuideOverlay.jsx");
  assert.match(ov, /GUIDE_BY_ID\[st\.id\] \|\| PORTAL_GUIDE_BY_ID\[st\.id\]/);
  assert.match(ov, /else if \(!plan\) for \(const s of specs\)/, "go steps find the portal's own top-bar button");
  assert.match(ov, /step\.title \? \{ title: step\.title/, "go steps without a menu use their own text");
  assert.match(ov, /\?guides=1/, "More guides reopens the portal's list");
  assert.match(ov, /\.td-top, \.lp-top/, "targets are scrolled below the portal top bars");
  // the school NavBar stays hidden on these public pages (they have their own top bars)
  const nav = read("src/utils/navbarRoutes.js");
  for (const r of ['"/schemes"', '"/schemes/"', '"/learn"', '"/learn/"', '"/contribute"']) assert.ok(nav.includes(r), `${r} still has no school NavBar`);
});

test("each portal shows its Guides button", () => {
  const pages = {
    docs: read("src/pages/teacherDocs/TeacherDocsPortal.jsx"),
    learn: read("src/pages/live/LearnPortal.jsx"),
    contribute: read("src/pages/market/ContributorPortal.jsx"),
    finance: read("src/pages/finance/FinanceDashboard.jsx"),
  };
  for (const [p, s] of Object.entries(pages)) {
    assert.match(s, /import PortalGuides from "\.\.\/\.\.\/guides\/PortalGuides"/, `${p} imports PortalGuides`);
    assert.ok(s.includes(`<PortalGuides portal="${p}"`), `${p} renders <PortalGuides portal="${p}">`);
  }
  assert.equal((pages.contribute.match(/<PortalGuides portal="contribute"/g) || []).length, 2, "studio header and the sign-up page");
  // the top bars and the sticky panels stay below the guide step bar
  assert.match(pages.docs, /\.td-top \{ position: sticky; top: var\(--guide-dock-h, 0px\)/);
  const sticky = read("src/components/StickyUnder.jsx");
  assert.match(sticky, /var\(--guide-dock-h, 0px\)\)`\)/, "--sticky-top includes the step bar");
  // StickyUnder must come AFTER the top bar: before it, the ref was empty and --sticky-top was never set,
  // so Preview free / Save / PDF / Word / Excel slid under the Teacher Docs bar (update 50 fix)
  for (const [p, cls] of [["docs", "td-top"], ["learn", "lp-top"]]) {
    const s = pages[p];
    assert.match(s, /import StickyUnder from "\.\.\/\.\.\/components\/StickyUnder"/, `${p} uses the shared StickyUnder`);
    const h = s.indexOf(`<header className="${cls}" ref={topRef}`), e = s.indexOf("</header>", h), u = s.indexOf("<StickyUnder target={topRef} />");
    assert.ok(h > 0 && e > h && u > e, `${p}: <StickyUnder> is rendered after </header>`);
    assert.ok(!/function StickyUnder/.test(s), `${p}: no local copy`);
  }
  assert.match(pages.learn, /\.lp-top \{ position: sticky; top: var\(--guide-dock-h, 0px\)/);
  assert.match(portalGuidesSrc, /createPortal\(/, "the list is portalled out of blurred sticky headers");
  assert.match(portalGuidesSrc, /guideState\.start\(g\.id, mode, g\.portal\)/);
});

test("update 51: Teacher Docs log in first, label kept on phones; festive guides in Finance", () => {
  const td = read("src/pages/teacherDocs/TeacherDocsPortal.jsx");
  assert.match(td, /function Gate\(\{ api, meta, start = "login", onToken, onClose \}\) \{\n  const \[mode, setMode\] = useState\(start\)/, "the log-in form opens first");
  assert.match(td, /\.td-nav button\.cta span \{ display: inline; \}/, "Log in keeps its label on phones");
  assert.ok(td.includes('data-guide="td-signin" onClick={() => setGate(true)}><LogIn size={15} /> <span>Log in</span>'));
  assert.ok(td.includes('"Create an account"') && td.includes("No account yet?"), "sign-up is offered after the log-in form");
  assert.ok(!/tabs=\{\[\{ key: "signup", label: "Create an account" \}/.test(td), "no sign-up-first tabs");
  for (const id of ["docs-login", "fin-festive", "fin-posters"]) assert.ok(PORTAL_GUIDE_BY_ID[id], id);
  const fin = read("src/pages/finance/FinanceDashboard.jsx");
  assert.ok(fin.includes('<span className="fin-inst-name">Festive themes</span>') && fin.includes('platformView === "festive" && <FestiveDesk api={API} />'));
  const desk = read("src/components/festive/FestiveDesk.jsx");
  for (const t of ["Now", "Calendar", "Settings", "Posters", "Audit"]) assert.ok(desk.includes(`label: "${t}"`), t);
  assert.ok(read("src/components/festive/PosterStudio.jsx").includes("Download PNG"));
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
