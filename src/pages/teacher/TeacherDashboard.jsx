import React, { useEffect, useMemo, useState, useRef } from "react";
import API, { resolveFileUrl } from "../../api";
import InstallAppCard from "../../components/InstallAppCard";
import { confirmOfficialDownload } from "../../utils/officialDownload";
import useSchoolSettings from "../../hooks/useSchoolSettings";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import {
  ResponsiveContainer, BarChart, XAxis, YAxis, Tooltip, Bar, Cell, CartesianGrid, ReferenceLine,
} from "recharts";
import {
  Download, Percent, TrendingUp, TrendingDown, CheckCircle2, Users, ClipboardList, BarChart3, Trophy, LifeBuoy,
} from "lucide-react";
import {
  MetricStrip, Panel, Button, Badge, EmptyState, Skeleton, ProgressBar, greeting, useDashboardStyles,
} from "../../components/dashboard/DashboardKit";

const getGrade = (score) => {
  if (score >= 80) return "Distinction";
  if (score >= 60) return "Credit";
  if (score >= 40) return "Pass";
  return "Fail";
};

const GRADES = [
  { key: "Distinction", tone: "success", color: "var(--success)", range: "80–100" },
  { key: "Credit",      tone: "info",    color: "var(--info)",    range: "60–79" },
  { key: "Pass",        tone: "warning", color: "var(--warning)", range: "40–59" },
  { key: "Fail",        tone: "danger",  color: "var(--destructive)", range: "0–39" },
];
const gradeMeta = (g) => GRADES.find((x) => x.key === g) || GRADES[3];

const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const v = payload[0].value;
  return (
    <div style={{ background: "var(--card-elevated)", border: "1px solid var(--border)", borderRadius: 10, padding: "8px 12px", fontSize: 12.5, boxShadow: "var(--shadow)", color: "var(--text)" }}>
      <div style={{ fontWeight: 500, marginBottom: 2 }}>{label}</div>
      <div style={{ color: "var(--text-muted)" }}>{v}% · {getGrade(v)}</div>
    </div>
  );
};

