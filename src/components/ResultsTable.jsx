import React, { useEffect, useMemo, useState } from "react";
import { FileBarChart, Gauge, School, BookOpen, Users, RefreshCw, Medal, AlertTriangle, ListFilter } from "lucide-react";
import API from "../api";
import { round2, fmt2 } from "../utils/format";
import { Screen, PageHeader, Panel, MetricStrip, Badge, Button, EmptyState, Skeleton, ProgressBar } from "./dashboard/DashboardKit";

/* =========================================================================
   RESULTS DASHBOARD (file: ResultsTable.jsx, default export ResultsDashboard)

   Was: a black page with a shouting all-caps emoji title, emoji in every
   select placeholder and label, solid red /
   yellow / green summary blocks, medal emoji for the top three, and cards
   with raw <h3>/<p> tags. The first load had no error handling (one failed
   request = unhandled promise, empty page), and progress bars could run past
   100 %.
   Now: the dashboard page —
     • kit header with a "Reload" action;
     • a filter panel: Assessment · Class · Subject as labelled kit selects;
     • a metric strip: Average, Best class (with its mean), Best subject (with
       its mean), Students ranked;
     • "Class ranking" as a labelled admin table (the app's automatic
       PDF/CSV toolbar picks it up, UI_RULES §4): rank (top three marked
       with a medal icon), student, adm. no., class, subjects, average with a
       bar, grade badge;
     • "By class" and "By subject" — the means that the old "leader" boxes
       summarised, now listed in order with bars;
     • kit skeletons while loading, an empty state before an assessment is
       chosen / when nothing matches, and an error alert with "Try again".
   Grade bands (75/60/50/40), averages and the API calls are unchanged.
   No props.
========================================================================= */

/* ================= GRADE SYSTEM ================= */
const getGrade = (avg) => {
  if (avg >= 75) return { g: "A", tone: "success" };
  if (avg >= 60) return { g: "B", tone: "success" };
  if (avg >= 50) return { g: "C", tone: "info" };
  if (avg >= 40) return { g: "D", tone: "warning" };
  return { g: "E", tone: "danger" };
};

const CSS = `
.rd-filters { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)) auto; gap: 14px; align-items: end; }
@media (max-width: 860px) { .rd-filters { grid-template-columns: 1fr 1fr; } }
@media (max-width: 520px) { .rd-filters { grid-template-columns: 1fr; } }
.rd-stack { display: grid; gap: 20px; margin-top: 20px; }
.rd-stack > .dc-metrics { margin: 0; }
.rd-pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 360px), 1fr)); gap: 20px; }
.rd-rank { display: inline-flex; align-items: center; gap: 6px; font-variant-numeric: tabular-nums; font-weight: 600; }
.rd-rank svg { color: var(--warning); }
.rd-rank[data-pos="2"] svg { color: var(--text-muted); }
.rd-rank[data-pos="3"] svg { color: #B45309; }
.rd-avg { display: flex; align-items: center; gap: 10px; min-width: 150px; }
.rd-avg .dc-bar { flex: 1; }
.rd-avg span { font-variant-numeric: tabular-nums; font-weight: 600; min-width: 46px; text-align: right; }
.rd-mean-row { display: grid; grid-template-columns: minmax(0, 1fr) 140px 52px; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid var(--border); font-size: 13.5px; }
.rd-mean-row:first-child { border-top: 0; padding-top: 2px; }
.rd-mean-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rd-mean-val { text-align: right; font-variant-numeric: tabular-nums; font-weight: 600; }
@media (max-width: 520px) { .rd-mean-row { grid-template-columns: minmax(0, 1fr) 80px 48px; } }
.rd-name { font-weight: 500; color: var(--text); }
`;

