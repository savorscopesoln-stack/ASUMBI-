import React, { useEffect, useState } from "react";
import API from "../../api";
import useSchoolSettings from "../../hooks/useSchoolSettings";
import { schoolInfoFromSettings } from "../../utils/schoolInfo";
import {
  DoorOpen, CheckCircle2, Clock, Archive, Printer, AlertTriangle, Inbox, FileEdit, Siren, KeyRound, Send, X,
} from "lucide-react";
import { Screen, PageHeader, Panel, MetricStrip, Badge, Button, EmptyState, Toast } from "../../components/dashboard/DashboardKit";

const PENDING_STAGE_LABEL = {
  pending: "Pending",
  pending_subadmin2: "Pending sub-admin 2",
  pending_final: "Pending final approval",
  pending_admin: "Pending admin",
};

const LEAVE_TYPES = [
  { value: "short_stay", label: "Short stay", hint: "A few hours, back the same day" },
  { value: "long", label: "Long leave", hint: "Overnight or several days" },
  { value: "emergency", label: "Emergency", hint: "Urgent, needs immediate attention" },
];

const LV_CSS = `
.lv-types { display: grid; gap: 8px; }
.lv-type { display: flex; align-items: flex-start; gap: 10px; width: 100%; text-align: left; font: inherit; color: var(--text); background: var(--card); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 10px 12px; cursor: pointer; transition: border-color .15s ease, background .15s ease; }
.lv-type:hover { border-color: var(--border-strong); }
.lv-type[aria-checked="true"] { border-color: var(--primary); background: var(--primary-tint); }
.lv-radio { flex: none; width: 16px; height: 16px; margin-top: 2px; border-radius: 50%; border: 1.5px solid var(--border-strong); display: grid; place-items: center; background: var(--card); }
.lv-type[aria-checked="true"] .lv-radio { border-color: var(--primary); }
.lv-type[aria-checked="true"] .lv-radio::after { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--primary); }
.lv-type-label { display: flex; align-items: center; gap: 6px; font-size: 13.5px; font-weight: 500; }
.lv-type-hint { display: block; font-size: 12.5px; color: var(--text-muted); margin-top: 2px; }
.lv-list { display: grid; }
.lv-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; padding: 14px 0; border-bottom: 1px solid var(--border); }
.lv-row:first-child { padding-top: 0; }
.lv-row:last-child { border-bottom: 0; padding-bottom: 0; }
.lv-row-title { font-size: 14px; font-weight: 500; color: var(--text); }
.lv-row-meta { font-size: 12.5px; color: var(--text-secondary); margin-top: 3px; }
.lv-code { display: inline-flex; align-items: center; gap: 6px; margin-top: 8px; padding: 4px 10px; border-radius: 6px; border: 1px solid var(--border); background: var(--hover); font-size: 12.5px; color: var(--text-secondary); }
.lv-code b { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-weight: 600; letter-spacing: .06em; color: var(--text); }
.lv-issued { margin-bottom: 18px; padding: 14px; border-radius: var(--radius-sm); border: 1px solid color-mix(in srgb, var(--success) 35%, transparent); background: var(--success-tint); }
.lv-issued-code { margin: 8px 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 26px; font-weight: 600; letter-spacing: .12em; color: var(--text); }
.lv-error { font-size: 12.5px; color: var(--destructive); margin-top: 4px; }
@media (max-width: 640px) { .lv-row { flex-direction: column; } }
`;

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export default function StudentLeaveOut() {
  const { settings: schoolSettings } = useSchoolSettings();
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  const [form, setForm] = useState({ reason: "", date: "", time: "", leave_type: "short_stay" });
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [reasonError, setReasonError] = useState("");
  const [issued, setIssued] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type, id: Date.now() });
    setTimeout(() => setToast(null), 3200);
  };

  /* ================= LOAD ================= */
  const loadLeaves = async () => {
    try {
      const res = await API.get("/leave-outs/student", { params: { studentId: user.id } });
      setLeaves(res.data || []);
    } catch (err) {
      console.log(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user.id) loadLeaves();
    else setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  /* ================= SUBMIT =================
     The server creates a single code with the request. The student gives
     it to Sub-Admin 1 in person to unlock the review, and the Gate page
     later verifies the same code for exit and re-entry. It is shown here
     straight away because the student has nowhere else to see it before
     an approval happens. */
  const submit = async () => {
    if (!form.reason.trim()) {
      setReasonError("Enter a reason for the leave.");
      return;
    }
    setReasonError("");

    const requestDate =
      form.date && form.time
        ? `${form.date}T${form.time}:00`
        : new Date().toISOString();

    setSubmitting(true);
    try {
      const res = await API.post("/leave-outs", {
        student_id: user.id,
        reason: form.reason,
        request_date: requestDate,
        leave_type: form.leave_type,
      });

      setForm({ reason: "", date: "", time: "", leave_type: "short_stay" });
      loadLeaves();

      if (res.data?.code) setIssued(res.data.code);
      else showToast("Leave request submitted");
    } catch (err) {
      console.log(err);
      showToast(err.response?.data?.message || "The leave request could not be submitted.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const typeLabel = (value) => LEAVE_TYPES.find((t) => t.value === value)?.label || "Short stay";

  const formatDuration = (minutes) => {
    if (!minutes) return "—";
    const hours = minutes / 60;
    if (minutes < 60) return `${minutes} mins`;
    if (hours < 24) return `${hours.toFixed(1)} hrs`;
    if (hours < 168) return `${(hours / 24).toFixed(1)} days`;
    return `${(hours / 168).toFixed(1)} weeks`;
  };

  /* ================= PRINT =================
     A plain, printer-friendly permit: neutral greys, full outlines only. */
  const printLeave = (l) => {
    const sch = schoolInfoFromSettings(schoolSettings);
    const schoolTitle = sch.name || "School";
    const schoolLogo = sch.logoUrl || "";
    const govLogo = sch.governmentLogoUrl || "";
    const schoolSub = sch.contactLine || "";
    const win = window.open("", "", "width=1100,height=900");
    if (!win) {
      showToast("Allow pop-ups for this site to print the permit.", "error");
      return;
    }

    const expected = new Date(new Date(l.approved_at).getTime() + l.duration * 60000);
    const permitId = `LP-${l.id}-${Date.now().toString().slice(-6)}`;
    const verifyCode = l.gate_code || btoa(`${l.id}-${l.student_id}-${l.approved_at}`).slice(0, 12);

    const rows = [
      ["Student name", user.name || "N/A"],
      ["Admission number", user.admissionNo || user.id || "N/A"],
      ["Reason for leave", l.reason],
      ["Leave type", typeLabel(l.leave_type)],
      ["Approved duration", formatDuration(l.duration)],
      ["Approved at", new Date(l.approved_at).toLocaleString()],
      ["Expected return", expected.toLocaleString()],
      ["Approved by", l.is_admin_granted ? l.granted_by_name : l.final_approver_name],
    ].filter(([, v]) => v);

    win.document.write(`<!doctype html>
<html><head><title>Leave permit ${esc(permitId)}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 32px; background: #fff; color: #111; font-family: Inter, -apple-system, "Segoe UI", Arial, sans-serif; font-size: 13px; }
  .sheet { max-width: 800px; margin: 0 auto; border: 1px solid #999; }
  .head { display: flex; align-items: center; gap: 16px; padding: 20px 24px; border-bottom: 1px solid #999; }
  .logo { width: 64px; height: 64px; object-fit: contain; }
  .school { flex: 1; text-align: center; }
  .school h1 { margin: 0; font-size: 20px; font-weight: 600; }
  .school p { margin: 4px 0 0; color: #444; }
  .title { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 24px; background: #f2f2f2; border-bottom: 1px solid #999; }
  .title h2 { margin: 0; font-size: 15px; font-weight: 600; }
  .title span { color: #444; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: 10px 24px; border-bottom: 1px solid #ddd; vertical-align: top; }
  th { width: 34%; font-weight: 600; color: #444; }
  .status { margin: 20px 24px; padding: 12px 16px; border: 1px solid #999; display: flex; justify-content: space-between; gap: 16px; }
  .status b { font-weight: 600; }
  .code { font-family: "Courier New", monospace; font-size: 20px; font-weight: 600; letter-spacing: 4px; }
  .notice { margin: 0 24px 8px; color: #444; line-height: 1.6; }
  .signs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 28px; padding: 36px 24px 24px; }
  .sign { border-top: 1px solid #999; padding-top: 6px; text-align: center; color: #444; }
  .foot { border-top: 1px solid #999; padding: 12px 24px; color: #444; font-size: 11.5px; text-align: center; }
  @media print { body { padding: 0; } .sheet { border: 0; } }
</style></head>
<body>
  <div class="sheet">
    <div class="head">
      ${schoolLogo ? `<img class="logo" src="${esc(schoolLogo)}" alt="" />` : ""}
      <div class="school">
        <h1>${esc(schoolTitle)}</h1>
        ${schoolSub ? `<p>${esc(schoolSub)}</p>` : ""}
      </div>
      ${govLogo ? `<img class="logo" src="${esc(govLogo)}" alt="" />` : ""}
    </div>
    <div class="title">
      <h2>Student leave permit</h2>
      <span>Permit ${esc(permitId)} &middot; Issued ${esc(new Date().toLocaleDateString())}</span>
    </div>
    <table>
      ${rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}
    </table>
    <div class="status">
      <div><b>Status: approved</b><br/>The student may leave the institution within the approved duration.</div>
      <div style="text-align:right"><span style="color:#444">Gate code</span><br/><span class="code">${esc(verifyCode)}</span></div>
    </div>
    <p class="notice">This permit is generated by the school management system. Any alteration, copy or misuse makes it invalid. It must be shown on request and is valid only within the approved duration.</p>
    <div class="signs">
      <div class="sign">Student signature</div>
      <div class="sign">Dean of students</div>
      <div class="sign">Official stamp</div>
    </div>
    <div class="foot">${esc(schoolTitle)} &middot; Leave management</div>
  </div>
</body></html>`);

    win.document.close();
    win.print();
  };

  /* ================= FILTERS =================
     Emergency and long leave pass through extra stages (pending_subadmin2,
     pending_final, pending_admin) before "approved". An admin can also grant
     a leave directly ("admin_granted"). Both count as an active permit. */
  const active = leaves.filter((l) => l.status === "approved" || l.status === "admin_granted");
  const pending = leaves.filter((l) =>
    ["pending", "pending_subadmin2", "pending_final", "pending_admin"].includes(l.status)
  );
  const history = leaves.filter((l) =>
    ["denied", "rejected", "expired", "revoked", "cancelled"].includes(l.status)
  );

  const listOrEmpty = (items, emptyTitle, render) =>
    loading ? (
      <p className="dc-muted" style={{ margin: 0, fontSize: 13.5 }}>Loading…</p>
    ) : items.length === 0 ? (
      <EmptyState Icon={Inbox} title={emptyTitle} />
    ) : (
      <div className="lv-list">{items.map(render)}</div>
    );

  return (
    <Screen>
      <style>{LV_CSS}</style>
      <Toast toast={toast} />
      <PageHeader title="Leave and gate pass" desc="Request leave and print your permit once it is approved." Icon={DoorOpen} />

      <div style={{ marginBottom: 20 }}>
        <MetricStrip
          loading={loading}
          items={[
            { label: "Active permits", value: active.length, Icon: CheckCircle2, foot: "Approved and valid" },
            { label: "Pending review", value: pending.length, Icon: Clock, foot: "Waiting for approval" },
            { label: "History", value: history.length, Icon: Archive, foot: "Closed requests" },
          ]}
        />
      </div>

      <div className="dc-grid dc-grid-main">
        <div style={{ display: "grid", gap: 20, alignContent: "start", minWidth: 0 }}>
          <Panel title="Active permits" Icon={CheckCircle2} actions={<Badge tone={active.length ? "success" : undefined}>{active.length}</Badge>}>
            {listOrEmpty(active, "No active permits", (l) => (
              <div key={l.id} className="lv-row">
                <div style={{ minWidth: 0 }}>
                  <div className="lv-row-title">{l.reason}</div>
                  <div className="lv-row-meta">{typeLabel(l.leave_type)} · Approved {new Date(l.approved_at).toLocaleString()}</div>
                  {(l.final_approver_name || l.granted_by_name) && (
                    <div className="lv-row-meta">
                      {l.is_admin_granted ? `Granted by ${l.granted_by_name}` : `Approved by ${l.final_approver_name}`}
                    </div>
                  )}
                  <div className="lv-row-meta">Duration: {formatDuration(l.duration)}</div>
                  {l.gate_code && (
                    <div className="lv-code"><KeyRound size={12} /> Gate code <b>{l.gate_code}</b></div>
                  )}
                </div>
                <Button size="sm" Icon={Printer} onClick={() => printLeave(l)} style={{ whiteSpace: "nowrap" }}>Print permit</Button>
              </div>
            ))}
          </Panel>

          <Panel title="Pending review" Icon={Clock} actions={<Badge tone={pending.length ? "warning" : undefined}>{pending.length}</Badge>}>
            {listOrEmpty(pending, "No pending requests", (l) => (
              <div key={l.id} className="lv-row">
                <div style={{ minWidth: 0 }}>
                  <div className="lv-row-title">{l.reason}</div>
                  <div className="lv-row-meta">{typeLabel(l.leave_type)} · Submitted {new Date(l.request_date).toLocaleString()}</div>
                  {l.status === "pending_subadmin2" && <div className="lv-row-meta">Waiting for sub-admin 2</div>}
                  {l.status === "pending_final" && (
                    <div className="lv-row-meta">Approved by {l.subadmin2_approver_name || "sub-admin 2"}, waiting for final approval</div>
                  )}
                  {l.status === "pending_admin" && <div className="lv-row-meta">Waiting for admin approval</div>}
                  {l.gate_code && (
                    <div className="lv-code"><KeyRound size={12} /> Your code <b>{l.gate_code}</b> · give it to staff when asked</div>
                  )}
                </div>
                <Badge tone="warning">{PENDING_STAGE_LABEL[l.status] || "Pending"}</Badge>
              </div>
            ))}
          </Panel>

          <Panel title="History" Icon={Archive} actions={<Badge>{history.length}</Badge>}>
            {listOrEmpty(history, "No past requests", (l) => {
              const isRejected = l.status === "denied" || l.status === "rejected";
              const label = isRejected ? "Rejected" : l.status.charAt(0).toUpperCase() + l.status.slice(1);
              return (
                <div key={l.id} className="lv-row">
                  <div style={{ minWidth: 0 }}>
                    <div className="lv-row-title">{l.reason}</div>
                    <div className="lv-row-meta">{typeLabel(l.leave_type)}</div>
                    {isRejected && l.rejected_by_name && (
                      <div className="lv-row-meta">Rejected by {l.rejected_by_name}{l.deny_reason ? `: ${l.deny_reason}` : ""}</div>
                    )}
                    {l.status === "revoked" && (
                      <div className="dc-inline" data-tone="danger" style={{ marginTop: 8, padding: "6px 10px" }}>
                        <AlertTriangle size={13} /> Revoked by management. Report to the office immediately.
                      </div>
                    )}
                  </div>
                  <Badge tone={isRejected || l.status === "revoked" ? "danger" : undefined}>{label}</Badge>
                </div>
              );
            })}
          </Panel>
        </div>

        <Panel style={{ alignSelf: "start" }} title="New request" Icon={FileEdit} desc="You get a code as soon as you submit. Give it to the staff member who reviews your request; the same code opens the gate once approved.">
          {issued && (
            <div className="lv-issued" role="status">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600, color: "var(--success)" }}>
                  <CheckCircle2 size={15} /> Request submitted
                </span>
                <button type="button" className="dc-btn dc-btn-ghost dc-btn-sm" onClick={() => setIssued(null)} aria-label="Dismiss"><X size={14} /></button>
              </div>
              <div className="lv-issued-code">{issued}</div>
              <div style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.5 }}>
                Give this code to the staff member reviewing your request. It will not be reviewed without it. Use the same code at the gate once approved.
              </div>
            </div>
          )}

          <div style={{ display: "grid", gap: 16 }}>
          <div className="dc-field">
            <label className="dc-field-label" htmlFor="lv-reason">Reason for leave</label>
            <input
              id="lv-reason"
              className="dc-input"
              placeholder="For example, medical appointment"
              value={form.reason}
              aria-invalid={!!reasonError}
              onChange={(e) => { setForm({ ...form, reason: e.target.value }); if (reasonError) setReasonError(""); }}
            />
            {reasonError && <span className="lv-error">{reasonError}</span>}
          </div>

          <div className="dc-field">
            <span className="dc-field-label" id="lv-type-label">Leave type</span>
            <div className="lv-types" role="radiogroup" aria-labelledby="lv-type-label">
              {LEAVE_TYPES.map((t) => {
                const on = form.leave_type === t.value;
                return (
                  <button
                    type="button"
                    key={t.value}
                    role="radio"
                    aria-checked={on}
                    className="lv-type"
                    onClick={() => setForm({ ...form, leave_type: t.value })}
                  >
                    <span className="lv-radio" />
                    <span>
                      <span className="lv-type-label">
                        {t.label}
                        {t.value === "emergency" && <Siren size={13} color="var(--destructive)" />}
                      </span>
                      <span className="lv-type-hint">{t.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
          <div className="dc-form-2">
            <div className="dc-field">
              <label className="dc-field-label" htmlFor="lv-date">Date</label>
              <input id="lv-date" type="date" className="dc-input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div className="dc-field">
              <label className="dc-field-label" htmlFor="lv-time">Time</label>
              <input id="lv-time" type="time" className="dc-input" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
            </div>
          </div>
          <span className="dc-field-hint" style={{ display: "block", marginTop: 6 }}>Leave both empty to request from now.</span>
          </div>

          <Button variant="primary" Icon={Send} loading={submitting} disabled={submitting} onClick={submit} style={{ width: "100%", justifyContent: "center" }}>
            Submit request
          </Button>
          </div>
        </Panel>
      </div>
    </Screen>
  );
}
