// Update 90: gate pick-up check, visitor log, Call / WhatsApp buttons, Remind all overdue, Welfare settings.
import assert from "node:assert/strict";
import fs from "node:fs";

let n = 0;
const t = (name, fn) => { fn(); n += 1; console.log("  ✓", name); };
const read = (p) => fs.readFileSync(p, "utf8");

t("gate page: a pickup_required answer opens the pick-up check, which re-sends the verify with { pickup }", () => {
  const g = read("src/pages/GatePage.jsx");
  assert.ok(g.includes("data.pickup_required"));
  assert.ok(g.includes("{ code: gateCode, pickup: pickupBody }"));
  assert.ok(g.includes("<PickupCheck") && g.includes("<GateVisitors />"));
  assert.ok(g.includes("Collected By"), "the exit pass shows who collected");
  const p = read("src/components/gate/PickupCheck.jsx");
  assert.ok(p.includes('API.post("/gate/pickup-code", { code: gateCode })'));
  assert.ok(p.includes('onVerify({ method: "code"') && p.includes('onVerify({ method: "id"'));
  assert.ok(p.includes('autoComplete="one-time-code"'));
});

t("visitor log: list by day, sign in, sign out, export", () => {
  const v = read("src/components/gate/GateVisitors.jsx");
  // update 95: the endpoint is a prop (the stand-alone Visitor book page passes "/visitors"); the Gate default stays
  assert.ok(v.includes('base = "/gate/visitors"'));
  assert.ok(v.includes("API.get(base,") && v.includes("API.post(base,"));
  assert.ok(v.includes("${base}/${v.id}/out"));
  assert.ok(v.includes("<ExportButtons") && v.includes("data-no-export"));
});

t("Call / WhatsApp buttons on the admission record and the fee statement", () => {
  const c = read("src/components/contacts/ContactButtons.jsx");
  assert.ok(c.includes("/welfare/contacts/${studentId}"));
  assert.ok(c.includes("tel:") && c.includes('target="_blank" rel="noreferrer"'));
  assert.ok(read("src/pages/admissions/AdmissionRecord.jsx").includes("<ContactButtons studentId={id}"));
  const f = read("src/pages/fees/StudentFeeStatement.jsx");
  assert.ok(f.includes("<ContactButtons") && f.includes("The balance is ${kes(t.balance)}"));
});

t("Remind all overdue and the Welfare settings card", () => {
  const so = read("src/components/leaveOut/StudentsOutside.jsx");
  assert.ok(so.includes('API.post("/leave-outs/outside/remind-overdue", { to: bulkTo })'));
  assert.ok(so.includes("Remind all overdue"));
  const w = read("src/components/leaveOut/WelfareSettings.jsx");
  for (const s of ['API.get("/welfare/settings"', 'API.put("/welfare/settings"', 'API.get("/welfare/summary/preview"', 'API.post("/welfare/summary/send-now")']) assert.ok(w.includes(s), s);
  for (const m of ['"off"', '"long_emergency"', '"all"']) assert.ok(w.includes(m), m);
  assert.ok(read("src/pages/LeaveOut.jsx").includes("{isAdmin && <div style={{ marginTop: 20 }}><WelfareSettings /></div>}"));
});

t("no popups: everything opens inline", () => {
  for (const f of ["src/components/gate/PickupCheck.jsx", "src/components/gate/GateVisitors.jsx", "src/components/leaveOut/WelfareSettings.jsx", "src/components/contacts/ContactButtons.jsx"]) {
    assert.ok(!/position:\s*["']?fixed/.test(read(f)), f);
  }
});

console.log(`\nwelfare + gate: ${n} passed`);
