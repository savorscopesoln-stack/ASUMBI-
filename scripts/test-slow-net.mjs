/* Run: node scripts/test-slow-net.mjs   (update 39, slow internet; plain node:assert)
   utils/netQuality.js, utils/smartPoll.js, utils/readRetry.js, and the source rules that keep the app light on a weak line. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as NQ from "../src/utils/netQuality.js";
import { startPoll } from "../src/utils/smartPoll.js";
import { shouldRetryRead, RETRY_WAIT_MS } from "../src/utils/readRetry.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
let n = 0, failed = 0;
const test = async (name, fn) => {
  try { await fn(); n++; console.log("  ok  ", name); }
  catch (e) { failed++; console.log("  FAIL", name, "\n      ", e.message); }
};
const flush = () => new Promise((r) => setImmediate(r));

/* a fake clock for smartPoll */
function fakeTimers() {
  let t = 0; let id = 0; const q = new Map();
  return {
    setTimeout: (fn, ms) => { id += 1; q.set(id, { at: t + ms, fn }); return id; },
    clearTimeout: (k) => q.delete(k),
    async advance(ms) {
      const end = t + ms;
      for (;;) {
        let next = null;
        for (const [k, v] of q) if (v.at <= end && (!next || v.at < next[1].at)) next = [k, v];
        if (!next) break;
        q.delete(next[0]); t = next[1].at; next[1].fn(); await flush(); await flush();
      }
      t = end;
    },
    pending: () => q.size,
  };
}
function fakeEvents() {
  const l = {};
  return { addEventListener: (e, f) => { (l[e] ||= new Set()).add(f); }, removeEventListener: (e, f) => l[e]?.delete(f), fire: (e) => [...(l[e] || [])].forEach((f) => f()), count: (e) => (l[e] ? l[e].size : 0) };
}

console.log("slow internet");

await test("netQuality: the device's own report (data saver, 2G/3G, long round trip, low speed)", () => {
  assert.equal(NQ.weakFromConnection(undefined), false);
  assert.equal(NQ.weakFromConnection({ effectiveType: "4g", rtt: 100, downlink: 10 }), false);
  for (const c of [{ saveData: true }, { effectiveType: "3g" }, { effectiveType: "2g" }, { effectiveType: "slow-2g" }, { effectiveType: "4g", rtt: 700 }, { effectiveType: "4g", downlink: 0.4 }]) {
    assert.equal(NQ.weakFromConnection(c), true, JSON.stringify(c));
  }
});

await test("netQuality: what the app sees: median of recent answers, failures, recovery", () => {
  NQ._reset();
  assert.equal(NQ.isWeak(), false);
  NQ.observe(300); NQ.observe(400);
  assert.equal(NQ.isWeak(), false, "too few samples to judge");
  NQ.observe(9000); // one slow report must not switch the app to weak mode
  assert.equal(NQ.isWeak(), false);
  NQ.observe(4000); NQ.observe(5000); NQ.observe(3500);
  assert.equal(NQ.isWeak(), true, "median now above 2.5 s");
  for (let i = 0; i < 9; i++) NQ.observe(250);
  assert.equal(NQ.isWeak(), false, "fast answers bring it back");
  NQ.observe(null); assert.equal(NQ.isWeak(), false, "one failure is not enough");
  NQ.observe(null); assert.equal(NQ.isWeak(), true, "two failures in a row");
  NQ.observe(200); assert.equal(NQ.isWeak(), false, "an answer resets the failures");
});

await test("netQuality: change listeners fire once per switch; pollDelay stretches 3x", () => {
  NQ._reset();
  const seen = [];
  const off = NQ.onChange((w) => seen.push(w));
  NQ._force(true); NQ._force(true); NQ._force(false);
  off(); NQ._force(true);
  assert.deepEqual(seen, [true, false]);
  assert.equal(NQ.pollDelay(5000, false), 5000);
  assert.equal(NQ.pollDelay(5000, true), 15000);
  assert.equal(NQ.pollDelay(20000, true), 60000);
  assert.equal(NQ.pollDelay(10, false), 1000, "never faster than once a second");
  NQ._reset();
});

