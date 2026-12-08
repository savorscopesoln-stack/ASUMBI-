/* =========================================================
   smartPoll — the refresh timer for screens that re-ask the server every few seconds (update 39).

   A plain setInterval(load, 5000) keeps firing whatever happens. On a weak line one answer can take longer
   than 5 s, so requests pile up behind each other, fill the line and make every other click slow too.
   startPoll(fn, ms) instead:
     • waits for the previous refresh to finish before counting down to the next one (never two at once);
     • waits 3x longer while the internet is weak (utils/netQuality.js);
     • pauses while the tab or app is hidden and while there is no internet, and refreshes once at once when the
       person comes back or the internet returns;
     • never throws: a failed refresh just waits for the next turn.
   Returns stop(). Usage inside a React effect:   return startPoll(load, 5000);
   `fn` should return the request's promise (most load() functions already do) so the next turn waits for it.
========================================================= */
import { pollDelay } from "./netQuality.js";

const hidden = () => { try { return typeof document !== "undefined" && document.hidden === true; } catch { return false; } };
const offline = () => { try { return typeof navigator !== "undefined" && navigator.onLine === false; } catch { return false; } };

export function startPoll(fn, ms, { runNow = false, whenHidden = false, env = {} } = {}) {
  const isHidden = env.hidden || hidden;
  const isOffline = env.offline || offline;
  const delay = env.delay || pollDelay;
  const setT = env.setTimeout || setTimeout;
  const clearT = env.clearTimeout || clearTimeout;
  let stopped = false;
  let timer = null;
  let running = false;
  let parked = false; // skipped a turn because hidden / offline: run as soon as that ends

  const schedule = (d) => { if (timer) clearT(timer); timer = stopped ? null : setT(run, d); };
  async function run() {
    timer = null;
    if (stopped || running) return;
    if ((!whenHidden && isHidden()) || isOffline()) { parked = true; return; }
    running = true;
    try { await fn(); } catch { /* the screen keeps what it has; try again next turn */ }
    running = false;
    if (!stopped) schedule(delay(ms));
  }
  const wake = () => {
    if (stopped || !parked || running) return;
    if ((!whenHidden && isHidden()) || isOffline()) return;
    parked = false;
    schedule(0);
  };

  const doc = env.document || (typeof document !== "undefined" ? document : null);
  const win = env.window || (typeof window !== "undefined" ? window : null);
  if (doc && doc.addEventListener) doc.addEventListener("visibilitychange", wake);
  if (win && win.addEventListener) win.addEventListener("online", wake);
  schedule(runNow ? 0 : delay(ms));

  return function stop() {
    stopped = true;
    if (timer) clearT(timer);
    timer = null;
    if (doc && doc.removeEventListener) doc.removeEventListener("visibilitychange", wake);
    if (win && win.removeEventListener) win.removeEventListener("online", wake);
  };
}

export default startPoll;
