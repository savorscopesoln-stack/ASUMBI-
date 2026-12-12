import React, { useCallback, useEffect, useState, useRef } from "react";
import API from "../../api";
import * as XLSX from "xlsx";
import { PenSquare, ClipboardList, BookOpen, Upload, Download, Save, FileSpreadsheet, CheckCircle2, Lock, Users, ListChecks } from "lucide-react";
import { Screen, PageHeader, Panel, Badge, Button, EmptyState, Toast, Tabs } from "../../components/dashboard/DashboardKit";
import PaperMarksEntry from "./PaperMarksEntry";
import { ME_CSS } from "../../utils/marksEntryCss";

/* Marks entry for the office (admin /Marks): continuous assessments and paper-and-pen exam papers.
   update 70: teachers no longer use this page; they get TeacherPaperMarks (only the papers the office
   asks them to mark). Fixed here: a blank box is no mark (not 0), Save waits for saved marks to load,
   imports are range-checked and flag duplicates, decimals can be typed, a real 0 shows. */

/* ================= GRADE ================= */
const getGrade = (p) => {
  if (p >= 75) return { g: "Distinction", tone: "success" };
  if (p >= 60) return { g: "Credit", tone: "info" };
  if (p >= 40) return { g: "Pass", tone: "warning" };
  return { g: "Fail", tone: "danger" };
};

function StepTitle({ n, done, children }) {
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><span className="me-step-n" data-done={done ? "true" : undefined}>{done ? <CheckCircle2 size={13} /> : n}</span>{children}</span>;
}

/* ================= LOCK =================
   update 70: only a closed (not Active) assessment, or one that has not opened yet, locks.
   The end date no longer locks: the office often types marks after the sitting. Exam records
   (sourceSystem 'e_assessment') are not listed here — their marks come from exam marking. */
const isNotStarted = (a) => a?.startDate && new Date(a.startDate).getTime() > Date.now();
const lockReasonOf = (a) => (!a ? "" : a.status !== "Active" ? "This assessment is closed." : isNotStarted(a) ? "This assessment has not opened yet." : "");
const blank = (v) => v === undefined || v === null || String(v).trim() === "";
const shown = (v) => (v === undefined || v === null ? "" : String(v)); // a real 0 shows as 0

