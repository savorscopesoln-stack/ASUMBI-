/* Run: node scripts/test-offline-pack.mjs   (update 8: installed app — saved copy, confirm-it's-you, install steps) */
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createOfflinePack, packable, packKey, ownerOf, scrub, PACK_PREFIX, PACK_INDEX, PACK_MAX_AGE_MS } from "../src/utils/offlinePack.js";
import { createReauthController, reauthMessage, isReauthError } from "../src/utils/reauth.js";
import { installPlatform, INSTALL_STEPS } from "../src/utils/pwaInstall.js";

let n = 0, failed = 0;
const test = async (name, fn) => {
  try { await fn(); n++; console.log("  ok  ", name); }
  catch (e) { failed++; console.log("  FAIL", name, "\n      ", e.message); }
};
const memStorage = () => {
  const m = new Map();
  return {
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    _m: m,
  };
};

console.log("offlinePack / reauth / install");

await test("allowlist: the screens a student / teacher can open offline", () => {
  for (const u of ["/timetable/student/me", "/api/notifications", "/attendance-checkin/me/history", "/leave-outs/student?studentId=4",
    "/student/marks", "/report-card-source", "/student/positions", "/student-fees/me", "/student/main-exams/dashboard", "/student/main-exams/7/timetable", "/meals/my/4"]) {
    assert.ok(packable(u, "student"), u);
  }
  for (const u of ["/timetable/teacher/me", "/teacher/profile", "/notifications", "/attendance-checkin/staff/me"]) assert.ok(packable(u, "teacher"), u);
  assert.ok(!packable("/timetable/teacher/me", "student"), "rules are per role");
});

await test("never saved: exams, money movement, marks entry, auth; and nothing for admins / finance", () => {
  for (const u of ["/e-assessments", "/e-assessments/5/questions", "/e-assessments/results/5", "/offline-exams/me/today", "/student-fees/me/intents/3",
    "/student-fees/me/pay/mpesa", "/marks/12", "/paper-marks/exams", "/auth/refresh", "/attendance-checkin/me/today", "/lms/courses"]) {
    assert.ok(!packable(u, "student") && !packable(u, "teacher"), u);
  }
  assert.ok(packable("/e-assessments/grading-system", "student"), "grading bands are reference data");
  for (const role of ["admin", "sub_admin", "module_admin", "finance", ""]) assert.ok(!packable("/notifications", role), role);
  assert.equal(ownerOf({ role: "admin", id: 1 }), null);
  assert.equal(ownerOf({ role: "student", id: 4, examOnly: true }), null, "an exam-only session never saves");
  assert.equal(ownerOf({ role: "Student", id: 4, tenant: "eregi" }), "eregi:student:4");
});

await test("keys: inline query and params agree, order does not matter", () => {
  assert.equal(packKey("/student/marks?studentId=4", { reportCard: 1 }), packKey("/api/student/marks", { reportCard: "1", studentId: 4 }));
  assert.notEqual(packKey("/student/marks", { studentId: 4 }), packKey("/student/marks", { studentId: 5 }));
});

await test("save / read for the owner only; another sign-in on the phone wipes the previous person's copy", () => {
  const st = memStorage(); let t = 1000;
  const p = createOfflinePack({ storage: st, now: () => t });
  assert.ok(p.save("d:student:4", "k1", { rows: [1, 2] }, { url: "/student/marks", params: { studentId: 4 } }));
  assert.deepEqual(p.read("d:student:4", "k1").data, { rows: [1, 2] });
  assert.equal(p.read("d:student:5", "k1"), null, "someone else cannot read it");
  assert.deepEqual(p.entries("d:student:4").map((e) => e.url), ["/student/marks"]);
  p.save("d:teacher:9", "k2", { x: 1 });
  assert.equal(p.read("d:student:4", "k1"), null);
  assert.ok(![...st._m.keys()].some((k) => k === PACK_PREFIX + "k1"), "the old body is gone from storage");
  assert.equal(p.lastUpdated("d:teacher:9"), 1000);
});

