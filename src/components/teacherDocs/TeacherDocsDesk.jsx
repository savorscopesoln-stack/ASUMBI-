import React, { useCallback, useEffect, useState } from "react";
import { FileText, Users, Receipt, Settings2, History, Wallet, CheckCircle2, RotateCcw, Ban, Undo2, Clock3, KeyRound, Smartphone, AlertTriangle } from "lucide-react";
import { Panel, Button, Tabs, EmptyState, MetricStrip, Toast, PageOverlay, Badge, StatusCard, Switch, TopActions } from "../dashboard/DashboardKit";
import { errText, money, fmtDay, fmtWhen } from "../live/liveUtil";
import { SendMoneyButton } from "../finance/SendMoneyDialog";
import { useSendouts } from "../../utils/sendMoneyView";

/* =========================================================================
   Doravo Finance → "Teacher Docs" desk (update 40)
   Sales of schemes of work, records of work and lesson plans to independent teachers (/schemes).
   Overview, M-Pesa orders (confirm a missed callback with the receipt, refund), customers (suspend),
   prices and settings, audit. Backend: /api/doc-shop/desk/* (role finance).
========================================================================= */
const KIND = { scheme: "Scheme of work", record: "Record of work", lesson_plan: "Lesson plan" };
const TONE = { paid: "success", pending: "warning", failed: "danger", cancelled: "neutral", refunded: "info" };
const Row = ({ children, style }) => <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", ...style }}>{children}</div>;
const Muted = ({ children }) => <div style={{ color: "var(--text-muted)", fontSize: 12.5 }}>{children}</div>;
function Field({ label, hint, children }) {
  return <label className="dc-field"><span className="dc-field-label">{label}</span>{children}{hint && <Muted>{hint}</Muted>}</label>;
}

export default function TeacherDocsDesk({ api }) {
  const [tab, setTab] = useState("overview");
  const [toast, setToast] = useState(null);
  const notify = useCallback((msg, type = "success") => setToast({ msg, type, id: Date.now() }), []);
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(null), 4000); return () => clearTimeout(t); }, [toast]);
  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <Tabs value={tab} onChange={setTab} tabs={[
          { key: "overview", label: "Overview", Icon: FileText },
          { key: "orders", label: "Orders", Icon: Receipt },
          { key: "customers", label: "Teachers", Icon: Users },
          { key: "settings", label: "Prices & settings", Icon: Settings2 },
          { key: "mpesa", label: "M-Pesa check", Icon: Smartphone },
          { key: "audit", label: "Audit", Icon: History },
        ]} />
      </div>
      {tab === "overview" && <Overview api={api} />}
      {tab === "orders" && <Orders api={api} notify={notify} />}
      {tab === "customers" && <Customers api={api} notify={notify} />}
      {tab === "settings" && <SettingsForm api={api} notify={notify} />}
      {tab === "mpesa" && <MpesaCheck api={api} />}
      {tab === "audit" && <Audit api={api} />}
      <Toast toast={toast} />
    </div>
  );
}

function useLoad(api, url) {
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(() => api.get(url).then((r) => { setD(r.data); setError(""); }).catch((e) => setError(errText(e))), [api, url]);
  useEffect(() => { load(); }, [load]);
  return [d, error, load];
}

