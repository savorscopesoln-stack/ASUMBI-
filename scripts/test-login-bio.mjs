// Update 78: the login page's fingerprint options. Phones get a big fingerprint button in place of the Username box;
// computers show nothing about fingerprints unless the computer can do it and it was turned on there.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bioName } from "../src/utils/bioName.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = (f) => fs.readFileSync(path.join(here, "..", f), "utf8");
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  ok   ${name}`); }
  catch (e) { failed += 1; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
console.log("login fingerprint options (update 78)");
const L = src("src/pages/Login.jsx");
const P = src("src/utils/passkey.js");

test("the button is named after the computer's own check", () => {
  assert.equal(bioName({ platform: "Win32", userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" }), "Windows Hello");
  assert.equal(bioName({ userAgentData: { platform: "Windows" }, userAgent: "" }), "Windows Hello");
  assert.equal(bioName({ platform: "MacIntel", userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)" }), "Touch ID");
  assert.equal(bioName({ platform: "Linux armv8l", userAgent: "Mozilla/5.0 (Linux; Android 14)" }), "fingerprint or face");
  assert.equal(bioName({ platform: "MacIntel", userAgent: "Mozilla/5.0 (iPad; CPU OS 17_0)" }), "fingerprint or face");
  assert.equal(bioName(null), "fingerprint or face");
});

test("computer: no fingerprint button unless the computer can do it AND it was turned on here", () => {
  assert.match(L, /\{passkeyOk && !onPhone && bioSetHere && \(/);
  assert.match(L, /`Sign in with \$\{bioName\(\)\}`/);
  assert.doesNotMatch(L, /\{passkeyOk && \(\s*<Button/);
  assert.doesNotMatch(L, />\s*Sign in with fingerprint or face\s*</);
  // turned on here = registered or signed in with a passkey on this device; a failed passkey clears it
  assert.match(P, /registerThisDevice[\s\S]{0,400}markBioHere\(\)/);
  assert.match(P, /export async function signInWithPasskey\(\)[\s\S]{0,500}markBioHere\(\)/);
  assert.match(L, /forgetBioHere\(\); setBioSetHere\(false\)/);
});

test("computer: passkeys the browser already holds are offered in the Username box (no button)", () => {
  assert.match(L, /autoComplete=\{usesAppKey\(\) \? "username" : "username webauthn"\}/);
  assert.match(P, /useBrowserAutofill: true/);
  assert.match(P, /browserSupportsWebAuthnAutofill\(\)/);
  assert.match(L, /return \(\) => \{ live = false; cancelPasskeyAutofill\(\); \}/);
  // nothing shows before a passkey is picked: a slow or failing server stays silent
  assert.match(P, /\} catch \(err\) \{ throw named\(friendly\(err\), "AbortError"\); \}/);
  assert.match(L, /if \(live && e\?\.name !== "AbortError"\) setError\(e\.message\);/);
});

test("phone: a big fingerprint button in place of the Username and Password boxes", () => {
  assert.match(L, /const phoneBio = onPhone && passkeyOk && !usePassword;/);
  assert.match(L, /\{!mfaStep && phoneBio \? \(\s*<div className="lg-bio">/);
  assert.match(L, /className=\{`lg-bio-btn\$\{scanning \? " is-scanning" : ""\}`\} onClick=\{loginWithPasskey\}/);
  assert.match(L, /<Fingerprint size=\{64\}/);
  assert.match(L, /window\.matchMedia\("\(pointer: coarse\)"\)\.matches && window\.matchMedia\("\(max-width: 820px\)"\)\.matches/);
  assert.match(L, /if \(usesAppKey\(\)\) return true;/);
});

test("phone: pressing it says to touch the fingerprint sensor, read out by screen readers", () => {
  assert.match(L, /aria-live="polite">\s*\{scanning \? "Touch the fingerprint sensor to sign in"/);
  assert.match(L, /const loginWithPasskey = async \(\) => \{\s*setLoading\(true\);\s*setScanning\(true\);/);
  assert.match(L, /finally \{\s*setLoading\(false\);\s*setScanning\(false\);/);
});

test("phone: username and password stay one press away, and fingerprint one press back", () => {
  assert.match(L, /setUsePassword\(true\); \}\} disabled=\{scanning\}>\s*Use username and password/);
  assert.match(L, /\{passkeyOk && onPhone && usePassword && \([\s\S]{0,200}Use fingerprint instead/);
  // not set up on this phone: told why, and the boxes open
  assert.match(L, /if \(usesAppKey\(\) && !appKeyReady\(\)\) \{ setUsePassword\(true\); \}/);
  assert.match(L, /Not set up yet\? Sign in with your password, then turn it on\./);
  assert.match(L, /autoFocus=\{!onPhone \|\| usePassword\}/);
});

test("the big button keeps the house colours and is easy to press", () => {
  const css = src("src/components/dashboard/DashboardKit.jsx");
  assert.match(css, /\.lg-bio-btn \{ width: 168px; height: 168px;[^}]*color: #8B1E2D/);
  assert.match(css, /\.lg-bio-alt \{[^}]*min-height: 44px/);
  assert.match(css, /prefers-reduced-motion: reduce\) \{ \.lg-bio-btn\.is-scanning \{ animation: none; \} \}/);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
