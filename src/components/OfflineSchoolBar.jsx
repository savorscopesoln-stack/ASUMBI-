import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { offlineSchool, syncOfflineSchool } from "../api";
import { makeOfflineCopy, copyDue } from "../utils/offlineCopy";
import { SYNC_EVERY_MS } from "../utils/offlineSchool";

/* =========================================================
   OFFLINE COMPUTER LINE (update 10) — utils/offlineSchool.js
   Update 77: SILENT. It no longer shows anything; it only does the work below. It used to show
   one line under the NavBar, only on a computer the admin approved and only for staff signed in on it:
     no internet       working from this computer's copy
     changes waiting   N changes will be sent when the internet is back
     clashes           N changes are waiting for the admin to choose
     cut off           the admin revoked this computer; its copy was deleted
   It also sends the waiting changes whenever the internet is back (and every
   2 minutes while online), and refreshes the person's copy twice a day.
========================================================= */
const readUser = () => { try { return localStorage.getItem("token") ? JSON.parse(localStorage.getItem("user") || "null") : null; } catch { return null; } };
const isOnline = () => typeof navigator === "undefined" || navigator.onLine !== false;

export default function OfflineSchoolBar() {
  const { pathname } = useLocation();
  const [offline, setOffline] = useState(!isOnline());
  const [counts, setCounts] = useState({ waiting: 0, clash: 0 });
  const [revoked, setRevoked] = useState(false);
  const user = readUser();
  const active = offlineSchool.activeFor(user);

  const recount = useCallback(async () => {
    const ops = await offlineSchool.listOps();
    setCounts({ waiting: ops.filter((o) => o.status === "waiting" || o.status === "needs-sign-in").length, clash: ops.filter((o) => o.status === "clash").length });
  }, []);

  const run = useCallback(async () => {
    if (!isOnline() || !offlineSchool.readComputer() || !readUser()) return;
    const r = await syncOfflineSchool();
    if (r?.reason === "revoked") setRevoked(true);
    else if (copyDue() && offlineSchool.activeFor(readUser())) makeOfflineCopy();
    recount();
  }, [recount]);

  useEffect(() => {
    if (!offlineSchool.readComputer()) return undefined;
    Promise.resolve().then(() => { recount(); run(); });
    const goOff = () => setOffline(true);
    const goOn = () => { setOffline(false); run(); };
    const changed = (e) => { if (e.detail?.revoked) setRevoked(true); recount(); };
    const every = setInterval(run, SYNC_EVERY_MS);
    window.addEventListener("offline", goOff);
    window.addEventListener("online", goOn);
    window.addEventListener("doravo:offline-queued", recount);
    window.addEventListener("doravo:offline-school", changed);
    return () => {
      clearInterval(every);
      window.removeEventListener("offline", goOff); window.removeEventListener("online", goOn);
      window.removeEventListener("doravo:offline-queued", recount); window.removeEventListener("doravo:offline-school", changed);
    };
  }, [recount, run]);

  // A new sign-in on this computer may let changes waiting for that person go out.
  const uid = user?.id;
  useEffect(() => { if (uid) Promise.resolve().then(run); }, [uid, run]);

  /* update 77: no line is shown any more (the school asked that offline mode work without announcing itself).
     The computer still sends waiting changes, refreshes its copy and notices a revoke; the details
     (waiting changes, clashes, a cut-off computer) are on the Offline mode page (/offline-school). */
  void revoked; void counts; void offline; void active; void pathname;
  return null;
}
