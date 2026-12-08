/* Update 39 (slow internet): which failed requests api.js asks again by itself.
   A data read that failed because the signal dropped for a moment (no answer at all) is asked again, twice at most
   (after 1.5 s, then 3 s); a 502/503/504 from the host (server waking up or redeploying) once.
   Reads only, never a save: sending a save twice could save it twice. A page can opt out with { noRetry: true }.
   Background prefetches and cancelled requests are never repeated. No imports: easy to test. */
export const RETRY_WAIT_MS = [1500, 3000];

export function isJsonGet(cfg) {
  return !!cfg && String(cfg.method || "get").toLowerCase() === "get" && (!cfg.responseType || cfg.responseType === "json");
}

export function shouldRetryRead(error, onLine = true) {
  const cfg = error && error.config;
  if (!cfg || !isJsonGet(cfg) || cfg.noRetry || cfg.prefetch || (cfg.signal && cfg.signal.aborted)) return false;
  if (error.code === "ERR_CANCELED" || error.__CANCEL__) return false;
  const n = cfg._retries || 0;
  if (!error.response) return onLine && error.code === "ERR_NETWORK" && n < RETRY_WAIT_MS.length;
  return [502, 503, 504].includes(error.response.status) && n < 1;
}
