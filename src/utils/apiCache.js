/* =========================================================
   apiCache — client-side GET cache (framework-free, no imports)

   WHY: every page used to fetch its data the moment it mounted, so each click
   meant "wait for the server". This layer sits under API.get (see api.js) and
   gives every existing call site, with zero edits, three things:

     1. DEDUPE   identical GETs in flight at the same time share one request.
     2. CACHE    a short TTL cache for read-mostly data (settings, subjects,
                 stats, student lists…). Repeat visits are instant.
     3. PREFETCH requests fired BEFORE a click (hover / touch / idle / right
                 after login) land here. When the page then makes the very same
                 request it is answered from memory. Prefetched data that has
                 no TTL tier is "held" briefly and handed out exactly ONCE, so
                 a page's own Refresh button always hits the server.

   SAFETY RULES (this is the part that keeps data correct):
     • Memory only — nothing is written to disk, so nothing outlives the tab.
     • Keys include a fingerprint of the login token, and the whole cache is
       dropped when the token changes (login / logout / switching school).
     • Any successful write (POST/PUT/PATCH/DELETE) invalidates (see
       invalidateAfterWrite) — and a read that was already in flight when the
       write happened is never stored (epoch check).
     • Live / money / exam / auth endpoints are never touched (NEVER_PREFIXES).
     • Callers always get their own deep copy, so a page that sorts or edits
       `res.data` in place can't corrupt what the next page reads.
========================================================= */

/* ---- policy ------------------------------------------------------------ */

/* Not cached and not even de-duplicated: live, per-moment or sensitive data. */
export const NEVER_PREFIXES = [
  "/auth", "/e-assessments", "/finance", "/wallet", "/notifications", "/sync",
  "/lms", "/main-exams", "/ai-marking", "/tenant/license", "/gate", "/kitchen",
  "/marks", "/attendance", "/student-council", "/report", "/upload",
  "/student-fees", // balances, payments, M-Pesa status polling: always live
];

/* …except these read-only reference endpoints under a NEVER prefix. */
const NEVER_EXCEPTIONS = [
  "/e-assessments/grading-system",
  "/e-assessments/marking-option",
];

/* Reference data: changes rarely. Fresh for 10 minutes; cleared by a write to the
   same resource (first path segment) or by any socket push. */
export const REFERENCE_PREFIXES = [
  "/school-settings", "/tenant/pages", "/tenant/modules", "/portal-pages/",
  "/e-assessments/grading-system", "/e-assessments/marking-option",
  "/subjects", "/meta",
];

/* Lists / summaries: fresh for 45 seconds; cleared by ANY write. */
export const LIST_PREFIXES = [
  "/students", "/records", "/stats", "/graduations", "/assessments", "/users",
  "/teachers",
];

export const TTL_REFERENCE_MS = 10 * 60 * 1000;
export const TTL_LIST_MS = 45 * 1000;
export const TTL_PREFETCH_HOLD_MS = 20 * 1000;

/* Normalise "/api/x?y" / "x" → "/x" (path only, lower-cased). */
export function normalizeUrl(url) {
  let u = String(url || "").split("#")[0].split("?")[0].trim();
  if (!u.startsWith("/")) u = "/" + u;
  u = u.replace(/^\/api(?=\/|$)/i, "") || "/";
  if (u.length > 1) u = u.replace(/\/+$/, ""); // "/students/" and "/students" are the same resource
  return u.toLowerCase();
}

const startsWithAny = (path, list) =>
  list.some((p) => (p.endsWith("/") ? path.startsWith(p) : path === p || path.startsWith(p + "/")));

export function isNever(url) {
  const u = normalizeUrl(url);
  if (NEVER_EXCEPTIONS.some((p) => u === p || u.startsWith(p + "/"))) return false;
  return startsWithAny(u, NEVER_PREFIXES);
}

/* → { tier: "reference" | "list" | "none", ttl } */
export function policyFor(url) {
  const u = normalizeUrl(url);
  if (startsWithAny(u, REFERENCE_PREFIXES)) return { tier: "reference", ttl: TTL_REFERENCE_MS };
  if (startsWithAny(u, LIST_PREFIXES)) return { tier: "list", ttl: TTL_LIST_MS };
  return { tier: "none", ttl: 0 };
}

export const firstSegment = (url) => normalizeUrl(url).split("/")[1] || "";

/* ---- helpers ----------------------------------------------------------- */

export function cloneData(v) {
  if (v === undefined || v === null || typeof v !== "object") return v;
  try { return typeof structuredClone === "function" ? structuredClone(v) : JSON.parse(JSON.stringify(v)); }
  catch { try { return JSON.parse(JSON.stringify(v)); } catch { return v; } }
}

/* Order-independent serialisation of axios `params`. */
export function stableStringify(o) {
  if (o === undefined || o === null) return "";
  if (typeof o !== "object") return String(o);
  if (Array.isArray(o)) return "[" + o.map(stableStringify).join(",") + "]";
  return "{" + Object.keys(o).sort().filter((k) => o[k] !== undefined).map((k) => k + ":" + stableStringify(o[k])).join(",") + "}";
}

