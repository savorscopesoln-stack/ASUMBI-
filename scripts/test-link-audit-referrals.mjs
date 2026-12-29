// Finance link audit + referrals + the Teacher Docs step-by-step wizard.
// Tracker behaviour is exercised with stubbed browser storage; the wiring
// (App mount, login payloads, Finance desks, wizard screens) is asserted on
// source, like the other frontend suites.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const mem = () => ({ m: new Map(), getItem(k) { return this.m.get(k) || null; }, setItem(k, v) { this.m.set(k, String(v)); } });
globalThis.window = { localStorage: mem(), sessionStorage: mem(), location: { pathname: "/" } };
const { visitorId, sessionId, captureAttribution, readAttribution, referralCodeFromUrl, attributionPayload } = await import("../src/utils/linkAudit.js");

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
let n = 0;
const check = (name, fn) => { fn(); n += 1; console.log(`  ✓ ${name}`); };

check("visitor + session ids are stable on this device", () => {
  assert.equal(visitorId(), visitorId());
  assert.equal(sessionId(), sessionId());
  assert.ok(visitorId().startsWith("v-"));
});

check("first-touch attribution remembers utm + referral code for 30 days", () => {
  captureAttribution("?utm_source=whatsapp&utm_campaign=ad1&ref=REF-T42");
  const a = readAttribution();
  assert.equal(a.utmSource, "whatsapp");
  assert.equal(a.utmCampaign, "ad1");
  assert.equal(a.refCode, "REF-T42");
  assert.equal(referralCodeFromUrl(""), "REF-T42");
  // a later visit without params does not wipe the referral
  captureAttribution("");
  assert.equal(readAttribution().refCode, "REF-T42");
  // a new referral code takes over (the newest sharer gets the credit)
  captureAttribution("?ref=REF-EREGI");
  assert.equal(readAttribution().refCode, "REF-EREGI");
  assert.equal(referralCodeFromUrl("?ref=REF-T9"), "REF-T9");
});

check("attributionPayload joins link opens to sign-ins", () => {
  const p = attributionPayload("/login");
  assert.equal(p.visitorId, visitorId());
  assert.equal(p.sessionId, sessionId());
  assert.equal(p.path, "/login");
  assert.equal(p.attribution.refCode, "REF-EREGI");
});

check("the tracker is mounted app-wide and page views/clicks go to /api/link-audit", () => {
  const app = read("src/App.jsx");
  assert.ok(app.includes("useLinkAudit()"), "App mounts the tracker");
  const util = read("src/utils/linkAudit.js");
  assert.ok(util.includes('"/api/link-audit"'), "beacon endpoint");
  assert.ok(util.includes('"page.view"') && util.includes('"link.click"'), "both event types");
  assert.ok(util.includes("sendBeacon"), "survives navigation away");
});

check("school sign-in (password, MFA, passkey, app key) carries the attribution", () => {
  const login = read("src/pages/Login.jsx");
  assert.equal((login.match(/attributionPayload\("\/login"\)/g) || []).length, 2, "password + MFA posts");
  const passkey = read("src/utils/passkey.js");
  assert.ok((passkey.match(/attributionPayload/g) || []).length >= 3, "passkey + app-key verify posts");
});

check("Finance has the Link clicks & logins desk and the Referrals desk", () => {
  const fin = read("src/pages/finance/FinanceDashboard.jsx");
  assert.ok(fin.includes('platformView === "linkaudit"') && fin.includes("<LinkAuditDesk api={API} />"));
  assert.ok(fin.includes('platformView === "referrals"') && fin.includes("<ReferralsDesk api={API} />"));
  const audit = read("src/components/finance/LinkAuditDesk.jsx");
  assert.ok(audit.includes("/finance/link-audit"), "reads the audit endpoint");
  assert.ok(audit.includes("Unique visitors") && audit.includes("Opened → logged in"), "funnel numbers");
  const refs = read("src/components/finance/ReferralsDesk.jsx");
  assert.ok(refs.includes("/finance/referrals/overview"));
  assert.ok(refs.includes("Credit wallet") && refs.includes("Give exam credits"), "both payout routes");
});

check("referral codes are offered where they belong: school Billing, Teacher Docs account, public forms", () => {
  const billing = read("src/pages/Billing.jsx");
  assert.ok(billing.includes("/referrals/mine/school"), "school admin sees their code in Billing");
  const portal = read("src/pages/teacherDocs/TeacherDocsPortal.jsx");
  assert.ok(portal.includes("/doc-shop/app/me/referral"), "teacher sees their code in My account");
  assert.ok(portal.includes("Referral code (optional)"), "Teacher Docs sign-up has the code box");
  const start = read("src/pages/StartSchool.jsx");
  assert.ok(start.includes("Referral code (optional)") && start.includes("attributionPayload"), "start-a-school carries the code");
  const landing = read("src/pages/Landing.jsx");
  assert.ok(landing.includes("referral code is already remembered"), "landing explains the shared link");
});

check("Teacher Docs creation is one screen at a time (max 3 fields), gated by Continue", () => {
  const portal = read("src/pages/teacherDocs/TeacherDocsPortal.jsx");
  assert.ok(!portal.includes("<BasicsFields"), "no all-fields-at-once basics form remains in the builders");
  assert.ok(portal.includes("BasicsStepFields"), "basics are asked one at a time");
  assert.ok(portal.includes('stepKey === "school"'), "school name is the first screen");
  assert.ok(portal.includes('"school", "level", "subject", "class", "term"'), "scheme order: school, level, subject, class, term");
  assert.ok(portal.includes("chunk3(headerFields)"), "optional header fields are chunked 3 per screen");
  assert.ok(portal.includes("breakPage") && portal.includes("ttPage"), "breaks and the weekly timetable are paged 3 per screen");
  assert.ok(portal.includes("WizardNav") && portal.includes("disabled={!nextOk}"), "Continue cannot skip an unanswered screen");
  assert.ok((portal.match(/schoolName: b\.schoolName/g) || []).length >= 2, "the typed school name is sent for scheme and lesson plan");
});

check("the lesson-plan builder is a wizard too (school, level, subject, class, term, design/topic, review)", () => {
  const portal = read("src/pages/teacherDocs/TeacherDocsPortal.jsx");
  assert.ok(portal.includes('["school", "level", "subject", "class", "term", ...(b.t.library ? ["source"] : []), design ? "sub" : "topic", "review"]'));
  assert.ok(portal.includes("This plan is for:"), "review screen summarises before generating");
});

console.log(`\n${n} checks passed`);
