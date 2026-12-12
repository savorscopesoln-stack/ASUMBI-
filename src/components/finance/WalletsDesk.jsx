import React, { useCallback, useEffect, useState } from "react";
import { Wallet, Search, Settings2, ArrowDownLeft, ArrowUpRight, CheckCircle2, RefreshCw } from "lucide-react";
import { Panel, Button, EmptyState, MetricStrip, Toast, PageOverlay, Badge, StatusCard } from "../dashboard/DashboardKit";
import { kshText, MOVE_LABEL } from "../../utils/walletPay";
import { SendMoneyButton } from "./SendMoneyDialog";

/* =========================================================================
   Doravo Finance → "Doravo wallets" (update 71)
   Money schools, Teacher Docs teachers and Live Classes learners paid in advance (or paid more than the price).
   It never expires and leaves only through Finance: send it back by M-Pesa by hand and type the M-Pesa code
   ("Send money back"), add money paid to Doravo another way ("Add money"), confirm a top up whose M-Pesa
   message came but the app did not hear, and set the smallest plain top up (KSh 100 at first).
   Backend: /api/finance/wallets (routes/wallet.hooks.js, utils/wallet).
========================================================================= */
const errText = (e, fb = "Something went wrong. Try again.") => e?.response?.data?.message || fb;
const TYPE_TONE = { school: "primary", docs: "info", live: "success" };
const TOPUP_TONE = { paid: "success", pending: "warning", failed: "danger", cancelled: "neutral" };
const day = (d) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
function Field({ label, hint, children }) {
  return <label className="dc-field"><span className="dc-field-label">{label}</span>{children}{hint && <span style={{ color: "var(--text-muted)", fontSize: 12.5 }}>{hint}</span>}</label>;
}

