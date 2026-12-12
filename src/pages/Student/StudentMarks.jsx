import React, { useEffect, useMemo, useState } from "react";
import API from "../../api";
import {
  BarChart3, Percent, TrendingUp, TrendingDown, BookOpen, Inbox, Target, Lightbulb, ArrowUpRight, ArrowDownRight, Minus,
} from "lucide-react";
import { fmt2 } from "../../utils/format";
import useGradingSystem from "../../hooks/useGradingSystem";
import { getOverallResultForScore } from "../../utils/grading";
import { VIEW_REPORT, VIEW_TREND, examsOf, reportRows, examRows, trendOf, summaryOf, toneFor } from "../../utils/studentMarksView";
import { Screen, PageHeader, Panel, MetricStrip, Badge, Button, EmptyState } from "../../components/dashboard/DashboardKit";

const MARKS_CSS = `
.sm-label { font-size: 12px; font-weight: 500; color: var(--text-muted); margin: 0 0 8px; }
.sm-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.sm-group + .sm-group { margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--border); }
.sm-predict { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.sm-predict-grade { font-size: 22px; font-weight: 600; letter-spacing: -0.01em; }
.sm-trendcell { display: inline-flex; align-items: center; gap: 8px; justify-content: flex-end; }
.sm-trendcell .sm-spark { flex: 0 0 auto; width: 44px; min-width: 44px; height: 22px; display: block; }
.sm-trend th { white-space: normal; line-height: 1.25; vertical-align: bottom; }
.sm-trend th, .sm-trend td { padding-left: 10px; padding-right: 10px; }
.sm-trend th:first-child, .sm-trend td:first-child { padding-left: 14px; }
.sm-trendcell .sm-change { min-width: 38px; justify-content: flex-end; }
.sm-advice { margin: 0 0 16px; font-size: 13.5px; line-height: 1.5; }
.sm-pick { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.sm-pick .dc-select, .sm-pick select { min-width: 0; max-width: 100%; }
.sm-out { color: var(--text-muted); font-weight: 400; }
.sm-change { display: inline-flex; align-items: center; gap: 2px; font-weight: 600; }
.sm-spark { display: block; }
.sm-note { margin: 0 0 12px; font-size: 13px; color: var(--text-muted); line-height: 1.5; }
`;

/* A small line of the subject's marks across exams (0–100). */
const Spark = ({ points }) => {
  const W = 44, H = 22, P = 3;
  /* scaled to this subject's own marks (at least a 10-mark window) so a rise or fall is visible */
  const vals = points.filter((v) => v !== null);
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const mid = (lo + hi) / 2, half = Math.max(5, (hi - lo) / 2);
  const y = (v) => H - P - ((v - (mid - half)) / (2 * half)) * (H - 2 * P);
  const pts = points.map((v, i) => (v === null ? null : [P + (i * (W - 2 * P)) / Math.max(1, points.length - 1), y(v)])).filter(Boolean);
  if (pts.length < 2) return <span className="dc-muted">—</span>;
  return (
    <svg className="sm-spark" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="var(--primary, #8B1E2D)" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="2.2" fill="var(--primary, #8B1E2D)" />
    </svg>
  );
};
const Change = ({ value }) => {
  if (value === null || value === undefined) return <span className="dc-muted">—</span>;
  if (value === 0) return <span className="sm-change dc-muted"><Minus size={13} /> 0</span>;
  const up = value > 0;
  return (
    <span className="sm-change" style={{ color: up ? "var(--success)" : "var(--destructive)" }} aria-label={`${up ? "up" : "down"} ${Math.abs(value)} points`}>
      {up ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}{up ? "+" : "−"}{Math.abs(value)}
    </span>
  );
};

const titleCase = (g) => (g && g.length > 4 && g === g.toUpperCase() ? g.charAt(0) + g.slice(1).toLowerCase() : g);


/* ================= GRADE PREDICTION (unchanged) ================= */
const predictGrade = (avg) => {
  if (avg >= 75) return "DISTINCTION";
  if (avg >= 60) return "CREDIT";
  if (avg >= 40) return "PASS";
  return "REFER";
};

/* color for the advice line, tied to the same 70/50 tiers the
   advice text itself uses (previously this used a separate <50
   "isBelowAverage" check that didn't line up with the 3-tier text) */
