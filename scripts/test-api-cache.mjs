/* Run: node scripts/test-api-cache.mjs   (no framework — plain node:assert) */
import assert from "node:assert/strict";
import { createApiCache, makeKey, policyFor, isNever, normalizeUrl } from "../src/utils/apiCache.js";

let n = 0, failed = 0;
const test = async (name, fn) => {
  try { await fn(); n++; console.log("  ok  ", name); }
  catch (e) { failed++; console.log("  FAIL", name, "\n      ", e.message); }
};
const ok = (data) => ({ status: 200, data, headers: {}, config: {} });
const mk = () => { let t = 1000; const clock = { now: () => t, tick: (ms) => { t += ms; } }; return { clock, c: createApiCache({ now: clock.now }) }; };
const req = (c, url, fetcher, extra = {}) => c.request({ key: makeKey("s", url, extra.params), url, fetcher, prefetch: !!extra.prefetch });
const counter = (data = { v: 1 }) => { let calls = 0; return { fn: async () => { calls++; return ok(structuredClone(data)); }, get calls() { return calls; } }; };

console.log("apiCache");

await test("policy tiers + never list", () => {
  assert.equal(policyFor("/api/subjects").tier, "reference");
  assert.equal(policyFor("/school-settings").tier, "reference");
  assert.equal(policyFor("/records?x=1").tier, "list");
  assert.equal(policyFor("/student/marks").tier, "none");
  assert.ok(isNever("/auth/login") && isNever("/e-assessments/12/questions") && isNever("/marks/5") && isNever("/finance/x"));
  assert.ok(!isNever("/e-assessments/grading-system"), "grading-system is an allowed exception");
  assert.ok(isNever("/student-fees/me") && isNever("/student-fees/me/intents/9") && isNever("/student-fees/admin/payments"), "money data is never cached");
  assert.equal(normalizeUrl("/api/Students/?a=1"), "/students");
});

await test("identical in-flight GETs share one request", async () => {
  const { c } = mk(); const s = counter();
  const [a, b] = await Promise.all([req(c, "/students", s.fn), req(c, "/students", s.fn)]);
  assert.equal(s.calls, 1); assert.deepEqual(a.data, b.data);
});

await test("TTL: hit within window, refetch after it (list = 45s)", async () => {
  const { c, clock } = mk(); const s = counter();
  await req(c, "/stats", s.fn); await req(c, "/stats", s.fn); assert.equal(s.calls, 1);
  clock.tick(46000); await req(c, "/stats", s.fn); assert.equal(s.calls, 2);
});

await test("uncached endpoints always go to the server", async () => {
  const { c } = mk(); const s = counter();
  await req(c, "/student/marks", s.fn); await req(c, "/student/marks", s.fn); assert.equal(s.calls, 2);
});

await test("different params are different entries", async () => {
  const { c } = mk(); const s = counter();
  await req(c, "/records", s.fn, { params: { page: 1, type: "a" } });
  await req(c, "/records", s.fn, { params: { type: "a", page: 1 } }); // same, reordered
  await req(c, "/records", s.fn, { params: { page: 2, type: "a" } });
  assert.equal(s.calls, 2);
});

await test("prefetch on an uncached endpoint is served ONCE, then Refresh hits the server", async () => {
  const { c } = mk(); const s = counter();
  await req(c, "/student/marks", s.fn, { prefetch: true }); assert.equal(s.calls, 1);
  await req(c, "/student/marks", s.fn); assert.equal(s.calls, 1, "page's first ask uses the prefetch");
  await req(c, "/student/marks", s.fn); assert.equal(s.calls, 2, "second ask is a real request");
});

await test("prefetch hold expires (20s) so old data is never shown", async () => {
  const { c, clock } = mk(); const s = counter();
  await req(c, "/student/marks", s.fn, { prefetch: true }); clock.tick(21000);
  await req(c, "/student/marks", s.fn); assert.equal(s.calls, 2);
});

