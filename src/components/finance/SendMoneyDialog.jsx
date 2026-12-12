import React, { useCallback, useEffect, useState } from "react";
import { Send, Smartphone, Store, Landmark, Wallet, RefreshCw, CheckCircle2, XCircle, Search } from "lucide-react";
import { Button, Badge, PageOverlay } from "../dashboard/DashboardKit";
import { SENDOUT_TONE, kshOut, sendErr } from "../../utils/sendMoneyView";

/* =========================================================================
   "Send by M-Pesa" (update 72) — Doravo Finance sends a refund or a creator payout from Doravo's paybill:
   to a phone (B2C), a till (Buy Goods) or a paybill + account. Order refunds can go into the payer's
   Doravo wallet instead. Finance types the Finance password; the M-Pesa code is recorded when Safaricom
   answers (this dialog asks every 4 seconds). If M-Pesa does not answer: Check with M-Pesa, or record the
   code from the paybill statement, or mark it as not sent.
   Backend: /api/finance/send-money (routes/sendMoney.js).
   Props: api, area (market_refund | docs_refund | live_refund | demo_refund | wallet_out | market_payout |
          live_payout), refId, title, onClose, onDone (money sent or put in the wallet — reload the list)
========================================================================= */
const DEST = [
  { id: "phone", label: "Phone", Icon: Smartphone },
  { id: "till", label: "Till (Buy Goods)", Icon: Store },
  { id: "paybill", label: "Paybill", Icon: Landmark },
];
/* a full-screen page (UI_RULES.md §2), the Send button in its sticky header (§5) */
const body = { display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12, overflowWrap: "anywhere" };
const muted = { color: "var(--text-muted)", fontSize: 12.5 };
const seg = (on) => ({ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 12px", borderRadius: 10, cursor: "pointer", fontWeight: 600, fontSize: 13.5,
  border: `1px solid ${on ? "var(--primary, #8B1E2D)" : "var(--border)"}`, background: on ? "var(--primary-tint, rgba(139,30,45,.08))" : "transparent", color: on ? "var(--primary, #8B1E2D)" : "inherit" });
function Field({ label, hint, children }) {
  return <label className="dc-field"><span className="dc-field-label">{label}</span>{children}{hint && <span style={muted}>{hint}</span>}</label>;
}

