// Update 96: "Forgot your password?" on every sign-in page (school, Teacher Docs, Marketplace, Live Classes) and
// Finance > Notification settings. Source checks: the same three-step component everywhere, no pop-up, the right portal.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = (f) => fs.readFileSync(path.join(here, "..", f), "utf8");
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  ok   ${name}`); }
  catch (e) { failed += 1; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
console.log("forgot password + Finance notification settings (update 96)");
const F = src("src/components/auth/ForgotPassword.jsx");
const L = src("src/pages/Login.jsx");
const PAGES = {
  school: L,
  tdocs: src("src/pages/teacherDocs/TeacherDocsPortal.jsx"),
  market: src("src/pages/market/ContributorPortal.jsx"),
  live: src("src/pages/live/LearnPortal.jsx"),
};

test("the component asks for a code, then the code and the new password, then sends the person back to sign in", () => {
  assert.match(F, /api\.post\("\/auth\/forgot\/request", \{ portal, username: name\.trim\(\), contact: contact\.trim\(\) \}\)/);
  assert.match(F, /api\.post\("\/auth\/forgot\/complete", \{ requestId: sent\.requestId, code, password: pw \}\)/);
  assert.match(F, /autoComplete="one-time-code"/);
  assert.match(F, /Send a new code in \$\{wait\} s/);
  assert.match(F, /The two passwords are not the same/);
});

test("every sign-in page shows the link and the component with its own portal", () => {
  for (const [portal, s] of Object.entries(PAGES)) {
    assert.match(s, /import ForgotPassword, \{ ForgotLink \} from "[./]+components\/auth\/ForgotPassword"/, portal);
    assert.match(s, new RegExp(`<ForgotPassword[\\s\\S]{0,80}portal="${portal}"`), portal);
    assert.match(s, /<ForgotLink /, portal);
  }
});

test("school sign-in: parents may leave the contact box empty; staff and students give the phone or email on record", () => {
  assert.match(L, /contactOptionalForPhone/);
  assert.match(L, /Students: your own phone number/);
  assert.match(F, /contactOptionalForPhone && \/\^\[\+\\d\(\]/);
});

test("Login still finishes a sign-in in exactly three places, and the old 'ask the administrator' line is gone", () => {
  assert.equal((L.match(/finishSignIn\(user\)/g) || []).length, 3);
  assert.doesNotMatch(L, /Forgot your password\? Ask your school administrator to reset it\. Parents: ask the school office\./);
});

test("Doravo's portals ask for an 8-character password with letters and numbers", () => {
  for (const p of ["tdocs", "market", "live"]) assert.match(PAGES[p], /minLength=\{8\}/, p);
});

test("no pop-up: the reset replaces the form in place", () => {
  assert.doesNotMatch(F, /position:\s*"fixed"|PageOverlay|createPortal/);
});

const D = src("src/pages/finance/FinanceDashboard.jsx");
const N = src("src/components/finance/NotifyDesk.jsx");
test("Finance has a Notification settings view backed by /finance/notify-settings", () => {
  assert.match(D, /setPlatformView\("notify"\)/);
  assert.match(D, /\{platformView === "notify" && <NotifyDesk api=\{API\} \/>\}/);
  assert.match(N, /api\.get\("\/finance\/notify-settings"\)/);
  assert.match(N, /api\.put\("\/finance\/notify-settings", body\)/);
  assert.match(N, /\/finance\/notify-settings\/test/);
  assert.match(N, /\/finance\/notify-settings\/ledger/);
});

test("secrets are typed into password boxes and never pre-filled", () => {
  assert.match(N, /type="password" autoComplete="new-password" value=\{secrets\[k\]\}/);
  assert.match(N, /for \(const k of SECRET_FIELDS\) if \(secrets\[k\]\) body\[k\] = secrets\[k\];/);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