function Overview({ api }) {
  const [d, error] = useLoad(api, "/doc-shop/desk/overview");
  if (error) return <StatusCard error title="Could not load" message={error} />;
  if (!d) return <StatusCard loading title="Loading…" />;
  return (
    <>
      {!d.settings.enabled && <div className="dc-alert" role="status" style={{ marginBottom: 12 }}><Clock3 size={16} /><span>Payments are paused (Prices &amp; settings). Teachers can still generate and preview.</span></div>}
      <MetricStrip items={[
        { label: "Paid this month", value: money(d.monthRevenue), Icon: Wallet },
        { label: "Paid in total", value: money(d.revenue), Icon: Wallet, foot: `${d.paidOrders} orders` },
        { label: "Teachers", value: d.customers, Icon: Users, foot: `${d.newCustomers} new this month` },
        { label: "Documents", value: d.docs, Icon: FileText, foot: `${d.paidDocs} unlocked` },
      ]} />
      <div style={{ height: 12 }} />
      <MetricStrip items={[
        { label: "Waiting for M-Pesa", value: d.pending, Icon: Clock3 },
        { label: "Manual payments to confirm", value: d.manualPending, Icon: Receipt, foot: "M-Pesa prompt was not available" },
        ...["scheme", "record", "lesson_plan"].map((k) => { const s = (d.byKind || []).find((x) => x.kind === k) || { n: 0, total: 0 }; return { label: `${KIND[k]}s sold`, value: s.n, Icon: FileText, foot: money(s.total) }; }).slice(0, 2),
      ]} />
      <Panel title="Sales by document" style={{ marginTop: 14 }}>
        <div className="dc-table-wrap">
          <table className="dc-table" aria-label="Teacher Docs sales by document">
            <thead><tr><th>Document</th><th>Price now</th><th>Sold</th><th>Paid</th></tr></thead>
            <tbody>{["scheme", "record", "lesson_plan"].map((k) => { const s = (d.byKind || []).find((x) => x.kind === k) || { n: 0, total: 0 }; return <tr key={k}><td>{KIND[k]}</td><td>{money(d.settings.prices[k])}</td><td>{s.n}</td><td>{money(s.total)}</td></tr>; })}</tbody>
          </table>
        </div>
      </Panel>
      <Muted>Teachers sign up at <b>/schemes</b>. Payments go to the marketplace M-Pesa paybill (account DTD + order number).</Muted>
    </>
  );
}