await test("real request joining an in-flight prefetch gets it and leaves nothing stale behind", async () => {
  const { c } = mk(); const s = counter();
  const p = req(c, "/student/marks", s.fn, { prefetch: true });
  const r = req(c, "/student/marks", s.fn); // joins the flight
  await Promise.all([p, r]); assert.equal(s.calls, 1);
  await req(c, "/student/marks", s.fn); assert.equal(s.calls, 2, "nothing left in the hold");
});

await test("prefetch on a TTL endpoint warms the normal cache (stays for the TTL)", async () => {
  const { c } = mk(); const s = counter();
  await req(c, "/subjects", s.fn, { prefetch: true });
  await req(c, "/subjects", s.fn); await req(c, "/subjects", s.fn); assert.equal(s.calls, 1);
});

await test("a write clears list entries; reference entries only for the same resource", async () => {
  const { c } = mk(); const l = counter(), r1 = counter(), r2 = counter();
  await req(c, "/students", l.fn); await req(c, "/subjects", r1.fn); await req(c, "/school-settings", r2.fn);
  c.invalidateAfterWrite("/records/create"); // unrelated resource
  await req(c, "/students", l.fn); await req(c, "/subjects", r1.fn); await req(c, "/school-settings", r2.fn);
  assert.equal(l.calls, 2, "list cleared by any write"); assert.equal(r1.calls, 1); assert.equal(r2.calls, 1);
  c.invalidateAfterWrite("/subjects/7");
  await req(c, "/subjects", r1.fn); assert.equal(r1.calls, 2, "same-resource write clears reference entry");
});

await test("a read that was in flight when a write happened is NOT stored", async () => {
  const { c } = mk(); let calls = 0; let release;
  const slow = () => new Promise((res) => { calls++; release = () => res(ok({ old: true })); });
  const p = req(c, "/students", slow);
  c.invalidateAfterWrite("/students/1"); release(); await p;
  const s = counter({ fresh: true });
  const r = await req(c, "/students", s.fn);
  assert.equal(s.calls, 1); assert.deepEqual(r.data, { fresh: true });
});

await test("callers get their own copy (in-place edits can't corrupt the cache)", async () => {
  const { c } = mk(); const s = counter({ rows: [3, 1, 2] });
  const a = await req(c, "/students", s.fn); a.data.rows.sort(); a.data.rows.push(99);
  const b = await req(c, "/students", s.fn); assert.deepEqual(b.data.rows, [3, 1, 2]);
  const d = await req(c, "/students", s.fn); d.data.rows.length = 0;
  const e = await req(c, "/students", s.fn); assert.deepEqual(e.data.rows, [3, 1, 2]);
});

await test("failures are not cached and propagate", async () => {
  const { c } = mk(); let calls = 0;
  const bad = async () => { calls++; throw new Error("boom"); };
  await assert.rejects(req(c, "/students", bad)); await assert.rejects(req(c, "/students", bad));
  assert.equal(calls, 2);
});

await test("non-200 / empty bodies are not cached", async () => {
  const { c } = mk(); let calls = 0;
  const f = async () => { calls++; return { status: 204, data: undefined, headers: {}, config: {} }; };
  await req(c, "/students", f); await req(c, "/students", f); assert.equal(calls, 2);
});

await test("clear() drops everything and orphans in-flight stores", async () => {
  const { c } = mk(); const s = counter();
  await req(c, "/students", s.fn); c.clear(); await req(c, "/students", s.fn); assert.equal(s.calls, 2);
});

await test("entry cap evicts oldest", async () => {
  const c = createApiCache({ now: () => 0, maxEntries: 3 }); const s = counter();
  for (const i of [1, 2, 3, 4]) await req(c, `/students/${i}`, s.fn);
  assert.equal(c._store.size, 3);
});

console.log(`\n${n} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