await test("wipe (sign-out) removes every saved body and the index; nothing else in storage is touched", () => {
  const st = memStorage(); st.setItem("theme", "dark");
  const p = createOfflinePack({ storage: st });
  p.save("d:student:4", "a", [1]); p.save("d:student:4", "b", [2]);
  p.wipe();
  assert.deepEqual([...st._m.keys()], ["theme"]);
  assert.equal(st.getItem(PACK_INDEX), null);
});

await test("secrets are stripped, size caps and the 30-day age limit hold", () => {
  assert.deepEqual(scrub({ name: "A", password: "x", nested: [{ token: "t", ok: 1 }] }), { name: "A", nested: [{ ok: 1 }] });
  const st = memStorage(); let t = 0;
  const p = createOfflinePack({ storage: st, now: () => t, maxChars: 200, maxEntries: 2 });
  assert.equal(p.save("o", "big", "x".repeat(500)), false, "too big: not saved");
  p.save("o", "a", 1); t = 1; p.save("o", "b", 2); t = 2; p.save("o", "c", 3);
  assert.equal(p.read("o", "a"), null, "oldest evicted at the entry cap");
  assert.ok(p.read("o", "c"));
  t = 2 + PACK_MAX_AGE_MS + 1;
  assert.equal(p.read("o", "c"), null, "older than the sign-in: not shown");
});

await test("confirm-it's-you: several waiting requests share ONE panel; complete resolves all, cancel rejects all", async () => {
  const c = createReauthController();
  const seen = [];
  c.subscribe((i) => seen.push(i ? i.action : null));
  const a = c.request({ reason: "critical", action: "vote" });
  const b = c.request({ reason: "critical", action: "marks" });
  assert.equal(a, b);
  assert.equal(c.current().action, "vote");
  c.complete("tok");
  assert.equal(await a, "tok");
  assert.deepEqual(seen, ["vote", null]);
  const d = c.request({ reason: "stale" });
  c.cancel();
  await assert.rejects(d, (e) => e.reauthCancelled === true);
  assert.equal(c.current(), null);
});

await test("panel wording and error detection", () => {
  assert.match(reauthMessage({ reason: "critical", action: "pay_fees" }), /to pay fees/);
  assert.match(reauthMessage({ reason: "stale" }), /12 hours/);
  assert.ok(isReauthError({ response: { status: 401, data: { code: "REAUTH_REQUIRED" } } }));
  assert.ok(!isReauthError({ response: { status: 401, data: { message: "Token expired" } } }), "a dead session is not a confirmation");
});

await test("install steps per platform (iPhone Safari / other iPhone browsers / Android / desktop; iPadOS reports a Mac)", () => {
  assert.equal(installPlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/604.1"), "ios-safari");
  assert.equal(installPlatform("Mozilla/5.0 (iPhone) CriOS/120 Safari"), "ios-other");
  assert.equal(installPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Safari", 5), "ios-safari");
  assert.equal(installPlatform("Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile"), "android");
  assert.equal(installPlatform("Mozilla/5.0 (Windows NT 10.0) Chrome/120"), "desktop");
  for (const k of Object.keys(INSTALL_STEPS)) assert.equal(INSTALL_STEPS[k].length, 2);
});

await test("service worker v3: the manifest and app icons are cached, school data still never", () => {
  const mod = { exports: {} };
  vm.runInNewContext(fs.readFileSync(new URL("../public/lms-sw.js", import.meta.url), "utf8"), { module: mod, URL });
  const sw = mod.exports;
  const req = (path, mode = "no-cors") => ({ method: "GET", url: "https://x.test" + path, mode, headers: { get: () => null } });
  assert.equal(sw.CACHE, "doravo-lms-shell-v3");
  assert.equal(sw.classify(req("/manifest.webmanifest"), "https://x.test"), "static");
  assert.equal(sw.classify(req("/assets/app-icon-512.png"), "https://x.test"), "static");
  assert.equal(sw.classify(req("/api/student/marks"), "https://x.test"), null);
  assert.equal(sw.classify(req("/student", "navigate"), "https://x.test"), "shell");
});

console.log(`\n${n} passed, ${failed} failed`);
if (failed) process.exit(1);
