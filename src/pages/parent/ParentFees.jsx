/* Parent portal ▸ Fees (update 90): balance, pay with an M-Pesa prompt (to the parent's own phone), paybill /
   bank details with the child's admission number, payments with receipts, fee items, the official statement.
   Backend: /student-fees/parent/:sid (GET), /pay/mpesa (POST), /intents/:id, /statement.pdf,
   /payments/:id/receipt.pdf — routes/studentFees.js, guarded by middleware/parentAuth.js. */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Wallet, Smartphone, Landmark, Receipt, Download, FileText, CheckCircle2, XCircle, RefreshCw, AlertTriangle, Clock } from "lucide-react";
import API from "../../api";
import { Panel, MetricStrip, Button, Badge, Tabs, EmptyState, Skeleton, Toast } from "../../components/dashboard/DashboardKit";
import { FEES_BASE, kes, fmtDate, fmtDateTime, normalizeKePhone, displayPhone, fillAccount, errMsg, PAYMENT_STATUS } from "../../utils/studentFees";
import { activeParentSession } from "../../utils/parentSession";

const save = async (url, name) => {
  const res = await API.get(url, { responseType: "blob" });
  const blob = res.data instanceof Blob ? res.data : new Blob([res.data], { type: "application/pdf" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
};
const KV = ({ k, v }) => (v ? <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13.5 }}><span style={{ color: "var(--text-muted)" }}>{k}</span><b style={{ fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere", textAlign: "right" }}>{v}</b></div> : null);
const WAY = { border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", padding: 14, display: "grid", gap: 8 };

export default function ParentFees({ child }) {
  const base = `${FEES_BASE}/parent/${child.id}`;
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState("");
  const [phone, setPhone] = useState(() => {
    const p = activeParentSession()?.parent?.phone || "";
    return p ? displayPhone(p) : "";
  });
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [intent, setIntent] = useState(null);
  const [list, setList] = useState("payments");
  const [toast, setToast] = useState(null);
  const pollRef = useRef(null);
  const say = (msg, type = "success") => setToast({ msg, type, id: Date.now() });

  const load = useCallback(async () => {
    try {
      const r = await API.get(base, { noCache: true });
      setData(r.data);
      setFailed("");
    } catch (e) {
      setFailed(errMsg(e, "Could not load the fees."));
    }
  }, [base]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => () => clearTimeout(pollRef.current), []);

  const poll = useCallback((id, startedAt = Date.now()) => {
    clearTimeout(pollRef.current);
    pollRef.current = setTimeout(async () => {
      try {
        const r = await API.get(`${base}/intents/${id}`, { noCache: true });
        setIntent(r.data);
        if (r.data.status === "pending" && Date.now() - startedAt < 3 * 60 * 1000) return poll(id, startedAt);
        if (r.data.status === "completed") { say("Payment received. Thank you."); load(); }
      } catch {
        if (Date.now() - startedAt < 3 * 60 * 1000) poll(id, startedAt);
      }
      return undefined;
    }, 3000);
  }, [base, load]);

  if (failed && !data) return <Panel><EmptyState Icon={AlertTriangle} title="Could not load the fees" hint={failed}><Button Icon={RefreshCw} onClick={load}>Try again</Button></EmptyState></Panel>;
  if (!data) return <div style={{ display: "grid", gap: 12 }}><Skeleton h={90} /><Skeleton h={220} /></div>;

  const totals = data.totals || { charged: 0, paid: 0, balance: 0, overdue: 0 };
  const balance = Number(totals.balance) || 0;
  const channels = data.channels || [];
  const mpesa = channels.find((c) => c.kind === "mpesa");
  const banks = channels.filter((c) => c.kind === "bank");
  const admNo = data.student?.payRef || data.student?.admissionNo || "";
  const quick = [
    balance > 0 && { label: "Full balance", value: Math.ceil(balance) },
    totals.overdue > 0 && totals.overdue < balance && { label: "Overdue only", value: Math.ceil(totals.overdue) },
  ].filter(Boolean);

  const startMpesa = async (e) => {
    e.preventDefault();
    setFormError("");
    const msisdn = normalizeKePhone(phone);
    const amt = Number(amount);
    if (!msisdn) { setFormError("Enter a Safaricom number like 0712 345 678."); return; }
    if (!amt || amt < 1 || !Number.isInteger(amt)) { setFormError("Enter a whole amount in shillings, at least KES 1."); return; }
    if (amt > 250000) { setFormError("M-Pesa allows up to KES 250,000 per payment. Split it into smaller payments."); return; }
    setBusy(true);
    try {
      const r = await API.post(`${base}/pay/mpesa`, { phone: msisdn, amount: amt });
      setIntent(r.data);
      poll(r.data.id);
    } catch (err) {
      setFormError(errMsg(err, "M-Pesa could not send the prompt. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const statement = async () => {
    try { await save(`${base}/statement.pdf`, `Fee-statement-${String(child.name).replace(/[^\w.-]+/g, "-")}.pdf`); }
    catch (e) { say(errMsg(e, "Could not download the statement."), "error"); }
  };
  const receipt = async (p) => {
    try { await save(`${base}/payments/${p.id}/receipt.pdf`, `Receipt-${p.receiptNo || p.id}.pdf`); }
    catch (e) { say(errMsg(e, "Could not download the receipt."), "error"); }
  };

  return (
    <>
      <Toast toast={toast} />
      <style>{`@media (max-width: 640px) { .pf-metrics .dc-metric-value { font-size: 20px; } .pf-metrics .dc-metric { padding: 14px; } }`}</style>
      <div className="pf-metrics">
        <MetricStrip items={[
          { label: "Balance", value: kes(balance, { whole: balance % 1 === 0 }), Icon: Wallet, foot: balance <= 0 ? "All paid" : totals.overdue > 0 ? `${kes(totals.overdue, { whole: true })} overdue` : "Nothing overdue" },
          { label: "Paid", value: kes(totals.paid, { whole: totals.paid % 1 === 0 }), Icon: CheckCircle2 },
          { label: "Billed", value: kes(totals.charged, { whole: totals.charged % 1 === 0 }), Icon: FileText },
        ]} />
      </div>

      <Panel title="Pay with M-Pesa" Icon={Smartphone} desc={mpesa?.stk ? `The money goes straight to ${data.schoolName || "the school"} for ${child.name}, and the balance updates by itself.` : undefined}>
        {!mpesa?.stk ? (
          <EmptyState Icon={Landmark} title="The M-Pesa prompt is not switched on" hint="Use the paybill or bank details below. The balance updates once the school receives the money." />
        ) : intent && intent.status === "pending" ? (
          <div role="status" aria-live="polite" style={{ display: "grid", gap: 8 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 600 }}><RefreshCw size={16} className="dc-spin" />Check your phone {intent.phone ? displayPhone(intent.phone) : ""}</div>
            <div style={{ fontSize: 13.5, color: "var(--text-secondary)" }}>Enter your M-Pesa PIN to pay {kes(intent.amount)}. This page updates by itself.</div>
          </div>
        ) : intent ? (
          <div role="status" style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 600 }}>
              {intent.status === "completed" ? <CheckCircle2 size={18} color="var(--success)" /> : <XCircle size={18} color="var(--destructive)" />}
              {intent.status === "completed" ? `${kes(intent.amount)} paid` : intent.status === "cancelled" ? "Payment cancelled" : "Payment not completed"}
            </div>
            <div style={{ fontSize: 13.5, color: "var(--text-secondary)" }}>{intent.status === "completed" ? "The receipt is in the payments list below." : intent.message || "Nothing was charged. You can try again."}</div>
            <div><Button size="sm" onClick={() => setIntent(null)}>{intent.status === "completed" ? "Make another payment" : "Try again"}</Button></div>
          </div>
        ) : (
          <form onSubmit={startMpesa} noValidate style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
              <label className="dc-field"><span className="dc-field-label">M-Pesa phone number</span>
                <input className="dc-input dc-num" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0712 345 678" /></label>
              <label className="dc-field"><span className="dc-field-label">Amount (KES)</span>
                <input className="dc-input dc-num" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))} placeholder="e.g. 5000" /></label>
            </div>
            {quick.length > 0 && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }} role="group" aria-label="Quick amounts">
                {quick.map((q) => <Button key={q.label} size="sm" variant={Number(amount) === q.value ? "primary" : "secondary"} onClick={() => setAmount(String(q.value))}>{q.label} · {kes(q.value, { whole: true })}</Button>)}
              </div>
            )}
            {formError && <div className="dc-field-hint" data-tone="danger" role="alert">{formError}</div>}
            <div><Button type="submit" variant="primary" Icon={Smartphone} loading={busy} disabled={busy}>Send M-Pesa prompt</Button></div>
          </form>
        )}
      </Panel>

      {(data.pending || []).length > 0 && !intent && (
        <div className="dc-alert" data-tone="info" role="status" style={{ margin: 0 }}>
          <Clock size={16} /><span style={{ flex: 1 }}>A payment is still being confirmed: {data.pending.map((p) => kes(p.amount)).join(", ")}.</span>
          <Button size="sm" onClick={load}>Check again</Button>
        </div>
      )}

      {(mpesa?.paybill || mpesa?.till || banks.length > 0) && (
        <Panel title="Other ways to pay" Icon={Landmark} desc={`Always use ${child.name.split(" ")[0]}'s admission number${admNo ? ` (${admNo})` : ""} so the payment finds the right child.`}>
          <div style={{ display: "grid", gap: 12 }}>
            {mpesa && (mpesa.paybill || mpesa.till) && (
              <div style={WAY}>
                <b>M-Pesa {mpesa.till ? "Buy Goods" : "Paybill"}</b>
                <KV k={mpesa.till ? "Till number" : "Business no."} v={mpesa.till || mpesa.paybill} />
                {!mpesa.till && <KV k="Account no." v={fillAccount(mpesa.accountFormat || "{admNo}", { admNo, account: admNo })} />}
              </div>
            )}
            {banks.map((b) => (
              <div style={WAY} key={b.key}>
                <b>{b.name}</b>
                {b.paybill && <KV k="M-Pesa paybill" v={b.paybill} />}
                {b.paybill && <KV k="M-Pesa account" v={fillAccount(b.accountFormat, { account: b.accountNumber, admNo })} />}
                <KV k="Bank account" v={b.accountNumber} />
                <KV k="Account name" v={b.accountName} />
                <KV k="Branch" v={b.branch} />
                <KV k="Reference" v={admNo} />
              </div>
            ))}
          </div>
        </Panel>
      )}

      <Panel
        title="Statement"
        Icon={Receipt}
        actions={<Button size="sm" Icon={Download} onClick={statement}>Download statement</Button>}
      >
        <Tabs tabs={[{ key: "payments", label: "Payments", count: (data.payments || []).length }, { key: "charges", label: "Fee items", count: (data.charges || []).length }]} value={list} onChange={setList} />
        <div style={{ marginTop: 12 }}>
          {list === "payments" ? (
            !(data.payments || []).length ? <EmptyState Icon={Receipt} title="No payments yet" hint="Payments appear here with a receipt you can download." /> : (
              <div className="dc-table-wrap">
                <table className="dc-table" aria-label="Fee payments">
                  <thead><tr><th>Date</th><th>Receipt</th><th>Paid by</th><th style={{ textAlign: "right" }}>Amount</th><th>Status</th><th aria-label="Receipt" /></tr></thead>
                  <tbody>
                    {data.payments.map((p) => {
                      const st = PAYMENT_STATUS[p.status] || { label: p.status };
                      return (
                        <tr key={p.id}>
                          <td>{fmtDateTime(p.paid_at)}</td>
                          <td className="dc-num">{p.receiptNo}</td>
                          <td>{p.bankName && p.bankName !== "M-Pesa" ? (p.channel === "bank_ipn" ? p.bankName : `${p.bankName} · ${p.channelLabel}`) : p.channelLabel || "—"}</td>
                          <td className="dc-num" style={{ textAlign: "right" }}>{kes(p.amount)}</td>
                          <td><Badge tone={st.tone}>{st.label}</Badge></td>
                          <td style={{ textAlign: "right" }}>{p.status === "confirmed" && <Button size="sm" variant="ghost" Icon={Download} onClick={() => receipt(p)}>Receipt</Button>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : !(data.charges || []).length ? <EmptyState Icon={FileText} title="No fee items" hint="Fees billed by the school appear here." /> : (
            <div className="dc-table-wrap">
              <table className="dc-table" aria-label="Fee items">
                <thead><tr><th>Item</th><th>Term</th><th>Due</th><th style={{ textAlign: "right" }}>Amount</th></tr></thead>
                <tbody>
                  {data.charges.map((c) => (
                    <tr key={c.id}>
                      <td>{c.description}</td>
                      <td>{[c.term, c.academic_year].filter(Boolean).join(" ") || "—"}</td>
                      <td>{c.due_date ? fmtDate(c.due_date) : "—"}</td>
                      <td className="dc-num" style={{ textAlign: "right" }}>{kes(c.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Panel>
    </>
  );
}
