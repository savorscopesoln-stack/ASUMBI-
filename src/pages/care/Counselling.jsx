/* =========================================================================
   COUNSELLING (update 91) — /counselling, page key "Counselling".
   PRIVATE: only the principal (admin) and staff given the "Counselling" page. Teachers, other office staff,
   module admins and parents never see these notes (the backend refuses them; nothing here is shared).
     Notes      session notes per student (topic, notes, follow-up date); the author or the principal edits them
     Referrals  students the discipline office or a class teacher referred (name and type only)
   Backend: /api/care/counselling/* (routes/care.js, services/care/counselling.js).
========================================================================= */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { HeartHandshake, Lock, Plus, Save, ArrowLeft, Pencil, Trash2, Search, RefreshCw, Inbox, CheckCircle2, NotebookPen } from "lucide-react";
import API from "../../api";
import { getStoredUser } from "../../permissions";
import { Screen, PageHeader, Toast, ConfirmProvider, useConfirm, Panel, Button, Badge, Skeleton, EmptyState, MetricStrip, Tabs } from "../../components/dashboard/DashboardKit";
import CareStudentPicker from "../../components/care/CareStudentPicker";
import { TOPICS, todayKe, fmtDay, CARE_CSS } from "../../components/care/careOptions";

const errText = (e, fallback) => e?.response?.data?.message || fallback;

