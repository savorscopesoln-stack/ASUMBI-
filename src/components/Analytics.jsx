import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import API from "../api";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { BarChart3, Users, Target, TrendingUp, TrendingDown, ShieldAlert, RefreshCw, X, ClipboardList, AlertTriangle } from "lucide-react";
import { round2, fmt2 } from "../utils/format";
import { Screen, PageHeader, Panel, MetricStrip, Badge, Button, EmptyState, Skeleton, ProgressBar } from "./dashboard/DashboardKit";

/* =========================================================================
   PERFORMANCE ANALYTICS
   Pick an assessment (and optionally a class) to see the mean, highest and
   lowest scores, pass rate, average per subject, a risk overview and a
   per-student table. Click a student for their details. Marks refresh every
   15 seconds while the tab is visible.
========================================================================= */

/* ================= AI ENGINE (UNCHANGED) ================= */
const computeStudentAI = (scores = []) => {
  if (!scores.length) {
    return { avg: 0, risk: 0, trend: 0, consistency: 0, performanceIndex: 0, status: "NO DATA" };
  }
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  const variance = scores.reduce((a, v) => a + Math.pow(v - avg, 2), 0) / scores.length;
  const std = Math.sqrt(variance);
  const trend = scores.length > 1 ? scores[scores.length - 1] - scores[0] : 0;
  const consistency = Math.max(0, 100 - std);
  const performanceIndex = avg * 0.5 + consistency * 0.3 + (trend + 50) * 0.2;
  let risk = (100 - avg) * 0.5 + std * 0.3 + Math.abs(trend) * 0.2;
  risk = Math.max(0, Math.min(100, risk));
  const status = risk > 65 ? "HIGH RISK" : risk > 35 ? "MEDIUM RISK" : "LOW RISK";
  return {
    avg: round2(avg),
    risk: Math.round(risk),
    trend,
    consistency: Math.round(consistency),
    performanceIndex: Math.round(performanceIndex),
    status,
  };
};

/* ================= STATS ================= */
// Lowest score used to be Math.min(...scores, 0), which is always 0. Now it is the real lowest.
const computeStats = (data) => {
  const scores = data.map((d) => d.score || 0);
  if (!scores.length) return { mean: 0, max: 0, min: 0, passRate: 0, count: 0 };
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  let max = -Infinity;
  let min = Infinity;
  for (const s of scores) { if (s > max) max = s; if (s < min) min = s; }
  const passRate = (scores.filter((s) => s >= 40).length / scores.length) * 100;
  return { mean, max, min, passRate, count: scores.length };
};

const RISK = {
  "HIGH RISK": { label: "High risk", tone: "danger", order: 0 },
  "MEDIUM RISK": { label: "Medium risk", tone: "warning", order: 1 },
  "LOW RISK": { label: "Low risk", tone: "success", order: 2 },
  "NO DATA": { label: "No data", tone: undefined, order: 3 },
};
const classOf = (s) => s?.classLevel || s?.studentClass || "";
const nameOf = (a) => a?.name || a?.title || `Assessment ${a?.id}`;
const timeOf = (t) => (t ? new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "");
const REFRESH_MS = 15000;

const CSS = `
.an-filters { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; }
.an-filters .dc-field { flex: 1 1 220px; }
.an-live { display: inline-flex; align-items: center; gap: 8px; font-size: 12.5px; color: var(--text-muted); white-space: nowrap; }
.an-risk-row { display: grid; grid-template-columns: 110px minmax(0, 1fr) 56px; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid var(--border); font-size: 13px; }
.an-risk-row:first-child { border-top: 0; padding-top: 2px; }
.an-risk-row b { font-weight: 600; text-align: right; font-variant-numeric: tabular-nums; }
.an-sort { all: unset; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; }
.an-sort:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; border-radius: 4px; }
.an-detail { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr)); gap: 0; border: 1px solid var(--border); border-radius: var(--radius-sm); overflow: hidden; }
.an-detail > div { padding: 14px 16px; box-shadow: inset -1px 0 0 var(--border), inset 0 -1px 0 var(--border); }
.an-detail span { display: block; font-size: 12.5px; color: var(--text-muted); }
.an-detail strong { display: block; margin-top: 6px; font-size: 20px; font-weight: 600; font-variant-numeric: tabular-nums; }
.an-subjects { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr)); gap: 10px 24px; margin-top: 18px; }
.an-subjects > div { display: grid; grid-template-columns: minmax(0, 1fr) 44px; gap: 6px 10px; align-items: center; font-size: 13px; }
.an-subjects > div > span:nth-child(2) { text-align: right; font-variant-numeric: tabular-nums; color: var(--text-secondary); }
.an-subjects > div > .dc-bar { grid-column: 1 / -1; }
`;