export default function MarksEntry() {
  const [assessments, setAssessments] = useState([]);
  const [selected, setSelected] = useState(null);

  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);

  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSubject, setSelectedSubject] = useState(null);

  const [students, setStudents] = useState([]);
  const [draftMarks, setDraftMarks] = useState({});
  const [savedMarks, setSavedMarks] = useState({}); // what the server has, to show what changed
  const [errors, setErrors] = useState({});
  const [importPreview, setImportPreview] = useState([]);

  const [saving, setSaving] = useState(false);
  const [loadingMarks, setLoadingMarks] = useState(false);
  const [loadingClass, setLoadingClass] = useState(false);
  const [toast, setToast] = useState(null);
  const notify = useCallback((msg, type = "success") => { setToast({ msg, type, id: Date.now() }); setTimeout(() => setToast(null), 3200); }, []);

  const inputRefs = useRef({});
  const loadSeq = useRef(0); // only the latest class / subject choice may fill the table

  // Paper-and-pen main exams (routes/paperMarks.js)
  const [paperExams, setPaperExams] = useState([]);
  const [mode, setMode] = useState("assessments");
  const loadPaperExams = useCallback(async (first = false) => {
    try {
      const r = await API.get("/paper-marks/exams");
      const list = (r.data?.exams || []).filter((e) => e.papers.length || r.data?.admin);
      setPaperExams(list);
      if (first && list.length) setMode("paper");
    } catch { setPaperExams([]); }
  }, []);

  /* ================= LOAD ================= */
  useEffect(() => {
    let live = true;
    API.get("/assessments")
      .then((res) => {
        if (!live) return;
        const list = Array.isArray(res.data) ? res.data : [];
        // exam records get their marks from exam marking and release, never from here
        setAssessments(list.filter((a) => String(a.sourceSystem || "manual").toLowerCase() !== "e_assessment"));
      })
      .catch((err) => console.error(err));
    loadPaperExams(true);
    return () => { live = false; };
  }, [loadPaperExams]);

  const resetTable = () => { loadSeq.current++; setStudents([]); setDraftMarks({}); setSavedMarks({}); setErrors({}); setImportPreview([]); setLoadingMarks(false); setLoadingClass(false); };

  /* ================= SELECT ASSESSMENT ================= */
  const selectAssessment = async (a) => {
    setSelected(a);
    setSelectedClass("");
    setSelectedSubject(null);
    setClasses([]);
    setSubjects([]);
    resetTable();
    const seq = loadSeq.current;
    try {
      const [classRes, subjectRes, allSubjectsRes] = await Promise.all([
        API.get(`/assessment-students/${a.id}`),
        API.get(`/assessments/${a.id}/subjects`),
        API.get(`/subjects`),
      ]);
      if (seq !== loadSeq.current) return;
      const assessmentSubjects = Array.isArray(subjectRes.data) ? subjectRes.data : [];
      const allSubjects = Array.isArray(allSubjectsRes.data) ? allSubjectsRes.data : [];
      setSubjects(assessmentSubjects.length > 0 ? assessmentSubjects : allSubjects);
      const studentList = Array.isArray(classRes.data) ? classRes.data : [];
      setClasses([...new Set(studentList.map((s) => s.studentClass))].map((c) => ({ studentClass: c })));
    } catch (err) {
      console.error(err);
      notify("Could not load this assessment.", "error");
    }
  };

  /* ================= LOAD A CLASS (students + saved marks together) ================= */
  const loadTable = async (cls, subject) => {
    resetTable();
    const seq = loadSeq.current;
    setLoadingClass(true); setLoadingMarks(true);
    try {
      const [studentsRes, marksRes] = await Promise.all([
        API.get(`/assessment-students/${selected.id}`, { params: { classLevel: cls } }),
        API.get(`/marks/${selected.id}`, { params: { subjectId: subject.id } }),
      ]);
      if (seq !== loadSeq.current) return; // the office picked something else meanwhile
      const list = Array.isArray(studentsRes.data) ? studentsRes.data : [];
      const marksList = Array.isArray(marksRes.data) ? marksRes.data : marksRes.data?.data || marksRes.data?.marks || [];
      const map = {};
      list.forEach((s) => {
        const found = marksList.find((m) => String(m.studentId) === String(s.id));
        const v = found ? (found.rawScore ?? found.score) : null;
        map[s.id] = v == null ? "" : String(v);
      });
      setStudents(list);
      setDraftMarks(map);
      setSavedMarks(map);
    } catch (err) {
      console.error("LOAD MARKS ERROR:", err);
      if (seq === loadSeq.current) notify("Could not load the class list and its saved marks. Try again.", "error");
    } finally {
      if (seq === loadSeq.current) { setLoadingMarks(false); setLoadingClass(false); }
    }
  };

  const selectSubject = (subject) => {
    setSelectedSubject(subject);
    if (selectedClass) loadTable(selectedClass, subject);
    else resetTable();
  };
  const selectClass = (cls) => {
    if (!selectedSubject) { notify("Select a subject first.", "error"); return; }
    setSelectedClass(cls);
    loadTable(cls, selectedSubject);
  };

  const max = Number(selected?.totalMarks) > 0 ? Number(selected.totalMarks) : 100;

  /* ================= CHANGE MARK ================= */
  const checkMark = (v) => (!blank(v) && (!Number.isFinite(Number(v)) || Number(v) < 0 || Number(v) > max) ? `0 to ${max}` : "");
  const changeMark = (studentId, value) => {
    // digits and one decimal point, so "7." and "7.5" can be typed; blank stays blank
    let v = String(value).replace(/[^\d.]/g, "");
    const dot = v.indexOf(".");
    if (dot >= 0) v = v.slice(0, dot + 1) + v.slice(dot + 1).replace(/\./g, "");
    setDraftMarks((prev) => ({ ...prev, [studentId]: v }));
    setErrors((prev) => {
      const n = { ...prev };
      const e = checkMark(v);
      if (e) n[studentId] = e; else delete n[studentId];
      return n;
    });
  };

  /* ================= KEY NAV ================= */
  const handleKeyNav = (e, index) => {
    const ids = students.map((s) => s.id);
    const go = (id) => { if (id != null && inputRefs.current[id]) inputRefs.current[id].focus(); };
    if (e.key === "Enter" || e.key === "ArrowDown") { e.preventDefault(); go(ids[index + 1]); }
    if (e.key === "ArrowUp") { e.preventDefault(); go(ids[index - 1]); }
  };

  /* ================= TEMPLATE ================= */
  const downloadTemplate = () => {
    if (!students.length) { notify("Select a class first.", "error"); return; }
    const ws = XLSX.utils.json_to_sheet(students.map((s) => ({ "Student ID": s.id, "Student Name": s.name, Marks: shown(draftMarks[s.id]) })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Marks_Template");
    const safe = `${selected?.name || "assessment"}-${selectedSubject?.name || ""}-${selectedClass || ""}`.replace(/[^\w-]+/g, "_");
    XLSX.writeFile(wb, `marks_${safe}.xlsx`);
  };

  /* ================= EXCEL UPLOAD ================= */
  const handleExcelUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const workbook = XLSX.read(new Uint8Array(event.target.result), { type: "array" });
      const json = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]]);
      const preview = json.map((row) => {
        const id = row["Student ID"];
        const name = String(row["Student Name"] || row.Name || "").toLowerCase().trim();
        const raw = row.Marks ?? row.Score; // a real 0 is kept (no "||" fall-through)
        const byName = name ? students.filter((s) => String(s.name || "").toLowerCase().trim() === name) : [];
        const st = (!blank(id) && students.find((s) => String(s.id) === String(id).trim())) || (byName.length === 1 ? byName[0] : null);
        const score = blank(raw) ? "" : String(raw).trim();
        const base = { studentId: st?.id ?? null, name: st?.name || name, score };
        if (!st && byName.length > 1) return { ...base, matched: false, tone: "danger", note: `Name matches ${byName.length} students: add the Student ID` };
        if (!st) return { ...base, matched: false, tone: "danger", note: "Not in this class" };
        if (checkMark(score)) return { ...base, matched: false, tone: "danger", note: `Must be 0 to ${max}` };
        if (blank(score)) {
          return !blank(savedMarks[st.id])
            ? { ...base, matched: true, tone: "warning", note: `Will clear the saved mark (${savedMarks[st.id]})` }
            : { ...base, matched: false, tone: "neutral", note: "Empty: no change" };
        }
        return { ...base, matched: true, tone: "success", note: "Matched" };
      });
      const seen = new Map();
      preview.forEach((r) => { if (r.studentId != null) seen.set(r.studentId, (seen.get(r.studentId) || 0) + 1); });
      setImportPreview(preview.map((r) => (r.studentId != null && seen.get(r.studentId) > 1 ? { ...r, matched: false, tone: "danger", note: "On more than one row: keep one" } : r)));
    };
    reader.readAsArrayBuffer(file);
  };

  /* ================= APPLY IMPORT ================= */
  const applyImportedMarks = () => {
    const map = {};
    importPreview.forEach((row) => { if (row.matched && row.studentId != null) map[row.studentId] = row.score; });
    setDraftMarks((prev) => ({ ...prev, ...map }));
    setErrors((prev) => { const n = { ...prev }; Object.keys(map).forEach((k) => delete n[k]); return n; });
    const clears = importPreview.filter((r) => r.matched && blank(r.score)).length;
    setImportPreview([]);
    notify(`Applied ${Object.keys(map).length} imported rows${clears ? ` (${clears} will clear a saved mark)` : ""}. Review them, then save.`);
  };

  /* ================= SAVE (only what changed; blank = no mark) ================= */
  const changed = students.filter((s) => shown(draftMarks[s.id]) !== shown(savedMarks[s.id]));
  const saveAll = async () => {
    if (!selected?.id || !selectedSubject?.id) { notify("Select an assessment and a subject first.", "error"); return; }
    if (loadingMarks || loadingClass) { notify("Wait for the saved marks to load.", "error"); return; }
    if (Object.keys(errors).length) { notify(`Some marks are out of range. Each must be from 0 to ${max}.`, "error"); return; }
    if (!changed.length) { notify("Nothing has changed."); return; }
    setSaving(true);
    const seq = loadSeq.current;
    try {
      const res = await API.post("/marks/save", {
        assessmentId: Number(selected.id),
        subjectId: Number(selectedSubject.id),
        data: changed.map((s) => ({ studentId: Number(s.id), rawScore: blank(draftMarks[s.id]) ? null : Number(draftMarks[s.id]) })),
      });
      notify(res.data?.message || "Marks saved.");
      if (seq === loadSeq.current) setSavedMarks((prev) => ({ ...prev, ...Object.fromEntries(changed.map((s) => [s.id, shown(draftMarks[s.id])])) }));
    } catch (err) {
      const data = err?.response?.data;
      if (Array.isArray(data?.errors)) {
        const n = {};
        data.errors.forEach((x) => { if (x.studentId) n[x.studentId] = x.message; });
        setErrors(n);
      }
      notify(data?.message || "Marks could not be saved. Try again.", "error");
    } finally {
      setSaving(false);
    }
  };

  const lockReason = lockReasonOf(selected);
  const locked = !selected || !!lockReason;
  const busy = loadingMarks || loadingClass;
  const matchedCount = importPreview.filter((r) => r.matched).length;
  const entered = students.filter((s) => !blank(draftMarks[s.id])).length;

  return (
    <Screen>
      <style>{ME_CSS}</style>
      <Toast toast={toast} />
      <PageHeader title="Marks entry" desc={mode === "paper" ? "Pick a main exam, paper and class, then type the marks or import them from Excel. To ask teachers for marks, open the exam in Main examinations." : "Pick an assessment, subject and class, then type the marks or import them from Excel. Leave a box empty for a student with no mark."} Icon={PenSquare} />

      {paperExams.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <Tabs value={mode} onChange={setMode} tabs={[{ key: "paper", label: "Main exams (paper and pen)" }, { key: "assessments", label: "Assessments" }]} />
        </div>
      )}

      {mode === "paper" && paperExams.length > 0 ? (
        <PaperMarksEntry exams={paperExams} onReload={() => loadPaperExams(false)} notify={notify} />
      ) : (<>
      <div className="me-steps">
        <Panel title={<StepTitle n={1} done={!!selected}>Assessment</StepTitle>} style={{ alignSelf: "start" }}>
          {assessments.length ? (
            <div className="me-chips">
              {assessments.map((a) => (
                <button key={a.id} type="button" className="me-chip" aria-pressed={selected?.id === a.id} onClick={() => selectAssessment(a)}>{a.name}</button>
              ))}
            </div>
          ) : <EmptyState Icon={ClipboardList} title="No assessments" hint="Create an assessment first. Exam papers are marked in the Main exams tab." />}
        </Panel>
        <Panel title={<StepTitle n={2} done={!!selectedSubject}>Subject</StepTitle>} style={{ alignSelf: "start" }}>
          {!selected ? <p className="dc-muted" style={{ margin: 0, fontSize: 13 }}>Choose an assessment first.</p> : subjects.length ? (
            <div className="me-chips">
              {subjects.map((s) => (
                <button key={s.id} type="button" className="me-chip" aria-pressed={Number(selectedSubject?.id) === Number(s.id)} onClick={() => selectSubject(s)}>{s.name}</button>
              ))}
            </div>
          ) : <EmptyState Icon={BookOpen} title="No subjects" />}
        </Panel>
        <Panel title={<StepTitle n={3} done={!!selectedClass}>Class</StepTitle>} style={{ alignSelf: "start" }}>
          {!selected ? <p className="dc-muted" style={{ margin: 0, fontSize: 13 }}>Choose an assessment first.</p> : (
            <div className="me-chips">
              {classes.map((c, i) => (
                <button key={i} type="button" className="me-chip" aria-pressed={selectedClass === c.studentClass} onClick={() => selectClass(c.studentClass)}>{c.studentClass}</button>
              ))}
            </div>
          )}
        </Panel>
      </div>

      {selected && lockReason && (
        <div className="dc-inline" data-tone="warning" style={{ marginTop: 0, marginBottom: 20 }}>
          <Lock size={15} style={{ color: "var(--warning)", flexShrink: 0 }} />
          <span className="dc-inline-text">{lockReason} Marks can be viewed but not changed.</span>
        </div>
      )}

      {importPreview.length > 0 && (
        <Panel
          title="Import preview"
          desc={`${matchedCount} of ${importPreview.length} rows can be applied to ${selectedClass || "this class"}.`}
          Icon={FileSpreadsheet}
          actions={<div className="me-tools"><Button onClick={() => setImportPreview([])}>Discard</Button><Button variant="primary" Icon={CheckCircle2} disabled={!matchedCount || locked} onClick={applyImportedMarks}>Apply {matchedCount} rows</Button></div>}
          style={{ marginBottom: 20 }}
        >
          <div className="dc-table-wrap">
            <table className="dc-table" aria-label="Import preview">
              <thead><tr><th>Name</th><th className="dc-num">Marks</th><th>Status</th></tr></thead>
              <tbody>
                {importPreview.map((r, i) => (
                  <tr key={i}>
                    <td>{r.name || "—"}</td>
                    <td className="dc-num">{r.score === "" ? "—" : r.score}</td>
                    <td><Badge tone={r.tone}>{r.note}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {students.length > 0 ? (
        <Panel
          title={`Marks · ${selectedSubject?.name || ""}`}
          desc={`${selectedClass} · ${entered} of ${students.length} entered · out of ${max}. Leave a box empty for a student with no mark. Press Enter or the arrow keys to move between boxes.`}
          Icon={Users}
          actions={
            <div className="me-tools">
              <input id="me-file" type="file" accept=".xlsx,.xls" hidden onChange={(e) => { handleExcelUpload(e); e.target.value = ""; }} />
              <Button Icon={Download} onClick={downloadTemplate}>Template</Button>
              <Button Icon={Upload} disabled={locked || busy} onClick={() => document.getElementById("me-file")?.click()}>Import Excel</Button>
              <Button variant="primary" Icon={Save} loading={saving} disabled={saving || locked || busy || !changed.length} onClick={saveAll}>
                {saving ? "Saving…" : busy ? "Loading…" : changed.length ? `Save ${changed.length} change${changed.length === 1 ? "" : "s"}` : "Saved"}
              </Button>
            </div>
          }
        >
          {busy && <p className="dc-muted" role="status" style={{ margin: "0 0 10px", fontSize: 12.5 }}>Loading saved marks…</p>}
          <div className="dc-table-wrap">
            <table className="dc-table me-table" data-no-export aria-label={`Marks for ${selectedSubject?.name || ""}, ${selectedClass}`}>
              <thead><tr><th>Student</th><th className="dc-num">Marks</th><th className="dc-num">%</th><th>Grade</th><th>Status</th></tr></thead>
              <tbody>
                {students.map((s, i) => {
                  const v = draftMarks[s.id];
                  const has = !blank(v) && Number.isFinite(Number(v));
                  const pct = has ? Math.round((Number(v) / max) * 1000) / 10 : null;
                  const grade = pct == null ? null : getGrade(pct);
                  const dirty = shown(v) !== shown(savedMarks[s.id]);
                  return (
                    <tr key={s.id}>
                      <td>{s.name}</td>
                      <td className="dc-num">
                        <input
                          ref={(el) => { inputRefs.current[s.id] = el; }}
                          className="dc-input me-score"
                          inputMode="decimal"
                          aria-label={`Marks for ${s.name}`}
                          aria-invalid={errors[s.id] ? "true" : undefined}
                          style={errors[s.id] ? { borderColor: "var(--destructive)" } : undefined}
                          value={shown(v)}
                          onChange={(e) => changeMark(s.id, e.target.value)}
                          onKeyDown={(e) => handleKeyNav(e, i)}
                          disabled={locked || busy}
                        />
                        {errors[s.id] && <span style={{ display: "block", fontSize: 11, color: "var(--destructive)", marginTop: 2 }}>{errors[s.id]}</span>}
                      </td>
                      <td className="dc-num">{pct == null ? "—" : `${pct}%`}</td>
                      <td>{grade ? <Badge tone={grade.tone}>{grade.g}</Badge> : <span className="dc-muted">—</span>}</td>
                      <td>{dirty ? <Badge tone="warning">{blank(v) ? "Will clear" : "Not saved"}</Badge> : !blank(v) ? <Badge tone="info">Saved</Badge> : <span className="dc-muted">No mark</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : busy ? (
        <Panel><p className="dc-muted" role="status" style={{ margin: 0, fontSize: 13 }}>Loading the class list…</p></Panel>
      ) : selected ? (
        <Panel><EmptyState Icon={ListChecks} title="Pick a subject and class" hint="The class list with mark boxes appears here." /></Panel>
      ) : null}
      </>)}
    </Screen>
  );
}
