/* =========================================================================
   PARENT SIGN-IN (update 90) — /parent/login
   Step 1: the phone number the school has on the admission record. Step 2: the 6-digit code, which appears in the CHILD's student account
   (Doravo app + student web portal, components/parents/ParentCodeCard.jsx) — no SMS.
   Backend: POST /parent/auth/request-code, POST /parent/auth/verify (routes/parentPortal.js).
   The sessions are kept apart from any staff / student login (utils/parentSession.js).
========================================================================= */
import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Smartphone, KeyRound, ArrowLeft, ShieldCheck, AlertTriangle } from "lucide-react";
import API from "../../api";
import { AuthScreen, Button, ThemeToggle } from "../../components/dashboard/DashboardKit";
import { useTheme } from "../../context/ThemeContext";
import { activeParentSession, saveParentSessions } from "../../utils/parentSession";

const msg = (e, f) => e?.response?.data?.message || (e?.response ? f : "No connection. Check your internet and try again.");

export default function ParentLogin() {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const [step, setStep] = useState("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [wait, setWait] = useState(0);
  const codeRef = useRef(null);

  // Already signed in on this phone: straight to the portal.
  useEffect(() => { if (activeParentSession()) navigate("/parent", { replace: true }); }, [navigate]);
  useEffect(() => {
    if (wait <= 0) return undefined;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const ask = async (e) => {
    if (e) e.preventDefault();
    setError("");
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 9) { setError("Enter your phone number, like 0712 345 678."); return; }
    setBusy(true);
    try {
      await API.post("/parent/auth/request-code", { phone });
      setStep("code");
      setCode("");
      setWait(60);
      setTimeout(() => codeRef.current?.focus(), 50);
    } catch (err) {
      setError(msg(err, "The code could not be sent. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e) => {
    e.preventDefault();
    setError("");
    if (code.replace(/\D/g, "").length !== 6) { setError("Enter the 6-digit code from your child's account."); return; }
    setBusy(true);
    try {
      const r = await API.post("/parent/auth/verify", { phone, code });
      saveParentSessions(r.data?.sessions || []);
      navigate("/parent", { replace: true });
    } catch (err) {
      setError(msg(err, "The code could not be checked. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthScreen
      tagline="Parent portal"
      statement="See your child's fees, results, attendance and leave, and talk to the school — all with your phone number."
      top={<ThemeToggle theme={theme} onToggle={toggleTheme} />}
    >
      <h1 className="dc-auth-title">{step === "phone" ? "Parent sign-in" : "Enter the code"}</h1>
      <p className="dc-auth-desc">
        {step === "phone"
          ? "Use the phone number the school has for you on your child's admission form. We show a code in your child's Doravo app and student portal. No password needed."
          : <>If <b>{phone}</b> is on a student's admission form, a 6-digit code is now showing at the top of your child's Doravo app and student portal. Ask your child to read it to you. It works for 10 minutes.</>}
      </p>

      {error && <div className="dc-alert" role="alert" style={{ marginBottom: 12 }}><AlertTriangle size={16} /><span>{error}</span></div>}

      {step === "phone" ? (
        <form onSubmit={ask} style={{ display: "grid", gap: 14 }}>
          <label className="dc-field" htmlFor="parentPhone">
            <span className="dc-field-label">Your phone number</span>
            <input id="parentPhone" className="dc-input dc-num" type="tel" inputMode="tel" autoComplete="tel" placeholder="0712 345 678"
              value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} autoFocus />
            <span className="dc-field-hint">If you have children in more than one Doravo school, you will see all of them.</span>
          </label>
          <Button type="submit" variant="primary" className="dc-btn-lg" Icon={Smartphone} loading={busy} disabled={busy}>Send me a code</Button>
        </form>
      ) : (
        <form onSubmit={verify} style={{ display: "grid", gap: 14 }}>
          <label className="dc-field" htmlFor="parentCode">
            <span className="dc-field-label">Code from your child's account</span>
            <input id="parentCode" ref={codeRef} className="dc-input dc-num" inputMode="numeric" autoComplete="one-time-code" placeholder="123456"
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} maxLength={6}
              style={{ letterSpacing: "0.3em", fontSize: 20, textAlign: "center" }} />
          </label>
          <Button type="submit" variant="primary" className="dc-btn-lg" Icon={KeyRound} loading={busy} disabled={busy || code.length !== 6}>Open the parent portal</Button>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "space-between" }}>
            <Button type="button" variant="ghost" Icon={ArrowLeft} onClick={() => { setStep("phone"); setError(""); }} disabled={busy}>Change number</Button>
            <Button type="button" variant="ghost" onClick={() => ask()} disabled={busy || wait > 0}>{wait > 0 ? `Send again in ${wait}s` : "Send the code again"}</Button>
          </div>
        </form>
      )}

      <p className="dc-auth-foot" style={{ display: "flex", gap: 6, alignItems: "flex-start" }}>
        <ShieldCheck size={15} style={{ flex: "none", marginTop: 2 }} />
        <span>Only you and your child should see the code. The school will never ask you for it. No code? Ask the school office to check your number on your child's admission form. Approving leave needs a separate code sent to your phone by SMS.</span>
      </p>
      <p className="dc-auth-foot" style={{ marginTop: 6 }}><a href="/login">School staff or student? Sign in here</a></p>
    </AuthScreen>
  );
}
