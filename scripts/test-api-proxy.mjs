/* Run: node scripts/test-api-proxy.mjs   (no framework — plain node:assert)
   Update 46: the website calls the API through its own address (vercel.json rewrites /api and /uploads to Render).
   Big uploads and long PDF jobs can still take the direct road (src/utils/apiRoute.js). */
import assert from "node:assert/strict";
import fs from "node:fs";
import axios from "axios";
import { directBase, bodySize, attachApiRoute, proxyGaveUp, PROXY_BODY_LIMIT } from "../src/utils/apiRoute.js";

let n = 0, failed = 0;
const test = async (name, fn) => { try { await fn(); n++; console.log("  ok  ", name); } catch (e) { failed++; console.log("  FAIL", name, "\n      ", e.stack || e.message); } };
const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const BACK = "https://asumbi-backend.onrender.com";

await test("vercel.json passes /api and /uploads to Render BEFORE the page fallback, and never caches API answers", () => {
  const v = JSON.parse(read("vercel.json"));
  const src = v.rewrites.map((r) => r.source);
  const iApi = src.indexOf("/api/:path*"), iUp = src.indexOf("/uploads/:path*"), iAll = src.indexOf("/(.*)");
  assert.ok(iApi >= 0 && iUp >= 0 && iAll >= 0, "all three rewrites exist");
  assert.ok(iApi < iAll && iUp < iAll, "the page fallback comes last (Vercel uses the first match)");
  assert.equal(v.rewrites[iApi].destination, `${BACK}/api/:path*`);
  assert.equal(v.rewrites[iUp].destination, `${BACK}/uploads/:path*`);
  const h = v.headers.find((x) => x.source === "/api/(.*)");
  assert.ok(h && h.headers.some((x) => x.key === "x-vercel-enable-rewrite-caching" && x.value === "0"), "per-user API answers are never kept on Vercel's CDN");
  // no other header rule may give /api answers a public cache lifetime
  for (const rule of v.headers) {
    if (rule.source.startsWith("/api")) assert.ok(!rule.headers.some((x) => /cache-control/i.test(x.key) && /public/.test(x.value)));
  }
});