await test("smartPoll: never two refreshes at once; waits for the slow one to finish", async () => {
  const T = fakeTimers(); const doc = fakeEvents(); const win = fakeEvents();
  let calls = 0; let release; let running = 0; let maxRunning = 0;
  const fn = () => { calls++; running++; maxRunning = Math.max(maxRunning, running); return new Promise((r) => { release = () => { running--; r(); }; }); };
  const stop = startPoll(fn, 5000, { env: { ...T, document: doc, window: win, hidden: () => false, offline: () => false, delay: (ms) => ms } });
  await T.advance(5000); assert.equal(calls, 1);
  await T.advance(20000); assert.equal(calls, 1, "the answer is still on its way: no new request");
  release(); await flush();
  await T.advance(4999); assert.equal(calls, 1);
  await T.advance(1); assert.equal(calls, 2, "next one 5 s after the answer");
  release(); stop(); await flush();
  assert.equal(maxRunning, 1);
  assert.equal(doc.count("visibilitychange"), 0, "stop() removes its listeners");
  assert.equal(win.count("online"), 0);
});

await test("smartPoll: pauses while hidden or offline, refreshes at once on return; weak line waits longer", async () => {
  const T = fakeTimers(); const doc = fakeEvents(); const win = fakeEvents();
  let hidden = false; let offline = false; let weak = false; let calls = 0;
  const stop = startPoll(() => { calls++; }, 5000, { env: { ...T, document: doc, window: win, hidden: () => hidden, offline: () => offline, delay: (ms) => NQ.pollDelay(ms, weak) } });
  await T.advance(5000); assert.equal(calls, 1);
  hidden = true;
  await T.advance(60000); assert.equal(calls, 1, "hidden tab: no requests");
  assert.equal(T.pending(), 0, "and no timer running");
  hidden = false; doc.fire("visibilitychange"); await T.advance(0);
  assert.equal(calls, 2, "back: one refresh straight away");
  offline = true; await T.advance(5000); assert.equal(calls, 2);
  weak = true;
  offline = false; win.fire("online"); await T.advance(0); assert.equal(calls, 3);
  await T.advance(5000); assert.equal(calls, 3, "weak line: not after 5 s");
  await T.advance(10000); assert.equal(calls, 4, "but after 15 s");
  stop();
  await T.advance(60000); assert.equal(calls, 4, "stopped");
});

await test("smartPoll: a failing refresh does not stop the timer; runNow", async () => {
  const T = fakeTimers(); let calls = 0;
  const stop = startPoll(() => { calls++; throw new Error("down"); }, 1000, { runNow: true, env: { ...T, document: fakeEvents(), window: fakeEvents(), hidden: () => false, offline: () => false, delay: (ms) => ms } });
  await T.advance(0); assert.equal(calls, 1);
  await T.advance(3000); assert.equal(calls, 4);
  stop();
});

await test("readRetry: reads that lost the signal are asked again (twice), saves never", () => {
  const net = (cfg = {}) => ({ code: "ERR_NETWORK", config: { method: "get", ...cfg } });
  assert.deepEqual(RETRY_WAIT_MS, [1500, 3000]);
  assert.equal(shouldRetryRead(net()), true);
  assert.equal(shouldRetryRead(net({ _retries: 1 })), true);
  assert.equal(shouldRetryRead(net({ _retries: 2 })), false, "two retries at most");
  assert.equal(shouldRetryRead(net(), false), false, "phone says offline: the saved copy is used instead");
  for (const m of ["post", "put", "patch", "delete"]) assert.equal(shouldRetryRead(net({ method: m })), false, m);
  assert.equal(shouldRetryRead(net({ prefetch: true })), false);
  assert.equal(shouldRetryRead(net({ noRetry: true })), false);
  assert.equal(shouldRetryRead(net({ responseType: "blob" })), false, "file downloads are not repeated");
  assert.equal(shouldRetryRead({ code: "ERR_CANCELED", config: { method: "get" } }), false);
  assert.equal(shouldRetryRead({ code: "ECONNABORTED", config: { method: "get" } }), false, "a timeout is not repeated (it could be a heavy report)");
  const host = (status, r = 0) => ({ response: { status }, config: { method: "get", _retries: r } });
  assert.equal(shouldRetryRead(host(503)), true);
  assert.equal(shouldRetryRead(host(503, 1)), false, "server waking up: once");
  for (const s of [400, 401, 403, 404, 500]) assert.equal(shouldRetryRead(host(s)), false, String(s));
});

