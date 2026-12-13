import React, { useEffect, useState } from "react";
import { AlertTriangle, ArrowLeft, CheckCircle2, KeyRound, Send } from "lucide-react";
import { Button, PasswordField } from "../dashboard/DashboardKit";

/* =========================================================================
   FORGOT PASSWORD (update 96) — the same three steps on every sign-in page:
     1. the sign-in name only -> "Send code". Update 97: nothing else is typed; the code goes ONLY to the phone
        (or email) saved on the account, shown masked. A username used in several schools -> pick the school.
     2. the 6-digit code from the SMS / email + the new password       -> "Change password"
     3. done -> back to sign in
   It replaces the sign-in form in place (no pop-up). The server decides SMS or email and who pays:
     school accounts -> one SMS from the school's SMS allowance; Doravo's own portals -> Doravo.
   API: POST /auth/forgot/request, POST /auth/forgot/complete (backend routes/passwordReset.js).

   props: api (axios instance whose base ends in /api), portal ("school" | "tdocs" | "market" | "live"),
          nameLabel, nameHint, nameType, minLength, passwordHint, initialName, onBack(name)
========================================================================= */
const errText = (e) => e?.response?.data?.message || (e?.response ? "Something went wrong. Try again." : "No connection. Check your internet and try again.");

export default function ForgotPassword({
  api, portal = "school", nameLabel = "Username", nameHint, nameType = "text",
  minLength = 6, passwordHint, initialName = "", onBack,
}) {
  const [step, setStep] = useState("ask");
  const [name, setName] = useState(initialName);
  const [schools, setSchools] = useState(null); // [{ key, name }] when the username is used in more than one school
  const [school, setSchool] = useState("");
  const [sent, setSent] = useState(null); // { requestId, sentTo, channel, minutes, message }
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function ask(e) {
    e?.preventDefault();
    setError("");
    if (!name.trim()) { setError(`Enter your ${nameLabel.toLowerCase()}.`); return; }
    if (schools && !school) { setError("Choose your school."); return; }
    setBusy(true);
    try {
      const r = await api.post("/auth/forgot/request", { portal, username: name.trim(), ...(schools && school ? { school } : {}) });
      setSent(r.data);
      setCode("");
      setStep("code");
      setWait(60);
    } catch (err) {
      const d = err?.response?.data;
      if (d?.code === "CHOOSE_SCHOOL" && Array.isArray(d.schools) && d.schools.length) {
        setSchools(d.schools); // not an error: the picker and its hint explain it
        setSchool("");
        return;
      }
      setError(errText(err));
    } finally {
      setBusy(false);
    }
  }

  async function finish(e) {
    e.preventDefault();
    setError("");
    if (code.length !== 6) { setError("Enter the 6-digit code."); return; }
    if (pw.length < minLength) { setError(`Choose a password of at least ${minLength} characters.`); return; }
    if (pw !== pw2) { setError("The two passwords are not the same."); return; }
    setBusy(true);
    try {
      await api.post("/auth/forgot/complete", { requestId: sent.requestId, code, password: pw });
      setStep("done");
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy(false);
    }
  }

  const alert = error && (
    <div className="dc-alert" role="alert"><AlertTriangle size={16} /><span>{error}</span></div>
  );
  const back = (
    <Button type="button" variant="ghost" Icon={ArrowLeft} onClick={() => onBack && onBack(name.trim())} style={{ alignSelf: "center" }} data-guide="forgot-back">
      Back to sign in
    </Button>
  );

  if (step === "done") {
    return (
      <div className="fp-wrap" style={WRAP}>
        <div className="dc-alert" data-tone="success" role="status"><CheckCircle2 size={16} /><span>Password changed. Sign in with your new password.</span></div>
        <Button type="button" variant="primary" className="dc-btn-lg" onClick={() => onBack && onBack(name.trim())}>Sign in now</Button>
      </div>
    );
  }

  if (step === "code") {
    return (
      <form onSubmit={finish} noValidate className="fp-wrap" style={WRAP}>
        <div className="dc-alert" data-tone="info" role="status"><Send size={16} />
          <span>{sent?.message || "We sent a code to the phone number on your account."} The code works for {sent?.minutes || 10} minutes.</span>
        </div>
        {alert}
        <label className="dc-field" htmlFor="fp-code">
          <span className="dc-field-label">Code</span>
          <input id="fp-code" className="dc-input" inputMode="numeric" autoComplete="one-time-code" placeholder="000000" value={code} autoFocus
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} style={{ letterSpacing: "0.3em", fontVariantNumeric: "tabular-nums" }} />
        </label>
        <PasswordField id="fp-pw" label="New password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password"
          hint={passwordHint || `At least ${minLength} characters.`} />
        <PasswordField id="fp-pw2" label="Type the new password again" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
        <Button type="submit" variant="primary" className="dc-btn-lg" Icon={KeyRound} loading={busy} disabled={busy}>Change password</Button>
        <Button type="button" variant="secondary" onClick={() => ask()} disabled={busy || wait > 0} data-guide="forgot-resend">
          {wait > 0 ? `Send a new code in ${wait} s` : "Send a new code"}
        </Button>
        {back}
      </form>
    );
  }

  return (
    <form onSubmit={ask} noValidate className="fp-wrap" style={WRAP}>
      <p className="dc-auth-desc" style={{ margin: 0 }}>
        We send a code to the phone number saved on your account (or its email when there is no phone number). You don't type the number: the code never goes anywhere else.
      </p>
      {alert}
      <label className="dc-field" htmlFor="fp-name">
        <span className="dc-field-label">{nameLabel}</span>
        <input id="fp-name" className="dc-input" type={nameType} value={name} onChange={(e) => { setName(e.target.value); setSchools(null); setSchool(""); }} autoCapitalize="none" autoCorrect="off"
          spellCheck={false} autoComplete="username" inputMode={nameType === "tel" ? "tel" : undefined} autoFocus />
        {nameHint && <span className="dc-field-hint">{nameHint}</span>}
      </label>
      {schools && (
        <label className="dc-field" htmlFor="fp-school">
          <span className="dc-field-label">Your school</span>
          <select id="fp-school" className="dc-input" value={school} onChange={(e) => { setSchool(e.target.value); setError(""); }} data-guide="forgot-school">
            <option value="">Choose your school…</option>
            {schools.map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}
          </select>
          <span className="dc-field-hint">This username is used in more than one school.</span>
        </label>
      )}
      <Button type="submit" variant="primary" className="dc-btn-lg" Icon={Send} loading={busy} disabled={busy}>Send code</Button>
      {back}
    </form>
  );
}

const WRAP = { display: "flex", flexDirection: "column", gap: 16 };
const LINK = { background: "none", border: 0, padding: 0, font: "inherit", fontWeight: 600, color: "var(--primary)", cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3 };

/* the "Forgot your password?" link under a sign-in form */
export function ForgotLink({ onClick, children = "Forgot your password?", ...rest }) {
  return <button type="button" onClick={onClick} style={LINK} {...rest}>{children}</button>;
}
