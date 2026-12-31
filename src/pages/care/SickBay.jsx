/* =========================================================================
   SICK BAY (update 91) — /sick-bay, page key "Sick bay" (a nurse or office account; no teachers).
     Visits   today's visits (or any day): complaint, temperature, treatment, outcome. Resting students stay at
              the top until discharged. "Sent home" and "Taken to hospital" make an emergency leave-out (gate
              code), tell the Leave-out office and always SMS the parents.
     Health   students with allergies, conditions, special needs or regular medicine; edit one record
              (the same fields as the admission form). Allergies show on the kitchen meal scan.
   Backend: /api/care/sickbay/*, /api/care/health* (routes/care.js, services/care/sickbay.js).
========================================================================= */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Stethoscope, Plus, Save, ArrowLeft, RefreshCw, Search, HeartPulse, Pencil, AlertTriangle, LogOut, BedDouble, Siren, UserPlus, UserMinus } from "lucide-react";
import API from "../../api";
import { Screen, PageHeader, Toast, Panel, Button, Badge, Skeleton, EmptyState, MetricStrip, Tabs } from "../../components/dashboard/DashboardKit";
import ExportButtons from "../../components/ExportButtons";
import CareStudentPicker from "../../components/care/CareStudentPicker";
import { OUTCOMES, OUTCOME_TONE, BLOOD, todayKe, fmtDay, fmtTime, CARE_CSS } from "../../components/care/careOptions";

const errText = (e, fallback) => e?.response?.data?.message || fallback;
const HEALTH = [["allergies", "Allergies"], ["medical_conditions", "Medical conditions"], ["regular_medication", "Regular medicine"], ["special_needs", "Special needs"]];

function HealthNote({ health }) {
  if (!health) return null;
  const items = HEALTH.filter(([k]) => health[k]).map(([k, l]) => [l, health[k]]);
  if (health.blood_group) items.push(["Blood group", health.blood_group]);
  if (!items.length) return <div className="dc-muted" style={{ fontSize: 13 }}>Nothing on the health record.</div>;
  return (
    <div className="care-alert-health" role="note">
      <AlertTriangle size={16} />
      <dl className="care-dl">{items.map(([l, v]) => <React.Fragment key={l}><dt>{l}</dt><dd>{v}</dd></React.Fragment>)}</dl>
    </div>
  );
}

function AwayFields({ f, set }) {
  return (
    <>
      {f.outcome === "hospital" && (
        <label className="dc-field" htmlFor="sb-hosp"><span className="dc-field-label">Hospital or clinic</span>
          <input id="sb-hosp" className="dc-input" value={f.hospital} onChange={(e) => set("hospital", e.target.value)} maxLength={150} placeholder="e.g. JOOTRH Kisumu" /></label>
      )}
      {(f.outcome === "sent_home" || f.outcome === "hospital") && (
        <label className="dc-field" htmlFor="sb-days"><span className="dc-field-label">{f.outcome === "sent_home" ? "Days at home" : "Days away (0 = until discharged)"}</span>
          <input id="sb-days" type="number" className="dc-input" min={f.outcome === "sent_home" ? 1 : 0} max={30} value={f.days_away} onChange={(e) => set("days_away", e.target.value)} /></label>
      )}
      {(f.outcome === "sent_home" || f.outcome === "hospital") && (
        <div className="care-wide dc-muted" style={{ fontSize: 13 }}>
          This makes an emergency leave-out with a gate code, tells the Leave-out office and sends the parents an SMS.
        </div>
      )}
    </>
  );
}

