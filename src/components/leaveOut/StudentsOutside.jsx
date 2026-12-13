import React, { useCallback, useEffect, useMemo, useState } from "react";
import API from "../../api";
import useNow from "../../hooks/useNow";
import { countdown, usedFraction, clockOffset, waLink, fmtDue } from "../../utils/leaveCountdown";
import { Timer, MessageSquare, MessageCircle, Phone, RefreshCw, Send, Save, X, Users, BellRing } from "lucide-react";
import { Panel, Badge, Button, EmptyState, Skeleton, Toast } from "../dashboard/DashboardKit";

/* =========================================================================
   STUDENTS OUTSIDE (update 89) — Leave-out and Gate pages.
   Everyone the gate let out and has not scanned back in, with a live countdown to the
   return time (exit + duration; red once overdue). From each row staff can:
     • send an SMS reminder to the student, the parent or both (the student also gets it in the app)
     • open a WhatsApp chat with the student or the parent (wa.me link: the WhatsApp app on a
       phone, WhatsApp Web / Desktop on a computer) with a ready-made message
     • save the student's and the parent's WhatsApp numbers (otherwise the phone numbers on
       record are used)
   Backend: GET /leave-outs/outside, POST /leave-outs/:id/remind, PUT /leave-outs/contacts/:studentId.
   showCounts=false (Sub-Admin 2) hides every number/total, per that role's policy.
========================================================================= */

const TYPE_LABEL = { short_stay: "Short stay", long: "Long-stay", emergency: "Emergency" };
const TYPE_TONE = { emergency: "danger", long: "info" };
const TO_OPTIONS = [
  { value: "student", label: "Student" },
  { value: "parent", label: "Parent" },
  { value: "both", label: "Both" },
];

const SO_CSS = `
.so-list { display: grid; gap: 10px; }
.so-row { border: 1px solid var(--border); border-radius: var(--radius-sm, 10px); padding: 12px 14px; background: var(--card); }
.so-row[data-tone="danger"] { border-color: color-mix(in srgb, var(--destructive) 45%, var(--border)); background: color-mix(in srgb, var(--destructive-tint) 55%, var(--card)); }
.so-row[data-tone="warning"] { border-color: color-mix(in srgb, var(--warning) 45%, var(--border)); }
.so-top { display: flex; gap: 12px; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; }
.so-name { font-weight: 600; font-size: 14.5px; color: var(--text); }
.so-meta { font-size: 12.5px; color: var(--text-secondary); margin-top: 2px; }
.so-clock { text-align: right; min-width: 150px; }
.so-clock b { display: block; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 22px; font-weight: 600; letter-spacing: .02em; line-height: 1.15; }
.so-clock b[data-tone="success"] { color: var(--success); }
.so-clock b[data-tone="warning"] { color: var(--warning); }
.so-clock b[data-tone="danger"] { color: var(--destructive); }
.so-clock span { font-size: 12px; color: var(--text-secondary); }
.so-bar { height: 5px; border-radius: 99px; background: var(--hover); overflow: hidden; margin: 10px 0 8px; }
.so-bar i { display: block; height: 100%; border-radius: 99px; transition: width 1s linear; }
.so-tags { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; font-size: 12px; color: var(--text-secondary); }
.so-actions { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 10px; }
.so-actions a.dc-btn { text-decoration: none; }
.so-form { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--border); display: grid; gap: 10px; }
.so-bulk { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; padding: 10px 12px; margin-bottom: 12px; border: 1px solid var(--border); border-radius: var(--radius-sm, 10px); background: var(--primary-tint); }
.so-bulk-note { flex: 1; min-width: 220px; font-size: 12.5px; color: var(--text-secondary); }
.so-seg { display: inline-flex; border: 1px solid var(--border); border-radius: 8px; overflow: hidden; }
.so-seg button { font: inherit; font-size: 13px; padding: 6px 14px; border: 0; background: var(--card); color: var(--text); cursor: pointer; }
.so-seg button + button { border-left: 1px solid var(--border); }
.so-seg button[aria-pressed="true"] { background: var(--primary-tint); color: var(--primary); font-weight: 600; }
.so-hint { font-size: 12.5px; color: var(--text-secondary); line-height: 1.5; }
.so-grid { display: grid; gap: 10px; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); }
.so-filter { display: inline-flex; gap: 6px; }
@media (max-width: 640px) { .so-clock { text-align: left; } }
`;

