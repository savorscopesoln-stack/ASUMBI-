import assert from "node:assert/strict";
import fs from "node:fs";
import { LOGIN_ACCOUNTS, LOGIN_ACCOUNT_KEY, accountFromSearch, accountLoginPath, accountMatches, accountForRole, destinationForAccount, explicitAccountMismatch, forgetLoginAccount, pickerRequested, readLoginAccount, rememberLoginAccount, rememberedUsername, resolveLoginAccount } from "../src/utils/loginAccounts.js";
import { clearSignedInData } from "../src/utils/deviceKeep.js";
import { blankResitSchedule, eatInput, eatInputToIso, formatResitTime, resitInstant, resitSchedulePayload, resitWindowState } from "../src/utils/resitSchedule.js";

let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`  ✓ ${name}`); };
const src = (p) => fs.readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
const now = Date.parse("2026-12-25T08:00:00Z");

test("six direct account choices and independent Teacher Docs", () => {
  assert.deepEqual(LOGIN_ACCOUNTS.map((a) => a.id), ["student", "teacher", "parent", "admin", "staff", "professional"]);
  assert.equal(LOGIN_ACCOUNTS.find((a) => a.id === "professional").label, "Professional Documents");
  const picker = src("components/auth/AccountPicker.jsx");
  assert.match(picker, /LOGIN_ACCOUNTS\.map/);
  assert.match(picker, /onSelect\("docs"\)/);
  assert.doesNotMatch(picker, /setProfessional|\bprofessional\b\s*\?/);
  const login = src("pages/Login.jsx");
  assert.match(login, /id === "docs"/);
  assert.match(login, /inDoravoApp\(\) \? "\/schemes\?app=schemes" : "\/schemes"/);
});

