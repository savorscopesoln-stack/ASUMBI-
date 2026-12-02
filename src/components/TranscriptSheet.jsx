import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { resolveFileUrl } from "../api";
import OfficialAuthorisation from "./OfficialAuthorisation";
import { Download, AlertTriangle } from "lucide-react";
import { useDashboardStyles, Button } from "./dashboard/DashboardKit";

/* =========================================================================
   TRANSCRIPT SHEET

   The full transcript drawn on screen the way the Student Report Card is
   drawn (pages/Student/StudentReport.jsx): a real A4 sheet in the school's
   report-theme colours — header band with both logos, student information
   with the passport photo, then the results — scaled to fit the screen.

   The Download button sits in the bar ABOVE the sheet. It does not capture this
   page: it asks the server for the official PDF (the same numbers, built by
   transcript.controller.js), so what is downloaded is exactly what is shown.

   `data` is the JSON from GET /auth/transcript-link/view (or
   /report-access/transcript-view):
     { filename, title, subtitle, branding, students: [{ student, exams, generalRemarks, cumulativeAverage, cumulativeResult }] }

   The sheet is hidden when printing on purpose — students download the PDF
   rather than print this page.

   Redesign: ONLY the screen around the sheet changed. The A4 sheet itself
   (header band, watermark, student information, result tables, cumulative
   line, key, Official Authorisation) is untouched, because it is the
   official document and mirrors both the Report Form and the PDF built by
   backend/utils/transcriptPdf.js.
     • the top bar was capped at 1100px (UI_RULES §2) — it now spans the
       page like the dashboard's page header (title 20/600, muted subtitle)
       with the kit primary "Download PDF" button (spinner while preparing);
     • the download error is the kit's alert (no hard-coded reds, no cap);
     • the sheet's heavy black drop shadow is now the dashboard's soft shadow;
     • the sheet is sized from the space actually available (screen width
       minus the page padding), so on phones it no longer pokes out past
       the right edge;
     • the sheet root carries data-no-export (UI_RULES §4) as well as the tables.
   Props (unchanged): data, onDownload, downloading, error.
========================================================================= */

const A4_WIDTH_PX = 794;
const A4_MIN_HEIGHT_PX = 1123;
const PAGE_PAD_PX = 24; // horizontal page padding — the sheet is scaled to fit inside it

const pct = (n) => Math.floor(Number(n) + 1e-9);