export default function TeacherReports() {
  useDashboardStyles();

  const [assessmentId, setAssessmentId] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [marks, setMarks] = useState([]);
  const [students, setStudents] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [mainExams, setMainExams] = useState([]); // main examinations (online or paper and pen), value "me:<id>"
  const [loading, setLoading] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [downloadNote, setDownloadNote] = useState("");

  const reportRef = useRef();
  const { settings: school } = useSchoolSettings();

  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const teacherSubject = user.subject || "";
  const firstName = String(user.name || "").trim().split(/\s+/)[0] || "there";

  useEffect(() => {
    (async () => {
      try {
        const [a, sub, s] = await Promise.all([
          API.get("/assessments"),
          API.get("/subjects"),
          API.get("/students"),
        ]);
        setAssessments(a.data || []);
        setSubjects(sub.data || []);
        setStudents(s.data || []);
      } catch (err) {
        console.error("Failed to load report options:", err);
      }
      try {
        const me = await API.get("/paper-marks/main-exams");
        setMainExams(me.data?.exams || []);
      } catch { setMainExams([]); }
    })();
  }, []);

  useEffect(() => {
    if (!assessmentId) {
      setMarks([]);
      return;
    }
    const load = async () => {
      try {
        setLoading(true);
        if (String(assessmentId).startsWith("me:")) {
          // a main exam: the released marks of all its papers; scores here are percentages
          const res = await API.get(`/paper-marks/exams/${String(assessmentId).slice(3)}/marks`);
          setMarks((res.data || []).map((m) => ({ ...m, score: m.percentage != null ? Number(m.percentage) : Number(m.score) })));
        } else {
          const res = await API.get(`/marks/${assessmentId}`);
          setMarks(res.data || []);
        }
      } catch (err) {
        console.error("Failed to load marks:", err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [assessmentId]);

  // An empty subject selection falls back to the teacher's own subject.
  const activeSubject = selectedSubject || teacherSubject;

  const subjectObj = useMemo(
    () => subjects.find((s) => s.name === activeSubject),
    [subjects, activeSubject]
  );

  const subjectMarks = useMemo(() => {
    if (!subjectObj) return [];
    return marks.filter((m) => String(m.subjectId) === String(subjectObj.id));
  }, [marks, subjectObj]);

  const reports = useMemo(() => {
    const map = {};
    subjectMarks.forEach((m) => {
      if (!map[m.studentId]) map[m.studentId] = [];
      map[m.studentId].push(m);
    });
    return Object.keys(map).map((id) => {
      const scores = map[id];
      const avg = Math.round(scores.reduce((a, b) => a + Number(b.score), 0) / (scores.length || 1));
      const student = students.find((s) => String(s.id) === String(id)) || {};
      return { student, avg, grade: getGrade(avg) };
    });
  }, [subjectMarks, students]);

  const ranked = useMemo(() => [...reports].sort((x, y) => y.avg - x.avg), [reports]);

  const analytics = useMemo(() => {
    if (!reports.length) return { avg: 0, highest: 0, lowest: 0, total: 0, passRate: 0, passed: 0 };
    const scores = reports.map((r) => r.avg);
    const passed = reports.filter((r) => r.avg >= 40).length;
    return {
      avg: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
      highest: Math.max(...scores),
      lowest: Math.min(...scores),
      total: reports.length,
      passRate: Math.round((passed / reports.length) * 100),
      passed,
    };
  }, [reports]);

  const distribution = useMemo(
    () => GRADES.map((g) => ({ ...g, count: reports.filter((r) => r.grade === g.key).length })),
    [reports]
  );

  const chartData = useMemo(
    () => ranked.map((r) => ({ name: r.student?.name || "Unknown", score: r.avg })),
    [ranked]
  );

  const needsSupport = ranked.filter((r) => r.avg < 40).slice(-5).reverse();
  const selectedAssessment = String(assessmentId).startsWith("me:")
    ? (() => { const e = mainExams.find((x) => `me:${x.id}` === String(assessmentId)); return e ? { id: assessmentId, title: e.name } : undefined; })()
    : (() => { const a = assessments.find((x) => String(x.id) === String(assessmentId)); return a ? { ...a, title: a.name || a.title } : undefined; })();

  const printReport = async () => {
    // Official report: a teacher on the 30-day app sign-in confirms it's them first (update 8).
    setDownloadNote("");
    if (!(await confirmOfficialDownload(setDownloadNote))) return;
    try {
      setIsPrinting(true);
      await new Promise((resolve) => setTimeout(resolve, 300));
      const canvas = await html2canvas(reportRef.current, {
        scale: 2.5,
        backgroundColor: "#ffffff",
        useCORS: true,
        logging: false,
      });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF("p", "mm", "a4");
      const imgWidth = 210;
      const pageHeight = 297;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
      while (heightLeft > 1) { // never add a page for a sliver
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }
      pdf.save(`${(activeSubject || "subject").replace(/\s+/g, "_")}_report.pdf`);
    } catch (err) {
      console.error("PDF export failed:", err);
    } finally {
      setIsPrinting(false);
    }
  };

  const metrics = [
    { label: "Class average", value: analytics.avg, suffix: "%", Icon: Percent, foot: getGrade(analytics.avg) },
    { label: "Highest", value: analytics.highest, suffix: "%", Icon: TrendingUp, foot: ranked[0]?.student?.name || "" },
    { label: "Lowest", value: analytics.lowest, suffix: "%", Icon: TrendingDown, foot: ranked.length ? ranked[ranked.length - 1]?.student?.name : "" },
    { label: "Pass rate", value: analytics.passRate, suffix: "%", Icon: CheckCircle2, foot: `${analytics.passed} of ${analytics.total} passed` },
    { label: "Students", value: analytics.total, Icon: Users, foot: "With marks entered" },
  ];

  const canExport = reports.length > 0 && !isPrinting;

  return (
    <div className="dc-page">
      <header className="dc-hero dc-rise" style={{ "--d": 0 }}>
        <div>
          <div className="dc-eyebrow">{greeting()}, {firstName}</div>
          <h1 className="dc-h1">Class performance</h1>
          <p className="dc-lede">
            {activeSubject ? activeSubject : "No subject selected"}
            {selectedAssessment ? ` · ${selectedAssessment.title}` : ""}
          </p>
        </div>

        <div className="td-controls">
          <label className="dc-field" style={{ minWidth: 200 }}>
            <span className="dc-field-label">Assessment</span>
            <select className="dc-select" value={assessmentId} onChange={(e) => setAssessmentId(e.target.value)}>
              <option value="">Choose an assessment</option>
              {mainExams.length > 0 && (
                <optgroup label="Main exams">
                  {mainExams.map((e) => <option key={`me:${e.id}`} value={`me:${e.id}`}>{e.name}{e.delivery_mode === "paper" ? " (paper and pen)" : ""}</option>)}
                </optgroup>
              )}
              {mainExams.length > 0 ? (
                <optgroup label="Assessments">
                  {assessments.map((a) => <option key={a.id} value={a.id}>{a.name || a.title || `Assessment ${a.id}`}</option>)}
                </optgroup>
              ) : assessments.map((a) => <option key={a.id} value={a.id}>{a.name || a.title || `Assessment ${a.id}`}</option>)}
            </select>
          </label>
          <label className="dc-field" style={{ minWidth: 180 }}>
            <span className="dc-field-label">Subject</span>
            <select className="dc-select" value={selectedSubject} onChange={(e) => setSelectedSubject(e.target.value)}>
              <option value="">{teacherSubject ? `My subject (${teacherSubject})` : "Choose a subject"}</option>
              {subjects.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
            </select>
          </label>
          <Button variant="primary" Icon={Download} onClick={printReport} disabled={!canExport} loading={isPrinting}>
            {isPrinting ? "Preparing PDF…" : "Download PDF"}
          </Button>
        </div>
      </header>

      <div style={{ marginBottom: 20 }}><InstallAppCard portal="teacher" delay={1} /></div>

      {downloadNote && (
        <div role="alert" className="dc-inline" data-tone="warning" style={{ marginBottom: 16 }}>
          <span className="dc-inline-text">{downloadNote}</span>
        </div>
      )}

      {!assessmentId ? (
        <Panel delay={1}>
          <EmptyState
            Icon={ClipboardList}
            title="Pick an assessment to get started"
            hint="You'll see the class average, pass rate, grade spread and each student's score for the selected subject."
          />
        </Panel>
      ) : (
        <>
          <MetricStrip items={metrics} loading={loading} delay={1} />

          {/* Grade distribution */}
          <Panel title="Grade distribution" desc={`${analytics.total} student${analytics.total === 1 ? "" : "s"}`} delay={2} style={{ marginBottom: 20 }}>
            {loading ? (
              <Skeleton h={12} r={999} />
            ) : reports.length === 0 ? (
              <div className="dc-muted" style={{ fontSize: 13 }}>No marks for {activeSubject || "this subject"} in this assessment yet.</div>
            ) : (
              <>
                <div className="td-dist" role="img" aria-label="Grade distribution">
                  {distribution.filter((d) => d.count > 0).map((d, i) => (
                    <div
                      key={d.key}
                      className="td-dist-seg"
                      style={{ flexGrow: d.count, background: d.color, "--d": i }}
                      title={`${d.key}: ${d.count}`}
                    />
                  ))}
                </div>
                <div className="td-dist-legend">
                  {distribution.map((d) => (
                    <div key={d.key} className="td-dist-item">
                      <span className="td-swatch" style={{ background: d.color }} />
                      <span style={{ fontWeight: 500 }}>{d.key}</span>
                      <span className="dc-muted">{d.range}</span>
                      <span className="dc-num" style={{ marginLeft: "auto", fontWeight: 600 }}>{d.count}</span>
                      <span className="dc-muted dc-num" style={{ width: 38, textAlign: "right" }}>
                        {analytics.total ? Math.round((d.count / analytics.total) * 100) : 0}%
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Panel>

          <div className="dc-grid dc-grid-main">
            <Panel title="Scores by student" Icon={BarChart3} desc="Highest to lowest. The dashed line is the class average." delay={3}>
              {loading ? (
                <Skeleton h={260} r={10} />
              ) : chartData.length === 0 ? (
                <EmptyState Icon={BarChart3} title="No scores to chart" />
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <div style={{ minWidth: Math.max(chartData.length * 42, 320) }}>
                    <ResponsiveContainer width="100%" height={340}>
                      <BarChart data={chartData} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                        <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
                        <XAxis dataKey="name" tick={{ fill: "var(--text-muted)", fontSize: 11 }} tickLine={false} axisLine={{ stroke: "var(--border)" }} interval={0}
                          tickFormatter={(v) => String(v).split(" ")[0]} />
                        <YAxis domain={[0, 100]} tick={{ fill: "var(--text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} />
                        <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--hover)" }} />
                        <ReferenceLine y={analytics.avg} stroke="var(--text-muted)" strokeDasharray="4 4" />
                        <Bar dataKey="score" radius={[6, 6, 0, 0]} maxBarSize={30} animationDuration={900} animationEasing="ease-out">
                          {chartData.map((d, i) => <Cell key={i} fill={gradeMeta(getGrade(d.score)).color} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </Panel>

            <div style={{ display: "grid", gap: 20, alignContent: "start" }}>
              <Panel title="Top performers" Icon={Trophy} delay={4}>
                {loading ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} h={28} />)}
                  </div>
                ) : ranked.length === 0 ? (
                  <EmptyState Icon={Trophy} title="No results yet" />
                ) : (
                  <div className="dc-list">
                    {ranked.slice(0, 5).map((r, i) => (
                      <div key={r.student?.id ?? i} className="dc-list-row">
                        <span className="td-rank" data-top={i === 0 ? "true" : undefined}>{i + 1}</span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="dc-list-title">{r.student?.name || "Unknown student"}</div>
                          <div style={{ marginTop: 6 }}><ProgressBar value={r.avg} tone={gradeMeta(r.grade).tone} delay={i} height={4} /></div>
                        </div>
                        <span className="dc-num" style={{ fontWeight: 600, fontSize: 13.5, width: 44, textAlign: "right" }}>{r.avg}%</span>
                      </div>
                    ))}
                  </div>
                )}
              </Panel>

              {!loading && needsSupport.length > 0 && (
                <Panel title="Needs support" Icon={LifeBuoy} desc="Below the 40% pass mark." delay={5}>
                  <div className="dc-list">
                    {needsSupport.map((r, i) => (
                      <div key={r.student?.id ?? i} className="dc-list-row">
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="dc-list-title">{r.student?.name || "Unknown student"}</div>
                          {r.student?.admissionNo && <div className="dc-list-sub">{r.student.admissionNo}</div>}
                        </div>
                        <Badge tone="danger">{r.avg}%</Badge>
                      </div>
                    ))}
                  </div>
                </Panel>
              )}
            </div>
          </div>
        </>
      )}

      {/* Off-screen template captured into the PDF. Fixed colours on purpose so the
          document looks the same whether the app is in light or dark mode. */}
      <div style={printStyles.hiddenWrapper} aria-hidden="true" data-no-export>
        <div ref={reportRef} style={printStyles.page}>
          <div style={printStyles.header}>
            {school?.logoUrl && (
              <img src={resolveFileUrl(school.logoUrl)} alt="" crossOrigin="anonymous" style={{ width: 54, height: 54, objectFit: "contain", marginBottom: 6 }} />
            )}
            {school?.governmentLogoUrl && (
              <img src={resolveFileUrl(school.governmentLogoUrl)} alt="" crossOrigin="anonymous" style={{ position: "absolute", top: 0, right: 0, width: 54, height: 54, objectFit: "contain" }} />
            )}
            <h2 style={printStyles.collegeTitle}>{(school?.schoolName || "").toUpperCase()}</h2>
            {school?.motto && <p style={{ ...printStyles.collegeMeta, fontStyle: "italic" }}>"{school.motto}"</p>}
            <p style={printStyles.collegeMeta}>
              {[school?.address, school?.phone && `Tel: ${school.phone}`, school?.email && `Email: ${school.email}`, school?.website].filter(Boolean).join(" | ")}
            </p>
            <div style={printStyles.divider} />
            <h3 style={printStyles.reportTitle}>SUBJECT PERFORMANCE REPORT</h3>
            <p style={printStyles.dateLabel}><b>Date:</b> {new Date().toLocaleDateString("en-GB")}</p>
          </div>

          <div style={printStyles.metaGrid}>
            <div><b>Teacher:</b> {user.name || "—"}</div>
            <div><b>Subject:</b> {activeSubject || "—"}</div>
            <div><b>Assessment:</b> {selectedAssessment?.title || "—"}</div>
            <div><b>Students:</b> {analytics.total}</div>
            <div><b>Class mean:</b> {analytics.avg}%</div>
            <div><b>Pass rate:</b> {analytics.passRate}%</div>
          </div>

          <table style={printStyles.table} data-no-export>
            <thead>
              <tr>
                <th style={printStyles.th}>#</th>
                <th style={{ ...printStyles.th, textAlign: "left" }}>Student</th>
                <th style={printStyles.th}>Admission No.</th>
                <th style={printStyles.th}>Score</th>
                <th style={printStyles.th}>Grade</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((r, i) => (
                <tr key={i} style={{ pageBreakInside: "avoid" }}>
                  <td style={printStyles.td}>{i + 1}</td>
                  <td style={{ ...printStyles.td, textAlign: "left", fontWeight: 600 }}>{r.student?.name || "Unknown student"}</td>
                  <td style={printStyles.td}>{r.student?.admissionNo || "—"}</td>
                  <td style={printStyles.td}>{r.avg}%</td>
                  <td style={{ ...printStyles.td, fontWeight: 600 }}>{r.grade}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={printStyles.signatures}>
            {["Subject Teacher", "Head of Department", "Registrar"].map((t) => (
              <div key={t} style={printStyles.sigBlock}>
                <div style={printStyles.sigLine} />
                <p style={printStyles.sigTitle}>{t}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <style>{TEACHER_CSS}</style>
    </div>
  );
}

const TEACHER_CSS = `
.td-controls { display: flex; gap: 10px; flex-wrap: wrap; align-items: flex-end; }
.td-dist { display: flex; gap: 3px; height: 12px; border-radius: 999px; overflow: hidden; background: var(--track); }
.td-dist-seg { min-width: 6px; transform-origin: left center; animation: dcGrow .9s var(--ease) both; animation-delay: calc(var(--d, 0) * 90ms + 150ms); transition: flex-grow .6s var(--ease), filter .15s ease; }
.td-dist-seg:hover { filter: brightness(1.1); }
.td-dist-legend { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px 28px; margin-top: 16px; }
.td-dist-item { display: flex; align-items: center; gap: 8px; font-size: 13px; padding: 8px 0; border-bottom: 1px dashed var(--border); }
.td-swatch { width: 9px; height: 9px; border-radius: 3px; flex-shrink: 0; }
.td-rank { width: 24px; height: 24px; border-radius: 7px; display: grid; place-items: center; flex-shrink: 0; font-size: 12px; font-weight: 600; background: var(--track); color: var(--text-secondary); font-variant-numeric: tabular-nums; }
.td-rank[data-top='true'] { background: var(--primary-solid); color: #fff; }
@media (max-width: 640px) { .td-controls, .td-controls .dc-field { width: 100%; } }
`;

const printStyles = {
  hiddenWrapper: { position: "absolute", left: "-9999px", top: 0, width: "210mm" },
  page: {
    background: "#ffffff", color: "#0f172a", padding: "25mm 20mm", boxSizing: "border-box",
    fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif", position: "relative",
  },
  header: { textAlign: "center", position: "relative", marginBottom: "24px" },
  collegeTitle: { fontSize: "20pt", fontWeight: "800", margin: "0 0 6px 0", color: "#0f172a", letterSpacing: "-0.01em" },
  collegeMeta: { fontSize: "10pt", color: "#475569", margin: 0, fontWeight: "500" },
  divider: { height: "1px", background: "#cbd5e1", margin: "18px 0 16px 0" },
  reportTitle: { fontSize: "12pt", fontWeight: "700", letterSpacing: "0.06em", margin: "0 0 6px 0", color: "#8B1E2D" },
  dateLabel: { fontSize: "9.5pt", margin: 0, color: "#475569" },
  metaGrid: {
    display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px", background: "#f8fafc",
    padding: "14px 18px", borderRadius: "6px", marginBottom: "24px", fontSize: "10pt", border: "1px solid #e2e8f0",
  },
  table: { width: "100%", borderCollapse: "collapse", marginBottom: "40px" },
  th: {
    background: "#0f172a", color: "#ffffff", padding: "10px 14px", fontSize: "9.5pt", fontWeight: "700",
    textTransform: "uppercase", letterSpacing: "0.04em", textAlign: "center",
  },
  td: { padding: "11px 14px", fontSize: "10pt", borderBottom: "1px solid #e2e8f0", color: "#334155", textAlign: "center" },
  signatures: { display: "flex", justifyContent: "space-between", marginTop: "60px" },
  sigBlock: { width: "52mm", textAlign: "center" },
  sigLine: { height: "1px", background: "#94a3b8", marginBottom: "8px" },
  sigTitle: { fontSize: "9pt", color: "#475569", margin: 0, fontWeight: "600" },
};
