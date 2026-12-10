import React, { useCallback, useEffect, useState } from "react";
import { Rocket, Settings2, Inbox, RefreshCw, CheckCircle2, XCircle, RotateCcw, ReceiptText, Save, ExternalLink, CalendarPlus, BadgeCheck } from "lucide-react";
import { Panel, Button, Badge, EmptyState, StatusCard, Tabs, MetricStrip, Switch } from "../dashboard/DashboardKit";
import SharedSchoolPicker from "../schools/SharedSchoolPicker";
import { pickFromSetup, setupFromPick, STATUS_TONE, STATUS_LABEL } from "./signupPick";

/* =========================================================================
   FINANCE > ONLINE SIGN-UP (update 58)
   Schools opened at /start-school: who paid, which are being made, which wait for room. Settings: the fee
   per school type, the default package (same picker as a shared school), the host schools new schools go
   into, and the text shown to payers. Feature requests: schools asking for more; Approve switches the
   module and its pages on for that school. API: /api/signup/desk (routes/signup.js).
   update 60: DEMO SCHOOLS (the landing page's "Create a demo school" -> /start-school?demo=1): switch, fee (0 = free)
   and days in Settings; in the list a demo shows when it ends, with Add days (turns an ended one back on) and Keep.
========================================================================= */
const money = (n) => `KSh ${Number(n || 0).toLocaleString("en-KE")}`;
const date = (v) => (v ? new Date(v).toLocaleDateString("en-KE", { day: "numeric", month: "short", timeZone: "Africa/Nairobi" }) : "—");
const day = (v) => (v ? new Date(v).toLocaleString("en-KE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
const errText = (e, fb = "Something went wrong. Try again.") => e?.response?.data?.message || fb;
const MODULE_NAMES = { lms: "Learning Management System", exams: "Examinations", attendance: "Attendance", fees: "Fees & Finance", boarding: "Boarding & Welfare", council: "Voting", practicum: "Practicum", website: "School Website", guides: "Interactive guides", timetable: "Timetable", live: "Live classes" };

function Field({ label, hint, children }) {
  return <label className="dc-field"><span className="dc-field-label">{label}</span>{children}{hint && <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{hint}</span>}</label>;
}

export default function SignupDesk({ api }) {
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

  const load = useCallback(async () => {
    try {
      const r = await api.get("/signup/desk", { params: { t: Date.now() } });
      setView(r.data); setErr("");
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
    try { const r = await fn(); if (r?.data?.message) setMsg({ tone: "success", text: r.data.message }); await load(); if (tab === "requests") await loadRequests(); }
    catch (e) { setMsg({ tone: "warning", text: errText(e) }); }
    finally { setBusy(""); }
  };
  const save = () => act("save", () => api.put("/signup/desk/settings", {
    enabled: form.enabled, prices: form.prices, hosts: form.hosts, supportPhone: form.supportPhone, manualPay: form.manualPay, welcome: form.welcome, setup: setupFromPick(form.pick),
    demo: { enabled: form.demo.enabled, fee: form.demo.fee === "" ? 0 : Number(form.demo.fee), days: form.demo.days === "" ? 7 : Number(form.demo.days) },
  }));

  if (!view) return <StatusCard loading={!err} error={err || null} title={err ? "Online sign-up" : undefined} message={err}>{err && <Button onClick={load}>Try again</Button>}</StatusCard>;

  const room = view.hosts.reduce((a, h) => a + h.room, 0);
  return (
    <div data-testid="signup-desk">
      <MetricStrip items={[
        { label: "Schools opened", value: view.counts.ready },
        { label: "Demo schools running", value: view.counts.demos || 0 },
        { label: "Being made / waiting", value: view.counts.waiting },
        { label: "Waiting for payment", value: view.counts.pending },
        { label: "Fees received", value: money(view.counts.revenue) },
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
            ? <>Demo schools are <b>open</b> at <a href="/start-school?demo=1" target="_blank" rel="noreferrer">/start-school?demo=1 <ExternalLink size={12} /></a> (the landing page's <b>Create a demo school</b>): {view.settings.demo.fee > 0 ? money(view.settings.demo.fee) : "free"}, {view.settings.demo.days} days, then paused.</>
            : <>Demo schools are <b>closed</b>. The landing page's <b>Create a demo school</b> button says so until you switch them on in Settings.</>}
        </span>
      </div>
      {msg && <div className="dc-alert" data-tone={msg.tone} role="status" style={{ marginBottom: 12 }}><span>{msg.text}</span></div>}
      <Tabs value={tab} onChange={setTab} tabs={[
        { key: "signups", label: "Sign-ups", Icon: Rocket, count: view.signups.length },
        { key: "settings", label: "Settings", Icon: Settings2 },
        { key: "requests", label: "Feature requests", Icon: Inbox, count: view.openRequests },
      ]} />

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
          <p style={{ margin: "0 0 10px", fontSize: 13, color: "var(--text-muted)" }}>The landing page's <b>Create a demo school</b> button. Any school type, with the default package below; one demo per phone number. When the days are over the school is paused (nothing is deleted); press Keep school or Add days in Sign-ups.</p>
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
            <Field label="Support phone" hint="Shown when M-Pesa is not available."><input className="dc-input" value={form.supportPhone} maxLength={40} onChange={(e) => setForm({ ...form, supportPhone: e.target.value })} /></Field>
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
