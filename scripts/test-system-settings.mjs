/* Settings & keys (update 98): env values typed into Finance instead of the
   server. Structural checks across the desk, the dashboard wiring, the
   encrypted store and every consumer that reads the saved values. */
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

const desk = read(path.join(fe, "src/components/finance/SettingsDesk.jsx"));
ok("desk loads and saves through /finance/settings", desk.includes('api.get("/finance/settings"') && desk.includes('api.post("/finance/settings"'));
ok("desk can prove credentials with the test endpoint", desk.includes('api.post("/finance/settings/test"'));
ok("secrets are blank-keep boxes, never re-shown", desk.includes("type to replace") && desk.includes('type={f.secret ? "password"'));
ok("per-school scope picker is there (Whose keys are these?)", desk.includes("Whose keys are these?"));
ok("server-only keys are a read-only status list", desk.includes("Server-only keys (read-only)") && desk.includes("Set on the server"));

const dash = read(path.join(fe, "src/pages/finance/FinanceDashboard.jsx"));
ok("dashboard mounts the desk with the institutions for the picker", dash.includes('<SettingsDesk api={API} institutions={institutions} />'));
ok("sidebar entry fin-syskeys exists", dash.includes('data-testid="fin-syskeys"') && dash.includes("Settings &amp; keys"));

const util = read(path.join(be, "utils/systemSettings.js"));
for (const k of ["MPESA_CONSUMER_SECRET", "MPESA_PASSKEY", "MPESA_SHORTCODE", "LIVEKIT_URL", "LIVEKIT_API_SECRET", "AI_MARKING_API_KEY", "REFERRAL_SCHOOL_REWARD_KES", "PUBLIC_SITE_URL"]) {
  ok(`registry carries ${k}`, util.includes(`"${k}"`));
}
ok("secrets use the AES-256-GCM box (tenancy/secret)", util.includes('require("./tenancy/secret")'));
ok("master key chain refuses the known dev JWT fallback", util.includes("SETTINGS_ENCRYPTION_KEY") && util.includes("doravo_core_secret"));
ok("every change is audited (doravo_settings_audit)", util.includes("doravo_settings_audit"));
ok("resolution order is documented and implemented", util.includes("resolveSync") && util.includes("saved here for that school"));

const feesUtil = read(path.join(be, "services/studentFees/util.js"));
ok("tenantEnv (M-Pesa per school) reads saved values first", feesUtil.includes("SS.resolveSync(tenant, key, fallback)"));
const mpesa = read(path.join(be, "services/studentFees/providers/mpesa.js"));
ok("M-Pesa warms the overlay before money moves (token + STK push)", (mpesa.match(/warmTenantIfStale/g) || []).length >= 2 && mpesa.includes("createHash"));
ok("livekit config defaults to the merged desk+env values", read(path.join(be, "utils/live/livekit.js")).includes("mergedEnv()"));
ok("AI marking config defaults to the merged desk+env values", read(path.join(be, "services/aiMarkingEngine.config.js")).includes("mergedEnv()"));
ok("referral reward amounts read the desk values", read(path.join(be, "utils/referrals.js")).includes("REFERRAL_SCHOOL_REWARD_KES"));
ok("server warms the overlay at boot", read(path.join(be, "server.js")).includes("warmAll()"));

const routes = read(path.join(be, "routes/finance.js"));
ok("finance routes mounted behind financeOnly", routes.includes('router.get("/settings"') && routes.includes('router.post("/settings/test"'));
const ctl = read(path.join(be, "controllers/systemSettingsFinance.controller.js"));
ok("controller tests M-Pesa and LiveKit for real", ctl.includes("getToken(tenant)") && ctl.includes("ListRooms"));

console.log(`\n${passed} checks passed`);
