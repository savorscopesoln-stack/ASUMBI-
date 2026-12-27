// Update 78/79: the login page's fingerprint options. Phones get a big fingerprint button BELOW the Username and Password boxes;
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
  assert.match(L, /\{!parentAccount && passkeyOk && !onPhone && bioSetHere && \(/);
  assert.match(L, /`Sign in with \$\{bioName\(\)\}`/);
  assert.doesNotMatch(L, /\{passkeyOk && \(\s*<Button/);
  assert.doesNotMatch(L, />\s*Sign in with fingerprint or face\s*</);
  // turned on here = registered or signed in with a passkey on this device; a failed passkey clears it
  assert.match(P, /registerThisDevice[\s\S]{0,400}markBioHere\(\)/);
  assert.match(P, /export async function signInWithPasskey\(\)[\s\S]{0,500}markBioHere\(\)/);
  assert.match(L, /forgetBioHere\(\); setBioSetHere\(false\)/);
});

test("computer: passkeys the browser already holds are offered in the Username box (no button)", () => {
  assert.match(L, /autoComplete=\{parentAccount \? "tel" : usesAppKey\(\) \? "username" : "username webauthn"\}/);
  assert.match(P, /useBrowserAutofill: true/);
  assert.match(P, /browserSupportsWebAuthnAutofill\(\)/);
  assert.match(L, /return \(\) => \{ live = false; cancelPasskeyAutofill\(\); \}/);
  // nothing shows before a passkey is picked: a slow or failing server stays silent
  assert.match(P, /\} catch \(err\) \{ throw named\(friendly\(err\), "AbortError"\); \}/);
  assert.match(L, /if \(live && e\?\.name !== "AbortError"\) setError\(e\.message\);/);
});

test("phone (update 79): the boxes always show, with the big round fingerprint button below them", () => {
  assert.match(L, /const phoneBio = !parentAccount && onPhone && passkeyOk;/);
  assert.doesNotMatch(L, /usePassword/);
  assert.match(L, /\{!mfaStep \? \(\s*<form onSubmit=\{login\}/);
  const form = L.slice(L.indexOf("<form onSubmit={login}"), L.indexOf("</form>", L.indexOf("<form onSubmit={login}")));
  assert.ok(form.indexOf('id="username"') < form.indexOf("{phoneBio && ("), "button sits below the Username box");
  assert.ok(form.indexOf('id="password"') < form.indexOf("{phoneBio && ("), "button sits below the Password box");
  assert.match(form, /className=\{`lg-bio-btn\$\{scanning \? " is-scanning" : ""\}`\} onClick=\{pressBio\}/);
  assert.match(L, /<Fingerprint size=\{56\}/);
  assert.match(L, /window\.matchMedia\("\(pointer: coarse\)"\)\.matches && window\.matchMedia\("\(max-width: 820px\)"\)\.matches/);
  assert.match(L, /if \(usesAppKey\(\)\) return true;/);
  assert.match(L, /autoFocus=\{!onPhone\}/);
});

test("phone: pressing it says to touch the fingerprint sensor, read out by screen readers", () => {
  assert.match(L, /aria-live="polite">\s*\{scanning\s*\? \(enrolling \? "Touch the fingerprint sensor to set up fingerprint sign-in" : "Touch the fingerprint sensor to sign in"\)/);
  assert.match(L, /const loginWithPasskey = async \(\) => \{\s*setLoading\(true\);\s*setScanning\(true\);/);
  assert.match(L, /finally \{\s*setLoading\(false\);\s*setScanning\(false\);/);
});

test("phone: set up here = fingerprint sign-in; not set up = sign in with the typed password, then set it up", () => {
  assert.match(L, /if \(bioSetHere\) \{ cancelPasskeyAutofill\(\); loginWithPasskey\(\); return; \}/);
  assert.match(L, /if \(!username\.trim\(\) \|\| !password\) \{\s*setError\("To set up fingerprint sign-in, type your username and password above, then press the fingerprint\."\)/);
  assert.match(L, /enrolRef\.current = true;\s*login\(null\);/);
  assert.match(L, /const enrol = enrolRef\.current;/);
  // set up only after a normal sign-in, never before the first-sign-in password change
  const i = L.indexOf("const login = async");
  const body = L.slice(i, L.indexOf("const verifyMfaCode", i));
  assert.ok(body.indexOf("if (user.mustChangePassword)") < body.indexOf("if (enrol) await enrolHere(user);"));
  assert.match(body, /if \(enrol\) await enrolHere\(user\);\s*finishSignIn\(user\);/);
  assert.match(L, /await registerThisDevice\(usesAppKey\(\) \? "Android phone \(app\)" : "Phone"\);\s*rememberBioUser\(user, username\);\s*setBioSetHere\(true\);/);
  assert.match(L, /\{bioSetHere \? "Sign in with fingerprint" : "Set up fingerprint"\}/);
  // no longer set up (key removed, fingerprints changed): the button goes back to setting it up
  assert.match(L, /if \(usesAppKey\(\) && !appKeyReady\(\)\) \{ setBioSetHere\(false\); \}/);
});

test("app: remembers the person who uses fingerprint; each time the app opens one scan signs in", () => {
  assert.match(P, /export function rememberBioUser\(user, username\)/);
  assert.match(P, /localStorage\.removeItem\(HERE\); localStorage\.removeItem\(WHO\);/);
  assert.match(L, /rememberedUsername\(account, usesAppKey\(\) && bioHere\(\) \? bioUser\(\) : null\)/);
  assert.match(L, /if \(account && account !== "parent" && ready && !manual && !signedIn && !autoBio\.current && \(!remembered\?\.role \|\| accountMatches\(account, remembered\.role\)\)\)/);
  assert.match(L, /loginWithPasskeyRef\.current\?\.\(\);/);
  assert.match(L, /sign in as \$\{bioUser\(\)\.first\}/);
});

test("the big button keeps the house colours and is easy to press", () => {
  const css = src("src/components/dashboard/DashboardKit.jsx");
  assert.match(css, /\.lg-bio-btn \{ min-width: 148px; min-height: 96px;[^}]*border: 0;[^}]*background: transparent; color: #8B1E2D;[^}]*box-shadow: none;/, "update 80: no circle around the fingerprint");
  assert.doesNotMatch(css, /\.lg-bio-btn \{[^}]*border-radius: 50%/);
  assert.match(css, /\.lg-or::before, \.lg-or::after \{/);
  assert.match(css, /\.lg-bio-alt \{[^}]*min-height: 44px/);
  assert.match(css, /prefers-reduced-motion: reduce\) \{ \.lg-bio-btn\.is-scanning svg \{ animation: none; \} \}/);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
