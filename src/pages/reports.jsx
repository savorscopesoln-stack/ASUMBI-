import { round2, fmt2 } from "../utils/format";
import { sortSubjectsByCode } from "../utils/subjectOrder";
import React, { useEffect, useMemo, useRef, useState } from "react";
import API, { resolveFileUrl } from "../api";
import { downloadServerPdf, renderDocument } from "../utils/serverPdf";
import useSchoolSettings from "../hooks/useSchoolSettings";
import useGradingSystem from "../hooks/useGradingSystem";
import useReportTheme from "../hooks/useReportTheme";
import OfficialAuthorisation from "../components/OfficialAuthorisation";
import { getGradeForScore, getOverallResultForScore, getOverallResult, getRemarkForScore, getPassMark, getTotalMarksPossible, scaleHasPoints, maxPointsPerSubject } from "../utils/grading";
import useInstitutionProfile from "../hooks/useInstitutionProfile";
import { reportColumns, reportCells, scaleLegend } from "../utils/institutionProfile";
import { downloadCsv } from "../utils/tableExport";
import ExamAnalysis from "../components/reports/ExamAnalysis";
import {
  ResponsiveContainer,
  BarChart,
  LineChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Bar,
  Line,
} from "recharts";
import {
  BarChart3, Trophy, FileText, Printer, Download, TrendingUp, AlertTriangle,
  ClipboardList, Layers, Award, FileSpreadsheet, UserRound, Info,
} from "lucide-react";
import {
  Screen, PageHeader, Panel, MetricStrip, Tabs, Button, Badge, EmptyState, Toast, ProgressBar,
} from "../components/dashboard/DashboardKit";


/* Grade, points, result and remark come from Admin → E-Assessments →
   Grading System (hooks/useGradingSystem.js + utils/grading.js). */

const TABS = [
  { key: "dashboard", label: "Overview", Icon: BarChart3 },
  { key: "analysis", label: "Analysis", Icon: TrendingUp },
  { key: "merit", label: "Merit list", Icon: Trophy },
  { key: "reports", label: "Report cards", Icon: FileText },
];

const scoreTone = (avg) => (avg >= 75 ? "success" : avg >= 60 ? "info" : avg >= 40 ? "warning" : "danger");

/* ================= PRINTABLE SHEETS (neutral, A4) ================= */
const RP_CSS = `
.rp-toolbar { display: flex; align-items: flex-end; gap: 12px; flex-wrap: wrap; }
.rp-toolbar .dc-field { min-width: 200px; }
.rp-list { display: grid; gap: 4px; }
.rp-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 9px 0; border-bottom: 1px solid var(--border); font-size: 13.5px; }
.rp-row:last-child { border-bottom: 0; }
.rp-row-name { color: var(--text); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rp-row-sub { color: var(--text-muted); font-size: 12px; }
.rp-heat { display: grid; grid-template-columns: minmax(0, 1fr) 90px 52px; align-items: center; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--border); font-size: 13.5px; }
.rp-heat:last-child { border-bottom: 0; }
.rp-insights { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.rp-insight { border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 12px 14px; }
.rp-insight-label { font-size: 12px; color: var(--text-muted); }
.rp-insight-value { font-size: 15px; font-weight: 600; color: var(--text); margin-top: 4px; }
.rp-chart { height: 240px; }
.rp-chart-title { font-size: 13px; font-weight: 600; color: var(--text); margin: 0 0 8px; }
.rp-chart-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr)); gap: 20px; }
.rp-print-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.rp-print-actions .dc-btn { justify-content: flex-start; }
.rp-cards { display: grid; gap: 20px; }
.rp-card-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 8px; flex-wrap: wrap; }
.rp-card-bar-title { font-size: 13.5px; font-weight: 600; color: var(--text); }

.rp-sheet { background: #fff; color: #111; border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 36px 40px; font-family: Inter, system-ui, sans-serif; font-size: 13px; line-height: 1.5; }
.rp-sheet * { box-sizing: border-box; }
.rp-lh { display: flex; align-items: center; gap: 20px; padding-bottom: 16px; border-bottom: 1px solid #999; margin-bottom: 20px; }
.rp-lh-logo { width: 72px; height: 72px; flex: none; display: flex; align-items: center; justify-content: center; border: 1px solid #ddd; border-radius: 6px; font-weight: 600; font-size: 20px; color: #444; overflow: hidden; }
.rp-lh-logo img { width: 100%; height: 100%; object-fit: contain; }
.rp-lh-main { flex: 1; min-width: 0; text-align: center; }
.rp-lh-name { margin: 0; font-size: 20px; font-weight: 600; letter-spacing: .02em; color: #111; }
.rp-lh-sub { margin: 4px 0 0; font-size: 13px; color: #444; }
.rp-lh-doc { margin: 6px 0 0; font-size: 13px; font-weight: 600; color: #111; }
.rp-lh-meta { flex: none; font-size: 12px; color: #444; text-align: right; line-height: 1.7; }
.rp-lh-meta b { color: #111; font-weight: 600; }
.rp-lh-gov { width: 72px; height: 72px; flex: none; display: flex; align-items: center; justify-content: center; }
.rp-lh-gov img { max-width: 100%; max-height: 100%; object-fit: contain; }
.rp-doc-title { margin: 0 0 14px; font-size: 15px; font-weight: 600; color: #111; text-align: center; }
.rp-profile { display: flex; gap: 20px; align-items: flex-start; margin-bottom: 20px; }
.rp-photo { width: 96px; height: 120px; object-fit: cover; flex: none; border: 1px solid #ddd; border-radius: 4px; background: #f2f2f2; }
.rp-facts { flex: 1; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border: 1px solid #ddd; border-radius: 4px; }
.rp-fact { padding: 10px 12px; border-right: 1px solid #ddd; border-bottom: 1px solid #ddd; }
.rp-fact:nth-child(3n) { border-right: 0; }
.rp-fact:nth-last-child(-n+3) { border-bottom: 0; }
.rp-fact-label { font-size: 11px; color: #666; }
.rp-fact-value { font-size: 14px; font-weight: 600; color: #111; margin-top: 2px; }
.rp-summary { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-bottom: 20px; }
.rp-sum { border: 1px solid #ddd; border-radius: 4px; padding: 12px; text-align: center; }
.rp-sum-label { font-size: 11px; color: #666; }
.rp-sum-value { font-size: 20px; font-weight: 600; color: #111; margin-top: 4px; }
.rp-table-title { display: flex; justify-content: space-between; align-items: baseline; margin: 0 0 8px; }
.rp-table-title h3 { margin: 0; font-size: 14px; font-weight: 600; color: #111; }
.rp-table-title span { font-size: 11px; color: #666; }
.rp-doc-table { width: 100%; border-collapse: collapse; font-size: 12.5px; color: #111; }
.rp-doc-table th { background: #f2f2f2; font-weight: 600; text-align: left; padding: 8px 10px; border: 1px solid #999; }
.rp-doc-table td { padding: 7px 10px; border: 1px solid #ddd; }
.rp-doc-table tr.rp-total td { font-weight: 600; background: #f7f7f7; border-color: #999; }
.rp-doc-table .rp-c { text-align: center; }
.rp-optional { margin-left: 8px; font-size: 10px; color: #666; border: 1px solid #ccc; border-radius: 999px; padding: 0 7px; }
.rp-note { margin: 8px 0 0; font-size: 11px; color: #666; }
.rp-auth { margin: 24px 0; }
.rp-security { margin: 0; font-size: 11.5px; color: #666; line-height: 1.6; padding-top: 12px; border-top: 1px solid #ddd; }
.rp-signs { display: flex; justify-content: space-between; gap: 24px; margin-top: 32px; flex-wrap: wrap; }
.rp-sign { min-width: 160px; font-size: 12px; color: #444; }
.rp-sign p { margin: 0 0 22px; color: #111; }
.rp-sign-line { border-bottom: 1px solid #111; margin-bottom: 6px; }
.rp-stamp { margin: 24px auto 0; width: 200px; height: 130px; display: flex; align-items: center; justify-content: center; text-align: center; border: 1px dashed #bbb; border-radius: 6px; font-size: 11px; color: #999; }
.rp-stamp-img { display: block; margin: 24px auto 0; width: 200px; height: 140px; object-fit: contain; }

@media (max-width: 900px) {
  .rp-insights, .rp-print-actions { grid-template-columns: 1fr; }
  .rp-lh { flex-wrap: wrap; }
  .rp-lh-meta { text-align: left; }
  .rp-facts { grid-template-columns: 1fr 1fr; }
  .rp-fact:nth-child(3n) { border-right: 1px solid #ddd; }
  .rp-fact:nth-child(2n) { border-right: 0; }
  .rp-summary { grid-template-columns: 1fr 1fr; }
  .rp-sheet { padding: 20px; }
}
`;