const phoneList = (arr) => (arr && arr.length ? arr.join(", ") : null);

export default function StudentsOutside({ showCounts = true, refreshKey = 0, title = "Students outside" }) {
  const [rows, setRows] = useState([]);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState("ok"); // ok | hidden | failed
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState(null); // { id, mode: "sms" | "wa" }
  const [smsTo, setSmsTo] = useState("student");
  const [smsText, setSmsText] = useState("");
  const [sending, setSending] = useState(false);
  const [waForm, setWaForm] = useState({ student_number: "", parent_number: "", parent_label: "" });
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [bulkOpen, setBulkOpen] = useState(false); // update 90: "Remind all overdue"
  const [bulkTo, setBulkTo] = useState("both");
  const [bulkBusy, setBulkBusy] = useState(false);
  const say = (msg, type = "success") => setToast({ msg, type, id: Date.now() });

  const load = useCallback(async () => {
    try {
      const res = await API.get("/leave-outs/outside", { noCache: true });
      setOffset(clockOffset(res.data?.server_now, Date.now()));
      setRows(Array.isArray(res.data?.rows) ? res.data.rows : []);
      setState("ok");
    } catch (e) {
      const st = e?.response?.status;
      setState(st === 403 || st === 404 ? "hidden" : "failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 60 * 1000); // pick up exits / returns from other desks
    return () => clearInterval(t);
  }, [load, refreshKey]);

  const tick = useNow(1000, rows.length > 0);
  const now = tick + offset;

  const view = useMemo(() => rows.map((r) => {
    const due = r.due_at ? Date.parse(r.due_at) : null;
    return { ...r, _due: due, _cd: countdown(due, now), _used: usedFraction(Date.parse(r.exit_time), due, now) };
  }), [rows, now]);
  const overdueCount = view.filter((r) => r._cd && r._cd.overdue).length;
  const shown = filter === "overdue" ? view.filter((r) => r._cd && r._cd.overdue) : view;

  if (state === "hidden") return null;

  const openSms = (r) => {
    setOpen({ id: r.id, mode: "sms" });
    const to = r.contacts?.guardian_phones?.length && r._cd?.overdue ? "parent" : "student";
    setSmsTo(to);
    setSmsText(r.messages?.[to] || "");
  };
  const pickTo = (r, to) => {
    setSmsTo(to);
    setSmsText(to === "both" ? "" : r.messages?.[to] || "");
  };
  const openWa = (r) => {
    setOpen({ id: r.id, mode: "wa" });
    const w = r.contacts?.whatsapp || {};
    setWaForm({ student_number: w.student_number || "", parent_number: w.parent_number || "", parent_label: w.parent_label || r.contacts?.guardian_name || "" });
  };

  const sendSms = async (r) => {
    if (sending) return;
    setSending(true);
    try {
      const res = await API.post(`/leave-outs/${r.id}/remind`, { to: smsTo, message: smsText.trim() || undefined });
      say(res.data?.message || "Reminder sent.", res.data?.sms || res.data?.inApp ? "success" : "error");
      setOpen(null);
      load();
    } catch (e) {
      say(e?.response?.data?.message || "The reminder could not be sent.", "error");
    } finally {
      setSending(false);
    }
  };

  // update 90: the ready-made reminder to every overdue student at once (skips anyone reminded in the last minute)
  const remindAll = async () => {
    if (bulkBusy) return;
    setBulkBusy(true);
    try {
      const res = await API.post("/leave-outs/outside/remind-overdue", { to: bulkTo });
      say(res.data?.message || "Reminders sent.", res.data?.done ? "success" : "error");
      setBulkOpen(false);
      load();
    } catch (e) {
      say(e?.response?.data?.message || "The reminders could not be sent.", "error");
    } finally {
      setBulkBusy(false);
    }
  };

  const saveWa = async (r) => {
    if (saving) return;
    setSaving(true);
    try {
      await API.put(`/leave-outs/contacts/${r.student_id}`, waForm);
      say("WhatsApp numbers saved.");
      setOpen(null);
      load();
    } catch (e) {
      say(e?.response?.data?.message || "Could not save the WhatsApp numbers.", "error");
    } finally {
      setSaving(false);
    }
  };

  const recipientsLine = (r) => {
    const c = r.contacts || {};
    const student = c.student_phone ? `student ${c.student_phone}` : "student: no phone (in-app notice only)";
    const parent = phoneList(c.guardian_phones) ? `parent ${phoneList(c.guardian_phones)}` : "parent: no guardian phone recorded at admission";
    if (smsTo === "student") return `SMS to ${student}, plus an in-app notice.`;
    if (smsTo === "parent") return `SMS to ${parent}.`;
    return `SMS to ${student} and ${parent}; the student also gets an in-app notice.`;
  };

  return (
    <Panel
      title={title}
      Icon={Timer}
      desc="Live countdown to each student's return time (exit time plus the leave's duration). Red means overdue."
      style={{ marginBottom: 20 }}
      actions={
        <>
          {showCounts && <Badge tone={overdueCount ? "danger" : rows.length ? "warning" : undefined}>{overdueCount ? `${overdueCount} overdue` : `${rows.length} out`}</Badge>}
          {rows.length > 0 && (
            <div className="so-filter" role="group" aria-label="Show">
              <Button size="sm" variant={filter === "all" ? "primary" : "secondary"} onClick={() => setFilter("all")} aria-pressed={filter === "all"}>All</Button>
              <Button size="sm" variant={filter === "overdue" ? "primary" : "secondary"} onClick={() => setFilter("overdue")} aria-pressed={filter === "overdue"}>Overdue</Button>
            </div>
          )}
          {overdueCount > 0 && (
            <Button size="sm" Icon={bulkOpen ? X : BellRing} variant={bulkOpen ? "secondary" : "primary"} onClick={() => setBulkOpen((o) => !o)}>
              {bulkOpen ? "Close" : showCounts ? `Remind all overdue (${overdueCount})` : "Remind all overdue"}
            </Button>
          )}
          <Button size="sm" Icon={RefreshCw} onClick={load} aria-label="Refresh students outside">Refresh</Button>
        </>
      }
    >
      <style>{SO_CSS}</style>
      <Toast toast={toast} />
      {bulkOpen && overdueCount > 0 && (
        <div className="so-bulk" role="region" aria-label="Remind all overdue">
          <div className="so-seg" role="group" aria-label="Send the reminders to">
            {[["student", "Students"], ["parent", "Parents"], ["both", "Both"]].map(([k, label]) => (
              <button key={k} type="button" aria-pressed={bulkTo === k} onClick={() => setBulkTo(k)}>{label}</button>
            ))}
          </div>
          <span className="so-bulk-note">
            Each overdue student gets the ready-made reminder by SMS{bulkTo !== "parent" ? " and in the app" : ""}{bulkTo !== "student" ? "; parents get theirs by SMS" : ""}. Anyone reminded in the last minute is skipped.
          </span>
          <Button size="sm" variant="primary" Icon={Send} loading={bulkBusy} disabled={bulkBusy} onClick={remindAll}>
            {showCounts ? `Send ${overdueCount} reminder${overdueCount === 1 ? "" : "s"}` : "Send the reminders"}
          </Button>
        </div>
      )}
      {loading ? (
        <div style={{ display: "grid", gap: 10 }}>{[0, 1].map((i) => <Skeleton key={i} h={72} />)}</div>
      ) : state === "failed" ? (
        <EmptyState Icon={Users} title="Could not load the students outside" hint="Check the connection and press Refresh." />
      ) : shown.length === 0 ? (
        <EmptyState Icon={Users} title={filter === "overdue" ? "Nobody is overdue" : "Nobody is outside right now"} hint={filter === "overdue" ? undefined : "Students appear here when the gate records their exit."} />
      ) : (
        <div className="so-list">
          {shown.map((r) => {
            const cd = r._cd;
            const tone = cd ? cd.tone : undefined;
            const c = r.contacts || {};
            const waS = waLink(c.wa?.student, r.messages?.student);
            const waP = waLink(c.wa?.parent, r.messages?.parent);
            const isOpen = open && open.id === r.id;
            const barColor = tone === "danger" ? "var(--destructive)" : tone === "warning" ? "var(--warning)" : "var(--success)";
            return (
              <div key={r.id} className="so-row" data-tone={tone}>
                <div className="so-top">
                  <div style={{ minWidth: 0 }}>
                    <div className="so-name">{r.student_name}</div>
                    <div className="so-meta">
                      {[r.admissionNo, r.studentClass].filter(Boolean).join(" · ") || `ID ${r.student_id}`}
                      {" · "}<Badge tone={TYPE_TONE[r.leave_type]}>{TYPE_LABEL[r.leave_type] || "Leave"}</Badge>
                    </div>
                    <div className="so-meta">
                      Out {fmtDue(Date.parse(r.exit_time), now)} · due back {r._due ? fmtDue(r._due, now) : "—"}
                      {r.reason ? <> · <span title={r.reason}>{r.reason.length > 60 ? `${r.reason.slice(0, 60)}…` : r.reason}</span></> : null}
                    </div>
                  </div>
                  <div className="so-clock" aria-live="off">
                    {cd ? (
                      <>
                        <b data-tone={tone}>{cd.overdue ? `+${cd.clock}` : cd.clock}</b>
                        <span>{cd.overdue ? cd.text : `left · back by ${fmtDue(r._due, now)}`}</span>
                      </>
                    ) : <span>No return time</span>}
                  </div>
                </div>
                {cd && <div className="so-bar" aria-hidden="true"><i style={{ width: `${Math.round(r._used * 100)}%`, background: barColor }} /></div>}
                <div className="so-tags">
                  {r.notices?.student && <Badge>Student reminded (auto)</Badge>}
                  {r.notices?.admin && <Badge tone="warning">Office told</Badge>}
                  {r.notices?.parent && <Badge tone="danger">Parent told</Badge>}
                  {r.reminders?.count > 0 && (
                    <span>
                      {showCounts ? `${r.reminders.count} manual reminder${r.reminders.count === 1 ? "" : "s"}` : "Reminded"}
                      {r.reminders.last_at ? `, last ${fmtDue(Date.parse(r.reminders.last_at), now)}` : ""}{r.reminders.last_by ? ` by ${r.reminders.last_by}` : ""}
                    </span>
                  )}
                </div>
                <div className="so-actions">
                  <Button size="sm" Icon={MessageSquare} variant={isOpen && open.mode === "sms" ? "primary" : "secondary"} onClick={() => (isOpen && open.mode === "sms" ? setOpen(null) : openSms(r))}>SMS reminder</Button>
                  {waS ? (
                    <a className="dc-btn dc-btn-secondary dc-btn-sm" href={waS} target="_blank" rel="noreferrer" title={`Chat with ${r.student_name} on WhatsApp (+${c.wa.student})`}>
                      <MessageCircle size={14} /> WhatsApp student
                    </a>
                  ) : <Button size="sm" Icon={MessageCircle} onClick={() => openWa(r)} title="No WhatsApp number for the student yet">Add student WhatsApp</Button>}
                  {waP ? (
                    <a className="dc-btn dc-btn-secondary dc-btn-sm" href={waP} target="_blank" rel="noreferrer" title={`Chat with the parent on WhatsApp (+${c.wa.parent})`}>
                      <MessageCircle size={14} /> WhatsApp parent{c.whatsapp?.parent_label ? ` (${c.whatsapp.parent_label})` : ""}
                    </a>
                  ) : <Button size="sm" Icon={MessageCircle} onClick={() => openWa(r)} title="No WhatsApp number for the parent yet">Add parent WhatsApp</Button>}
                  {c.guardian_phones?.[0] && (
                    <a className="dc-btn dc-btn-ghost dc-btn-sm" href={`tel:${c.guardian_phones[0].replace(/\s/g, "")}`} title={`Call the parent (${c.guardian_phones[0]})`}>
                      <Phone size={14} /> Call parent
                    </a>
                  )}
                  <Button size="sm" variant={isOpen && open.mode === "wa" ? "primary" : "ghost"} onClick={() => (isOpen && open.mode === "wa" ? setOpen(null) : openWa(r))}>WhatsApp numbers</Button>
                </div>

                {isOpen && open.mode === "sms" && (
                  <div className="so-form">
                    <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                      <span className="dc-field-label" style={{ margin: 0 }}>Send to</span>
                      <div className="so-seg" role="group" aria-label="Send the reminder to">
                        {TO_OPTIONS.map((o) => (
                          <button key={o.value} type="button" aria-pressed={smsTo === o.value} onClick={() => pickTo(r, o.value)}>{o.label}</button>
                        ))}
                      </div>
                    </div>
                    <label className="dc-field">
                      <span className="dc-field-label">Message</span>
                      <textarea
                        className="dc-input"
                        rows={3}
                        maxLength={300}
                        value={smsText}
                        onChange={(e) => setSmsText(e.target.value)}
                        placeholder={smsTo === "both" ? "Leave empty to send the ready-made messages: one written for the student, one for the parent." : "Type the reminder"}
                        style={{ resize: "vertical", minHeight: 72 }}
                      />
                    </label>
                    <div className="so-hint">{recipientsLine(r)} {smsText.length}/300 characters. SMS uses the school's SMS settings and monthly allowance.</div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <Button variant="primary" size="sm" Icon={Send} loading={sending} disabled={sending || (smsTo !== "both" && !smsText.trim())} onClick={() => sendSms(r)}>Send reminder</Button>
                      <Button size="sm" Icon={X} onClick={() => setOpen(null)}>Close</Button>
                    </div>
                  </div>
                )}

                {isOpen && open.mode === "wa" && (
                  <div className="so-form">
                    <div className="so-hint">
                      Numbers used for the WhatsApp buttons. Write Kenyan numbers as 07XX XXX XXX; other countries with + and the country code.
                      Leave a box empty to use the phone on record{c.student_phone ? ` (student ${c.student_phone})` : ""}{c.guardian_phones?.[0] ? `, parent ${c.guardian_phones[0]}` : ""}.
                    </div>
                    <div className="so-grid">
                      <label className="dc-field">
                        <span className="dc-field-label">Student WhatsApp</span>
                        <input className="dc-input dc-num" inputMode="tel" value={waForm.student_number} onChange={(e) => setWaForm((f) => ({ ...f, student_number: e.target.value }))} placeholder="0712 345 678" />
                      </label>
                      <label className="dc-field">
                        <span className="dc-field-label">Parent WhatsApp</span>
                        <input className="dc-input dc-num" inputMode="tel" value={waForm.parent_number} onChange={(e) => setWaForm((f) => ({ ...f, parent_number: e.target.value }))} placeholder="0722 000 111" />
                      </label>
                      <label className="dc-field">
                        <span className="dc-field-label">Parent name or relationship</span>
                        <input className="dc-input" maxLength={60} value={waForm.parent_label} onChange={(e) => setWaForm((f) => ({ ...f, parent_label: e.target.value }))} placeholder="e.g. Mother" />
                      </label>
                    </div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <Button variant="primary" size="sm" Icon={Save} loading={saving} disabled={saving} onClick={() => saveWa(r)}>Save numbers</Button>
                      <Button size="sm" Icon={X} onClick={() => setOpen(null)}>Close</Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
