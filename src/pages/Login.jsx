import React, { useState, useEffect, useRef } from "react";
import API, { offlineSchool } from "../api";
import { useLocation, useNavigate } from "react-router-dom";
import { AlertTriangle, Fingerprint, ArrowLeft, LogIn, GraduationCap } from "lucide-react";
import useSchoolSettings from "../hooks/useSchoolSettings";
import { useTheme } from "../context/ThemeContext";
import { getDefaultRoute } from "../permissions";
import { prefetchAfterLogin } from "../utils/routePrefetch";
import { passkeysAvailable, signInWithPasskey, usesAppKey, appKeyReady, bioHere, bioName, forgetBioHere, passkeyAutofillAvailable, signInWithPasskeyAutofill, cancelPasskeyAutofill, registerThisDevice, rememberBioUser, bioUser } from "../utils/passkey";
import { PasswordField, Button, ThemeToggle, useDashboardStyles } from "../components/dashboard/DashboardKit";
import LoginShowcase from "../components/auth/LoginShowcase";
import AccountPicker from "../components/auth/AccountPicker";
import { LOGIN_ACCOUNT_KEY, accountLabel, accountLoginPath, accountMatches, accountForRole, destinationForAccount, explicitAccountMismatch, forgetLoginAccount, loginAccountTheme, pickerRequested, readLoginAccount, rememberLoginAccount, rememberedUsername, resolveLoginAccount } from "../utils/loginAccounts";
import WelcomeBack from "../components/auth/WelcomeBack";
import ForgotPassword, { ForgotLink } from "../components/auth/ForgotPassword";
import { inDoravoApp } from "../utils/appMode";
import { saveParentSessions } from "../utils/parentSession";
import { allowExamStaffSignIn, examModeActive, readExamMode } from "../utils/examMode";
import { attributionPayload } from "../utils/linkAudit"; // joins "opened the link" to this sign-in (Finance audit + referrals)

/*
  Hero photo: a PUBLIC path (not a static import) so a missing file
  simply leaves the solid brand panel instead of breaking the build.
  Add the real photo at: frontend/public/assets/student-hero.jpg
  It sits faintly behind the animated showcase (components/auth/LoginShowcase.jsx).
*/
const HERO_IMAGE_SRC = "/assets/student-hero.jpg";

/* Per-account-type colours on the sign-in form: the form carries
   --login-accent (the chosen type's colour, utils/loginAccounts.js) and
   the username/password fields take their border, tint, focus ring and
   show-password toggle from it. Student blue, Teacher green, Parent rose,
   Administrator purple, School staff amber, Professional Documents teal. */
const LOGIN_ACCENT_CSS = `
.lg-accent .dc-input { border-color: color-mix(in srgb, var(--login-accent) 65%, var(--border)); background: color-mix(in srgb, var(--login-accent) 7%, var(--card)); }
.dc-auth .lg-accent .dc-input:focus { border-color: var(--login-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--login-accent) 28%, transparent); }
.lg-accent .dc-pw-toggle { color: var(--login-accent); }
`;

/* ═══════════════════════════════════════════════════════════
   NEW — LOGIN RETRY CONFIG
   ─────────────────────────────────────────────────────────
   Under a login burst (many students/staff hitting /auth/login at
   once), a request can fail for a purely TRANSIENT reason — the
   connection is refused/reset before it reaches Express, or the
   backend responds with a retryable status (408/429/500/502/503/504)
   rather than a definitive auth decision. Retrying those for a
   bounded window turns a temporary blip into a successful login
   instead of an immediate error. A definitive failure — wrong
   credentials (401), forbidden (403), or any other 4xx business-logic
   response — must never be retried; those are handled exactly as
   before, on the first attempt.
   ═════════════════════════════════════════════════════════ */
const LOGIN_RETRY_WINDOW_MS = 15000;
const LOGIN_RETRY_BASE_DELAY_MS = 400;
const LOGIN_RETRY_MAX_DELAY_MS = 2000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const loginAccount = (search) => resolveLoginAccount(search, { examMode: examModeActive(readExamMode()) });