export default function SchoolAIAnalytics() {
  const [assessmentId, setAssessmentId] = useState("");
  const [assessments, setAssessments] = useState([]);
  const [marks, setMarks] = useState([]);
  const [students, setStudents] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [filterClass, setFilterClass] = useState("");

  const [metaLoading, setMetaLoading] = useState(true);
  const [metaError, setMetaError] = useState("");
  const [marksLoading, setMarksLoading] = useState(false);
  const [marksError, setMarksError] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [sort, setSort] = useState({ key: "risk", dir: "desc" });
  const reqRef = useRef(0);

  /* ================= LOAD ================= */
  const loadMeta = useCallback(async () => {
    setMetaLoading(true); setMetaError("");
    try {
      const [a, s, sub] = await Promise.all([API.get("/assessments"), API.get("/students"), API.get("/subjects")]);
      setAssessments(Array.isArray(a.data) ? a.data : []);
      setStudents(Array.isArray(s.data) ? s.data : []);
      setSubjects(Array.isArray(sub.data) ? sub.data : []);
    } catch (err) {
      setMetaError(err?.response?.data?.message || "Assessments, students and subjects could not be loaded.");
    } finally {
      setMetaLoading(false);
    }
  }, []);
  useEffect(() => { loadMeta(); }, [loadMeta]);

  /* ================= MARKS (+ refresh every 15 s while visible) ================= */
  const loadMarks = useCallback(async (id, { quiet } = {}) => {
    if (!id) return;
    const req = ++reqRef.current;
    if (!quiet) setMarksLoading(true);
    try {
      const res = await API.get(`/marks/${encodeURIComponent(id)}`);
      if (req !== reqRef.current) return; // a newer request (other assessment) won
      setMarks(Array.isArray(res.data) ? res.data : []);
      setMarksError("");
      setUpdatedAt(Date.now());
    } catch (err) {
      if (req !== reqRef.current) return;
      setMarksError(err?.response?.data?.message || "Marks could not be loaded.");
    } finally {
      if (req === reqRef.current) setMarksLoading(false);
    }
  }, []);

  useEffect(() => {
    // switching assessment: never show the previous assessment's marks under the new name
    setMarks([]); setSelectedId(null); setMarksError(""); setUpdatedAt(null);
    if (!assessmentId) { reqRef.current++; setMarksLoading(false); return undefined; }
    loadMarks(assessmentId);
    const t = setInterval(() => { if (document.visibilityState === "visible") loadMarks(assessmentId, { quiet: true }); }, REFRESH_MS);
    return () => clearInterval(t);
  }, [assessmentId, loadMarks]);

  /* ================= MAPS ================= */
  const studentMap = useMemo(() => Object.fromEntries(students.map((s) => [s.id, s])), [students]);
  const subjectMap = useMemo(() => Object.fromEntries(subjects.map((s) => [s.id, s])), [subjects]);
  const classes = useMemo(() => [...new Set(students.map(classOf))].filter(Boolean).sort(), [students]);

  /* ================= DATA ================= */
  const data = useMemo(() => marks.map((m) => ({
    ...m,
    score: Number(m.score || 0),
    student: studentMap[m.studentId],
    subject: subjectMap[m.subjectId],
  })), [marks, studentMap, subjectMap]);

  const filtered = useMemo(() => data.filter((d) => {
    if (!d.student) return false;
    if (!filterClass) return true;
    return classOf(d.student) === filterClass;
  }), [data, filterClass]);

  /* ================= SUBJECT CHART ================= */
  const subjectChart = useMemo(() => {
    const map = {};
    filtered.forEach((d) => {
      const name = d.subject?.name || "Unknown";
      (map[name] ||= []).push(d.score);
    });
    return Object.entries(map)
      .map(([name, arr]) => ({ name, avg: round2(arr.reduce((a, b) => a + b, 0) / arr.length) }))
      .sort((a, b) => b.avg - a.avg);
  }, [filtered]);

  /* ================= STUDENT AI ================= */
  const studentAnalytics = useMemo(() => {
    const map = {};
    filtered.forEach((d) => { (map[d.studentId] ||= []).push(d); });
    return Object.entries(map).map(([id, rows]) => {
      const ai = computeStudentAI(rows.map((r) => r.score));
      return {
        id,
        name: studentMap[id]?.name || "Unknown",
        adm: studentMap[id]?.admissionNo || "",
        classLevel: classOf(studentMap[id]) || "—",
        subjects: rows.map((r) => ({ name: r.subject?.name || "Unknown", score: r.score })),
        ...ai,
      };
    });
  }, [filtered, studentMap]);

  const sorted = useMemo(() => {
    const dir = sort.dir === "asc" ? 1 : -1;
    const val = (s) => (sort.key === "name" ? s.name.toLowerCase() : sort.key === "class" ? s.classLevel : s[sort.key]);
    return [...studentAnalytics].sort((a, b) => (val(a) > val(b) ? dir : val(a) < val(b) ? -dir : a.name.localeCompare(b.name)));
  }, [studentAnalytics, sort]);

  const stats = useMemo(() => computeStats(filtered), [filtered]);
  const riskCounts = useMemo(() => {
    const c = { "HIGH RISK": 0, "MEDIUM RISK": 0, "LOW RISK": 0 };
    studentAnalytics.forEach((s) => { if (c[s.status] !== undefined) c[s.status] += 1; });
    return c;
  }, [studentAnalytics]);

  const selected = studentAnalytics.find((s) => s.id === selectedId) || null;
  const assessment = assessments.find((a) => String(a.id) === String(assessmentId));
  const hasData = !!assessmentId && filtered.length > 0;
  const firstLoad = marksLoading && !marks.length;

  const toggleSort = (key) => setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" || key === "class" ? "asc" : "desc" }));
  const sortMark = (key) => (sort.key === key ? (sort.dir === "asc" ? " ↑" : " ↓") : "");
  const ariaSort = (key) => (sort.key === key ? (sort.dir === "asc" ? "ascending" : "descending") : "none");

  /* ================= UI ================= */
  return (
    <Screen>
      <style>{CSS}</style>
      <PageHeader
        title="Performance analytics"
        desc="Scores, pass rate and risk for one assessment, by subject and by student."
        actions={
          <>
            {assessmentId && (
              <span className="an-live" role="status">
                <span className="dc-live" data-tone={marksError ? "muted" : undefined} />
                {marksError ? "Not updating" : updatedAt ? `Updated ${timeOf(updatedAt)}` : "Loading…"}
              </span>
            )}
            <Button Icon={RefreshCw} size="sm" onClick={() => (assessmentId ? loadMarks(assessmentId) : loadMeta())} disabled={marksLoading || metaLoading}>
              Refresh
            </Button>
          </>
        }
      />

      {metaError && (
        <div className="dc-alert" role="alert">
          <AlertTriangle size={16} /><span style={{ flex: 1 }}>{metaError}</span>
          <Button size="sm" onClick={loadMeta}>Try again</Button>
        </div>
      )}

      <Panel style={{ marginBottom: 20 }}>
        <div className="an-filters">
          <label className="dc-field">
            <span className="dc-field-label">Assessment</span>
            <select className="dc-select" value={assessmentId} onChange={(e) => setAssessmentId(e.target.value)} disabled={metaLoading}>
              <option value="">{metaLoading ? "Loading…" : "Choose an assessment"}</option>
              {assessments.map((a) => <option key={a.id} value={a.id}>{nameOf(a)}</option>)}
            </select>
          </label>
          <label className="dc-field">
            <span className="dc-field-label">Class</span>
            <select className="dc-select" value={filterClass} onChange={(e) => { setFilterClass(e.target.value); setSelectedId(null); }} disabled={metaLoading}>
              <option value="">All classes</option>
              {classes.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        </div>
      </Panel>

      {marksError && assessmentId && (
        <div className="dc-alert" role="alert">
          <AlertTriangle size={16} /><span style={{ flex: 1 }}>{marksError}</span>
          <Button size="sm" onClick={() => loadMarks(assessmentId)}>Try again</Button>
        </div>
      )}

      {!assessmentId ? (
        <Panel>
          <EmptyState Icon={ClipboardList} title="Choose an assessment" hint="Pick an assessment above to see scores, subject averages and students at risk." />
        </Panel>
      ) : (
        <>
          <div style={{ marginBottom: 20 }}>
            <MetricStrip
              loading={firstLoad}
              items={[
                { label: "Mean score", Icon: Target, value: hasData ? fmt2(stats.mean) : "—", foot: hasData ? `${stats.count} marks` : "No marks yet" },
                { label: "Highest", Icon: TrendingUp, value: hasData ? round2(stats.max) : "—", foot: "Single mark" },
                { label: "Lowest", Icon: TrendingDown, value: hasData ? round2(stats.min) : "—", foot: "Single mark" },
                { label: "Pass rate", Icon: BarChart3, value: hasData ? stats.passRate.toFixed(1) : "—", suffix: hasData ? "%" : undefined, foot: "Marks of 40 and above" },
                { label: "Students", Icon: Users, value: studentAnalytics.length, foot: filterClass || "All classes" },
                { label: "High risk", Icon: ShieldAlert, value: riskCounts["HIGH RISK"], foot: "Students to follow up" },
              ]}
            />
          </div>

          <div className="dc-grid dc-grid-main">
            <Panel title="Average by subject" Icon={BarChart3} desc={assessment ? nameOf(assessment) : undefined}>
              {firstLoad ? (
                <Skeleton h={260} r={10} />
              ) : subjectChart.length === 0 ? (
                <EmptyState title="No marks recorded" hint={filterClass ? `No marks for ${filterClass} in this assessment yet.` : "No marks have been entered for this assessment yet."} />
              ) : (
                <div style={{ width: "100%", height: 280 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={subjectChart} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="var(--border)" />
                      <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: "var(--border)" }} tick={{ fill: "var(--text-muted)", fontSize: 12 }} interval={0} angle={subjectChart.length > 6 ? -25 : 0} textAnchor={subjectChart.length > 6 ? "end" : "middle"} height={subjectChart.length > 6 ? 60 : 30} />
                      <YAxis domain={[0, 100]} tickLine={false} axisLine={false} tick={{ fill: "var(--text-muted)", fontSize: 12 }} />
                      <Tooltip
                        cursor={{ fill: "var(--hover)" }}
                        formatter={(v) => [fmt2(v), "Average"]}
                        contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 12.5, color: "var(--text)" }}
                        labelStyle={{ color: "var(--text)", fontWeight: 600 }}
                      />
                      <Bar dataKey="avg" fill="var(--primary)" radius={[6, 6, 0, 0]} maxBarSize={44} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Panel>

            <Panel title="Risk overview" Icon={ShieldAlert} desc="Based on each student's average and how much their scores vary.">
              {firstLoad ? (
                <Skeleton h={120} r={10} />
              ) : !studentAnalytics.length ? (
                <EmptyState title="No students to show" />
              ) : (
                <div>
                  {["HIGH RISK", "MEDIUM RISK", "LOW RISK"].map((k) => (
                    <div className="an-risk-row" key={k}>
                      <Badge tone={RISK[k].tone}>{RISK[k].label}</Badge>
                      <ProgressBar value={riskCounts[k]} max={studentAnalytics.length} tone={RISK[k].tone} />
                      <b>{riskCounts[k]}</b>
                    </div>
                  ))}
                  <div className="an-risk-row">
                    <span style={{ color: "var(--text-secondary)" }}>Pass rate</span>
                    <ProgressBar value={stats.passRate} max={100} />
                    <b>{stats.passRate.toFixed(0)}%</b>
                  </div>
                </div>
              )}
            </Panel>
          </div>

          <Panel
            title="Student performance"
            Icon={Users}
            desc="Click a student for details. Use the column headings to sort."
            style={{ marginBottom: 20 }}
          >
            {firstLoad ? (
              <Skeleton h={200} r={10} />
            ) : !sorted.length ? (
              <EmptyState Icon={Users} title="No students to show" hint={filterClass ? "No marks for this class yet." : "No marks have been entered yet."} />
            ) : (
              <div className="dc-table-wrap" style={{ maxHeight: 520 }}>
                <table className="dc-table" aria-label="Student performance">
                  <thead>
                    <tr>
                      <th aria-sort={ariaSort("name")}><button type="button" className="an-sort" onClick={() => toggleSort("name")}>Student{sortMark("name")}</button></th>
                      <th>Adm No</th>
                      <th aria-sort={ariaSort("class")}><button type="button" className="an-sort" onClick={() => toggleSort("class")}>Class{sortMark("class")}</button></th>
                      <th style={{ textAlign: "right" }}>Subjects</th>
                      <th style={{ textAlign: "right" }} aria-sort={ariaSort("avg")}><button type="button" className="an-sort" onClick={() => toggleSort("avg")}>Average{sortMark("avg")}</button></th>
                      <th style={{ textAlign: "right" }} aria-sort={ariaSort("consistency")}><button type="button" className="an-sort" onClick={() => toggleSort("consistency")}>Consistency{sortMark("consistency")}</button></th>
                      <th aria-sort={ariaSort("risk")}><button type="button" className="an-sort" onClick={() => toggleSort("risk")}>Risk{sortMark("risk")}</button></th>
                    </tr>
                  </thead>
                  <tbody>
                    {sorted.map((s) => (
                      <tr
                        key={s.id}
                        className={`is-clickable${selectedId === s.id ? " is-selected" : ""}`}
                        tabIndex={0}
                        aria-selected={selectedId === s.id}
                        onClick={() => setSelectedId(selectedId === s.id ? null : s.id)}
                        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelectedId(selectedId === s.id ? null : s.id); } }}
                      >
                        <td style={{ fontWeight: 500 }}>{s.name}</td>
                        <td className="dc-muted">{s.adm || "—"}</td>
                        <td>{s.classLevel}</td>
                        <td className="dc-num" style={{ textAlign: "right" }}>{s.subjects.length}</td>
                        <td className="dc-num" style={{ textAlign: "right", fontWeight: 600 }}>{fmt2(s.avg)}</td>
                        <td className="dc-num" style={{ textAlign: "right" }}>{s.consistency}</td>
                        <td><Badge tone={RISK[s.status]?.tone}>{RISK[s.status]?.label || s.status}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          {selected && (
            <Panel
              title={selected.name}
              desc={[selected.adm, selected.classLevel].filter(Boolean).join(" · ")}
              actions={<Button size="sm" Icon={X} onClick={() => setSelectedId(null)}>Close</Button>}
            >
              <div className="an-detail">
                <div><span>Average</span><strong>{fmt2(selected.avg)}</strong></div>
                <div><span>Risk score</span><strong>{selected.risk}<small style={{ fontSize: 13, color: "var(--text-muted)" }}> / 100</small></strong></div>
                <div><span>Consistency</span><strong>{selected.consistency}<small style={{ fontSize: 13, color: "var(--text-muted)" }}> / 100</small></strong></div>
                <div><span>Performance index</span><strong>{selected.performanceIndex}</strong></div>
                <div><span>Status</span><strong style={{ fontSize: 14, marginTop: 10 }}><Badge tone={RISK[selected.status]?.tone}>{RISK[selected.status]?.label}</Badge></strong></div>
              </div>
              <div className="an-subjects">
                {[...selected.subjects].sort((a, b) => b.score - a.score).map((sub, i) => (
                  <div key={`${sub.name}-${i}`}>
                    <span>{sub.name}</span>
                    <span>{round2(sub.score)}</span>
                    <ProgressBar value={sub.score} max={100} tone={sub.score < 40 ? "danger" : undefined} height={6} />
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </>
      )}
    </Screen>
  );
}
