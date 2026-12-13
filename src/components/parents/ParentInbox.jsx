/* Messages from parents (update 90) — the school's side. The office (admins, sub-admins with the Parents page)
   sees every conversation; a class teacher sees the ones sent to the class teacher of their classes.
   Reply (the parent also gets it by SMS if they have not opened the portal for 3 days), mark done, reopen.
   Backend: /parent-office/threads… (routes/parentOffice.js). */
import React, { useCallback, useEffect, useState } from "react";
import { MessageSquare, ArrowLeft, RefreshCw, CheckCircle2, RotateCcw, Search, Phone } from "lucide-react";
import API from "../../api";
import { Panel, Badge, Button, EmptyState, Skeleton, Toast, Tabs } from "../dashboard/DashboardKit";
import ThreadView from "./ThreadView";

const TO = { class_teacher: "Class teacher", office: "Office" };
const when = (t) => (t ? new Date(t).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");

export default function ParentInbox({ teacher = false }) {
  const [status, setStatus] = useState("open");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState(null);
  const [scope, setScope] = useState(null);
  const [failed, setFailed] = useState("");
  const [openId, setOpenId] = useState(null);
  const [thread, setThread] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const say = (msg, type = "success") => setToast({ msg, type, id: Date.now() });

  const load = useCallback(async () => {
    try {
      const r = await API.get("/parent-office/threads", { params: { status, search: q }, noCache: true });
      setRows(r.data?.rows || []);
      setScope(r.data?.scope || null);
      setFailed("");
    } catch (e) {
      setFailed(e?.response?.data?.message || "Could not load the messages.");
    }
  }, [status, q]);
  useEffect(() => { load(); }, [load]);

  const open = useCallback(async (id) => {
    setOpenId(id);
    try {
      const r = await API.get(`/parent-office/threads/${id}`, { noCache: true });
      setThread(r.data);
    } catch (e) {
      say(e?.response?.data?.message || "Could not open the conversation.", "error");
      setOpenId(null);
    }
  }, []);

  const reply = async (body) => {
    try {
      const r = await API.post(`/parent-office/threads/${openId}/reply`, { body });
      say(r.data?.message || "Reply sent.");
      await open(openId);
      return true;
    } catch (e) {
      say(e?.response?.data?.message || "The reply could not be sent.", "error");
      return false;
    }
  };

  const setDone = async (next) => {
    setBusy(true);
    try {
      const r = await API.put(`/parent-office/threads/${openId}/status`, { status: next });
      say(r.data?.message || "Saved.");
      await open(openId);
    } catch (e) {
      say(e?.response?.data?.message || "Could not change the conversation.", "error");
    } finally {
      setBusy(false);
    }
  };

  if (openId) {
    return (
      <Panel
        title={thread ? `${thread.parent_name || "Parent"} · ${thread.student_name || ""}` : "Conversation"}
        Icon={MessageSquare}
        desc={thread ? [thread.studentClass, TO[thread.topic], thread.subject].filter(Boolean).join(" · ") : undefined}
        actions={<>
          {thread?.parent_phone && <a className="dc-btn dc-btn-secondary dc-btn-sm" href={`tel:${thread.parent_phone.replace(/\s/g, "")}`}><Phone size={14} />Call</a>}
          {thread && (thread.status === "open"
            ? <Button size="sm" Icon={CheckCircle2} loading={busy} disabled={busy} onClick={() => setDone("closed")}>Mark done</Button>
            : <Button size="sm" Icon={RotateCcw} loading={busy} disabled={busy} onClick={() => setDone("open")}>Reopen</Button>)}
          <Button size="sm" Icon={ArrowLeft} onClick={() => { setOpenId(null); setThread(null); load(); }}>All messages</Button>
        </>}
      >
        <Toast toast={toast} />
        {!thread ? <Skeleton h={220} /> : <ThreadView thread={thread} side="staff" onReply={reply} />}
      </Panel>
    );
  }

  return (
    <Panel
      title={teacher ? "Messages from parents" : "Parent messages"}
      Icon={MessageSquare}
      desc={teacher
        ? `Messages parents send to the class teacher${scope?.classes?.length ? ` of ${scope.classes.join(", ")}` : ""}.`
        : "Messages from parents to the office and to class teachers. New messages are at the top."}
      actions={<Button size="sm" Icon={RefreshCw} onClick={load}>Refresh</Button>}
    >
      <Toast toast={toast} />
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
        <Tabs tabs={[{ key: "open", label: "Open" }, { key: "closed", label: "Done" }, { key: "all", label: "All" }]} value={status} onChange={setStatus} />
        <form onSubmit={(e) => { e.preventDefault(); setQ(search.trim()); }} style={{ display: "flex", gap: 6, marginLeft: "auto" }}>
          <input className="dc-input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Student, parent or subject" aria-label="Search parent messages" style={{ width: 220 }} />
          <Button type="submit" size="sm" Icon={Search}>Search</Button>
        </form>
      </div>
      {teacher && scope && !scope.classes.length && (
        <div className="dc-alert" role="status" data-tone="info"><span>You are not the class teacher of any class yet. The admin sets class teachers in School Settings ▸ Class teachers.</span></div>
      )}
      {failed ? <EmptyState Icon={MessageSquare} title="Could not load the messages" hint={failed} />
        : !rows ? <Skeleton h={160} />
          : !rows.length ? <EmptyState Icon={MessageSquare} title={status === "open" ? "No open messages" : "No messages"} hint="When a parent writes from the parent portal, it shows here." />
            : (
              <div className="dc-table-wrap">
                <table className="dc-table" aria-label="Parent messages">
                  <thead><tr><th>Parent</th><th>Student</th><th>To</th><th>Last message</th><th>When</th></tr></thead>
                  <tbody>
                    {rows.map((t) => (
                      <tr key={t.id} onClick={() => open(t.id)} style={{ cursor: "pointer" }}>
                        <td><b style={{ fontWeight: t.unread ? 700 : 500 }}>{t.parent_name || "Parent"}</b>{t.unread && <Badge tone="info" style={{ marginLeft: 6 }}>New</Badge>}<div style={{ fontSize: 12, color: "var(--text-muted)" }}>{t.parent_phone}</div></td>
                        <td>{t.student_name}<div style={{ fontSize: 12, color: "var(--text-muted)" }}>{t.studentClass}</div></td>
                        <td>{TO[t.topic]}{t.status === "closed" && <Badge style={{ marginLeft: 6 }}>Done</Badge>}</td>
                        <td style={{ maxWidth: 320 }}>
                          {t.subject && <div style={{ fontWeight: 600 }}>{t.subject}</div>}
                          <div style={{ fontSize: 13, color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.last_sender === "staff" ? "School: " : ""}{t.last_preview}</div>
                        </td>
                        <td className="dc-num">{when(t.last_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
    </Panel>
  );
}
