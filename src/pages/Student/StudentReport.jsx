import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { sortSubjectsByCode } from "../../utils/subjectOrder";
import API, { resolveFileUrl, isReportLinkPath } from "../../api";
import { confirmOfficialDownload } from "../../utils/officialDownload";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import QRCode from "../../utils/QRCode";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { useTheme } from "../../context/ThemeContext";
import ThemeToggle from "../../components/ThemeToggle";
import { Screen, PageHeader, Panel, Button, EmptyState } from "../../components/dashboard/DashboardKit";
import { FileText, Download, AlertTriangle, RefreshCw, Camera, FileX2 } from "lucide-react";
import useSchoolSettings from "../../hooks/useSchoolSettings";
import useReportTheme from "../../hooks/useReportTheme";
import useGradingSystem from "../../hooks/useGradingSystem";
import { getGradeForScore, getOverallResultForScore, getOverallResult, countFailedSubjects, getRemarkForScore, getTotalMarksPossible, scaleHasPoints, maxPointsPerSubject } from "../../utils/grading";
import useInstitutionProfile from "../../hooks/useInstitutionProfile";
import { floorMark } from "../../utils/cbetMarks";
import { reportColumns, reportCells, scaleLegend, CBE_CATALOG } from "../../utils/institutionProfile";
import { buildGeneralRemarks } from "../../utils/generalRemarks";

/* ================= GRADING =================
   Sourced from Admin → E-Assessments → Grading System (see
   hooks/useGradingSystem.js) instead of this page's own hard-coded
   CBC-style scale — keeps subject/overall grades in sync with
   reports.jsx and TeacherReports.jsx. getOverallResult used to run
   off a raw summed-total scale (out of ~1700) that assumed a fixed
   subject count and didn't match how `total` is actually computed
   below (a sum of percentages, not out-of-1700 marks); it now uses
   the same average-based overall bands as everywhere else. */

/* ================= A4 SIZING CONSTANTS =================
   Fixed 96dpi reference pixels for 210mm × 297mm, used only
   to compute the on-screen display scale. The actual DOM node
   captured for print/PDF always renders at true 210mm/297mm —
   scaling here is a pure visual transform, reset to 1 whenever
   printing or exporting so output stays physically accurate. */
const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;

/* ================= GLOBAL / PRINT STYLES =================
   Inline style objects can't express @page, @media print, or
   @font-face keyframes — those are injected once here.

   Also injects the app's shared design tokens (--bg, --card,
   --text, --primary, etc. — same values as Dashboard.jsx and
   Login.jsx) so the SCREEN CHROME around the report follows
   the app's light/dark theme.

   The printed A4 sheet itself ("sr-sheet") intentionally does
   NOT use these tokens — it's an official document that gets
   printed and exported to PDF, so its palette follows the
   school's chosen Report Theme (School Settings → Report Theme)
   instead of the viewer's light/dark preference; see
   useReportTheme()/getStyles() below. Nothing in this block
   touches data or computation logic. */
function useReportGlobalStyles() {
  useEffect(() => {
    const linkId = "sr-font-link";
    if (!document.getElementById(linkId)) {
      const link = document.createElement("link");
      link.id = linkId;
      link.rel = "stylesheet";
      link.href =
        "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700;800&family=Inter:wght@400;500;600;700;800&display=swap";
      document.head.appendChild(link);
    }
    const styleId = "sr-print-rules";
    if (!document.getElementById(styleId)) {
      const style = document.createElement("style");
      style.id = styleId;
      style.textContent = `
        /* Force background colours to actually print */
        .sr-sheet, .sr-sheet * {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
          color-adjust: exact !important;
        }

        @media (max-width: 860px) {
          .sr-stage { justify-content: flex-start !important; }
          .sr-scroll-hint { display: block !important; }
        }


        @page { size: A4; margin: 0; }

        @media print {
          html, body { background: #ffffff !important; }
          .sr-page-chrome { background: #ffffff !important; padding: 0 !important; }
          .no-print { display: none !important; }

          /* PDF export (html2canvas) captures live screen DOM, not
             print media, so @media print above doesn't hide
             .no-print elements (e.g. the screen-only chart) on its
             own — this class is toggled on the sheet only while
             exporting to get the same effect for the PDF. */
          .sr-exporting .no-print { display: none !important; }
          .sr-stage { padding: 0 !important; overflow: visible !important; display: block !important; }
          .sr-scale-box { width: 210mm !important; height: 297mm !important; }
          .sr-sheet {
            transform: none !important;
            position: static !important;
            box-shadow: none !important;
            margin: 0 !important;
            width: 210mm !important;
            height: 297mm !important;
            overflow: hidden !important;
            page-break-after: avoid;
            page-break-inside: avoid;
          }

          /* Exactly ONE printed page: only the report sheet prints (the
             portal's navigation, header and notices are hidden), pinned to
             the top-left of a single A4 page. */
          html, body {
            height: 297mm !important;
            min-height: 0 !important;
            overflow: hidden !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          body * { visibility: hidden !important; }
          .sr-sheet, .sr-sheet * { visibility: visible !important; }
          .sr-sheet {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            border: 0 !important;
            border-radius: 0 !important;
          }
        }
      `;
      document.head.appendChild(style);
    }
  }, []);
}

/* ================= ICONS =================
   Thin single-stroke set, one family. */
const Icon = ({ children, size = 16, style }) => (
  <svg
    width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"
    style={{ display: "block", flexShrink: 0, ...style }}
  >
    {children}
  </svg>
);
const IconCap = (p) => (
  <Icon {...p}>
    <path d="M12 3.5l9.5 4.6L12 12.7 2.5 8.1 12 3.5z" />
    <path d="M6.5 10.3v5c0 1.6 2.5 3 5.5 3s5.5-1.4 5.5-3v-5" />
    <path d="M21.5 8.1v6" />
  </Icon>
);
const IconScan = (p) => (
  <Icon {...p}>
    <path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" />
  </Icon>
);

/* ================= SUB-COMPONENTS =================
   These are defined at module scope (outside StudentReport), so they
   have no access to the component's local `styles` variable — it has
   to be passed in explicitly as a prop from every call site. */
const InfoItem = ({ label, value }) => (
  <div className="srx-info-item">
    <span className="srx-label">{label}</span>
    <span className="srx-info-v">{value ?? "—"}</span>
  </div>
);

const BADGE_COLORS = [
  { bg: "#dcfce7", color: "#14532d" }, // top band
  { bg: "#dbeafe", color: "#1e3a8a" },
  { bg: "#fef9c3", color: "#713f12" },
  { bg: "#ffedd5", color: "#7c2d12" },
  { bg: "#fee2e2", color: "#7f1d1d" },
  { bg: "#f1f5f9", color: "#64748b" }, // lowest band
];

// Colors cycle by the band's rank (best → worst) rather than being
// tied to specific score numbers, so this stays sensible no matter
// how an admin configures the bands. Text comes straight from the
// configured band's label.
// Round to 1 decimal place, dropping trailing float noise (e.g. 74.3000001).
const round2 = (n) => Math.floor(Number(n) + 1e-9);

/* ================= ANTI-FORGERY: DETERMINISTIC CHECKSUM =================
   A small FNV-1a style hash used purely to derive a printed, human
   re-typeable verification code (and a stable document ID) from the
   student's own result fields. It is NOT cryptographic security —
   it's a tamper-evidence aid: if any field it's derived from is
   altered on a photocopy/edit, the printed code stops matching a
   re-computation done from the visible fields, which is enough to
   flag a report card for a manual check against the source system. */
function checksumHash(input) {
  let h = 0x811c9dc5;
  const str = String(input);
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36).toUpperCase();
}
function formatCode(raw, groupSize = 4) {
  const clean = raw.replace(/[^A-Z0-9]/g, "");
  const groups = [];
  for (let i = 0; i < clean.length; i += groupSize) groups.push(clean.slice(i, i + groupSize));
  return groups.join("-");
}

const getScoreBadgeStyle = (score, gradingSystem) => {
  const bands = gradingSystem?.gradeBands?.length ? gradingSystem.gradeBands : [];
  const sorted = [...bands].sort((a, b) => b.minScore - a.minScore);
  const n = Number(score) || 0;
  let idx = sorted.findIndex((b) => n >= Number(b.minScore));
  if (idx === -1) idx = sorted.length - 1;
  const colors = BADGE_COLORS[Math.min(idx, BADGE_COLORS.length - 1)] || BADGE_COLORS[BADGE_COLORS.length - 1];
  return { ...colors, text: sorted[idx]?.label || "—" };
};

/* ================= MAIN COMPONENT ================= */
/* The download page / report link tells us (in the "downloads" answer it saves with the session) whether the
   school still requires a passport photo. Anything unreadable means "required" — the safe default. */
const readPhotoRequirement = () => {
  try { return JSON.parse(sessionStorage.getItem("report_link_downloads") || "{}").requirePhoto; } catch { return true; }
};

