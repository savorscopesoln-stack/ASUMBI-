import React, { useEffect, useMemo, useState } from "react";
import API from "../api";
import MarksTable from "../components/MarksTable";
import Analytics from "../components/Analytics";
import ResultsTable from "../components/ResultsTable";
import BulkActions from "../components/BulkActions";
import {
  ClipboardList, Plus, Save, X, Pencil, Trash2, Power, Clock, CheckCircle2, Users, CalendarClock,
  PenSquare, BarChart3, Trophy, AlertTriangle,
} from "lucide-react";
import {
  Screen, PageHeader, MetricStrip, Panel, Button, Badge, EmptyState, Tabs, Toast,
} from "../components/dashboard/DashboardKit";

const EMPTY_FORM = {
  name: "",
  assessmentType: "Exam",
  subjectId: [],
  targetClass: [],
  term: "",
  year: "",
  totalMarks: 100,
  startDate: "",
  endDate: "",
  startTime: "",
  endTime: "",
};

const STATUS_TONE = { Active: "success", Scheduled: "warning", Expired: "danger", Inactive: undefined };

export default function AssessmentFeature() {
  const [activeTab, setActiveTab] = useState("marks");
  const [subjects, setSubjects] = useState([]);
  const [classes, setClasses] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [toast, setToast] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const notify = (msg, type = "success") => {
    setToast({ msg, type, id: Date.now() });
    setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    fetchSubjects();
    fetchClasses();
    fetchAssessments();
  }, []);

  const fetchSubjects = async () => {
    try {
      const res = await API.get("/subjects");
      setSubjects(res.data || []);
    } catch (err) {
      console.error("Subjects error:", err);
      setSubjects([]);
    }
  };

  const fetchClasses = async () => {
    try {
      const res = await API.get("/student-classes");
      setClasses(res.data || []);
    } catch (err) {
      console.error("Classes error:", err);
      setClasses([]);
    }
  };

  const fetchAssessments = async () => {
    try {
      const res = await API.get("/assessments");
      setAssessments(res.data || []);
    } catch (err) {
      console.error("Assessments error:", err);
      setAssessments([]);
    }
  };

  const fetchStudents = async (classList) => {
    if (!classList?.length) return;
    try {
      let query = "/students?status=Active";
      if (!classList.includes("ALL")) query += `&classLevel=${classList.join(",")}`;
      const res = await API.get(query);
      setStudents(res.data || []);
    } catch (err) {
      console.error("Students error:", err);
      setStudents([]);
    }
  };

  useEffect(() => {
    if (form.targetClass.length > 0) fetchStudents(form.targetClass);
    else setStudents([]);
  }, [form.targetClass]);

  // Re-evaluate statuses/countdowns every minute.
  const [nowTick, setNowTick] = useState(Date.now());
  useEffect(() => {
    const interval = setInterval(() => setNowTick(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  const cleanArray = (arr) =>
    Array.isArray(arr) ? arr.filter((v) => v && v !== "ALL").map((v) => String(v).trim()) : [];

  const safeDateTime = (date, time) => {
    if (!date) return null;
    try {
      return new Date(time ? `${date}T${time}` : `${date}T00:00`).toISOString();
    } catch {
      return null;
    }
  };

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setStudents([]);
    setSelectedStudents([]);
    setEditingId(null);
  };

  // "ALL" is exclusive; picking anything else clears it.
  const toggleMulti = (field) => (value) => {
    setForm((prev) => {
      let updated = [...prev[field]];
      if (value === "ALL") updated = updated.includes("ALL") ? [] : ["ALL"];
      else updated = updated.includes(value)
        ? updated.filter((v) => v !== value)
        : [...updated.filter((v) => v !== "ALL"), value];
      return { ...prev, [field]: updated };
    });
  };
  const handleSubjectChange = toggleMulti("subjectId");
  const handleClassChange = toggleMulti("targetClass");

  const toggleStudent = (id) =>
    setSelectedStudents((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const toggleActive = async (a) => {
    try {
      const res = await API.put(`/assessments/${a.id}/toggle`);
      const updatedStatus = res.data?.status;
      setAssessments((prev) => prev.map((item) => (item.id === a.id ? { ...item, status: updatedStatus || item.status } : item)));
    } catch (err) {
      console.error(err);
      notify("Couldn't change the status", "error");
    }
  };

  const editAssessment = (a) => {
    setEditingId(a.id);
    setForm({
      name: a.name || "",
      assessmentType: a.assessmentType || "Exam",
      subjectId: a.subjectId ? String(a.subjectId).split(",") : [],
      targetClass: a.targetClass ? String(a.targetClass).split(",") : [],
      term: a.term || "",
      year: a.year || "",
      totalMarks: a.totalMarks || 100,
      startDate: a.startDate ? new Date(a.startDate).toISOString().split("T")[0] : "",
      endDate: a.endDate ? new Date(a.endDate).toISOString().split("T")[0] : "",
      startTime: a.startDate ? new Date(a.startDate).toTimeString().slice(0, 5) : "",
      endTime: a.endDate ? new Date(a.endDate).toTimeString().slice(0, 5) : "",
    });
    setSelectedStudents(a.students || []);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteAssessment = async (id) => {
    setConfirmDeleteId(null);
    try {
      await API.delete(`/assessments/${id}`);
      fetchAssessments();
      if (editingId === id) resetForm();
      notify("Assessment deleted");
    } catch (err) {
      console.error(err);
      notify("Delete failed", "error");
    }
  };

  const saveAssessment = async () => {
    if (!form.name.trim()) return notify("Give the assessment a name", "error");
    if (!form.subjectId.length) return notify("Select at least one subject", "error");
    if (!form.targetClass.length) return notify("Select at least one class", "error");

    try {
      setLoading(true);
      const payload = {
        name: form.name,
        assessmentType: form.assessmentType,
        term: form.term,
        year: form.year,
        totalMarks: Number(form.totalMarks || 100),
        subjects: cleanArray(form.subjectId).map(Number),
        targetClass: cleanArray(form.targetClass).join(","),
        students: selectedStudents,
        startDate: safeDateTime(form.startDate, form.startTime),
        endDate: safeDateTime(form.endDate, form.endTime),
      };
      if (!editingId) await API.post("/assessments", payload);
      else await API.put(`/assessments/${editingId}`, payload);
      await fetchAssessments();
      notify(editingId ? "Assessment updated" : "Assessment created");
      resetForm();
    } catch (err) {
      console.error(err);
      notify("Couldn't save the assessment", "error");
    } finally {
      setLoading(false);
    }
  };

  const getStatus = (a) => {
    const now = new Date(nowTick);
    const start = a.startDate ? new Date(a.startDate) : null;
    const end = a.endDate ? new Date(a.endDate) : null;
    if (a.status === "Inactive") return "Inactive";
    if (start && now < start) return "Scheduled";
    if (end && now > end) return "Expired";
    return "Active";
  };

  const getCountdown = (a) => {
    if (!a?.startDate || !a?.endDate || a.status === "Inactive") return "";
    const now = new Date(nowTick);
    const start = new Date(a.startDate);
    const end = new Date(a.endDate);
    let diff, label;
    if (now < start) { diff = start - now; label = "Starts in"; }
    else if (now <= end) { diff = end - now; label = "Ends in"; }
    else return "";
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff / 3600000) % 24);
    const minutes = Math.floor((diff / 60000) % 60);
    return `${label} ${days ? `${days}d ` : ""}${hours}h ${minutes}m`;
  };

  const counts = useMemo(() => {
    const c = { Active: 0, Scheduled: 0, Expired: 0, Inactive: 0 };
    assessments.forEach((a) => { c[getStatus(a)]++; });
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assessments, nowTick]);

  const subjectName = (id) => (id === "ALL" ? "All subjects" : subjects.find((s) => String(s.id) === String(id))?.name || id);
  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <Screen>
      <Toast toast={toast} />
      <PageHeader
        title="Assessments"
        Icon={ClipboardList}
        desc="Create and schedule assessments, then enter and review marks."
        actions={editingId && <Badge tone="primary"><Pencil size={11} /> Editing</Badge>}
      />

      <MetricStrip
        delay={1}
        items={[
          { label: "Assessments", value: assessments.length, Icon: ClipboardList, foot: `${counts.Inactive} inactive` },
          { label: "Active now", value: counts.Active, Icon: CheckCircle2, foot: "Open for marks" },
          { label: "Scheduled", value: counts.Scheduled, Icon: CalendarClock, foot: "Not started yet" },
          { label: "Students selected", value: selectedStudents.length, Icon: Users, foot: students.length ? `of ${students.length} in class` : "Pick a class first" },
        ]}
      />

      <Panel
        title={editingId ? "Edit assessment" : "New assessment"}
        desc="Name, scope and schedule."
        delay={2}
        style={{ marginBottom: 20 }}
        actions={
          <>
            {editingId && <Button variant="ghost" Icon={X} onClick={resetForm}>Cancel</Button>}
            <Button variant="primary" Icon={editingId ? Save : Plus} onClick={saveAssessment} loading={loading} disabled={loading}>
              {loading ? "Saving…" : editingId ? "Save changes" : "Create assessment"}
            </Button>
          </>
        }
      >
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
          <label className="dc-field" style={{ gridColumn: "span 2" }}>
            <span className="dc-field-label">Name</span>
            <input className="dc-input" value={form.name} onChange={update("name")} placeholder="e.g. End of Term 3 Exam" />
          </label>
          <label className="dc-field">
            <span className="dc-field-label">Type</span>
            <select className="dc-select" value={form.assessmentType} onChange={update("assessmentType")}>
              {["Exam", "Assignment", "Test", "CAT", "Practical"].map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
          <label className="dc-field">
            <span className="dc-field-label">Total marks</span>
            <input className="dc-input" type="number" value={form.totalMarks} onChange={update("totalMarks")} />
          </label>
          <label className="dc-field">
            <span className="dc-field-label">Term</span>
            <input className="dc-input" value={form.term} onChange={update("term")} placeholder="e.g. Term 3" />
          </label>
          <label className="dc-field">
            <span className="dc-field-label">Year</span>
            <input className="dc-input" value={form.year} onChange={update("year")} placeholder="e.g. 2026" />
          </label>
          <label className="dc-field">
            <span className="dc-field-label">Opens on</span>
            <input className="dc-input" type="date" value={form.startDate} onChange={update("startDate")} />
          </label>
          <label className="dc-field">
            <span className="dc-field-label">Opening time</span>
            <input className="dc-input" type="time" value={form.startTime} onChange={update("startTime")} />
          </label>
          <label className="dc-field">
            <span className="dc-field-label">Closes on</span>
            <input className="dc-input" type="date" value={form.endDate} onChange={update("endDate")} />
          </label>
          <label className="dc-field">
            <span className="dc-field-label">Closing time</span>
            <input className="dc-input" type="time" value={form.endTime} onChange={update("endTime")} />
          </label>
        </div>

        <hr className="dc-divider" />

        <ChipPicker
          label="Subjects"
          options={[{ value: "ALL", label: "All subjects" }, ...subjects.map((s) => ({ value: String(s.id), label: s.name }))]}
          value={form.subjectId.map(String)}
          onToggle={handleSubjectChange}
        />
        <div style={{ height: 12 }} />
        <ChipPicker
          label="Classes"
          options={[{ value: "ALL", label: "All classes" }, ...classes.map((c) => ({ value: c.studentClass, label: c.studentClass }))]}
          value={form.targetClass}
          onToggle={handleClassChange}
        />

        {students.length > 0 && (
          <>
            <hr className="dc-divider" />
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>Students</span>
              <span className="dc-muted dc-num" style={{ fontSize: 13 }}>{selectedStudents.length} of {students.length} selected</span>
              <span style={{ flex: 1 }} />
              <Button size="sm" onClick={() => setSelectedStudents(students.map((s) => s.id))}>Select all</Button>
              <Button size="sm" variant="ghost" onClick={() => setSelectedStudents([])}>Clear</Button>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {students.map((s) => {
                const on = selectedStudents.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={on}
                    className={`dc-btn dc-btn-sm ${on ? "dc-btn-primary" : "dc-btn-secondary"}`}
                    onClick={() => toggleStudent(s.id)}
                  >
                    {on && <CheckCircle2 size={13} />}{s.name}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {form.subjectId.length > 0 && (
          <p className="dc-muted" style={{ fontSize: 12.5, margin: "14px 0 0" }}>
            Subjects: {form.subjectId.map(subjectName).join(", ")}
          </p>
        )}
      </Panel>

      <Panel title="All assessments" desc="Edit, activate or remove an assessment." delay={3} style={{ marginBottom: 20 }}>
        {assessments.length === 0 ? (
          <EmptyState Icon={ClipboardList} title="No assessments yet" hint="Create one above to get started." />
        ) : (
          <div className="dc-table-wrap" style={{ maxHeight: 520 }}>
            <table className="dc-table" aria-label="Assessments">
              <thead>
                <tr><th>Name</th><th>Type</th><th>Term</th><th>Status</th><th>Timing</th><th style={{ width: 1 }} /></tr>
              </thead>
              <tbody>
                {assessments.map((a) => {
                  const status = getStatus(a);
                  const countdown = getCountdown(a);
                  return (
                    <tr key={a.id} className={editingId === a.id ? "is-selected" : undefined}>
                      <td style={{ fontWeight: 500 }}>{a.name}</td>
                      <td>{a.assessmentType}</td>
                      <td className="dc-muted">{[a.term, a.year].filter(Boolean).join(" · ") || "—"}</td>
                      <td><Badge tone={STATUS_TONE[status]}>{status}</Badge></td>
                      <td className="dc-muted dc-num">
                        {countdown ? <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><Clock size={13} />{countdown}</span> : "—"}
                      </td>
                      <td>
                        {confirmDeleteId === a.id ? (
                          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                            <span style={{ fontSize: 12.5, display: "inline-flex", alignItems: "center", gap: 5 }}><AlertTriangle size={13} color="var(--destructive)" /> Delete?</span>
                            <Button size="sm" onClick={() => setConfirmDeleteId(null)}>No</Button>
                            <Button size="sm" variant="danger" onClick={() => deleteAssessment(a.id)}>Delete</Button>
                          </div>
                        ) : (
                          <div style={{ display: "flex", gap: 4 }}>
                            <Button size="sm" variant="ghost" Icon={Pencil} onClick={() => editAssessment(a)}>Edit</Button>
                            <Button size="sm" variant="ghost" Icon={Power} onClick={() => toggleActive(a)}>
                              {a.status === "Inactive" ? "Activate" : "Deactivate"}
                            </Button>
                            <button type="button" className="dc-icon-btn is-danger" style={{ width: 30, height: 30 }} onClick={() => setConfirmDeleteId(a.id)} aria-label={`Delete ${a.name}`} title="Delete">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel delay={4} style={{ marginBottom: 20 }}>
        <Tabs
          value={activeTab}
          onChange={setActiveTab}
          tabs={[
            { key: "marks", label: "Marks", Icon: PenSquare },
            { key: "analytics", label: "Analytics", Icon: BarChart3 },
            { key: "results", label: "Results", Icon: Trophy },
          ]}
        />
        <div style={{ minHeight: 220 }} key={activeTab} className="dc-route">
          {activeTab === "marks" && <MarksTable assessmentId={editingId || assessments[0]?.id} />}
          {activeTab === "analytics" && <Analytics />}
          {activeTab === "results" && <ResultsTable />}
        </div>
      </Panel>

      <Panel title="Bulk actions" delay={5}>
        <BulkActions />
      </Panel>
    </Screen>
  );
}

function ChipPicker({ label, options, value, onToggle }) {
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
      <span className="dc-field-label" style={{ width: 70 }}>{label}</span>
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            className={`dc-btn dc-btn-sm ${on ? "dc-btn-primary" : "dc-btn-secondary"}`}
            onClick={() => onToggle(o.value)}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
