import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BadgeCheck, Trash2, LogOut, Smartphone, MessageCircle, Phone, PartyPopper } from "lucide-react";
import API, { clearApiCache } from "../api";
import { Screen, Panel, Button, Badge, StatusCard } from "../components/dashboard/DashboardKit";
import { ensureThemeTokens } from "../utils/themeTokens";
import { signOut } from "../utils/signOut";
import { SITE, waLink } from "../config/site";

/* =========================================================================
   DEMO DECISION (update 62) — /demo-decision
   A demo school's admin chooses what happens to the school:
     - Make it a real school: pay the balance with M-Pesa (the fee for the school type minus what the demo
       cost). The school is permanent at once and every page opens again.
     - Delete this demo school: the school and everything in it goes. A paid demo gets half its fee back
       (Doravo Finance sends it by M-Pesa).
   When the free days are over this is the only page that works (server.js, App.jsx user.demoEnded).
   While the demo still runs, the demo banner (AdminLayout) links here. API: /api/signup/demo/*.
========================================================================= */
const errText = (e, fb = "Something went wrong. Try again.") => e?.response?.data?.message || (e?.message && !/status code/i.test(e.message) ? e.message : fb);
const readUser = () => { try { return JSON.parse(localStorage.getItem("user") || "{}"); } catch { return {}; } };
const ksh = (n) => `KSh ${Number(n || 0).toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;
const longDate = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Nairobi" }) : "");

function Row({ label, value, strong }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "6px 0", borderBottom: "1px solid var(--border)", fontSize: 14 }}>
      <span style={{ color: "var(--text-muted)" }}>{label}</span>
      <span style={{ fontWeight: strong ? 700 : 500, whiteSpace: "nowrap" }}>{value}</span>
    </div>
  );
}

export default function DemoDecision() {
  ensureThemeTokens();
  const navigate = useNavigate();
  const [info, setInfo] = useState(null);
  const [loadErr, setLoadErr] = useState("");
  const [phone, setPhone] = useState("");
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  const [done, setDone] = useState(null); // "converted" | "deleted"
  const poll = useRef(null);

  const finishConverted = useCallback(() => {
    localStorage.setItem("user", JSON.stringify({ ...readUser(), demoEnded: false }));
    try { sessionStorage.removeItem("demo_info"); } catch { /* private mode */ }
    try { clearApiCache && clearApiCache(); } catch { /* ignore */ }
    setDone("converted");
  }, []);

  const load = useCallback(async () => {
    try {
      const r = (await API.get("/signup/demo/mine", { params: { t: Date.now() } })).data;
      setLoadErr("");
      if (!r.demo) {
        if (r.converted || readUser().demoEnded) finishConverted();
        setInfo((prev) => ({ ...r, schoolName: prev?.schoolName, key: prev?.key, supportPhone: prev?.supportPhone }));
        return r;
      }
      setInfo(r);
      setPhone((p) => p || r.phone || "");
      return r;
    } catch (e) { setLoadErr(errText(e, "Could not load your demo school.")); return null; }
  }, [finishConverted]);

  useEffect(() => { load(); return () => clearInterval(poll.current); }, [load]);

  // while an M-Pesa prompt is open, look every 5 seconds (3 minutes at most)
  const startPolling = () => {
    clearInterval(poll.current);
    let n = 0;
    poll.current = setInterval(async () => {
      n += 1;
      const r = await load();
      if (!r || !r.demo || !r.convert || r.convert.status !== "pending" || n > 36) {
        clearInterval(poll.current);
        if (r && r.demo && r.convert && ["failed", "cancelled"].includes(r.convert.status)) {
          setMsg({ tone: "warning", text: `The payment was not completed${r.convert.note ? ` (${r.convert.note})` : ""}. No money was taken. Try again.` });
        }
      }
    }, 5000);
  };

  const convert = async () => {
    setBusy("convert"); setMsg(null);
    try {
      const r = (await API.post("/signup/demo/convert", { phone })).data;
      if (r.status === "converted") { finishConverted(); return; }
      setMsg({ tone: r.status === "manual" ? "info" : "success", text: r.message });
      if (r.status === "pending") startPolling();
      await load();
    } catch (e) { setMsg({ tone: "warning", text: errText(e) }); } finally { setBusy(""); }
  };

  const remove = async () => {
    setBusy("delete"); setMsg(null);
    try {
      const r = (await API.post("/signup/demo/delete", { confirm: typed })).data;
      setDone("deleted");
      setMsg({ tone: "success", text: r.message });
      setTimeout(() => signOut(), 8000);
    } catch (e) { setMsg({ tone: "warning", text: errText(e) }); } finally { setBusy(""); }
  };

  const help = (
    <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "16px 0 0", display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
      Questions?
      <a href={waLink(`Hello Doravo, about my demo school ${info?.schoolName || ""} (${info?.key || ""}).`)} target="_blank" rel="noreferrer" style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
        <MessageCircle size={15} /> WhatsApp {SITE.whatsappDisplay}
      </a>
      {info?.supportPhone && <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><Phone size={15} /> {info.supportPhone}</span>}
    </p>
  );

  if (done === "converted") {
    return (
      <Screen>
        <div style={{ maxWidth: 640, margin: "0 auto", padding: "40px 16px" }}>
          <Panel title="It is a real school now" Icon={PartyPopper}>
            <p data-testid="demo-converted">{info?.schoolName || "Your school"} is now a full Doravo school. Everything you added during the demo is kept. Thank you.</p>
            <Button variant="primary" onClick={() => navigate(readUser().setupRequired ? "/school-setup" : "/dashboard", { replace: true })}>Open my school</Button>
          </Panel>
        </div>
      </Screen>
    );
  }

  if (!info) {
    return <Screen><div style={{ padding: 24 }}><StatusCard loading={!loadErr} error={loadErr || null} title={loadErr ? "Demo school" : undefined} message={loadErr}>
      {loadErr && <Button onClick={load}>Try again</Button>}</StatusCard></div></Screen>;
  }

  if (!info.demo) {
    return (
      <Screen>
        <div style={{ maxWidth: 640, margin: "0 auto", padding: "40px 16px" }}>
          <Panel title={done === "deleted" ? "Demo school deleted" : "Not a demo school"} Icon={done === "deleted" ? Trash2 : BadgeCheck}>
            {msg && <div className="dc-alert" data-tone={msg.tone} role="status" style={{ marginBottom: 12 }}><span>{msg.text}</span></div>}
            <p>{done === "deleted" ? "You will be signed out in a few seconds." : "This school is not a demo school."}</p>
            {done === "deleted" ? <Button Icon={LogOut} onClick={() => signOut()}>Sign out now</Button>
              : <Button variant="primary" onClick={() => navigate("/dashboard", { replace: true })}>Open my school</Button>}
          </Panel>
        </div>
      </Screen>
    );
  }

  const pending = info.convert && info.convert.status === "pending" && info.convert.inProgress;
  return (
    <Screen>
      <div style={{ maxWidth: 980, margin: "0 auto", padding: "20px 16px 48px" }}>
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 22 }}>{info.schoolName}</h1>
            <p style={{ margin: "4px 0 0", color: "var(--text-muted)", fontSize: 14 }} data-testid="demo-state">
              {info.ended
                ? <>The free days of this demo school ended on <b>{longDate(info.endsAt)}</b>. Choose what happens to it. Until then only you can sign in.</>
                : <>This demo school works until <b>{longDate(info.endsAt)}</b>. You can make it a real school now.</>}
            </p>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {!info.ended && <Button onClick={() => navigate("/dashboard")}>Back to my school</Button>}
            <Button Icon={LogOut} onClick={() => signOut()}>Sign out</Button>
          </div>
        </header>

        {msg && <div className="dc-alert" data-tone={msg.tone} role="status" style={{ marginBottom: 12 }} data-testid="demo-msg"><span>{msg.text}</span></div>}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
          <Panel title="Make it a real school" Icon={BadgeCheck} desc="Keep the school and everything in it. It becomes permanent at once.">
            {info.priceSet ? (
              <>
                <Row label={`Price (${info.typeLabel})`} value={ksh(info.price)} />
                {info.paid > 0 && <Row label="Demo fee you paid (counts toward the price)" value={`− ${ksh(info.paid)}`} />}
                <Row label="To pay now" value={ksh(info.balance)} strong />
                {info.balance > 0 && (
                  <label className="dc-field" style={{ marginTop: 12 }}>
                    <span className="dc-field-label">M-Pesa number that will pay</span>
                    <input className="dc-input" inputMode="tel" placeholder="0712 345 678" value={phone} onChange={(e) => setPhone(e.target.value)} data-testid="convert-phone" />
                  </label>
                )}
                {pending && <div className="dc-alert" data-tone="info" role="status" style={{ marginTop: 12 }}><span><Smartphone size={15} /> Check your phone and enter your M-Pesa PIN. This page updates by itself.</span></div>}
                {info.convert && info.convert.status === "manual" && <p style={{ fontSize: 13, color: "var(--text-muted)" }}>Doravo makes it a real school when your payment for account <b>{info.accountRef}</b> arrives.</p>}
                <div style={{ marginTop: 12 }}>
                  <Button variant="primary" Icon={BadgeCheck} loading={busy === "convert"} disabled={!!busy || pending} onClick={convert} data-testid="convert-btn">
                    {info.balance > 0 ? `Pay ${ksh(info.balance)} with M-Pesa` : "Make it a real school"}
                  </Button>
                </div>
              </>
            ) : (
              <p>Doravo has not set the price for {info.typeLabel} schools yet. Contact Doravo{info.supportPhone ? ` on ${info.supportPhone}` : ""} and they will make it a real school for you.</p>
            )}
          </Panel>

          <Panel title="Delete this demo school" Icon={Trash2} desc="The school and everything in it (people, classes, marks, files) is deleted. This cannot be undone.">
            {info.refund > 0
              ? <p data-testid="refund-note">You paid {ksh(info.paid)} for the demo. Doravo sends back <b>{ksh(info.refund)}</b> (half) to {info.phone}.</p>
              : <p>Nothing is charged.</p>}
            <label className="dc-field">
              <span className="dc-field-label">Type <b>{info.key}</b> to confirm</span>
              <input className="dc-input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" data-testid="delete-confirm" />
            </label>
            <div style={{ marginTop: 12 }}>
              <Button variant="danger" Icon={Trash2} loading={busy === "delete"} disabled={!!busy || pending || typed.trim().toLowerCase() !== info.key} onClick={remove} data-testid="delete-btn">
                Delete school
              </Button>
            </div>
          </Panel>
        </div>
        {info.ended && <p style={{ marginTop: 16 }}><Badge tone="warning">Paused</Badge> <span style={{ fontSize: 13, color: "var(--text-muted)" }}>Nothing is deleted until you or Doravo choose.</span></p>}
        {help}
      </div>
    </Screen>
  );
}