/* ================= MAIN ================= */
export default function ResultsDashboard() {
  const [assessmentId, setAssessmentId] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");

  const [marks, setMarks] = useState([]);
  const [students, setStudents] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [assessments, setAssessments] = useState([]);

  const [booting, setBooting] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  /* ================= LOAD DATA ================= */
  const boot = async () => {
    setError("");
    setBooting(true);
    try {
      const [a, s, sub] = await Promise.all([
        API.get("/assessments"),
        API.get("/students"),
        API.get("/subjects"),
      ]);
      setAssessments(a.data || []);
      setStudents(s.data || []);
      setSubjects(sub.data || []);
    } catch (err) {
      console.log(err);
      setError("Could not load assessments, students and subjects.");
    } finally {
      setBooting(false);
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { boot(); }, []);

  /* ================= LOAD MARKS ================= */
  const load = async () => {
    if (!assessmentId) return;

    try {
      setLoading(true);
      setError("");

      const res = await API.get(
        `/marks/${assessmentId}?classLevel=${classFilter}&subjectId=${subjectFilter}`
      );

      setMarks(res.data || []);
    } catch (err) {
      console.log(err);
      setError("Could not load the results for this assessment.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assessmentId, classFilter, subjectFilter]);

  /* ================= MAPS ================= */
  const studentMap = useMemo(() => {
    const m = {};
    students.forEach((s) => (m[s.id] = s));
    return m;
  }, [students]);

  const subjectMap = useMemo(() => {
    const m = {};
    subjects.forEach((s) => (m[s.id] = s));
    return m;
  }, [subjects]);

  /* ================= GROUP STUDENTS ================= */
  const studentResults = useMemo(() => {
    const map = {};

    marks.forEach((m) => {
      if (!map[m.studentId]) map[m.studentId] = [];
      map[m.studentId].push(Number(m.score || 0));
    });

    return Object.keys(map).map((id) => {
      const scores = map[id];
      const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
      const grade = getGrade(avg);
      const s = studentMap[id];

      return {
        id,
        name: s?.name || "Unknown",
        adm: s?.admissionNo || "-",
        class: s?.studentClass || s?.classLevel,
        avg: round2(avg),
        grade: grade.g,
        tone: grade.tone,
        total: scores.length,
      };
    });
  }, [marks, studentMap]);

  /* ================= CLASS OPTIONS ================= */
  const classOptions = useMemo(() => {
    const set = new Set(students.map((s) => s.studentClass || s.classLevel).filter(Boolean));
    return Array.from(set);
  }, [students]);

  /* ================= CLASS RESULTS ================= */
  const classResults = useMemo(() => {
    const map = {};

    marks.forEach((m) => {
      const student = studentMap[m.studentId];
      const cls = student?.studentClass || student?.classLevel;
      if (!cls) return;
      if (!map[cls]) map[cls] = { total: 0, count: 0 };
      map[cls].total += Number(m.score || 0);
      map[cls].count += 1;
    });

    return Object.entries(map)
      .map(([cls, v]) => ({ class: cls, mean: v.count ? v.total / v.count : 0 }))
      .sort((a, b) => b.mean - a.mean);
  }, [marks, studentMap]);

  const bestClass = classResults.reduce((a, b) => (b.mean > (a?.mean || 0) ? b : a), null);

  /* ================= SUBJECT RESULTS ================= */
  const subjectResults = useMemo(() => {
    const map = {};

    marks.forEach((m) => {
      const sub = subjectMap[m.subjectId]?.name || "Unknown";
      if (!map[sub]) map[sub] = { total: 0, count: 0 };
      map[sub].total += Number(m.score || 0);
      map[sub].count += 1;
    });

    return Object.entries(map)
      .map(([sub, v]) => ({ subject: sub, mean: v.count ? v.total / v.count : 0 }))
      .sort((a, b) => b.mean - a.mean);
  }, [marks, subjectMap]);

  const bestSubject = subjectResults.reduce((a, b) => (b.mean > (a?.mean || 0) ? b : a), null);

  /* ================= SORTED RANK ================= */
  const ranked = [...studentResults]
    .sort((a, b) => b.avg - a.avg)
    .map((s, i) => ({ ...s, pos: i + 1 }));

  /* ================= SUMMARY ================= */
  const avg = marks.reduce((a, b) => a + Number(b.score || 0), 0) / (marks.length || 1);
  const hasData = marks.length > 0;
  const assessmentName = assessments.find((a) => String(a.id) === String(assessmentId))?.name;

  return (
    <Screen>
      <style>{CSS}</style>
      <PageHeader
        title="Student results"
        desc={assessmentName ? `${assessmentName}${classFilter ? ` · ${classFilter}` : ""}` : "Choose an assessment to see averages, grades and the class ranking."}
        Icon={FileBarChart}
        actions={<Button Icon={RefreshCw} onClick={load} disabled={!assessmentId || loading} loading={loading}>Reload</Button>}
      />

      {error && (
        <div className="dc-alert" role="alert">
          <AlertTriangle size={16} /><span style={{ flex: 1 }}>{error}</span>
          <Button size="sm" onClick={() => (students.length ? load() : boot())}>Try again</Button>
        </div>
      )}

      {/* ================= FILTERS ================= */}
      <Panel title="Filters" Icon={ListFilter}>
        <div className="rd-filters">
          <label className="dc-field">
            <span className="dc-field-label">Assessment</span>
            <select className="dc-select" value={assessmentId} onChange={(e) => setAssessmentId(e.target.value)} disabled={booting}>
              <option value="">{booting ? "Loading…" : "Choose an assessment"}</option>
              {assessments.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
          <label className="dc-field">
            <span className="dc-field-label">Class</span>
            <select className="dc-select" value={classFilter} onChange={(e) => setClassFilter(e.target.value)} disabled={booting}>
              <option value="">All classes</option>
              {classOptions.map((c, i) => <option key={i} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="dc-field">
            <span className="dc-field-label">Subject</span>
            <select className="dc-select" value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} disabled={booting}>
              <option value="">All subjects</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <Button variant="primary" Icon={RefreshCw} onClick={load} disabled={!assessmentId || loading} loading={loading}>Load results</Button>
        </div>
      </Panel>

      {!assessmentId ? (
        <div className="rd-stack">
          <Panel><EmptyState Icon={FileBarChart} title="No assessment chosen" hint="Pick an assessment above to load its results." /></Panel>
        </div>
      ) : (
        <div className="rd-stack">
          {/* ================= SUMMARY ================= */}
          <MetricStrip
            loading={loading}
            items={[
              { label: "Average", value: hasData ? Math.floor(avg + 1e-9) : "—", suffix: hasData ? "%" : undefined, Icon: Gauge, foot: `${marks.length} mark${marks.length === 1 ? "" : "s"}` },
              { label: "Best class", value: bestClass?.class || "—", Icon: School, foot: bestClass ? `Mean ${fmt2(bestClass.mean)}` : "—" },
              { label: "Best subject", value: bestSubject?.subject || "—", Icon: BookOpen, foot: bestSubject ? `Mean ${fmt2(bestSubject.mean)}` : "—" },
              { label: "Students ranked", value: ranked.length, Icon: Users, foot: classFilter || "All classes" },
            ]}
          />

          {/* ================= LEADERBOARD ================= */}
          <Panel title="Class ranking" Icon={Medal} desc="Ranked by average across the selected subjects.">
            {loading ? (
              <div style={{ display: "grid", gap: 10 }}>{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} h={34} />)}</div>
            ) : !hasData ? (
              <EmptyState Icon={Users} title="No results yet" hint="Nothing has been marked for this assessment and filter." />
            ) : (
              <div className="dc-table-wrap" style={{ maxHeight: 560 }}>
                <table className="dc-table" aria-label={`Class ranking${assessmentName ? ` — ${assessmentName}` : ""}`}>
                  <thead>
                    <tr>
                      <th style={{ width: 70 }}>Rank</th>
                      <th>Student</th>
                      <th>Adm. no.</th>
                      <th>Class</th>
                      <th className="dc-num">Subjects</th>
                      <th>Average</th>
                      <th>Grade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ranked.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <span className="rd-rank" data-pos={s.pos}>
                            {s.pos}{s.pos <= 3 && <Medal size={14} aria-label={["Gold", "Silver", "Bronze"][s.pos - 1]} />}
                          </span>
                        </td>
                        <td className="rd-name">{s.name}</td>
                        <td className="dc-muted">{s.adm}</td>
                        <td>{s.class || "—"}</td>
                        <td className="dc-num">{s.total}</td>
                        <td>
                          <div className="rd-avg">
                            <ProgressBar value={Math.min(100, Math.max(0, s.avg))} tone={s.tone} />
                            <span>{fmt2(s.avg)}</span>
                          </div>
                        </td>
                        <td><Badge tone={s.tone}>{s.grade}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          {/* ================= CLASS / SUBJECT ================= */}
          {hasData && !loading && (
            <div className="rd-pair">
              <Panel title="By class" Icon={School} desc="Mean mark per class, highest first.">
                {classResults.length ? classResults.map((c) => (
                  <div key={c.class} className="rd-mean-row">
                    <span className="rd-mean-name" title={c.class}>{c.class}</span>
                    <ProgressBar value={Math.min(100, c.mean)} tone={getGrade(c.mean).tone} />
                    <span className="rd-mean-val">{fmt2(c.mean)}</span>
                  </div>
                )) : <p className="dc-muted" style={{ margin: 0, fontSize: 13 }}>No class information on these marks.</p>}
              </Panel>
              <Panel title="By subject" Icon={BookOpen} desc="Mean mark per subject, highest first.">
                {subjectResults.map((s) => (
                  <div key={s.subject} className="rd-mean-row">
                    <span className="rd-mean-name" title={s.subject}>{s.subject}</span>
                    <ProgressBar value={Math.min(100, s.mean)} tone={getGrade(s.mean).tone} />
                    <span className="rd-mean-val">{fmt2(s.mean)}</span>
                  </div>
                ))}
              </Panel>
            </div>
          )}
        </div>
      )}
    </Screen>
  );
}
