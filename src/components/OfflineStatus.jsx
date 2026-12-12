import { useEffect } from "react";
import { packOwner } from "../api";
import { syncOfflinePack } from "../utils/appSession";

/* =========================================================
   OFFLINE LINE (update 8) — now SILENT (update 77)
   The offline features all keep working: pages saved on this phone still open with no internet or when
   the server is slow (api.js / utils/offlinePack.js), and coming back online refreshes the saved copy.
   What changed: no notice is shown any more. The lines "You're offline", "The server is not answering",
   "Back online. Updating…", "Up to date" and "Slow internet" were removed: the school asked that the
   feature be there without anything announcing it. This component only runs the refresh when the
   line comes back.
========================================================= */
export default function OfflineStatus() {
  useEffect(() => {
    const goOn = () => { if (packOwner()) syncOfflinePack().catch(() => {}); };
    window.addEventListener("online", goOn);
    return () => window.removeEventListener("online", goOn);
  }, []);
  return null;
}