const adviceColor = (avg) => {
  if (avg >= 70) return "var(--success)";
  if (avg >= 50) return "var(--warning)";
  return "var(--destructive)";
};
export default function StudentMarks() {
  const { gradingSystem } = useGradingSystem();
  const passMark = Number(gradingSystem?.passMark ?? 40);
  const [marks, setMarks] = useState([]);            // every released mark, oldest first
  const [reportMarks, setReportMarks] = useState([]); // the report-card exam only (?reportCard=1)
  const [source, setSource] = useState(null);         // /report-card-source
  const [subjects, setSubjects] = useState([]);
  const [optionalNames, setOptionalNames] = useState(() => new Set());
  const [view, setView] = useState(VIEW_REPORT);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const admissionNo = user?.admissionNo || user?.id;

  /* ================= LOAD ================= */
  const loadMarks = async () => {
    try {
      setLoading(true);
      setError("");

      if (!admissionNo) {
        setError("Your admission number was not found. Sign out and back in.");
        setLoading(false);
        return;
      }

      const [marksRes, subjectsRes, reportRes, srcRes] = await Promise.all([
        API.get("/student/marks", { params: { studentId: admissionNo } }),
        API.get("/subjects"),
        API.get("/student/marks", { params: { studentId: admissionNo, reportCard: 1 } }).catch(() => ({ data: [] })),
        API.get("/report-card-source", { params: { studentId: admissionNo } }).catch(() => ({ data: null })),
      ]);

      const all = Array.isArray(marksRes.data) ? marksRes.data : [];
      const src = srcRes?.data && typeof srcRes.data === "object" ? srcRes.data : null;
      setMarks(all);
      setSubjects(Array.isArray(subjectsRes.data) ? subjectsRes.data : []);
      setReportMarks(Array.isArray(reportRes?.data) ? reportRes.data : []);
      setSource(src);
      setOptionalNames(new Set((src?.subjects || []).filter((x) => x.optional).map((x) => x.name)));
      // no report-card exam picked yet: start on the newest exam instead
      if (!src || src.mode === "none" || !src.mode) {
        const ex = examsOf(all);
        setView(ex.length ? ex[ex.length - 1].key : VIEW_TREND);
      }
    } catch (err) {
      console.log(err);
      setError("Your marks could not be loaded.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMarks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [admissionNo]);

  const exams = useMemo(() => examsOf(marks), [marks]);
  const hasReport = !!(source && source.mode && source.mode !== "none");
  const isTrend = view === VIEW_TREND;

  /* ================= ROWS FOR THE PICKED VIEW ================= */
  const rows = useMemo(() => {
    if (view === VIEW_REPORT) return hasReport ? reportRows({ source, marks: reportMarks, fallbackSubjects: subjects, gradingSystem, optionalNames }) : [];
    if (view === VIEW_TREND) {
      const last = exams[exams.length - 1];
      return last ? examRows({ marks, examKey: last.key, gradingSystem, subjects }) : [];
    }
    return examRows({ marks, examKey: view, gradingSystem, subjects });
  }, [view, hasReport, source, reportMarks, subjects, gradingSystem, optionalNames, exams, marks]);

  const trend = useMemo(() => (isTrend ? trendOf({ marks }) : { exams: [], rows: [] }), [isTrend, marks]);
  const summary = useMemo(() => summaryOf(rows), [rows]);

  const classified = useMemo(() => {
    const crnm = [], weak = [], strong = [];
    rows.forEach((r) => {
      if (r.status === "crnm" || r.status === "absent") crnm.push(r.subjectName);
      else if (r.percentage !== null && r.percentage >= 70) strong.push(r.subjectName);
      else if (r.percentage !== null && r.percentage < 50) weak.push(r.subjectName);
    });
    return { crnm, weak, strong };
  }, [rows]);

  const avg = summary.avg ?? 0; // the shown (rounded) average decides the advice tier
  // the advice follows the same strong / weak lists shown under it
  const advice = avg >= 70
    ? "Excellent performance. Keep consistency."
    : avg >= 50
      ? (classified.weak.length ? "Average performance. Improve weak subjects." : "Steady performance. Push each subject towards 70%.")
      : "Critical performance. Immediate intervention required.";
  const predicted = getOverallResultForScore(avg, gradingSystem);
  const viewName = view === VIEW_REPORT ? (source?.name || "Report card") : isTrend ? "Trend" : (exams.find((e) => e.key === view)?.name || "");
  const trendBasis = isTrend && exams.length ? exams[exams.length - 1].name : "";

  const chips = (items, tone) =>
    items.length ? (
      <div className="sm-chips">{items.map((s) => <Badge key={s} tone={tone}>{s}</Badge>)}</div>
    ) : (
      <span className="dc-muted" style={{ fontSize: 13 }}>None</span>
    );

  const cellScore = (r) => {
    if (r.status === "absent") return "AB";
    if (r.status === "crnm") return "CRNM";
    if (r.status === "optional" || r.score === null) return "—";
    return <>{r.score}{r.outOf ? <span className="sm-out"> / {r.outOf}</span> : null}</>;
  };
  const cellPct = (r) => {
    if (r.status === "absent") return "Absent";
    if (r.status === "crnm") return "CRNM";
    if (r.percentage === null) return "—";
    return `${r.percentage}%`;
  };
  const cellGrade = (r) => {
    if (r.status === "crnm" || r.status === "absent") return <Badge tone="danger">CRNM</Badge>;
    if (!r.grade) return <span className="dc-muted">—</span>;
    return <Badge tone={toneFor(r.percentage, passMark)}>{titleCase(r.grade)}</Badge>;
  };

  const picker = (
    <label className="sm-pick">
      <span className="dc-muted" style={{ fontSize: 13 }}>Show</span>
      <select className="dc-select" aria-label="Which marks to show" value={view} onChange={(e) => setView(e.target.value)}>
        {hasReport && <option value={VIEW_REPORT}>Report card{source?.name ? `: ${source.name}` : ""}</option>}
        {exams.slice().reverse().map((e) => <option key={e.key} value={e.key}>{e.name}{e.term || e.year ? ` (${[e.term, e.year].filter(Boolean).join(" ")})` : ""}</option>)}
        {exams.length > 1 && <option value={VIEW_TREND}>Trend across exams</option>}
      </select>
    </label>
  );

  const hasCodes = rows.some((x) => x.code);
  return (
    <Screen>
      <style>{MARKS_CSS}</style>
      <PageHeader
        title="Marks and grades"
        desc={<>Admission number <b style={{ color: "var(--text)", fontWeight: 600 }}>{admissionNo || "N/A"}</b></>}
        Icon={BarChart3}
      />

      {error && !loading ? (
        <Panel>
          <div className="dc-inline" data-tone="danger" style={{ marginTop: 0, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <span>{error}</span>
            <Button size="sm" onClick={loadMarks}>Retry</Button>
          </div>
        </Panel>
      ) : (
        <>
          <MetricStrip
            loading={loading}
            items={[
              { label: "Average score", value: fmt2(summary.avg), suffix: summary.count ? "%" : "", Icon: Percent, foot: `${classified.strong.length} strong · ${classified.weak.length} weak` },
              { label: "Highest", value: summary.highest ? summary.highest.percentage : "—", suffix: summary.highest ? "%" : "", Icon: TrendingUp, foot: summary.highest?.subjectName || "No marks yet" },
              { label: "Lowest", value: summary.lowest ? summary.lowest.percentage : "—", suffix: summary.lowest ? "%" : "", Icon: TrendingDown, foot: summary.lowest?.subjectName || "No marks yet" },
              { label: "Subjects", value: rows.length, Icon: BookOpen, foot: `${summary.count} with marks` },
            ]}
          />
          <div style={{ height: 20 }} />

          <div className="dc-grid dc-grid-main">
            <Panel
              title="Subject breakdown"
              Icon={BookOpen}
              desc={isTrend ? "Each subject across your exams, oldest to newest." : view === VIEW_REPORT ? "CRNM means a compulsory subject has no mark yet." : "The subjects you have a mark for in this exam."}
              actions={!loading && (hasReport || exams.length > 0) ? picker : null}
            >
              {loading ? (
                <p className="dc-muted" style={{ margin: 0, fontSize: 13.5 }}>Loading marks…</p>
              ) : isTrend ? (
                trend.rows.length === 0 ? (
                  <EmptyState Icon={Inbox} title="No marks yet" hint="Your marks appear here once they are released." />
                ) : (
                  <div className="dc-table-wrap">
                    <table className="dc-table sm-trend" aria-label="Marks trend across exams">
                      <thead>
                        <tr>
                          <th>Subject</th>
                          {trend.exams.map((e) => <th key={e.key} style={{ textAlign: "right" }} title={e.name}>{e.name.length > 22 ? `${e.name.slice(0, 21)}…` : e.name}</th>)}
                          <th style={{ textAlign: "right" }}>Trend</th>
                        </tr>
                      </thead>
                      <tbody>
                        {trend.rows.map((r) => (
                          <tr key={r.subjectName}>
                            <td style={{ fontWeight: 500 }}>{r.code ? <span className="dc-muted" style={{ marginRight: 6 }}>{r.code}</span> : null}{r.subjectName}</td>
                            {r.points.map((p, i) => <td key={i} className="dc-num" style={{ textAlign: "right" }}>{p === null ? <span className="dc-muted">—</span> : `${p}%`}</td>)}
                            <td className="dc-num" style={{ textAlign: "right", whiteSpace: "nowrap" }}><span className="sm-trendcell"><Spark points={r.points} /><Change value={r.change} /></span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              ) : rows.length === 0 ? (
                view === VIEW_REPORT || !exams.length
                  ? <EmptyState Icon={Inbox} title="No marks yet" hint="Your marks appear here once they are released." />
                  : <EmptyState Icon={Inbox} title="No marks in this exam" hint="Pick another exam above." />
              ) : (
                <div className="dc-table-wrap">
                  <table className="dc-table" aria-label="Subject breakdown">
                    <thead>
                      <tr>
                        {hasCodes && <th>Code</th>}
                        <th>Subject</th>
                        <th style={{ textAlign: "right" }}>Score</th>
                        <th style={{ textAlign: "right" }}>%</th>
                        <th>Grade</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((m, i) => (
                        <tr key={`${m.subjectName}-${i}`}>
                          {hasCodes && <td className="dc-num dc-muted">{m.code || "—"}</td>}
                          <td style={{ fontWeight: 500 }}>
                            {m.subjectName}
                            {m.optional && <span className="dc-muted" style={{ fontSize: 12, marginLeft: 6 }}>Optional</span>}
                          </td>
                          <td className="dc-num" style={{ textAlign: "right" }}>{cellScore(m)}</td>
                          <td className="dc-num" style={{ textAlign: "right" }}>{cellPct(m)}</td>
                          <td>{cellGrade(m)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>

            <div style={{ display: "grid", gap: 20, alignContent: "start", minWidth: 0 }}>
              <Panel title="Predicted grade" Icon={Target} desc={trendBasis ? `Based on your latest exam: ${trendBasis}.` : viewName ? `Based on ${viewName}.` : "Based on your current average."}>
                <div className="sm-predict">
                  <span className="sm-predict-grade">{loading || !summary.count ? "—" : titleCase(predicted || predictGrade(avg))}</span>
                  {!loading && summary.count > 0 && <Badge tone={toneFor(avg, passMark)}>{fmt2(summary.avg)}% average</Badge>}
                </div>
              </Panel>

              <Panel title="Insights" Icon={Lightbulb}>
                {loading ? (
                  <p className="dc-muted" style={{ margin: 0, fontSize: 13.5 }}>Loading…</p>
                ) : (
                  <>
                    {summary.count > 0 && <p className="sm-advice" style={{ color: adviceColor(avg) }}>{advice}</p>}
                    <div className="sm-group">
                      <p className="sm-label">Strong subjects (70% and above)</p>
                      {chips(classified.strong, "success")}
                    </div>
                    <div className="sm-group">
                      <p className="sm-label">Weak subjects (below 50%)</p>
                      {chips(classified.weak, "danger")}
                    </div>
                    {view === VIEW_REPORT && (
                      <div className="sm-group">
                        <p className="sm-label">Missing marks (CRNM)</p>
                        {chips(classified.crnm)}
                      </div>
                    )}
                  </>
                )}
              </Panel>
            </div>
          </div>
        </>
      )}
    </Screen>
  );
}
