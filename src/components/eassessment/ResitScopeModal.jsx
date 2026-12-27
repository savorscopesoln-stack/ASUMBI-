import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, GraduationCap, Search, UserRound, School, Zap } from "lucide-react";
import API from "../../api";
import { PageOverlay, Button } from "../dashboard/DashboardKit";
import ResitScheduleFields from "./ResitScheduleFields";
import { blankResitSchedule, resitSchedulePayload } from "../../utils/resitSchedule";

const eligible = (s) => !s.deactivated && s.account_active !== false && (s.status == null || String(s.status).trim() === "" || String(s.status).trim().toLowerCase() === "active");
const norm = (v) => String(v || "").trim().toLowerCase();
const nameOf = (s) => s.name || s.username || `Student #${s.id}`;

export default function ResitScopeModal({ assessments = [], classes = [], initialAssessmentId = "", onClose, onGranted }) {
  const [assessmentId, setAssessmentId] = useState(initialAssessmentId ? String(initialAssessmentId) : "");
  const [scope, setScope] = useState("students");
  const [classId, setClassId] = useState("");
  const [picked, setPicked] = useState(() => new Set());
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [schedule, setSchedule] = useState(blankResitSchedule);
  const [policy, setPolicy] = useState("replace");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    API.get("/e-assessments/admin/students-activation")
      .then((r) => { if (live) setStudents((r.data?.students || []).filter(eligible)); })
      .catch((e) => { if (live) setError(e?.response?.data?.message || "Could not load students. Try again."); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);

  const assessmentOptions = useMemo(() => assessments.filter((a) => a.delivery !== "paper"), [assessments]);
  const selectedClass = classes.find((c) => String(c.id || c.class_id) === String(classId));
  const classStudents = useMemo(() => selectedClass ? students.filter((s) => norm(s.studentClass) === norm(selectedClass.name || selectedClass.class_name)) : [], [students, selectedClass]);
  const filtered = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return students.filter((s) => terms.every((t) => `${s.name || ""} ${s.username || ""} ${s.admissionNo || ""} ${s.studentClass || ""}`.toLowerCase().includes(t)));
  }, [students, query]);
  const shown = filtered.slice(0, 100);
  const toggle = (id) => setPicked((prev) => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; });
  const toggleShown = () => setPicked((prev) => { const next = new Set(prev); const all = shown.every((s) => next.has(s.id)); shown.forEach((s) => all ? next.delete(s.id) : next.add(s.id)); return next; });
  const count = scope === "school" ? students.length : scope === "class" ? classStudents.length : picked.size;

  const submit = async () => {
    setError("");
    if (!assessmentId) return setError("Choose an assessment.");
    if (scope === "students" && !picked.size) return setError("Select at least one student.");
    if (scope === "class" && !classId) return setError("Choose a class.");
    if (scope !== "students" && !count) return setError(scope === "class" ? "This class has no active students with e-assessment access." : "There are no active students with e-assessment access.");
    const window = resitSchedulePayload(schedule);
    if (window.error) return setError(window.error);
    setSaving(true);
    try {
      const { data } = await API.post("/e-assessments/admin/resit/bulk", { assessment_id: Number(assessmentId), scope,
        ...(scope === "students" ? { student_ids: [...picked] } : {}), ...(scope === "class" ? { class_id: Number(classId) } : {}), score_policy: policy, ...window });
      if (data?.granted) onGranted(data);
      else setError(data?.message || "No resits were granted.");
    } catch (e) { setError(e?.response?.data?.message || "Could not grant the resits."); }
    finally { setSaving(false); }
  };

  const scopeOption = (id, title, hint, Icon) => <label key={id} style={{ display: "flex", gap: 8, alignItems: "center", padding: "10px 12px", border: `1px solid ${scope === id ? "var(--primary)" : "var(--border)"}`, borderRadius: 10, cursor: "pointer", background: scope === id ? "var(--primary-tint)" : "var(--card)" }}>
    <input type="radio" name="resit-scope" checked={scope === id} onChange={() => { setScope(id); setError(""); }} />
    <Icon size={18} style={{ color: "var(--primary)", flexShrink: 0 }} />
    <span><strong style={{ display: "block", fontSize: 13, color: "var(--text)" }}>{title}</strong><small style={{ color: "var(--text-muted)", fontSize: 11.5 }}>{hint}</small></span>
  </label>;

  return (
    <PageOverlay title="Grant a resit" onClose={() => !saving && onClose()} backLabel="Close">
      <p style={{ margin: "0 0 16px", color: "var(--text-secondary)", fontSize: 13.5, lineHeight: 1.5 }}>Choose one student, several students, a class or the entire school, then set exactly when access starts and expires.</p>
      <label className="dc-field" htmlFor="resit-assessment" style={{ marginBottom: 14 }}>
        <span className="dc-field-label">Assessment</span>
        <select id="resit-assessment" className="dc-select" value={assessmentId} onChange={(e) => setAssessmentId(e.target.value)}>
          <option value="">Choose an assessment</option>
          {assessmentOptions.map((a) => <option key={a.id} value={a.id}>{a.title}{a.class_name ? ` · ${a.class_name}` : ""}</option>)}
        </select>
      </label>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(155px,1fr))", gap: 8, marginBottom: 14 }}>
        {scopeOption("students", "One / multiple", "Pick specific students", UserRound)}
        {scopeOption("class", "A class", "Everyone in one class", GraduationCap)}
        {scopeOption("school", "Entire school", "All active students", School)}
      </div>

      {scope === "students" && <>
        <label className="dc-field" htmlFor="resit-student-search" style={{ marginBottom: 8 }}>
          <span className="dc-field-label">Find students</span>
          <div style={{ position: "relative" }}><Search size={15} style={{ position: "absolute", left: 11, top: 11, color: "var(--text-muted)" }} /><input id="resit-student-search" className="dc-input" type="search" placeholder="Name, username, admission number or class" value={query} onChange={(e) => setQuery(e.target.value)} style={{ paddingLeft: 34 }} /></div>
        </label>
        {loading ? <p className="dc-muted" role="status">Loading students…</p> : <>
          <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 6, flexWrap: "wrap" }}>
            <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>{picked.size} selected</span>
            {shown.length > 0 && <button type="button" className="dc-btn dc-btn-secondary dc-btn-sm" onClick={toggleShown}>{shown.every((s) => picked.has(s.id)) ? "Clear shown" : "Select all shown"}</button>}
            {picked.size > 0 && <button type="button" className="dc-btn dc-btn-secondary dc-btn-sm" onClick={() => setPicked(new Set())}>Clear selection</button>}
          </div>
          <div style={{ maxHeight: 240, overflowY: "auto", border: "1px solid var(--border)", borderRadius: 10, marginBottom: 10 }}>
            {!shown.length ? <p style={{ margin: 12, color: "var(--text-muted)", fontSize: 13 }}>No matching active students.</p> : shown.map((s) => <label key={s.id} style={{ display: "flex", gap: 9, alignItems: "center", padding: "8px 11px", borderBottom: "1px solid var(--border)", cursor: "pointer", fontSize: 13, color: "var(--text)" }}>
              <input type="checkbox" checked={picked.has(s.id)} onChange={() => toggle(s.id)} aria-label={`Select ${nameOf(s)} for resit`} />
              <span style={{ flex: 1 }}><strong>{nameOf(s)}</strong><span style={{ display: "block", color: "var(--text-muted)", fontSize: 11.5 }}>{[s.studentClass, s.username, s.admissionNo].filter(Boolean).join(" · ")}</span></span>
            </label>)}
          </div>
          {filtered.length > 100 && <p className="dc-field-hint">Showing the first 100 matches. Search to narrow the list; your selections stay checked.</p>}
        </>}
      </>}

      {scope === "class" && <label className="dc-field" htmlFor="resit-class" style={{ marginBottom: 12 }}>
        <span className="dc-field-label">Class</span>
        <select id="resit-class" className="dc-select" value={classId} onChange={(e) => setClassId(e.target.value)}><option value="">Choose a class</option>{classes.map((c) => <option key={c.id || c.class_id} value={c.id || c.class_id}>{c.name || c.class_name}</option>)}</select>
        {classId && <span className="dc-field-hint">{loading ? "Loading…" : `${classStudents.length} active student${classStudents.length === 1 ? "" : "s"} in this class.`}</span>}
      </label>}
      {scope === "school" && <div className="dc-inline" data-tone="warning" style={{ margin: "0 0 12px" }}><AlertTriangle size={16} /><span className="dc-inline-text">{loading ? "Loading students…" : `${students.length} active student${students.length === 1 ? "" : "s"} across the school will be included, even outside this assessment's original class or access list. Deactivated accounts are excluded.`}</span></div>}

      <ResitScheduleFields value={schedule} onChange={setSchedule} prefix="scope-resit" />
      <label className="dc-field" htmlFor="resit-policy" style={{ marginBottom: 12 }}><span className="dc-field-label">Which score should count if a student already submitted?</span><select id="resit-policy" className="dc-select" value={policy} onChange={(e) => setPolicy(e.target.value)}><option value="replace">Replace the old score</option><option value="keep_best">Keep the higher of the two scores</option></select><span className="dc-field-hint">Students without a previous submission get a fresh attempt. Existing results stay until the resit is submitted.</span></label>
      {error && <div className="dc-alert" role="alert"><AlertTriangle size={16} /><span>{error}</span></div>}
      <Button type="button" variant="primary" className="dc-btn-lg" Icon={Zap} loading={saving} disabled={saving || loading} onClick={submit} style={{ width: "100%", justifyContent: "center" }}>{saving ? "Granting…" : `Grant resit${count ? ` to ${count} student${count === 1 ? "" : "s"}` : ""}`}</Button>
    </PageOverlay>
  );
}