function NoteForm({ note, preset, notify, onDone, onCancel }) {
  const [student, setStudent] = useState(note ? { id: note.student_id, name: note.student_name, admissionNo: note.admissionNo, studentClass: note.class_name } : preset?.student || null);
  const [f, setF] = useState({
    session_date: note?.session_date || todayKe(), topic: note?.topic || (preset ? "behaviour" : ""), notes: note?.notes || "", follow_up: note?.follow_up || "",
  });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const ready = student && f.topic && f.notes.trim().length >= 5;

  const save = async () => {
    setBusy(true);
    try {
      const body = { ...f, student_id: student.id, incident_id: preset?.incident_id || undefined };
      const r = note ? await API.put(`/care/counselling/notes/${note.id}`, body) : await API.post("/care/counselling/notes", body);
      notify(r.data?.message || "Saved.");
      onDone();
    } catch (e) {
      notify(errText(e, "Could not save the note."), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title={note ? "Edit note" : "New session note"} Icon={NotebookPen} desc={preset ? `From a referral: ${preset.reason}` : "Private to you and the principal."}
      actions={<><Button Icon={ArrowLeft} onClick={onCancel} disabled={busy}>Back</Button><Button variant="primary" Icon={Save} onClick={save} loading={busy} disabled={busy || !ready}>Save note</Button></>}>
      <div className="care-grid">
        <div className="care-wide">{note ? <div className="dc-field"><span className="dc-field-label">Student</span><b>{note.student_name}</b></div> : <CareStudentPicker value={student} onChange={setStudent} />}</div>
        <label className="dc-field" htmlFor="cn-date"><span className="dc-field-label">Session date</span>
          <input id="cn-date" type="date" className="dc-input" value={f.session_date} max={todayKe()} onChange={set("session_date")} /></label>
        <label className="dc-field" htmlFor="cn-topic"><span className="dc-field-label">Topic</span>
          <select id="cn-topic" className="dc-input" value={f.topic} onChange={set("topic")}>
            <option value="">Choose…</option>{TOPICS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select></label>
        <label className="dc-field" htmlFor="cn-follow"><span className="dc-field-label">Follow-up on (optional)</span>
          <input id="cn-follow" type="date" className="dc-input" value={f.follow_up} min={todayKe()} onChange={set("follow_up")} /></label>
        <label className="dc-field care-wide" htmlFor="cn-notes"><span className="dc-field-label">Notes</span>
          <textarea id="cn-notes" className="dc-input" rows={8} value={f.notes} onChange={set("notes")} maxLength={4000} /></label>
      </div>
    </Panel>
  );
}

function Notes({ notify, isAdmin, preset, clearPreset }) {
  const confirm = useConfirm();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState("");
  const [tick, setTick] = useState(0);
  const [q, setQ] = useState("");
  const [topic, setTopic] = useState("");
  const [editing, setEditing] = useState(preset ? "new" : null);

  useEffect(() => {
    let alive = true;
    API.get("/care/counselling/notes", { params: { topic: topic || undefined }, noCache: true })
      .then((r) => { if (alive) { setData(r.data); setFailed(""); } })
      .catch((e) => { if (alive) setFailed(errText(e, "Could not load the notes.")); });
    return () => { alive = false; };
  }, [tick, topic]);
  const reload = () => setTick((n) => n + 1);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    const all = data?.rows || [];
    return term ? all.filter((r) => `${r.student_name} ${r.admissionNo}`.toLowerCase().includes(term)) : all;
  }, [data, q]);

  const remove = async (n) => {
    if (!(await confirm(`Delete this note about ${n.student_name}? It cannot be brought back.`, { confirmLabel: "Delete", danger: true }))) return;
    try { const r = await API.delete(`/care/counselling/notes/${n.id}`); notify(r.data?.message || "Deleted."); reload(); } catch (e) { notify(errText(e, "Could not delete."), "error"); }
  };

  if (editing) {
    const note = editing === "new" ? null : editing;
    return <NoteForm note={note} preset={note ? null : preset} notify={notify} onCancel={() => { setEditing(null); clearPreset(); }} onDone={() => { setEditing(null); clearPreset(); reload(); }} />;
  }
  const c = data?.counts || {};
  const today = todayKe();
  return (
    <>
      <MetricStrip loading={!data} items={[
        { label: "Sessions (30 days)", value: c.sessions_30d || 0, foot: "Notes written" },
        { label: "Students seen", value: c.students || 0, foot: "All time" },
        { label: "Follow-ups this week", value: c.follow_ups_due || 0, foot: "Next 7 days" },
      ]} />
      <Panel title="Session notes" Icon={NotebookPen} actions={<><Button size="sm" Icon={RefreshCw} onClick={reload}>Refresh</Button><Button size="sm" variant="primary" Icon={Plus} onClick={() => setEditing("new")}>New note</Button></>}>
        <div className="tc-toolbar">
          <div className="dc-input-wrap" style={{ flex: "0 1 300px" }}><Search size={15} />
            <input className="dc-input" placeholder="Search by name or admission number" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search notes" /></div>
          <select className="dc-input" style={{ width: "auto" }} value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Topic">
            <option value="">All topics</option>{TOPICS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        {failed && !data ? <EmptyState title="Could not load" hint={failed}><Button Icon={RefreshCw} onClick={reload}>Try again</Button></EmptyState>
          : !data ? <Skeleton h={120} />
            : shown.length === 0 ? <EmptyState Icon={NotebookPen} title="No notes yet" hint="Notes you write after a session appear here. Only you and the principal can read them." />
              : (
                <div className="dc-table-wrap"><table className="dc-table" aria-label="Counselling notes">
                  <thead><tr><th>Date</th><th>Student</th><th>Topic</th><th>Notes</th><th>Follow-up</th><th>By</th><th aria-label="Actions" /></tr></thead>
                  <tbody>{shown.map((n) => (
                    <tr key={n.id}>
                      <td>{fmtDay(n.session_date)}</td>
                      <td style={{ fontWeight: 600 }}>{n.student_name}<div className="dc-muted" style={{ fontSize: 12, fontWeight: 400 }}>{[n.admissionNo, n.class_name].filter(Boolean).join(" · ")}</div></td>
                      <td>{n.topic_label}</td>
                      <td className="care-text">{n.notes}</td>
                      <td>{n.follow_up ? <Badge tone={n.follow_up < today ? undefined : n.follow_up === today ? "warning" : "info"}>{fmtDay(n.follow_up)}</Badge> : "—"}</td>
                      <td>{n.author || "—"}</td>
                      <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                        {(n.mine || isAdmin) && <Button size="sm" Icon={Pencil} onClick={() => setEditing(n)}>Edit</Button>}
                        {(n.mine || isAdmin) && <Button size="sm" variant="ghost" Icon={Trash2} onClick={() => remove(n)} aria-label="Delete note" />}
                      </td>
                    </tr>
                  ))}</tbody>
                </table></div>
              )}
      </Panel>
    </>
  );
}

function Referrals({ notify, onStart }) {
  const [data, setData] = useState(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    API.get("/care/counselling/referrals", { noCache: true }).then((r) => { if (alive) setData(r.data); }).catch(() => { if (alive) setData({ rows: [], waiting: 0 }); });
    return () => { alive = false; };
  }, [tick]);
  const seen = async (r) => {
    try { const x = await API.put(`/care/counselling/referrals/${r.id}/seen`); notify(x.data?.message || "Marked as seen."); setTick((n) => n + 1); } catch (e) { notify(errText(e, "Could not update."), "error"); }
  };
  return (
    <Panel title="Referrals" Icon={Inbox} desc="Students the discipline office or a class teacher asked you to see. Writing a note from here marks the referral as seen.">
      {!data ? <Skeleton h={100} />
        : data.rows.length === 0 ? <EmptyState Icon={CheckCircle2} title="No referrals" hint="When a discipline case is referred to the counsellor it appears here." />
          : (
            <div className="dc-table-wrap"><table className="dc-table" aria-label="Referrals">
              <thead><tr><th>Date</th><th>Student</th><th>Class</th><th>Reason</th><th>Status</th><th aria-label="Actions" /></tr></thead>
              <tbody>{data.rows.map((r) => (
                <tr key={r.id}>
                  <td>{fmtDay(r.incident_date)}</td>
                  <td style={{ fontWeight: 600 }}>{r.student_name}<div className="dc-muted" style={{ fontSize: 12, fontWeight: 400 }}>{r.admissionNo}</div></td>
                  <td>{r.class_name || "—"}</td>
                  <td>{r.category}{r.action ? ` · ${r.action}` : ""}</td>
                  <td>{r.seen_at ? <Badge tone="success">Seen{r.seen_by ? ` by ${r.seen_by}` : ""}</Badge> : <Badge tone="warning">Waiting</Badge>}</td>
                  <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    <Button size="sm" Icon={NotebookPen} onClick={() => onStart(r)}>Write a note</Button>
                    {!r.seen_at && <Button size="sm" variant="ghost" onClick={() => seen(r)}>Mark seen</Button>}
                  </td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
    </Panel>
  );
}

function CounsellingPage() {
  const [toast, setToast] = useState(null);
  const notify = useCallback((msg, type = "success") => setToast({ msg, type, id: Date.now() }), []);
  const isAdmin = String(getStoredUser()?.role || "").toLowerCase() === "admin";
  const [tab, setTab] = useState("notes");
  const [preset, setPreset] = useState(null);
  const [waiting, setWaiting] = useState(0);
  useEffect(() => {
    let alive = true;
    API.get("/care/counselling/referrals", { noCache: true, background: true }).then((r) => { if (alive) setWaiting(r.data?.waiting || 0); }).catch(() => {});
    return () => { alive = false; };
  }, [tab]);
  const start = (r) => {
    setPreset({ incident_id: r.id, student: { id: r.student_id, name: r.student_name, admissionNo: r.admissionNo, studentClass: r.class_name }, reason: `${r.category} on ${fmtDay(r.incident_date)}` });
    setTab("notes");
  };
  return (
    <Screen>
      <style>{CARE_CSS}</style>
      <PageHeader title="Counselling" Icon={HeartHandshake} desc="Private session notes and referrals from discipline." />
      <Toast toast={toast} />
      <div className="dc-alert"><Lock size={15} /><span><b>Private.</b> Only the principal and staff given the Counselling page can open these notes. Teachers and parents never see them.</span></div>
      <div style={{ margin: "16px 0" }}>
        <Tabs value={tab} onChange={setTab} tabs={[{ key: "notes", label: "Notes", Icon: NotebookPen }, { key: "referrals", label: "Referrals", Icon: Inbox, count: waiting || undefined }]} />
      </div>
      <div style={{ display: "grid", gap: 16 }}>
        {tab === "notes" ? <Notes key={preset ? `p${preset.incident_id}` : "n"} notify={notify} isAdmin={isAdmin} preset={preset} clearPreset={() => setPreset(null)} /> : <Referrals notify={notify} onStart={start} />}
      </div>
    </Screen>
  );
}

export default function Counselling() {
  return <ConfirmProvider><CounsellingPage /></ConfirmProvider>;
}