/* ---- colour helpers (same maths as StudentReport.jsx) ---- */
function hexToRgb(hex) {
  const h = String(hex || "#7f1d1d").replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const int = parseInt(full, 16) || 0x7f1d1d;
  return { r: (int >> 16) & 255, g: (int >> 8) & 255, b: int & 255 };
}
const lighten = (hex, amt) => {
  const { r, g, b } = hexToRgb(hex);
  const mix = (c) => Math.round(c + (255 - c) * amt);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
};
const withAlpha = (hex, alpha) => {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const getStyles = (theme) => {
  const primary = theme?.primary || "#7f1d1d";
  const onPrimary = theme?.onPrimary || "#ffffff";
  const zebra = theme?.zebra || "#f8fafc";
  const rule = theme?.rule || "#b45309";
  return {
    primary, onPrimary, zebra, rule,
    /* screen chrome */
    page: { background: "var(--bg, #f8fafc)", minHeight: "100vh", width: "100%", padding: `20px ${PAGE_PAD_PX}px 40px`, color: "var(--text, #0f172a)", boxSizing: "border-box", fontFamily: "'Inter', 'Segoe UI', sans-serif" },
    topBar: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20, flexWrap: "wrap", gap: 12 },
    portalTitle: { margin: 0, fontSize: 20, fontWeight: 600, letterSpacing: "-0.015em", color: "var(--text, #0f172a)" },
    portalSub: { margin: "4px 0 0", fontSize: 13.5, color: "var(--text-secondary, #475569)" },
    stage: { display: "flex", flexDirection: "column", alignItems: "center", gap: 22, padding: "4px 0 16px" },
    /* the A4 sheet */
    sheet: { width: A4_WIDTH_PX, minHeight: A4_MIN_HEIGHT_PX, flexShrink: 0, display: "flex", flexDirection: "column", background: "#ffffff", color: "#0f172a", borderRadius: 3, boxSizing: "border-box", boxShadow: "0 1px 2px rgba(16,24,40,0.06), 0 12px 32px rgba(16,24,40,0.12)", border: "1px solid #e5e0d8", position: "relative", overflow: "hidden", paddingBottom: 18 },
    pantograph: { position: "absolute", inset: 0, display: "flex", flexWrap: "wrap", alignContent: "space-around", justifyContent: "space-around", padding: "40px 20px", pointerEvents: "none", userSelect: "none", zIndex: 0, opacity: 0.045 },
    pantographItem: { fontSize: 20, fontWeight: 800, color: primary, transform: "rotate(-28deg)", whiteSpace: "nowrap", letterSpacing: "0.08em" },
    headerBand: { position: "relative", zIndex: 1 },
    headerInner: { display: "flex", alignItems: "center", gap: 14, padding: "2mm 3mm 2px", background: primary },
    headerFoot: { height: 3, background: rule },
    crest: { width: 66, height: 66, minWidth: 66, borderRadius: "50%", background: "rgba(255,255,255,0.14)", border: "2px solid rgba(255,255,255,0.4)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" },
    tagline: { margin: "0 0 2px", fontSize: 9.5, letterSpacing: "0.1em", color: lighten(primary, 0.68), fontWeight: 600, textTransform: "uppercase" },
    schoolName: { margin: "0 0 3px", fontSize: 18, fontWeight: 800, color: onPrimary, letterSpacing: "0.015em", lineHeight: 1.15, fontFamily: "'Playfair Display', 'Georgia', serif" },
    address: { margin: "0 0 8px", fontSize: 10.5, color: lighten(primary, 0.55) },
    titleBox: { background: "rgba(0,0,0,0.22)", border: "1px solid rgba(255,255,255,0.14)", borderRadius: 6, padding: "6px 12px" },
    title: { margin: 0, fontSize: 11.5, fontWeight: 800, color: onPrimary, letterSpacing: "0.05em", textTransform: "uppercase" },
    subtitle: { margin: "2px 0 0", fontSize: 11, color: onPrimary, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em" },
    section: { position: "relative", zIndex: 1, padding: "0 12mm 8px", marginTop: 1 },
    labelBar: { paddingLeft: 9, marginBottom: 8 },
    label: { fontSize: 9.5, fontWeight: 800, letterSpacing: "0.12em", color: primary, textTransform: "uppercase" },
    intro: { margin: "10px 0 12px", fontSize: 10.5, lineHeight: 1.55, color: "#334155" },
    infoGrid: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", rowGap: 7, columnGap: 16, paddingBottom: 8, borderBottom: "1px solid #e2e8f0" },
    infoItem: { fontSize: 10.5 },
    infoLabel: { fontWeight: 700, color: "#64748b", fontSize: 9, textTransform: "uppercase", letterSpacing: "0.05em" },
    infoValue: { fontWeight: 600, color: "#0f172a" },
    table: { width: "100%", borderCollapse: "collapse", tableLayout: "fixed" },
    theadRow: { background: primary },
    th: { padding: "7px 8px", fontSize: 9.5, fontWeight: 700, color: withAlpha(onPrimary, 0.85), textTransform: "uppercase", letterSpacing: "0.08em", textAlign: "center", borderBottom: "2px solid rgba(0,0,0,0.18)" },
    td: { padding: "6px 10px", borderBottom: "1px solid #f1f5f9", color: "#334155", fontSize: 10.5, textAlign: "center", verticalAlign: "middle" },
    crnm: { background: "#fee2e2", color: "#991b1b", padding: "2px 8px", borderRadius: 10, fontWeight: 700, fontSize: 9 },
    totalRow: { background: zebra, fontWeight: 800, color: "#0f172a" },
    averageRow: { background: primary, color: onPrimary, fontWeight: 800 },
    cumulative: { background: zebra, color: primary, fontWeight: 800, fontSize: 11, padding: "9px 12px", borderRadius: 6 },
    key: { margin: "2px 0 0", fontSize: 9, fontWeight: 700, color: "#64748b" },
    generated: { position: "relative", zIndex: 1, margin: "4px 12mm 0", fontSize: 8.5, color: "#94a3b8", textAlign: "right" },
  };
};

const InfoItem = ({ label, value, styles }) => (
  <div style={styles.infoItem}>
    <span style={styles.infoLabel}>{label}:</span>{" "}
    <span style={styles.infoValue}>{value === null || value === undefined || value === "" ? "—" : value}</span>
  </div>
);

/* One student's whole transcript on one (or, with many exams, a taller) A4 sheet. */
function Sheet({ page, data, styles }) {
  const b = data.branding || {};
  const logoSrc = resolveFileUrl(b.logoUrl);
  const govLogoSrc = resolveFileUrl(b.governmentLogoUrl);
  const photoSrc = resolveFileUrl(page.student.photoUrl);
  const contactLine = [b.address, b.phone && `Tel: ${b.phone}`, b.email, b.website].filter(Boolean).join(" | ");
  const st = page.student;

  return (
    <>
      {/* tiled watermark, same as the report card */}
      <div style={styles.pantograph} aria-hidden="true">
        {Array.from({ length: 24 }).map((_, i) => (
          <span key={i} style={styles.pantographItem}>{b.schoolName ? b.schoolName.toUpperCase() : "OFFICIAL COPY"}</span>
        ))}
      </div>

      {/* ── HEADER BAND ── */}
      <div style={styles.headerBand}>
        <div style={styles.headerInner}>
          <div style={styles.crest}>
            {logoSrc && <img src={logoSrc} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain", borderRadius: "50%" }} onError={(e) => { e.currentTarget.style.display = "none"; }} />}
          </div>
          <div style={{ flex: 1, textAlign: "center" }}>
            {b.motto && <p style={styles.tagline}>{b.motto}</p>}
            <h1 style={styles.schoolName}>{b.schoolName || "—"}</h1>
            <p style={styles.address}>{contactLine || "—"}</p>
            <div style={styles.titleBox}>
              <p style={styles.title}>Student Academic Transcript</p>
              <p style={styles.subtitle}>{data.title}</p>
            </div>
          </div>
          {/* the government logo balances the school logo; an empty spacer keeps the text centred when there is none */}
          {govLogoSrc ? (
            <div style={styles.crest}>
              <img src={govLogoSrc} alt="" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain", borderRadius: "50%" }} onError={(e) => { e.currentTarget.style.display = "none"; }} />
            </div>
          ) : <div style={{ width: 66, minWidth: 66 }} aria-hidden="true" />}
        </div>
        <div style={styles.headerFoot} />
      </div>

      {/* ── CONFIRMATION + STUDENT INFORMATION ── */}
      <div style={styles.section}>
        <p style={styles.intro}>This is to confirm that the student named below sat for {data.title} and attained the results shown below.</p>
        <div style={styles.labelBar}><span style={styles.label}>Student Information</span></div>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 16 }}>
          {photoSrc && (
            <img
              src={photoSrc}
              alt={st.name ? `${st.name} — photo` : "Student photo"}
              crossOrigin="anonymous"
              style={{ width: 78, height: 98, objectFit: "cover", flexShrink: 0, border: "1px solid #94a3b8", borderRadius: 4, background: "#f1f5f9" }}
              onError={(e) => { e.currentTarget.style.display = "none"; }}
            />
          )}
          <div style={{ ...styles.infoGrid, flex: 1 }}>
            <InfoItem label="Student Name" value={st.name} styles={styles} />
            <InfoItem label="Gender" value={st.gender} styles={styles} />
            <InfoItem label="Email" value={st.email} styles={styles} />
            <InfoItem label="Assessment No." value={st.username || st.assessmentNumber} styles={styles} />
            <InfoItem label="Class" value={st.studentClass} styles={styles} />
            <InfoItem label="Year of Study" value={st.yearOfStudy || null} styles={styles} />
          </div>
        </div>
      </div>

      {/* ── ONE RESULTS TABLE PER EXAM ── */}
      {page.exams.map((exam, ei) => {
        const examLabel = [exam.examName, exam.term, exam.academic_year].filter(Boolean).join(" — ");
        return (
          <div style={styles.section} key={ei}>
            <div style={styles.labelBar}><span style={styles.label}>{examLabel || "Academic Performance"}</span></div>
            <table style={styles.table} data-no-export>
              <colgroup><col style={{ width: "44%" }} /><col style={{ width: "16%" }} /><col style={{ width: "20%" }} /><col style={{ width: "20%" }} /></colgroup>
              <thead>
                <tr style={styles.theadRow}>
                  <th style={{ ...styles.th, textAlign: "left" }}>Subject</th>
                  <th style={styles.th}>Marks %</th>
                  <th style={styles.th}>Points</th>
                  <th style={styles.th}>Description</th>
                </tr>
              </thead>
              <tbody>
                {exam.subjects.map((s, i) => {
                  const name = String(s.subjectName || "-").replace(/\s+/g, " ").trim();
                  const shown = s.optional && !/\(\s*optional\s*\)/i.test(name) ? `${name} (Optional)` : name;
                  const hasScore = s.percentage != null && !Number.isNaN(Number(s.percentage));
                  const bg = i % 2 === 1 ? { background: styles.zebra } : null;
                  return (
                    <tr key={i} style={bg}>
                      <td style={{ ...styles.td, textAlign: "left", fontWeight: 600, color: "#0f172a" }}>{shown}</td>
                      <td style={{ ...styles.td, fontWeight: 700 }}>{s.absent ? "AB" : hasScore ? `${pct(s.percentage)}%` : "—"}</td>
                      <td style={styles.td}>{s.absent ? "ABSENT" : (s.points || "—")}</td>
                      <td style={styles.td}>{s.absent ? <span style={styles.crnm}>CRNM</span> : (s.result || "—")}</td>
                    </tr>
                  );
                })}
                {exam.totalMarks != null && (
                  <tr style={styles.totalRow}>
                    <td style={{ ...styles.td, textAlign: "left", color: "inherit", fontWeight: 800 }}>TOTAL MARKS</td>
                    <td style={{ ...styles.td, color: "inherit", fontWeight: 800 }}>{pct(exam.totalMarks)}{exam.totalPossible ? ` / ${exam.totalPossible}` : ""}</td>
                    <td style={styles.td} /><td style={styles.td} />
                  </tr>
                )}
                <tr style={styles.averageRow}>
                  <td style={{ ...styles.td, textAlign: "left", color: "inherit", fontWeight: 800, borderBottom: "none" }}>EXAM AVERAGE</td>
                  <td style={{ ...styles.td, color: "inherit", fontWeight: 800, borderBottom: "none" }}>
                    {exam.average != null ? `${pct(exam.average)}%` : (exam.subjects.some((x) => x.absent) ? "AB" : "—")}
                  </td>
                  <td colSpan={2} style={{ ...styles.td, color: "inherit", fontWeight: 800, borderBottom: "none" }}>{exam.overallResult || "—"}</td>
                </tr>
              </tbody>
            </table>
            {exam.aggregatePoints != null && (
              <p style={{ margin: "6px 0 0", textAlign: "right", fontSize: 10, fontWeight: 700, color: "#475569" }}>Aggregate Points: {exam.aggregatePoints}</p>
            )}
          </div>
        );
      })}

      {/* ── CUMULATIVE (only meaningful across more than one exam) ── */}
      {page.exams.length > 1 && (
        <div style={styles.section}>
          <div style={styles.cumulative}>
            Cumulative Average across {page.exams.length} exams: {page.cumulativeAverage != null ? `${pct(page.cumulativeAverage)}%` : "—"} ({page.cumulativeResult || "—"})
          </div>
        </div>
      )}

      <div style={{ ...styles.section, paddingBottom: 6 }}>
        <p style={styles.key}>Key: CRNM = Course Requirement Not Met; AB = Absent.</p>
      </div>

      {/* ── OFFICIAL AUTHORISATION: general remarks + the signatories' signatures and stamps ── */}
      <div style={{ ...styles.section, marginTop: "auto" }}>
        <OfficialAuthorisation
          primary={styles.primary}
          generalRemarks={page.generalRemarks || "No remarks."}
          signatories={b.signatories || []}
          signatory={b.fallbackApprover}
          schoolStampUrl={b.stampUrl}
        />
      </div>
      <p style={styles.generated}>Generated: {new Date().toLocaleString()}</p>
    </>
  );
}

