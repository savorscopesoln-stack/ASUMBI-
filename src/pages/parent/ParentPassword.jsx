/* =========================================================================
   PARENT PASSWORD (update 92) — /parent/password
   Parents sign in on the normal sign-in page with their phone number and 1234 the first time
   (?first=1). Before anything else they choose their own password here. Later they come back from the
   portal's "Password" button to change it (then the current password is asked).
   The new password is saved in every school the parent is signed in to (one parent sign-in per school);
   the server signs every other phone and computer out and returns a fresh token for this one.
   Backend: POST /api/parent/auth/password { current, password } (routes/parentPortal.js,
   services/parents/password.js).
========================================================================= */
import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { KeyRound, LogOut, ArrowLeft, AlertTriangle } from "lucide-react";
import API from "../../api";
import { Screen, Panel, Button, PasswordField, StatusCard } from "../../components/dashboard/DashboardKit";
import { readParent, activeParentSession, updateParentToken, signOutAllParent } from "../../utils/parentSession";

const MIN = 4;

export default function ParentPassword() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const sessions = readParent().sessions;
  const session = activeParentSession();
  const first = params.get("first") === "1" || sessions.some((s) => s.mustChangePassword);
  const [askCurrent, setAskCurrent] = useState(!first);
  const [current, setCurrent] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!session) {
    return (
      <Screen>
        <div style={{ width: "100%" }}>
          <StatusCard Icon={KeyRound} title="Please sign in" message="Sign in with your phone number and password first.">
            <Button variant="primary" onClick={() => navigate("/login?account=parent", { replace: true })}>Go to sign in</Button>
          </StatusCard>
        </div>
      </Screen>
    );
  }

  const signOut = () => { signOutAllParent(); navigate("/login?account=parent", { replace: true }); };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (pw.length < MIN) { setError(`Choose a password of at least ${MIN} characters.`); return; }
    if (pw === "1234") { setError("Choose a password other than 1234."); return; }
    if (pw !== pw2) { setError("The two passwords are not the same. Type them again."); return; }
    if (askCurrent && !current) { setError("Type your current password."); return; }
    setBusy(true);
    let saved = 0;
    let firstError = "";
    for (const s of sessions) {
      try {
        const r = await API.post("/parent/auth/password", { current, password: pw }, { parentToken: s.token });
        updateParentToken(s.tenant, r.data?.token);
        saved++;
      } catch (err) {
        const msg = err?.response?.data?.message || "Could not save the password. Check your connection and try again.";
        if (/current password/i.test(msg)) setAskCurrent(true);
        if (!firstError) firstError = msg;
      }
    }
    setBusy(false);
    if (saved) { navigate("/parent", { replace: true }); return; }
    setError(firstError);
  };

  const school = session.school?.name || "your child's school";
  return (
    <Screen>
      <div style={{ width: "100%", display: "grid", gap: 14 }}>
        <Panel
          title={first ? "Choose your own password" : "Change your password"}
          Icon={KeyRound}
          desc={first
            ? `Welcome${session.parent?.name ? `, ${session.parent.name}` : ""}. You signed in with 1234. Choose your own password now, so that only you can open ${school}'s parent portal.`
            : "Your new password works on every phone and computer. Other phones signed in as you are signed out."}
        >
          <form onSubmit={submit} noValidate style={{ display: "grid", gap: 14 }}>
            {error && (
              <div className="dc-alert" role="alert">
                <AlertTriangle size={16} style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
            )}
            <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", alignItems: "start" }}>
              {askCurrent && (
                <PasswordField id="pp-current" label="Current password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
              )}
              <PasswordField id="pp-new" label="New password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password"
                hint={`At least ${MIN} characters. Not 1234 and not your phone number.`} />
              <PasswordField id="pp-new2" label="Type the new password again" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
            </div>
            <div><Button type="submit" variant="primary" Icon={KeyRound} loading={busy} disabled={busy}>Save my password</Button></div>
          </form>
        </Panel>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
          {!first && <Button Icon={ArrowLeft} onClick={() => navigate("/parent")}>Back to the portal</Button>}
          <Button Icon={LogOut} onClick={signOut}>Sign out</Button>
        </div>
        <p style={{ fontSize: 12.5, color: "var(--text-muted)", textAlign: "center", margin: 0 }}>
          Forgot your password later? Ask the school office to reset it to 1234.
        </p>
      </div>
    </Screen>
  );
}
