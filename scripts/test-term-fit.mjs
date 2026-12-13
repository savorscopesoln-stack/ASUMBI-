// Update 84: Professional Documents and Teacher Docs ask for the document details first, then the ticked sub strands
// add up live and must fill the term exactly (no fewer, no more lessons/hours than the term holds).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { termCapacity, termTally, canTick, fillInOrder, maxForSub, subLessons, outlineLessons, capacityNote, unitText } from "../src/components/profDocs/profDocsUtil.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = (f) => fs.readFileSync(path.join(here, "..", f), "utf8");
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`  ok   ${name}`); }
  catch (e) { failed += 1; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
console.log("term fit (update 84)");

const design = { strands: [
  { no: "1.0", name: "Numbers", subs: [{ no: "1.1", name: "Whole numbers", lessons: 10 }, { no: "1.2", name: "Fractions", lessons: 8 }] },
  { no: "2.0", name: "Measurement", subs: [{ no: "2.1", name: "Length", lessons: 6 }, { no: "2.2", name: "Area", lessons: 5 }, { no: "2.3", name: "Volume" }] },
] };

test("capacity is counted like the generator (start week and breaks inside the range)", () => {
  assert.equal(termCapacity({ weeks: 13, perWeek: 3, startWeek: 1, breaks: [] }), 39);
  assert.equal(termCapacity({ weeks: 13, perWeek: 3, startWeek: 1, breaks: [{ week: 7 }] }), 36);
  assert.equal(termCapacity({ weeks: 13, perWeek: 3, startWeek: 3, breaks: [{ week: 2 }, { week: 7 }] }), 30, "a break before the start week is not counted twice");
  assert.equal(termCapacity({ weeks: 13, perWeek: 3, breaks: [{ week: 7 }, { week: 7 }] }), 36, "the same week typed twice counts once");
  assert.equal(termCapacity({ weeks: 0, perWeek: 3 }), 0);
});
test("sub strand lessons: teacher's number, else the design's, else 2; 1..60", () => {
  assert.equal(subLessons({ no: "2.3" }, {}), 2);
  assert.equal(subLessons({ no: "1.1", lessons: 10 }, { "1.1": 4 }), 4);
  assert.equal(subLessons({ no: "1.1", lessons: 10 }, { "1.1": 0 }), 1);
  assert.equal(subLessons({ no: "1.1", lessons: 10 }, { "1.1": 99 }), 60);
});
test("tally: under, full, over", () => {
  const base = { design, override: {}, weeks: 6, perWeek: 3, breaks: [] }; // 18
  let t = termTally({ ...base, chosen: new Set(["1.1"]) });
  assert.deepEqual([t.need, t.have, t.left, t.under, t.full, t.over], [10, 18, 8, true, false, false]);
  t = termTally({ ...base, chosen: new Set(["1.1", "1.2"]) });
  assert.ok(t.full && !t.over && !t.under);
  t = termTally({ ...base, chosen: new Set(["1.1", "1.2", "2.1"]) });
  assert.ok(t.over);
});
test("a sub strand that would pass the term cannot be ticked; the lessons left are offered", () => {
  const c = canTick({ design, chosen: new Set(["1.1"]), override: {}, no: "1.2", have: 15 });
  assert.equal(c.ok, false); assert.equal(c.left, 5); assert.equal(c.lessons, 8);
  assert.equal(canTick({ design, chosen: new Set(["1.1"]), override: {}, no: "2.2", have: 15 }).ok, true);
});
test("fill the term in order stops at the first sub strand that does not fit", () => {
  const f = fillInOrder({ design, override: {}, have: 20 });
  assert.deepEqual([...f.chosen], ["1.1", "1.2"]); assert.equal(f.used, 18); assert.equal(f.next.no, "2.1"); assert.equal(f.nextLessons, 6);
  const all = fillInOrder({ design, override: {}, have: 31 });
  assert.equal(all.next, null); assert.equal(all.used, 31);
});
test("a ticked sub strand's number cannot be raised past the term", () => {
  assert.equal(maxForSub({ design, chosen: new Set(["1.1", "1.2"]), override: {}, no: "1.2", have: 20 }), 10);
  assert.equal(maxForSub({ design, chosen: new Set(["1.1"]), override: {}, no: "1.1", have: 4 }), 4);
});
test("typed topics count their lessons; capacityNote kept for old callers", () => {
  assert.equal(outlineLessons([{ subs: [{ no: "1.1", lessons: 4 }, { no: "1.2" }] }]), 6);
  assert.deepEqual(capacityNote({ design, chosen: new Set(["1.1"]), override: {}, weeks: 4, perWeek: 2, breaks: [] }), { need: 10, have: 8, over: true });
});
test("units: hours at a teacher training college", () => {
  assert.equal(unitText(1, true), "1 hour"); assert.equal(unitText(5, true), "5 hours");
  assert.equal(unitText(1, false, "lesson"), "1 lesson"); assert.equal(unitText(3, false, "session"), "3 sessions");
});
test("both generators ask for the document details first and gate preparing on an exact fit", () => {
  for (const f of ["src/components/profDocs/ProfDocsWorkspace.jsx", "src/pages/teacherDocs/TeacherDocsPortal.jsx"]) {
    const s = src(f);
    const d = s.indexOf("1. Document details");
    assert.ok(d > 0, `${f}: step 1 is Document details`);
    assert.ok(s.indexOf("<SubStrandPicker", d) > s.indexOf("Weeks in ", d), `${f}: the weeks come before the sub strands`);
    assert.ok(/fitOk/.test(s), `${f}: preparing waits for an exact fit`);
    assert.ok(!/Tick all/.test(s), `${f}: no more "Tick all" (it went past the term)`);
  }
  const portal = src("src/pages/teacherDocs/TeacherDocsPortal.jsx");
  assert.ok(/b\.terms\.map/.test(portal), "Teacher Docs lists the terms of the chosen level (a TTC has 9)");
  const fit = src("src/components/profDocs/TermFit.jsx");
  assert.ok(/is now full/.test(fit) && /only \$\{u\(c\.left\)\}/.test(fit), "the teacher is told when the term is full and when a sub strand does not fit");
  assert.ok(!/\bclick\b/i.test(fit) && !/please/i.test(fit), "house style: press, never click or please");
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
