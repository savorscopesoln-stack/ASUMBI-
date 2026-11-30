import React, { useEffect, useMemo, useRef, useState } from "react";
import API from "../api";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { Presentation, Download, Users, TrendingUp, Award, CheckCircle2, AlertTriangle } from "lucide-react";
import { Screen, PageHeader, Panel, Button, MetricStrip, Badge, Skeleton } from "../components/dashboard/DashboardKit";

/* ================= GRADE ================= */
const getKnecGrade = (score) => {
  if (score >= 80) return { grade: 1, label: "Distinction" };
  if (score >= 75) return { grade: 2, label: "Distinction" };
  if (score >= 70) return { grade: 3, label: "Credit" };
  if (score >= 60) return { grade: 4, label: "Credit" };
  if (score >= 50) return { grade: 5, label: "Pass" };
  if (score >= 40) return { grade: 6, label: "Pass" };
  return { grade: 7, label: "Fail" };
};
const GRADE_TONE = { Distinction: "success", Credit: "info", Pass: undefined, Fail: "danger" };

export default function TeacherPortal() {
  const [students, setStudents] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [marks, setMarks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [downloading, setDownloading] = useState(false);

  const [selectedClass, setSelectedClass] = useState("A");

  const reportRef = useRef();

  /* ================= LOAD ================= */
  useEffect(() => {
    (async () => {
      try {
        const [s, sub, m] = await Promise.all([
          API.get("/students"),
          API.get("/subjects"),
          API.get("/marks"),
        ]);

        setStudents(s.data || []);
        setSubjects(sub.data || []);
        setMarks(m.data || []);
      } catch (err) {
        setLoadError(err?.response?.data?.message || "Could not load class results.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  /* ================= FILTER CLASS ================= */
  const classStudents = useMemo(() => {
    return students.filter((s) => s.studentClass === selectedClass);
  }, [students, selectedClass]);

  /* ================= COMPUTE RESULTS ================= */
  const results = useMemo(() => {
    return classStudents.map((student) => {
      let total = 0;

      subjects.forEach((sub) => {
        const found = marks.find(
          (m) => m.studentId === student.id && m.subjectId === sub.id
        );
        total += found ? Number(found.score) : 0;
      });

      const avg = Math.round(total / (subjects.length || 1));

      return {
        ...student,
        avg,
        grade: getKnecGrade(avg),
      };
    }).sort((a, b) => b.avg - a.avg);
  }, [classStudents, subjects, marks]);

  const classAvg = results.length ? Math.round(results.reduce((t, r) => t + r.avg, 0) / results.length) : 0;
  const passed = results.filter((r) => r.grade.label !== "Fail").length;

  /* ================= PDF EXPORT ================= */
  const downloadPDF = async () => {
    setDownloading(true);
    try {
      const canvas = await html2canvas(reportRef.current, { scale: 2 });
      const img = canvas.toDataURL("image/png");

      const pdf = new jsPDF("p", "mm", "a4");
      pdf.addImage(img, "PNG", 0, 0, 210, 297);
      pdf.save(`CLASS_${selectedClass}_REPORT.pdf`);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Screen>
      <PageHeader
        title="Class performance"
        Icon={Presentation}
        desc="Average and grade for every student in a class, ranked."
        actions={
          <>
            <select className="dc-select" value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)} aria-label="Class" style={{ width: 140 }}>
              <option value="A">Class A</option>
              <option value="B">Class B</option>
              <option value="C">Class C</option>
            </select>
            <Button variant="primary" Icon={Download} loading={downloading} disabled={downloading || !results.length} onClick={downloadPDF}>
              Download class report
            </Button>
          </>
        }
      />

      {loadError && (
        <div className="dc-alert" role="alert"><AlertTriangle size={16} /><span>{loadError}</span></div>
      )}

      <MetricStrip
        loading={loading}
        items={[
          { label: "Students", value: results.length, Icon: Users, foot: `Class ${selectedClass}` },
          { label: "Class average", value: `${classAvg}%`, Icon: TrendingUp, foot: `Across ${subjects.length} subject${subjects.length === 1 ? "" : "s"}` },
          { label: "Top average", value: results[0] ? `${results[0].avg}%` : "—", Icon: Award, foot: results[0]?.name || "No results yet" },
          { label: "Passed", value: passed, Icon: CheckCircle2, foot: results.length ? `${Math.round((passed / results.length) * 100)}% of the class` : "—" },
        ]}
      />

      <Panel title="Report preview" desc="This is the page that goes into the PDF." delay={1}>
        <div style={paper}>
        {loading ? (
          <Skeleton h={320} />
        ) : (
          /* Printable document — white A4 sheet, kept out of table export. */
          <div ref={reportRef} data-no-export style={sheet.card}>
            <div style={sheet.school}>ASUMBI TTC</div>
            <div style={sheet.sub}>Class {selectedClass} performance</div>

            <table style={sheet.table}>
              <thead>
                <tr>
                  <th style={{ ...sheet.th, width: 36 }}>#</th>
                  <th style={sheet.th}>Name</th>
                  <th style={sheet.th}>Admission</th>
                  <th style={{ ...sheet.th, textAlign: "right" }}>Average</th>
                  <th style={sheet.th}>Grade</th>
                </tr>
              </thead>

              <tbody>
                {results.map((s, i) => (
                  <tr key={s.id}>
                    <td style={sheet.td}>{i + 1}</td>
                    <td style={sheet.td}>{s.name}</td>
                    <td style={sheet.td}>{s.admissionNo}</td>
                    <td style={{ ...sheet.td, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{s.avg}</td>
                    <td style={sheet.td}>
                      {s.grade.grade} ({s.grade.label})
                    </td>
                  </tr>
                ))}
                {!results.length && (
                  <tr><td colSpan={5} style={{ ...sheet.td, textAlign: "center", color: "#666", padding: 24 }}>No students in this class.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
        </div>
        {!loading && results.length > 0 && (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 14 }}>
            {["Distinction", "Credit", "Pass", "Fail"].map((l) => (
              <Badge key={l} tone={GRADE_TONE[l]}>{l}: {results.filter((r) => r.grade.label === l).length}</Badge>
            ))}
          </div>
        )}
      </Panel>
    </Screen>
  );
}

const paper = { background: "var(--hover)", borderRadius: "var(--radius-sm)", padding: 20, overflowX: "auto" };

/* Print sheet: neutral black on white so it reads the same on paper and on screen. */
const sheet = {
  card: { background: "#fff", color: "#111", padding: "18mm 16mm", width: "210mm", minHeight: "120mm", margin: "0 auto", boxShadow: "var(--shadow-sm)", boxSizing: "border-box", fontFamily: "Inter, system-ui, sans-serif" },
  school: { textAlign: "center", fontSize: 18, fontWeight: 600, letterSpacing: "0.02em" },
  sub: { textAlign: "center", fontSize: 13, color: "#444", margin: "4px 0 16px" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 12.5 },
  th: { textAlign: "left", padding: "7px 8px", borderBottom: "1px solid #999", fontWeight: 600, background: "#f2f2f2" },
  td: { padding: "6px 8px", borderBottom: "1px solid #ddd" },
};
