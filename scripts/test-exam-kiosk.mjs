/* Exam kiosk upgrade: browsers forget exam mode (live check, signed-in
   students only), apps remember it natively and lock into the kiosk, and
   integrity events report to the server with an auto-submit limit.
   Behavioural checks on the pure utils + structural checks on the wiring. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const fe = path.join(here, "..");
const read = (p) => fs.readFileSync(p, "utf8");
let passed = 0;
const ok = (name, cond) => { assert.ok(cond, name); passed += 1; console.log(`  ✓ ${name}`); };

/* ---- fake browser storage, installed before the utils load ---- */
class FakeStorage {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
  clear() { this.m.clear(); }
  key(i) { return [...this.m.keys()][i] ?? null; }
  get length() { return this.m.size; }
}
const ls = new FakeStorage();
globalThis.localStorage = ls;

const EM = await import("../src/utils/examMode.js");
const EI = await import("../src/utils/examIntegrity.js");

const activeStatus = { tenant: "erigi", serverTime: new Date().toISOString(), manual: { on: true, offAt: null }, windows: [] };
const student = { role: "student", id: 7 };
const staff = { role: "teacher", id: 3 };

/* ---- browser: remembers nothing, locks only a signed-in student ---- */
ok("browser is not a native app", EM.examNativeKind() === null);
const saved = EM.saveExamMode(activeStatus, { signedIn: true });
ok("browser keeps exam mode in memory only (localStorage untouched)", ls.getItem("doravo_exam_mode") === null && EM.readExamMode()?.manual?.on === true);
ok("browser: a signed-out visitor is NOT locked", EM.examModeRedirect({ saved, user: null, path: "/student/dashboard" }) === null);
ok("browser: a signed-in student IS locked to the exam page", EM.examModeRedirect({ saved, user: student, path: "/student/dashboard" }) === "/take-assessment");
ok("browser: staff pass through", EM.examModeRedirect({ saved, user: staff, path: "/e-assessments" }) === null);
ok("browser: exam pages and login stay open while locked", EM.examModeRedirect({ saved, user: student, path: "/take-assessment" }) === null && EM.examModeRedirect({ saved, user: student, path: "/login" }) === null);
ok("browser: engageExamKiosk is a no-op that reports the lock state", EM.engageExamKiosk(saved, student) === true && EM.engageExamKiosk(saved, staff) === false);

/* ---- app: remembered natively, locks everyone but staff ---- */
let storedJson = "";
const kioskCalls = [];
globalThis.DoravoNative = {
  examKiosk: (on) => kioskCalls.push(!!on),
  examModeStore: (j) => { storedJson = String(j); },
  examModeStored: () => storedJson,
};
const appSaved = EM.saveExamMode(activeStatus, { signedIn: true });
ok("app remembers exam mode in native storage, not localStorage", storedJson.includes('"on":true') && ls.getItem("doravo_exam_mode") === null);
ok("app reads back the natively stored status", EM.readExamMode()?.tenant === "erigi");
ok("app: even a signed-out visitor is locked", EM.examModeRedirect({ saved: appSaved, user: null, path: "/" }) === "/take-assessment");
ok("app: staff sign-in releases (engage off)", EM.engageExamKiosk(appSaved, staff) === false && kioskCalls[kioskCalls.length - 1] === false);
ok("app: a student engages the kiosk", EM.engageExamKiosk(appSaved, student) === true && kioskCalls[kioskCalls.length - 1] === true);
ok("app: exam mode off releases the kiosk", EM.engageExamKiosk({ manual: { on: false }, windows: [] }, student) === false);
delete globalThis.DoravoNative;

/* ---- integrity pure rules ---- */
ok("limit: defaults to 3 serious events", EI.effectiveMaxViolations({}) === 3 && EI.effectiveMaxViolations({ integrity_max_serious: null }) === 3);
ok("limit: 0 or lock-switch off means record only", EI.effectiveMaxViolations({ integrity_max_serious: 0 }) === 0 && EI.effectiveMaxViolations({ lock_on_violations: false, integrity_max_serious: 5 }) === 0);
ok("limit: teacher values honoured and capped", EI.effectiveMaxViolations({ integrity_max_serious: 5 }) === 5 && EI.effectiveMaxViolations({ integrity_max_serious: 99 }) === 20);
ok("action: submit and lock are alternatives, submit is the default", EI.effectiveAction({}) === "submit" && EI.effectiveAction({ integrity_action: "lock" }) === "lock" && EI.effectiveAction({ integrity_action: "submit" }) === "submit");
ok("native events map onto server serious types", ["app_backgrounded", "lock_escaped", "window_blurred", "window_minimized", "close_attempted", "fullscreen_exited"].every((t) => EI.NATIVE_EVENT_MAP[t]?.type));
ok("legacy labels map to types", EI.typeForLabel("left the exam tab") === "tab_hidden" && EI.typeForLabel("something else") === "other");

/* ---- structural wiring ---- */
const gate = read(path.join(fe, "src/components/ExamModeGate.jsx"));
ok("gate engages/releases the native kiosk", gate.includes("engageExamKiosk"));
const take = read(path.join(fe, "src/pages/Student/TakeEAssessment.jsx"));
ok("exam page reports events and auto-submits at the limit", take.includes("reportIntegrity") && take.includes("threshold_reached") && take.includes("handleSubmitRef.current?.(true)"));
ok("exam page listens for native kiosk signals", take.includes("doravo:exam-event") && take.includes("NATIVE_EVENT_MAP"));
ok("exam page warning uses the dynamic limit", take.includes("maxViolations") && take.includes("submits your exam automatically"));
ok("exam page honours the lock option (locks, never submits)", take.includes("effectiveAction") && take.includes("exam locked for the invigilator") && take.includes("locks your exam — your teacher can unlock it"));
const panel = read(path.join(fe, "src/components/eassessment/IntegrityPanel.jsx"));
ok("teacher integrity panel reads the report endpoint", panel.includes("/integrity") && panel.includes("Submitted by system"));
const admin = read(path.join(fe, "src/pages/AdminEAssessments.jsx"));
ok("admin mounts the panel, badges flags and offers the limit", admin.includes("<IntegrityPanel") && admin.includes("integrity-recent") && admin.includes("onSetIntegrityThreshold"));
const card = read(path.join(fe, "src/components/eassessment/AssessmentCard.jsx"));
ok("assessment card has the limit + action selectors", card.includes("After serious events") && card.includes("onSetIntegrityThreshold") && card.includes("onSetIntegrityAction") && card.includes("Submit automatically") && card.includes("Lock for invigilator"));
ok("integrity panel distinguishes submitted-by-system from locked-at-limit", panel.includes("Submitted by system") && panel.includes("Locked at limit"));
const modePanel = read(path.join(fe, "src/components/eassessment/ExamModePanel.jsx"));
ok("exam mode panel shows the 24h flag strip", modePanel.includes("integrity-recent?hours=24") && modePanel.includes("flagged"));
const beRoutes = read(path.join(fe, "../backend/routes/eAssessments.js"));
ok("backend routes recorded + reported", beRoutes.includes("/exam-session/integrity") && beRoutes.includes("admin/:id/integrity") && beRoutes.includes("integrity-recent"));

console.log(`\n${passed} checks passed`);