test("direct account URLs, legacy staff shortcut and browser Back state", () => {
  assert.equal(accountFromSearch("?account=student"), "student");
  assert.equal(accountFromSearch("?account=professional"), "professional");
  assert.equal(accountFromSearch("?staff=1"), "staff");
  assert.equal(accountFromSearch("?account=invalid"), null);
  const login = src("pages/Login.jsx");
  assert.match(login, /navigate\(accountLoginPath\(location\.search, id\)\)/);
  assert.match(login, /if \(location\.search === previousSearch\.current\) return/);
  assert.match(login, /setAccount\(chosen\); setPassword\(\"\"\); setError\(\"\"\); setForgot\(false\); setMfaStep\(false\)/);
  assert.match(src("App.jsx"), /path="\/parent\/login" element=\{<Navigate to="\/login\?account=parent" replace \/>\}/);
});

const mem = (initial = {}) => {
  const data = new Map(Object.entries(initial));
  return { getItem: (k) => data.has(k) ? data.get(k) : null, setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k), clear: () => data.clear(), key: (i) => [...data.keys()][i] ?? null, get length() { return data.size; } };
};

test("the last picker choice is stored on the device, survives sign-out and can be forgotten", () => {
  const st = mem({ token: "private", user: "{}", [LOGIN_ACCOUNT_KEY]: "invalid" });
  assert.equal(readLoginAccount(st), null);
  assert.equal(rememberLoginAccount("docs", st), false);
  assert.equal(rememberLoginAccount("student", st), true);
  assert.equal(st.getItem(LOGIN_ACCOUNT_KEY), "student");
  clearSignedInData(st);
  assert.equal(st.getItem("token"), null);
  assert.equal(st.getItem("user"), null);
  assert.equal(readLoginAccount(st), "student");
  assert.equal(rememberLoginAccount("parent", st), true);
  assert.equal(readLoginAccount(st), "parent");
  assert.equal(forgetLoginAccount(st), true);
  assert.equal(readLoginAccount(st), null);
  const blocked = { getItem() { throw Error("blocked"); }, setItem() { throw Error("blocked"); }, removeItem() { throw Error("blocked"); } };
  assert.equal(readLoginAccount(blocked), null);
  assert.equal(rememberLoginAccount("teacher", blocked), false);
  assert.equal(forgetLoginAccount(blocked), false);
});

test("explicit picker and account links override the device; exam staff never overwrites it", () => {
  const st = mem(); rememberLoginAccount("teacher", st);
  assert.equal(resolveLoginAccount("", { storage: st }), "teacher");
  assert.equal(resolveLoginAccount("?expired=idle", { storage: st }), "teacher");
  assert.equal(resolveLoginAccount("?app=core", { storage: st }), "teacher");
  assert.equal(resolveLoginAccount("?account=parent", { storage: st, examMode: true }), "parent");
  assert.equal(resolveLoginAccount("?staff=1", { storage: st }), "staff");
  assert.equal(resolveLoginAccount("", { storage: st, examMode: true }), "staff");
  assert.equal(resolveLoginAccount("?choose=1", { storage: st, examMode: true }), null);
  assert.equal(resolveLoginAccount("?choose=1&account=student", { storage: st }), null);
  assert.equal(readLoginAccount(st), "teacher");
  assert.equal(pickerRequested("?choose=1"), true);
  assert.equal(pickerRequested("?choose=0"), false);
  assert.equal(accountLoginPath("?choose=1&app=core&expired=idle", "student"), "/login?app=core&account=student");
  assert.equal(accountLoginPath("?account=parent&staff=1&app=core", null), "/login?app=core&choose=1");
  assert.equal(accountLoginPath("", null), "/login?choose=1");
  assert.equal(accountLoginPath("", "invalid"), "/login?choose=1");
  assert.equal(explicitAccountMismatch("?account=student", "admin"), true);
  assert.equal(explicitAccountMismatch("?account=teacher", "teacher"), false);
  assert.equal(explicitAccountMismatch("", "admin"), false);
});

test("picker preference is wired without affecting independent Teacher Docs or passkeys", () => {
  const login = src("pages/Login.jsx");
  assert.match(login, /useState\(\(\) => loginAccount\(window\.location\.search\)\)/);
  assert.match(login, /if \(rememberLoginAccount\(id\)\) setRememberedAccount\(id\)/);
  assert.match(login, /const forgetAccount = \(\) => \{ forgetLoginAccount\(\); setRememberedAccount\(null\); \}/);
  assert.match(login, /rememberedAccount=\{rememberedAccount\} onForget=\{forgetAccount\}/);
  assert.match(login, /loginAccount\(location\.search\) !== "parent" && !pickerRequested\(location\.search\)/);
  assert.match(src("App.jsx"), /loginAccount !== "parent" && !pickerRequested\(window\.location\.search\)/);
  assert.match(src("components/auth/AccountPicker.jsx"), /Forget this device/);
  assert.match(src("components/auth/AccountPicker.jsx"), /Last choice on this device/);
});

test("role mismatch and Professional Documents permission routing", () => {
  assert.equal(accountMatches("student", "student"), true);
  assert.equal(accountMatches("student", "teacher"), false);
  assert.equal(accountMatches("admin", "sub_admin"), true);
  assert.equal(accountMatches("staff", "finance"), true);
  assert.equal(accountMatches("professional", "teacher"), true);
  assert.equal(accountMatches("professional", "student"), false);
  assert.equal(accountForRole("module_admin"), "admin");
  assert.equal(accountForRole("finance"), "staff");
  assert.equal(destinationForAccount({ role: "teacher" }, "professional"), "/teacher/professional-documents");
  assert.equal(destinationForAccount({ role: "admin" }, "professional"), "/professional-documents");
  assert.equal(destinationForAccount({ role: "module_admin", permissions: ["Professional Documents"] }, "professional"), "/professional-documents");
  assert.equal(destinationForAccount({ role: "module_admin", permissions: [] }, "professional", "/students"), "/students");
  assert.equal(destinationForAccount({ role: "finance" }, "staff"), "/finance");
  assert.match(src("pages/Login.jsx"), /Professional Documents is not enabled for this account/);
});

test("remembered username is account-aware and parents never use school passkeys", () => {
  assert.equal(rememberedUsername("teacher", { username: "T", role: "teacher" }), "T");
  assert.equal(rememberedUsername("student", { username: "T", role: "teacher" }), "");
  assert.equal(rememberedUsername("parent", { username: "0712345678", role: "parent" }), "");
  assert.equal(rememberedUsername("staff", { username: "F", role: "finance" }), "F");
  const login = src("pages/Login.jsx");
  assert.match(login, /const phoneBio = !parentAccount && onPhone && passkeyOk/);
  assert.match(login, /const formShown = !!account && account !== "parent"/);
  assert.match(login, /if \(account && account !== "parent" && ready/);
});

test("admin expiry defaults to 24 hours and EAT input is converted to UTC", () => {
  const blank = blankResitSchedule();
  assert.equal(blank.mode, "now");
  assert.ok(blank.expires);
  assert.equal(eatInput("2026-12-25T08:00:00Z"), "2026-12-25T11:00");
  assert.equal(eatInputToIso("2026-12-25T11:00"), "2026-12-25T08:00:00.000Z");
  assert.equal(eatInputToIso("2026-02-30T11:00"), null);
  assert.equal(resitInstant("2026-12-25T11:00:00.123"), Date.parse("2026-12-25T08:00:00.123Z"));
  assert.equal(resitInstant("2026-12-25"), Date.parse("2026-12-24T21:00:00Z"));
  assert.match(formatResitTime("2026-12-25T08:00:00Z"), /11:00.*EAT/);
});

test("schedule payload validates future start and expiry, and explicit expiry wins", () => {
  assert.deepEqual(resitSchedulePayload({ mode: "now", starts: "", expires: "2026-12-25T12:00" }, now), { starts_at: null, expires_at: "2026-12-25T09:00:00.000Z" });
  assert.deepEqual(resitSchedulePayload({ mode: "later", starts: "2026-12-25T12:00", expires: "2026-12-25T13:00" }, now), { starts_at: "2026-12-25T09:00:00.000Z", expires_at: "2026-12-25T10:00:00.000Z" });
  assert.match(resitSchedulePayload({ mode: "later", starts: "2026-12-25T10:00", expires: "2026-12-25T13:00" }, now).error, /past/);
  assert.match(resitSchedulePayload({ mode: "later", starts: "2026-12-25T12:00", expires: "2026-12-25T12:00" }, now).error, /after/);
  assert.equal(resitWindowState({ resit_starts_at: "2026-12-25T09:00:00Z", resit_expires_at: "2026-12-25T10:00:00Z" }, now), "scheduled");
  assert.equal(resitWindowState({ resit_starts_at: "2026-12-25T09:00:00Z", resit_expires_at: "2026-12-25T10:00:00Z" }, Date.parse("2026-12-25T10:00:00Z")), "expired");
  assert.equal(resitWindowState({ resit_state: "expired", resit_expires_at: "2026-12-25T10:00:00Z" }, now), "expired");
});

test("admin, replay and student screens are wired to scheduling and cutoff", () => {
  const admin = src("pages/AdminEAssessments.jsx");
  assert.match(admin, /<ResitScopeModal/); assert.match(admin, /<ResitScheduleFields/); assert.match(admin, /resitSchedulePayload\(resitSchedule\)/);
  const scope = src("components/eassessment/ResitScopeModal.jsx");
  assert.match(scope, /scope: "students"|useState\("students"\)/); assert.match(scope, /scope,\s*\.\.\.\(scope === "students"/); assert.match(scope, /class_id: Number\(classId\)/);
  const replay = src("pages/MainExaminationDashboard.jsx");
  assert.match(replay, /<ResitScheduleFields/); assert.match(replay, /resitSchedulePayload\(schedule\)/);
  const take = src("pages/Student/TakeEAssessment.jsx");
  assert.match(take, /remaining_seconds: detail\.data\.remaining_seconds/); assert.match(take, /auto: auto === true/); assert.match(take, /RESIT_EXPIRED/); assert.match(take, /previous marks, if any, are unchanged/);
  const picker = src("pages/Student/TakeAssessmentPicker.jsx");
  assert.match(picker, /Scheduled and expired resits stay visible/); assert.match(picker, /resitWindowState\(selected, now\) === "open"/);
  const portal = src("pages/Student/StudentEAssessments.jsx");
  assert.match(portal, /Your previous marks are unchanged/); assert.match(portal, /View marked paper/);
});

console.log(`\n${n} resit/account checks passed`);
