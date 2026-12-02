import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ClipboardList, RefreshCw, Save, Search, Users, Target, Award, CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
import API from "../api";
import { Screen, PageHeader, Panel, MetricStrip, Badge, Button, EmptyState, Skeleton, Toast } from "./dashboard/DashboardKit";

/* =========================================================================
   EXAM MARKS
   Choose an assessment and class, then type scores straight into the table.
   Changes save automatically (0.7 s after you stop typing); "Save now" saves
   at once. A score above the "Out of" value, or not a number, is shown in red
   and is NOT saved until it is fixed.
========================================================================= */

/* ================= HELPERS ================= */
const calculatePercentage = (score, totalMarks = 100) => {
  const s = Number(score);
  const t = Number(totalMarks);
  if (isNaN(s) || isNaN(t) || t <= 0) return 0;
  return Math.round((s / t) * 100);
};

const calculateGrade = (p) => {
  if (p >= 75) return "Distinction";
  if (p >= 60) return "Credit";
  if (p >= 40) return "Pass";
  return "Fail";
};
const GRADE_TONE = { Distinction: "success", Credit: "info", Pass: "warning", Fail: "danger" };

const keyOf = (r) => `${r.studentId}-${r.subjectId}`;
const nameOf = (a) => a?.name || a?.title || `Assessment ${a?.id}`;
const timeOf = (t) => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const SAVE_DELAY = 700;

/* A typed value -> { ok, value, error } */
const parseScore = (text, total) => {
  const t = String(text ?? "").trim();
  if (t === "") return { ok: false, error: "Enter a score" };
  const n = Number(t);
  if (!Number.isFinite(n)) return { ok: false, error: "Not a number" };
  if (n < 0) return { ok: false, error: "Cannot be below 0" };
  if (total > 0 && n > total) return { ok: false, error: `Above the maximum of ${total}` };
  return { ok: true, value: n };
};

const CSS = `
.mt-filters { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; }
.mt-filters .dc-field { flex: 1 1 200px; }
.mt-filters .dc-field.is-narrow { flex: 0 1 120px; }
.mt-score { display: inline-flex; align-items: center; gap: 6px; }
.mt-score .dc-cell-input { width: 84px; min-width: 0; text-align: right; border-color: var(--border); font-variant-numeric: tabular-nums; font-weight: 600; }
.mt-score .dc-cell-input:hover { border-color: var(--border-strong); }
.mt-score .dc-cell-input:focus { border-color: var(--primary); }
.mt-score .dc-cell-input[aria-invalid='true'] { border-color: var(--destructive); background: var(--destructive-tint); }
.mt-err { font-size: 11.5px; color: var(--destructive); margin-top: 3px; white-space: normal; }
/* "/ 30" and the error line are drawn with ::after, so the cell holds no text of its own and the
   PDF / CSV export (utils/tableExport cellText) reads the score from the input instead of "/ 30". */
.mt-err::after { content: attr(data-msg); }
.mt-of { font-size: 12px; color: var(--text-muted); }
.mt-of::after { content: "/ " attr(data-of); }
.mt-status { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 500; color: var(--text-muted); white-space: nowrap; }
.mt-status[data-tone='danger'] { color: var(--destructive); }
.mt-status[data-tone='success'] { color: var(--success); }
.mt-spin { animation: mtSpin 1s linear infinite; }
@keyframes mtSpin { to { transform: rotate(360deg); } }
`;

