/* Assessment mode: a school picks Online, Pen and paper, or Blend (a mix)
   during school setup (and later in School Settings). The pick only sets
   the starting choice for new examinations — each examination can still
   be made the other way, with a warning — and analytics/reports are
   unchanged. Behavioural checks on the pure util + structural wiring. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const fe = path.join(here, "..");
const read = (p) => fs.readFileSync(path.join(fe, p), "utf8");
let passed = 0;
const ok = (name, cond) => { assert.ok(cond, name); passed += 1; console.log(`  ✓ ${name}`); };

const AM = await import("../src/utils/assessmentMode.js");

/* ---- naming: the three modes, forgiving about aliases ---- */
ok("online normalises", AM.normalizeAssessmentMode("Online") === "online");
ok("pen and paper normalises", AM.normalizeAssessmentMode("Pen and paper") === "paper" && AM.normalizeAssessmentMode("paper-and-pen") === "paper");
ok("blend/mix normalises", AM.normalizeAssessmentMode("Blend") === "blend" && AM.normalizeAssessmentMode("mix") === "blend");
ok("junk and blanks do not normalise", AM.normalizeAssessmentMode("sometimes") === null && AM.normalizeAssessmentMode("") === null && AM.normalizeAssessmentMode(null) === null);

/* ---- unset = blend (existing schools keep today's behaviour) ---- */
ok("unset behaves as blend", AM.effectiveAssessmentMode(null) === "blend" && !AM.isExplicitAssessmentMode(undefined));
ok("a picked mode sticks", AM.effectiveAssessmentMode("paper") === "paper" && AM.isExplicitAssessmentMode("paper"));
ok("settings object is read", AM.assessmentModeOf({ assessmentMode: "ONLINE" }).mode === "online" && AM.assessmentModeOf(null).mode === "blend");

/* ---- defaults: new examinations start in the school's mode ---- */
ok("online school starts online", AM.defaultDeliveryForMode("online") === "online");
ok("pen-and-paper school starts on paper", AM.defaultDeliveryForMode("paper") === "paper");
ok("blend (and unpicked) start online, as before", AM.defaultDeliveryForMode("blend") === "online" && AM.defaultDeliveryForMode(null) === "online");

/* ---- override is allowed, just explained ---- */
ok("matching delivery: no warning", AM.assessmentDeliveryWarning("online", "online") === null && AM.assessmentDeliveryWarning("paper", "paper") === null);
ok("blend/unpicked: never warned", AM.assessmentDeliveryWarning("blend", "paper") === null && AM.assessmentDeliveryWarning(null, "paper") === null);
ok("online school + paper exam warns but allows", /chose Online/.test(AM.assessmentDeliveryWarning("online", "paper")) && /still run this one on paper/.test(AM.assessmentDeliveryWarning("online", "paper")));
ok("paper school + online exam warns but allows", /chose Pen and paper/.test(AM.assessmentDeliveryWarning("paper", "online")) && /still run this one online/.test(AM.assessmentDeliveryWarning("paper", "online")));

/* ---- wiring: setup step, School Settings, exam forms ---- */
const setup = read("src/pages/SchoolSetup.jsx");
ok("school setup has the assessment-mode step", setup.includes('key: "assessmentMode"') && setup.includes("How exams are run"));
ok("school setup saves through the setup API", setup.includes('API.put("/school-setup/assessment-mode", { assessmentMode })'));
ok("school setup uses the shared picker", setup.includes("AssessmentModePicker"));
ok("school setup syncs the saved pick on load", setup.includes("r.data.assessmentMode?.stored"));

const schoolSettings = read("src/pages/SchoolSettings.jsx");
ok("School Settings has the picker", schoolSettings.includes("AssessmentModePicker") && schoolSettings.includes("How exams are run"));
ok("School Settings loads and sends assessmentMode", schoolSettings.includes("normalizeAssessmentMode(settings.assessmentMode)") && schoolSettings.includes('assessmentMode: ""'));

const create = read("src/pages/MainExaminations.jsx");
ok("new examination follows the school mode until touched", create.includes("schoolDefaultDelivery") && create.includes("deliveryTouched"));
ok("new examination warns on a different choice", create.includes("assessmentDeliveryWarning(schoolSettings?.assessmentMode, form.delivery_mode)"));
ok("both deliveries stay available (override allowed)", create.includes('delivery_mode: "online"') && create.includes('delivery_mode: "paper"'));

const dash = read("src/pages/MainExaminationDashboard.jsx");
ok("exam settings show the school mode + warning", dash.includes("School mode:") && dash.includes("assessmentDeliveryWarning"));

/* ---- analytics untouched: same tools, same figures, either mode ---- */
ok("picker copy keeps analytics neutral", read("src/utils/assessmentMode.js").includes("Analytics and reports are") && AM.ASSESSMENT_MODE_INFO.paper.label === "Pen and paper");

console.log(`\n${passed} checks passed`);
