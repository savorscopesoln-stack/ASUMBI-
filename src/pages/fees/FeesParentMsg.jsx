import React, { useCallback, useEffect, useState } from "react";
import { MessageSquare, Eye, Send, RefreshCw, AlertTriangle } from "lucide-react";
import API from "../../api";
import { Panel, Button, Badge } from "../../components/dashboard/DashboardKit";
import { FEES_BASE, errMsg, fmtDate } from "../../utils/studentFees";

/* Fees ▸ Message parents — personal SMS/WhatsApp to parents.
   Fee reminders carry each learner's real balance; siblings on one phone get
   one combined message; absence messages follow today's register. Sends use
   the school's monthly SMS allowance / bought bundles and every message is
   logged below. Always Preview first: it shows exactly who will receive
   what, and what it will cost from the allowance. */
const TEMPLATE_LABEL = {
  fee_reminder: "Fee balance reminder",
  absence_today: "Absent today",
  results_ready: "Results are ready",
  meeting: "Parents' meeting",
  custom: "Own message",
};

export default function FeesParentMsg({ notify }) {
  const [templates, setTemplates] = useState([]);
  const [classes, setClasses] = useState([]);
  const [template, setTemplate] = useState("fee_reminder");
  const [studentClass, setStudentClass] = useState("");
  const [channel, setChannel] = useState("sms");
  const [text, setText] = useState("");
  const [preview, setPreview] = useState(null);
  const [quota, setQuota] = useState(null);
  const [log, setLog] = useState([]);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState(null); // { tone, text }

  const loadLog = useCallback(() => {
    API.get(`${FEES_BASE}/admin/parent-msg/log`, { params: { limit: 60 } })
      .then((r) => setLog(r.data.rows || [])).catch(() => setLog([]));
  }, []);
  const loadQuota = useCallback(() => {
    API.get(`${FEES_BASE}/admin/parent-msg/quota`)
      .then((r) => setQuota(r.data.quota || null)).catch(() => setQuota(null));
  }, []);
  useEffect(() => {
    API.get(`${FEES_BASE}/admin/parent-msg/templates`).then((r) => setTemplates(r.data.templates || [])).catch(() => setTemplates([]));
    API.get(`${FEES_BASE}/admin/classes`).then((r) => setClasses(Array.isArray(r.data) ? r.data : [])).catch(() => setClasses([]));
    loadLog(); loadQuota();
  }, [loadLog, loadQuota]);

  const needsText = template === "meeting" || template === "custom";
  const body = () => ({ template, studentClass: studentClass || undefined, channel, ...(needsText ? { text } : {}) });

  async function doPreview() {
    setBusy("preview"); setNote(null);
    try {
      const r = await API.post(`${FEES_BASE}/admin/parent-msg/preview`, body());
      setPreview(r.data);
      setQuota(r.data.quota || quota);
    } catch (e) { setNote({ tone: "bad", text: errMsg(e, "Preview failed.") }); }
    finally { setBusy(""); }
  }
  async function doSend() {
    if (!preview || !preview.parents) return;
    const ok = window.confirm(`Send this message to ${preview.parents} parent(s) by ${channel === "whatsapp" ? "WhatsApp" : "SMS"} now?`);
    if (!ok) return;
    setBusy("send"); setNote(null);
    try {
      const r = await API.post(`${FEES_BASE}/admin/parent-msg/send`, body());
      const d = r.data;
      setNote({
        tone: d.failed || d.skipped ? "bad" : "success",
        text: `Done: ${d.sent} sent, ${d.failed} failed, ${d.skipped} skipped${d.quotaStopped ? " — stopped early because the SMS allowance ran out" : ""}.`,
      });
      notify?.("Messages sent.");
      setQuota(d.quota || quota);
      loadLog();
    } catch (e) { setNote({ tone: "bad", text: errMsg(e, "Sending failed.") }); }
    finally { setBusy(""); }
  }

  const quotaText = !quota ? "" : quota.remaining == null
    ? `SMS allowance: ${quota.used} sent this month, no monthly limit${quota.bundle ? ` (+${quota.bundle} in bought bundle)` : ""}.`
    : `SMS allowance: ${quota.remaining} left this month (+${quota.bundle || 0} in bought bundle).`;

  return (
    <div style={{ display: "grid", gap: 20 }}>
      <Panel title="Message parents" Icon={MessageSquare}
        desc="Personal messages to parents — siblings on one phone get one combined message, and fee reminders carry the real balance. Preview first, always."
        actions={<Button size="sm" Icon={RefreshCw} loading={busy === "refresh"} onClick={() => { loadLog(); loadQuota(); }}>Refresh</Button>}>
        {note && (
          <div className="dc-inline" data-tone={note.tone === "success" ? "success" : "danger"} style={{ marginBottom: 14 }}>
            <AlertTriangle size={15} />
            <span className="dc-inline-text">{note.text}</span>
          </div>
        )}
        <div className="dc-form-2">
          <label className="dc-field">
            <span className="dc-field-label">Message type</span>
            <select className="dc-input" value={template} onChange={(e) => { setTemplate(e.target.value); setPreview(null); }}>
              {templates.map((t) => <option key={t.code} value={t.code}>{t.label}</option>)}
              {!templates.length && Object.entries(TEMPLATE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <span className="dc-field-hint">{(templates.find((t) => t.code === template) || {}).desc || ""}</span>
          </label>
          <label className="dc-field">
            <span className="dc-field-label">Audience</span>
            <select className="dc-input" value={studentClass} onChange={(e) => { setStudentClass(e.target.value); setPreview(null); }}>
              <option value="">All classes</option>
              {classes.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <span className="dc-field-hint">{template === "fee_reminder" ? "Only parents who owe fees." : template === "absence_today" ? "Only learners marked Absent today." : "All parents with a phone number."}</span>
          </label>
          <label className="dc-field">
            <span className="dc-field-label">Channel</span>
            <select className="dc-input" value={channel} onChange={(e) => setChannel(e.target.value)}>
              <option value="sms">SMS</option>
              <option value="whatsapp">WhatsApp</option>
            </select>
            <span className="dc-field-hint">{quotaText || "WhatsApp needs the school's Twilio WhatsApp number configured in Notification settings."}</span>
          </label>
          {needsText && (
            <label className="dc-field">
              <span className="dc-field-label">{template === "meeting" ? "Meeting details" : "Your message"}</span>
              <textarea className="dc-input" rows={3} value={text} onChange={(e) => { setText(e.target.value); setPreview(null); }}
                placeholder={template === "meeting" ? "Parents' meeting on Friday 10 July at 10am in the school hall. Please carry your admission book." : "e.g. {learner} ({class}) — please collect the report form from the office. — {school}"} />
              {template === "custom" && <span className="dc-field-hint">Placeholders: {"{learner}"}, {"{class}"}, {"{balance}"}, {"{school}"}.</span>}
            </label>
          )}
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12 }}>
          <Button Icon={Eye} loading={busy === "preview"} disabled={!!busy || (needsText && !text.trim())} onClick={doPreview}>Preview</Button>
          <Button variant="primary" Icon={Send} loading={busy === "send"} disabled={!preview || !preview.parents || !!busy} onClick={doSend}>
            Send to {preview ? `${preview.parents} parent(s)` : "parents"}
          </Button>
        </div>

        {preview && (
          <div style={{ marginTop: 16 }}>
            <p className="fc-row-sub" style={{ marginTop: 0 }}>
              Audience: <strong>{preview.parents} parent(s)</strong> covering <strong>{preview.learners} learner(s)</strong>.
              {preview.parents > 0 && channel === "sms" && quota?.remaining != null ? ` This will use ${preview.parents} of the ${quota.remaining} SMS left.` : ""}
            </p>
            {(preview.samples || []).map((s, i) => (
              <div key={i} className="fc-example" style={{ marginBottom: 8 }}>
                <span className="fc-mono">To {s.to}</span><br />{s.message}
              </div>
            ))}
            {!preview.parents && (
              <div className="dc-inline" data-tone="info">
                <AlertTriangle size={15} />
                <span className="dc-inline-text">Nobody matches this audience right now — check the class, or that parents have phone numbers on their learners' records.</span>
              </div>
            )}
          </div>
        )}
      </Panel>

      <Panel title="Recent parent messages" desc="Every send from this centre, newest first.">
        {!log.length ? <p className="fc-row-sub" style={{ marginTop: 0 }}>Nothing sent yet.</p> : log.slice(0, 30).map((r) => (
          <div key={r.id} className="fc-row">
            <div>
              <div className="fc-row-title">{TEMPLATE_LABEL[r.template] || r.template} · {r.channel === "whatsapp" ? "WhatsApp" : "SMS"} <Badge tone={r.status === "sent" ? "success" : r.status === "skipped" ? "warning" : "danger"}>{r.status}</Badge></div>
              <div className="fc-row-sub">{r.learners || "—"} · to {r.phone_masked || "?"}{r.reason ? ` · ${r.reason}` : ""} · by {r.sent_by || "system"} · {fmtDate(r.created_at)}</div>
            </div>
          </div>
        ))}
        {!log.length && <Skeleton h={40} />}
      </Panel>
    </div>
  );
}