/* ================= COMPONENT ================= */
export default function MarksTable() {
  const [assessments, setAssessments] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjectsMap, setSubjectsMap] = useState({});
  const [studentsMap, setStudentsMap] = useState({});
  const [metaLoading, setMetaLoading] = useState(true);
  const [metaError, setMetaError] = useState("");

  const [assessmentId, setAssessmentId] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [search, setSearch] = useState("");

  const [rows, setRows] = useState([]);             // { studentId, subjectId, rawScore }
  const [drafts, setDrafts] = useState({});          // key -> text while a box is being edited
  const [totalMarks, setTotalMarks] = useState(100);
  const [totalText, setTotalText] = useState("100");

  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [save, setSave] = useState({ state: "idle", at: null, error: "" }); // idle | dirty | saving | saved | error
  const [toast, setToast] = useState(null);

  const saveTimer = useRef(null);
  const pending = useRef(null);  // { assessmentId, rows } waiting for the debounce
  const inFlight = useRef(null); // promise of the save that is running
  const loadReq = useRef(0);

  const notify = (msg, type = "success") => { setToast({ msg, type, id: Date.now() }); setTimeout(() => setToast(null), 3200); };

  /* ================= LOAD META ================= */
  const loadMeta = useCallback(async () => {
    setMetaLoading(true); setMetaError("");
    try {
      const [a, c, s, st] = await Promise.all([API.get("/assessments"), API.get("/student-classes"), API.get("/subjects"), API.get("/students")]);
      setAssessments(a.data || []);
      setClasses(c.data || []);
      const sub = {}; (s.data || []).forEach((x) => { sub[x.id] = x.name; });
      setSubjectsMap(sub);
      const stu = {}; (st.data || []).forEach((x) => { stu[x.id] = { name: x.name, adm: x.admissionNo }; });
      setStudentsMap(stu);
    } catch (err) {
      console.error("Meta load error:", err);
      setMetaError("Assessments, classes and students could not be loaded.");
    } finally {
      setMetaLoading(false);
    }
  }, []);
  useEffect(() => { loadMeta(); }, [loadMeta]);

  /* ================= SAVE ================= */
  const post = useCallback(async (aid, list) => {
    await API.post("/marks/save", {
      assessmentId: aid,
      data: list.map((r) => ({ studentId: r.studentId, subjectId: r.subjectId, rawScore: Number(r.rawScore || 0) })),
    });
  }, []);

  // Runs the queued save (if any). Saves never overlap: a new one waits for the running one.
  const flush = useCallback(async () => {
    if (saveTimer.current) { clearTimeout(saveTimer.current); saveTimer.current = null; }
    if (inFlight.current) await inFlight.current.catch(() => {});
    const job = pending.current;
    if (!job) return true;
    pending.current = null;
    setSave((s) => ({ ...s, state: "saving", error: "" }));
    const p = post(job.assessmentId, job.rows);
    inFlight.current = p;
    try {
      await p;
      if (!pending.current) setSave({ state: "saved", at: Date.now(), error: "" });
      return true;
    } catch (err) {
      console.error("Save error:", err);
      if (!pending.current) pending.current = job; // keep it so "Retry" / next edit sends it again
      setSave({ state: "error", at: null, error: err?.response?.data?.message || "Marks could not be saved." });
      return false;
    } finally {
      if (inFlight.current === p) inFlight.current = null;
    }
  }, [post]);

  const queueSave = (aid, list) => {
    pending.current = { assessmentId: aid, rows: list };
    setSave((s) => ({ ...s, state: "dirty" }));
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flush, SAVE_DELAY);
  };

  // Warn before leaving with unsaved marks; save what is queued when the screen closes.
  const dirty = save.state === "dirty" || save.state === "saving" || save.state === "error";
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => () => { if (pending.current) flush(); }, [flush]);

  /* ================= LOAD MARKS (when the assessment or class changes) ================= */
  const loadMarks = useCallback(async () => {
    if (!assessmentId) return;
    await flush(); // never drop typed marks when switching
    const req = ++loadReq.current;
    setLoading(true); setLoadError("");
    try {
      const qs = classFilter ? `?classLevel=${encodeURIComponent(classFilter)}` : "";
      const res = await API.get(`/marks/${encodeURIComponent(assessmentId)}${qs}`);
      if (req !== loadReq.current) return;
      const data = res.data || [];
      const a = assessments.find((x) => String(x.id) === String(assessmentId));
      const total = Number(data[0]?.totalMarks || a?.totalMarks || 100) || 100;
      setTotalMarks(total); setTotalText(String(total));
      setRows(data.map((m) => ({ studentId: m.studentId, subjectId: m.subjectId, rawScore: Number(m.rawScore ?? m.score ?? 0) })));
      setDrafts({});
      setSave({ state: "idle", at: null, error: "" });
    } catch (err) {
      if (req !== loadReq.current) return;
      console.error("Load marks error:", err);
      setLoadError(err?.response?.data?.message || "Marks could not be loaded.");
    } finally {
      if (req === loadReq.current) setLoading(false);
    }
  }, [assessmentId, classFilter, assessments, flush]);

  useEffect(() => {
    if (!assessmentId) { setRows([]); setDrafts({}); return; }
    loadMarks();
  }, [assessmentId, classFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ================= EDIT ================= */
  const handleChange = (row, text) => {
    const k = keyOf(row);
    setDrafts((d) => ({ ...d, [k]: text }));
    const p = parseScore(text, totalMarks);
    if (!p.ok) return; // shown in red, not saved
    const next = rows.map((r) => (keyOf(r) === k ? { ...r, rawScore: p.value } : r));
    setRows(next);
    queueSave(assessmentId, next);
  };
  const handleBlur = (row) => {
    const k = keyOf(row);
    // Leaving the box shows the stored score: a valid entry is already stored, and an
    // empty or invalid one is dropped so the last saved score comes back.
    if (drafts[k] !== undefined) setDrafts((d) => { const n = { ...d }; delete n[k]; return n; });
  };

  const onTotal = (text) => {
    setTotalText(text);
    const n = Number(text);
    if (Number.isFinite(n) && n > 0) setTotalMarks(n);
  };

  const saveNow = async () => {
    if (!assessmentId) return;
    if (!pending.current) pending.current = { assessmentId, rows };
    const ok = await flush();
    notify(ok ? "Marks saved" : "Marks could not be saved", ok ? "success" : "error");
  };

  /* ================= VIEW ================= */
  const view = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows
      .filter((r) => !subjectFilter || String(r.subjectId) === String(subjectFilter))
      .filter((r) => {
        if (!q) return true;
        const s = studentsMap[r.studentId] || {};
        return (s.name || "").toLowerCase().includes(q) || String(s.adm || "").toLowerCase().includes(q);
      })
      .map((r) => {
        const percentage = calculatePercentage(r.rawScore, totalMarks);
        return { ...r, percentage, grade: calculateGrade(percentage), student: studentsMap[r.studentId] || {}, subject: subjectsMap[r.subjectId] || "Unknown" };
      })
      .sort((a, b) => (a.student.name || "").localeCompare(b.student.name || "") || String(a.subject).localeCompare(String(b.subject)));
  }, [rows, subjectFilter, search, studentsMap, subjectsMap, totalMarks]);

  const summary = useMemo(() => {
    if (!view.length) return null;
    const mean = view.reduce((a, r) => a + r.percentage, 0) / view.length;
    const pass = view.filter((r) => r.percentage >= 40).length;
    const dist = view.filter((r) => r.grade === "Distinction").length;
    const studentsCount = new Set(view.map((r) => r.studentId)).size;
    return { mean, passRate: (pass / view.length) * 100, dist, studentsCount };
  }, [view]);

  const invalidCount = Object.entries(drafts).filter(([, t]) => !parseScore(t, totalMarks).ok).length;
  const assessment = assessments.find((a) => String(a.id) === String(assessmentId));

  const status = (() => {
    if (!assessmentId) return null;
    if (save.state === "saving") return <span className="mt-status" role="status"><Loader2 size={14} className="mt-spin" /> Saving…</span>;
    if (save.state === "dirty") return <span className="mt-status" role="status">Unsaved changes</span>;
    if (save.state === "error") return <span className="mt-status" data-tone="danger" role="alert"><AlertTriangle size={14} /> Not saved</span>;
    if (save.state === "saved") return <span className="mt-status" data-tone="success" role="status"><CheckCircle2 size={14} /> Saved {timeOf(save.at)}</span>;
    return <span className="mt-status">All changes saved</span>;
  })();

  /* ================= UI ================= */
  return (
    <Screen>
      <style>{CSS}</style>
      <Toast toast={toast} />
      <PageHeader
        title="Exam marks"
        desc="Enter and correct scores. Changes save automatically."
        actions={
          <>
            {status}
            <Button size="sm" Icon={RefreshCw} onClick={loadMarks} disabled={!assessmentId || loading}>Reload</Button>
            <Button size="sm" variant="primary" Icon={Save} onClick={saveNow} disabled={!assessmentId || !rows.length || save.state === "saving"}>
              {save.state === "error" ? "Retry save" : "Save now"}
            </Button>
          </>
        }
      />

      {metaError && (
        <div className="dc-alert" role="alert"><AlertTriangle size={16} /><span style={{ flex: 1 }}>{metaError}</span><Button size="sm" onClick={loadMeta}>Try again</Button></div>
      )}
      {save.state === "error" && (
        <div className="dc-alert" role="alert"><AlertTriangle size={16} /><span style={{ flex: 1 }}>{save.error} Your typed marks are kept on this page.</span><Button size="sm" onClick={saveNow}>Retry</Button></div>
      )}

      <Panel style={{ marginBottom: 20 }}>
        <div className="mt-filters">
          <label className="dc-field">
            <span className="dc-field-label">Assessment</span>
            <select className="dc-select" value={assessmentId} onChange={(e) => setAssessmentId(e.target.value)} disabled={metaLoading}>
              <option value="">{metaLoading ? "Loading…" : "Choose an assessment"}</option>
              {assessments.map((a) => <option key={a.id} value={a.id}>{nameOf(a)}</option>)}
            </select>
          </label>
          <label className="dc-field">
            <span className="dc-field-label">Class</span>
            <select className="dc-select" value={classFilter} onChange={(e) => setClassFilter(e.target.value)} disabled={metaLoading}>
              <option value="">All classes</option>
              {classes.map((c, i) => <option key={c.studentClass || i} value={c.studentClass}>{c.studentClass}</option>)}
            </select>
          </label>
          <label className="dc-field">
            <span className="dc-field-label">Subject</span>
            <select className="dc-select" value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} disabled={metaLoading}>
              <option value="">All subjects</option>
              {Object.entries(subjectsMap).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <label className="dc-field is-narrow">
            <span className="dc-field-label">Out of</span>
            <input className="dc-input" type="number" min="1" inputMode="numeric" value={totalText} onChange={(e) => onTotal(e.target.value)}
              aria-invalid={!(Number(totalText) > 0)} title="Maximum score. Used for the percentage and grade." />
          </label>
          <label className="dc-field">
            <span className="dc-field-label">Find a student</span>
            <span className="dc-input-wrap">
              <Search size={15} />
              <input className="dc-input" type="search" placeholder="Name or admission no." value={search} onChange={(e) => setSearch(e.target.value)} />
            </span>
          </label>
        </div>
      </Panel>

      {loadError && (
        <div className="dc-alert" role="alert"><AlertTriangle size={16} /><span style={{ flex: 1 }}>{loadError}</span><Button size="sm" onClick={loadMarks}>Try again</Button></div>
      )}

      {!assessmentId ? (
        <Panel><EmptyState Icon={ClipboardList} title="Choose an assessment" hint="Pick an assessment above. Its marks load straight away." /></Panel>
      ) : (
        <>
          <div style={{ marginBottom: 20 }}>
            <MetricStrip
              loading={loading && !rows.length}
              items={[
                { label: "Students", Icon: Users, value: summary?.studentsCount ?? 0, foot: `${view.length} entries` },
                { label: "Mean", Icon: Target, value: summary ? summary.mean.toFixed(1) : "—", suffix: summary ? "%" : undefined, foot: `Out of ${totalMarks}` },
                { label: "Pass rate", Icon: CheckCircle2, value: summary ? summary.passRate.toFixed(1) : "—", suffix: summary ? "%" : undefined, foot: "40% and above" },
                { label: "Distinctions", Icon: Award, value: summary?.dist ?? 0, foot: "75% and above" },
              ]}
            />
          </div>

          <Panel
            title="Marks"
            Icon={ClipboardList}
            desc={[assessment && nameOf(assessment), classFilter || "All classes", subjectFilter && subjectsMap[subjectFilter]].filter(Boolean).join(" · ")}
            actions={invalidCount > 0 ? <Badge tone="danger">{invalidCount} to fix</Badge> : null}
          >
            {loading && !rows.length ? (
              <Skeleton h={240} r={10} />
            ) : !view.length ? (
              <EmptyState Icon={ClipboardList} title={rows.length ? "No marks match" : "No marks yet"} hint={rows.length ? "Change the subject or search." : "No marks have been entered for this assessment and class."} />
            ) : (
              <div className="dc-table-wrap" style={{ maxHeight: 620 }}>
                <table className="dc-table" aria-label="Exam marks">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Adm No</th>
                      <th>Subject</th>
                      <th style={{ textAlign: "right" }}>Score</th>
                      <th style={{ textAlign: "right" }}>%</th>
                      <th>Grade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {view.map((r) => {
                      const k = keyOf(r);
                      const text = drafts[k] ?? String(r.rawScore ?? "");
                      const p = drafts[k] !== undefined ? parseScore(drafts[k], totalMarks) : { ok: true };
                      return (
                        <tr key={k}>
                          <td style={{ fontWeight: 500 }}>{r.student.name || "—"}</td>
                          <td className="dc-muted">{r.student.adm || "—"}</td>
                          <td>{r.subject}</td>
                          <td style={{ textAlign: "right" }}>
                            <span className="mt-score">
                              <input
                                className="dc-cell-input"
                                type="number"
                                inputMode="decimal"
                                min="0"
                                max={totalMarks}
                                value={text}
                                aria-label={`Score for ${r.student.name || "student"}, ${r.subject}, out of ${totalMarks}${p.ok ? "" : `. ${p.error}`}`}
                                aria-invalid={!p.ok}
                                title={p.ok ? undefined : p.error}
                                onChange={(e) => handleChange(r, e.target.value)}
                                onBlur={() => handleBlur(r)}
                              />
                              <span className="mt-of" data-of={totalMarks} aria-hidden="true" />
                            </span>
                            {!p.ok && <div className="mt-err" data-msg={p.error} aria-hidden="true" />}
                          </td>
                          <td className="dc-num" style={{ textAlign: "right", fontWeight: 600 }}>{r.percentage}%</td>
                          <td><Badge tone={GRADE_TONE[r.grade]}>{r.grade}</Badge></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </>
      )}
    </Screen>
  );
}