await test("api.js defaults to the website's own /api and exposes the direct address only when it makes sense", () => {
  const s = read("src/api.js");
  assert.match(s, /const BASE_URL = import\.meta\.env\.VITE_API_URL \|\| "\/api";/);
  assert.match(s, /directBase\(BASE_URL, import\.meta\.env\.VITE_DIRECT_API_URL\)/);
  assert.ok(s.indexOf("withApiRoute(API);") < s.indexOf("API.interceptors.response.use("), "the 413 re-send runs before the main error handler");
  assert.equal(directBase("/api", `${BACK}/api/`), `${BACK}/api`);
  assert.equal(directBase("/api", ""), "");
  assert.equal(directBase("/api", "not-a-url"), "");
  assert.equal(directBase(`${BACK}/api`, `${BACK}/api`), "", "already direct: nothing to switch");
  for (const f of ["src/components/live/liveUtil.js", "src/pages/market/ContributorPortal.jsx"]) assert.match(read(f), /withApiRoute\(axios\.create/, f);
  assert.equal((read("src/utils/serverPdf.js").match(/longRunning: true/g) || []).length, 2, "both server-PDF calls are marked long");
  const env = read(".env.example");
  assert.match(env, /^VITE_API_URL=\/api$/m);
  assert.match(env, /^VITE_DIRECT_API_URL=https:\/\/asumbi-backend\.onrender\.com\/api$/m);
});

await test("the service worker never answers /api or /uploads from its cache", () => {
  const sw = read("public/lms-sw.js");
  const m = /var NEVER = (\/.*\/);/.exec(sw);
  assert.ok(m);
  const re = eval(m[1]);
  for (const p of ["/api/auth/login", "/api", "/uploads/x/photos/a.jpg"]) assert.ok(re.test(p), p);
});

await test("body sizes: strings, blobs, buffers, forms; plain objects are unknown", () => {
  assert.equal(bodySize(null), 0);
  assert.equal(bodySize("abc"), 3);
  assert.equal(bodySize(new Blob([new Uint8Array(10)])), 10);
  assert.equal(bodySize(new Uint8Array(7)), 7);
  const fd = new FormData(); fd.append("file", new Blob([new Uint8Array(5 * 1024 * 1024)]), "a.jpg"); fd.append("name", "x");
  assert.ok(bodySize(fd) > PROXY_BODY_LIMIT);
  assert.equal(bodySize({ a: 1 }), null);
});

/* A stand-in network: records where each call went and answers as told. */
function fakeAxios(answer) {
  const seen = [];
  const inst = axios.create({ baseURL: "/api" });
  inst.defaults.adapter = async (cfg) => {
    const url = (cfg.baseURL || "") + cfg.url;
    seen.push({ url, method: cfg.method });
    const a = answer(url, cfg, seen.length);
    if (a instanceof Error) { a.config = cfg; throw a; }
    const res = { data: a.data ?? {}, status: a.status ?? 200, statusText: "", headers: a.headers || {}, config: cfg, request: {} };
    if (res.status >= 400) { const e = new axios.AxiosError("fail", "ERR_BAD_RESPONSE", cfg, {}, res); throw e; }
    return res;
  };
  return { inst, seen };
}
const D = { direct: `${BACK}/api` };

await test("ordinary calls stay on the website road", async () => {
  const { inst, seen } = fakeAxios(() => ({ status: 200 }));
  attachApiRoute(inst, D);
  await inst.get("/auth/me");
  await inst.post("/e-assessments/submit", { answers: "x".repeat(1000) });
  assert.deepEqual(seen.map((s) => s.url), ["/api/auth/me", "/api/e-assessments/submit"]);
});

await test("a body over 4 MB goes straight to Render; if Render cannot be reached it tries the website road once", async () => {
  const fd = new FormData(); fd.append("file", new Blob([new Uint8Array(PROXY_BODY_LIMIT + 10)]), "big.jpg");
  let r = fakeAxios(() => ({ status: 200 }));
  attachApiRoute(r.inst, D);
  await r.inst.post("/website/upload", fd);
  assert.deepEqual(r.seen.map((s) => s.url), [`${BACK}/api/website/upload`]);

  r = fakeAxios((url) => (url.startsWith(BACK) ? Object.assign(new Error("Network Error"), { code: "ERR_NETWORK" }) : { status: 200 }));
  attachApiRoute(r.inst, D);
  await r.inst.post("/website/upload", fd);
  assert.deepEqual(r.seen.map((s) => s.url), [`${BACK}/api/website/upload`, "/api/website/upload"]);
});

await test("a 413 from the website road is sent once by the direct road; a second 413 is the real answer", async () => {
  let r = fakeAxios((url) => (url.startsWith("/api") ? { status: 413, headers: { "x-vercel-error": "FUNCTION_PAYLOAD_TOO_LARGE" } } : { status: 200, data: { ok: 1 } }));
  attachApiRoute(r.inst, D);
  const res = await r.inst.post("/offline-exams/sync", { a: "x" });
  assert.deepEqual(res.data, { ok: 1 });
  assert.deepEqual(r.seen.map((s) => s.url), ["/api/offline-exams/sync", `${BACK}/api/offline-exams/sync`]);

  r = fakeAxios(() => ({ status: 413 }));
  attachApiRoute(r.inst, D);
  await assert.rejects(r.inst.post("/x", {}), (e) => e.response.status === 413);
  assert.equal(r.seen.length, 2, "never loops");
});

await test("a long PDF job goes through the website first and is re-sent directly only when VERCEL gives up", async () => {
  const gaveUp = { status: 504, headers: { "x-vercel-error": "ROUTER_EXTERNAL_TARGET_ERROR" } };
  let r = fakeAxios((url) => (url.startsWith("/api") ? gaveUp : { status: 200 }));
  attachApiRoute(r.inst, D);
  await r.inst.post("/documents/report-cards", {}, { longRunning: true });
  assert.deepEqual(r.seen.map((s) => s.url), ["/api/documents/report-cards", `${BACK}/api/documents/report-cards`]);

  // a 504 from the school server itself (no x-vercel-error), or an ordinary call, is not re-sent
  r = fakeAxios(() => ({ status: 504 }));
  attachApiRoute(r.inst, D);
  await assert.rejects(r.inst.post("/documents/report-cards", {}, { longRunning: true }));
  r = fakeAxios(() => gaveUp);
  attachApiRoute(r.inst, D);
  await assert.rejects(r.inst.post("/marks/save", {}));
  assert.equal(r.seen.length, 1, "a normal write is never sent twice");
  assert.equal(proxyGaveUp({ response: { status: 502, headers: { get: (k) => (k === "x-vercel-error" ? "X" : null) } } }), true);
});

await test("with no direct address (or VITE_API_URL already pointing at Render) nothing is re-routed", async () => {
  let r = fakeAxios(() => ({ status: 413 }));
  attachApiRoute(r.inst, {});
  await assert.rejects(r.inst.post("/x", {}));
  assert.equal(r.seen.length, 1);
  r = fakeAxios(() => ({ status: 200 }));
  r.inst.defaults.baseURL = `${BACK}/api`;
  attachApiRoute(r.inst, D);
  const fd = new FormData(); fd.append("f", new Blob([new Uint8Array(PROXY_BODY_LIMIT + 1)]));
  await r.inst.post("/y", fd);
  assert.deepEqual(r.seen.map((s) => s.url), [`${BACK}/api/y`]);
});

console.log(`\n${n} passed, ${failed} failed`);
if (failed) process.exit(1);