/* ================= OFFICIAL LETTERHEAD ================= */
const LetterHead = ({ school, docName, meta = [] }) => (
  <div className="rp-lh">
    <div className="rp-lh-logo">
      {school?.logoUrl
        ? <img src={resolveFileUrl(school.logoUrl)} alt="" crossOrigin="anonymous" />
        : (school?.shortName || "TTC").split(/\s+/).map((w) => w[0]).join("").slice(0, 3)}
    </div>
    <div className="rp-lh-main">
      <h1 className="rp-lh-name">{school?.schoolName || "School name not set"}</h1>
      {school?.motto && <p className="rp-lh-sub">{school.motto}</p>}
      {[school?.address, school?.phone && `Tel: ${school.phone}`].filter(Boolean).length > 0 && (
        <p className="rp-lh-sub">{[school?.address, school?.phone && `Tel: ${school.phone}`].filter(Boolean).join(" | ")}</p>
      )}
      <p className="rp-lh-doc">{docName}</p>
    </div>
    {meta.length > 0 && (
      <div className="rp-lh-meta">
        {meta.map(([k, v]) => <div key={k}><b>{k}:</b> {v}</div>)}
      </div>
    )}
    {school?.governmentLogoUrl && (
      <div className="rp-lh-gov">
        <img src={resolveFileUrl(school.governmentLogoUrl)} alt="" crossOrigin="anonymous" />
      </div>
    )}
  </div>
);

