// Offline mode works quietly (update 77): no "You're offline", "Back online", "Slow connection", "server not answering"
// banners. Saved copies, the offline-school outbox and the sync on reconnect stay.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = (f) => fs.readFileSync(path.join(here, "..", "src", f), "utf8");
const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  ok   ${name}`); }
  catch (e) { failed += 1; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
console.log("quiet offline mode (update 77)");

test("OfflineStatus shows nothing and still syncs the offline pack when the connection comes back", () => {
  const s = code(src("components/OfflineStatus.jsx"));
  assert.match(s, /return null/);
  assert.doesNotMatch(s, /<div|<span|offline-banner|role="status"/);
  assert.match(s, /syncOfflinePack/);
  assert.match(s, /"online"/);
});

test("OfflineSchoolBar shows nothing; its sync / revoke logic stays", () => {
  const s = code(src("components/OfflineSchoolBar.jsx"));
  assert.match(s, /return null/);
  assert.doesNotMatch(s, /<div|<Link|<button/);
  assert.match(s, /offlineSchool|sync/i);
});

test("the learning strip shows only when the learner must choose or work was refused", () => {
  const s = code(src("pages/lms/OfflineStrip.jsx"));
  assert.match(s, /if \(conflicts\.length === 0 && rejected\.length === 0\) return null/);
});

test("no passive offline / slow / not answering wording left in the always-on parts", () => {
  for (const f of ["components/OfflineStatus.jsx", "components/OfflineSchoolBar.jsx", "App.jsx"]) {
    const s = code(src(f));
    for (const w of [/You(?:'|’)re offline/i, /Back online/i, /Slow connection/i, /not answering/i, /Working offline/i]) assert.doesNotMatch(s, w, `${f}: ${w}`);
  }
});

test("the offline features are still wired: saved copies, data saving and the offline school", () => {
  assert.match(src("api.js"), /netQuality|offlineSchool/);
  assert.match(src("App.jsx"), /<OfflineStatus/);
  assert.match(src("App.jsx"), /<OfflineSchoolBar/);
});

test("learning pages and the exam page stay calm when the line drops", () => {
  assert.match(code(src("pages/lms/lmsKit.jsx")), /export function SavedCopy\(\{ at \}\) \{\s*return null;/);
  assert.doesNotMatch(src("pages/lms/OfflinePacks.jsx"), /You are offline\. Packs/);
  const exam = src("pages/Student/TakeEAssessment.jsx");
  assert.doesNotMatch(exam, /"Offline\. Your answers are saved/);
  assert.doesNotMatch(exam, /"Could not reach the server\. Answers are safe/);
  assert.match(exam, /Saved on this device\. Doravo sends your answers by itself\./);
});

test("the Android app no longer pops up offline notices", () => {
  const a = fs.readFileSync(path.join(here, "../../../apps/android/src/ke/co/doravocore/app/MainActivity.java"), "utf8");
  assert.doesNotMatch(a, /snack\.show\("Back online"/);
  assert.doesNotMatch(a, /snack\.show\("You are offline/);
  const l = fs.readFileSync(path.join(here, "../../../apps/android/src/ke/co/doravocore/app/LoaderView.java"), "utf8");
  assert.doesNotMatch(l, /Slow connection/);
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