export default function SendMoneyDialog({ api, area, refId, title, onClose, onDone, sendout = null }) {
  const [q, setQ] = useState(null);
  const [setup, setSetup] = useState(null);
  const [error, setError] = useState("");
  const [f, setF] = useState({ to: "mpesa", destType: "phone", phone: "", till: "", paybill: "", account: "", amount: "", reason: "", password: "" });
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [so, setSo] = useState(sendout); // the payment being followed (Finance > M-Pesa payouts opens one directly)
  const [fix, setFix] = useState(null); // { kind: "record" | "failed", text, password }
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  const direct = !!sendout;
  useEffect(() => {
    if (direct) return undefined;
    let live = true;
    Promise.all([api.post("/finance/send-money/quote", { area, ref: refId }), api.get("/finance/send-money/status", { params: { t: Date.now() } })])
      .then(([a, b]) => {
        if (!live) return;
        const d = a.data;
        setQ(d); setSetup(b.data);
        setF((x) => ({ ...x, phone: d.phone || "", amount: d.variableAmount ? String(d.max ?? d.amount ?? "") : "", to: b.data.ready ? "mpesa" : d.canWallet ? "wallet" : "mpesa" }));
        if (d.existing) setSo(d.existing);
      })
      .catch((e) => { if (live) setError(sendErr(e, "Could not get this payment ready.")); });
    return () => { live = false; };
  }, [api, area, refId, direct]);

  // follow the payment until M-Pesa answers
  const soId = so && so.open ? so.id : null;
  useEffect(() => {
    if (!soId) return undefined;
    const t = setInterval(() => {
      api.get(`/finance/send-money/${soId}`, { params: { t: Date.now() } }).then((r) => {
        const s = r.data.sendout;
        setSo(s);
        if (!s.open) setMsg("");
        if (s.status === "paid" && onDone) onDone(s);
      }).catch(() => {});
    }, 4000);
    return () => clearInterval(t);
  }, [api, soId, onDone]);

  const send = useCallback(async () => {
    setBusy("send"); setMsg("");
    try {
      const body = { area, ref: refId, to: f.to, password: f.password, reason: f.reason };
      if (f.to === "mpesa") Object.assign(body, { destType: f.destType, phone: f.phone, till: f.till, paybill: f.paybill, account: f.account }, q.variableAmount ? { amount: f.amount } : {});
      const r = (await api.post("/finance/send-money/send", body)).data;
      setMsg(r.message || "Done.");
      setF((x) => ({ ...x, password: "" }));
      if (r.to === "wallet") { if (onDone) onDone(null); } else setSo(r.sendout);
    } catch (e) { setMsg(""); setError(sendErr(e)); setF((x) => ({ ...x, password: "" })); }
    setBusy("");
  }, [api, area, refId, f, q, onDone]);

  const act = async (kind) => {
    setBusy(kind); setError("");
    try {
      const path = kind === "check" ? "check" : kind === "record" ? "record" : "failed";
      const body = kind === "record" ? { receipt: fix.text, password: fix.password } : kind === "failed" ? { note: fix.text, password: fix.password } : {};
      const r = (await api.post(`/finance/send-money/${so.id}/${path}`, body)).data;
      setSo(r.sendout); setMsg(r.message || ""); setFix(null);
      if (r.sendout.status === "paid" && onDone) onDone(r.sendout);
    } catch (e) { setError(sendErr(e)); }
    setBusy("");
  };

  const ready = !!(setup && setup.ready);
  const okDest = f.destType === "phone" ? /^(?:\+?254|0)?[17]\d{8}$/.test(f.phone.replace(/\s+/g, "")) : f.destType === "till" ? /^\d{5,8}$/.test(f.till.trim()) : /^\d{5,7}$/.test(f.paybill.trim()) && f.account.trim().length > 0;
  const okAmount = !q || !q.variableAmount || (Number(f.amount) >= (setup ? setup.min : 10) && (q.max == null || Number(f.amount) <= q.max));
  const okReason = !q || !q.needsReason || f.reason.trim().length >= 5;
  const canSend = q && !busy && f.password.length > 0 && okReason && (f.to === "wallet" ? q.canWallet : ready && okDest && okAmount);
  const shown = q ? (q.variableAmount ? Number(f.amount) || 0 : q.amount) : 0;

  const showForm = q && !so && !(msg && f.to === "wallet");
  const sendButton = showForm
    ? <Button variant="primary" Icon={f.to === "wallet" ? Wallet : Send} loading={busy === "send"} disabled={!canSend} onClick={send}>{f.to === "wallet" ? `Put ${kshOut(q.amount)} in the wallet` : `Send ${kshOut(shown)} by M-Pesa`}</Button>
    : null;
  return (
    <PageOverlay title={title || "Send by M-Pesa"} Icon={Send} desc="Money goes from Doravo's paybill. The M-Pesa code is recorded when Safaricom answers."
      onClose={busy === "send" ? undefined : onClose} backLabel="Close" actions={sendButton} data-testid="send-money-page">
      <div style={body}>
        {!q && !error && !direct && <div style={muted}>Getting the payment ready…</div>}
        {direct && so && <div style={muted}>{so.areaLabel}{so.who ? ` · ${so.who}` : ""}{so.reason ? ` · ${so.reason}` : ""}</div>}
        {error && <div role="alert" style={{ color: "var(--destructive)", fontWeight: 600, fontSize: 13.5 }}>{error}</div>}

        {q && (
          <div style={{ background: "var(--bg-subtle, #F7F7F5)", borderRadius: 10, padding: 12 }}>
            <div style={{ fontSize: 22, fontWeight: 800 }}>{kshOut(shown)}</div>
            <div>{q.areaLabel}{q.title ? ` · ${q.title}` : ""}</div>
            {q.who && <div style={muted}>To {q.who}</div>}
            {q.note && <div style={{ ...muted, color: "#b45309" }}>{q.note}</div>}
          </div>
        )}

        {/* following a payment */}
        {so && (
          <div style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 12, display: "grid", gap: 8 }} data-testid="sendout-status">
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <Badge tone={SENDOUT_TONE[so.status]}>{so.statusLabel}</Badge>
              <b>{kshOut(so.amount)}</b><span style={muted}>to {so.destType === "phone" ? so.dest : `${so.destTypeLabel} ${so.dest}${so.account ? `, account ${so.account}` : ""}`}</span>
            </div>
            {so.status === "paid" && <div style={{ color: "var(--accent-2)", fontWeight: 700 }}><CheckCircle2 size={15} style={{ verticalAlign: -2 }} /> Sent. M-Pesa {so.receipt}{so.receiverName ? ` · ${so.receiverName}` : ""}</div>}
            {so.status === "failed" && <div style={{ color: "var(--destructive)" }}><XCircle size={15} style={{ verticalAlign: -2 }} /> {so.resultText || "Not sent."} You can send it again.</div>}
            {so.open && <div style={muted}>{so.status === "unknown" ? so.resultText : "Waiting for M-Pesa. This usually takes under a minute; you can close this window, the code is recorded by itself."}</div>}
            {so.open && !fix && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Button size="sm" Icon={Search} loading={busy === "check"} disabled={!!busy} onClick={() => act("check")}>Check with M-Pesa</Button>
                <Button size="sm" variant="ghost" onClick={() => setFix({ kind: "record", text: "", password: "" })}>Type the M-Pesa code</Button>
                <Button size="sm" variant="ghost" onClick={() => setFix({ kind: "failed", text: "", password: "" })}>It was not sent</Button>
              </div>
            )}
            {fix && (
              <div style={{ display: "grid", gap: 8 }}>
                <Field label={fix.kind === "record" ? "M-Pesa code from the paybill statement" : "How do you know it was not sent?"}>
                  <input className="dc-input" value={fix.text} maxLength={200} placeholder={fix.kind === "record" ? "TKA1B2C3D4" : "e.g. Not on the paybill statement"} onChange={(e) => setFix({ ...fix, text: fix.kind === "record" ? e.target.value.toUpperCase() : e.target.value })} />
                </Field>
                <Field label="Your Finance password"><input className="dc-input" type="password" autoComplete="current-password" value={fix.password} onChange={(e) => setFix({ ...fix, password: e.target.value })} /></Field>
                <div style={{ display: "flex", gap: 8 }}>
                  <Button size="sm" variant="primary" loading={busy === fix.kind} disabled={!!busy || !fix.password || fix.text.trim().length < (fix.kind === "record" ? 8 : 4)} onClick={() => act(fix.kind)}>{fix.kind === "record" ? "Record as sent" : "Mark as not sent"}</Button>
                  <Button size="sm" variant="ghost" onClick={() => setFix(null)}>Cancel</Button>
                </div>
              </div>
            )}
            {so.status === "failed" && !direct && <Button size="sm" Icon={RefreshCw} onClick={() => { setSo(null); setMsg(""); setError(""); }}>Send again</Button>}
          </div>
        )}
        {msg && <div style={{ fontSize: 13.5, fontWeight: 600 }}>{msg}</div>}

        {/* the form */}
        {showForm && (
          <>
            {q.canWallet && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }} role="radiogroup" aria-label="Where the refund goes">
                <span role="radio" aria-checked={f.to === "mpesa"} tabIndex={0} style={seg(f.to === "mpesa")} onClick={() => set("to", "mpesa")} onKeyDown={(e) => e.key === "Enter" && set("to", "mpesa")}><Smartphone size={15} /> By M-Pesa</span>
                <span role="radio" aria-checked={f.to === "wallet"} tabIndex={0} style={seg(f.to === "wallet")} onClick={() => set("to", "wallet")} onKeyDown={(e) => e.key === "Enter" && set("to", "wallet")}><Wallet size={15} /> Into the Doravo wallet</span>
              </div>
            )}
            {f.to === "mpesa" && !ready && setup && (
              <div style={{ border: "1px solid #f0c36d", background: "#fff8e6", borderRadius: 10, padding: 10, fontSize: 13 }}>
                <b>Sending with M-Pesa is not set up on the server yet.</b> Missing: {setup.missing.join(", ") || "—"}.{q.canWallet ? " You can put the refund in the Doravo wallet instead." : ""}
              </div>
            )}
            {f.to === "mpesa" && (
              <>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }} role="radiogroup" aria-label="Send to">
                  {DEST.map((d) => <span key={d.id} role="radio" aria-checked={f.destType === d.id} tabIndex={0} style={seg(f.destType === d.id)} onClick={() => set("destType", d.id)} onKeyDown={(e) => e.key === "Enter" && set("destType", d.id)}><d.Icon size={15} /> {d.label}</span>)}
                </div>
                {f.destType === "phone" && <Field label="M-Pesa phone number" hint={q.phone ? "The number they paid with. Change it if they asked for another." : "Type the number to send to."}><input className="dc-input" inputMode="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="0712345678" /></Field>}
                {f.destType === "till" && <Field label="Till number (Buy Goods)"><input className="dc-input" inputMode="numeric" value={f.till} onChange={(e) => set("till", e.target.value.replace(/[^\d]/g, ""))} placeholder="e.g. 521234" /></Field>}
                {f.destType === "paybill" && (
                  <>
                    <Field label="Paybill number"><input className="dc-input" inputMode="numeric" value={f.paybill} onChange={(e) => set("paybill", e.target.value.replace(/[^\d]/g, ""))} placeholder="e.g. 247247" /></Field>
                    <Field label="Account number" hint="Up to 13 letters or numbers."><input className="dc-input" value={f.account} maxLength={13} onChange={(e) => set("account", e.target.value)} /></Field>
                  </>
                )}
                {q.variableAmount && <Field label="Amount (KSh)" hint={q.max != null ? `The wallet has ${kshOut(q.max)}.` : ""}><input className="dc-input" inputMode="numeric" value={f.amount} onChange={(e) => set("amount", e.target.value.replace(/[^\d]/g, ""))} /></Field>}
              </>
            )}
            {q.needsReason && <Field label="Reason for the refund"><input className="dc-input" value={f.reason} maxLength={300} onChange={(e) => set("reason", e.target.value)} placeholder="e.g. Bought twice by mistake" /></Field>}
            <Field label="Your Finance password" hint="Type it again, then press the Send button at the top (or Enter)."><input className="dc-input" type="password" autoComplete="current-password" value={f.password} onChange={(e) => set("password", e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && canSend) send(); }} /></Field>
          </>
        )}
        {q && q.history && q.history.filter((h) => !so || h.id !== so.id).length > 0 && (
          <div style={muted}>Earlier: {q.history.filter((h) => !so || h.id !== so.id).slice(0, 4).map((h) => `${h.statusLabel} ${kshOut(h.amount)}${h.receipt ? ` (${h.receipt})` : ""}`).join(" · ")}</div>
        )}
      </div>
    </PageOverlay>
  );
}

/** A button that opens the dialog. `last` (optional) is the latest payment for this row (useSendouts). */
export function SendMoneyButton({ api, area, refId, title, label = "Send by M-Pesa", last, onDone, size = "sm", variant = "secondary", disabled }) {
  const [open, setOpen] = useState(false);
  const paid = last && last.status === "paid";
  return (
    <>
      {last && (
        <span style={{ display: "inline-flex", flexDirection: "column", marginRight: 6 }}>
          <Badge tone={SENDOUT_TONE[last.status]}>{paid ? `Sent ${last.receipt}` : last.statusLabel}</Badge>
        </span>
      )}
      {!paid && <Button size={size} variant={variant} Icon={Send} disabled={disabled} onClick={() => setOpen(true)}>{label}</Button>}
      {open && <SendMoneyDialog api={api} area={area} refId={refId} title={title} onClose={() => setOpen(false)} onDone={(s) => { if (onDone) onDone(s); }} />}
    </>
  );
}