export default function Reports() {
  const { settings: school, getOfficial, signatory, signatories, getClassTeachers } = useSchoolSettings();
  const { gradingSystem } = useGradingSystem();
  // Institution type (Finance). TTC = the original card; CBE/CBET change headings, cells and hide positions.
  const profile = useInstitutionProfile();
  const legacy = profile.layout === "knec_legacy";
  const hasPoints = scaleHasPoints(gradingSystem);
  const cols = reportColumns(profile, hasPoints);
  const legend = legacy ? "" : scaleLegend(profile, gradingSystem, hasPoints);
  const cellsFor = (score) => reportCells(profile, hasPoints, getGradeForScore(score, gradingSystem));
  const passMark = getPassMark(gradingSystem);
  const dean = getOfficial("dean");
  const principal = getOfficial("principal");
  const reportTheme = useReportTheme(school?.reportTheme);
  const [printClass, setPrintClass] = useState("ALL");
  const [assessmentId, setAssessmentId] = useState("");
  const [marks, setMarks] = useState([]);
  const [students, setStudents] = useState([]);
  const [subjects, setSubjects] = useState([]);
  // E-Assessments → "Report Form Subjects": which subjects the report form shows
  // and which of them are optional (shown, but only counted for students who took them).
  const [reportForm, setReportForm] = useState({ configured: false, subjects: [] });
  const [assessments, setAssessments] = useState([]);
  // View: one assessment (one paper), or a whole Main Examination with every paper combined.
  const [view, setView] = useState("assessment");
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState("");
  const [combined, setCombined] = useState(null);

  const [tab, setTab] = useState("dashboard");
  const [booting, setBooting] = useState(true);
  const [loadingMarks, setLoadingMarks] = useState(false);
  const [busy, setBusy] = useState("");
  const [toast, setToast] = useState(null);
  // Average mark per assessment, remembered as each assessment is opened,
  // so the trend chart compares every assessment viewed in this session.
  const [trendCache, setTrendCache] = useState({});

  const reportRefs = useRef({});
  const meritRef = useRef();

  const notify = (msg, type = "success") => {
    setToast({ msg, type, id: Date.now() });
    setTimeout(() => setToast(null), 3200);
  };

  const classOptions = useMemo(() => {
    const set = new Set();
    students.forEach((s) => {
      if (s.studentClass) set.add(s.studentClass);
    });
    return ["ALL", ...Array.from(set)];
  }, [students]);

  /* ================= LOAD ================= */
  useEffect(() => {
    (async () => {
      try {
        const [a, s, sub] = await Promise.all([
          API.get("/assessments"),
          API.get("/students"),
          API.get("/subjects"),
        ]);
        setAssessments(a.data || []);
        setStudents(s.data || []);
        setSubjects(sortSubjectsByCode(sub.data || []));
      } catch {
        notify("Could not load assessments, students or subjects.", "error");
      }
      try {
        const ex = await API.get("/combined-results/exams");
        setExams(ex.data?.exams || []);
      } catch {
        setExams([]); // Examinations module off, or no main examinations yet
      }
      try {
        const src = await API.get("/report-card-source");
        setReportForm({ configured: !!src.data?.configured, subjects: src.data?.subjects || [] });
      } catch {
        setReportForm({ configured: false, subjects: [] });
      } finally {
        setBooting(false);
      }
    })();
  }, []);

  const load = async () => {
    if (!assessmentId) {
      setMarks([]);
      return;
    }
    setLoadingMarks(true);
    try {
      const res = await API.get(`/marks/${assessmentId}`);
      const rows = res.data || [];
      setMarks(rows);
      if (rows.length) {
        const avg = rows.reduce((s, m) => s + Number(m.score), 0) / rows.length;
        setTrendCache((c) => ({ ...c, [assessmentId]: round2(avg) }));
      }
    } catch {
      setMarks([]);
      notify("Could not load marks for this assessment.", "error");
    } finally {
      setLoadingMarks(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assessmentId]);

  /* Main examination, every paper combined (backend applies the official rules). */
  const loadCombined = async () => {
    if (view !== "exam" || !examId) return;
    setLoadingMarks(true);
    try {
      const res = await API.get(`/combined-results/exams/${examId}`);
      const data = res.data || null;
      setCombined(data);
      const rows = data?.rows || [];
      if (rows.length) {
        const avg = rows.reduce((s, r) => s + Number(r.average), 0) / rows.length;
        setTrendCache((c) => ({ ...c, [`exam:${examId}`]: round2(avg) }));
      }
    } catch {
      setCombined(null);
      notify("Could not load the combined results for this examination.", "error");
    } finally {
      setLoadingMarks(false);
    }
  };

  useEffect(() => {
    loadCombined();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, examId]);

  const activeCombined = view === "exam" && combined && String(combined.exam?.id) === String(examId) ? combined : null;

  /* ================= MAP ================= */
  const studentMap = useMemo(() => {
    const m = {};
    students.forEach((s) => (m[s.id] = s));
    return m;
  }, [students]);

  /* ================= REPORTS (UNCHANGED LOGIC) ================= */
  const reports = useMemo(() => {
    if (view === "exam") {
      if (!activeCombined) return [];
      const colBy = new Map((activeCombined.columns || []).map((c) => [c.key, c]));
      return (activeCombined.rows || []).map((row) => {
        const subjectBreakdown = row.cells.filter((c) => c.status !== "n/a").map((c) => {
          const col = colBy.get(c.key) || {};
          const has = c.percentage != null && ["sat", "sat_not_counted", "absent"].includes(c.status);
          const score = has ? Number(c.percentage) : 0;
          const g = has && c.status !== "absent" ? getGradeForScore(score, gradingSystem) : null;
          return {
            subject: col.subject,
            optional: !!col.optional,
            marked: c.status === "sat" || c.status === "sat_not_counted",
            score,
            counted: !!c.counted,
            status: c.status,
            // AB = registered, did not sit (counts as 0) · Pending = not released (not counted) · — = optional not taken / other paper of a split subject
            display: c.status === "absent" ? "AB" : c.status === "pending" ? "Pending" : (c.status === "optional" || c.status === "spare") ? "—" : `${score}%`,
            grade: g ? g.grade : "",
            points: g ? g.label : "",
            result: g ? getOverallResultForScore(score, gradingSystem) : "",
            remark: c.status === "absent" ? "Absent" : c.status === "pending" ? "Not released" : g ? getRemarkForScore(score, gradingSystem) : "",
          };
        });
        const failedCount = subjectBreakdown.filter((x) => x.counted && x.score < passMark).length;
        const avg = Number(row.average);
        return {
          studentId: String(row.student_id),
          student: studentMap[row.student_id] || { id: row.student_id, name: row.name, admissionNo: row.admission_no, studentClass: row.student_class },
          total: row.total,
          possible: row.possible,
          avg,
          subjects: subjectBreakdown,
          grade: getGradeForScore(avg, gradingSystem),
          failedCount,
          result: getOverallResult(avg, failedCount, gradingSystem),
        };
      }).sort((a, b) => b.avg - a.avg);
    }

    const map = {};

    marks.forEach((m) => {
      if (!map[m.studentId]) map[m.studentId] = {};
      map[m.studentId][m.subjectId] = Number(m.score);
    });

    const list = Object.keys(map).map((studentId) => {
      const studentScores = map[studentId];

      let total = 0;
      let count = 0;
      let failedCount = 0; // counted subjects below the pass mark (Grading System "minimum failed subjects" rule)

      // Configured Report Form Subjects replace the full subject list; an optional
      // one counts toward the total, the count and so the average ONLY if this
      // student did it (has a mark) — otherwise it is left out for them alone.
      const listedSubjects = reportForm.configured
        ? reportForm.subjects.map((ss) => {
            const full = subjects.find((x) => x.id === ss.id || x.name === ss.name);
            return { ...(full || { id: ss.id, name: ss.name, code: ss.code }), optional: !!ss.optional };
          })
        : subjects;

      const subjectBreakdown = listedSubjects.map((sub) => {
        const marked = studentScores[sub.id] !== undefined;
        const score = marked ? Number(studentScores[sub.id]) : 0;

        if (!sub.optional || marked) {
          total += score;
          count++;
          if (score < getPassMark(gradingSystem)) failedCount++;
        }

        const grade = getGradeForScore(score, gradingSystem);

        return {
          subject: sub.name,
          optional: !!sub.optional,
          marked,
          score,
          grade: grade.grade,                      // GRADE  = grade from the Grading System
          points: grade.label,                     // POINTS = band label
          result: getOverallResultForScore(score, gradingSystem), // RESULT = result label
          remark: getRemarkForScore(score, gradingSystem),
        };
      });

      const avg = round2(total / (count || 1));

      return {
        studentId,
        student: studentMap[studentId],
        total,                 // sum of subject marks
        possible: getTotalMarksPossible(gradingSystem, count), // Grading System "Total Marks That Can Be Achieved" (blank → count × 100)
        avg,
        subjects: subjectBreakdown,
        grade: getGradeForScore(avg, gradingSystem),
        failedCount,
        result: getOverallResult(avg, failedCount, gradingSystem),
      };
    });

    // Sorted by performance: positions everywhere follow this order.
    return list.sort((a, b) => b.avg - a.avg);
  }, [marks, subjects, studentMap, gradingSystem, reportForm, view, activeCombined, passMark]);

  /* ================= MERIT LIST ================= */
  // Highest average first (analytics); the printed list is ranked only when the
  // institution shows positions — otherwise it is an alphabetical results list with no Pos column.
  const byAverage = useMemo(() => [...reports].sort((a, b) => b.avg - a.avg), [reports]);
  const meritList = useMemo(() => {
    if (!profile.showPositions) {
      return [...reports]
        .sort((a, b) => String(a.student?.name || "").localeCompare(String(b.student?.name || "")))
        .map((r) => ({ ...r, position: null }));
    }
    return byAverage.map((r, i) => ({ ...r, position: i + 1 }));
  }, [reports, byAverage, profile.showPositions]);
  const meritTitle = profile.showPositions ? "Merit list" : "Results list";

  /* ================= ANALYTICS ================= */
  const analytics = useMemo(() => {
    if (!meritList.length) return {};

    const avg = meritList.reduce((a, b) => a + b.avg, 0) / meritList.length;
    const pass = meritList.filter((s) => s.avg >= passMark).length;

    return {
      avg: round2(avg),
      highest: Math.max(...meritList.map((r) => r.avg)),
      lowest: Math.min(...meritList.map((r) => r.avg)),
      total: meritList.length,
      passRate: Math.round((pass / meritList.length) * 100),
    };
  }, [meritList, passMark]);

  /* Average per subject across every student in the assessment. */
  const subjectAverages = useMemo(
    () =>
      view === "exam" && activeCombined
        ? (activeCombined.columns || []).map((col) => {
            // counted papers only (sat, or absent = 0); optional-not-taken and pending are left out
            const vals = (activeCombined.rows || []).map((r) => r.cells.find((c) => c.key === col.key)).filter((c) => c && c.counted && c.percentage != null).map((c) => Number(c.percentage));
            return vals.length ? { name: col.subject, avg: round2(vals.reduce((a, b) => a + b, 0) / vals.length) } : null;
          }).filter(Boolean) // a paper with no released marks yet is not a 0 average
        : subjects.map((sub) => {
        const avg =
          reports.reduce((sum, r) => {
            const s = r.subjects.find((x) => x.subject === sub.name);
            return sum + (s ? s.score : 0);
          }, 0) / (reports.length || 1);
        return { name: sub.name, avg: round2(avg) };
      }),
    [subjects, reports, view, activeCombined]
  );

  const classAverages = useMemo(
    () =>
      classOptions
        .filter((c) => c !== "ALL")
        .map((cls) => {
          const rows = reports.filter((r) => r.student?.studentClass === cls);
          return { name: cls, avg: round2(rows.reduce((s, r) => s + r.avg, 0) / (rows.length || 1)), count: rows.length };
        })
        .filter((c) => c.count > 0),
    [classOptions, reports]
  );

  const trend = useMemo(
    () => [
      ...assessments
        .filter((a) => trendCache[a.id] !== undefined)
        .map((a) => ({ name: a.name, avg: trendCache[a.id] })),
      ...exams
        .filter((e) => trendCache[`exam:${e.id}`] !== undefined)
        .map((e) => ({ name: `${e.name} (combined)`, avg: trendCache[`exam:${e.id}`] })),
    ],
    [assessments, exams, trendCache]
  );

  const strengths = useMemo(() => [...subjectAverages].sort((a, b) => b.avg - a.avg).slice(0, 3), [subjectAverages]);
  const weaknesses = useMemo(() => [...subjectAverages].sort((a, b) => a.avg - b.avg).slice(0, 3), [subjectAverages]);
  const atRisk = useMemo(() => reports.filter((r) => r.avg < 40), [reports]);
  const bestClass = useMemo(() => [...classAverages].sort((a, b) => b.avg - a.avg)[0], [classAverages]);
  const bestSubject = strengths[0];

  const filteredReports = useMemo(
    () => (printClass === "ALL" ? reports : reports.filter((r) => r.student?.studentClass === printClass)),
    [reports, printClass]
  );

  const assessmentName = view === "exam"
    ? (exams.find((e) => String(e.id) === String(examId))?.name || activeCombined?.exam?.name || "")
    : (assessments.find((a) => String(a.id) === String(assessmentId))?.name || "");
  const selected = view === "exam" ? !!examId : !!assessmentId;
  const classLabel = (c) => (c === "ALL" ? "All classes" : c);
  const today = new Date().toLocaleDateString();

  /* ================= EXPORTS ================= */
  /* Official documents are drawn by the server in the Savannah house style, each with the seal,
     the security features and its own registered verification code (update 17). */
  const examYear = String(school?.academicYear || school?.currentYear || new Date().getFullYear());
  const rankIn = (list, avg) => 1 + list.filter((x) => x.avg > avg).length;
  const signLines = () => [
    { title: `${profile.terms.classTeacher || "Class teacher"}'s remarks`, name: "", text: "" },
    ...(signatories.length ? signatories.slice(0, 2).map((x) => ({ title: x.title || "Approved by", name: [x.name, x.title].filter(Boolean).join(", "), text: "" })) : [{ title: "Approved by", name: "", text: "" }]),
  ];
  const cardFor = (r, kind) => {
    const sameClass = reports.filter((x) => x.student?.studentClass === r.student?.studentClass);
    return {
      title: kind === "TRANSCRIPTS" ? "Transcript" : "Report Form",
      learner: { name: r.student?.name || "", admissionNo: String(r.student?.admissionNo || r.student?.id || ""), className: r.student?.studentClass || "" },
      exam: { name: assessmentName, year: examYear },
      labels: { subject: legacy ? "Subject" : profile.terms.subject, grade: cols.c3, points: profile.pointsHeader || "Points", remark: cols.c5 },
      maxPoints: hasPoints ? maxPointsPerSubject(gradingSystem) : 0,
      subjects: r.subjects.filter((x) => x.status !== "spare").map((x) => {
        const has = view === "exam" ? ["sat", "sat_not_counted"].includes(x.status) : x.marked;
        const g = has ? getGradeForScore(x.score, gradingSystem) : null;
        return {
          name: x.subject, score: has ? Number(x.score) : null,
          note: has ? "" : view === "exam" ? (x.display === "—" ? "—" : x.display) : (x.optional ? "—" : "AB"),
          grade: has ? (legacy ? x.grade : cellsFor(x.score).c3) || "" : "",
          points: has && hasPoints && g && g.points != null && g.points !== "" ? Number(g.points) : null,
          remark: has ? (legacy ? x.remark : cellsFor(x.score).c5) || "" : x.remark || "",
          optional: !!x.optional,
        };
      }),
      summary: { mean: Math.floor(Number(r.avg) + 1e-9), grade: (profile.isCbet ? r.grade?.label : r.grade?.grade || r.grade?.label) || "", result: r.result || "", totalMarks: Number(r.total), maxMarks: r.possible || null },
      positions: { classPosition: rankIn(sameClass, r.avg), classRankedCount: sameClass.length, overallPosition: rankIn(reports, r.avg), overallRankedCount: reports.length },
      showPositions: !!profile.showPositions,
      scale: legend || "",
      remarks: signLines(),
    };
  };

  const printAllReports = async (fileLabel = "REPORTS", layout = "card") => {
    if (!filteredReports.length) {
      notify("There are no report cards to print for this selection.", "error");
      return;
    }
    setBusy(layout === "slip" ? "SLIPS" : fileLabel);
    try {
      const what = layout === "slip" ? "result slips" : fileLabel === "TRANSCRIPTS" ? "transcripts" : "report cards";
      const out = await downloadServerPdf("/documents/report-cards", {
        layout, kind: fileLabel === "TRANSCRIPTS" ? "transcript" : "report",
        filename: `${printClass === "ALL" ? "All classes" : printClass} - ${what}`,
        cards: filteredReports.map((r) => ({ studentId: Number(r.studentId) || null, card: cardFor(r, fileLabel) })),
      }, `${printClass === "ALL" ? "ALL_STUDENT" : printClass}_${fileLabel}.pdf`);
      if (out.ok) notify(`${filteredReports.length} ${what} saved as PDF, each with its own verification code.`);
      else notify(out.message, "error");
    } finally {
      setBusy("");
    }
  };

  const printAllTranscripts = () => printAllReports("TRANSCRIPTS");
  const printResultSlips = () => printAllReports("REPORTS", "slip");

  const printMeritList = async () => {
    if (!meritList.length) {
      notify(`There is no ${meritTitle.toLowerCase()} for this assessment yet.`, "error");
      return;
    }
    setBusy("MERIT");
    try {
      const subjectNames = [...new Set(meritList.flatMap((r) => r.subjects.filter((x) => x.status !== "spare").map((x) => x.subject)))].slice(0, 16);
      const short = (n) => String(n).split(/\s+/).map((w) => w.slice(0, 3)).join(" ").slice(0, 9);
      const columns = [
        ...(profile.showPositions ? [{ key: "pos", header: "Pos", align: "center" }] : []),
        { key: "name", header: "Name" }, { key: "cls", header: "Class" },
        ...subjectNames.map((n, i) => ({ key: `s${i}`, header: short(n), align: "center" })),
        { key: "total", header: "Total", align: "center" }, { key: "avg", header: "Mean", align: "center" },
        { key: "grade", header: cols.c3, align: "center" }, { key: "result", header: "Result" },
      ];
      const rows = meritList.map((r) => {
        const o = { pos: r.position, name: r.student?.name || "", cls: r.student?.studentClass || "—", total: Math.floor(Number(r.total) + 1e-9), avg: fmt2(r.avg), grade: (profile.isCbet ? r.grade?.label : r.grade?.grade || r.grade?.label) || "—", result: r.result || "" };
        subjectNames.forEach((n, i) => { const x = r.subjects.find((y) => y.subject === n); o[`s${i}`] = !x ? "—" : view === "exam" ? (["sat", "sat_not_counted"].includes(x.status) ? Math.floor(x.score) : x.display) : x.marked ? Math.floor(x.score) : (x.optional ? "—" : "AB"); });
        return o;
      });
      const out = await renderDocument({
        type: "list", title: meritTitle, examinationName: assessmentName, academicYear: examYear,
        subtitle: `${meritList.length} ${profile.terms.learners.toLowerCase()}${profile.showPositions ? ", ranked by average (ties share a position)" : ", alphabetical"}`,
        landscape: true,
        ref: `merit:${view}:${view === "exam" ? examId : assessmentId}`,
        lines: [["Candidates", String(meritList.length)], ["Mean", `${fmt2(analytics.avg)}%`], ["Pass rate", `${analytics.passRate}%`]],
        sections: [
          { stats: [{ label: profile.terms.learners, value: String(analytics.total) }, { label: "Mean", value: `${fmt2(analytics.avg)}%` }, { label: "Highest", value: `${fmt2(analytics.highest)}%` }, { label: "Lowest", value: `${fmt2(analytics.lowest)}%` }, { label: "Pass rate", value: `${analytics.passRate}%` }] },
          ...(profile.showPositions ? [{ heading: "Top three", podium: meritList.slice(0, 3).map((r) => ({ name: r.student?.name || "", value: `${fmt2(r.avg)}%`, sub: r.student?.studentClass || "" })) }] : []),
          { heading: meritTitle, columns, rows, signatures: ["Prepared by: Assessment Officer", ...(signatories.length ? signatories.slice(0, 2).map((x) => `Approved by: ${x.title || "Official"}`) : ["Approved by"])] },
        ],
        filename: profile.showPositions ? "MERIT" : "RESULTS-LIST",
      });
      if (!out.ok) notify(out.message, "error");
    } finally {
      setBusy("");
    }
  };

  const downloadTranscript = async (r) => {
    setBusy(`T-${r.studentId}`);
    try {
      const out = await downloadServerPdf("/documents/report-cards", { kind: "transcript", filename: `${r.student?.name || "student"} - Transcript`, cards: [{ studentId: Number(r.studentId) || null, card: cardFor(r, "TRANSCRIPTS") }] }, `${r.student?.name || "student"}_TRANSCRIPT.pdf`);
      if (!out.ok) notify(out.message, "error");
    } finally {
      setBusy("");
    }
  };

  const exportMeritCsv = async () => {
    try {
      await downloadCsv({
        title: meritTitle,
        subtitle: `${assessmentName} · ${meritList.length} ${profile.terms.learners.toLowerCase()}`,
        head: profile.showPositions ? ["Position", "Name", "Class", "Average", "Result"] : ["Name", "Class", "Average", "Result"],
        body: meritList.map((r) => [...(profile.showPositions ? [r.position] : []), r.student?.name || "", r.student?.studentClass || "", fmt2(r.avg), r.result]),
        filename: profile.showPositions ? "merit-list" : "results-list",
      });
    } catch {
      notify("The CSV could not be generated.", "error");
    }
  };

  /* ================= UI ================= */
  const chartTick = { fontSize: 11, fill: "var(--text-muted)" };
  const tooltipStyle = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12, color: "var(--text)" };

  const noAssessment = (
    <EmptyState
      Icon={ClipboardList}
      title={view === "exam" ? "Choose a main examination" : "Choose an assessment"}
      hint={view === "exam"
        ? "Pick a main examination at the top of the page to see every paper combined: results, the merit list and report cards."
        : "Pick an assessment at the top of the page to see results, the merit list and report cards."}
    />
  );

  const noMarks = (
    <EmptyState
      Icon={ClipboardList}
      title="No marks yet"
      hint={view === "exam" ? "No marks have been released for any paper of this examination yet." : "No marks have been entered for this assessment."}
    />
  );

  const classSelect = (
    <div className="dc-field">
      <label className="dc-field-label" htmlFor="rp-class">Class</label>
      <select id="rp-class" className="dc-select" value={printClass} onChange={(e) => setPrintClass(e.target.value)}>
        {classOptions.map((cls) => (
          <option key={cls} value={cls}>{classLabel(cls)}</option>
        ))}
      </select>
    </div>
  );

  const metricItems = [
    { label: "Students", value: analytics.total ?? "—", Icon: UserRound, foot: assessmentName || (view === "exam" ? "No examination selected" : "No assessment selected") },
    { label: "Average", value: analytics.avg != null ? fmt2(analytics.avg) : "—", suffix: analytics.avg != null ? "%" : "", Icon: BarChart3, foot: "Mean of student averages" },
    { label: "Pass rate", value: analytics.passRate ?? "—", suffix: analytics.passRate != null ? "%" : "", Icon: Award, foot: `Pass mark ${passMark}%` },
    { label: "Highest", value: analytics.highest != null ? fmt2(analytics.highest) : "—", Icon: TrendingUp, foot: byAverage[0]?.student?.name || "—" },
    { label: "Lowest", value: analytics.lowest != null ? fmt2(analytics.lowest) : "—", Icon: AlertTriangle, foot: byAverage[byAverage.length - 1]?.student?.name || "—" },
  ];

  const hasData = selected && !loadingMarks && reports.length > 0;

  return (
    <Screen>
      <style>{RP_CSS}</style>
      <Toast toast={toast} />

      <PageHeader
        title="Results and reports"
        desc={`${school?.shortName ? `${school.shortName} · ` : ""}Examination results, merit lists and report cards.`}
        Icon={FileSpreadsheet}
        actions={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <select className="dc-select" aria-label="View" value={view} onChange={(e) => setView(e.target.value)} style={{ width: 210 }}>
              <option value="assessment">Single assessment</option>
              <option value="exam">Main exam (combined)</option>
            </select>
            {view === "exam" ? (
              <select
                className="dc-select"
                aria-label="Main examination"
                value={examId}
                onChange={(e) => setExamId(e.target.value)}
                disabled={booting}
                style={{ width: 320 }}
              >
                <option value="">{booting ? "Loading examinations…" : exams.length ? "Select main examination" : "No main examinations yet"}</option>
                {exams.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}{e.term ? ` · Term ${e.term}` : ""}{e.academic_year ? ` ${e.academic_year}` : ""}
                  </option>
                ))}
              </select>
            ) : (
              <select
                className="dc-select"
                aria-label="Assessment"
                value={assessmentId}
                onChange={(e) => setAssessmentId(e.target.value)}
                disabled={booting}
                style={{ width: 260 }}
              >
                <option value="">{booting ? "Loading assessments…" : "Select assessment"}</option>
                {assessments.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            )}
          </div>
        }
      />

      <Tabs
        tabs={TABS.map((t) => ({ ...t, label: t.key === "merit" ? meritTitle : t.label, count: t.key === "reports" && reports.length ? filteredReports.length : undefined }))}
        value={tab}
        onChange={setTab}
      />

      {/* ================= OVERVIEW ================= */}
      {view === "exam" && activeCombined && !loadingMarks && (
        <div className="dc-inline" data-tone="info" style={{ marginTop: 0, marginBottom: 20 }}>
          <Info size={15} style={{ color: "var(--info)", flexShrink: 0 }} />
          <span className="dc-inline-text">
            {activeCombined.released_papers} of {activeCombined.papers} papers released and combined. Each paper counts as its percentage;
            AB means registered but did not sit (counts as 0); papers not released yet are left out.
            {activeCombined.pending_students > 0 ? ` ${activeCombined.pending_students} student(s) have no released marks yet and are not ranked.` : ""}
          </span>
        </div>
      )}

      {tab === "dashboard" && (
        <>
          <MetricStrip items={metricItems} loading={loadingMarks} />
          <div style={{ height: 20 }} />

          <div className="dc-grid dc-grid-main">
            <div style={{ display: "grid", gap: 20, alignContent: "start", minWidth: 0 }}>
              <Panel title="Performance" Icon={BarChart3} desc="Average score per subject and per class for the selected assessment.">
                {!selected ? noAssessment : !hasData ? (loadingMarks ? <p className="dc-muted">Loading marks…</p> : noMarks) : (
                  <div className="rp-chart-grid">
                    <div className="rp-chart">
                      <p className="rp-chart-title">By subject</p>
                      <ResponsiveContainer width="100%" height="88%">
                        <BarChart data={subjectAverages}>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                          <XAxis dataKey="name" tick={chartTick} interval={0} angle={-20} textAnchor="end" height={54} />
                          <YAxis tick={chartTick} domain={[0, 100]} width={32} />
                          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--hover)" }} formatter={(v) => [`${fmt2(v)}%`, "Average"]} />
                          <Bar dataKey="avg" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="rp-chart">
                      <p className="rp-chart-title">By class</p>
                      <ResponsiveContainer width="100%" height="88%">
                        <BarChart data={classAverages}>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                          <XAxis dataKey="name" tick={chartTick} height={54} />
                          <YAxis tick={chartTick} domain={[0, 100]} width={32} />
                          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--hover)" }} formatter={(v) => [`${fmt2(v)}%`, "Average"]} />
                          <Bar dataKey="avg" fill="var(--text-muted)" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </Panel>

              <Panel title="Trend across assessments" Icon={TrendingUp} desc="Average mark in each assessment opened on this page.">
                {trend.length < 2 ? (
                  <p className="dc-muted" style={{ margin: 0 }}>
                    {trend.length === 0 ? "The trend appears once marks are loaded." : "Open another assessment above to compare it with this one."}
                  </p>
                ) : (
                  <div className="rp-chart">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={trend}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                        <XAxis dataKey="name" tick={chartTick} />
                        <YAxis tick={chartTick} width={32} />
                        <Tooltip contentStyle={tooltipStyle} formatter={(v) => [fmt2(v), "Average"]} />
                        <Line type="monotone" dataKey="avg" stroke="var(--primary)" strokeWidth={2} dot={{ r: 3 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Panel>

              <Panel title="Strengths and weaknesses" Icon={Layers} desc="Highest and lowest subject averages.">
                {!hasData ? (
                  <p className="dc-muted" style={{ margin: 0 }}>No results to compare yet.</p>
                ) : (
                  <div className="rp-insights">
                    <div>
                      <p className="rp-chart-title">Strongest subjects</p>
                      <div className="rp-list">
                        {strengths.map((s) => (
                          <div className="rp-row" key={s.name}>
                            <span className="rp-row-name">{s.name}</span>
                            <Badge tone="success">{fmt2(s.avg)}</Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="rp-chart-title">Weakest subjects</p>
                      <div className="rp-list">
                        {weaknesses.map((s) => (
                          <div className="rp-row" key={s.name}>
                            <span className="rp-row-name">{s.name}</span>
                            <Badge tone="danger">{fmt2(s.avg)}</Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </Panel>

              <Panel title="Insights" Icon={Award}>
                {!hasData ? (
                  <p className="dc-muted" style={{ margin: 0 }}>Insights appear once marks are loaded.</p>
                ) : (
                  <>
                    <div className="rp-insights" style={{ marginBottom: 16 }}>
                      <div className="rp-insight">
                        <div className="rp-insight-label">Best performing class</div>
                        <div className="rp-insight-value">{bestClass ? `${bestClass.name} · ${fmt2(bestClass.avg)}` : "—"}</div>
                      </div>
                      <div className="rp-insight">
                        <div className="rp-insight-label">Best performing subject</div>
                        <div className="rp-insight-value">{bestSubject ? `${bestSubject.name} · ${fmt2(bestSubject.avg)}` : "—"}</div>
                      </div>
                    </div>
                    <p className="rp-chart-title">Bottom 5 students</p>
                    <div className="rp-list">
                      {[...reports].sort((a, b) => a.avg - b.avg).slice(0, 5).map((s) => (
                        <div className="rp-row" key={s.studentId}>
                          <span className="rp-row-name">
                            {s.student?.name || "Unknown student"}
                            <span className="rp-row-sub"> · {s.student?.studentClass || "—"}</span>
                          </span>
                          <Badge tone={scoreTone(s.avg)}>{fmt2(s.avg)}</Badge>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </Panel>
            </div>

            <div style={{ display: "grid", gap: 20, alignContent: "start", minWidth: 0 }}>
              <Panel title="Printing" Icon={Printer} desc="Official documents for the selected assessment.">
                <div style={{ display: "grid", gap: 14 }}>
                  {classSelect}
                  <div className="rp-print-actions">
                    <Button Icon={Trophy} onClick={printMeritList} loading={busy === "MERIT"} disabled={!hasData || !!busy}>{meritTitle}</Button>
                    <Button Icon={FileText} onClick={printResultSlips} loading={busy === "SLIPS"} disabled={!hasData || !!busy}>Result slips</Button>
              <Button Icon={FileText} onClick={printAllTranscripts} loading={busy === "TRANSCRIPTS"} disabled={!hasData || !!busy}>Transcripts</Button>
                    <Button Icon={UserRound} onClick={() => setTab("reports")} disabled={!hasData}>Report cards</Button>
                    <Button Icon={FileText} onClick={printResultSlips} loading={busy === "SLIPS"} disabled={!hasData || !!busy}>Result slips</Button>
                    <Button Icon={Printer} variant="primary" onClick={() => printAllReports()} loading={busy === "REPORTS"} disabled={!hasData || !!busy}>Print class</Button>
                  </div>
                  <div className="dc-inline" data-tone="info">
                    Printing {classLabel(printClass).toLowerCase()} · {hasData ? `${filteredReports.length} student(s)` : "no results loaded"}
                  </div>
                </div>
              </Panel>

              <Panel title="Subject averages" Icon={BarChart3}>
                {!hasData ? <p className="dc-muted" style={{ margin: 0 }}>No subject averages yet.</p> : (
                  <div>
                    {subjectAverages.map((s) => (
                      <div className="rp-heat" key={s.name}>
                        <span className="rp-row-name">{s.name}</span>
                        <ProgressBar value={s.avg} max={100} tone={scoreTone(s.avg)} height={6} />
                        <span className="dc-num" style={{ textAlign: "right", fontWeight: 600 }}>{fmt2(s.avg)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </Panel>

              {profile.showPositions && <Panel title="Top students" Icon={Trophy}>
                {!hasData ? <p className="dc-muted" style={{ margin: 0 }}>No ranking yet.</p> : (
                  <div className="rp-list">
                    {meritList.slice(0, 5).map((s) => (
                      <div className="rp-row" key={s.studentId}>
                        <span className="rp-row-name">
                          <span className="dc-muted dc-num" style={{ marginRight: 8 }}>{s.position}.</span>
                          {s.student?.name || "Unknown student"}
                        </span>
                        <b className="dc-num">{fmt2(s.avg)}</b>
                      </div>
                    ))}
                  </div>
                )}
              </Panel>}

              <Panel title="Needs support" Icon={AlertTriangle} desc="Students averaging below 40%.">
                {!hasData ? <p className="dc-muted" style={{ margin: 0 }}>No results yet.</p> : atRisk.length === 0 ? (
                  <div className="dc-inline" data-tone="success">No students are below 40%.</div>
                ) : (
                  <div className="rp-list">
                    {atRisk.slice(0, 5).map((s) => (
                      <div className="rp-row" key={s.studentId}>
                        <span className="rp-row-name">{s.student?.name || "Unknown student"}</span>
                        <Badge tone="danger">{fmt2(s.avg)}</Badge>
                      </div>
                    ))}
                    {atRisk.length > 5 && <div className="rp-row-sub" style={{ paddingTop: 6 }}>and {atRisk.length - 5} more</div>}
                  </div>
                )}
              </Panel>
            </div>
          </div>
        </>
      )}

      {/* ================= ANALYSIS ================= */}
      {tab === "analysis" && (
        !selected ? noAssessment : loadingMarks ? <p className="dc-muted">Loading marks…</p> : !reports.length ? noMarks : (
          <ExamAnalysis
            rows={reports}
            view={view}
            currentId={view === "exam" ? examId : assessmentId}
            title={assessmentName}
            passMark={passMark}
            gradingSystem={gradingSystem}
            assessments={assessments}
            exams={exams}
            subjects={subjects}
            school={school}
            LetterHead={LetterHead}
            notify={notify}
          />
        )
      )}

      {/* ================= MERIT ================= */}
      {tab === "merit" && (
        <Panel
          title={meritTitle}
          Icon={Trophy}
          desc={profile.showPositions
            ? (assessmentName ? `${assessmentName} · ${meritList.length} student(s), ranked by average.` : "Ranked by average score.")
            : `${assessmentName ? `${assessmentName} · ` : ""}${meritList.length} ${profile.terms.learners.toLowerCase()} in alphabetical order. ${profile.terms.learners} are not ranked.`}
          actions={hasData && (
            <>
              <Button size="sm" Icon={Download} onClick={exportMeritCsv}>CSV</Button>
              <Button size="sm" variant="primary" Icon={FileText} onClick={printMeritList} loading={busy === "MERIT"} disabled={!!busy}>Download PDF</Button>
            </>
          )}
        >
          {!selected ? noAssessment : loadingMarks ? <p className="dc-muted">Loading marks…</p> : !hasData ? noMarks : (
            <div className="rp-sheet" ref={meritRef} data-no-export>
              <LetterHead
                school={school}
                docName={`${meritTitle}${assessmentName ? ` — ${assessmentName}` : ""}`}
                meta={[["Date of issue", today]]}
              />
              <table className="rp-doc-table">
                <thead>
                  <tr>
                    {profile.showPositions && <th className="rp-c" style={{ width: 60 }}>Pos</th>}
                    <th>Name</th>
                    <th>Class</th>
                    <th className="rp-c">Average</th>
                    <th>Result</th>
                  </tr>
                </thead>
                <tbody>
                  {meritList.map((r) => (
                    <tr key={r.studentId}>
                      {profile.showPositions && <td className="rp-c">{r.position}</td>}
                      <td>{r.student?.name}</td>
                      <td>{r.student?.studentClass || "—"}</td>
                      <td className="rp-c">{fmt2(r.avg)}</td>
                      <td>{r.result}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="rp-signs">
                <div className="rp-sign">
                  <p>Prepared by</p>
                  <div className="rp-sign-line" />
                  <small>Assessment Officer</small>
                </div>
                {/* One "Approved by" line per official flagged as a signatory
                    in School Settings (in their configured order); falls back
                    to a single generic line if none are set. */}
                {signatories.length > 0 ? (
                  signatories.map((s) => (
                    <div className="rp-sign" key={s.id}>
                      <p>Approved by</p>
                      <div className="rp-sign-line" />
                      <small>{s.title}</small>
                    </div>
                  ))
                ) : (
                  <div className="rp-sign">
                    <p>Approved by</p>
                    <div className="rp-sign-line" />
                    <small>{principal?.title || "Chief Principal"}</small>
                  </div>
                )}
              </div>

              {(() => {
                // Stamp uploaded for a signatory in School Settings (dean,
                // principal, then first configured signatory); a plain
                // placeholder is shown until one is uploaded.
                const meritStampSrc = resolveFileUrl(dean?.stampUrl || principal?.stampUrl || signatory?.stampUrl);
                return meritStampSrc ? (
                  <img src={meritStampSrc} alt="Official stamp" className="rp-stamp-img" />
                ) : (
                  <div className="rp-stamp">Official<br />college<br />stamp</div>
                );
              })()}

              <p className="rp-security" style={{ marginTop: 24 }}>
                This document is system-generated and valid only when verified by the {school?.shortName || school?.schoolName || "school"} Examination Office.
              </p>
            </div>
          )}
        </Panel>
      )}

      {/* ================= REPORT CARDS ================= */}
      {tab === "reports" && (
        <>
          <Panel
            title="Report cards"
            Icon={FileText}
            desc={assessmentName ? `${assessmentName}. Download one transcript or print every card for a class.` : "One card per student, in merit order."}
            style={{ marginBottom: 20 }}
          >
            <div className="rp-toolbar">
              {classSelect}
              <Button variant="primary" Icon={Printer} onClick={() => printAllReports()} loading={busy === "REPORTS"} disabled={!hasData || !!busy}>
                Print {printClass === "ALL" ? "all classes" : printClass}
              </Button>
              <Button Icon={FileText} onClick={printAllTranscripts} loading={busy === "TRANSCRIPTS"} disabled={!hasData || !!busy}>
                Save as transcripts
              </Button>
              {hasData && <span className="dc-muted" style={{ fontSize: 13, paddingBottom: 9 }}>{filteredReports.length} card(s)</span>}
            </div>
          </Panel>

          {!selected ? <Panel>{noAssessment}</Panel> : loadingMarks ? <Panel><p className="dc-muted" style={{ margin: 0 }}>Loading marks…</p></Panel> : !hasData ? <Panel>{noMarks}</Panel> : filteredReports.length === 0 ? (
            <Panel><EmptyState Icon={UserRound} title="No students in this class" hint="Choose another class or all classes." /></Panel>
          ) : (
            <div className="rp-cards">
              {filteredReports.map((r, index) => (
                <div key={r.studentId}>
                  <div className="rp-card-bar">
                    <span className="rp-card-bar-title">
                      {r.student?.name || "Unknown student"}
                      <span className="dc-muted" style={{ fontWeight: 400 }}> · {r.student?.studentClass || "—"}{profile.showPositions ? ` · position ${index + 1}` : ""}</span>
                    </span>
                    <Button size="sm" Icon={Download} onClick={() => downloadTranscript(r)} loading={busy === `T-${r.studentId}`} disabled={!!busy}>
                      Download transcript
                    </Button>
                  </div>

                  <div className="rp-sheet" data-no-export ref={(el) => (reportRefs.current[r.studentId] = el)}>
                    <LetterHead
                      school={school}
                      docName={assessmentName || "Internal Formative Assessment Report (IFA)"}
                      meta={[["Date", today], ["Class", r.student?.studentClass || "N/A"], ["Admission", r.student?.admissionNo || r.student?.id || "N/A"]]}
                    />

                    <div className="rp-profile">
                      {resolveFileUrl(r.student?.photoUrl) && (
                        <img
                          className="rp-photo"
                          src={resolveFileUrl(r.student?.photoUrl)}
                          alt={r.student?.name ? `${r.student.name} — photo` : "Student photo"}
                          crossOrigin="anonymous"
                          onError={(e) => { e.currentTarget.style.display = "none"; }}
                        />
                      )}
                      <div className="rp-facts">
                        {[
                          [`${profile.terms.learner} name`, r.student?.name],
                          ["Admission number", r.student?.admissionNo || r.student?.id],
                          ["Class", r.student?.studentClass],
                        ].map(([label, value]) => (
                          <div className="rp-fact" key={label}>
                            <div className="rp-fact-label">{label}</div>
                            <div className="rp-fact-value">{value || "N/A"}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rp-summary">
                      <div className="rp-sum">
                        <div className="rp-sum-label">Total marks</div>
                        <div className="rp-sum-value">{Math.floor(Number(r.total) + 1e-9)}/{r.possible}</div>
                      </div>
                      <div className="rp-sum">
                        <div className="rp-sum-label">Mean score</div>
                        <div className="rp-sum-value">{fmt2(r.avg)}%</div>
                      </div>
                      <div className="rp-sum">
                        <div className="rp-sum-label">Result</div>
                        <div className="rp-sum-value">{r.result}</div>
                      </div>
                      {profile.showPositions ? (
                        <div className="rp-sum">
                          <div className="rp-sum-label">Class position</div>
                          <div className="rp-sum-value">{index + 1}</div>
                        </div>
                      ) : (
                        <div className="rp-sum">
                          <div className="rp-sum-label">{profile.isCbet ? "Mean rating" : hasPoints ? "Mean level" : "Mean grade"}</div>
                          <div className="rp-sum-value">{(profile.isCbet ? r.grade?.label : r.grade?.grade || r.grade?.label) || "—"}</div>
                        </div>
                      )}
                    </div>

                    <div className="rp-table-title">
                      <h3>{legacy ? "Subject performance" : `${profile.terms.subject} performance`}</h3>
                      <span>Official examination record</span>
                    </div>
                    <table className="rp-doc-table">
                      <thead>
                        <tr>
                          <th>{legacy ? "Subject" : cols.subject}</th>
                          <th className="rp-c">Score</th>
                          <th className="rp-c">{legacy ? "Points" : cols.c3}</th>
                          <th>{legacy ? "Result" : cols.c4}</th>
                          <th>{legacy ? "Remark" : cols.c5}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {r.subjects.map((s, i) => (
                          <tr key={i}>
                            <td>
                              {s.subject}
                              {s.optional && <span className="rp-optional">Optional</span>}
                            </td>
                            <td className="rp-c" style={{ fontWeight: 600 }}>{s.display ?? (s.optional && !s.marked ? "—" : `${s.score}%`)}</td>
                            {legacy || !s.points ? (
                              <>
                                <td className="rp-c">{s.points}</td>
                                <td>{s.result}</td>
                                <td>{s.remark}</td>
                              </>
                            ) : (
                              <>
                                <td className="rp-c">{cellsFor(s.score).c3}</td>
                                <td>{cellsFor(s.score).c4}</td>
                                <td>{cellsFor(s.score).c5}</td>
                              </>
                            )}
                          </tr>
                        ))}
                        <tr className="rp-total">
                          <td>Total marks</td>
                          <td className="rp-c">{Math.floor(Number(r.total) + 1e-9)}/{r.possible}</td>
                          <td />
                          <td />
                          <td />
                        </tr>
                        <tr className="rp-total">
                          <td>Overall average</td>
                          <td className="rp-c">{fmt2(r.avg)}%</td>
                          <td className="rp-c">{legacy || profile.isCbet ? r.grade?.label : (r.grade?.grade || r.grade?.label)}</td>
                          <td>{r.result}</td>
                          <td />
                        </tr>
                      </tbody>
                    </table>
                    {view === "exam" && r.subjects.some((x) => ["absent", "pending", "spare"].includes(x.status)) && (
                      <p className="rp-note">
                        Combined result of every released paper in this examination. AB: registered but did not sit (counts as 0). Pending: marks not released yet (not counted). A dash on a split subject means the other paper was the one sat.
                      </p>
                    )}
                    {legend && (
                      <p className="rp-note">Key: {legend}{profile.showPositions ? "" : ` ${profile.terms.learners} are not ranked.`}</p>
                    )}
                    {r.subjects.some((x) => x.optional) && (
                      <p className="rp-note">
                        Optional subjects count toward the total, average, grade and position only for students who took them; a dash (—) means the student did not take that subject.
                      </p>
                    )}

                    {/* Official authorisation: identical to the Report Form
                        (components/OfficialAuthorisation.jsx). */}
                    <div className="rp-auth">
                      <OfficialAuthorisation
                        primary={reportTheme?.primary}
                        classTeachers={getClassTeachers(r.student?.studentClass)}
                        signatories={signatories}
                        dean={dean}
                        principal={principal}
                        signatory={signatory}
                        schoolStampUrl={school?.stampUrl}
                      />
                    </div>

                    <p className="rp-security">
                      This transcript is an official academic document generated by the {school?.shortName || school?.schoolName || "school"} Examination
                      Management System. Any alteration renders this document invalid.
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </Screen>
  );
}