export default function StudentReport() {
  useReportGlobalStyles();
  useTheme();
  const { settings: school, getOfficial, signatory, signatories } = useSchoolSettings();
  const { gradingSystem } = useGradingSystem();
  // Institution type (Finance): TTC keeps this report exactly as it was (layout "knec_legacy");
  // CBE schools get levels + points and no positions, TVET (CBET) gets competence ratings.
  const profile = useInstitutionProfile();
  const T = profile.terms;
  const legacy = profile.layout === "knec_legacy";
  const hasPoints = scaleHasPoints(gradingSystem);
  const dean = getOfficial("dean");
  const principal = getOfficial("principal");

  // On a report link (/r/…) the student is the one named by that link's own session
  // (see pages/ReportLink.jsx); everywhere else it is the logged-in student.
  const user = JSON.parse(
    (isReportLinkPath(window.location.pathname) && sessionStorage.getItem("report_link_user")) ||
    localStorage.getItem("user") || "{}"
  );
  const admissionNo = user.admissionNo || user.id;

  const [marks, setMarks] = useState([]);
  const [subjects, setSubjects] = useState([]);
  // What the admin picked under E-Assessments → "Report card marks":
  // { mode: "none" | "assessment" | "exam", name, subjects: [{id,name,code}] }
  const [source, setSource] = useState({ mode: "none", name: null, subjects: [] });
  const [students, setStudents] = useState([]);
  const [positions, setPositions] = useState({ classPosition: null, overallPosition: null });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  const reportRef = useRef();

  /* ================= LOAD =================
     Same three existing endpoints as before. The only change is a
     real error state: a failed request used to leave the page stuck
     showing zeroed-out data with no explanation — now it shows a
     dedicated "Unable to load" screen with a retry action instead of
     a raw Axios error or a silently broken report. */
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setLoadError(false);
      try {
        const rankingStudentId = user.id || admissionNo;
        const [m, s, st, src, rank] = await Promise.all([
          API.get("/student/marks", { params: { studentId: admissionNo, reportCard: 1 } }),
          API.get("/subjects"),
          API.get("/students"),
          API.get("/report-card-source", { params: { studentId: admissionNo } }),
          API.get("/student/positions", { params: { studentId: rankingStudentId } }),
        ]);
        if (cancelled) return;
        setSource(src.data || { mode: "none", name: null, subjects: [] });
        setMarks(m.data || []);
        setSubjects(s.data || []);
        setStudents(st.data || []);
        setPositions({
          classPosition: rank.data?.classPosition ?? null,
          overallPosition: rank.data?.overallPosition ?? null,
        });
      } catch (err) {
        console.error("STUDENT REPORT LOAD ERROR:", err);
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [admissionNo, reloadToken]);

  const retry = () => setReloadToken((n) => n + 1);

  /* CBE: core competencies + values for the latest rated term; TVET: theory / practical per unit.
     Loaded separately so a missing table never blocks the report card. */
  const [competencies, setCompetencies] = useState(null);
  const [cbetUnits, setCbetUnits] = useState(null);
  useEffect(() => {
    let off = false;
    setCompetencies(null); setCbetUnits(null);
    if (profile.competencies) {
      API.get("/student/competencies", { params: { studentId: admissionNo } })
        .then((r) => { if (!off) setCompetencies(r.data || null); }).catch(() => {});
    }
    if (profile.cbetComponents) {
      API.get("/student/cbet-units", { params: { studentId: admissionNo } })
        .then((r) => { if (!off) setCbetUnits(r.data || null); }).catch(() => {});
    }
    return () => { off = true; };
  }, [admissionNo, reloadToken, profile.competencies, profile.cbetComponents]);
  const ratedItems = useMemo(() => {
    if (!competencies?.ratings || !Object.keys(competencies.ratings).length) return null;
    const cat = competencies.catalog || CBE_CATALOG;
    // The server sends {code, label}; the bundled catalogue is [code, label]. Accept both.
    const item = (x) => { const [code, label] = Array.isArray(x) ? x : [x.code, x.label]; return { code, label, level: competencies.ratings[code] || null }; };
    return {
      competencies: (cat.competencies || []).map(item),
      values: (cat.values || []).map(item),
      // PCIs only when the school rates them (Curriculum setup); listed only if at least one is rated.
      pcis: (cat.pcis || []).map(item).filter((x, _i, all) => all.some((y) => y.level)),
    };
  }, [competencies]);
  const compNotes = competencies?.notes || {};
  const showCompetencies = !!(ratedItems || compNotes.co_curricular || compNotes.teacher_remark || compNotes.pci_note);
  const showCbet = !!(cbetUnits?.units?.length);

  /* ================= SCREEN SCALE =================
     Displays the A4 sheet at ~95% of the viewport on screen.
     Purely visual (CSS transform on a wrapper); the captured
     node keeps its true 210mm × 297mm layout box, and is reset
     to scale(1) during export so the PDF is never distorted. */
  const [screenScale, setScreenScale] = useState(1);
  const [isExporting, setIsExporting] = useState(false);
  const [photoNotice, setPhotoNotice] = useState(false);
  const [downloadNote, setDownloadNote] = useState(""); // update 8: "confirm it's you" / offline message

  useEffect(() => {
    const computeScale = () => {
      const chromeAllowance = 130; // top bar + hint + page padding, roughly
      const availW = window.innerWidth * 0.95;
      const availH = (window.innerHeight - chromeAllowance) * 0.95;
      const next = Math.min(availW / A4_WIDTH_PX, availH / A4_HEIGHT_PX, 1.15);
      setScreenScale(Math.max(next, 0.28));
    };
    computeScale();
    window.addEventListener("resize", computeScale);
    return () => window.removeEventListener("resize", computeScale);
  }, []);

  const effectiveScale = isExporting ? 1 : screenScale;

  /* ================= STUDENT (unchanged lookup) ================= */
  const student = useMemo(() => {
    return students.find((s) => s.id === admissionNo) || {};
  }, [students, admissionNo]);

  const studentClass = student?.class || student?.className || student?.studentClass || "Not assigned";
  const yearOfStudy = Number(student?.yearOfStudy || 0);
  // Student's profile photo (from the Students list, or the logged-in / report-link session).
  const studentPhotoSrc = resolveFileUrl(student?.photoUrl || user.photoUrl);
  // The school can switch the passport-photo requirement OFF (Report Download Link → "Require passport photo").
  // Only the link pages are told so; the normal portal keeps requiring it.
  const photoRequired = !(isReportLinkPath(window.location.pathname) && readPhotoRequirement() === false);
  const photoMissing = photoRequired && !studentPhotoSrc;
  // Tells the server a report form was really downloaded / printed, for the school's download history.
  const recordDownload = (method) => {
    if (!isReportLinkPath(window.location.pathname)) return;
    const source = /^\/report-download/.test(window.location.pathname) ? "download-page" : "report-link";
    API.post("/report-access/log", { method, source }).catch(() => { /* history is best-effort */ });
  };

  // The Class Teacher / Lecturer assigned to this student's class in
  // School Settings (see useSchoolSettings.getClassTeacher) — printed
  // in the "Class Teacher / Lecturer's Remarks" box below in place of
  // a blank hand-signed line when one has been assigned.
  // Every Class Teacher / Lecturer assigned to this class (main +
  // any assistants), so the report can print one remarks box per
  // teacher instead of only the single top-ranked one.

  // Report Theme (School Settings → Report Theme) — resolves the full
  // color palette { primary, onPrimary, zebra, rule } for whatever key
  // is saved on SchoolSettings.reportTheme (falls back to the same
  // "slate" default the backend PDF engine uses). This is what makes
  // the report card's header band, section labels, table header and
  // zebra rows follow the school's chosen theme instead of a fixed
  // maroon regardless of what's picked.
  const reportTheme = useReportTheme(school?.reportTheme);
  const styles = useMemo(() => getStyles(reportTheme), [reportTheme.key]);

  /* ================= REPORT SUBJECTS (School Settings → Subjects
     shown on report cards) =================
     An admin can restrict which subjects appear on the report card
     via school.reportSubjects (an array of subject ids). Empty/unset
     means "show everything" — unchanged behaviour for schools that
     never touch the setting. Filtering here (once) keeps the table,
     chart, average, highest/lowest and position calc all consistent
     with what the admin picked, instead of showing a full-subject
     average next to a partial-subject table. */
  const reportSubjectIds = school?.reportSubjects;
  // Nothing picked under "Report card marks" -> the report card stays blank.
  const reportBlank = source.mode === "none";
  const visibleSubjects = useMemo(() => {
    if (source.mode === "none") return [];
    // An assessment shows only its own subject; an exam shows every subject
    // scheduled in it (CRNM where that paper has no mark yet). The picked
    // source decides the subjects — not the School Settings subject filter.
    return sortSubjectsByCode((source.subjects || []).map((ss) => {
      const full = subjects.find((x) => (ss.id != null && x.id === ss.id) || x.name === ss.name);
      // `optional` comes from E-Assessments → "Report Form Subjects": shown on
      // the form but never counted in the total / average / grade / position.
      // split / paper_label / split_group: split (concurrent) papers of one subject, e.g. 9819 + 9820 —
      // both are listed, but the subject counts once (the paper the student sat).
      return { ...(full || { id: ss.id, name: ss.name, code: ss.code }), over: !!ss.over, optional: !!ss.optional, split: !!ss.split, paper_label: ss.paper_label || null, split_group: ss.split_group || null };
    }));
  }, [subjects, source]);

  const visibleSubjectNames = useMemo(
    () => new Set(visibleSubjects.map((s) => s.name)),
    [visibleSubjects]
  );

  const optionalNames = useMemo(
    () => new Set(visibleSubjects.filter((s) => s.optional).map((s) => s.name)),
    [visibleSubjects]
  );

  const visibleMarks = useMemo(() => {
    if (source.mode === "none") return [];
    return marks.filter((m) => visibleSubjectNames.has(m.subjectName));
  }, [marks, source, visibleSubjectNames]);

  /* ================= POSITIONS =================
     These are calculated by the backend from all students' marks in
     the selected report-card source. The current student's marks array
     is intentionally not used to rank other students. */
  const overallPosition = positions.overallPosition ?? "-";
  const classPosition = positions.classPosition ?? "-";

  /* ================= CRNM PROPAGATION =================
     If any subject the admin has chosen to show is missing a score
     (CRNM — "Cannot Report, No Mark"), the report's final grade and
     overall result are shown as CRNM too, rather than being quietly
     computed from just the subjects that do have marks. One CRNM
     subject among the selected ones is enough to flip this. */
  const visibleMarkedNames = useMemo(
    () => new Set(visibleMarks.map((m) => m.subjectName)),
    [visibleMarks]
  );
  // A subject whose name contains "(Optional)" (e.g. "9829 -- French (Optional)")
  // is not required: without a mark it is simply not taken, and must NOT
  // turn the overall grade/result into CRNM. If it DOES have a mark it is
  // counted like any other subject.
  const isOptionalSubject = (name) => /\(\s*optional\s*\)/i.test(String(name || ""));
  const hasCrnm = useMemo(
    () => {
      // a split paper whose sibling paper was sat is not "missing": the subject counts once
      const sat = new Set(visibleSubjects.filter((x) => x.split_group && visibleMarkedNames.has(x.name)).map((x) => x.split_group));
      return visibleSubjects.some((s) => !visibleMarkedNames.has(s.name) && !s.optional && !isOptionalSubject(s.name) && !(s.split_group && sat.has(s.split_group)));
    },
    [visibleSubjects, visibleMarkedNames]
  );

  /* ================= ANALYTICS =================
     `avg` (and everything derived from it — grade, overall result,
     the AVERAGE row, the summary cards) is a genuine mean of this
     student's subject percentages. The old "Total Marks" card summed
     raw percentages across subjects (e.g. 5 subjects could show
     "350"), which reads as a real total but isn't one on a
     percentage scale — dropped in favour of metrics that are
     actually meaningful on their own: average, highest, lowest, and
     how many learning areas were assessed. */
  const analytics = useMemo(() => {
    // Optional subjects (Report Form Subjects) count ONLY IF the student did
    // them (has a mark): 20 subjects with 1 optional → a student who took it is
    // averaged over 20, one who didn't over the other 19 — and never gets a CRNM.
    const groupByName = new Map(visibleSubjects.filter((x) => x.split_group).map((x) => [x.name, x.split_group]));
    const plain = [];
    const bestOfGroup = new Map(); // split group -> highest score (only ONE paper of a split subject counts)
    visibleMarks
      .filter((m) => m.percentage !== null && m.percentage !== undefined && m.percentage !== "")
      .forEach((m) => {
        const n = Number(m.percentage);
        if (!Number.isFinite(n)) return;
        const g = groupByName.get(m.subjectName);
        if (!g) plain.push(n);
        else if (!bestOfGroup.has(g) || n > bestOfGroup.get(g)) bestOfGroup.set(g, n);
      });
    const scores = plain.concat([...bestOfGroup.values()]);
    const avg = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
    const pm = Number(gradingSystem?.passMark ?? 40);
    return {
      // Points (CBE 8-level, KCSE 12-point): sum of each counted subject's band points, out of subjects x top points.
      totalPoints: scores.reduce((a, n) => a + (getGradeForScore(n, gradingSystem).points || 0), 0),
      maxPoints: scores.length * maxPointsPerSubject(gradingSystem),
      // Competence (CBET): units at or above the pass mark are competent.
      competentCount: scores.filter((n) => n >= pm).length,
      avg: round2(avg),
      totalMarks: scores.reduce((a, b) => a + b, 0),
      // "Total Marks That Can Be Achieved" from the Grading System (blank → subjects × 100)
      maximumMarks: getTotalMarksPossible(gradingSystem, scores.length),
      highest: scores.length ? round2(Math.max(...scores)) : null,
      lowest: scores.length ? round2(Math.min(...scores)) : null,
      assessedCount: scores.length,
      grade: reportBlank ? { grade: "", label: "—", remark: "" } : hasCrnm ? { grade: "", label: "CRNM", remark: "" } : getGradeForScore(avg, gradingSystem),
      failedCount: countFailedSubjects(scores, gradingSystem),
      result: reportBlank ? "—" : hasCrnm ? "CRNM" : getOverallResult(avg, countFailedSubjects(scores, gradingSystem), gradingSystem),
    };
  }, [visibleMarks, visibleSubjects, gradingSystem, hasCrnm, reportBlank]);

  /* ================= SUBJECT MAP (unchanged) ================= */
  const subjectMap = useMemo(() => {
    const map = {};
    visibleMarks.forEach((m) => { map[m.subjectName] = round2(Number(m.percentage)); });

    // Sort by the first four-digit subject number in the code (or name),
    // lowest number first. Subjects without a numeric code come last.
    const getSubjectNumber = (subject) => {
      const value = String(subject.code ?? subject.name ?? "");
      const match = value.match(/\d{1,4}/);
      return match ? Number(match[0]) : null;
    };

    return visibleSubjects
      .map((s, originalIndex) => ({
        subject: s.name,
        code: s.code,
        optional: !!s.optional,
        split: !!s.split,
        paperLabel: s.paper_label || null,
        splitGroup: s.split_group || null,
        over: !!s.over,
        score: map[s.name] ?? null,
        originalIndex,
        subjectNumber: getSubjectNumber(s),
      }))
      .sort((a, b) => {
        if (a.subjectNumber == null && b.subjectNumber == null) return a.originalIndex - b.originalIndex;
        if (a.subjectNumber == null) return 1;
        if (b.subjectNumber == null) return -1;
        return a.subjectNumber - b.subjectNumber || a.originalIndex - b.originalIndex;
      })
      .map(({ originalIndex, subjectNumber, ...subject }) => subject);
  }, [visibleMarks, visibleSubjects]);


  const chartData = useMemo(
    () => subjectMap.filter((s) => s.score !== null).map((s) => ({ subject: s.subject, score: s.score })),
    [subjectMap]
  );

  const highestSubject = useMemo(() => {
    const valid = subjectMap.filter((s) => s.score !== null);
    return valid.reduce((max, cur) => (max === null || cur.score > max.score ? cur : max), null);
  }, [subjectMap]);

  const lowestSubject = useMemo(() => {
    const valid = subjectMap.filter((s) => s.score !== null);
    return valid.reduce((min, cur) => (min === null || cur.score < min.score ? cur : min), null);
  }, [subjectMap]);

  // A neutral "needs attention" read-out: any subject below the
  // configured pass mark, driven entirely by the admin's own grading
  // configuration — never a hard-coded threshold.
  const passMark = Number(gradingSystem?.passMark ?? 40);

  /* Column wording and cells per institution layout (TTC "knec_legacy" keeps its original cells). */
  const subjL = T.subject.toLowerCase();
  const subjsL = T.subjects.toLowerCase();
  const cols = reportColumns(profile, hasPoints);
  const cellFor = (score) => reportCells(profile, hasPoints, getGradeForScore(score, gradingSystem));
  const scaleKey = useMemo(() => scaleLegend(profile, gradingSystem, hasPoints), [profile, gradingSystem, hasPoints]);
  const attentionSubjects = useMemo(
    () => subjectMap.filter((s) => s.score !== null && s.score < passMark),
    [subjectMap, passMark]
  );

  // General remarks (replace the class teacher's remarks): subjects under the pass mark + absent papers (AB).
  const generalRemarks = useMemo(() => buildGeneralRemarks({
    passMark,
    weak: subjectMap.filter((s) => s.score !== null && s.score < passMark).map((s) => ({ name: s.subject, score: s.score })),
    absent: subjectMap.filter((s) => s.score === null && !s.optional && !isOptionalSubject(s.subject)
      && !(s.splitGroup && subjectMap.some((o) => o.splitGroup === s.splitGroup && o.score !== null))).map((s) => s.subject),
    all: subjectMap.filter((s) => s.score !== null).map((s) => ({ name: s.subject, score: s.score })),
  }), [subjectMap, passMark, visibleMarks]);

  /* ================= EXAM NAME =================
     Report cards need to say WHICH exam/term this is for. Marks
     records commonly carry this on each row (examName / exam /
     term), so pick it up from there first; school-level settings
     as a second source; and only fall back to a generic label if
     neither is present, rather than showing nothing.

     NOTE: this must run before the early loading/error/empty
     returns below — every hook in this component has to run on
     every render, in the same order, or React throws the "change
     in the order of Hooks" error. */
  const examName = useMemo(() => {
    if (source.mode === "none") return "No exam selected";
    if (source.name) return source.name;
    // Each field is searched for independently (rather than finding
    // one record that has *any* of the three fields and reading
    // .examName off of it) — a record matching the predicate via
    // .term isn't guaranteed to also have .examName, which previously
    // meant a mark row's mere .term could shadow another row's real
    // .examName and get shown instead of it.
    const fromMarks = marks.find((m) => m.examName)?.examName
      || marks.find((m) => m.exam)?.exam
      || marks.find((m) => m.term)?.term
      || marks.find((m) => m.currentExam)?.currentExam
      || marks.find((m) => m.currentTerm)?.currentTerm;
    return fromMarks || school?.examName || school?.currentExam || school?.currentTerm || "Current Exam";
  }, [marks, school, source]);

  // A student who sat nothing has no marks at all, but must still get a report form
  // (every finished paper shows AB / ABSENT / CRNM), so a finished subject counts as a result too.
  // A student registered for the picked exam gets a report card even with no marks in the marks table.
  const hasResults = marks.length > 0
    || (source.mode !== "none" && (source.subjects || []).length > 0 && (!!source.registered || (source.subjects || []).some((x) => x.over)));

  /* ================= ANTI-FORGERY: VERIFICATION CODE + DOCUMENT ID =================
     Printed on the sheet (header meta + footer security strip) and
     embedded in the QR payload. Anyone checking a physical/PDF copy
     can re-derive this from the visible fields — if the printed code
     doesn't match what the source system computes for that student,
     exam and average, the document has been altered since issue. */
  const verificationCode = useMemo(() => {
    const seed = [admissionNo, examName, analytics.avg, analytics.result, studentClass, classPosition].join("|");
    return formatCode(checksumHash(seed));
  }, [admissionNo, examName, analytics.avg, analytics.result, studentClass, classPosition]);

  const documentId = useMemo(() => {
    const seed = [school?.schoolName, admissionNo, examName].join("|");
    return `DOC-${checksumHash(seed).slice(0, 8)}`;
  }, [school?.schoolName, admissionNo, examName]);

  // Purely visual "security strip" of bars derived from the same
  // checksum — mimics a barcode look next to the QR code so the
  // footer reads like other tamper-evident certificates. It is not a
  // scannable barcode; the QR code remains the actual verification
  // payload.
  const securityBars = useMemo(() => {
    const digits = checksumHash(verificationCode + documentId).split("");
    return digits.map((c) => 2 + (parseInt(c, 36) % 5));
  }, [verificationCode, documentId]);

  /* ================= ONE-PAGE FIT =================
     The sheet is exactly one A4 page (210mm × 297mm, overflow hidden).
     The printed content sits in one column; if a long subject list or
     several signatories would run past the bottom edge, that column is
     scaled down as a whole (never cropped, never split onto a second
     page). Short reports are left at full size. */
  const contentRef = useRef(null);
  const [fit, setFit] = useState(1);
  const fitKey = [subjectMap.length, signatories.length, generalRemarks, optionalNames.size, loading, hasResults, !!studentPhotoSrc, profile.key, profile.showPositions, hasPoints, showCompetencies, !!compNotes.teacher_remark, !!compNotes.co_curricular, !!compNotes.pci_note, ratedItems?.pcis?.length || 0, cbetUnits?.units?.length || 0].join("|");
  useLayoutEffect(() => { setFit(1); }, [fitKey]);
  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const h = el.offsetHeight; // layout height, unaffected by transforms
    if (h * fit > A4_HEIGHT_PX + 1) setFit(Math.max(0.55, A4_HEIGHT_PX / h));
  });

  /* ================= PDF DOWNLOAD =================
     Always exactly one PDF page. The report card is an A4 document,
     so the target is 210mm × 297mm; if the captured content is
     slightly taller than 297mm (extra subjects, longer remarks,
     etc.) it's scaled down to fit the page in full rather than
     spilling onto a second page — a single-page document is more
     useful here than a second page holding a sliver of content.
     The on-screen-only chart is hidden for this capture (see
     ".sr-exporting .no-print" above) so it never eats into that
     page budget in the first place.

     Screen display runs at a scaled-down size for readability, so
     export first flips the sheet back to true scale(1), waits for
     web fonts to finish loading and two animation frames for layout
     to settle, captures, then restores scale.

     Previously this only waited two rAF ticks with no font check —
     if the Google Fonts (Playfair Display / Inter) hadn't finished
     loading yet, html2canvas would rasterize with the fallback
     system font mid-swap, which is what produced the thin/"washed
     out" look in the exported PDF versus the on-screen preview. */
  const downloadPDF = async () => {
    // A report form needs the student's photo on file — ask them to upload one first.
    if (photoMissing) { setPhotoNotice(true); return; }
    // Official report: a student on the 30-day app sign-in confirms it's them first (update 8).
    setDownloadNote("");
    if (!(await confirmOfficialDownload(setDownloadNote))) return;
    setIsExporting(true);

    if (document.fonts && document.fonts.ready) {
      try {
        await document.fonts.ready;
      } catch (e) {
        // Font loading API not fully supported — fall through and
        // rely on the animation-frame + timeout delay below.
      }
    }
    await new Promise((r) => requestAnimationFrame(r));
    await new Promise((r) => requestAnimationFrame(r));
    // Small extra settle time after switching back to scale(1) and
    // hiding the .no-print chart, so layout has fully reflowed.
    await new Promise((r) => setTimeout(r, 80));

    const input = reportRef.current;

    // html2canvas builds an actual <canvas> at (content size × scale).
    // A fixed scale of 3 is fine for a short report, but once the sheet
    // is tall (many subjects, no longer clipped — see the comment above)
    // that canvas can cross a browser's internal size ceiling (mobile
    // Safari in particular tops out around ~16 million total pixels).
    // Past that ceiling the browser hands back a blank white canvas with
    // no error at all — which is exactly what "downloads a blank PDF"
    // looks like. Scale down automatically for tall content so this
    // never happens, while still using 3x for the common case.
    const MAX_CANVAS_DIMENSION = 14000; // stay under ~16k browser edge limits
    const MAX_CANVAS_AREA = 16000000; // stay under the ~16MP iOS Safari ceiling
    const contentWidth = input.scrollWidth || input.offsetWidth || 1;
    const contentHeight = input.scrollHeight || input.offsetHeight || 1;
    let captureScale = 3;
    captureScale = Math.min(captureScale, MAX_CANVAS_DIMENSION / Math.max(contentWidth, contentHeight));
    captureScale = Math.min(captureScale, Math.sqrt(MAX_CANVAS_AREA / (contentWidth * contentHeight)));
    captureScale = Math.max(1, Math.min(captureScale, 3));

    const canvas = await html2canvas(input, {
      scale: captureScale,
      useCORS: true,
      backgroundColor: "#ffffff",
      windowWidth: input.scrollWidth,
      windowHeight: input.scrollHeight,
      scrollY: -window.scrollY,
      logging: false,
      imageTimeout: 15000,
    });
    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF("p", "mm", "a4");
    const pdfWidth = 210;
    const pdfHeight = 297;
    const naturalWidth = pdfWidth;
    const naturalHeight = (canvas.height * naturalWidth) / canvas.width;

    // Fit-to-page: only shrink (never stretch) when the natural
    // height overruns one A4 page. Width scales down to match so
    // the image never distorts, and stays centred horizontally.
    const fitScale = naturalHeight > pdfHeight ? pdfHeight / naturalHeight : 1;
    const renderWidth = naturalWidth * fitScale;
    const renderHeight = naturalHeight * fitScale;
    const xOffset = (pdfWidth - renderWidth) / 2;

    pdf.addImage(imgData, "PNG", xOffset, 0, renderWidth, renderHeight, "", "FAST");

    // Dynamic, professional filename — never leaves a literal
    // "undefined" in the saved file name if the student's name is
    // missing for some reason.
    const safeName = String(user.name || "Student").trim().replace(/\s+/g, "_").replace(/[^\w-]/g, "");
    pdf.save(`${safeName}_ReportCard.pdf`);
    recordDownload("pdf");

    setIsExporting(false);
  };

  /* ================= PRINT (unchanged) ================= */

  /* ================= LOADING ================= */
  const onReportLink = isReportLinkPath(window.location.pathname);
  const header = (actions) => (
    <PageHeader
      title="Report card"
      desc="Your official academic report for the current examination."
      Icon={FileText}
      actions={actions}
    />
  );

  if (loading) {
    return (
      <Screen>
        {header()}
        <Panel><p className="dc-muted" style={{ margin: 0, fontSize: 13.5 }}>Preparing your report card…</p></Panel>
      </Screen>
    );
  }

  /* ================= ERROR ================= */
  if (loadError) {
    return (
      <Screen>
        {header()}
        <Panel>
          <EmptyState Icon={AlertTriangle} title="Report card could not be loaded" hint="Check your connection and try again.">
            <Button Icon={RefreshCw} onClick={retry}>Try again</Button>
          </EmptyState>
        </Panel>
      </Screen>
    );
  }

  /* ================= EMPTY ================= */
  if (!hasResults) {
    return (
      <Screen>
        {header()}
        <Panel>
          <EmptyState Icon={FileX2} title="No report card yet" hint="Your results have not been published. Check back once your subjects have been assessed.">
            <Button Icon={RefreshCw} onClick={retry}>Refresh</Button>
          </EmptyState>
        </Panel>
      </Screen>
    );
  }

  /* ================= UI ================= */
  const logoSrc = resolveFileUrl(school?.logoUrl);
  // Government / ministry emblem from School Settings — top right, balancing the school logo (top left).
  const govLogoSrc = resolveFileUrl(school?.governmentLogoUrl);
  // Fallback-only school-wide stamp (School Settings → main tab). Used
  // when a signatory/class teacher hasn't uploaded their OWN personal
  // stamp — never as the only source, since each official can now
  // upload their own from School Settings and a report showing one
  // shared image for every signer is what this was fixed away from.
  const schoolStampSrc = resolveFileUrl(school?.stampUrl);
  const contactLine = [school?.address, school?.phone && `Tel: ${school.phone}`, school?.email]
    .filter(Boolean)
    .join(" | ");

  return (
    <Screen className="sr-page-chrome">
      <div className="no-print">
        {header(
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <Button variant="primary" Icon={Download} loading={isExporting} disabled={isExporting} onClick={downloadPDF}>Download PDF</Button>
            {onReportLink && <ThemeToggle />}
          </div>
        )}

        {downloadNote && (
          <div role="alert" className="dc-inline" data-tone="warning" style={{ marginTop: 0, marginBottom: 16 }}>
            <span className="dc-inline-text">{downloadNote}</span>
          </div>
        )}

        {(photoNotice || photoMissing) && (
          <div role="alert" className="dc-inline" data-tone="warning" style={{ marginTop: 0, marginBottom: 16 }}>
            <Camera size={15} style={{ flexShrink: 0 }} />
            <span className="dc-inline-text">
              Upload a clear passport photo to your profile before you download or print your report form.
            </span>
            {!onReportLink && <a href="/student/profile" className="dc-btn dc-btn-secondary dc-btn-sm" style={{ textDecoration: "none" }}>Go to my profile</a>}
          </div>
        )}

        <p className="sr-scroll-hint dc-muted" style={{ display: "none", fontSize: 12.5, margin: "0 0 8px" }}>
          Scroll sideways to see the whole report card.
        </p>
      </div>

      {/* ── A4 STAGE ── */}
      <div style={styles.a4Stage} className="sr-stage">
        <div
          className="sr-scale-box"
          style={{ width: A4_WIDTH_PX * effectiveScale, height: A4_HEIGHT_PX * effectiveScale, position: "relative" }}
        >
          <div
            ref={reportRef}
            style={{ ...styles.reportCard, transform: `scale(${effectiveScale})`, transformOrigin: "top left", position: "absolute", top: 0, left: 0 }}
            className={`sr-sheet srx${isExporting ? " sr-exporting" : ""}`}
            data-no-export
          >
            <style>{SR_SHEET_CSS}</style>

            {/* ── ANTI-FORGERY: tiled security pantograph ──
                Repeated, very faint watermarks behind the content. Tiling
                survives cropping and partial photocopies better than one
                centred mark. */}
            <div style={styles.pantograph} aria-hidden="true">
              {Array.from({ length: 24 }).map((_, i) => (
                <span key={i} style={styles.pantographItem}>
                  {school?.schoolName ? school.schoolName.toUpperCase() : "OFFICIAL COPY"}
                </span>
              ))}
            </div>

            {/* ── ANTI-FORGERY: guilloche frame ──
                A woven double-wave line around all four edges, easy to
                check by eye and hard to redraw from a scan. */}
            <svg style={styles.guillocheBorder} aria-hidden="true" viewBox="0 0 800 1131" preserveAspectRatio="none">
              <defs>
                <pattern id="srGuillocheH" width="24" height="14" patternUnits="userSpaceOnUse">
                  <path d="M-2,7 C1,1 5,1 8,7 C11,13 15,13 18,7 C21,1 25,1 28,7" fill="none" stroke={withAlpha(reportTheme.primary, 0.28)} strokeWidth="0.5" />
                  <path d="M-2,7 C1,13 5,13 8,7 C11,1 15,1 18,7 C21,13 25,13 28,7" fill="none" stroke={withAlpha(reportTheme.primary, 0.28)} strokeWidth="0.5" />
                </pattern>
                <pattern id="srGuillocheV" width="14" height="24" patternUnits="userSpaceOnUse">
                  <path d="M7,-2 C1,1 1,5 7,8 C13,11 13,15 7,18 C1,21 1,25 7,28" fill="none" stroke={withAlpha(reportTheme.primary, 0.28)} strokeWidth="0.5" />
                  <path d="M7,-2 C13,1 13,5 7,8 C1,11 1,15 7,18 C13,21 13,25 7,28" fill="none" stroke={withAlpha(reportTheme.primary, 0.28)} strokeWidth="0.5" />
                </pattern>
              </defs>
              <rect x="4" y="4" width="792" height="7" fill="url(#srGuillocheH)" />
              <rect x="4" y="1120" width="792" height="7" fill="url(#srGuillocheH)" />
              <rect x="4" y="4" width="7" height="1123" fill="url(#srGuillocheV)" />
              <rect x="789" y="4" width="7" height="1123" fill="url(#srGuillocheV)" />
            </svg>

            {/* Everything printed sits in this column. If a long subject list
                would run past the page, it is scaled down as a whole so the
                report always stays on ONE A4 page (see the fit effect). */}
            <div className="srx-clip">
            <div
              ref={contentRef}
              className="srx-content"
              style={{
                width: `${100 / fit}%`,
                minHeight: A4_HEIGHT_PX / fit,
                transform: fit < 1 ? `scale(${fit})` : undefined,
                transformOrigin: "top left",
              }}
            >

              {/* ══ HEADER ══ */}
              <header className="srx-head">
                <div className="srx-crest">
                  {logoSrc
                    ? <img src={logoSrc} alt="" />
                    : <IconCap size={30} style={{ color: reportTheme.primary }} />}
                </div>
                <div className="srx-school">
                  {school?.motto && <p className="srx-motto">{school.motto}</p>}
                  <h1 className="srx-name">{school?.schoolName || "—"}</h1>
                  <p className="srx-contact">{contactLine || "—"}</p>
                </div>
                {govLogoSrc && (
                  <div className="srx-crest">
                    <img src={govLogoSrc} alt="" />
                  </div>
                )}
              </header>

              <div className="srx-titlebar">
                <div>
                  <p className="srx-doc-title">{T.reportTitle}</p>
                  <p className="srx-doc-sub">{examName}</p>
                </div>
                <dl className="srx-meta">
                  <div><dt>Date</dt><dd>{new Date().toLocaleDateString("en-KE", { day: "2-digit", month: "short", year: "numeric" })}</dd></div>
                  <div><dt>Class</dt><dd>{studentClass}</dd></div>
                  <div><dt>Year</dt><dd>{yearOfStudy || "—"}</dd></div>
                  {profile.showPositions && <div className="srx-pos"><dt>Class Position</dt><dd>#{classPosition}</dd></div>}
                  {profile.showPositions && <div className="srx-pos"><dt>Overall Position</dt><dd>#{overallPosition}</dd></div>}
                  {!profile.showPositions && <div className="srx-pos"><dt>Curriculum</dt><dd>{profile.short}</dd></div>}
                </dl>
              </div>

              {/* ── ANTI-FORGERY: microprint line ──
                  Reads as a plain rule at normal distance; a photocopier or
                  phone re-scan cannot resolve it. */}
              <div className="srx-micro" aria-hidden="true">
                {Array.from({ length: 6 }).map((_, i) => (
                  <span key={i}>{documentId} • AUTHENTIC ORIGINAL DOCUMENT • DO NOT PHOTOCOPY • </span>
                ))}
              </div>
              <p className="srx-verify-head">VERIFY: {verificationCode}</p>

              {/* ══ STUDENT INFORMATION ══ */}
              <section className="srx-sec">
                <h2 className="srx-h"><span>{T.learner} Information</span></h2>
                <div className="srx-student">
                  {studentPhotoSrc && (
                    <img
                      className="srx-photo"
                      src={studentPhotoSrc}
                      alt={user.name ? `${user.name} — photo` : "Student photo"}
                      crossOrigin="anonymous"
                      onError={(e) => { e.currentTarget.style.display = "none"; }}
                    />
                  )}
                  <div className="srx-info">
                    <InfoItem label={`${T.learner} Name`} value={user.name} />
                    <InfoItem label={T.idLabel} value={student?.username || user.username || student?.assessmentNumber} />
                    <InfoItem label="Class / Stream" value={studentClass} />
                    <InfoItem label="Year of Study" value={yearOfStudy || null} />
                    <InfoItem label="Gender" value={user.gender || student?.gender} />
                    <InfoItem label="Email" value={student?.email || user.email} />
                  </div>
                </div>
              </section>

              {/* ══ PERFORMANCE SUMMARY ══ */}
              <section className="srx-sec">
                <h2 className="srx-h"><span>Performance Summary</span></h2>
                <div className="srx-summary">
                  {[
                    { label: "Total Marks", value: `${Math.floor(Number(analytics.totalMarks) + 1e-9)}/${analytics.maximumMarks}` },
                    { label: "Average Score", value: `${Math.floor(Number(analytics.avg) + 1e-9)}%` },
                    { label: "Overall Result", value: analytics.result || "—" },
                    ...(profile.showPositions ? [
                      { label: "Class Position", value: `#${classPosition}` },
                      { label: "Overall Position", value: `#${overallPosition}` },
                    ] : hasPoints && profile.totals === "gpa" ? [
                      { label: "GPA", value: reportBlank || !analytics.assessedCount ? "—" : (analytics.totalPoints / analytics.assessedCount).toFixed(2) },
                      { label: `Mean ${profile.gradeHeader || "Grade"}`, value: analytics.grade.grade || analytics.grade.label || "—" },
                    ] : hasPoints ? [
                      { label: profile.pointsHeader ? `Total ${profile.pointsHeader}` : "Total Points", value: reportBlank ? "—" : `${analytics.totalPoints}/${analytics.maxPoints}` },
                      { label: profile.isInternational ? `Mean ${profile.gradeHeader || "Grade"}` : "Mean Level", value: analytics.grade.grade || analytics.grade.label || "—" },
                    ] : profile.isCbet ? [
                      { label: "Competent", value: reportBlank ? "—" : `${analytics.competentCount}/${analytics.assessedCount}` },
                      { label: "Not Yet Competent", value: reportBlank ? "—" : analytics.assessedCount - analytics.competentCount },
                    ] : [
                      { label: "Mean Grade", value: analytics.grade.grade || analytics.grade.label || "—" },
                      { label: "Below Pass Mark", value: reportBlank ? "—" : analytics.failedCount },
                    ]),
                    { label: legacy ? "Learning Areas" : T.subjects, value: analytics.assessedCount },
                    { label: "Highest Score", value: analytics.highest != null ? `${Math.floor(Number(analytics.highest) + 1e-9)}%` : "—" },
                    { label: "Lowest Score", value: analytics.lowest != null ? `${Math.floor(Number(analytics.lowest) + 1e-9)}%` : "—" },
                  ].map((m) => (
                    <div key={m.label} className="srx-sum">
                      <p className="srx-sum-l">{m.label}</p>
                      <p className={`srx-sum-v${String(m.value).length > 12 ? " srx-sum-v-long" : ""}`}>{m.value}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* ══ RESULTS TABLE ══ */}
              <section className="srx-sec">
                <h2 className="srx-h"><span>Academic Performance</span></h2>
                <table className="srx-table">
                  <colgroup>
                    <col style={{ width: "36%" }} />
                    <col style={{ width: "11%" }} />
                    <col style={{ width: "15%" }} />
                    <col style={{ width: "16%" }} />
                    <col style={{ width: "22%" }} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th className="l">{cols.subject}</th>
                      <th>Score</th>
                      <th>{cols.c3}</th>
                      <th>{cols.c4}</th>
                      <th className="l">{cols.c5}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportBlank && (
                      <tr>
                        <td colSpan={5} className="srx-blank">No assessment or examination has been selected for the report card yet.</td>
                      </tr>
                    )}
                    {subjectMap.map((s, i) => {
                      const valid = s.score !== null && s.score !== undefined;
                      const badge = valid ? getScoreBadgeStyle(s.score, gradingSystem) : null;
                      const remark = valid ? getRemarkForScore(s.score, gradingSystem) : "";
                      // GRADE = the band's grade, POINTS = the band's label,
                      // RESULT = the result label — all from the Grading System.
                      const resultLabel = valid ? getOverallResultForScore(s.score, gradingSystem) : "";
                      // the unsat paper of a split subject whose other paper was sat: nothing is missing
                      const splitSpare = !!s.splitGroup && subjectMap.some((o) => o.splitGroup === s.splitGroup && o.score !== null && o.score !== undefined);
                      const notRequired = s.optional || splitSpare || isOptionalSubject(s.subject);
                      // No mark in the marks table (compulsory subject) = AB / ABSENT / CRNM + remark.
                      const isAbsent = !valid && !notRequired;
                      const dash = <span className="srx-muted">—</span>;
                      const crnmOrDash = notRequired || isAbsent ? dash : <span className="srx-crnm">CRNM</span>;
                      return (
                        <tr key={s.code || i}>
                          <td className="l srx-subj">
                            {s.subject}
                            {s.split && (
                              <span className="srx-tag" title="Split paper: listed with its other paper(s), but the subject counts once in the total and average">
                                SPLIT{s.paperLabel ? ` · ${s.paperLabel}` : ""}
                              </span>
                            )}
                            {s.optional && <span className="srx-tag">OPTIONAL</span>}
                          </td>
                          <td className={`srx-num${valid && s.score < (legacy ? 50 : passMark) ? " srx-bad" : ""}`}>
                            {valid ? `${Math.floor(Number(s.score) + 1e-9)}%`
                              : isAbsent ? <span className="srx-bad">AB</span>
                              : notRequired ? dash : <span className="srx-crnm">CRNM</span>}
                          </td>
                          <td>
                            {valid ? <span className="srx-band">{legacy ? badge.text : cellFor(s.score).c3}</span>
                              : isAbsent ? <span className="srx-bad">ABSENT</span> : crnmOrDash}
                          </td>
                          <td className="srx-strong">
                            {valid ? ((legacy ? resultLabel : cellFor(s.score).c4) || "—") : isAbsent ? <span className="srx-crnm">CRNM</span> : crnmOrDash}
                          </td>
                          <td className={`l ${isAbsent ? "srx-bad" : "srx-muted"}`}>
                            {isAbsent ? "DID NOT ATTEMPT THIS ASSESSMENT" : ((legacy ? remark : cellFor(s.score).c5) || "—")}
                          </td>
                        </tr>
                      );
                    })}

                    {/* TOTAL MARKS — sum of graded subject percentages against the
                        Grading System's "Total Marks That Can Be Achieved". */}
                    <tr className="srx-total">
                      <td className="l">Total Marks</td>
                      <td className="srx-num">{Math.floor(analytics.totalMarks + 1e-9)} / {analytics.maximumMarks}</td>
                      <td></td>
                      <td>{!legacy && hasPoints && !reportBlank ? (profile.totals === "gpa" ? (analytics.assessedCount ? `GPA ${(analytics.totalPoints / analytics.assessedCount).toFixed(2)}` : "") : `${analytics.totalPoints} / ${analytics.maxPoints} pts`) : ""}</td>
                      <td></td>
                    </tr>
                    {/* AVERAGE — a mean of percentages. */}
                    <tr className="srx-total srx-avg">
                      <td className="l">Average</td>
                      <td className="srx-num">{Math.floor(Number(analytics.avg) + 1e-9)}%</td>
                      <td><span className="srx-band">{(legacy ? analytics.grade.label : (profile.isCbet ? analytics.grade.label : analytics.grade.grade || analytics.grade.label)) || "—"}</span></td>
                      <td>{analytics.result || "—"}</td>
                      <td></td>
                    </tr>
                  </tbody>
                </table>
                <p className="srx-key">
                  <b>Key:</b> CRNM = Course Requirement Not Met; AB = Absent.
                  {!legacy && scaleKey && <> {scaleKey}</>}
                  {!profile.showPositions && <> {T.learners} are not ranked.</>}
                  {optionalNames.size > 0 && (
                    <em> Optional subjects count toward the total, average, grade and position only for students who took them; a dash (—) means the student did not take that subject.</em>
                  )}
                </p>
              </section>

              {/* ══ PERFORMANCE ANALYSIS ══ */}
              {(highestSubject || lowestSubject) && (
                <section className="srx-sec">
                  <h2 className="srx-h"><span>Performance Analysis</span></h2>
                  <div className="srx-analysis">
                    <div>
                      <p className="srx-label">Highest Performing Area</p>
                      <p className="srx-val">{highestSubject ? `${highestSubject.subject} — ${highestSubject.score}%` : <span className="srx-muted">Not enough data</span>}</p>
                    </div>
                    <div>
                      <p className="srx-label">Area Requiring Attention</p>
                      <p className="srx-val">{lowestSubject ? `${lowestSubject.subject} — ${lowestSubject.score}%` : <span className="srx-muted">Not enough data</span>}</p>
                    </div>
                    <p className="srx-analysis-note">
                      {analytics.assessedCount} {analytics.assessedCount === 1 ? subjL : subjsL} assessed, average {Math.floor(Number(analytics.avg) + 1e-9)}%.
                      {attentionSubjects.length > 0
                        ? ` ${attentionSubjects.length} ${attentionSubjects.length === 1 ? subjL : subjsL} fell below the ${passMark}% ${profile.isCbet ? "competence mark" : "pass mark"}.`
                        : ` All assessed ${subjsL} met the configured ${profile.isCbet ? "competence mark" : "pass mark"}.`}
                    </p>
                  </div>
                </section>
              )}

              {/* ══ CBET: THEORY AND PRACTICAL PER UNIT (TVET) ══ */}
              {showCbet && (
                <section className="srx-sec">
                  <h2 className="srx-h"><span>Theory and Practical Assessment{cbetUnits.period ? ` · ${cbetUnits.period.term} ${cbetUnits.period.year}` : ""}</span></h2>
                  <table className="srx-table srx-cbet" data-no-export>
                    <thead>
                      <tr>
                        <th className="l" style={{ width: "34%" }}>{T.subject}</th>
                        <th>Theory</th><th>Practical</th><th>Weight T:P</th><th>Overall</th><th>Decision</th><th style={{ width: "18%" }}>Rating</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cbetUnits.units.map((u) => (
                        <tr key={u.subjectId}>
                          <td className="l srx-subj">{u.subjectCode ? `${u.subjectCode} ` : ""}{u.subjectName}</td>
                          <td className={`srx-num${u.theory != null && u.theory < (cbetUnits.config?.theoryPass ?? 40) && u.theoryWeight > 0 ? " srx-bad" : ""}`}>{u.theoryWeight > 0 ? floorMark(u.theory) : "n/a"}</td>
                          <td className={`srx-num${u.practical != null && u.practical < (cbetUnits.config?.practicalPass ?? 50) && u.theoryWeight < 100 ? " srx-bad" : ""}`}>{u.theoryWeight < 100 ? floorMark(u.practical) : "n/a"}</td>
                          <td>{u.theoryWeight}:{100 - u.theoryWeight}</td>
                          <td className="srx-num">{floorMark(u.overall)}</td>
                          <td className={u.status === "NYC" ? "srx-bad" : "srx-band"}>{u.status === "INCOMPLETE" ? "Incomplete" : u.status}</td>
                          <td>{u.rating || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="srx-key">Theory and practical: formative {cbetUnits.config?.formativeWeight ?? 60}% + summative {cbetUnits.config?.summativeWeight ?? 40}%. C (Competent) needs theory {cbetUnits.config?.theoryPass ?? 40}+, practical {cbetUnits.config?.practicalPass ?? 50}+ and overall {cbetUnits.config?.overallPass ?? 50}+; NYC = Not Yet Competent.</p>
                </section>
              )}

              {/* ══ CBE: CORE COMPETENCIES AND VALUES ══ */}
              {showCompetencies && (
                <section className="srx-sec">
                  <h2 className="srx-h"><span>Core Competencies and Values{competencies?.period ? ` · ${competencies.period.term} ${competencies.period.year}` : ""}</span></h2>
                  {ratedItems && (
                    <div className="srx-comp">
                      {[["Core competencies", ratedItems.competencies], ["Values", ratedItems.values]].map(([title, list]) => (
                        <div key={title} className="srx-comp-col">
                          <p className="srx-label">{title}</p>
                          <div className="srx-comp-grid">
                            {list.map((it) => (
                              <div key={it.code} className="srx-comp-item">
                                <span className="srx-comp-name">{it.label}</span>
                                <span className="srx-comp-lv" data-l={it.level || undefined}>{it.level || "—"}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                      {ratedItems.pcis.length > 0 && (
                        <div className="srx-comp-col srx-comp-wide">
                          <p className="srx-label">Pertinent and contemporary issues</p>
                          <div className="srx-comp-grid srx-comp-grid4">
                            {ratedItems.pcis.map((it) => (
                              <div key={it.code} className="srx-comp-item">
                                <span className="srx-comp-name">{it.label}</span>
                                <span className="srx-comp-lv" data-l={it.level || undefined}>{it.level || "—"}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  {(compNotes.co_curricular || compNotes.teacher_remark || compNotes.pci_note) && (
                    <div className="srx-comp-notes">
                      {compNotes.co_curricular && <p><span className="srx-label">Co-curricular activities</span>{compNotes.co_curricular}</p>}
                      {compNotes.teacher_remark && <p><span className="srx-label">Class {T.teacher.toLowerCase()}'s remark</span>{compNotes.teacher_remark}</p>}
                      {compNotes.pci_note && <p><span className="srx-label">Pertinent and contemporary issues</span>{compNotes.pci_note}</p>}
                    </div>
                  )}
                  {ratedItems && <p className="srx-key">EE Exceeding Expectation · ME Meeting Expectation · AE Approaching Expectation · BE Below Expectation (KICD).</p>}
                </section>
              )}

              {/* ══ REMARKS & APPROVAL ══ */}
              <section className="srx-sec">
                <h2 className="srx-h"><span>Official Authorisation</span></h2>
                {(() => {
                  // One block per official flagged as a signatory in School Settings
                  // (in order), or the single dean / principal fallback. Each official's
                  // OWN stamp is used; the school-wide stamp is only a fallback.
                  const signers = signatories.length > 0
                    ? signatories.map((s) => ({
                        key: s.id,
                        name: s.name,
                        title: s.title,
                        signatureUrl: s.signatureUrl,
                        stampSrc: resolveFileUrl(s.stampUrl) || schoolStampSrc,
                      }))
                    : [{
                        key: "fallback",
                        name: dean?.name || principal?.name || signatory?.name,
                        title: dean?.title || principal?.title || signatory?.title,
                        signatureUrl: dean?.signatureUrl || principal?.signatureUrl || signatory?.signatureUrl,
                        stampSrc: resolveFileUrl(dean?.stampUrl || principal?.stampUrl || signatory?.stampUrl) || schoolStampSrc,
                      }];
                  const inline = signers.length <= 2;
                  return (
                    <div
                      className="srx-auth"
                      style={{ gridTemplateColumns: inline ? `1.25fr ${signers.map(() => "1fr").join(" ")}` : `repeat(${Math.min(signers.length, 4)}, minmax(0, 1fr))` }}
                    >
                      {/* General remarks — automatic: subjects below the pass mark,
                          advice to work on them, and any paper missed (AB). */}
                      <div className="srx-box" style={inline ? undefined : { gridColumn: "1 / -1", minHeight: 0 }}>
                        <p className="srx-label">General Remarks</p>
                        <p className="srx-remarks">{reportBlank ? "—" : (generalRemarks || "No remarks.")}</p>
                      </div>
                      {signers.map((s) => (
                        <div className="srx-box srx-signer" key={s.key}>
                          {/* Stamp pressed over the block, like real ink on the page. */}
                          {s.stampSrc && <img src={s.stampSrc} alt="" className="srx-stamp-img" />}
                          <p className="srx-label">Approved By</p>
                          <p className="srx-signer-name">{s.name || "—"}</p>
                          <p className="srx-signer-title">{s.title || "—"}</p>
                          <div className="srx-sig">
                            <div>
                              {s.signatureUrl
                                ? <img src={resolveFileUrl(s.signatureUrl)} alt="" className="srx-sig-img" />
                                : <div className="srx-sig-line" />}
                              <p>Signature</p>
                            </div>
                            <div>
                              {!s.stampSrc ? <div className="srx-stamp-box" /> : <div className="srx-stamp-space" />}
                              <p>Official Stamp</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </section>

              {/* ══ FOOTER + QR ══ */}
              <footer className="srx-foot">
                <div className="srx-qr">
                  <div className="srx-qr-frame">
                    <QRCode
                      value={JSON.stringify({
                        name: user.name,
                        admissionNo,
                        class: studentClass,
                        average: analytics.avg,
                        grade: analytics.grade.label,
                        documentId,
                        verificationCode,
                      })}
                      size={58}
                    />
                  </div>
                  <p><IconScan size={10} /> Scan to verify</p>
                </div>
                <div className="srx-foot-mid">
                  <p className="srx-disclaimer">
                    This report card is computer-generated and reflects the results on record at the time of printing.
                    It is valid without a handwritten signature unless otherwise indicated by the institution.
                  </p>
                  <p className="srx-credits">Generated via the Doravo Core Student Portal</p>
                  {/* ── ANTI-FORGERY: verification code + security strip ── */}
                  <div className="srx-security">
                    <div className="srx-bars" aria-hidden="true">
                      {securityBars.map((w, i) => <span key={i} style={{ width: w }} />)}
                    </div>
                    <p>Doc ID {documentId} &nbsp;·&nbsp; Verification Code <strong>{verificationCode}</strong></p>
                  </div>
                </div>
                <div className="srx-result">
                  <p>Overall Result</p>
                  <strong>{analytics.result || "—"}</strong>
                </div>
              </footer>
            </div>
            </div>
          </div>
        </div>
      </div>
    </Screen>
  );
}

/* ═══════════════════════════════════════════════════════════
   STYLES
   Screen-chrome styles (page, topBar, buttons, loading state)
   use the app's shared CSS variable tokens so they follow
   light/dark mode. The printed A4 sheet ("reportCard" and all
   its children below) intentionally keeps its own fixed
   maroon/blue/green/amber palette — it's an official document
   that gets printed and exported to PDF, not a themed UI.
═══════════════════════════════════════════════════════════ */
/* ================= REPORT THEME COLOR HELPERS =================
   The printed report card's palette now follows the school's chosen
   Report Theme (School Settings → Report Theme) instead of a fixed
   maroon. A theme only supplies 4 colors (primary, onPrimary, zebra,
   rule — see backend/utils/reportThemes.js), so lighten() derives the
   soft tinted text (tagline/subtitle/labels on the header band) that
   used to be hard-coded maroon-specific hex values like #fecaca. */
function hexToRgb(hex) {
  const h = String(hex || "#7f1d1d").replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const int = parseInt(full, 16) || 0x7f1d1d;
  return { r: (int >> 16) & 255, g: (int >> 8) & 255, b: int & 255 };
}
function lighten(hex, amt) {
  const { r, g, b } = hexToRgb(hex);
  const mix = (c) => Math.round(c + (255 - c) * amt);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}
function withAlpha(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getStyles(theme) {
  const primary = theme?.primary || "#7f1d1d";
  return {
  /* ── A4 stage: centres the (scaled) sheet on screen ── */
  a4Stage: {
    display: "flex",
    justifyContent: "center",
    overflowX: "auto",
    padding: "4px 0 16px",
  },
  /* ── The literal A4 sheet: 210mm × 297mm for screen, print and PDF.
       Exactly one page — anything taller is scaled to fit (see ONE-PAGE FIT). ── */
  reportCard: {
    width: "210mm",
    height: "297mm",
    flexShrink: 0,
    display: "flex",
    flexDirection: "column",
    background: "#ffffff",
    color: "#0f172a",
    overflow: "hidden",
    boxSizing: "border-box",
    boxShadow: "0 1px 3px rgba(16,24,40,0.10)",
    border: "1px solid #e5e7eb",
    position: "relative",
    "--sr-primary": primary,
    "--sr-primary-soft": withAlpha(primary, 0.07),
  },
  /* ── ANTI-FORGERY: tiled pantograph watermark, behind everything ── */
  pantograph: {
    position: "absolute",
    inset: 0,
    display: "flex",
    flexWrap: "wrap",
    alignContent: "space-around",
    justifyContent: "space-around",
    padding: "40px 20px",
    pointerEvents: "none",
    userSelect: "none",
    zIndex: 0,
    overflow: "hidden",
    opacity: 0.03,
  },
  pantographItem: {
    fontSize: 20,
    fontWeight: 800,
    color: primary,
    transform: "rotate(-28deg)",
    whiteSpace: "nowrap",
    letterSpacing: "0.08em",
  },
  /* ── ANTI-FORGERY: guilloche frame overlay ── */
  guillocheBorder: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
    pointerEvents: "none",
    zIndex: 2,
  },
  };
}

/* The printed sheet — white, neutral, 1px rules, one accent colour taken
   from the school's Report Theme (--sr-primary). */
const SR_SHEET_CSS = `
.srx { font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif; font-size: 9.5px; line-height: 1.4; color: #0f172a; }
.srx p { margin: 0; }
.srx-clip { position: relative; z-index: 1; flex: none; height: 100%; overflow: hidden; }
.srx-content { position: relative; z-index: 1; box-sizing: border-box; flex: none; display: flex; flex-direction: column; padding: 11mm 12mm 9mm; }

/* Header */
.srx-head { display: flex; align-items: center; gap: 14px; padding-bottom: 8px; }
.srx-crest { width: 58px; height: 58px; flex: none; display: flex; align-items: center; justify-content: center; border-radius: 50%; border: 1px solid #e2e8f0; overflow: hidden; }
.srx-crest img { width: 100%; height: 100%; object-fit: contain; }
.srx-school { flex: 1; text-align: center; min-width: 0; }
.srx-motto { font-size: 7.5px; font-weight: 600; letter-spacing: .16em; text-transform: uppercase; color: #64748b; margin-bottom: 2px !important; }
.srx-name { margin: 0; font-family: 'Playfair Display', Georgia, serif; font-size: 21px; font-weight: 700; line-height: 1.15; color: var(--sr-primary); letter-spacing: .01em; }
.srx-contact { font-size: 8.5px; color: #475569; margin-top: 3px !important; }

.srx-titlebar { display: flex; justify-content: space-between; align-items: center; gap: 12px; border-top: 1px solid #0f172a; border-bottom: 1px solid #0f172a; padding: 6px 0; }
.srx-doc-title { font-size: 11px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: #0f172a; }
.srx-doc-sub { font-size: 9px; font-weight: 500; letter-spacing: .04em; text-transform: uppercase; color: #475569; margin-top: 1px !important; }
.srx-meta { display: flex; margin: 0; gap: 0; }
.srx-meta > div { padding: 0 9px; border-left: 1px solid #e2e8f0; text-align: center; }
.srx-meta > div:first-child { border-left: 0; }
.srx-meta dt { font-size: 6.5px; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; color: #64748b; }
.srx-meta dd { margin: 1px 0 0; font-size: 9.5px; font-weight: 600; color: #0f172a; white-space: nowrap; }
.srx-meta .srx-pos dd { font-size: 12px; font-weight: 700; color: var(--sr-primary); }

.srx-micro { overflow: hidden; white-space: nowrap; font-size: 3.2px; line-height: 1; color: #94a3b8; letter-spacing: .02em; padding: 1.5px 0; }
.srx-verify-head { text-align: right; font-size: 6.5px; font-weight: 600; letter-spacing: .08em; color: #64748b; margin-top: 1px !important; }

/* Sections */
.srx-sec { margin-top: 9px; }
.srx-h { display: flex; align-items: center; gap: 8px; margin: 0 0 6px; font-size: 8px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: var(--sr-primary); }
.srx-h::after { content: ""; flex: 1; height: 1px; background: #e2e8f0; }
.srx-label { display: block; font-size: 6.8px; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; color: #64748b; }
.srx-muted { color: #64748b; }
.srx-strong { font-weight: 600; }
.srx-bad, .srx-table td.srx-bad { color: #b91c1c; font-weight: 600; }

/* Student */
.srx-student { display: flex; gap: 14px; align-items: flex-start; }
.srx-photo { width: 66px; height: 82px; object-fit: cover; flex: none; border: 1px solid #cbd5e1; border-radius: 2px; background: #f1f5f9; }
.srx-info { flex: 1; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px 16px; }
.srx-info-v { display: block; font-size: 10px; font-weight: 600; color: #0f172a; margin-top: 1px; overflow-wrap: anywhere; }

/* Summary */
.srx-summary { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); border: 1px solid #e2e8f0; border-radius: 4px; }
.srx-sum { padding: 6px 4px; text-align: center; border-left: 1px solid #e2e8f0; }
.srx-sum:first-child { border-left: 0; }
.srx-sum-l { font-size: 6.3px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: #64748b; line-height: 1.25; min-height: 16px; display: flex; align-items: center; justify-content: center; }
.srx-sum-v { font-size: 12px; font-weight: 700; color: #0f172a; font-variant-numeric: tabular-nums; margin-top: 2px !important; }
.srx-sum-v-long { font-size: 8.5px; line-height: 1.25; overflow-wrap: anywhere; }

/* Table */
.srx-table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 9px; }
.srx-table th { padding: 5px 6px; font-size: 7px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: #334155; text-align: center; background: var(--sr-primary-soft); border-top: 1px solid #0f172a; border-bottom: 1px solid #0f172a; }
.srx-table td { padding: 3.6px 6px; text-align: center; vertical-align: middle; border-bottom: 1px solid #e5e7eb; color: #1e293b; }
.srx-table .l { text-align: left; }
.srx-subj { font-weight: 500; }
.srx-num { font-variant-numeric: tabular-nums; font-weight: 600; }
.srx-band { font-weight: 600; }
.srx-tag { display: inline-block; margin-left: 6px; padding: 0 5px; font-size: 6px; font-weight: 700; letter-spacing: .06em; color: #475569; border: 1px solid #cbd5e1; border-radius: 8px; vertical-align: 1px; }
.srx-crnm { display: inline-block; padding: 0 5px; font-size: 6.5px; font-weight: 700; letter-spacing: .04em; color: #b91c1c; border: 1px solid #fecaca; border-radius: 8px; }
.srx-blank { padding: 18px 10px !important; color: #64748b !important; font-style: italic; }
.srx-total td { font-weight: 700; color: #0f172a; background: #f8fafc; border-bottom: 1px solid #e5e7eb; }
.srx-total:first-of-type td, .srx-table tbody tr.srx-total:not(.srx-avg) td { border-top: 1px solid #0f172a; }
.srx-avg td { border-bottom: 1px solid #0f172a; }
.srx-key { margin-top: 4px !important; font-size: 7px; color: #475569; line-height: 1.45; }
.srx-key em { color: #64748b; }

/* Analysis */
.srx-analysis { display: grid; grid-template-columns: 1fr 1fr 1.3fr; border: 1px solid #e2e8f0; border-radius: 4px; }
.srx-analysis > * { padding: 6px 10px; border-left: 1px solid #e2e8f0; }
.srx-analysis > :first-child { border-left: 0; }
.srx-val { font-size: 10px; font-weight: 600; color: #0f172a; margin-top: 2px !important; }
.srx-analysis-note { font-size: 8px; color: #475569; display: flex; align-items: center; line-height: 1.45; }

/* Core competencies and values (CBE) */
.srx-comp { display: grid; grid-template-columns: 7fr 8fr; gap: 8px; }
.srx-comp-col { border: 1px solid #e2e8f0; border-radius: 4px; padding: 5px 8px 6px; }
.srx-comp-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 2px 10px; margin-top: 3px; }
.srx-comp-item { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 7.6px; color: #1e293b; padding: 1.5px 0; border-bottom: 1px solid #f1f5f9; }
.srx-comp-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.srx-comp-lv { flex: none; min-width: 20px; text-align: center; font-size: 7px; font-weight: 700; color: #64748b; border: 1px solid #e2e8f0; border-radius: 6px; padding: 0 4px; }
.srx-comp-lv[data-l] { color: var(--sr-primary); border-color: color-mix(in srgb, var(--sr-primary) 35%, #fff); background: var(--sr-primary-soft); }
.srx-comp-wide { grid-column: 1 / -1; }
.srx-comp-grid4 { grid-template-columns: repeat(4, 1fr); }
.srx-comp-notes { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 6px; }
.srx-comp-notes p { border: 1px solid #e2e8f0; border-radius: 4px; padding: 4px 8px; font-size: 8px; color: #334155; line-height: 1.4; }
.srx-cbet td { padding: 3px 6px; }

/* Authorisation */
.srx-auth { display: grid; gap: 8px; }
.srx-box { position: relative; border: 1px solid #e2e8f0; border-radius: 4px; padding: 7px 10px; min-height: 92px; box-sizing: border-box; }
.srx-remarks { font-size: 9px; line-height: 1.5; color: #334155; margin-top: 4px !important; }
.srx-signer { display: flex; flex-direction: column; }
.srx-signer-name { font-size: 10.5px; font-weight: 700; color: #0f172a; margin-top: 4px !important; }
.srx-signer-title { font-size: 8.5px; color: #64748b; }
.srx-sig { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: auto; padding-top: 8px; align-items: end; }
.srx-sig > div { text-align: center; }
.srx-sig p { font-size: 7px; font-weight: 500; color: #64748b; margin-top: 3px !important; }
.srx-sig-line { border-bottom: 1px solid #334155; height: 22px; }
.srx-sig-img { display: block; max-width: 100%; max-height: 26px; margin: 0 auto; object-fit: contain; }
.srx-stamp-box { height: 34px; border: 1px dashed #cbd5e1; border-radius: 3px; }
.srx-stamp-space { height: 34px; }
.srx-stamp-img { position: absolute; top: 4px; right: 6px; width: 1.6in; height: 0.85in; object-fit: contain; opacity: .85; transform: rotate(-8deg); mix-blend-mode: multiply; pointer-events: none; z-index: 5; }

/* Footer */
.srx-foot { margin-top: auto; padding-top: 9px; border-top: 1px solid #e2e8f0; display: flex; align-items: center; gap: 12px; }
.srx-qr { display: flex; flex-direction: column; align-items: center; flex: none; }
.srx-qr-frame { padding: 4px; border: 1px solid #e2e8f0; border-radius: 3px; background: #fff; line-height: 0; }
.srx-qr p { display: flex; align-items: center; gap: 3px; font-size: 6.5px; color: #64748b; margin-top: 3px !important; }
.srx-foot-mid { flex: 1; min-width: 0; }
.srx-disclaimer { font-size: 7.5px; line-height: 1.5; color: #475569; }
.srx-credits { font-size: 7px; font-weight: 600; color: #94a3b8; margin-top: 2px !important; }
.srx-security { display: flex; align-items: center; gap: 8px; margin-top: 5px; }
.srx-bars { display: flex; align-items: flex-end; gap: 1.5px; height: 12px; }
.srx-bars span { display: inline-block; height: 100%; background: #0f172a; }
.srx-security p { font-size: 7.5px; color: #475569; }
.srx-result { flex: none; min-width: 92px; text-align: center; border: 1px solid #0f172a; border-radius: 4px; padding: 6px 10px; }
.srx-result p { font-size: 6.5px; font-weight: 600; letter-spacing: .12em; text-transform: uppercase; color: #64748b; }
.srx-result strong { display: block; margin-top: 2px; font-size: 12px; font-weight: 700; color: var(--sr-primary); }
`;
