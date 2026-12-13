/* Parent portal ▸ Leave (update 90).
   - Out of school now: live countdown to the time the child must be back at the gate (exit time + duration).
   - Long-stay requests waiting for the parent (when the school asks parents first): Approve, or Decline with a
     reason. After approval the school decides.
   - Every request with where it is, who collected the child at the gate, and when they came back.
   - Approve / decline needs a code sent by SMS to the parent's phone (the sign-in code is seen by the child).
   Backend: GET /parent/children/:sid/leave, POST /parent/children/:sid/leave/:id/code, POST …/:id/decision { decision, note, code }. */
import React, { useCallback, useEffect, useState } from "react";
import { DoorOpen, Check, X, Clock, AlertTriangle, RefreshCw } from "lucide-react";
import API from "../../api";
import { Panel, Badge, Button, EmptyState, Skeleton, Toast, ProgressBar } from "../../components/dashboard/DashboardKit";
import useNow from "../../hooks/useNow";
import { countdown, dueAtOf, clockOffset, fmtDue, usedFraction } from "../../utils/leaveCountdown";
import { fmtDate, fmtDateTime } from "../../utils/studentFees";

const PARENT_LEAVE_STATUS = {
  pending_parent: { label: "Waiting for you", tone: "warning" },
  pending: { label: "With the school", tone: "info" },
  pending_subadmin2: { label: "With the school", tone: "info" },
  pending_final: { label: "With the school", tone: "info" },
  pending_admin: { label: "With the principal", tone: "info" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Not approved", tone: "danger" },
  cancelled: { label: "Cancelled", tone: undefined },
  returned: { label: "Back in school", tone: "success" },
};
const TYPE = { short_stay: "Short leave", long: "Long-stay leave", emergency: "Emergency leave" };

/* Approve / decline in two steps: choose, then type the code we SMS to the parent's own phone. The sign-in code
   is shown in the child's account, so this second code makes sure it is really the parent deciding. */
function Decide({ leave, child, onDone, say }) {
  const [mode, setMode] = useState(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(null); // "approve" | "decline" once the SMS code was sent
  const [sentTo, setSentTo] = useState("");
  const [code, setCode] = useState("");
  const base = `/parent/children/${child.id}/leave/${leave.id}`;
  const askCode = async (decision) => {
    if (decision === "decline" && note.trim().length < 3) { say("Say briefly why you decline, so the school and your child know.", "error"); return; }
    setBusy(true);
    try {
      const r = await API.post(`${base}/code`, {});
      setPending(decision);
      setSentTo(r.data?.sent_to || "");
      setCode("");
      say(r.data?.message || "Code sent by SMS.");
    } catch (e) {
      say(e?.response?.data?.message || "Could not send the SMS code. Try again.", "error");
      if (e?.response?.status === 409) onDone();
    } finally {
      setBusy(false);
    }
  };
  const confirm = async () => {
    if (code.length !== 6) { say("Enter the 6-digit code from the SMS.", "error"); return; }
    setBusy(true);
    try {
      const r = await API.post(`${base}/decision`, { decision: pending, note: note.trim(), code });
      say(r.data?.message || "Done.");
      onDone();
    } catch (e) {
      say(e?.response?.data?.message || "Could not send your answer. Try again.", "error");
      if (e?.response?.status === 409) onDone();
    } finally {
      setBusy(false);
    }
  };
  return (
    <div style={{ display: "grid", gap: 10, padding: 14, borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", background: "var(--hover)" }}>
      <div style={{ fontWeight: 600 }}>{child.name.split(" ")[0]} asked for {TYPE[leave.leave_type]?.toLowerCase() || "leave"}: {leave.duration_text}{leave.request_date ? ` from ${fmtDate(leave.request_date)}` : ""}</div>
      {leave.reason && <div style={{ fontSize: 13.5, color: "var(--text-secondary)" }}>Reason given: “{leave.reason}”</div>}
      {pending ? (
        <>
          <div style={{ fontSize: 13.5, color: "var(--text-secondary)" }}>
            <span>To {pending === "approve" ? "approve" : "decline"}, type the code we sent by SMS to {sentTo ? <b>{sentTo}</b> : "your phone"}. Do not share it, not even with your child.</span>
          </div>
          <label className="dc-field" htmlFor={`leaveCode${leave.id}`}><span className="dc-field-label">Code from the SMS</span>
            <input id={`leaveCode${leave.id}`} className="dc-input dc-num" inputMode="numeric" autoComplete="one-time-code" placeholder="123456" maxLength={6} autoFocus
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} /></label>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Button variant={pending === "approve" ? "primary" : "danger"} Icon={pending === "approve" ? Check : X} loading={busy} disabled={busy || code.length !== 6} onClick={confirm}>
              {pending === "approve" ? "Confirm approval" : "Confirm decline"}
            </Button>
            <Button Icon={RefreshCw} onClick={() => askCode(pending)} disabled={busy}>New code</Button>
            <Button onClick={() => { setPending(null); setCode(""); }} disabled={busy}>Back</Button>
          </div>
        </>
      ) : mode === "decline" ? (
        <>
          <label className="dc-field"><span className="dc-field-label">Why do you decline?</span>
            <textarea className="dc-input" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Exams start next week; please wait until closing day." autoFocus /></label>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Button variant="danger" Icon={X} loading={busy} disabled={busy} onClick={() => askCode("decline")}>Decline the request</Button>
            <Button onClick={() => setMode(null)} disabled={busy}>Back</Button>
          </div>
        </>
      ) : (
        <>
          <label className="dc-field"><span className="dc-field-label">Note to the school (optional)</span>
            <input className="dc-input" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. I will pick her up on Friday at 4 pm." /></label>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Button variant="primary" Icon={Check} loading={busy} disabled={busy} onClick={() => askCode("approve")}>Approve</Button>
            <Button Icon={X} onClick={() => setMode("decline")} disabled={busy}>Decline</Button>
          </div>
          <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>We send a code to your phone by SMS to confirm it is you. After you approve, the school still decides. Your child sees your answer.</div>
        </>
      )}
    </div>
  );
}

export default function ParentLeave({ child, onChanged }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState("");
  const [toast, setToast] = useState(null);
  const say = (msg, type = "success") => setToast({ msg, type, id: Date.now() });

  const [tick, setTick] = useState(0);
  const load = useCallback(() => setTick((n) => n + 1), []);
  useEffect(() => {
    let alive = true;
    API.get(`/parent/children/${child.id}/leave`, { noCache: true })
      .then((r) => { if (alive) { setData({ ...r.data, offset: clockOffset(r.data?.server_now, Date.now()) }); setFailed(""); } })
      .catch((e) => { if (alive) setFailed(e?.response?.data?.message || "Could not load the leave requests."); });
    return () => { alive = false; };
  }, [child.id, tick]);

  const rows = data?.rows || [];
  const out = rows.find((l) => l.out_now) || null;
  const waiting = rows.filter((l) => l.needs_parent);
  const now = useNow(1000, !!out) + (data?.offset || 0);

  if (failed && !data) return <Panel><EmptyState Icon={AlertTriangle} title="Could not load leave" hint={failed}><Button Icon={RefreshCw} onClick={load}>Try again</Button></EmptyState></Panel>;
  if (!data) return <div style={{ display: "grid", gap: 12 }}><Skeleton h={110} /><Skeleton h={200} /></div>;

  const due = out ? dueAtOf(out) : null;
  const cd = out ? countdown(due, now) : null;

  return (
    <>
      <Toast toast={toast} />
      {out && cd && (
        <Panel title={cd.overdue ? "Overdue: not back yet" : "Out of school now"} Icon={Clock}>
          <div style={{ display: "grid", gap: 10 }}>
            <div style={{ fontSize: 34, fontWeight: 700, fontVariantNumeric: "tabular-nums", color: cd.overdue ? "var(--destructive)" : cd.tone === "warning" ? "var(--warning)" : "var(--text)" }}>{cd.clock}</div>
            <ProgressBar value={Math.round(usedFraction(Date.parse(out.exit_time), due, now) * 100)} tone={cd.tone} />
            <div style={{ fontSize: 13.5, color: "var(--text-secondary)" }}>
              Left the gate {fmtDateTime(out.exit_time)} · must be back by <b>{fmtDue(due, now)}</b>
              {out.collected_by ? ` · collected by ${out.collected_by}` : ""}
            </div>
            {cd.overdue && <div style={{ fontSize: 13.5 }}>Please bring {child.name.split(" ")[0]} back to school or call the school office.</div>}
          </div>
        </Panel>
      )}

      {out && !cd && (
        <Panel title="Out of school now" Icon={Clock}>
          <div style={{ fontSize: 13.5, color: "var(--text-secondary)" }}>
            Left the gate {fmtDateTime(out.exit_time)}{out.end_date ? ` · due back ${fmtDate(out.end_date)}` : ""}{out.collected_by ? ` · collected by ${out.collected_by}` : ""}
          </div>
        </Panel>
      )}

      {waiting.length > 0 && (
        <Panel title="Waiting for your answer" Icon={DoorOpen}>
          <div style={{ display: "grid", gap: 12 }}>
            {waiting.map((l) => <Decide key={l.id} leave={l} child={child} say={say} onDone={() => { load(); onChanged && onChanged(); }} />)}
          </div>
        </Panel>
      )}

      <Panel title="Leave requests" Icon={DoorOpen} actions={<Button size="sm" Icon={RefreshCw} onClick={load}>Refresh</Button>}>
        {!rows.length ? <EmptyState Icon={DoorOpen} title="No leave requests" hint={`When ${child.name.split(" ")[0]} asks to go out, it shows here.`} /> : (
          <div style={{ display: "grid", gap: 10 }}>
            {rows.map((l) => {
              const st = l.out_now ? { label: l.overdue ? "Overdue" : "Out now", tone: l.overdue ? "danger" : "warning" } : PARENT_LEAVE_STATUS[l.status] || { label: l.status };
              return (
                <div key={l.id} style={{ display: "grid", gap: 4, padding: "10px 0", borderBottom: "1px solid var(--border)" }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <b>{TYPE[l.leave_type] || "Leave"}</b><span style={{ color: "var(--text-muted)", fontSize: 13 }}>{l.duration_text}</span>
                    <Badge tone={st.tone} style={{ marginLeft: "auto" }}>{st.label}</Badge>
                  </div>
                  {l.reason && <div style={{ fontSize: 13.5, color: "var(--text-secondary)" }}>{l.reason}</div>}
                  <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                    {[
                      l.created_at && `Asked ${fmtDateTime(l.created_at)}`,
                      l.exit_time && `Out ${fmtDateTime(l.exit_time)}`,
                      l.reentry_time && `Back ${fmtDateTime(l.reentry_time)}`,
                      l.collected_by && `Collected by ${l.collected_by}`,
                      l.parent_decision === "approved" && "You approved",
                      l.parent_decision === "declined" && "You declined",
                      l.parent_decision === "skipped" && "The school went ahead without waiting for you",
                    ].filter(Boolean).join(" · ")}
                  </div>
                  {l.status === "rejected" && l.deny_reason && <div style={{ fontSize: 13 }}>Reason: {l.deny_reason}</div>}
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </>
  );
}