await test("source: refresh timers use smartPoll (no fixed 5 s setInterval polling left)", () => {
  const files = ["pages/Dashboard.jsx", "pages/Student/StudentMealCard.jsx", "pages/attendanceCheckin/AttSessionDetail.jsx", "hooks/useUnreadNotifications.js",
    "components/voting/VotingAdmin.jsx", "pages/StudentCouncil.jsx", "components/aiMarking/AiMarkingPanel.jsx", "components/TrialBanner.jsx"];
  for (const f of files) {
    const s = read(`src/${f}`);
    assert.ok(/startPoll\(/.test(s), `${f} uses startPoll`);
    assert.ok(!/setInterval\((load|loadStats|refresh|loadJobs|loadProgress)\b/.test(s), `${f}: no fixed setInterval poll`);
  }
  assert.ok(/setInterval\(heartbeat, 30000\)/.test(read("src/components/live/LiveRoom.jsx")), "the live-class presence heartbeat stays steady");
});

await test("source: background downloads respect a weak line", () => {
  assert.ok(/isWeak\(\)/.test(read("src/utils/routePrefetch.js")), "route prefetch");
  assert.ok(/!force && isWeak\(\)/.test(read("src/utils/lmsOfflineShell.js")), "app files for offline");
  assert.ok(/isWeak\(\)/.test(read("src/components/InstallBanner.jsx")));
  assert.ok(/pointerType !== "touch" && isWeak\(\)/.test(read("src/components/PrefetchManager.jsx")), "no hover prefetch on a weak line");
  const api = read("src/api.js");
  assert.ok(/observeNet\(/.test(api) && /shouldRetryRead\(/.test(api) && /req\.timeout = netIsWeak\(\) \? 150000 : 90000/.test(api));
});

await test("source: the startup download stays small (marketing pages lazy, slim app shell, fonts never block)", () => {
  const app = read("src/App.jsx");
  assert.ok(!/^import Landing from/m.test(app) && /const Landing = lazyPage\(/.test(app), "Landing is lazy");
  assert.ok(/const FeaturePage = lazyPage\(/.test(app), "FeaturePage is lazy");
  assert.ok(/fallback={<PrerenderedFallback \/>}/.test(app), "pre-rendered HTML stays while the code loads");
  for (const f of ["src/components/InstallBanner.jsx", "src/utils/appUpdate.js"]) assert.ok(!/config\/landingContent/.test(read(f)), `${f} does not pull in the marketing text`);
  const vercel = JSON.parse(read("vercel.json"));
  assert.equal(vercel.rewrites.at(-1).destination, "/app.html", "in-app routes get the slim shell");
  assert.ok(/fs\.writeFileSync\(path\.join\(dist, "app\.html"\)/.test(read("scripts/prerender-landing.mjs")));
  assert.ok(/copyFileSync\(join\(DIST, "index\.html"\), join\(DIST, "app\.html"\)\)/.test(read("scripts/write-sw-precache.mjs")), "never deploy without app.html");
  assert.ok(!/`<link rel="stylesheet" href="\$\{FONTS\}" \/>`,/.test(read("scripts/prerender-landing.mjs")), "no render-blocking font stylesheet");
  const dist = path.join(root, "dist");
  if (fs.existsSync(path.join(dist, "app.html"))) {
    const shell = fs.readFileSync(path.join(dist, "app.html"), "utf8");
    assert.ok(/<div id="root">\s*<script>window\.__dvBootMount/.test(shell) || !/class="ld-/.test(shell), "app.html is the plain shell (no pre-rendered page in #root)");
    assert.ok(shell.length < fs.readFileSync(path.join(dist, "index.html"), "utf8").length / 2, "and much smaller than index.html");
    assert.ok(!/<link rel="stylesheet" href="https:\/\/fonts/.test(fs.readFileSync(path.join(dist, "index.html"), "utf8").replace(/<noscript>[\s\S]*?<\/noscript>/g, "")), "built index.html: fonts non-blocking");
  }
});

console.log(`\n${n} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