const isRetryableLoginError = (err) => {
  if (!err.response) return true; // connection refused/reset, timeout, DNS, etc. — nothing reached us
  return [408, 429, 500, 502, 503, 504].includes(err.response.status);
};

export default function Login() {
  useSchoolSettings(); // loads the school name / logo for the rest of the app (the value is not shown here)
  const location = useLocation();
  const [account, setAccount] = useState(() => loginAccount(window.location.search));
  const [rememberedAccount, setRememberedAccount] = useState(readLoginAccount);
  const parentAccount = account === "parent";
  const previousSearch = useRef(location.search);
  useEffect(() => {
    const chosen = loginAccount(location.search);
    const previous = loginAccount(previousSearch.current);
    if (location.search === previousSearch.current) return;
    previousSearch.current = location.search;
    if (chosen === previous) return;
    setAccount(chosen); setPassword(""); setError(""); setForgot(false); setMfaStep(false); setMfaToken(null); setMfaCode("");
    const remembered = usesAppKey() && bioHere() ? bioUser() : null;
    setUsername(rememberedUsername(chosen, remembered));
  }, [location.search]);
  useEffect(() => {
    const sync = (e) => { if (e.key === LOGIN_ACCOUNT_KEY || e.key === null) setRememberedAccount(readLoginAccount()); };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  // update 79: in the app, the person who set up fingerprint sign-in on this phone finds their username filled in
  const [username, setUsername] = useState(() => rememberedUsername(account, usesAppKey() && bioHere() ? bioUser() : null));
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  /* ================= FINANCE MFA =================
     Only ever populated when POST /auth/login responds with
     { mfaRequired: true, mfaToken } instead of a normal token+user —
     i.e. only for role === "finance" accounts with MFA enabled (see
     routes/auth.js). Every other role's login flow is completely
     unaffected by this state. */
  const [mfaStep, setMfaStep] = useState(false);
  const [forgot, setForgot] = useState(false); // update 96: forgot password with a one-time code
  const [mfaToken, setMfaToken] = useState(null);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaSubmitting, setMfaSubmitting] = useState(false);

  const navigate = useNavigate();

  /* ================= ROUTE MAP (unchanged) ================= */
  /* ================= ROUTE MAP =================
     sub_admin isn't listed here on purpose — getDefaultRoute()
     below sends it to whichever page was granted at setup. */
  const routes = {
    student: "/student",
    teacher: "/teacher",
    admin: "/dashboard",
    finance: "/finance",
  };

  /* ================= SESSION-EXPIRED MESSAGE ================= */
  useEffect(() => {
    const reason = new URLSearchParams(window.location.search).get("expired");
    if (reason === "idle") {
      setError("You were logged out after 30 minutes of inactivity. Please log in again.");
    } else if (reason === "session") {
      setError("Your session expired after 24 hours. Please log in again.");
    }
  }, []);

  /* ================= AUTO REDIRECT ================= */
  useEffect(() => {
    const token = localStorage.getItem("token");

    let user = null;
    try {
      user = JSON.parse(localStorage.getItem("user"));
    } catch {
      user = null;
    }

    // Exam-only sessions and regular students on a shared exam-mode device may open
    // staff sign-in. Opening the form itself must not clear the existing session.
    if (token && user?.role && !user.examOnly && loginAccount(location.search) !== "parent" && !pickerRequested(location.search) && !explicitAccountMismatch(location.search, user.role) && !allowExamStaffSignIn({ saved: readExamMode(), user })) {
      if (user.mustChangePassword) {
        navigate("/force-password-change", { replace: true });
        return;
      }
      const role = (user.role || "").toLowerCase();
      prefetchAfterLogin(); // start the home screen's code + data now, in parallel with the redirect
      navigate(routes[role] || getDefaultRoute(user), { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate]);


  /* ================= LOGIN =================
     CHANGED — the single API.post("/auth/login") call is now wrapped
     in a bounded retry loop: up to 15 seconds total, retrying only on
     transient failures (no response at all, or 408/429/5xx) with
     backoff + jitter. A 401/403/any other definitive response is
     handled on the very first attempt exactly as before — no retry.
     A successful response stops the loop immediately, exactly as the
     original single-shot version did. The existing spinner/disabled-
     button state (`loading`) is reused as-is for the whole retry
     window, so "Signing in…" simply stays up a little longer instead
     of flashing an error on the first transient blip. ================= */
  /* ================= WELCOME BACK (update 64) =================
     After a correct password / code / fingerprint: the person's photo and "Welcome back, <first name>"
     for about two seconds while the dashboard's code and data download (components/auth/WelcomeBack.jsx),
     then the dashboard. Not used for the first-sign-in password change, an already signed-in visit
     (auto redirect) or the offline computer sign-in, which go straight on as before. */
  const [welcome, setWelcome] = useState(null);
  const rejectMismatch = (user) => {
    if (accountMatches(account, user?.role)) {
      const role = String(user?.role || "").toLowerCase();
      if (account === "professional" && ["module_admin", "sub_admin", "sub_admin_2"].includes(role) && !(user?.permissions || []).includes("Professional Documents")) {
        setError("Professional Documents is not enabled for this account. Choose Administrator to use your other school pages, or ask your administrator for access.");
        return true;
      }
      return false;
    }
    setError(`This is a ${accountLabel(accountForRole(user?.role))} account. Choose that account type to continue.`);
    return true;
  };
  const finishSignIn = (user) => {
    if (rejectMismatch(user)) return false;
    const to = destinationForAccount(user, account, getDefaultRoute(user));
    const ready = prefetchAfterLogin(); // start the home screen's code + data now; the welcome screen waits for it
    setWelcome({ user, ready, to });
    return true;
  };

  /* ================= FINGERPRINT / FACE (passkey) SIGN-IN ================= */
  const [passkeyOk, setPasskeyOk] = useState(false);
  /* update 79: on a phone the Username and Password boxes always show, with a big round fingerprint button BELOW them.
     Set up on this phone: pressing it signs in with one fingerprint. Not set up yet: type the username and password,
     press it, and it signs in AND sets up fingerprint sign-in here; next time (in the app: every time it opens) one
     scan is enough. (Update 78 had the button in place of the boxes.) On a computer nothing about fingerprints shows unless this computer can do it
     AND fingerprint / face sign-in was turned on here: then one "Sign in with Windows Hello / Touch ID" button.
     Passkeys saved elsewhere are offered by the browser itself when the Username box is pressed. */
  const [onPhone] = useState(() => {
    if (usesAppKey()) return true;
    try { return window.matchMedia("(pointer: coarse)").matches && window.matchMedia("(max-width: 820px)").matches; } catch { return false; }
  });
  const [scanning, setScanning] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [bioSetHere, setBioSetHere] = useState(() => bioHere());
  const phoneBio = !parentAccount && onPhone && passkeyOk;
  const enrolRef = useRef(false); // the password sign-in was started by the fingerprint button: set it up afterwards
  const usernameRef = useRef(null);
  /* update 77: in the Android app the button shows only when this phone has a Doravo sign-in key (turned on after a
     password sign-in), and the scan starts by itself: one fingerprint or face scan and you are in. Not after the
     person pressed Sign out (utils/signOut.js leaves a mark), and only once per visit to this page. */
  const autoBio = useRef(false);
  const loginWithPasskeyRef = useRef(null);
  useEffect(() => {
    if (usesAppKey()) {
      const ready = appKeyReady();
      // update 79: the fingerprint button shows (below the boxes) on any phone with a fingerprint and screen lock; not set
      // up yet, pressing it with the username and password typed signs in and sets it up
      passkeysAvailable().then((ok) => setPasskeyOk(!!ok || ready));
      let manual = false;
      try { manual = sessionStorage.getItem("dv:signed-out") === "1"; if (account) sessionStorage.removeItem("dv:signed-out"); } catch { /* ignore */ }
      const signedIn = (() => { try { return !!localStorage.getItem("token"); } catch { return false; } })();
      const remembered = bioUser();
      if (account && account !== "parent" && ready && !manual && !signedIn && !autoBio.current && (!remembered?.role || accountMatches(account, remembered.role))) {
        autoBio.current = true;
        const t = setTimeout(() => { loginWithPasskeyRef.current?.(); }, 350);
        return () => clearTimeout(t);
      }
      return undefined;
    }
    passkeysAvailable().then(setPasskeyOk);
    return undefined;
  }, [account]);

  const loginWithPasskey = async () => {
    setLoading(true);
    setScanning(true);
    setError("");
    try {
      const { token, user } = await signInWithPasskey();
      if (!token || !user) { setError("Invalid server response."); return; }
      bioFinish(token, user);
    } catch (e) {
      // update 77: a cancelled scan just leaves the password form; the phone's key turned off shows why
      if (e?.name !== "NotAllowedError") setError(e.message || "Fingerprint / face sign-in failed. Use your password.");
      // update 79: no longer set up on this phone (or turned off): the button goes back to setting it up
      if (usesAppKey() && !appKeyReady()) { setBioSetHere(false); }
      if (!usesAppKey() && e?.name !== "NotAllowedError") { forgetBioHere(); setBioSetHere(false); }
      if (onPhone && e?.name === "NotAllowedError") {
        setError("Fingerprint sign-in didn't finish. Press the fingerprint to try again, or use your username and password.");
      }
    } finally {
      setLoading(false);
      setScanning(false);
    }
  };
  loginWithPasskeyRef.current = loginWithPasskey;

  /* update 79: the round fingerprint button under the boxes. Set up here: sign in with the fingerprint. Not set up yet:
     the username and password must be typed; it signs in with them, then asks for the fingerprint to set it up. */
  const pressBio = () => {
    if (loading) return;
    if (bioSetHere) { cancelPasskeyAutofill(); loginWithPasskey(); return; }
    if (!username.trim() || !password) {
      setError("To set up fingerprint sign-in, type your username and password above, then press the fingerprint.");
      try { usernameRef.current?.focus(); } catch { /* ignore */ }
      return;
    }
    enrolRef.current = true;
    login(null);
  };
  /* Right after a password sign-in started from the fingerprint button: the phone asks for the fingerprint and saves this
     phone's sign-in key. Cancelled or not possible: still signed in with the password, setup can be done later. */
  async function enrolHere(user) {
    setEnrolling(true);
    setScanning(true);
    try {
      await registerThisDevice(usesAppKey() ? "Android phone (app)" : "Phone");
      rememberBioUser(user, username);
      setBioSetHere(true);
      try { localStorage.setItem(`doravo_bio_done_${String(user?.role || "").toLowerCase()}_${user?.id}`, "1"); } catch { /* ignore */ }
    } catch (e) {
      console.log("FINGERPRINT SETUP SKIPPED:", e?.message);
    } finally {
      setEnrolling(false);
      setScanning(false);
    }
  }
  /* fingerprint / face / passkey sign-in done (the button, or a passkey picked in the Username box). This device
     already uses fingerprint/face: never offer the setup prompt here. */
  function bioFinish(token, user) {
    if (rejectMismatch(user)) return;
    try { localStorage.setItem(`doravo_bio_done_${String(user?.role || "").toLowerCase()}_${user?.id}`, "1"); } catch { /* ignore */ }
    if (onPhone && !bioUser()) rememberBioUser(user, user?.username);
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(user));
    const now = String(Date.now());
    localStorage.setItem("loginAt", now);
    localStorage.setItem("lastActivityAt", now);
    finishSignIn(user);
  }
  const finishRef = useRef(null);
  finishRef.current = bioFinish;

  /* update 78: the browser lists this site's saved passkeys under the Username box (no button needed); picking one
     signs in after the fingerprint / face / Windows Hello check. Waits quietly; cancelled when the page closes. */
  const formShown = !!account && account !== "parent" && !mfaStep && !forgot;
  useEffect(() => {
    if (!formShown || usesAppKey()) return undefined;
    let live = true;
    (async () => {
      if (!(await passkeyAutofillAvailable()) || !live) return;
      try {
        const { token, user } = await signInWithPasskeyAutofill();
        if (live && token && user) finishRef.current(token, user);
      } catch (e) {
        // only after a passkey was picked (the server refused it); waiting, cancelled or unsupported stays silent
        if (live && e?.name !== "AbortError") setError(e.message);
      }
    })();
    return () => { live = false; cancelPasskeyAutofill(); };
  }, [formShown]);

  /* Update 10, offline school: on a computer the admin approved, staff who signed in here online before can sign in
     with no internet (password checked against the copy kept on this computer). Returns true when signed in. */
  const signInFromComputer = async () => {
    if (!offlineSchool.readComputer()) return false;
    let hit = null;
    try { hit = await offlineSchool.checkSignIn(username, password); } catch { hit = null; }
    if (!hit) return false;
    if (rejectMismatch(hit.user)) return true; // don't replace the existing session with the wrong account type
    localStorage.setItem("token", hit.token);
    localStorage.setItem("user", JSON.stringify({ ...hit.user, signedInOffline: true }));
    const now = String(Date.now());
    localStorage.setItem("loginAt", now);
    localStorage.setItem("lastActivityAt", now);
    navigate(destinationForAccount(hit.user, account, getDefaultRoute(hit.user)), { replace: true });
    return true;
  };

  const login = async (e) => {
    e?.preventDefault();
    const enrol = enrolRef.current; // update 79: started by the fingerprint button (pressBio)
    enrolRef.current = false;

    setLoading(true);
    setError("");

    if (typeof navigator !== "undefined" && navigator.onLine === false && offlineSchool.readComputer()) {
      const ok = await signInFromComputer();
      setLoading(false);
      if (!ok) setError("No internet. On this computer you can sign in offline only after signing in here once while online, with the same password.");
      return;
    }

    const deadline = Date.now() + LOGIN_RETRY_WINDOW_MS;
    let attempt = 0;

    try {
      // eslint-disable-next-line no-constant-condition
      while (true) {
        attempt++;
        try {
          const res = await API.post("/auth/login", {
            username,
            password,
            ...attributionPayload("/login"),
          });

          /* ================= FINANCE MFA CHALLENGE =================
             No token/user yet — the backend needs the current 6-digit
             authenticator code before it'll issue a real session. Stop
             the retry loop cleanly (this is a definitive response, not
             a transient failure) and switch the form to the MFA step. */
          if (res.data?.mfaRequired) {
            if (rejectMismatch({ role: "finance" })) return;
            setMfaToken(res.data.mfaToken);
            setMfaStep(true);
            return;
          }

          /* update 92: a PARENT signed in with their phone number + password (backend services/parents/password.js).
             Their sign-in is kept apart from staff / student logins (utils/parentSession.js). Still on 1234:
             they choose their own password first (pages/parent/ParentPassword.jsx). */
          if (res.data?.parent) {
            if (rejectMismatch({ role: "parent" })) return;
            saveParentSessions(res.data.sessions || []);
            navigate(res.data.mustChangePassword ? "/parent/password?first=1" : "/parent", { replace: true });
            return;
          }

          const { token, user } = res.data;

          if (!token || !user) {
            setError("Invalid server response.");
            return;
          }
          if (rejectMismatch(user)) return;

          localStorage.setItem("token", token);
          localStorage.setItem("user", JSON.stringify(user));
          // Marks the start of this session for the 30-min-idle / 24-hr
          // absolute session-timeout checks in useSessionTimeout.
          const now = String(Date.now());
          localStorage.setItem("loginAt", now);
          localStorage.setItem("lastActivityAt", now);

          // Approved offline computer: remember this sign-in so it also works with no internet (staff only).
          offlineSchool.rememberSignIn({ username, password, user, token }).catch(() => {});

          if (user.mustChangePassword) {
            navigate("/force-password-change", { replace: true });
            return;
          }

          if (enrol) await enrolHere(user);
          finishSignIn(user);
          return;

        } catch (err) {
          console.log("LOGIN ERROR:", err);

          const status = err.response?.status;

          if (status === 401) {
            // Wrong password: drop any old session but STAY on this form. (signOut() reloads the page,
            // which wiped this message and sent the person to the home page with no explanation.)
            try { localStorage.removeItem("token"); localStorage.removeItem("user"); } catch { /* ignore */ }
            setError("Invalid username or password.");
            return;
          }

          if (status === 403) {
            setError("You do not have permission to access this system.");
            return;
          }

          // Too many failed sign-ins (server brute-force guard): show its message at once instead of retrying.
          if (status === 429 && err.response?.data?.message) {
            setError(err.response.data.message);
            return;
          }

          if (!isRetryableLoginError(err)) {
            setError(err.response?.data?.message || "Login failed. Try again.");
            return;
          }

          // The server can't be reached: an approved offline computer signs staff in from its own copy.
          if (attempt === 1 && (!err.response || err.response.status >= 502) && (await signInFromComputer())) return;

          const remaining = deadline - Date.now();
          if (remaining <= 0) {
            setError(
              "The server is currently busy. We could not complete your login within 15 seconds. Please try again."
            );
            return;
          }

          // Bounded exponential backoff + jitter, capped, honoring the
          // server's Retry-After when present, never scheduled past the
          // remaining deadline. Jitter keeps many browsers retrying after
          // the same failure from resynchronizing into another burst.
          const serverRetryAfterMs = (Number(err?.response?.headers?.["retry-after"]) || 0) * 1000;
          const backoff = Math.min(
            LOGIN_RETRY_BASE_DELAY_MS * 2 ** (attempt - 1),
            LOGIN_RETRY_MAX_DELAY_MS
          );
          const jitter = Math.random() * backoff * 0.5;
          const delay = Math.min(Math.max(serverRetryAfterMs, backoff) + jitter, Math.max(remaining - 50, 0));

          await sleep(delay);
          // loop continues to the next attempt, unless the deadline check
          // above catches it first on the following iteration
        }
      }
    } finally {
      setLoading(false);
    }
  };

  /* ================= FINANCE MFA — VERIFY CODE =================
     Second step of the finance login flow. Same session-establishment
     shape as the success path inside login() above (store token/user,
     stamp loginAt/lastActivityAt, navigate by role) — kept as its own
     small function rather than forced through the retry-loop machinery
     in login(), since a wrong/expired MFA code is never a transient
     failure worth retrying automatically. */
  const verifyMfaCode = async (e) => {
    e.preventDefault();
    setMfaSubmitting(true);
    setError("");
    try {
      const res = await API.post("/auth/finance-mfa/verify", {
        mfaToken,
        code: mfaCode,
        ...attributionPayload("/login"),
      });
      const { token, user } = res.data;
      if (!token || !user) {
        setError("Invalid server response.");
        return;
      }
      if (rejectMismatch(user)) return;
      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(user));
      const now = String(Date.now());
      localStorage.setItem("loginAt", now);
      localStorage.setItem("lastActivityAt", now);

      if (user.mustChangePassword) {
        navigate("/force-password-change", { replace: true });
        return;
      }
      finishSignIn(user);
    } catch (err) {
      setError(err.response?.data?.message || "Incorrect or expired code.");
    } finally {
      setMfaSubmitting(false);
    }
  };

  const cancelMfaStep = () => {
    setMfaStep(false);
    setMfaToken(null);
    setMfaCode("");
    setError("");
  };

  const chooseAccount = (id) => {
    if (id === "docs") { navigate(inDoravoApp() ? "/schemes?app=schemes" : "/schemes"); return; }
    const remembered = usesAppKey() && bioHere() ? bioUser() : null;
    if (rememberLoginAccount(id)) setRememberedAccount(id);
    setAccount(id); setError(""); setForgot(false); setPassword(""); setMfaStep(false); setMfaToken(null); setMfaCode("");
    setUsername(rememberedUsername(id, remembered));
    navigate(accountLoginPath(location.search, id));
  };
  const changeAccount = () => {
    setAccount(null); setError(""); setForgot(false); setPassword(""); setUsername(""); cancelMfaStep();
    if (!pickerRequested(location.search)) navigate(accountLoginPath(location.search), { replace: true });
  };
  const forgetAccount = () => { forgetLoginAccount(); setRememberedAccount(null); };
  const accountTitle = mfaStep ? "Two-step verification" : forgot ? "Reset your password"
    : parentAccount ? "Parent / guardian sign-in" : account === "professional" ? "Professional documents"
    : account === "staff" ? "School staff sign-in" : `${accountLabel(account)} sign-in`;
  const accountTheme = loginAccountTheme(account); // this account type's colour for the fields below

  const { theme, toggleTheme } = useTheme();
  useDashboardStyles();
  const [photoOk, setPhotoOk] = useState(true);
  const [logoOk, setLogoOk] = useState(true);

  if (welcome) {
    return <WelcomeBack user={welcome.user} ready={welcome.ready} onDone={() => navigate(welcome.to, { replace: true })} />;
  }

  /* Same layout and classes as the kit's <AuthScreen>, with the animated
     LoginShowcase filling the left panel instead of a single statement. */
  return (
    <div className="dc-auth">
      <aside className="dc-auth-side">
        {photoOk && (
          <img className="dc-auth-photo" src={HERO_IMAGE_SRC} alt="" aria-hidden="true"
            onError={() => setPhotoOk(false)} style={{ opacity: 0.16 }} />
        )}
        <div className="dc-auth-brand">
          <div className="dc-auth-logo">
            {logoOk
              ? <img src="/assets/doravo-icon.png" alt="" onError={() => setLogoOk(false)} style={{ width: 26, height: 26, objectFit: "contain" }} />
              : <GraduationCap size={20} color="#8B1E2D" />}
          </div>
          <div>
            <div className="dc-auth-brand-name">DORAVO CORE</div>
            <div className="dc-auth-brand-sub">Moving Education Forward</div>
          </div>
        </div>
        <LoginShowcase kicker="One sign-in for admin, students and staff" />
        <div className="dc-auth-meta">© {new Date().getFullYear()} Doravocore. All rights reserved.</div>
      </aside>

      <main className="dc-auth-main">
        <div className="dc-auth-top"><ThemeToggle theme={theme} onToggle={toggleTheme} /></div>
        <div className="dc-auth-body">
          <div className={`dc-auth-form${!account ? " is-wide" : ""}`}>
      {!account ? <><AccountPicker onSelect={chooseAccount} onExam={() => navigate("/take-assessment")} rememberedAccount={rememberedAccount} onForget={forgetAccount} />{error && <div className="dc-alert" role="alert"><AlertTriangle size={16} style={{ flexShrink: 0 }} /><span>{error}</span></div>}</> : <>
      <div>
        {!mfaStep && !forgot && <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
          <Button type="button" variant="ghost" Icon={ArrowLeft} onClick={changeAccount} style={{ alignSelf: "flex-start" }}>Change account</Button>
          {rememberedAccount === account && <Button type="button" variant="ghost" size="sm" onClick={forgetAccount} title="Stop remembering the account type on this device">Forget this device</Button>}
        </div>}
        <h1 className="dc-auth-title">{accountTitle}</h1>
        {!forgot && <p className="dc-auth-desc">
          {mfaStep ? "Enter the 6-digit code from your authenticator app."
            : parentAccount ? "Use the phone number on your child's admission form. First-time password: 1234."
            : account === "professional" ? "Use your school username and password to open Professional Documents."
            : phoneBio ? "Use your school username and password, or your fingerprint."
            : "Use the username and password issued by your school."}
        </p>}
      </div>

      {error && !forgot && (
        <div className="dc-alert" role="alert">
          <AlertTriangle size={16} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      {forgot && !mfaStep ? (
        <ForgotPassword
          api={API}
          portal="school"
          nameLabel={parentAccount ? "Phone number" : "Username"}
          nameHint={parentAccount ? "Use the phone number on your child's admission form." : "Type it exactly as you sign in."}
          nameType={parentAccount ? "tel" : "text"}
          initialName={username}
          onBack={(name) => { setForgot(false); setError(""); if (name) setUsername(name); setPassword(""); }}
        />
      ) : null}

      {!(forgot && !mfaStep) && (<>
      <style>{LOGIN_ACCENT_CSS}</style>
      {!mfaStep ? (
        <form onSubmit={login} noValidate className="lg-accent" data-account={account} style={{ display: "flex", flexDirection: "column", gap: 16, "--login-accent": accountTheme.accent }}>
          <label className="dc-field" htmlFor="username">
            <span className="dc-field-label">{parentAccount ? "Phone number" : "Username"}</span>
            <input
              id="username"
              ref={usernameRef}
              type={parentAccount ? "tel" : "text"}
              className="dc-input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete={parentAccount ? "tel" : usesAppKey() ? "username" : "username webauthn"}
              inputMode={parentAccount ? "tel" : undefined}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoFocus={!onPhone}
              required
            />
            {!parentAccount && <span className="dc-field-hint">Capital letters matter: type it exactly as given to you.</span>}
          </label>

          <PasswordField
            id="password"
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />

          <Button type="submit" variant="primary" className="dc-btn-lg" Icon={LogIn} loading={loading} disabled={loading} style={{ marginTop: 4 }}>
            {loading ? "Signing in…" : "Sign in"}
          </Button>

          {/* update 79: below the boxes, never in their place */}
          {phoneBio && (
            <div className="lg-bio">
              <div className="lg-or" aria-hidden="true"><span>or</span></div>
              <button type="button" className={`lg-bio-btn${scanning ? " is-scanning" : ""}`} onClick={pressBio} disabled={loading || scanning}
                aria-describedby="lg-bio-msg">
                <Fingerprint size={56} strokeWidth={1.6} aria-hidden="true" />
                <span className="lg-bio-label">{bioSetHere ? "Sign in with fingerprint" : "Set up fingerprint"}</span>
              </button>
              <p id="lg-bio-msg" className="lg-bio-msg" aria-live="polite">
                {scanning
                  ? (enrolling ? "Touch the fingerprint sensor to set up fingerprint sign-in" : "Touch the fingerprint sensor to sign in")
                  : bioSetHere
                    ? (bioUser()?.first ? `Press, then touch the sensor to sign in as ${bioUser().first}` : "Press, then touch the fingerprint sensor")
                    : "Type your username and password, then press to sign in and set up fingerprint sign-in"}
              </p>
            </div>
          )}
          {!parentAccount && passkeyOk && !onPhone && bioSetHere && (
            <Button type="button" variant="secondary" className="dc-btn-lg" Icon={Fingerprint} onClick={loginWithPasskey} disabled={loading}>
              {`Sign in with ${bioName()}`}
            </Button>
          )}
        </form>
      ) : (
        <form onSubmit={verifyMfaCode} noValidate style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <label className="dc-field" htmlFor="mfaCode">
            <span className="dc-field-label">Authenticator code</span>
            <input
              id="mfaCode"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              className="dc-input"
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              required
              autoFocus
              style={{ letterSpacing: "0.3em", fontVariantNumeric: "tabular-nums" }}
            />
          </label>

          <Button type="submit" variant="primary" className="dc-btn-lg" loading={mfaSubmitting} disabled={mfaSubmitting || mfaCode.length < 6}>
            {mfaSubmitting ? "Verifying…" : "Verify"}
          </Button>

          <Button type="button" variant="ghost" Icon={ArrowLeft} onClick={cancelMfaStep} style={{ alignSelf: "center" }}>
            Back to sign in
          </Button>
        </form>
      )}
      </>)}

      {!mfaStep && !forgot && (
        <p className="dc-auth-foot">
          <ForgotLink data-guide="login-forgot" onClick={() => { setForgot(true); setError(""); }} />
        </p>
      )}
      </>}
          </div>
        </div>
      </main>
    </div>
  );
}
