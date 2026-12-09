/* =========================================================
   apiRoute — which road a call takes to the server (update 46)

   Normally every call goes to the website's own address, /api/... . Vercel passes it on
   to the Render server (vercel.json "rewrites"). That works on networks that cannot open
   *.onrender.com, and needs no CORS check.

   That road has two limits:
     - Vercel waits at most 120 seconds for the server's first byte;
     - very large request bodies may be refused by Vercel (413) before they reach the server.

   When VITE_DIRECT_API_URL is set (e.g. https://asumbi-backend.onrender.com/api), this
   helper uses the direct road only where it matters:
     1. a body over ~4 MB (photos, imports, offline uploads) goes direct (and through the
        website after all if Render cannot be reached from this network);
     2. a 413 from the website road is sent again once by the direct road (Vercel refused
        it, so the server never saw it and nothing is done twice);
     3. calls marked { longRunning: true } (big PDF packs) still go through the website first
        (so they work on networks that block Render); only if VERCEL itself gives up waiting
        (its own 502/504 page, x-vercel-error header) are they sent once by the direct road.
   With no VITE_DIRECT_API_URL, or when the main address is already absolute (an old setup
   with VITE_API_URL pointing at Render), nothing here changes anything.
========================================================= */

export const PROXY_BODY_LIMIT = 4 * 1024 * 1024; // Vercel's documented body limit is 4.5 MB; keep room for form overhead

const isAbsolute = (u) => /^https?:\/\//i.test(String(u || ""));
const trimSlash = (u) => String(u || "").trim().replace(/\/+$/, "");

/* The direct address, only when it makes sense: an absolute http(s) URL while the main address is relative. */
export function directBase(mainBase, direct) {
  const d = trimSlash(direct);
  if (!d || !isAbsolute(d)) return "";
  if (isAbsolute(mainBase)) return ""; // already talking to the server directly
  return d;
}

/* Bytes in a request body when that can be known cheaply; null for plain objects (axios turns them into JSON later). */
export function bodySize(data) {
  if (data == null) return 0;
  if (typeof data === "string") return data.length;
  if (typeof Blob !== "undefined" && data instanceof Blob) return data.size;
  if (typeof ArrayBuffer !== "undefined") {
    if (data instanceof ArrayBuffer) return data.byteLength;
    if (ArrayBuffer.isView && ArrayBuffer.isView(data)) return data.byteLength;
  }
  if (typeof FormData !== "undefined" && data instanceof FormData) {
    let n = 0;
    for (const [k, v] of data.entries()) {
      n += String(k).length + 64;
      n += typeof v === "string" ? v.length : (v && typeof v.size === "number" ? v.size : 0);
    }
    return n;
  }
  return null;
}

/* An answer that came from Vercel itself saying the body was too big (not from the school server). */
export const proxyRefusedBody = (error) => error?.response?.status === 413;

/* Vercel itself answered with a gateway error (it stopped waiting for the server), not the school server. */
export const proxyGaveUp = (error) => {
  const r = error && error.response;
  if (!r || ![502, 504].includes(r.status)) return false;
  const h = r.headers || {};
  const v = typeof h.get === "function" ? h.get("x-vercel-error") : h["x-vercel-error"];
  return !!v;
};

/* Wire the rules into an axios instance. `direct` comes from VITE_DIRECT_API_URL (see api.js). */
export function attachApiRoute(instance, { direct } = {}) {
  if (!instance || !instance.interceptors) return instance;
  const pick = (cfg) => directBase(cfg.baseURL ?? instance.defaults?.baseURL, direct);

  instance.interceptors.request.use((cfg) => {
    if (cfg._road || isAbsolute(cfg.url)) return cfg;
    const d = pick(cfg);
    if (!d) return cfg;
    const size = bodySize(cfg.data);
    if (size != null && size > PROXY_BODY_LIMIT) {
      cfg._proxyBase = cfg.baseURL ?? instance.defaults?.baseURL ?? "";
      cfg.baseURL = d;
      cfg._road = "direct";
    }
    return cfg;
  });

  instance.interceptors.response.use(undefined, (error) => {
    const cfg = error && error.config;
    if (!cfg || cfg._roadRetried) return Promise.reject(error);
    if (cfg._road === "direct") {
      // A big upload that could not reach Render at all (a network that blocks it): try the website road after all.
      if (cfg._proxyBase != null && !error.response && error.code === "ERR_NETWORK") {
        return instance.request({ ...cfg, baseURL: cfg._proxyBase, _road: "proxy", _roadRetried: true });
      }
      return Promise.reject(error);
    }
    // 2. The website road refused a big body (the server never saw it), or
    // 3. a long job outlasted Vercel's 120 s wait: send it once by the direct road.
    if (proxyRefusedBody(error) || (cfg.longRunning && proxyGaveUp(error))) {
      const d = pick(cfg);
      if (d) return instance.request({ ...cfg, baseURL: d, _road: "direct", _roadRetried: true });
    }
    return Promise.reject(error);
  });
  return instance;
}
