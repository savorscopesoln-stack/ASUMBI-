/* =========================================================
   nativeBio — fingerprint / face in the Doravo Android app (update 77, app 1.6.0)

   Why: a page inside the Android app cannot use website passkeys (an Android WebView has no
   WebAuthn), so "Sign in with fingerprint / face" never worked in the app. The app now does it
   itself (MainActivity: bioInfo / bioEnrol / bioSign / bioForget):
     • bioInfo()            {"ok": the phone has a screen lock and strong fingerprint / face (or PIN),
                             "key": this phone has a Doravo sign-in key}
     • bioEnrol(id, text)   makes a new key in the phone's secure hardware, asks for the scan and
                            signs `text`; answers {ok, keyId, publicKey, signature} | {ok:false, error}
     • bioSign(id, text)    asks for the scan (not again within a few seconds of the last one) and
                            signs `text`; answers {ok, keyId, signature} | {ok:false, error}
     • bioForget()          deletes the key (turned off on the server, or the password was reset)
   errors: "cancel" (the person closed the scan), "invalid" (fingerprints changed: the key is gone),
           "nokey", "nolock" (no screen lock), "busy", "error".
   Answers come back through window.__doravoBio(id, json). Server side: backend/routes/appKey.js.
========================================================= */
const N = () => (typeof window !== "undefined" ? window.DoravoNative : null);

export const nativeBioSupported = () => { const n = N(); return !!(n && typeof n.bioInfo === "function" && typeof n.bioSign === "function"); };

export function nativeBioInfo() {
  if (!nativeBioSupported()) return { ok: false, key: false };
  try { const r = JSON.parse(N().bioInfo() || "{}"); return { ok: !!r.ok, key: !!r.key }; } catch { return { ok: false, key: false }; }
}

let seq = 0;
const pending = new Map();
function install() {
  if (typeof window === "undefined" || window.__doravoBio) return;
  window.__doravoBio = (id, json) => {
    const done = pending.get(id);
    if (!done) return;
    pending.delete(id);
    let r = { ok: false, error: "error" };
    try { r = JSON.parse(json) || r; } catch { /* keep the error */ }
    done(r);
  };
}

function call(method, text) {
  install();
  return new Promise((resolve) => {
    const id = `bio${Date.now().toString(36)}${++seq}`;
    const timer = setTimeout(() => { if (pending.has(id)) { pending.delete(id); resolve({ ok: false, error: "timeout" }); } }, 120000);
    pending.set(id, (r) => { clearTimeout(timer); resolve(r); });
    try { N()[method](id, String(text || "")); } catch { pending.delete(id); clearTimeout(timer); resolve({ ok: false, error: "error" }); }
  });
}

export const nativeBioEnrol = (text) => call("bioEnrol", text);
export const nativeBioSign = (text) => call("bioSign", text);
export const nativeBioForget = () => { try { N()?.bioForget?.(); } catch { /* older app */ } };
