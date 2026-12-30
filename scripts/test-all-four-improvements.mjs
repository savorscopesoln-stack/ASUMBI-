/* The "all four" improvements: bursar self-serve payment keys, draft-safe
   wizards with remembered defaults, Finance health & webhooks, and the
   parent messaging centre. Structural checks across UI, wiring and APIs. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const fe = path.join(here, "..");
const be = path.join(fe, "..", "backend");
const read = (p) => fs.readFileSync(p, "utf8");
let passed = 0;
const ok = (name, cond) => { assert.ok(cond, name); passed += 1; console.log(`  ✓ ${name}`); };

/* 1 — bursar self-serve payment keys */
const keys = read(path.join(fe, "src/pages/fees/SchoolPaymentKeys.jsx"));
ok("bursar panel loads/saves/tests via the school payment-keys API", keys.includes("/admin/payment-keys") && keys.includes("admin/payment-keys/test"));
ok("bursar secrets are blank-keep password boxes", keys.includes('type={f.secret ? "password"') && keys.includes("type to replace"));
ok("bursar panel mounted in Banks & M-Pesa", read(path.join(fe, "src/pages/fees/FeesChannels.jsx")).includes("<SchoolPaymentKeys notify={notify} />"));
const keysCtl = read(path.join(be, "controllers/schoolPaymentKeys.controller.js"));
ok("school keys are the same encrypted store Finance uses, tenant-scoped", keysCtl.includes("SS.saveSetting") && keysCtl.includes("only holds the school's M-Pesa keys"));

/* 2 — draft-safe wizards + remembered defaults */
const td = read(path.join(fe, "src/pages/teacherDocs/TeacherDocsPortal.jsx"));
ok("scheme + plan drafts persist on-device", td.includes("td:draft:scheme") && td.includes("td:draft:plan"));
ok("resume banner offers Resume/Discard", td.includes("Resume draft") && td.includes("unfinished draft"));
ok("drafts clear on save, defaults remembered on preview/save", td.includes("clearDraft(SCHEME_DRAFT_KEY)") && td.includes("rememberBasics(b)"));
ok("last-used basics seed the wizard (td:last-basics)", td.includes("td:last-basics") && td.includes("rememberedBasics(meta, me)"));

/* 3 — health & webhooks */
const health = read(path.join(fe, "src/components/finance/HealthDesk.jsx"));
ok("health desk reads the overview and offers Safaricom re-checks", health.includes("/finance/health/overview") && health.includes("stk-retry") && health.includes("Re-check with Safaricom"));
ok("health desk shows the key-change history", health.includes("change history"));
const dash = read(path.join(fe, "src/pages/finance/FinanceDashboard.jsx"));
ok("finance sidebar has fin-health and mounts the desk", dash.includes('data-testid="fin-health"') && dash.includes("<HealthDesk api={API} />"));
const healthCtl = read(path.join(be, "controllers/healthFinance.controller.js"));
ok("health backend pings tenants and settles stuck intents", healthCtl.includes("fee_payment_intents") && healthCtl.includes("stkQuery") && healthCtl.includes("doravo_settings_audit"));

/* 4 — parent messaging centre */
const msg = read(path.join(fe, "src/pages/fees/FeesParentMsg.jsx"));
ok("messaging centre previews before sending, with quota shown", msg.includes("parent-msg/preview") && msg.includes("parent-msg/send") && msg.includes("Preview"));
ok("messaging centre carries the fee/absence/results templates", msg.includes("fee_reminder") && msg.includes("absence_today") && msg.includes("results_ready"));
const fees = read(path.join(fe, "src/pages/Fees.jsx"));
ok("Fees has the Message parents tab", fees.includes('key: "parentmsg"') && fees.includes("FeesParentMsg"));
const msgCtl = read(path.join(be, "controllers/parentMessaging.controller.js"));
ok("engine merges siblings, reserves quota and logs masked numbers", msgCtl.includes("reserveSms") && msgCtl.includes("parent_msg_log") && msgCtl.includes("maskPhone"));
const feesRoutes = read(path.join(be, "routes/studentFees.js"));
ok("routes mounted behind the Fees page permission", feesRoutes.includes("/admin/parent-msg/send") && feesRoutes.includes("/admin/payment-keys"));

console.log(`\n${passed} checks passed`);
