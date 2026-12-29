// Fingerprint / face / device-PIN sign-in — browser side.
//  • In a browser: WebAuthn passkeys (backend routes/passkey.js).
//  • In the Doravo Android app 1.6.0+: the app's own key (utils/nativeBio.js, backend routes/appKey.js), because an
//    Android WebView has no WebAuthn. Same functions, so the login page, the profile card, the "Sign in faster"
//    offer and "Confirm it's you" work in both without knowing which one is used (update 77).
import API from "../api";
import { startRegistration, startAuthentication, browserSupportsWebAuthn, platformAuthenticatorIsAvailable, browserSupportsWebAuthnAutofill, WebAuthnAbortService } from "@simplewebauthn/browser";
import { nativeBioSupported, nativeBioInfo, nativeBioEnrol, nativeBioSign, nativeBioForget } from "./nativeBio";
import { attributionPayload } from "./linkAudit"; // Finance login audit attribution

/** true when this browser + device can use fingerprint / face / screen-lock sign-in */
export async function passkeysAvailable() {
  if (nativeBioSupported()) return nativeBioInfo().ok;
  try {
    if (!browserSupportsWebAuthn()) return false;
    return await platformAuthenticatorIsAvailable();
  } catch { return false; }
}

/** In the app: this phone already has a Doravo sign-in key (the login page offers the scan, and starts it by itself). */
export const appKeyReady = () => nativeBioSupported() && nativeBioInfo().key;
export const usesAppKey = () => nativeBioSupported();

/* update 78: this device turned fingerprint / face sign-in on (or signed in with it), so the login page may offer it.
   On a computer the option is shown only then; passkeys saved elsewhere (a synced one) are still offered by the
   browser itself in the Username box (signInWithPasskeyAutofill). */
const HERE = "dv:bio-here";
const WHO = "dv:bio-user"; // update 79: see rememberBioUser
export const markBioHere = () => { try { localStorage.setItem(HERE, "1"); } catch { /* ignore */ } };
export const forgetBioHere = () => { try { localStorage.removeItem(HERE); localStorage.removeItem(WHO); } catch { /* ignore */ } };
/* update 79: who set fingerprint sign-in up on this phone (username + first name), so the login page can greet them
   and fill the Username box. Nothing secret: the fingerprint check and the server key do the signing in. */
export function rememberBioUser(user, username) {
  try {
    const first = String(user?.name || user?.fullName || "").trim().split(/\s+/)[0] || "";
    localStorage.setItem(WHO, JSON.stringify({ username: String(username || user?.username || ""), first, role: String(user?.role || "").toLowerCase() }));
  } catch { /* ignore */ }
}
export function bioUser() {
  try { const v = JSON.parse(localStorage.getItem(WHO) || "null"); return v && typeof v === "object" ? v : null; } catch { return null; }
}
export function bioHere() {
  if (nativeBioSupported()) return nativeBioInfo().key;
  try { return localStorage.getItem(HERE) === "1"; } catch { return false; }
}

export { bioName } from "./bioName.js";

/** The browser offers saved passkeys in the Username box (input autocomplete="username webauthn"). */
export async function passkeyAutofillAvailable() {
  if (nativeBioSupported()) return false;
  try { return await browserSupportsWebAuthnAutofill(); } catch { return false; }
}
/** Waits until the person picks a saved passkey in the Username box; returns { token, user }. Rejects with
    name "AbortError" when cancelled (another sign-in started, or the page left). */
export async function signInWithPasskeyAutofill() {
  // Nobody pressed anything yet: until a passkey is picked every failure is quiet (name "AbortError").
  let response, data;
  try {
    ({ data } = await API.post("/auth/passkey/login/options"));
    response = await startAuthentication({ optionsJSON: data.options, useBrowserAutofill: true });
  } catch (err) { throw named(friendly(err), "AbortError"); }
  try {
    const res = await API.post("/auth/passkey/login/verify", { response, challengeToken: data.challengeToken, ...attributionPayload("/login") });
    markBioHere();
    return res.data;
  } catch (err) { throw named(friendly(err)); }
}
export const cancelPasskeyAutofill = () => { try { WebAuthnAbortService.cancelCeremony(); } catch { /* ignore */ } };