export default function WalletsDesk({ api }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [type, setType] = useState("");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState(null);
  const [toast, setToast] = useState(null);
  const [minTopup, setMinTopup] = useState("");
  const [saving, setSaving] = useState(false);
  const notify = useCallback((msg, kind = "success") => setToast({ msg, type: kind, id: Date.now() }), []);
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(null), 4000); return () => clearTimeout(t); }, [toast]);
  const load = useCallback(async (opts = {}) => {
    try {
      const r = (await api.get("/finance/wallets", { params: { type: opts.type ?? type ?? "", q: opts.q ?? q ?? "", t: Date.now() } })).data;
      setData(r); setError("");
      setMinTopup((m) => (m === "" ? String(r.settings?.minTopup ?? 100) : m));
    } catch (e) { setError(errText(e, "Could not load the wallets.")); }
  }, [api, type, q]);
  useEffect(() => {
    let live = true;
    api.get("/finance/wallets", { params: { t: Date.now() } })
      .then((r) => { if (!live) return; setData(r.data); setMinTopup(String(r.data.settings?.minTopup ?? 100)); })
      .catch((e) => { if (live) setError(errText(e, "Could not load the wallets.")); });
    return () => { live = false; };
  }, [api]);

  const saveSettings = async () => {
    setSaving(true);
    try { await api.put("/finance/wallets/settings", { minTopup: Number(minTopup) }); notify("Saved. The smallest top up is now " + kshText(Number(minTopup)) + "."); load(); }
    catch (e) { notify(errText(e), "error"); }
    setSaving(false);
  };

  if (openId) return <><WalletDetail api={api} id={openId} notify={notify} onClose={() => { setOpenId(null); load(); }} /><Toast toast={toast} /></>;
  if (error && !data) return <StatusCard error title="Doravo wallets" message={error}><Button onClick={() => load()}>Try again</Button></StatusCard>;
  if (!data) return <StatusCard loading title="Loading wallets…" />;
  const held = (type) => (data.totals || []).filter((x) => !type || x.type === type).reduce((n, x) => n + Number(x.held || 0), 0);
  const count = (data.totals || []).reduce((n, x) => n + Number(x.wallets || 0), 0);
  return (
    <div>
      <MetricStrip items={[
        { label: "Held for customers", value: kshText(held()) },
        { label: "Wallets", value: count },
        { label: "Schools", value: kshText(held("school")) },
        { label: "Teacher Docs + Live", value: kshText(held("docs") + held("live")) },
      ]} />
      <Panel title="Doravo wallets" Icon={Wallet} style={{ marginTop: 14 }} desc="Money paid in advance. It never expires. To give it back, send it by M-Pesa and record it here with the M-Pesa code.">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end", marginBottom: 10 }}>
          <Field label="Who"><select className="dc-select" value={type} onChange={(e) => { setType(e.target.value); load({ type: e.target.value }); }}>
            <option value="">Everyone</option><option value="school">Schools</option><option value="docs">Teacher Docs teachers</option><option value="live">Live Classes learners</option>
          </select></Field>
          <Field label="Search"><input className="dc-input" value={q} placeholder="School, name or phone" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") load(); }} /></Field>
          <Button Icon={Search} onClick={() => load()}>Search</Button>
          <Button variant="ghost" Icon={RefreshCw} onClick={() => load()}>Refresh</Button>
        </div>
        {!data.wallets.length ? <EmptyState Icon={Wallet} title="No wallets yet" hint="A wallet appears the first time someone pays more than the price or tops up." /> : (
          <div className="dc-table-wrap">
            <table className="dc-table" aria-label="Doravo wallets">
              <thead><tr><th>Who</th><th>Type</th><th style={{ textAlign: "right" }}>Balance</th><th>Last movement</th><th /></tr></thead>
              <tbody>{data.wallets.map((w) => (
                <tr key={w.id}>
                  <td><b>{w.name}</b>{w.name !== w.key && <div style={{ color: "var(--text-muted)", fontSize: 12 }}>{w.key}</div>}</td>
                  <td><Badge tone={TYPE_TONE[w.type]}>{w.typeLabel}</Badge></td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{kshText(w.balance)}</td>
                  <td>{day(w.lastAt)}</td>
                  <td><Button size="sm" onClick={() => setOpenId(w.id)}>Open</Button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Panel>
      <Panel title="Wallet settings" Icon={Settings2} style={{ marginTop: 14 }} desc="The smallest plain top up (with nothing being bought). When paying for something, the smallest amount is always the price minus the wallet.">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end" }}>
          <Field label="Smallest top up (KSh)"><input className="dc-input" inputMode="numeric" value={minTopup} onChange={(e) => setMinTopup(e.target.value)} style={{ maxWidth: 160 }} /></Field>
          <Button variant="primary" loading={saving} disabled={!(Number(minTopup) >= 1)} onClick={saveSettings}>Save</Button>
        </div>
      </Panel>
      <Toast toast={toast} />
    </div>
  );
}

function WalletDetail({ api, id, notify, onClose }) {
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState(null); // { direction, amount, receipt, reason }
  const [busy, setBusy] = useState("");
  const [codes, setCodes] = useState({});
  const load = useCallback(async () => {
    try { setD((await api.get(`/finance/wallets/${id}`, { params: { t: Date.now() } })).data); setError(""); } catch (e) { setError(errText(e, "Could not load the wallet.")); }
  }, [api, id]);
  useEffect(() => {
    let live = true;
    api.get(`/finance/wallets/${id}`, { params: { t: Date.now() } }).then((r) => { if (live) setD(r.data); }).catch((e) => { if (live) setError(errText(e, "Could not load the wallet.")); });
    return () => { live = false; };
  }, [api, id]);
  const adjust = async () => {
    setBusy("adjust");
    try {
      const r = (await api.post(`/finance/wallets/${id}/adjust`, { ...form, amount: Number(form.amount) })).data;
      setD(r); setForm(null);
      notify(form.direction === "out" ? "Recorded: the money was sent back." : "Added to the wallet.");
    } catch (e) { notify(errText(e), "error"); }
    setBusy("");
  };
  const confirm = async (tid) => {
    setBusy(`t${tid}`);
    try { setD((await api.post(`/finance/wallets/topups/${tid}/confirm`, { receipt: codes[tid] || "" })).data); notify("Top up confirmed. The money is in the wallet."); }
    catch (e) { notify(errText(e), "error"); }
    setBusy("");
  };
  const w = d?.wallet;
  return (
    <PageOverlay title={w ? w.name : "Wallet"} Icon={Wallet} onClose={onClose} desc={w ? `${w.typeLabel} · balance ${kshText(w.balance)}` : ""}>
      {error && <StatusCard error title="Wallet" message={error}><Button onClick={load}>Try again</Button></StatusCard>}
      {!d && !error && <StatusCard loading title="Loading…" />}
      {d && (
        <>
          <Panel title={`Balance ${kshText(w.balance)}`} Icon={Wallet} desc="Send by M-Pesa takes the money out of the wallet and sends it from Doravo's paybill; if M-Pesa fails it comes back. Sent it another way? Use Record money sent back and type the code.">
            {!form && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {w.balance > 0 && <SendMoneyButton api={api} area="wallet_out" refId={w.id} title={`Send money back to ${w.name}`} label="Send by M-Pesa" size={undefined} variant="primary" onDone={load} />}
                <Button Icon={ArrowUpRight} disabled={!(w.balance > 0)} onClick={() => setForm({ direction: "out", amount: String(w.balance), receipt: "", reason: "" })}>Record money sent back</Button>
                <Button Icon={ArrowDownLeft} onClick={() => setForm({ direction: "in", amount: "", receipt: "", reason: "" })}>Add money</Button>
              </div>
            )}
            {form && (
              <div style={{ display: "grid", gap: 10, maxWidth: 520 }}>
                <b>{form.direction === "out" ? "Send money back (refund by M-Pesa)" : "Add money paid to Doravo another way"}</b>
                <Field label="Amount (KSh)"><input className="dc-input" inputMode="numeric" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
                <Field label="M-Pesa code" hint={form.direction === "out" ? "The code of the M-Pesa payment you sent to them." : "The code of their payment to Doravo."}><input className="dc-input" value={form.receipt} onChange={(e) => setForm({ ...form, receipt: e.target.value.toUpperCase() })} placeholder="SKL4ABCD12" /></Field>
                <Field label="Reason"><input className="dc-input" value={form.reason} maxLength={300} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder={form.direction === "out" ? "e.g. The school asked for its balance back" : "e.g. Paid at the Doravo office"} /></Field>
                <div style={{ display: "flex", gap: 8 }}>
                  <Button variant="primary" loading={busy === "adjust"} disabled={!!busy || !(Number(form.amount) > 0) || form.receipt.trim().length < 8 || form.reason.trim().length < 4} onClick={adjust}>{form.direction === "out" ? "Record the refund" : "Add to the wallet"}</Button>
                  <Button variant="ghost" onClick={() => setForm(null)}>Cancel</Button>
                </div>
              </div>
            )}
          </Panel>
          {d.topups.some((t) => t.status !== "paid") && (
            <Panel title="Top ups not confirmed" Icon={CheckCircle2} style={{ marginTop: 14 }} desc="If they have the M-Pesa message but the app did not hear from M-Pesa, type the code to add the money.">
              {d.topups.filter((t) => t.status !== "paid").map((t) => (
                <div key={t.id} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end", padding: "8px 0", borderBottom: "1px solid var(--border)" }}>
                  <div style={{ minWidth: 200 }}><b>{t.ref}</b> · {kshText(t.amount)} <Badge tone={TOPUP_TONE[t.status]}>{t.status}</Badge><div style={{ color: "var(--text-muted)", fontSize: 12 }}>{t.phone} · {day(t.at)}{t.failureReason ? ` · ${t.failureReason}` : ""}</div></div>
                  <input className="dc-input" style={{ maxWidth: 180 }} placeholder="M-Pesa code" value={codes[t.id] || ""} onChange={(e) => setCodes({ ...codes, [t.id]: e.target.value.toUpperCase() })} />
                  <Button size="sm" loading={busy === `t${t.id}`} disabled={!!busy || (codes[t.id] || "").length < 8} onClick={() => confirm(t.id)}>Confirm</Button>
                </div>
              ))}
            </Panel>
          )}
          <Panel title="Movements" Icon={Wallet} style={{ marginTop: 14 }}>
            {!d.ledger.length ? <EmptyState Icon={Wallet} title="No movements yet" /> : (
              <div className="dc-table-wrap">
                <table className="dc-table" aria-label="Wallet movements">
                  <thead><tr><th>Date</th><th>What</th><th>Where</th><th>Note</th><th>M-Pesa</th><th>By</th><th style={{ textAlign: "right" }}>Amount</th><th style={{ textAlign: "right" }}>Balance</th></tr></thead>
                  <tbody>{d.ledger.map((l) => (
                    <tr key={l.id}>
                      <td>{day(l.at)}</td><td>{MOVE_LABEL[l.kind] || l.kind}</td><td>{l.areaLabel}</td><td>{l.note || l.ref}</td><td>{l.receipt || "—"}</td><td>{l.actor || "—"}</td>
                      <td style={{ textAlign: "right", fontWeight: 700, color: l.amount >= 0 ? "var(--accent-2)" : undefined }}>{l.amount >= 0 ? "+" : "−"}{kshText(Math.abs(l.amount))}</td>
                      <td style={{ textAlign: "right" }}>{kshText(l.balanceAfter)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </Panel>
        </>
      )}
    </PageOverlay>
  );
}