/* The sheet is laid out at true A4 width and scaled down for small screens. A transcript with many exams is
   taller than one A4 page, so the scaled box follows the sheet's real height instead of a fixed A4 height. */
function ScaledSheet({ scale, styles, children }) {
  const ref = useRef(null);
  const [height, setHeight] = useState(A4_MIN_HEIGHT_PX);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => setHeight(el.offsetHeight || A4_MIN_HEIGHT_PX);
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="ts-scale-box" style={{ width: A4_WIDTH_PX * scale, height: height * scale, position: "relative" }}>
      <div ref={ref} className="ts-sheet" data-no-export style={{ ...styles.sheet, transform: `scale(${scale})`, transformOrigin: "top left", position: "absolute", top: 0, left: 0 }}>
        {children}
      </div>
    </div>
  );
}

export default function TranscriptSheet({ data, onDownload, downloading = false, error = "" }) {
  useDashboardStyles();
  const styles = useMemo(() => getStyles(data?.branding?.theme), [data]);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const compute = () => {
      const pad = window.innerWidth < 600 ? 16 : PAGE_PAD_PX;
      setScale(Math.max(Math.min((window.innerWidth - pad * 2 - 2) / A4_WIDTH_PX, 1.15), 0.28));
    };
    compute();
    window.addEventListener("resize", compute);
    return () => window.removeEventListener("resize", compute);
  }, []);

  if (!data || !Array.isArray(data.students) || !data.students.length) return null;

  return (
    <div className="ts-root" style={styles.page}>
      <style>{`
        .ts-sheet, .ts-sheet * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        @media (max-width: 860px) { .ts-stage { align-items: flex-start !important; } }
        @media (max-width: 599px) { .ts-root { padding-left: 16px !important; padding-right: 16px !important; } }
        @media print { .ts-root { display: none !important; } }
      `}</style>

      {/* ── TOP BAR: the download button lives here, above the transcript ── */}
      <div style={styles.topBar}>
        <div>
          <h2 style={styles.portalTitle}>Student Academic Transcript</h2>
          <p style={styles.portalSub}>Official examination results — review, then download the PDF</p>
        </div>
        <Button variant="primary" Icon={Download} loading={downloading} disabled={downloading} onClick={onDownload}>
          {downloading ? "Preparing PDF…" : "Download PDF"}
        </Button>
      </div>
      {error && <div className="dc-alert" role="alert"><AlertTriangle size={16} /><span>{error}</span></div>}

      {/* ── THE TRANSCRIPT ── */}
      <div className="ts-stage" style={styles.stage}>
        {data.students.map((page, i) => (
          <ScaledSheet key={i} scale={scale} styles={styles}>
            <Sheet page={page} data={data} styles={styles} />
          </ScaledSheet>
        ))}
      </div>
    </div>
  );
}
