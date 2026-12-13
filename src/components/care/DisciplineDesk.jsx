import React, { useEffect, useMemo, useState } from "react";
import { Search, Plus, Gavel, RefreshCw, Save, ArrowLeft, Trash2, ShieldAlert, MessageSquareText, ClipboardCheck, Info } from "lucide-react";
import API from "../../api";
import { Panel, Button, Badge, Skeleton, EmptyState, MetricStrip, Tabs, useConfirm } from "../dashboard/DashboardKit";
import ExportButtons from "../ExportButtons";
import CareStudentPicker from "./CareStudentPicker";
import { CATEGORIES, ACTIONS, ACTION_TONE, MAX_SUSPENSION_DAYS, todayKe, addDays, fmtDay, CARE_CSS } from "./careOptions";

/* Update 91: discipline. Used by the admin page (office = everything) and the teacher portal (teacher = record
   incidents for their own class and see what the office decided; the office decides the action).
   Backend: /api/care/incidents*, /api/care/conduct, /api/care/classes (backend/routes/care.js). */

const errText = (e, fallback) => e?.response?.data?.message || fallback;

function NewIncident({ teacher, invigilator = false, notify, onDone, onCancel }) {
  const [student, setStudent] = useState(null);
  const [f, setF] = useState({ category: "", incident_date: todayKe(), description: "", place: "", witnesses: "", refer_counsellor: false });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const ready = student && f.category && f.description.trim().length >= 10;

  const save = async () => {
    setBusy(true);
    try {
      const r = await API.post("/care/incidents", { ...f, student_id: student.id });
      notify(r.data?.message || "Incident recorded.");
      onDone(r.data?.id || null);
    } catch (e) {
      notify(errText(e, "Could not record the incident."), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title="Record an incident" Icon={Plus}
      desc={teacher
        ? (invigilator ? "You are invigilating, so you can pick any student. The discipline office decides the action and you will see it here." : "For a student in your class. The discipline office decides the action and you will see it here.")
        : "Record what happened first. Then decide the action."}
      actions={<><Button Icon={ArrowLeft} onClick={onCancel} disabled={busy}>Back</Button><Button variant="primary" Icon={Save} onClick={save} loading={busy} disabled={busy || !ready}>Record incident</Button></>}>
      <div className="care-grid">
        <div className="care-wide"><CareStudentPicker value={student} onChange={setStudent} /></div>
        <label className="dc-field" htmlFor="di-cat"><span className="dc-field-label">What happened</span>
          <select id="di-cat" className="dc-input" value={f.category} onChange={set("category")}>
            <option value="">Choose…</option>
            {CATEGORIES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <label className="dc-field" htmlFor="di-date"><span className="dc-field-label">Date</span>
          <input id="di-date" type="date" className="dc-input" value={f.incident_date} max={todayKe()} onChange={set("incident_date")} />
        </label>
        <label className="dc-field" htmlFor="di-place"><span className="dc-field-label">Where (optional)</span>
          <input id="di-place" className="dc-input" value={f.place} onChange={set("place")} placeholder="e.g. Dining hall" maxLength={100} />
        </label>
        <label className="dc-field care-wide" htmlFor="di-desc"><span className="dc-field-label">Description</span>
          <textarea id="di-desc" className="dc-input" rows={4} value={f.description} onChange={set("description")} maxLength={1000} placeholder="What happened, in a few sentences" />
        </label>
        <label className="dc-field care-wide" htmlFor="di-wit"><span className="dc-field-label">Witnesses (optional)</span>
          <input id="di-wit" className="dc-input" value={f.witnesses} onChange={set("witnesses")} maxLength={300} />
        </label>
        <label className="care-check care-wide"><input type="checkbox" checked={f.refer_counsellor} onChange={set("refer_counsellor")} /> Refer to the counsellor (they get a notification; they never see more than the student's name)</label>
      </div>
    </Panel>
  );
}

function ActionForm({ row, notify, onSaved }) {
  const [f, setF] = useState(() => ({
    action: row.action || "", action_detail: row.action_detail || "", suspend_from: row.suspend_from || todayKe(),
    return_on: row.return_on || addDays(todayKe(), 7), send_home: true, share_parent: row.share_parent, sms_parent: false,
    parent_text: row.parent_text || "", refer_counsellor: row.refer_counsellor,
  }));
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const heavy = f.action === "suspension" || f.action === "expulsion";
  const already = !!row.leave_out_id;

  const save = async () => {
    setBusy(true);
    try {
      const r = await API.put(`/care/incidents/${row.id}/action`, f);
      notify(r.data?.message || "Action saved.");
      onSaved();
    } catch (e) {
      notify(errText(e, "Could not save the action."), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title={row.action ? "Change the action" : "Decide the action"} Icon={Gavel}
      actions={<Button variant="primary" Icon={Save} onClick={save} loading={busy} disabled={busy || !f.action}>Save action</Button>}>
      <div className="care-choices" role="group" aria-label="Action">
        {ACTIONS.map(([k, l]) => <button key={k} type="button" className="care-choice" aria-pressed={f.action === k} onClick={() => set("action", k)}>{l}</button>)}
      </div>
      <div className="care-grid" style={{ marginTop: 12 }}>
        {f.action === "suspension" && (
          <>
            <label className="dc-field" htmlFor="da-from"><span className="dc-field-label">First day of suspension</span>
              <input id="da-from" type="date" className="dc-input" value={f.suspend_from} onChange={(e) => set("suspend_from", e.target.value)} />
            </label>
            <label className="dc-field" htmlFor="da-ret"><span className="dc-field-label">May come back on</span>
              <input id="da-ret" type="date" className="dc-input" value={f.return_on} min={addDays(f.suspend_from || todayKe(), 1)} max={addDays(f.suspend_from || todayKe(), MAX_SUSPENSION_DAYS)} onChange={(e) => set("return_on", e.target.value)} />
            </label>
          </>
        )}
        {f.action && f.action !== "none" && (
          <label className="dc-field care-wide" htmlFor="da-detail"><span className="dc-field-label">{f.action === "punishment" ? "The punishment" : "Details (optional)"}</span>
            <input id="da-detail" className="dc-input" value={f.action_detail} onChange={(e) => set("action_detail", e.target.value)} maxLength={500}
              placeholder={f.action === "punishment" ? "e.g. 3 days of manual work after classes" : f.action === "suspension" ? "e.g. Come back with a parent" : ""} />
          </label>
        )}
        {heavy && !already && (
          <label className="care-check care-wide"><input type="checkbox" checked={f.send_home} onChange={(e) => set("send_home", e.target.checked)} />
            Send the student home now. This makes a leave-out with a gate code{f.action === "suspension" ? `, and the gate is warned if they come back before ${fmtDay(f.return_on)}` : ", and the gate is warned if they come back"}.</label>
        )}
        {heavy && already && <div className="care-wide dc-muted" style={{ fontSize: 13 }}>This incident already sent the student home (leave-out #{row.leave_out_id}). Saving does not make another one.</div>}
        <label className="care-check care-wide"><input type="checkbox" checked={heavy || f.share_parent} disabled={heavy} onChange={(e) => set("share_parent", e.target.checked)} />
          Share with parent (shows in the parent portal){heavy ? ". Suspensions and expulsions are always shared." : ""}</label>
        {(heavy || f.share_parent) && (
          <label className="dc-field care-wide" htmlFor="da-ptext"><span className="dc-field-label">Note for the parent (optional)</span>
            <input id="da-ptext" className="dc-input" value={f.parent_text} onChange={(e) => set("parent_text", e.target.value)} maxLength={500} placeholder="e.g. Please come with him on the return date." />
          </label>
        )}
        <label className="care-check care-wide"><input type="checkbox" checked={f.sms_parent} onChange={(e) => set("sms_parent", e.target.checked)} /> Send an SMS to the parents now {row.parent_sms_at ? `(already sent ${row.parent_sms_count || 1} time${(row.parent_sms_count || 1) === 1 ? "" : "s"})` : ""}</label>
        <label className="care-check care-wide"><input type="checkbox" checked={f.refer_counsellor} onChange={(e) => set("refer_counsellor", e.target.checked)} /> Refer to the counsellor</label>
      </div>
    </Panel>
  );
}

function IncidentView({ id, teacher, isAdmin, notify, onBack }) {
  const [row, setRow] = useState(null);
  const [failed, setFailed] = useState("");
  const [tick, setTick] = useState(0);
  const confirm = useConfirm();

  useEffect(() => {
    let alive = true;
    API.get(`/care/incidents/${id}`, { noCache: true })
      .then((r) => { if (alive) setRow(r.data?.incident || null); })
      .catch((e) => { if (alive) setFailed(errText(e, "Could not load the incident.")); });
    return () => { alive = false; };
  }, [id, tick]);

  const remove = async () => {
    if (!(await confirm("Delete this incident? It is removed from the student's record and the report-card conduct.", { confirmLabel: "Delete", danger: true }))) return;
    try {
      const r = await API.delete(`/care/incidents/${id}`);
      notify(r.data?.message || "Deleted.");
      onBack(true);
    } catch (e) {
      notify(errText(e, "Could not delete."), "error");
    }
  };

  if (failed) return <Panel title="Incident" Icon={ShieldAlert}><EmptyState title="Could not load" hint={failed}><Button Icon={ArrowLeft} onClick={() => onBack(false)}>Back</Button></EmptyState></Panel>;
  if (!row) return <Panel title="Incident" Icon={ShieldAlert}><Skeleton h={160} /></Panel>;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Panel title={`${row.student_name} · ${row.category_label}`} Icon={ShieldAlert}
        desc={`${row.admissionNo || ""} · ${row.class_name || ""} · ${fmtDay(row.incident_date)}`}
        actions={<><Button Icon={ArrowLeft} onClick={() => onBack(false)}>Back to the list</Button>{isAdmin && <Button variant="danger" Icon={Trash2} onClick={remove}>Delete</Button>}</>}>
        <dl className="care-dl">
          <dt>Description</dt><dd>{row.description}</dd>
          {row.place && <><dt>Where</dt><dd>{row.place}</dd></>}
          {row.witnesses && <><dt>Witnesses</dt><dd>{row.witnesses}</dd></>}
          <dt>Recorded by</dt><dd>{row.reported_by || "—"}{row.reported_by_teacher ? " (teacher)" : ""}</dd>
          <dt>Action</dt><dd>{row.action ? <><Badge tone={ACTION_TONE[row.action]}>{row.action_label}</Badge>{row.action_detail ? ` ${row.action_detail}` : ""}</> : <Badge>Waiting for the office</Badge>}</dd>
          {row.action === "suspension" && <><dt>Suspended</dt><dd>{fmtDay(row.suspend_from)} → back on {fmtDay(row.return_on)}</dd></>}
          {row.handled_by && <><dt>Decided by</dt><dd>{row.handled_by}</dd></>}
          <dt>Parent</dt><dd>{row.share_parent ? "Shared in the parent portal" : "Not shared"}{row.parent_sms_at ? ` · SMS sent ${row.parent_sms_count} time${row.parent_sms_count === 1 ? "" : "s"}` : ""}</dd>
          {row.refer_counsellor && <><dt>Counsellor</dt><dd>{row.referral_seen_at ? "Referred · seen by the counsellor" : "Referred · not seen yet"}</dd></>}
        </dl>
      </Panel>
      {!teacher && <ActionForm key={`${row.id}-${row.action}-${row.handled_at}`} row={row} notify={notify} onSaved={() => setTick((n) => n + 1)} />}
    </div>
  );
}

function ConductSummary({ classes, notify }) {
  const [cls, setCls] = useState("");
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [students, setStudents] = useState([]);

  useEffect(() => {
    if (!cls) return undefined;
    let alive = true;
    Promise.all([API.get("/care/conduct", { params: { class: cls }, noCache: true }), API.get("/care/students", { params: { class: cls }, noCache: true })])
      .then(([c, s]) => { if (alive) { setData(c.data); setStudents(s.data?.rows || []); } })
      .catch((e) => { if (alive) notify(errText(e, "Could not load the conduct summary."), "error"); })
      .finally(() => { if (alive) setBusy(false); });
    return () => { alive = false; };
  }, [cls, notify]);

  const rows = useMemo(() => students.map((s) => ({ ...s, c: data?.rows?.[s.id] || null })), [students, data]);
  return (
    <Panel title="Conduct for report cards" Icon={ClipboardCheck} desc="One line per student for this term, ready for the class teacher's remark.">
      <div className="tc-toolbar">
        <select className="dc-input" style={{ width: "auto", minWidth: 200 }} value={cls} onChange={(e) => { setBusy(true); setData(null); setCls(e.target.value); }} aria-label="Class">
          <option value="">Choose a class…</option>
          {classes.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        {data && <span className="dc-muted" style={{ fontSize: 13 }}>{fmtDay(data.from)} to {fmtDay(data.to)}</span>}
        {data && <ExportButtons title={`Conduct ${cls}`} head={["Student", "Adm. no.", "Cases", "Conduct"]} rows={rows.map((r) => [r.name, r.admissionNo || "", r.c ? r.c.cases : 0, r.c ? r.c.text : data.none_text])} />}
      </div>
      {!cls ? <EmptyState title="Choose a class" hint="The summary counts this term's discipline cases (warnings, punishments, suspensions)." />
        : busy || !data ? <Skeleton h={120} />
          : rows.length === 0 ? <EmptyState title="No students in this class" />
            : (
              <div className="dc-table-wrap"><table className="dc-table" aria-label="Conduct summary">
                <thead><tr><th>Student</th><th>Adm. no.</th><th>Cases</th><th>Conduct</th></tr></thead>
                <tbody>{rows.map((r) => (
                  <tr key={r.id}><td style={{ fontWeight: 600 }}>{r.name}</td><td>{r.admissionNo || "—"}</td>
                    <td>{r.c ? <Badge tone={r.c.suspensions || r.c.expulsions ? "danger" : "warning"}>{r.c.cases}</Badge> : 0}</td>
                    <td className="care-text">{r.c ? r.c.text : data.none_text}</td></tr>
                ))}</tbody>
              </table></div>
            )}
    </Panel>
  );
}

/* update 92: invigilator = a teacher on invigilation duty: records cases for any student and sees the ones they
   recorded (plus their own class's when they are also a class teacher). No conduct tab without a class. */
export default function DisciplineDesk({ teacher = false, invigilator = false, isAdmin = false, notify }) {
  const [tab, setTab] = useState("cases");
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState("");
  const [tick, setTick] = useState(0);
  const [classes, setClasses] = useState([]);
  const [status, setStatus] = useState("");
  const [cls, setCls] = useState("");
  const [q, setQ] = useState("");
  const [view, setView] = useState(null); // null | "new" | incident id

  useEffect(() => {
    let alive = true;
    API.get("/care/classes", { noCache: true }).then((r) => { if (alive) setClasses(r.data?.rows || []); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    let alive = true;
    API.get("/care/incidents", { params: { status: status || undefined, class: cls || undefined }, noCache: true })
      .then((r) => { if (alive) { setData(r.data); setFailed(""); } })
      .catch((e) => { if (alive) setFailed(errText(e, "Could not load the incidents.")); });
    return () => { alive = false; };
  }, [tick, status, cls]);
  const reload = () => setTick((n) => n + 1);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    const all = data?.rows || [];
    if (!term) return all;
    return all.filter((r) => `${r.student_name} ${r.admissionNo} ${r.category_label} ${r.description}`.toLowerCase().includes(term));
  }, [data, q]);

  if (view === "new") return <><style>{CARE_CSS}</style><NewIncident teacher={teacher} invigilator={invigilator} notify={notify} onCancel={() => setView(null)} onDone={(id) => { reload(); setView(id || null); }} /></>;
  if (view) return <><style>{CARE_CSS}</style><IncidentView id={view} teacher={teacher} isAdmin={isAdmin} notify={notify} onBack={(changed) => { setView(null); if (changed) reload(); }} /></>;

  const c = data?.counts || {};
  const list = (
    <Panel title={teacher ? (classes.length ? "My class's incidents" : "Incidents I recorded") : "Discipline cases"} Icon={ShieldAlert}
      desc={teacher
        ? [classes.length ? `Your class${classes.length === 1 ? "" : "es"}: ${classes.join(", ")}.` : "", invigilator ? "You are invigilating: you can record a case for any student." : ""].filter(Boolean).join(" ") || "Your class: none"
        : "Open cases first. Press a case to decide the action."}
      actions={<><Button size="sm" Icon={RefreshCw} onClick={reload}>Refresh</Button><Button size="sm" variant="primary" Icon={Plus} onClick={() => setView("new")}>Record incident</Button></>}>
      {!teacher && <MetricStrip loading={!data} items={[
        { label: "Waiting for action", value: c.open || 0, foot: "Decide the action" },
        { label: "This month", value: c.this_month || 0, foot: "Incidents recorded" },
        { label: "Suspended now", value: c.suspended_now || 0, foot: "Away until their return date" },
      ]} />}
      <div className="tc-toolbar" style={{ marginTop: 12 }}>
        <div className="dc-input-wrap" style={{ flex: "0 1 300px" }}><Search size={15} />
          <input className="dc-input" placeholder="Search name, type or words" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search incidents" /></div>
        <select className="dc-input" style={{ width: "auto" }} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">All cases</option><option value="open">Waiting for action</option><option value="closed">Decided</option>
        </select>
        {classes.length > 1 && (
          <select className="dc-input" style={{ width: "auto", minWidth: 150 }} value={cls} onChange={(e) => setCls(e.target.value)} aria-label="Class">
            <option value="">All classes</option>{classes.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        )}
        {data && shown.length > 0 && <ExportButtons title="Discipline cases" head={["Date", "Student", "Adm. no.", "Class", "Type", "Action", "Decided by"]}
          rows={shown.map((r) => [r.incident_date, r.student_name, r.admissionNo || "", r.class_name || "", r.category_label, r.action_label || "Waiting", r.handled_by || ""])} />}
      </div>
      {failed && !data ? <EmptyState title="Could not load" hint={failed}><Button Icon={RefreshCw} onClick={reload}>Try again</Button></EmptyState>
        : !data ? <div style={{ display: "grid", gap: 8 }}>{[0, 1, 2].map((i) => <Skeleton key={i} h={38} />)}</div>
          : shown.length === 0 ? <EmptyState Icon={ShieldAlert} title="No incidents" hint={teacher ? (invigilator && !classes.length ? "Cases you record appear here." : "Incidents you record for your class appear here.") : "Recorded incidents appear here, open ones first."} />
            : (
              <div className="dc-table-wrap"><table className="dc-table" aria-label="Discipline incidents">
                <thead><tr><th>Date</th><th>Student</th><th>Class</th><th>Type</th><th>What happened</th><th>Action</th><th aria-label="Open" /></tr></thead>
                <tbody>{shown.map((r) => (
                  <tr key={r.id}>
                    <td>{fmtDay(r.incident_date)}</td>
                    <td style={{ fontWeight: 600 }}>{r.student_name}<div className="dc-muted" style={{ fontSize: 12, fontWeight: 400 }}>{r.admissionNo}</div></td>
                    <td>{r.class_name || "—"}</td>
                    <td>{r.category_label}</td>
                    <td className="care-text">{r.description.length > 110 ? `${r.description.slice(0, 110)}…` : r.description}</td>
                    <td>{r.action ? <Badge tone={ACTION_TONE[r.action]}>{r.action_label}</Badge> : <Badge>Waiting</Badge>}
                      {r.action === "suspension" && r.return_on && <div className="dc-muted" style={{ fontSize: 12 }}>back {fmtDay(r.return_on)}</div>}</td>
                    <td style={{ textAlign: "right" }}><Button size="sm" Icon={teacher || r.action ? MessageSquareText : Gavel} onClick={() => setView(r.id)}>{teacher || r.action ? "View" : "Decide"}</Button></td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
      {teacher && <div className="dc-alert" style={{ marginTop: 12 }}><Info size={15} /><span>You record what happened. The discipline office decides the action, tells the parents and can send the student home.</span></div>}
    </Panel>
  );

  return (
    <>
      <style>{CARE_CSS}</style>
      {teacher && !classes.length ? list : (
        <>
          <Tabs value={tab} onChange={setTab} tabs={[{ key: "cases", label: "Cases" }, { key: "conduct", label: "Conduct for report cards" }]} />
          <div style={{ marginTop: 14 }}>{tab === "cases" ? list : <ConductSummary classes={classes} notify={notify} />}</div>
        </>
      )}
    </>
  );
}
