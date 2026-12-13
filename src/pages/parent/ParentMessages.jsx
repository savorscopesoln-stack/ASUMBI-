/* Parent portal ▸ Messages (update 90): write to the class teacher (of the chosen child's class) or the school
   office; see the answers. Staff answers also come by SMS when the parent has not opened the portal lately.
   Backend: GET/POST /parent/messages, GET /parent/messages/:id, POST /parent/messages/:id/reply. */
import React, { useCallback, useEffect, useState } from "react";
import { MessageSquare, Plus, ArrowLeft, Send, AlertTriangle, X } from "lucide-react";
import API from "../../api";
import { Panel, Badge, Button, EmptyState, Skeleton, Toast } from "../../components/dashboard/DashboardKit";
import ThreadView from "../../components/parents/ThreadView";

const TO = { class_teacher: "Class teacher", office: "School office" };
const when = (t) => (t ? new Date(t).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");

export default function ParentMessages({ me, child, onChanged }) {
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState("");
  const [openId, setOpenId] = useState(null);
  const [thread, setThread] = useState(null);
  const [writing, setWriting] = useState(false);
  const [form, setForm] = useState({ student_id: child?.id || "", topic: "class_teacher", subject: "", body: "" });
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const say = (msg, type = "success") => setToast({ msg, type, id: Date.now() });
  const on = me?.sections?.messages !== false;
  const kids = me?.children || [];

  const load = useCallback(async () => {
    try {
      const r = await API.get("/parent/messages", { noCache: true });
      setRows(r.data?.rows || []);
      setFailed("");
    } catch (e) {
      setFailed(e?.response?.data?.message || "Could not load your messages.");
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const open = useCallback(async (id) => {
    setOpenId(id);
    setThread(null);
    try {
      const r = await API.get(`/parent/messages/${id}`, { noCache: true });
      setThread(r.data);
      onChanged && onChanged();
    } catch (e) {
      say(e?.response?.data?.message || "Could not open the conversation.", "error");
      setOpenId(null);
    }
  }, [onChanged]);

  const start = async (e) => {
    e.preventDefault();
    if (form.body.trim().length < 2) { say("Write your message.", "error"); return; }
    setBusy(true);
    try {
      const r = await API.post("/parent/messages", { ...form, student_id: Number(form.student_id) });
      say(r.data?.message || "Message sent.");
      setWriting(false);
      setForm((f) => ({ ...f, subject: "", body: "" }));
      await load();
      if (r.data?.thread_id) open(r.data.thread_id);
    } catch (err) {
      say(err?.response?.data?.message || "The message could not be sent.", "error");
    } finally {
      setBusy(false);
    }
  };

  const reply = async (body) => {
    try {
      await API.post(`/parent/messages/${openId}/reply`, { body });
      await open(openId);
      load();
      return true;
    } catch (e) {
      say(e?.response?.data?.message || "The reply could not be sent.", "error");
      return false;
    }
  };

  if (openId) {
    return (
      <Panel
        title={thread ? (thread.subject || `To the ${TO[thread.topic]?.toLowerCase()}`) : "Conversation"}
        Icon={MessageSquare}
        desc={thread ? `${thread.student_name || ""} · ${TO[thread.topic] || ""}` : undefined}
        actions={<Button size="sm" Icon={ArrowLeft} onClick={() => { setOpenId(null); setThread(null); load(); }}>All messages</Button>}
      >
        <Toast toast={toast} />
        {!thread ? <Skeleton h={200} /> : (
          <ThreadView thread={thread} side="parent" onReply={reply} disabled={!on}
            closedNote={thread.status === "closed" ? "The school marked this conversation as done. Writing again reopens it." : undefined} />
        )}
      </Panel>
    );
  }

  return (
    <>
      <Toast toast={toast} />
      {!on && <div className="dc-alert" role="status" style={{ margin: 0 }}><AlertTriangle size={16} /><span>The school has switched parent messages off for now. You can still read earlier conversations.</span></div>}
      {writing ? (
        <Panel title="New message" Icon={MessageSquare} actions={<Button size="sm" Icon={X} onClick={() => setWriting(false)}>Close</Button>}>
          <form onSubmit={start} style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
              {kids.length > 1 && (
                <label className="dc-field"><span className="dc-field-label">About</span>
                  <select className="dc-input" value={form.student_id} onChange={(e) => setForm((f) => ({ ...f, student_id: e.target.value }))}>
                    {kids.map((k) => <option key={k.id} value={k.id}>{k.name}{k.studentClass ? ` (${k.studentClass})` : ""}</option>)}
                  </select></label>
              )}
              <label className="dc-field"><span className="dc-field-label">To</span>
                <select className="dc-input" value={form.topic} onChange={(e) => setForm((f) => ({ ...f, topic: e.target.value }))}>
                  <option value="class_teacher">Class teacher</option>
                  <option value="office">School office</option>
                </select></label>
              <label className="dc-field"><span className="dc-field-label">Subject (optional)</span>
                <input className="dc-input" maxLength={150} value={form.subject} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} placeholder="e.g. Sick last week" /></label>
            </div>
            <label className="dc-field"><span className="dc-field-label">Message</span>
              <textarea className="dc-input" rows={5} maxLength={2000} value={form.body} onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))} placeholder="Write your message to the school…" autoFocus /></label>
            <div><Button type="submit" variant="primary" Icon={Send} loading={busy} disabled={busy}>Send message</Button></div>
          </form>
        </Panel>
      ) : on && (
        <div><Button variant="primary" Icon={Plus} onClick={() => { setForm((f) => ({ ...f, student_id: child?.id || kids[0]?.id || "" })); setWriting(true); }}>New message</Button></div>
      )}

      <Panel title="Conversations" Icon={MessageSquare}>
        {failed ? <EmptyState Icon={AlertTriangle} title="Could not load your messages" hint={failed} />
          : !rows ? <Skeleton h={120} />
            : !rows.length ? <EmptyState Icon={MessageSquare} title="No messages yet" hint="Write to the class teacher or the office. Their answer comes here." />
              : (
                <div style={{ display: "grid" }}>
                  {rows.map((t) => (
                    <button key={t.id} type="button" onClick={() => open(t.id)}
                      style={{ display: "grid", gap: 3, textAlign: "left", padding: "12px 4px", border: 0, borderBottom: "1px solid var(--border)", background: "none", cursor: "pointer", color: "var(--text)", font: "inherit" }}>
                      <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        <b style={{ fontWeight: t.unread ? 700 : 600 }}>{t.subject || `To the ${TO[t.topic]?.toLowerCase()}`}</b>
                        {t.unread && <Badge tone="info">New reply</Badge>}
                        {t.status === "closed" && <Badge>Done</Badge>}
                        <span style={{ marginLeft: "auto", fontSize: 12, color: "var(--text-muted)" }}>{when(t.last_at)}</span>
                      </span>
                      <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>{t.student_name} · {TO[t.topic]}</span>
                      {t.last_preview && <span style={{ fontSize: 13, color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.last_sender === "parent" ? "You: " : ""}{t.last_preview}</span>}
                    </button>
                  ))}
                </div>
              )}
      </Panel>
    </>
  );
}