/* Same clean-up as normalizeUrl, but for the cache KEY: the path keeps its case
   (ids/codes can be case-sensitive) and an inline query string is kept, merged
   with axios `params`, so "/students?page=2" never shares an entry with page 1. */
function keyPath(url) {
  const [beforeHash] = String(url || "").split("#");
  const qAt = beforeHash.indexOf("?");
  let u = (qAt >= 0 ? beforeHash.slice(0, qAt) : beforeHash).trim();
  if (!u.startsWith("/")) u = "/" + u;
  u = u.replace(/^\/api(?=\/|$)/i, "") || "/";
  if (u.length > 1) u = u.replace(/\/+$/, "");
  const query = {};
  if (qAt >= 0) {
    for (const [k, v] of new URLSearchParams(beforeHash.slice(qAt + 1))) {
      query[k] = k in query ? [].concat(query[k], v) : v;
    }
  }
  return { path: u, query };
}

export function makeKey(scope, url, params) {
  const { path, query } = keyPath(url);
  const merged = Object.keys(query).length
    ? { ...query, ...(params && typeof params === "object" ? params : {}) }
    : params;
  // String(2) and "2" serialise the same, so `?page=2` and `{ page: 2 }` agree.
  return `${scope}|${path}|${stableStringify(merged)}`;
}

/* Only plain successful JSON bodies are cached. */
const cacheableResponse = (res) => !!res && res.status === 200 && res.data !== undefined;

const snapshot = (res) => ({ data: cloneData(res.data), status: res.status, statusText: res.statusText, headers: res.headers, config: res.config });
const fromSnapshot = (s) => ({ ...s, data: cloneData(s.data), cached: true });

/* ---- the cache --------------------------------------------------------- */

export function createApiCache({ now = () => Date.now(), maxEntries = 150 } = {}) {
  const store = new Map();    // key -> { at, ttl, once, snap, seg, tier }
  const inflight = new Map(); // key -> { promise, consumed }
  let epoch = 0;
  const stats = { hits: 0, misses: 0, deduped: 0, prefetched: 0 };

  const evict = () => {
    while (store.size > maxEntries) store.delete(store.keys().next().value);
  };

  /* `fetcher()` performs the real request and resolves an axios-like response. */
  async function request({ key, url, fetcher, prefetch = false }) {
    const policy = policyFor(url);

    const entry = store.get(key);
    if (entry) {
      if (now() - entry.at < entry.ttl) {
        // Already warm. A prefetch must NOT consume a single-use hold — that copy is
        // waiting for the real page call (two hovers used to eat it).
        if (prefetch) return fromSnapshot(entry.snap);
        if (entry.once) store.delete(key);
        stats.hits += 1;
        return fromSnapshot(entry.snap);
      }
      store.delete(key);
    }

    const flying = inflight.get(key);
    if (flying) {
      if (!prefetch) { flying.consumed = true; stats.deduped += 1; }
      const res = await flying.promise;
      return { ...res, data: cloneData(res.data) };
    }

    const startEpoch = epoch;
    const flight = { consumed: !prefetch, promise: null };
    flight.promise = (async () => {
      try {
        const res = await fetcher();
        if (epoch === startEpoch && cacheableResponse(res)) {
          const holdOnly = policy.tier === "none";
          // A prefetch with no TTL tier is single-use; if a real caller already joined
          // the flight, nothing is left to hand out, so don't store it.
          if (!(holdOnly && flight.consumed)) {
            store.set(key, {
              at: now(),
              ttl: holdOnly ? TTL_PREFETCH_HOLD_MS : policy.ttl,
              once: holdOnly,
              snap: snapshot(res),
              seg: firstSegment(url),
              tier: policy.tier,
            });
            evict();
          }
        }
        return res;
      } finally {
        // Only free the slot if it is still ours: after a write/clear a newer
        // flight may own this key.
        if (inflight.get(key) === flight) inflight.delete(key);
      }
    })();
    inflight.set(key, flight);
    if (prefetch) stats.prefetched += 1; else stats.misses += 1;
    return flight.promise;
  }

  /* Called after a write. List/hold entries always go; reference entries only when the
     write touched the same resource (first path segment). */
  function invalidateAfterWrite(url) {
    epoch += 1;
    // A read already in flight started BEFORE the write; a read made after it must
    // not join that request (it would show data without the user's own save).
    inflight.clear();
    const seg = firstSegment(url);
    for (const [k, e] of store) {
      if (e.tier !== "reference" || e.seg === seg) store.delete(k);
    }
  }

  /* Drop everything (login/logout/token change/socket push). */
  function clear() {
    epoch += 1;
    store.clear();
    inflight.clear();
  }

  return { request, invalidateAfterWrite, clear, stats, _store: store, _inflight: inflight };
}

export const apiCache = createApiCache();
