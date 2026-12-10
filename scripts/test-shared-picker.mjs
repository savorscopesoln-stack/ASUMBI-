// update 57: the shared school picker never leaves a page on without the page it needs.
import assert from "node:assert";
import {
  COMPONENT_GROUPS, COMPONENT_DEPENDENCIES, ALWAYS_ON, ref, tickWithNeeds, untickWithDependents, setupFromPicked, SWITCHABLE_MODULES,
} from "../src/config/componentAccess.js";

const items = COMPONENT_GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, module: g.module })))
  .concat([{ portal: "admin", key: "Dashboard", id: ref("admin", "Dashboard"), module: "other" }]);
const consistent = (on) => COMPONENT_DEPENDENCIES.every((d) => on.has(d.id) || d.breaks.every((b) => !on.has(b)));

// nothing picked: all modules off, every core page off, landing page stays
let on = new Set(ALWAYS_ON);
let su = setupFromPicked(on, items);
assert.ok(SWITCHABLE_MODULES.every((m) => su.modules[m].on === false));
assert.ok(su.pagesOff.admin.includes("Students") && su.pagesOff.admin.includes("Users"));
assert.ok(!su.pagesOff.admin.includes("Dashboard"));
assert.ok(!su.pagesOff.admin.includes("E-Assessments"), "an off module hides its own pages; no extra rows");

// ticking Fees brings Students along
let r = tickWithNeeds(on, ref("admin", "Fees"));
assert.ok(r.on.has(ref("admin", "Students")) && r.added.includes(ref("admin", "Students")));
assert.ok(consistent(r.on));
su = setupFromPicked(r.on, items);
assert.strictEqual(su.modules.fees.on, true);
assert.ok(!su.pagesOff.admin.includes("Students") && !su.pagesOff.admin.includes("Fees"));

// unticking Students takes Fees (and everything else needing it) away
const u = untickWithDependents(r.on, ref("admin", "Students"));
assert.ok(!u.on.has(ref("admin", "Fees")) && u.removed.includes(ref("admin", "Fees")));
assert.ok(consistent(u.on));
assert.ok(untickWithDependents(u.on, ref("admin", "Dashboard")).on.has(ref("admin", "Dashboard")), "landing page never goes off");

// any random sequence stays consistent
const ids = items.map((i) => i.id);
let s = new Set(ALWAYS_ON);
for (let n = 0; n < 2000; n++) {
  const id = ids[(n * 7919) % ids.length];
  s = (s.has(id) ? untickWithDependents(s, id) : tickWithNeeds(s, id)).on;
  assert.ok(consistent(s), `step ${n}`);
}

// exams: AI add-on only when asked; offline add-on with the Invigilator page; pages of an on module listed when off
on = tickWithNeeds(new Set(ALWAYS_ON), ref("admin", "E-Assessments")).on;
su = setupFromPicked(on, items, { aiMarking: true });
assert.deepStrictEqual(su.modules.exams, { on: true, addons: ["exams_ai"] });
assert.ok(su.pagesOff.admin.includes("Wallet") && su.pagesOff.admin.includes("Invigilator"));
on = tickWithNeeds(on, ref("admin", "Invigilator")).on;
assert.deepStrictEqual(setupFromPicked(on, items).modules.exams.addons, ["exams_offline"]);
console.log("shared picker: all checks passed");