function Orders({ api, notify }) {
  const [q, setQ] = useState({ status: "", q: "" });
  const qs = new URLSearchParams(Object.entries(q).filter(([, v]) => v)).toString();
  const [d, error, load] = useLoad(api, `/doc-shop/desk/orders?${qs}`);
  const [act, setAct] = useState(null);
  const [text, setText] = useState("");
  // update 72: refunds are sent with M-Pesa (or into the teacher's Doravo wallet)
  const [sent, reloadSent] = useSendouts(api, "docs_refund", ((d && d.orders) || []).filter((o) => (o.status === "paid" || o.status === "refunded") && o.amount > 0).map((o) => o.id));
  const afterSend = () => { load(); reloadSent(); };
  const run = async () => {
    try {
      if (act.type === "confirm") await api.post(`/doc-shop/desk/orders/${act.order.id}/confirm`, { receipt: text });
      else await api.post(`/doc-shop/desk/orders/${act.order.id}/refund`, { reason: text });
      notify(act.type === "confirm" ? "Payment confirmed. The document is unlocked for the teacher." : "Refund recorded. The document is locked again.");
      setAct(null); setText(""); load();
    } catch (e) { notify(errText(e), "error"); }
  };
  if (act) {
    const o = act.order;
    return (
      <PageOverlay title={act.type === "confirm" ? "Confirm an M-Pesa payment" : "Refund an order"} Icon={act.type === "confirm" ? CheckCircle2 : RotateCcw} onClose={() => setAct(null)}
        desc={`${o.ref} · ${o.customer?.name || ""} · ${o.title} · ${money(o.amount)} · ${o.phone}`}>
        <div className="dc-alert" role="note" style={{ marginBottom: 12 }}><span>{act.type === "confirm" ? `Use this when the teacher paid but M-Pesa's message never reached Doravo (or paid manually to the till / paybill with the DTD reference). Check the code in the M-Pesa statement first${o.claimReceipt ? `: the teacher says the code is ${o.claimReceipt}` : ""}.` : "Use this only if you sent the money another way. Otherwise close this and press Refund and send. The teacher loses access to the full document."}</span></div>
        <Field label={act.type === "confirm" ? "M-Pesa receipt code" : "Reason and refund receipt"}><input className="dc-input" value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder={act.type === "confirm" ? "e.g. SKL4ABCD12" : "e.g. Paid twice, refunded SKM1…"} /></Field>
        <Row style={{ marginTop: 12 }}><Button variant={act.type === "confirm" ? "primary" : "danger"} disabled={!text.trim()} onClick={run}>{act.type === "confirm" ? "Confirm payment" : "Record refund"}</Button><Button onClick={() => setAct(null)}>Cancel</Button></Row>
      </PageOverlay>
    );
  }
  return (
    <Panel title="Orders">
      <Row style={{ marginBottom: 12 }}>
        <select className="dc-input" style={{ width: 160 }} value={q.status} onChange={(e) => setQ({ ...q, status: e.target.value })} aria-label="Status"><option value="">Any status</option><option value="attention">Needs attention</option>{Object.keys(TONE).map((s) => <option key={s}>{s}</option>)}</select>
        <input className="dc-input" style={{ maxWidth: 280 }} value={q.q} onChange={(e) => setQ({ ...q, q: e.target.value })} placeholder="Teacher, phone, receipt or order no." aria-label="Search" />
      </Row>
      {error ? <StatusCard error title="Could not load" message={error} /> : !d ? <StatusCard loading title="Loading…" /> : !d.orders.length ? <EmptyState Icon={Receipt} title="No orders" /> : (
        <div className="dc-table-wrap">
          <table className="dc-table" aria-label="Teacher Docs orders">
            <thead><tr><th>Ref</th><th>Date</th><th>Teacher</th><th>Phone</th><th>Document</th><th>Amount</th><th>Status</th><th>Receipt</th><th>Actions</th></tr></thead>
            <tbody>{d.orders.map((o) => (
              <tr key={o.id}><td>{o.ref}</td><td>{fmtWhen(o.paidAt || o.at)}</td><td>{o.customer?.name || "—"}</td><td>{o.phone || "—"}</td><td>{o.title}<Muted>{KIND[o.kind]}{o.quantity > 1 ? ` · set of ${o.quantity}${o.status === "paid" && o.credits > 0 ? `, ${o.credits} prepaid not used yet` : ""}` : ""}</Muted></td><td>{money(o.amount)}</td>
                <td><Badge tone={TONE[o.status]}>{o.status}</Badge>{o.manual && o.status === "pending" ? <Muted>manual payment</Muted> : null}{o.failureReason && o.status !== "paid" ? <Muted>{o.failureReason}</Muted> : null}{o.refundReason ? <Muted>{o.refundReason}</Muted> : null}
                  {o.claimReceipt && o.status !== "paid" && o.status !== "refunded" ? <div style={{ color: "#b45309", fontSize: 12.5, fontWeight: 600 }}><AlertTriangle size={12} /> Teacher says paid: {o.claimReceipt}. Check the till statement, then Confirm.</div> : null}
                  {o.note && o.status === "paid" ? <div style={{ color: "#b91c1c", fontSize: 12.5, fontWeight: 600 }}><AlertTriangle size={12} /> {o.note}</div> : null}</td>
                <td>{o.receipt || "—"}{o.confirmedBy ? <Muted>by {o.confirmedBy}</Muted> : null}</td>
                <td>
                  {(o.status === "pending" || o.status === "failed" || o.status === "cancelled") && <Button size="sm" Icon={CheckCircle2} onClick={() => { setText(o.claimReceipt || ""); setAct({ type: "confirm", order: o }); }}>Confirm</Button>}
                  {o.status === "paid" && o.amount > 0 && <><SendMoneyButton api={api} area="docs_refund" refId={o.id} title={`Refund ${o.ref} to ${o.customer?.name || "the teacher"}`} label="Refund and send" last={sent[o.id]} onDone={afterSend} variant="danger" />
                    <Button size="sm" variant="ghost" Icon={RotateCcw} onClick={() => setAct({ type: "refund", order: o })}>Refund only</Button></>}
                  {o.status === "refunded" && o.amount > 0 && <SendMoneyButton api={api} area="docs_refund" refId={o.id} title={`Refund ${o.ref} to ${o.customer?.name || "the teacher"}`} label="Send the money" last={sent[o.id]} onDone={afterSend} />}
                </td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

function Customers({ api, notify }) {
  const [q, setQ] = useState("");
  const [d, error, load] = useLoad(api, `/doc-shop/desk/customers${q ? `?q=${encodeURIComponent(q)}` : ""}`);
  const [temp, setTemp] = useState(null);
  const reset = async (c) => {
    try { const r = await api.post(`/doc-shop/desk/customers/${c.id}/reset-password`); setTemp({ name: c.name, phone: c.phone, pw: r.data.tempPassword }); } catch (e) { notify(errText(e), "error"); }
  };
  const flip = async (c) => {
    try { await api.post(`/doc-shop/desk/customers/${c.id}/suspend`, { suspended: c.status === "active" }); notify(c.status === "active" ? "Account suspended." : "Account restored."); load(); } catch (e) { notify(errText(e), "error"); }
  };
  return (
    <Panel title="Teachers">
      {temp && <div className="dc-alert" role="status" style={{ marginBottom: 12 }}><KeyRound size={16} /><span>One-time password for {temp.name} (0{String(temp.phone).slice(-9)}): <b style={{ fontFamily: "monospace", fontSize: 15 }}>{temp.pw}</b>. Read it out only to a caller on the account's own phone number. They sign in with it and change it under Account. <Button size="sm" onClick={() => setTemp(null)}>Done</Button></span></div>}
      <input className="dc-input" style={{ maxWidth: 300, marginBottom: 12 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, phone, school or email" aria-label="Search teachers" />
      {error ? <StatusCard error title="Could not load" message={error} /> : !d ? <StatusCard loading title="Loading…" /> : !d.customers.length ? <EmptyState Icon={Users} title="No teachers yet" /> : (
        <div className="dc-table-wrap">
          <table className="dc-table" aria-label="Teacher Docs customers">
            <thead><tr><th>Name</th><th>Phone</th><th>School</th><th>Level</th><th>Documents</th><th>Paid</th><th>Joined</th><th>Last sign-in</th><th>Status</th><th /></tr></thead>
            <tbody>{d.customers.map((c) => (
              <tr key={c.id}><td>{c.name}<Muted>{c.email}</Muted></td><td>0{String(c.phone).slice(-9)}</td><td>{c.schoolName || "—"}</td><td>{c.schoolType}</td><td>{c.docs}{c.planCredits > 0 ? <Muted>{c.planCredits} prepaid lesson plan{c.planCredits === 1 ? "" : "s"}</Muted> : null}</td><td>{money(c.spent)}</td><td>{fmtDay(c.joined)}</td><td>{fmtDay(c.lastLogin)}</td>
                <td><Badge tone={c.status === "active" ? "success" : "danger"}>{c.status}</Badge></td>
                <td style={{ whiteSpace: "nowrap" }}><Button size="sm" variant="ghost" Icon={KeyRound} onClick={() => reset(c)}>Reset password</Button><Button size="sm" variant="ghost" Icon={c.status === "active" ? Ban : Undo2} onClick={() => flip(c)}>{c.status === "active" ? "Suspend" : "Restore"}</Button></td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

function SettingsForm({ api, notify }) {
  const [d, error] = useLoad(api, "/doc-shop/desk/settings");
  if (error) return <StatusCard error title="Could not load" message={error} />;
  if (!d) return <StatusCard loading title="Loading…" />;
  return <SettingsEditor api={api} notify={notify} initial={d.settings} />;
}
function SettingsEditor({ api, notify, initial }) {
  const [s, setS] = useState(initial);
  const [busy, setBusy] = useState(false);
  const price = (k, v) => setS((x) => ({ ...x, prices: { ...x.prices, [k]: v } }));
  const save = async () => {
    setBusy(true);
    try { const r = await api.put("/doc-shop/desk/settings", { ...s, prices: Object.fromEntries(Object.entries(s.prices).map(([k, v]) => [k, Number(v)])), previewRows: Number(s.previewRows), supportEmail: String(s.supportEmail || "").trim(), recordMinLessons: Number(s.recordMinLessons) || 0, lessonPlanMinBuy: Number(s.lessonPlanMinBuy) || 1, recordNeedsPaidScheme: !!s.recordNeedsPaidScheme }); setS(r.data.settings); notify("Saved. New prices apply to documents not yet paid."); } catch (e) { notify(errText(e), "error"); }
    setBusy(false);
  };
  return (
    <Panel title="Prices and settings">
      <div className="dc-form-2">
        {Object.keys(KIND).map((k) => <Field key={k} label={`${KIND[k]} (KSh)`} hint="0 makes it free"><input className="dc-input" type="number" min={0} max={5000} value={s.prices[k]} onChange={(e) => price(k, e.target.value)} /></Field>)}
        <Field label="Free preview rows" hint="Lessons shown in full before payment (the outline of the rest is always shown)"><input className="dc-input" type="number" min={0} max={30} value={s.previewRows} onChange={(e) => setS({ ...s, previewRows: e.target.value })} /></Field>
        <Field label="Support email" hint="Shown in the Usage Policy and the Data Collection and Protection Policy"><input className="dc-input" type="email" value={s.supportEmail || ""} onChange={(e) => setS({ ...s, supportEmail: e.target.value })} maxLength={254} /></Field>
        <Field label="Support phone" hint="Shown to teachers for help and forgotten passwords"><input className="dc-input" value={s.supportPhone || ""} onChange={(e) => setS({ ...s, supportPhone: e.target.value })} maxLength={40} /></Field>
        <Field label="Manual payment instructions" hint="Shown when the M-Pesa prompt is not available, e.g. Pay to Paybill 123456."><input className="dc-input" value={s.manualPay || ""} onChange={(e) => setS({ ...s, manualPay: e.target.value })} maxLength={300} /></Field>
      </div>
      <Row style={{ margin: "12px 0" }}><Switch checked={!!s.enabled} onChange={(v) => setS({ ...s, enabled: !!v })} label="Accept payments" /><span>Accept payments {s.enabled ? "(on)" : "(paused: teachers can preview but not pay)"}</span></Row>
      <h4 style={{ margin: "16px 0 6px" }}>Rules for records of work and lesson plans</h4>
      <Muted>All off by default. Teachers see each rule that is on, in plain words, before they pay.</Muted>
      <Row style={{ margin: "10px 0" }}><Switch checked={!!s.recordNeedsPaidScheme} onChange={(v) => setS({ ...s, recordNeedsPaidScheme: !!v })} label="Record of work needs a paid scheme" /><span>A record of work can only be made from a scheme of work the teacher has generated <b>and paid for</b> {s.recordNeedsPaidScheme ? "(on)" : "(off)"}</span></Row>
      <div className="dc-form-2">
        <Field label="Minimum lessons in a record of work" hint="0 = no minimum. Breaks and revision / catch-up rows do not count."><input className="dc-input" type="number" min={0} max={300} value={s.recordMinLessons ?? 0} onChange={(e) => setS({ ...s, recordMinLessons: e.target.value })} /></Field>
        <Field label="Lesson plans per payment" hint="1 = one at a time. E.g. 5: teachers pay for 5 plans at once; plans not made yet unlock as they are made."><input className="dc-input" type="number" min={1} max={50} value={s.lessonPlanMinBuy ?? 1} onChange={(e) => setS({ ...s, lessonPlanMinBuy: e.target.value })} /></Field>
      </div>
      <TopActions><Button variant="primary" loading={busy} onClick={save}>Save</Button></TopActions>
    </Panel>
  );
}

/* update 43: why the M-Pesa prompt does not come. Shows which settings are used (never the secrets), what is
   wrong, and sends a KSh 1 test prompt that returns Safaricom's exact answer. */
function MpesaCheck({ api }) {
  const [d, error, reload] = useLoad(api, "/doc-shop/desk/mpesa");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState(null);
  const test = async () => {
    setBusy(true); setOut(null);
    try { const r = await api.post("/doc-shop/desk/mpesa/test", { phone }); setOut(r.data); } catch (e) { setOut({ ok: false, message: errText(e) }); }
    setBusy(false);
  };
  if (error) return <StatusCard error title="Could not load" message={error} />;
  if (!d) return <StatusCard loading title="Loading…" />;
  const rows = [
    ["Environment (MPESA_ENV_MARKET)", d.environment, d.sources.MPESA_ENV],
    ["Type (MPESA_TYPE_MARKET)", d.type, d.sources.MPESA_TYPE],
    [d.type === "till" ? "Store / HO number (MPESA_SHORTCODE_MARKET)" : "Paybill (MPESA_SHORTCODE_MARKET)", d.shortcode || "missing", d.sources.MPESA_SHORTCODE],
    ...(d.type === "till" ? [["Till number (MPESA_TILL_MARKET)", d.till || "missing", d.sources.MPESA_TILL]] : []),
    ["Consumer key", d.consumerKey, d.sources.MPESA_CONSUMER_KEY],
    ["Consumer secret", d.consumerSecret, d.sources.MPESA_CONSUMER_SECRET],
    ["Passkey", d.passkey, d.sources.MPESA_PASSKEY],
    ["Callback goes to", d.callbackHost || "missing (PUBLIC_API_URL_MARKET)", ""],
  ];
  return (
    <Panel title="M-Pesa check" Icon={Smartphone} desc="The settings Teacher Docs uses for the M-Pesa prompt (from Render's environment). Secrets are never shown.">
      <div className="dc-table-wrap" style={{ marginBottom: 12 }}>
        <table className="dc-table" aria-label="M-Pesa settings">
          <thead><tr><th>Setting</th><th>Value</th><th>From</th></tr></thead>
          <tbody>{rows.map(([k, v, from]) => <tr key={k}><td>{k}</td><td><b>{v}</b></td><td><Muted>{from}</Muted></td></tr>)}</tbody>
        </table>
      </div>
      {d.ready
        ? <div className="dc-alert" role="note" style={{ marginBottom: 12 }}><span><CheckCircle2 size={14} /> All settings are present. If no prompt arrives, send a test prompt: Safaricom's answer below says exactly what is wrong.</span></div>
        : <div className="dc-alert" role="alert" data-tone="danger" style={{ marginBottom: 12 }}><span><b>Fix these in Render → Environment, then wait for the redeploy:</b><ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{d.problems.map((p) => <li key={p}>{p}</li>)}</ul></span></div>}
      <Row>
        <input className="dc-input" style={{ maxWidth: 220 }} inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Your phone, e.g. 0712 345 678" aria-label="Phone for the test prompt" />
        <Button variant="primary" Icon={Smartphone} loading={busy} disabled={!phone.trim()} onClick={test}>Send a KSh 1 test prompt</Button>
        <Button variant="ghost" onClick={reload}>Check again</Button>
      </Row>
      {out && (
        <div className="dc-alert" role="note" data-tone={out.ok ? undefined : "danger"} style={{ marginTop: 12 }}>
          <span><b>{out.ok ? "Safaricom accepted the prompt." : "Safaricom refused the prompt:"}</b> {out.message}{out.hint ? <><br /><b>What to do:</b> {out.hint}</> : null}</span>
        </div>
      )}
    </Panel>
  );
}

function Audit({ api }) {
  const [d, error] = useLoad(api, "/doc-shop/desk/audit");
  if (error) return <StatusCard error title="Could not load" message={error} />;
  if (!d) return <StatusCard loading title="Loading…" />;
  if (!d.audit.length) return <EmptyState Icon={History} title="Nothing yet" />;
  return (
    <div className="dc-table-wrap">
      <table className="dc-table" aria-label="Teacher Docs audit">
        <thead><tr><th>When</th><th>Who</th><th>What</th><th>Item</th><th>Detail</th></tr></thead>
        <tbody>{d.audit.map((a) => <tr key={a.id}><td>{fmtWhen(a.at)}</td><td>{a.actor}</td><td>{a.action}</td><td>{a.entity}{a.entity_id ? ` #${a.entity_id}` : ""}</td><td style={{ fontSize: 12 }}>{a.detail ? JSON.stringify(a.detail).slice(0, 160) : ""}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
