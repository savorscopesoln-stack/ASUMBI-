import React, { useCallback, useEffect, useState } from "react";
import { Rocket, Settings2, Inbox, RefreshCw, CheckCircle2, XCircle, RotateCcw, ReceiptText, Save, ExternalLink, CalendarPlus, BadgeCheck, UserCheck, Hourglass, Wallet, Trash2, Phone } from "lucide-react";
import { Panel, Button, Badge, EmptyState, StatusCard, Tabs, MetricStrip, Switch, useConfirm } from "../dashboard/DashboardKit";
import SharedSchoolPicker from "../schools/SharedSchoolPicker";
import { SendMoneyButton } from "../finance/SendMoneyDialog";
import { useSendouts } from "../../utils/sendMoneyView";
import { pickFromSetup, setupFromPick, STATUS_TONE, STATUS_LABEL } from "./signupPick";

/* =========================================================================
   FINANCE > ONLINE SIGN-UP (update 58)
   Schools opened at /start-school: who paid, which are being made, which wait for room. Settings: the fee
   per school type, the default package (same picker as a shared school), the host schools new schools go
   into, and the text shown to payers. Feature requests: schools asking for more; Approve switches the
   module and its pages on for that school. API: /api/signup/desk (routes/signup.js).
   update 60: DEMO SCHOOLS (the landing page's "Create a demo school" -> /start-school?demo=1): switch, fee (0 = free)
   and days in Settings; in the list a demo shows when it ends, with Add days (turns an ended one back on) and Keep.
   update 62: APPROVALS (free demo requests: Approve / Decline, the requester gets an SMS), DECISIONS (demos whose
   days are over: Make it a real school with a payment reference or agreed price, Add days, Delete) and REFUNDS DUE
   (half the fee of a deleted paid demo: pay it by M-Pesa, then record the code).
========================================================================= */
const money = (n) => `KSh ${Number(n || 0).toLocaleString("en-KE")}`;
const date = (v) => (v ? new Date(v).toLocaleDateString("en-KE", { day: "numeric", month: "short", timeZone: "Africa/Nairobi" }) : "—");
const day = (v) => (v ? new Date(v).toLocaleString("en-KE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
const errText = (e, fb = "Something went wrong. Try again.") => e?.response?.data?.message || fb;
const MODULE_NAMES = { lms: "Learning Management System", exams: "Examinations", attendance: "Attendance", fees: "Fees & Finance", boarding: "Boarding & Welfare", council: "Voting", practicum: "Practicum", website: "School Website", guides: "Interactive guides", timetable: "Timetable", live: "Live classes" };

function Field({ label, hint, children }) {
  return <label className="dc-field"><span className="dc-field-label">{label}</span>{children}{hint && <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{hint}</span>}</label>;
}

export default function SignupDesk({ api, onChanged }) {
  const [view, setView] = useState(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState("signups");
  const [msg, setMsg] = useState(null);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState("");
  const [receipts, setReceipts] = useState({});
  const [requests, setRequests] = useState(null);
  const [reqFilter, setReqFilter] = useState("open");
  const [notes, setNotes] = useState({});
  const [conv, setConv] = useState({}); // update 62: id -> { open, receipt, amount, note }
  const confirm = useConfirm();
  const firstTab = React.useRef(false);

  const load = useCallback(async () => {
    try {
      const r = await api.get("/signup/desk", { params: { t: Date.now() } });
      setView(r.data); setErr("");
      if (!firstTab.current) { // update 62: open on what needs Finance
        firstTab.current = true;
        const c = r.data.counts || {};
        if (c.approvals) setTab("approvals"); else if (c.decisions) setTab("decisions"); else if (c.refunds) setTab("refunds");
      }
      const s = r.data.settings;
      setForm((f) => f || { enabled: !!s.enabled, prices: Object.fromEntries(r.data.types.map((t) => [t.type, s.prices[t.type] ?? ""])), hosts: s.hosts || [],
        supportPhone: s.supportPhone || "", manualPay: s.manualPay || "", welcome: s.welcome || "", pick: pickFromSetup(s.setup),
        demo: { enabled: !!s.demo?.enabled, fee: s.demo?.fee ?? 0, days: s.demo?.days ?? 7 } });
    } catch (e) { setErr(errText(e, "Could not load online sign-up.")); }
  }, [api]);
  const loadRequests = useCallback(async () => {
    try { const r = await api.get("/signup/desk/requests", { params: { status: reqFilter || undefined, t: Date.now() } }); setRequests(r.data.requests); }
    catch (e) { setMsg({ tone: "warning", text: errText(e) }); }
  }, [api, reqFilter]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (tab === "requests") loadRequests(); }, [tab, loadRequests]);

  const act = async (key, fn) => {
    setBusy(key); setMsg(null);
    try { const r = await fn(); if (r?.data?.message) setMsg({ tone: "success", text: r.data.message }); await load(); if (tab === "requests") await loadRequests(); onChanged?.(); }
    catch (e) { setMsg({ tone: "warning", text: errText(e) }); }
    finally { setBusy(""); }
  };
  const save = () => act("save", () => api.put("/signup/desk/settings", {
    enabled: form.enabled, prices: form.prices, hosts: form.hosts, supportPhone: form.supportPhone, manualPay: form.manualPay, welcome: form.welcome, setup: setupFromPick(form.pick),
    demo: { enabled: form.demo.enabled, fee: form.demo.fee === "" ? 0 : Number(form.demo.fee), days: form.demo.days === "" ? 7 : Number(form.demo.days) },
  }));

  // update 72: half the demo fee is sent with M-Pesa from Refunds due; the code is recorded by itself
  const [sentRefunds, reloadSent] = useSendouts(api, "demo_refund", ((view && view.signups) || []).filter((s) => s.refundStatus === "due").map((s) => s.id));

  if (!view) return <StatusCard loading={!err} error={err || null} title={err ? "Online sign-up" : undefined} message={err}>{err && <Button onClick={load}>Try again</Button>}</StatusCard>;

  const room = view.hosts.reduce((a, h) => a + h.room, 0);
  const approvals = view.signups.filter((s) => s.status === "approval");
  const decisions = view.signups.filter((s) => s.decide);
  const refunds = view.signups.filter((s) => s.refundStatus === "due");
  const refunded = view.signups.filter((s) => s.refundStatus === "paid");
  const phone0 = (p) => `0${String(p || "").slice(-9)}`;
  const delDemo = async (s) => {
    const back = Number(s.paidAmount) > 0 ? ` ${money(s.refundIfDeleted)} (half the demo fee) goes under Refunds due.` : "";
    if (!(await confirm(`Delete ${s.schoolName}? The school and everything in it is deleted. This cannot be undone.${back}`, { danger: true, confirmLabel: "Delete school" }))) return;
    act(`x${s.id}`, () => api.post(`/signup/desk/signups/${s.id}/delete`, { reason: "Deleted by Doravo Finance" }));
  };
  return (
    <div data-testid="signup-desk">
      <MetricStrip items={[
        { label: "Schools opened", value: view.counts.ready },
        { label: "Demo schools running", value: view.counts.demos || 0 },
        { label: "Waiting for approval", value: view.counts.approvals || 0 },
        { label: "Being made / waiting", value: view.counts.waiting },
        { label: "Waiting for payment", value: view.counts.pending },
        { label: "Fees received (less refunds)", value: money(view.counts.revenue) },
        { label: "Places left in hosts", value: room },
      ]} />
      <div className="dc-alert" data-tone={view.settings.enabled ? (room ? "success" : "warning") : "info"} role="status" style={{ margin: "12px 0" }}>
        <span>
          {view.settings.enabled
            ? (room ? <>Online sign-up is <b>open</b> at <a href="/start-school" target="_blank" rel="noreferrer">/start-school <ExternalLink size={12} /></a>.</> : <>Online sign-up is on, but <b>no host school has room</b>. Add a host in Settings.</>)
            : <>Online sign-up is <b>closed</b>. Set the fees, the default package and a host in Settings, then switch it on.</>}
        </span>
      </div>
      <div className="dc-alert" data-tone={view.settings.demo?.enabled ? (room ? "success" : "warning") : "info"} role="status" style={{ margin: "0 0 12px" }} data-testid="demo-state">
        <span>
          {view.settings.demo?.enabled
            ? <>Demo schools are <b>open</b> at <a href="/start-school?demo=1" target="_blank" rel="noreferrer">/start-school?demo=1 <ExternalLink size={12} /></a> (the landing page's <b>Create a demo school</b>): {view.settings.demo.fee > 0 ? money(view.settings.demo.fee) : "free (you approve each request)"}, {view.settings.demo.days} days, then paused until its admin or you decide.</>
            : <>Demo schools are <b>closed</b>. The landing page's <b>Create a demo school</b> button says so until you switch them on in Settings.</>}
        </span>
      </div>
      {view.smsReady === false && (view.settings.demo?.enabled) && (
        <div className="dc-alert" data-tone="info" role="status" style={{ margin: "0 0 12px" }} data-testid="sms-off">
          <span>Doravo's SMS is not set up, so nobody gets an SMS about demo requests (this page still shows them). On Render set <b>DORAVO_SMS_USERNAME</b> and <b>DORAVO_SMS_API_KEY</b> (Africa's Talking), and the Support phone below.</span>
        </div>
      )}
      {msg && <div className="dc-alert" data-tone={msg.tone} role="status" style={{ marginBottom: 12 }}><span>{msg.text}</span></div>}
      <Tabs value={tab} onChange={setTab} tabs={[
        { key: "approvals", label: "Approvals", Icon: UserCheck, count: approvals.length },
        { key: "decisions", label: "Decisions", Icon: Hourglass, count: decisions.length },
        { key: "refunds", label: "Refunds due", Icon: Wallet, count: refunds.length },
        { key: "signups", label: "Sign-ups", Icon: Rocket, count: view.signups.length },
        { key: "settings", label: "Settings", Icon: Settings2 },
        { key: "requests", label: "Feature requests", Icon: Inbox, count: view.openRequests },
      ]} />

      {tab === "approvals" && (
        <Panel title="Free demo requests" Icon={UserCheck} desc="Approve to make the school now (its free days start today); the requester gets an SMS with the sign-in. Decline with a reason; they get an SMS too."
          actions={<Button size="sm" Icon={RefreshCw} onClick={load}>Refresh</Button>} style={{ marginTop: 12 }}>
          {!approvals.length ? <EmptyState Icon={UserCheck} title="Nothing to approve" hint="Free demo requests from /start-school?demo=1 wait here." /> : (
            <div style={{ display: "grid", gap: 10 }}>
              {approvals.map((s) => (
                <div key={s.id} className="dc-panel" style={{ padding: 12 }} data-testid={`approval-${s.key}`}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                    <div>
                      <b>{s.schoolName}</b> <span style={{ color: "var(--text-muted)", fontSize: 12.5 }}>{s.typeLabel} · {s.ref} · asked {day(s.at)}</span>
                      <div style={{ fontSize: 13.5, marginTop: 4 }}>{s.contactName} · <a href={`tel:${phone0(s.phone)}`}><Phone size={12} /> {phone0(s.phone)}</a>{s.email ? ` · ${s.email}` : ""}</div>
                      <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 2 }}>Sign-in when approved: <code>{s.login}</code></div>
                      {s.smsNote && <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>{s.smsNote}</div>}
                    </div>
                    <div style={{ display: "flex", gap: 6, alignItems: "flex-start", flexWrap: "wrap" }}>
                      <Button size="sm" variant="primary" Icon={CheckCircle2} loading={busy === `ap${s.id}`} disabled={!!busy}
                        onClick={() => act(`ap${s.id}`, () => api.post(`/signup/desk/signups/${s.id}/approve`))} data-testid={`approve-${s.key}`}>Approve</Button>
                      <input className="dc-input" style={{ width: 220 }} placeholder="Reason, if you decline" value={notes[`s${s.id}`] || ""} aria-label="Reason"
                        onChange={(e) => setNotes({ ...notes, [`s${s.id}`]: e.target.value })} />
                      <Button size="sm" Icon={XCircle} loading={busy === `dn${s.id}`} disabled={!!busy}
                        onClick={() => act(`dn${s.id}`, () => api.post(`/signup/desk/signups/${s.id}/decline`, { note: notes[`s${s.id}`] || "" }))} data-testid={`decline-${s.key}`}>Decline</Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      {tab === "decisions" && (
        <Panel title="Demo schools whose days are over" Icon={Hourglass} desc="Each stays paused (only its admin can sign in, to choose) until it is made a real school or deleted. Nothing is deleted by itself."
          actions={<Button size="sm" Icon={RefreshCw} onClick={load}>Refresh</Button>} style={{ marginTop: 12 }}>
          {!decisions.length ? <EmptyState Icon={Hourglass} title="No decisions waiting" hint="Demo schools show here when their free days are over." /> : (
            <div style={{ display: "grid", gap: 10 }}>
              {decisions.map((s) => {
                const c = conv[s.id] || {};
                const setC = (v) => setConv({ ...conv, [s.id]: { ...c, ...v } });
                return (
                  <div key={s.id} className="dc-panel" style={{ padding: 12 }} data-testid={`decision-${s.key}`}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                      <div>
                        <b>{s.schoolName}</b> <span style={{ color: "var(--text-muted)", fontSize: 12.5 }}>{s.typeLabel} · <code>{s.login}</code> · ended {date(s.expiresAt)}</span>
                        <div style={{ fontSize: 13.5, marginTop: 4 }}>{s.contactName} · <a href={`tel:${phone0(s.phone)}`}>{phone0(s.phone)}</a></div>
                        <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 2 }}>
                          Demo fee paid {money(s.paidAmount || 0)} · price {s.price ? money(s.price) : "not set for this type"}{s.balance != null ? ` · balance ${money(s.balance)}` : ""}
                          {Number(s.paidAmount) > 0 ? ` · refund if deleted ${money(s.refundIfDeleted)}` : ""}
                        </div>
                        {s.convertStatus && <div style={{ fontSize: 12.5, marginTop: 2 }}>M-Pesa from the school: <Badge tone={s.convertStatus === "pending" ? "warning" : "neutral"}>{s.convertStatus}</Badge> {s.convertNote}</div>}
                      </div>
                      <div style={{ display: "flex", gap: 6, alignItems: "flex-start", flexWrap: "wrap" }}>
                        <Button size="sm" variant="primary" Icon={BadgeCheck} onClick={() => setC({ open: !c.open, amount: c.amount ?? (s.balance ?? "") })} data-testid={`convert-${s.key}`}>Make it a real school</Button>
                        <Button size="sm" Icon={CalendarPlus} loading={busy === `e${s.id}`} disabled={!!busy}
                          onClick={() => act(`e${s.id}`, () => api.post(`/signup/desk/signups/${s.id}/demo`, { action: "extend" }))}>Add {view.settings.demo?.days || 7} days</Button>
                        <Button size="sm" variant="danger" Icon={Trash2} loading={busy === `x${s.id}`} disabled={!!busy} onClick={() => delDemo(s)} data-testid={`delete-${s.key}`}>Delete</Button>
                      </div>
                    </div>
                    {c.open && (
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end", marginTop: 10, paddingTop: 10, borderTop: "1px dashed var(--border)" }}>
                        <Field label="Payment reference" hint="M-Pesa or bank code (optional with a note)"><input className="dc-input" style={{ width: 190 }} value={c.receipt || ""} onChange={(e) => setC({ receipt: e.target.value.toUpperCase() })} /></Field>
                        <Field label="Amount received (KSh)"><input className="dc-input" type="number" min={0} style={{ width: 150 }} value={c.amount ?? ""} onChange={(e) => setC({ amount: e.target.value })} /></Field>
                        <Field label="Note" hint="e.g. agreed price, paid by bank"><input className="dc-input" style={{ width: 240 }} value={c.note || ""} onChange={(e) => setC({ note: e.target.value })} /></Field>
                        <Button size="sm" variant="primary" Icon={CheckCircle2} loading={busy === `cv${s.id}`} disabled={!!busy || (!c.receipt && !(c.note || "").trim())}
                          onClick={() => act(`cv${s.id}`, () => api.post(`/signup/desk/signups/${s.id}/convert`, { receipt: c.receipt || "", amount: c.amount, note: c.note || "" }))}>Save: real school</Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      )}

      {tab === "refunds" && (
        <Panel title="Refunds due" Icon={Wallet} desc="Half the fee of a paid demo school that was deleted. Press Send by M-Pesa: the M-Pesa code is recorded by itself and the school gets an SMS. Paid another way? Type the code."
          actions={<Button size="sm" Icon={RefreshCw} onClick={load}>Refresh</Button>} style={{ marginTop: 12 }}>
          {!refunds.length ? <EmptyState Icon={Wallet} title="No refunds due" hint="When a paid demo school is deleted, half its fee shows here." /> : (
            <div style={{ overflowX: "auto" }}>
              <table className="dc-table">
                <thead><tr><th>School</th><th>Name</th><th>Phone</th><th>Demo fee</th><th>Refund</th><th>Deleted</th><th>Send</th></tr></thead>
                <tbody>
                  {refunds.map((s) => (
                    <tr key={s.id} data-testid={`refund-${s.key}`}>
                      <td><b>{s.schoolName}</b><div style={{ fontSize: 12, color: "var(--text-muted)" }}>{s.ref}{s.receipt ? ` · paid ${s.receipt}` : ""}</div></td>
                      <td>{s.contactName}</td>
                      <td><a href={`tel:${phone0(s.phone)}`}>{phone0(s.phone)}</a></td>
                      <td>{money(s.paidAmount)}</td>
                      <td><b>{money(s.refundAmount)}</b></td>
                      <td>{date(s.outcomeAt)}<div style={{ fontSize: 12, color: "var(--text-muted)" }}>{s.outcomeBy}</div></td>
                      <td style={{ minWidth: 240 }}>
                        <div style={{ marginBottom: 6 }}><SendMoneyButton api={api} area="demo_refund" refId={s.id} title={`Demo refund to ${s.schoolName}`} last={sentRefunds[s.id]} variant="primary" onDone={() => { load(); reloadSent(); }} /></div>
                        <div style={{ display: "flex", gap: 6 }}>
                          <input className="dc-input" style={{ minWidth: 0, flex: 1 }} placeholder="M-Pesa code" aria-label={`Refund code for ${s.schoolName}`} value={receipts[`r${s.id}`] || ""}
                            onChange={(e) => setReceipts({ ...receipts, [`r${s.id}`]: e.target.value.toUpperCase() })} />
                          <Button size="sm" Icon={ReceiptText} loading={busy === `rf${s.id}`} disabled={!receipts[`r${s.id}`]}
                            onClick={() => act(`rf${s.id}`, () => api.post(`/signup/desk/signups/${s.id}/refund`, { receipt: receipts[`r${s.id}`] }))}>Record refund</Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {refunded.length > 0 && (
            <p style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 12 }}>
              Refunded: {refunded.slice(0, 10).map((s) => `${s.schoolName} ${money(s.refundAmount)} (${s.refundReceipt})`).join(" · ")}
            </p>
          )}
        </Panel>
      )}

      {tab === "signups" && (
        <Panel title="Schools opened online" Icon={Rocket} actions={<Button size="sm" Icon={RefreshCw} onClick={load}>Refresh</Button>} style={{ marginTop: 12 }}>
          {!view.signups.length ? <EmptyState Icon={Rocket} title="No sign-ups yet" hint="Schools that start at /start-school show here." /> : (
            <div style={{ overflowX: "auto" }}>
              <table className="dc-table">
                <thead><tr><th>When</th><th>School</th><th>Sign-in</th><th>Contact</th><th>Fee</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  {view.signups.map((s) => (
                    <tr key={s.id} data-testid={`signup-${s.key}`}>
                      <td>{day(s.at)}<div style={{ fontSize: 12, color: "var(--text-muted)" }}>{s.ref}</div></td>
                      <td><b>{s.schoolName}</b><div style={{ fontSize: 12, color: "var(--text-muted)" }}>{s.typeLabel}{s.host ? ` · in ${s.host}` : ""}</div></td>
                      <td><code>{s.login}</code></td>
                      <td>{s.contactName}<div style={{ fontSize: 12, color: "var(--text-muted)" }}>0{String(s.phone).slice(-9)}{s.email ? ` · ${s.email}` : ""}</div></td>
                      <td>{money(s.amount)}{s.receipt && <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{s.receipt}</div>}</td>
                      <td>
                        <Badge tone={STATUS_TONE[s.status]}>{STATUS_LABEL[s.status] || s.status}</Badge>
                        {s.demo && <>{" "}<Badge tone="primary">Demo</Badge></>}
                        {s.demo && s.expiresAt && <div style={{ fontSize: 12, color: s.endedAt ? "var(--destructive)" : "var(--text-muted)" }} data-testid={`demo-end-${s.key}`}>{s.endedAt ? `Paused since ${date(s.expiresAt)}` : `Ends ${date(s.expiresAt)}`}</div>}
                        {s.manual && s.status === "pending" && <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Pays by hand</div>}
                        {s.note && <div style={{ fontSize: 12, color: "var(--text-muted)", maxWidth: 260 }}>{s.note}</div>}
                        {s.school?.status === "failed" && <div style={{ fontSize: 12, color: "var(--destructive)" }}>{s.school.message}</div>}
                      </td>
                      <td style={{ minWidth: 200 }}>
                        {["pending", "failed", "cancelled"].includes(s.status) && (
                          <div style={{ display: "flex", gap: 6 }}>
                            <input className="dc-input" style={{ minWidth: 0, flex: 1 }} placeholder="M-Pesa code" aria-label={`M-Pesa code for ${s.schoolName}`} value={receipts[s.id] || ""} onChange={(e) => setReceipts({ ...receipts, [s.id]: e.target.value.toUpperCase() })} />
                            <Button size="sm" Icon={ReceiptText} loading={busy === `c${s.id}`} disabled={!receipts[s.id]} onClick={() => act(`c${s.id}`, () => api.post(`/signup/desk/signups/${s.id}/confirm`, { receipt: receipts[s.id] }))}>Confirm</Button>
                          </div>
                        )}
                        {(s.status === "paid" || (s.status === "creating" && s.school?.status === "failed")) && (
                          <Button size="sm" Icon={RotateCcw} loading={busy === `r${s.id}`} onClick={() => act(`r${s.id}`, () => api.post(`/signup/desk/signups/${s.id}/retry`))}>Make it now</Button>
                        )}
                        {s.status === "ready" && !s.demo && <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>Live {day(s.readyAt)}</span>}
                        {s.status === "approval" && <Button size="sm" onClick={() => setTab("approvals")}>Open Approvals</Button>}
                        {s.status === "removed" && <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>Deleted {date(s.outcomeAt)}{s.refundStatus === "due" ? ` · refund ${money(s.refundAmount)} due` : s.refundStatus === "paid" ? ` · refunded ${s.refundReceipt}` : ""}</span>}
                        {s.status === "ready" && !s.demo && s.outcome === "converted" && <div style={{ fontSize: 12, color: "var(--text-muted)" }}>From a demo{s.convertReceipt ? ` · ${s.convertReceipt}` : ""}{s.convertAmount ? ` · ${money(s.convertAmount)}` : ""}</div>}
                        {s.status === "ready" && s.demo && (
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <Button size="sm" Icon={CalendarPlus} loading={busy === `e${s.id}`} title={s.endedAt ? "Turn it back on for more days" : "Give it more days"}
                              onClick={() => act(`e${s.id}`, () => api.post(`/signup/desk/signups/${s.id}/demo`, { action: "extend" }))} data-testid={`demo-extend-${s.key}`}>Add {view.settings.demo?.days || 7} days</Button>
                            <Button size="sm" variant="primary" Icon={BadgeCheck} loading={busy === `k${s.id}`} title="It stops being a demo and never ends"
                              onClick={() => act(`k${s.id}`, () => api.post(`/signup/desk/signups/${s.id}/demo`, { action: "keep" }))} data-testid={`demo-keep-${s.key}`}>Keep school</Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {tab === "settings" && form && (
        <Panel title="Online sign-up settings" Icon={Settings2} style={{ marginTop: 12 }}
          actions={<Button variant="primary" Icon={Save} loading={busy === "save"} onClick={save} data-testid="signup-save">Save settings</Button>}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
            <Switch checked={form.enabled} onChange={(v) => setForm({ ...form, enabled: v })} label="Online sign-up open" data-testid="signup-enabled" />
            <b>{form.enabled ? "Open: anyone can start a school at /start-school" : "Closed"}</b>
          </div>
          <h3 style={{ fontSize: 15, margin: "0 0 6px" }}>Fee per school type</h3>
          <p style={{ margin: "0 0 10px", fontSize: 13, color: "var(--text-muted)" }}>Paid once to open the school. Leave a type empty to not offer it.</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 10, marginBottom: 18 }}>
            {view.types.map((t) => (
              <Field key={t.type} label={`${t.label} (KSh)`}>
                <input className="dc-input" type="number" min={1} inputMode="numeric" value={form.prices[t.type]} data-testid={`price-${t.type}`}
                  onChange={(e) => setForm({ ...form, prices: { ...form.prices, [t.type]: e.target.value } })} placeholder="Not offered" />
              </Field>
            ))}
          </div>
          <h3 style={{ fontSize: 15, margin: "0 0 6px" }}>Demo schools</h3>
          <p style={{ margin: "0 0 10px", fontSize: 13, color: "var(--text-muted)" }}>The landing page's <b>Create a demo school</b> button. Any school type, with the default package below; one demo per phone number. A free demo waits for you under <b>Approvals</b>. When the days are over the school is paused until its admin or you decide (under <b>Decisions</b>): make it a real school (the demo fee counts toward the price above) or delete it (a paid demo gets half its fee back, under <b>Refunds due</b>).</p>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: 12, marginBottom: 18 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 40 }}>
              <Switch checked={form.demo.enabled} onChange={(v) => setForm({ ...form, demo: { ...form.demo, enabled: v } })} label="Demo schools open" data-testid="demo-enabled" />
              <b>{form.demo.enabled ? "Open" : "Closed"}</b>
            </div>
            <Field label="Demo fee (KSh)" hint="0 = free, no M-Pesa.">
              <input className="dc-input" type="number" min={0} inputMode="numeric" style={{ width: 160 }} value={form.demo.fee} data-testid="demo-fee" onChange={(e) => setForm({ ...form, demo: { ...form.demo, fee: e.target.value } })} />
            </Field>
            <Field label="Days" hint="1 to 60.">
              <input className="dc-input" type="number" min={1} max={60} inputMode="numeric" style={{ width: 120 }} value={form.demo.days} data-testid="demo-days" onChange={(e) => setForm({ ...form, demo: { ...form.demo, days: e.target.value } })} />
            </Field>
          </div>
          <h3 style={{ fontSize: 15, margin: "0 0 6px" }}>Host schools</h3>
          <p style={{ margin: "0 0 10px", fontSize: 13, color: "var(--text-muted)" }}>New schools are made inside these databases (at most {view.perHost} each), always in the one with the most room. Pick a database you keep for this, not a client's own.</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
            {view.candidates.map((c) => {
              const on = form.hosts.includes(c.key);
              return (
                <label key={c.key} style={{ display: "inline-flex", gap: 6, alignItems: "center", padding: "6px 10px", border: "1px solid var(--border)", borderRadius: 10, fontSize: 13.5, cursor: "pointer" }}>
                  <input type="checkbox" checked={on} data-testid={`host-${c.key}`} onChange={() => setForm({ ...form, hosts: on ? form.hosts.filter((h) => h !== c.key) : [...form.hosts, c.key] })} />
                  {c.key} <span style={{ color: "var(--text-muted)" }}>· {c.room} free</span>
                </label>
              );
            })}
          </div>
          <h3 style={{ fontSize: 15, margin: "0 0 6px" }}>Default package</h3>
          <p style={{ margin: "0 0 10px", fontSize: 13, color: "var(--text-muted)" }}>What every school opened online gets. Schools ask for more from inside; you approve them under Feature requests.</p>
          <SharedSchoolPicker value={form.pick} onChange={(pick) => setForm({ ...form, pick })} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12, marginTop: 18 }}>
            <Field label="Support phone" hint="Shown when M-Pesa is not available. Demo requests are sent here by SMS."><input className="dc-input" value={form.supportPhone} maxLength={40} onChange={(e) => setForm({ ...form, supportPhone: e.target.value })} /></Field>
            <Field label="Paying by hand" hint="e.g. Pay to paybill 123456. The account number is added."><input className="dc-input" value={form.manualPay} maxLength={300} onChange={(e) => setForm({ ...form, manualPay: e.target.value })} /></Field>
            <Field label="Welcome line on /start-school"><input className="dc-input" value={form.welcome} maxLength={300} onChange={(e) => setForm({ ...form, welcome: e.target.value })} /></Field>
          </div>
        </Panel>
      )}

      {tab === "requests" && (
        <Panel title="Feature requests from schools" Icon={Inbox} style={{ marginTop: 12 }}
          actions={(
            <select className="dc-input" value={reqFilter} onChange={(e) => setReqFilter(e.target.value)} aria-label="Show requests">
              <option value="open">Open</option><option value="done">Done</option><option value="declined">Declined</option><option value="">All</option>
            </select>
          )}>
          {!requests ? <p>Loading…</p> : !requests.length ? <EmptyState Icon={Inbox} title="No requests" hint="Schools press Request this feature on a page that is not in their plan." /> : (
            <div style={{ display: "grid", gap: 10 }}>
              {requests.map((r) => (
                <div key={r.id} className="dc-panel" style={{ padding: 12 }} data-testid={`request-${r.id}`}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                    <div>
                      <b>{r.schoolName}</b> <span style={{ color: "var(--text-muted)", fontSize: 12.5 }}>({r.tenant}) · {day(r.at)} · {r.by}</span>
                      <div style={{ marginTop: 4 }}>
                        {r.item.module && <Badge tone="primary">{MODULE_NAMES[r.item.module] || r.item.module}</Badge>}{" "}
                        {r.item.flag && <Badge>{r.item.flag}</Badge>}{" "}
                        {r.item.page && <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>page {r.item.portal}: {r.item.page}</span>}
                      </div>
                      {r.note && <p style={{ margin: "6px 0 0", fontSize: 13.5 }}>“{r.note}”</p>}
                      {r.status !== "open" && <p style={{ margin: "6px 0 0", fontSize: 12.5, color: "var(--text-muted)" }}>{r.status === "done" ? "Done" : "Declined"} by {r.decidedBy}{r.financeNote ? `: ${r.financeNote}` : ""}</p>}
                    </div>
                    {r.status === "open" && (
                      <div style={{ display: "flex", gap: 6, alignItems: "flex-start", flexWrap: "wrap" }}>
                        <input className="dc-input" style={{ width: 200 }} placeholder="Note to keep (optional)" value={notes[r.id] || ""} onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} aria-label="Note" />
                        <Button size="sm" variant="primary" Icon={CheckCircle2} loading={busy === `a${r.id}`} disabled={!r.item.module && !r.item.page}
                          title="Switch the module and its pages on for this school" onClick={() => act(`a${r.id}`, () => api.post(`/signup/desk/requests/${r.id}`, { decision: "approve", note: notes[r.id] }))}>Switch on</Button>
                        <Button size="sm" Icon={CheckCircle2} loading={busy === `d${r.id}`} title="Done another way (Modules & plan or Page access)" onClick={() => act(`d${r.id}`, () => api.post(`/signup/desk/requests/${r.id}`, { decision: "done", note: notes[r.id] }))}>Mark done</Button>
                        <Button size="sm" Icon={XCircle} loading={busy === `x${r.id}`} onClick={() => act(`x${r.id}`, () => api.post(`/signup/desk/requests/${r.id}`, { decision: "decline", note: notes[r.id] }))}>Decline</Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}
    </div>
  );
}
