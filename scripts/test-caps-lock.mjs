/* update 49: password boxes warn "Caps Lock is on"; usernames are typed exactly (no phone auto-capitals). */
import fs from "node:fs";
import assert from "node:assert/strict";
import { capsFromEvent } from "../src/utils/capsLock.js";

let pass = 0, fail = 0;
const test = (name, fn) => { try { fn(); pass++; console.log("  ok   " + name); } catch (e) { fail++; console.log("  FAIL " + name + "\n       " + e.message); } };
const read = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("reads Caps Lock from keyboard/mouse events, unknown otherwise", () => {
  assert.equal(capsFromEvent({ getModifierState: (k) => k === "CapsLock" }), true);
  assert.equal(capsFromEvent({ getModifierState: () => false }), false);
  assert.equal(capsFromEvent({}), null, "focus events have no modifier state");
  assert.equal(capsFromEvent(null), null);
  assert.equal(capsFromEvent({ getModifierState: () => { throw new Error("x"); } }), null);
});

test("the shared PasswordField shows the note and keeps the caller's own handlers", () => {
  const k = read("src/components/dashboard/DashboardKit.jsx");
  const at = k.indexOf("export function PasswordField");
  const pf = k.slice(at, k.indexOf("AppShell", at));
  assert.match(pf, /useCapsLock\(\)/);
  assert.match(pf, /\{\.\.\.caps\.bind\(rest\)\}/);
  assert.match(pf, /<CapsLockNote on=\{caps\.on\} \/>/);
  const h = read("src/utils/capsLock.js");
  assert.match(h, /own\[name\]\(e\)/, "bind() calls the caller's handler too");
  assert.match(read("src/components/CapsLock.jsx"), /Caps Lock is on/);
});

test("no plain password boxes left without the warning", () => {
  const files = ["src/pages/Student/StudentProfile.jsx", "src/pages/teacher/TeacherProfile.jsx", "src/components/market/ContributorStudio.jsx"];
  for (const f of files) assert.doesNotMatch(read(f), /type="password"/, f);
  assert.match(read("src/pages/Student/TakeEAssessment.jsx"), /<CapsLockNote on=\{examCaps\.on\} \/>/);
  assert.match(read("src/components/eassessment/SebSettingsPanel.jsx"), /<CapsLockNote on=\{quitCaps\.on\} \/>/);
});

test("sign-in username: phones do not add capitals; the hint says capitals matter", () => {
  const l = read("src/pages/Login.jsx");
  const u = l.slice(l.indexOf('id="username"'), l.indexOf("</label>", l.indexOf('id="username"')));
  assert.match(u, /autoCapitalize="none"/);
  assert.match(u, /autoCorrect="off"/);
  assert.match(u, /Capital letters matter/);
});

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
