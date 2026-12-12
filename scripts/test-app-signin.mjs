// Android app 1.6.0 fingerprint / face sign-in, frontend side (update 77): utils/nativeBio.js with a pretend phone,
// plus checks that the login page, "Confirm it's you" and sign-out use it.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = (f) => fs.readFileSync(path.join(here, "..", f), "utf8");
let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed += 1; console.log(`  ok   ${name}`); }
  catch (e) { failed += 1; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
console.log("app fingerprint / face sign-in (update 77)");

/* a pretend phone: answers through window.__doravoBio like MainActivity */
const calls = [];
const phone = { info: { ok: true, key: true }, answer: { ok: true, keyId: "k".repeat(24), signature: "c2ln" } };
globalThis.window = {
  DoravoNative: {
    bioInfo: () => JSON.stringify(phone.info),
    bioSign: (id, text) => { calls.push(["sign", text]); setTimeout(() => window.__doravoBio(id, JSON.stringify(phone.answer)), 5); },
    bioEnrol: (id, text) => { calls.push(["enrol", text]); setTimeout(() => window.__doravoBio(id, JSON.stringify({ ok: true, keyId: "k".repeat(24), publicKey: "cHVi", signature: "c2ln" })), 5); },
    bioForget: () => calls.push(["forget"]),
  },
};
const B = await import("../src/utils/nativeBio.js");

await test("the app's bridge is found and asked whether this phone has a key", () => {
  assert.equal(B.nativeBioSupported(), true);
  assert.deepEqual(B.nativeBioInfo(), { ok: true, key: true });
  phone.info = { ok: true, key: false };
  assert.deepEqual(B.nativeBioInfo(), { ok: true, key: false });
  phone.info = { ok: true, key: true };
});

await test("sign: the text goes to the phone and its answer comes back", async () => {
  const r = await B.nativeBioSign("doravo-app-key|login|abc");
  assert.equal(r.ok, true);
  assert.equal(r.signature, "c2ln");
  assert.deepEqual(calls.at(-1), ["sign", "doravo-app-key|login|abc"]);
});

await test("a cancelled scan comes back as an error, not a hang", async () => {
  phone.answer = { ok: false, error: "cancel" };
  const r = await B.nativeBioSign("doravo-app-key|login|x");
  assert.deepEqual(r, { ok: false, error: "cancel" });
  phone.answer = { ok: true, keyId: "k".repeat(24), signature: "c2ln" };
});

await test("several requests at once each get their own answer", async () => {
  const [a, b] = await Promise.all([B.nativeBioSign("doravo-app-key|login|1"), B.nativeBioEnrol("doravo-app-key|register|2")]);
  assert.equal(a.ok, true);
  assert.equal(b.publicKey, "cHVi");
});

await test("an older app (no bio bridge) falls back to website passkeys", () => {
  const keep = window.DoravoNative;
  window.DoravoNative = { signedIn() {} };
  assert.equal(B.nativeBioSupported(), false);
  assert.deepEqual(B.nativeBioInfo(), { ok: false, key: false });
  window.DoravoNative = keep;
});

await test("passkey.js: the same functions use the app key inside the app", () => {
  const s = src("src/utils/passkey.js");
  for (const route of ["/auth/app-key/register/options", "/auth/app-key/register/verify", "/auth/app-key/login", "/auth/app-key/reauth"]) assert.ok(s.includes(route), route);
  assert.match(s, /export async function registerThisDevice[\s\S]*nativeBioSupported\(\)\) return appRegister\(\)/);
  assert.match(s, /export async function signInWithPasskey[\s\S]*nativeBioSupported\(\)\) return appSign\("login"\)/);
  assert.match(s, /export async function reauthWithPasskey[\s\S]*nativeBioSupported\(\)\) return appSign\("reauth"\)/);
  assert.match(s, /KEY_UNKNOWN[\s\S]*nativeBioForget\(\)/, "a key removed on the server is forgotten on the phone");
});

await test("login page: in the app, one scan and you are in (not right after pressing Sign out)", () => {
  const s = src("src/pages/Login.jsx");
  assert.match(s, /usesAppKey\(\)/);
  assert.match(s, /appKeyReady\(\)/);
  assert.match(s, /loginWithPasskeyRef\.current\?\.\(\)/);
  assert.match(s, /dv:signed-out/);
  assert.match(src("src/utils/signOut.js"), /if \(!reason\)[^\n]*dv:signed-out/);
});

await test("Confirm it's you uses the shared helper (app key or passkey)", () => {
  const s = src("src/components/ReauthPanel.jsx");
  assert.match(s, /reauthWithPasskey\(\)/);
  assert.doesNotMatch(s, /startAuthentication/);
});

await test("the app is told on every start whether someone is signed in (for the app lock)", () => {
  assert.match(src("src/utils/nativeApp.js"), /export function nativeSession\(\)[\s\S]*call\("session", on\)/);
  assert.match(src("src/main.jsx"), /if \(inApp\(\)\) nativeSession\(\)/);
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
