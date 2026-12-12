/* Run: node scripts/test-start-school.mjs   (no framework — plain node:assert)
   Update 65: on /start-school?demo=1 (the landing page's "Create a demo school") the school-type buttons must come
   from the DEMO offer (plans.demo.types: every school type), not plans.types (only the types with a school fee set).
   Before, a demo page showed few or no types when Finance had not priced them, so no type could be picked. */
import assert from "node:assert/strict";
import fs from "node:fs";

let n = 0, failed = 0;
const test = (name, fn) => { try { fn(); n++; console.log("  ok  ", name); } catch (e) { failed++; console.log("  FAIL", name, "\n      ", e.stack || e.message); } };
const page = fs.readFileSync(new URL("../src/pages/StartSchool.jsx", import.meta.url), "utf8");
const service = fs.readFileSync(new URL("../../backend/utils/signup/service.js", import.meta.url), "utf8");

test("the type buttons are drawn from the offer (demo types on the demo page, priced types otherwise)", () => {
  const grid = page.slice(page.indexOf('className="ss-types"'), page.indexOf("</div>", page.indexOf('className="ss-types"')));
  assert.match(grid, /\(offer\?\.types \|\| \[\]\)\.map\(/);
  assert.doesNotMatch(grid, /plans\?\.types/, "plans.types holds only the types with a school fee");
});

test("the offer is the demo list on ?demo=1 and the chosen plan is looked up in the same list", () => {
  assert.match(page, /if \(!demo\) return \{ open: plans\.open, types: plans\.types/);
  assert.match(page, /return \{ open: !!d\.open, types: d\.types \|\| \[\]/);
  assert.match(page, /const plan = useMemo\(\(\) => \(offer\?\.types \|\| \[\]\)\.find/);
});

test("a paid demo shows the demo fee on each type, not the full school fee", () => {
  assert.match(page, /demo \? \(free \? <span>Free<\/span> : <span>\{money\(offer\.fee\)\}<\/span>\)/);
});

test("the server offers every school type for a demo and checks the demo list when it is sent", () => {
  assert.match(service, /types: P\.TYPE_KEYS\.map\(/);
  assert.match(service, /\(demo \? p\.demo\.types : p\.types\)\.find/);
});

console.log(`\n${n} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