const named = (message, name) => { const e = new Error(message); if (name) e.name = name; return e; };
const friendly = (err) => {
  if (err?.name === "NotAllowedError") return "Cancelled, or the fingerprint / face check didn't complete.";
  if (err?.name === "InvalidStateError") return "This device is already set up for your account.";
  return err?.response?.data?.message || err?.message || "Something went wrong. Please try again.";
};
const nativeError = (r) => {
  if (r?.error === "cancel") return named("Cancelled, or the fingerprint / face check didn't complete.", "NotAllowedError");
  if (r?.error === "nolock") return named("Set a screen lock (PIN, pattern or password) and a fingerprint on this phone first.", "NotSupportedError");
  if (r?.error === "invalid") return named("The fingerprints or face on this phone changed, so fingerprint / face sign-in was turned off. Sign in with your password, then turn it on again.");
  if (r?.error === "nokey") return named("Fingerprint / face sign-in isn't on for this phone yet. Sign in with your password, then turn it on.");
  return named("The fingerprint / face check didn't work. Please try again.");
};

/* ---------------- the Android app ---------------- */
async function appRegister() {
  const { data } = await API.post("/auth/app-key/register/options");
  const r = await nativeBioEnrol(data.message);
  if (!r?.ok) throw nativeError(r);
  try {
    const res = await API.post("/auth/app-key/register/verify", { keyId: r.keyId, publicKey: r.publicKey, signature: r.signature, challengeToken: data.challengeToken, label: "Android phone (app)" });
    return res.data;
  } catch (err) { nativeBioForget(); throw named(friendly(err)); }
}

async function appSign(kind) {
  if (!nativeBioInfo().key) throw nativeError({ error: "nokey" });
  const base = kind === "login" ? "/auth/app-key/login" : "/auth/app-key/reauth";
  const { data } = await API.post(`${base}/options`, {});
  const r = await nativeBioSign(data.message);
  if (!r?.ok) { if (r?.error === "invalid" || r?.error === "nokey") nativeBioForget(); throw nativeError(r); }
  try {
    const res = await API.post(`${base}/verify`, { keyId: r.keyId, signature: r.signature, challengeToken: data.challengeToken, ...attributionPayload("/login") });
    return res.data;
  } catch (err) {
    if (err?.response?.data?.code === "KEY_UNKNOWN") nativeBioForget(); // removed on the profile page, or a password reset
    throw named(friendly(err));
  }
}

/** Signed-in user: register this device. Throws Error(message) on failure (name "NotAllowedError" when cancelled). */
export async function registerThisDevice(label) {
  if (nativeBioSupported()) return appRegister();
  try {
    const { data } = await API.post("/auth/passkey/register/options");
    const response = await startRegistration({ optionsJSON: data.options });
    const res = await API.post("/auth/passkey/register/verify", { response, challengeToken: data.challengeToken, label });
    markBioHere();
    return res.data;
  } catch (err) { throw named(friendly(err), err?.name); }
}

/** Login page: returns { token, user } like the password login. Throws Error(message). */
export async function signInWithPasskey() {
  if (nativeBioSupported()) return appSign("login");
  try {
    const { data } = await API.post("/auth/passkey/login/options");
    const response = await startAuthentication({ optionsJSON: data.options });
    const res = await API.post("/auth/passkey/login/verify", { response, challengeToken: data.challengeToken, ...attributionPayload("/login") });
    markBioHere();
    return res.data;
  } catch (err) { throw named(friendly(err), err?.name); }
}

/** "Confirm it's you" with fingerprint / face: returns { token, authTime }. Throws Error(message). */
export async function reauthWithPasskey() {
  if (nativeBioSupported()) return appSign("reauth");
  try {
    const { data: opt } = await API.post("/auth/passkey/reauth/options", {});
    const response = await startAuthentication({ optionsJSON: opt.options });
    const { data } = await API.post("/auth/passkey/reauth/verify", { response, challengeToken: opt.challengeToken });
    return data;
  } catch (err) { throw named(friendly(err), err?.name); }
}