function NewVisit({ notify, onDone, onCancel }) {
  const [student, setStudent] = useState(null);
  const [health, setHealth] = useState(null);
  const [f, setF] = useState({ complaint: "", temperature: "", findings: "", treatment: "", outcome: "", hospital: "", days_away: "", share_parent: false, sms_parent: false });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  useEffect(() => {
    if (!student) return undefined;
    let alive = true;
    API.get(`/care/health/${student.id}`, { noCache: true }).then((r) => { if (alive) setHealth(r.data?.health || {}); }).catch(() => { if (alive) setHealth({}); });
    return () => { alive = false; };
  }, [student]);

  const away = f.outcome === "sent_home" || f.outcome === "hospital";
  const ready = student && f.complaint.trim().length >= 3 && f.outcome && (f.outcome !== "hospital" || f.hospital.trim());
  const save = async () => {
    setBusy(true);
    try {
      const r = await API.post("/care/sickbay/visits", { ...f, student_id: student.id });
      notify(`${r.data?.message || "Visit saved."}${r.data?.gate_code ? ` Gate code ${r.data.gate_code}.` : ""}`);
      onDone();
    } catch (e) {
      notify(errText(e, "Could not save the visit."), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title="New sick bay visit" Icon={Plus}
      actions={<><Button Icon={ArrowLeft} onClick={onCancel} disabled={busy}>Back</Button><Button variant="primary" Icon={Save} onClick={save} loading={busy} disabled={busy || !ready}>Save visit</Button></>}>
      <div className="care-grid">
        <div className="care-wide"><CareStudentPicker value={student} onChange={(s) => { setStudent(s); setHealth(null); }} /></div>
        {student && <div className="care-wide">{health ? <HealthNote health={health} /> : <Skeleton h={40} />}</div>}
        <label className="dc-field care-wide" htmlFor="sb-comp"><span className="dc-field-label">Complaint</span>
          <input id="sb-comp" className="dc-input" value={f.complaint} onChange={(e) => set("complaint", e.target.value)} maxLength={300} placeholder="e.g. Headache and fever" /></label>
        <label className="dc-field" htmlFor="sb-temp"><span className="dc-field-label">Temperature °C (optional)</span>
          <input id="sb-temp" type="number" step="0.1" min={30} max={45} className="dc-input" value={f.temperature} onChange={(e) => set("temperature", e.target.value)} /></label>
        <label className="dc-field" htmlFor="sb-find"><span className="dc-field-label">Findings (optional)</span>
          <input id="sb-find" className="dc-input" value={f.findings} onChange={(e) => set("findings", e.target.value)} maxLength={300} /></label>
        <label className="dc-field care-wide" htmlFor="sb-treat"><span className="dc-field-label">Treatment given (optional)</span>
          <textarea id="sb-treat" className="dc-input" rows={2} value={f.treatment} onChange={(e) => set("treatment", e.target.value)} maxLength={500} placeholder="e.g. Paracetamol 500 mg" /></label>
        <div className="care-wide">
          <span className="dc-field-label">What happens next</span>
          <div className="care-choices" role="group" aria-label="Outcome" style={{ marginTop: 6 }}>
            {OUTCOMES.map(([k, l]) => <button key={k} type="button" className="care-choice" aria-pressed={f.outcome === k} onClick={() => set("outcome", k)}>{l}</button>)}
          </div>
        </div>
        <AwayFields f={f} set={set} />
        {f.outcome && !away && (
          <>
            <label className="care-check care-wide"><input type="checkbox" checked={f.share_parent} onChange={(e) => set("share_parent", e.target.checked)} /> Share with parent (shows in the parent portal)</label>
            <label className="care-check care-wide"><input type="checkbox" checked={f.sms_parent} onChange={(e) => set("sms_parent", e.target.checked)} /> Send the parents an SMS</label>
          </>
        )}
      </div>
    </Panel>
  );
}

function Discharge({ visit, notify, onDone, onCancel }) {
  const [f, setF] = useState({ to: "back_to_class", hospital: "", days_away: "", note: "" });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const save = async () => {
    setBusy(true);
    try {
      const r = await API.put(`/care/sickbay/visits/${visit.id}/discharge`, { ...f, outcome: f.to });
      notify(`${r.data?.message || "Done."}${r.data?.gate_code ? ` Gate code ${r.data.gate_code}.` : ""}`);
      onDone();
    } catch (e) {
      notify(errText(e, "Could not discharge."), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel title={`Discharge ${visit.student_name}`} Icon={LogOut} desc={`In the sick bay since ${fmtTime(visit.visit_time)} · ${visit.complaint}`}
      actions={<><Button Icon={ArrowLeft} onClick={onCancel} disabled={busy}>Back</Button><Button variant="primary" Icon={Save} onClick={save} loading={busy} disabled={busy || (f.to === "hospital" && !f.hospital.trim())}>Save</Button></>}>
      <div className="care-choices" role="group" aria-label="Discharge to">
        {OUTCOMES.filter(([k]) => k !== "rest").map(([k, l]) => <button key={k} type="button" className="care-choice" aria-pressed={f.to === k} onClick={() => set("to", k)}>{l}</button>)}
      </div>
      <div className="care-grid" style={{ marginTop: 12 }}>
        <AwayFields f={{ ...f, outcome: f.to }} set={set} />
        <label className="dc-field care-wide" htmlFor="sb-note"><span className="dc-field-label">Note (optional)</span>
          <input id="sb-note" className="dc-input" value={f.note} onChange={(e) => set("note", e.target.value)} maxLength={300} /></label>
      </div>
    </Panel>
  );
}

function Visits({ notify }) {
  const [day, setDay] = useState(todayKe());
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState("");
  const [tick, setTick] = useState(0);
  const [view, setView] = useState(null); // null | "new" | visit (discharge)
  useEffect(() => {
    let alive = true;
    API.get("/care/sickbay/visits", { params: { date: day }, noCache: true })
      .then((r) => { if (alive) { setData(r.data); setFailed(""); } })
      .catch((e) => { if (alive) setFailed(errText(e, "Could not load the visits.")); });
    return () => { alive = false; };
  }, [day, tick]);
  const reload = () => setTick((n) => n + 1);

  if (view === "new") return <NewVisit notify={notify} onCancel={() => setView(null)} onDone={() => { setView(null); reload(); }} />;
  if (view) return <Discharge visit={view} notify={notify} onCancel={() => setView(null)} onDone={() => { setView(null); reload(); }} />;
  const c = data?.counts || {};
  const rows = data?.rows || [];
  return (
    <>
      <MetricStrip loading={!data} items={[
        { label: "Visits", value: c.visits || 0, foot: fmtDay(day) },
        { label: "Resting now", value: c.resting || 0, Icon: BedDouble, foot: "In the sick bay" },
        { label: "Sent home", value: c.sent_home || 0, foot: "Parents told by SMS" },
        { label: "Hospital", value: c.hospital || 0, foot: "Parents told by SMS" },
      ]} />
      <Panel title="Visits" Icon={Stethoscope} desc="Students resting in the sick bay stay at the top until you discharge them."
        actions={<><Button size="sm" Icon={RefreshCw} onClick={reload}>Refresh</Button><Button size="sm" variant="primary" Icon={Plus} onClick={() => setView("new")}>New visit</Button></>}>
        <div className="tc-toolbar">
          <label className="dc-field" htmlFor="sb-day" style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><span className="dc-field-label">Day</span>
            <input id="sb-day" type="date" className="dc-input" style={{ width: "auto" }} value={day} max={todayKe()} onChange={(e) => { setData(null); setDay(e.target.value || todayKe()); }} /></label>
          {rows.length > 0 && <ExportButtons title={`Sick bay ${day}`} head={["Time", "Student", "Adm. no.", "Class", "Complaint", "Temp", "Treatment", "Outcome"]}
            rows={rows.map((v) => [fmtTime(v.visit_time), v.student_name, v.admissionNo || "", v.class_name || "", v.complaint, v.temperature ?? "", v.treatment || "", v.outcome_label])} />}
        </div>
        {failed && !data ? <EmptyState title="Could not load" hint={failed}><Button Icon={RefreshCw} onClick={reload}>Try again</Button></EmptyState>
          : !data ? <Skeleton h={120} />
            : rows.length === 0 ? <EmptyState Icon={Stethoscope} title="No visits" hint="Press New visit when a student comes to the sick bay." />
              : (
                <div className="dc-table-wrap"><table className="dc-table" aria-label="Sick bay visits">
                  <thead><tr><th>Time</th><th>Student</th><th>Complaint</th><th>Temp</th><th>Treatment</th><th>Outcome</th><th aria-label="Actions" /></tr></thead>
                  <tbody>{rows.map((v) => (
                    <tr key={v.id}>
                      <td>{fmtTime(v.visit_time)}{v.visit_time && todayKe(Date.parse(v.visit_time)) !== day && <div className="dc-muted" style={{ fontSize: 12 }}>{fmtDay(todayKe(Date.parse(v.visit_time)))}</div>}</td>
                      <td style={{ fontWeight: 600 }}>{v.student_name}<div className="dc-muted" style={{ fontSize: 12, fontWeight: 400 }}>{[v.admissionNo, v.class_name].filter(Boolean).join(" · ")}</div></td>
                      <td className="care-text">{v.complaint}{v.findings ? ` · ${v.findings}` : ""}</td>
                      <td>{v.temperature != null ? <span style={{ fontWeight: v.temperature >= 38 ? 700 : 400 }}>{v.temperature.toFixed(1)}°</span> : "—"}</td>
                      <td className="care-text">{v.treatment || "—"}</td>
                      <td><Badge tone={v.resting ? "info" : OUTCOME_TONE[v.outcome]}>{v.resting ? "Resting" : v.outcome_label}</Badge>
                        {v.hospital && <div className="dc-muted" style={{ fontSize: 12 }}>{v.hospital}</div>}
                        {v.parent_sms_at && <div className="dc-muted" style={{ fontSize: 12 }}>Parents SMSed</div>}</td>
                      <td style={{ textAlign: "right" }}>{v.resting && <Button size="sm" Icon={LogOut} onClick={() => setView(v)}>Discharge</Button>}</td>
                    </tr>
                  ))}</tbody>
                </table></div>
              )}
      </Panel>
    </>
  );
}

function HealthEdit({ id, notify, onBack }) {
  const [data, setData] = useState(null);
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    API.get(`/care/health/${id}`, { noCache: true })
      .then((r) => { if (alive) { setData(r.data); setF(Object.fromEntries(["blood_group", ...HEALTH.map(([k]) => k)].map((k) => [k, r.data?.health?.[k] || ""]))); } })
      .catch((e) => { if (alive) { notify(errText(e, "Could not load the record."), "error"); onBack(false); } });
    return () => { alive = false; };
  }, [id, notify, onBack]);
  const save = async () => {
    setBusy(true);
    try { const r = await API.put(`/care/health/${id}`, f); notify(r.data?.message || "Saved."); onBack(true); } catch (e) { notify(errText(e, "Could not save."), "error"); } finally { setBusy(false); }
  };
  if (!data || !f) return <Panel title="Health record" Icon={HeartPulse}><Skeleton h={160} /></Panel>;
  const st = data.student;
  return (
    <Panel title={`Health record: ${st.name}`} Icon={HeartPulse} desc={[st.admissionNo, st.studentClass].filter(Boolean).join(" · ")}
      actions={<><Button Icon={ArrowLeft} onClick={() => onBack(false)} disabled={busy}>Back</Button><Button variant="primary" Icon={Save} onClick={save} loading={busy} disabled={busy}>Save record</Button></>}>
      <div className="care-grid">
        <label className="dc-field" htmlFor="h-blood"><span className="dc-field-label">Blood group</span>
          <select id="h-blood" className="dc-input" value={f.blood_group} onChange={(e) => setF((s) => ({ ...s, blood_group: e.target.value }))}>
            <option value="">Not known</option>{BLOOD.map((b) => <option key={b} value={b}>{b}</option>)}
          </select></label>
        {HEALTH.map(([k, l]) => (
          <label key={k} className="dc-field care-wide" htmlFor={`h-${k}`}><span className="dc-field-label">{l}</span>
            <textarea id={`h-${k}`} className="dc-input" rows={2} value={f[k]} maxLength={k === "medical_conditions" ? 500 : 300} onChange={(e) => setF((s) => ({ ...s, [k]: e.target.value }))}
              placeholder={k === "allergies" ? "e.g. Peanuts, penicillin (the kitchen sees this)" : ""} /></label>
        ))}
      </div>
      {data.recent?.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <div className="dc-field-label" style={{ marginBottom: 6 }}>Recent sick bay visits</div>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5 }}>{data.recent.slice(0, 8).map((v) => <li key={v.id}>{fmtDay(v.visit_time && todayKe(Date.parse(v.visit_time)))}: {v.complaint} · {v.outcome_label}</li>)}</ul>
        </div>
      )}
    </Panel>
  );
}

