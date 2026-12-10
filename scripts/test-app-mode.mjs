/* Run: node scripts/test-app-mode.mjs   (no framework — plain node:assert)
   Update 44: the Doravo app set up from www.doravocore.co.ke/schemes is the Teacher Docs app: only Teacher Docs and
   the contributor marketplace open (src/utils/appMode.js, components/SchemesModeGate.jsx). A browser is never locked. */
import assert from "node:assert/strict";
import fs from "node:fs";
import { inDoravoApp, modeFromSearch, syncAppMode, schemesMode, allowedInSchemes, APP_MODE_KEY, SCHOOL_SIGNIN, goToSchoolSignIn } from "../src/utils/appMode.js";
import { clearSignedInData } from "../src/utils/deviceKeep.js";

let n = 0, failed = 0;
const test = (name, fn) => { try { fn(); n++; console.log("  ok  ", name); } catch (e) { failed++; console.log("  FAIL", name, "\n      ", e.stack || e.message); } };
const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } }; };
const androidApp = { DoravoNative: {}, navigator: { userAgent: "Mozilla/5.0 (Linux; Android 14) DoravoApp/1.5.0 (Android)" } };
const windowsUa = { navigator: { userAgent: "Mozilla/5.0 (Windows NT 10.0) DoravoApp/1.5.0 (Windows)" } };
const browser = { navigator: { userAgent: "Mozilla/5.0 (Linux; Android 14) Chrome/130" } };

test("inside the app: the native bridge or the app's user-agent tag; a browser is not the app", () => {
  assert.equal(inDoravoApp(androidApp), true);
  assert.equal(inDoravoApp(windowsUa), true);
  assert.equal(inDoravoApp(browser), false);
});

test("?app=schemes turns the mode on inside the app, ?app=core turns it off", () => {
  const st = mem();
  assert.equal(modeFromSearch("?app=schemes"), "schemes");
  assert.equal(modeFromSearch("?x=1&app=core"), "core");
  assert.equal(modeFromSearch("?app=other"), null);
  assert.equal(syncAppMode("?app=schemes", { win: androidApp, storage: st }), "schemes");
  assert.equal(st.getItem(APP_MODE_KEY), "schemes");
  assert.equal(syncAppMode("", { win: androidApp, storage: st }), "schemes", "it stays on with no ?app=");
  assert.equal(schemesMode({ win: androidApp, storage: st }), true);
  assert.equal(syncAppMode("?app=core", { win: androidApp, storage: st }), "core");
  assert.equal(st.getItem(APP_MODE_KEY), null);
});

test("a normal browser is never locked, even with ?app=schemes or a stored mode", () => {
  const st = mem({ [APP_MODE_KEY]: "schemes" });
  assert.equal(syncAppMode("?app=schemes", { win: browser, storage: st }), "core");
  assert.equal(schemesMode({ win: browser, storage: st }), false);
});

test("pages of the Teacher Docs app: Teacher Docs, the marketplace, a contributor's live room, verification links", () => {
  for (const p of ["/schemes", "/schemes/my", "/schemes/doc/12", "/schemes/terms", "/contribute", "/learn/room/5", "/verify/doc/x/y"]) assert.equal(allowedInSchemes(p), true, p);
  for (const p of ["/", "/login", "/admin/dashboard", "/teacher", "/teacher/marketplace", "/student", "/learn", "/plans", "/schemesx"]) assert.equal(allowedInSchemes(p), false, p);
});

test("signing out of a school account keeps the app's mode (it belongs to the device)", () => {
  const st = mem({ [APP_MODE_KEY]: "schemes", token: "t", user: "{}" });
  clearSignedInData(st);
  assert.equal(st.getItem(APP_MODE_KEY), "schemes");
  assert.equal(st.getItem("token"), null);
});

test("wiring: the gate wraps the routes; Teacher Docs offers the app and the switch; the app's sign-in page offers Teacher Docs", () => {
  const app = fs.readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
  assert.ok(/<SchemesModeGate>\s*<Routes/.test(app) && /<\/Routes>\s*<\/SchemesModeGate>/.test(app));
  const portal = fs.readFileSync(new URL("../src/pages/teacherDocs/TeacherDocsPortal.jsx", import.meta.url), "utf8");
  assert.ok(portal.includes("/schemes?app=schemes") && portal.includes("goToSchoolSignIn()") && portal.includes("APP_DOWNLOADS") && portal.includes("/contribute"));
  const login = fs.readFileSync(new URL("../src/pages/Login.jsx", import.meta.url), "utf8");
  assert.ok(/inDoravoApp\(\)\s*&&/.test(login) && login.includes("/schemes?app=schemes"));
  const nav = fs.readFileSync(new URL("../src/components/NavBar.jsx", import.meta.url), "utf8");
  assert.ok(nav.includes("!schemesMode()"));
});

test("update 63: the way back to the school sign-in turns the mode off and needs no Teacher Docs login", () => {
  assert.equal(SCHOOL_SIGNIN, "/login?app=core");
  const st = mem({ [APP_MODE_KEY]: "schemes" });
  let went = "";
  const win = { ...androidApp, location: { assign: (u) => { went = u; } } };
  goToSchoolSignIn(win);
  assert.equal(went, SCHOOL_SIGNIN);
  const [path, query] = went.split("?");
  assert.equal(syncAppMode("?" + query, { win: androidApp, storage: st }), "core", "the mode is off when /login opens");
  assert.equal(allowedInSchemes(path), false, "so the gate must not be in force, and it is not");
  assert.doesNotThrow(() => goToSchoolSignIn(null));
});

test("update 63 wiring: the button is in the Teacher Docs top bar and under both sign-in forms, outside the signed-in pages", () => {
  const portal = fs.readFileSync(new URL("../src/pages/teacherDocs/TeacherDocsPortal.jsx", import.meta.url), "utf8");
  const bar = portal.slice(portal.indexOf('<header className="td-top"'), portal.indexOf("</header>"));
  assert.ok(bar.includes('<SchoolSignInLink variant="bar" />'), "top bar");
  const bi = bar.indexOf("<SchoolSignInLink"), si = bar.indexOf("{signedIn ?");
  assert.ok(bi > 0 && si > bi, "not inside the signed-in branch");
  const gate = portal.slice(portal.indexOf("function Gate("), portal.indexOf("/* ---------------- signed in"));
  assert.ok(gate.includes("<SchoolSignInLink />"), "Teacher Docs log in / create account");
  const contrib = fs.readFileSync(new URL("../src/pages/market/ContributorPortal.jsx", import.meta.url), "utf8");
  const cgate = contrib.slice(contrib.indexOf("function Gate("));
  assert.ok(cgate.includes("<SchoolSignInLink"), "contributor sign-in");
  const link = fs.readFileSync(new URL("../src/components/SchoolSignInLink.jsx", import.meta.url), "utf8");
  assert.ok(link.includes("goToSchoolSignIn()") && link.includes("School sign-in"));
});

console.log(`\n${n} passed, ${failed} failed`);
if (failed) process.exit(1);