/* The health desk's emergency leave list. Accounts that can access the
   health records (this page) decide which students may use the special
   auto-approved Emergency leave option: only those students see it in
   their own accounts, and their emergency leave is approved straight
   away. Everyone else keeps the normal leave types. */
function EmergencyList({ notify, onChanged }) {
  const [list, setList] = useState(null);
  const [pick, setPick] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const load = useCallback(async () => {
    try { const r = await API.get("/leave-outs/auto-approve-list", { noCache: true }); setList(r.data || []); }
    catch { setList([]); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const add = async () => {
    if (!pick || busy) return;
    setBusy(true);
    try {
      await API.post("/leave-outs/auto-approve-list", { student_id: pick.id });
      notify(`${pick.name} added to the emergency leave list.`);
      setPick(null);
      await load();
      if (onChanged) onChanged();
    } catch (e) { notify(errText(e, "Could not add the student."), "error"); }
    finally { setBusy(false); }
  };
  const remove = async (studentId) => {
    if (confirmId !== studentId) { setConfirmId(studentId); return; }
    setBusy(true);
    try {
      await API.delete(`/leave-outs/auto-approve-list/${studentId}`);
      setConfirmId(null);
      notify("Removed from the emergency leave list.");
      await load();
      if (onChanged) onChanged();
    } catch (e) { notify(errText(e, "Could not remove the student."), "error"); }
    finally { setBusy(false); }
  };

  return (
    <Panel title="Emergency leave auto-approve list" Icon={Siren}
      desc="Only students on this list see the Emergency option in their own account, and their emergency leave is approved straight away. Everyone else uses the normal leave types.">
      <div className="care-grid" style={{ marginBottom: 12 }}>
        <div><CareStudentPicker label="Add a student" id="em-pick" value={pick} onChange={setPick} /></div>
        <div style={{ display: "flex", alignItems: "flex-end" }}>
          <Button variant="primary" Icon={UserPlus} loading={busy} disabled={busy || !pick} onClick={add}>Add to list</Button>
        </div>
      </div>
      {!list ? <Skeleton h={90} />
        : list.length === 0 ? <EmptyState Icon={Siren} title="No students yet" hint="Add a student who may need to leave urgently (for example for medical reasons). The Emergency option appears in their account only." />
        : (
          <div className="dc-table-wrap"><table className="dc-table" aria-label="Emergency leave auto-approve list">
            <thead><tr><th>Student</th><th>Class</th><th>Added by</th><th aria-label="Actions" /></tr></thead>
            <tbody>{list.map((a) => (
              <tr key={a.student_id}>
                <td style={{ fontWeight: 600 }}>{a.student_name || `Student ${a.student_id}`}<div className="dc-muted" style={{ fontSize: 12, fontWeight: 400 }}>{a.admissionNo}</div></td>
                <td>{a.studentClass || "—"}</td>
                <td>{a.added_by_name || "—"}<div className="dc-muted" style={{ fontSize: 12, fontWeight: 400 }}>{a.added_at ? new Date(a.added_at).toLocaleDateString() : ""}</div></td>
                <td style={{ textAlign: "right" }}>
                  {confirmId === a.student_id ? (
                    <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                      <span className="dc-muted" style={{ fontSize: 12.5 }}>The Emergency option will disappear from their account.</span>
                      <Button size="sm" disabled={busy} onClick={() => setConfirmId(null)}>Cancel</Button>
                      <Button size="sm" variant="danger" loading={busy} disabled={busy} onClick={() => remove(a.student_id)}>Remove</Button>
                    </span>
                  ) : (
                    <Button size="sm" variant="ghost" Icon={UserMinus} disabled={busy} onClick={() => remove(a.student_id)}>Remove</Button>
                  )}
                </td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
    </Panel>
  );
}

function Health({ notify }) {
  const [rows, setRows] = useState(null);
  const [tick, setTick] = useState(0);
  const [q, setQ] = useState("");
  const [pick, setPick] = useState(null);
  const [editId, setEditId] = useState(null);
  const [listed, setListed] = useState([]); // students on the emergency auto-approve list
  useEffect(() => {
    let alive = true;
    API.get("/care/health", { noCache: true }).then((r) => { if (alive) setRows(r.data?.rows || []); }).catch(() => { if (alive) setRows([]); });
    return () => { alive = false; };
  }, [tick]);
  const back = useCallback((changed) => { setEditId(null); setPick(null); if (changed) setTick((n) => n + 1); }, []);
  const listedIds = useMemo(() => new Set((listed || []).map((x) => x.student_id)), [listed]);
  useEffect(() => {
    let alive = true;
    API.get("/leave-outs/auto-approve-list", { noCache: true }).then((r) => { if (alive) setListed(r.data || []); }).catch(() => { if (alive) setListed([]); });
    return () => { alive = false; };
  }, [tick]);
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (rows || []).filter((r) => !term || `${r.name} ${r.admissionNo} ${r.allergies} ${r.medical_conditions}`.toLowerCase().includes(term));
  }, [rows, q]);

  if (editId) return <HealthEdit id={editId} notify={notify} onBack={back} />;
  return (
    <>
    <Panel title="Health records" Icon={HeartPulse} desc="Students with allergies, conditions, special needs or regular medicine. Allergies also show on the kitchen meal scan.">
      <div className="care-grid" style={{ marginBottom: 12 }}>
        <div><CareStudentPicker label="Open any student's record" id="h-pick" value={pick} onChange={(s) => { setPick(s); if (s) setEditId(s.id); }} /></div>
      </div>
      <div className="tc-toolbar">
        <div className="dc-input-wrap" style={{ flex: "0 1 300px" }}><Search size={15} />
          <input className="dc-input" placeholder="Filter this list" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter health records" /></div>
        {shown.length > 0 && <ExportButtons title="Health records" head={["Student", "Adm. no.", "Class", "Allergies", "Conditions", "Medicine", "Special needs", "Blood"]}
          rows={shown.map((r) => [r.name, r.admissionNo || "", r.studentClass || "", r.allergies || "", r.medical_conditions || "", r.regular_medication || "", r.special_needs || "", r.blood_group || ""])} />}
      </div>
      {!rows ? <Skeleton h={120} />
        : shown.length === 0 ? <EmptyState Icon={HeartPulse} title="No health notes" hint="Allergies and conditions from the admission form appear here. Open a student above to add them." />
          : (
            <div className="dc-table-wrap"><table className="dc-table" aria-label="Health records">
              <thead><tr><th>Student</th><th>Class</th><th>Allergies</th><th>Conditions</th><th>Medicine</th><th aria-label="Actions" /></tr></thead>
              <tbody>{shown.map((r) => (
                <tr key={r.id}>
                  <td style={{ fontWeight: 600 }}>{r.name}<div className="dc-muted" style={{ fontSize: 12, fontWeight: 400 }}>{r.admissionNo}</div>{listedIds.has(r.id) && <div style={{ marginTop: 4 }}><Badge tone="warning">Emergency auto-approve</Badge></div>}</td>
                  <td>{r.studentClass || "—"}</td>
                  <td className="care-text">{r.allergies ? <b>{r.allergies}</b> : "—"}</td>
                  <td className="care-text">{r.medical_conditions || "—"}</td>
                  <td className="care-text">{r.regular_medication || "—"}</td>
                  <td style={{ textAlign: "right" }}><Button size="sm" Icon={Pencil} onClick={() => setEditId(r.id)}>Open</Button></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
    </Panel>
      <EmergencyList notify={notify} onChanged={() => setTick((n) => n + 1)} />
    </>
  );
}

export default function SickBay() {
  const [toast, setToast] = useState(null);
  const notify = useCallback((msg, type = "success") => setToast({ msg, type, id: Date.now() }), []);
  const [tab, setTab] = useState("visits");
  return (
    <Screen>
      <style>{CARE_CSS}</style>
      <PageHeader title="Sick bay" Icon={Stethoscope} desc="Visits, students resting, sent home or taken to hospital (parents get an SMS), and health records." />
      <Toast toast={toast} />
      <div style={{ margin: "0 0 16px" }}>
        <Tabs value={tab} onChange={setTab} tabs={[{ key: "visits", label: "Visits", Icon: Stethoscope }, { key: "health", label: "Health records", Icon: HeartPulse }]} />
      </div>
      <div style={{ display: "grid", gap: 16 }}>{tab === "visits" ? <Visits notify={notify} /> : <Health notify={notify} />}</div>
    </Screen>
  );
}
