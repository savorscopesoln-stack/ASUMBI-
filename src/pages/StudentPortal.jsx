import React, { useEffect, useMemo, useRef, useState } from "react";
import API from "../api";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { GraduationCap, Search, Download, TrendingUp, Award, Trophy, UtensilsCrossed, AlertTriangle } from "lucide-react";
import { Screen, PageHeader, Panel, Button, MetricStrip, Badge, EmptyState } from "../components/dashboard/DashboardKit";

/* ================= KNEC GRADE SYSTEM ================= */
const getKnecGrade = (score) => {
  if (score >= 80) return { grade: 1, label: "Distinction" };
  if (score >= 75) return { grade: 2, label: "Distinction" };
  if (score >= 70) return { grade: 3, label: "Credit" };
  if (score >= 60) return { grade: 4, label: "Credit" };
  if (score >= 50) return { grade: 5, label: "Pass" };
  if (score >= 40) return { grade: 6, label: "Pass" };
  return { grade: 7, label: "Fail" };
};

const getOverallResult = (avg) => {
  if (avg >= 75) return "PASS WITH DISTINCTION";
  if (avg >= 60) return "PASS WITH CREDIT";
  if (avg >= 40) return "PASS";
  return "CRNM";
};

export default function StudentPortal() {
  const [admissionNo, setAdmissionNo] = useState("");
  const [student, setStudent] = useState(null);
  const [marks, setMarks] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [allMarks, setAllMarks] = useState([]);
  const [searching, setSearching] = useState(false);
  const [notFound, setNotFound] = useState("");
  const [downloading, setDownloading] = useState(false);

  // Meal card
  const [meal, setMeal] = useState(null);

  const reportRef = useRef();

  /* ================= LOAD DATA ================= */
  useEffect(() => {
    (async () => {
      const [sub, m] = await Promise.all([
        API.get("/subjects"),
        API.get("/marks"),
      ]);

      setSubjects(sub.data || []);
      setAllMarks(m.data || []);
    })();
  }, []);

  /* ================= SEARCH STUDENT ================= */
  const findStudent = async (e) => {
    e?.preventDefault();
    if (!admissionNo.trim()) return;
    setSearching(true);
    setNotFound("");
    try {
      const res = await API.get("/students");

      const found = res.data.find(
        (s) => s.admissionNo === admissionNo
      );

      if (!found) {
        setStudent(null);
        setNotFound(`No student with admission number ${admissionNo}.`);
        return;
      }

      setStudent(found);

      const studentMarks = allMarks.filter(
        (m) => m.studentId === found.id
      );

      setMarks(studentMarks);

      // Meal card
      try {
        const mealRes = await API.get("/students-with-meals");
        const mealData = mealRes.data.find(
          (m) => m.admissionNo === found.admissionNo
        );

        setMeal(mealData || null);
      } catch (err) {
        console.log(err);
      }
    } finally {
      setSearching(false);
    }
  };

  /* ================= COMPUTE RESULT ================= */
  const result = useMemo(() => {
    if (!student) return null;

    let total = 0;
    let count = subjects.length;

    const subjectScores = {};

    subjects.forEach((sub) => {
      const found = marks.find((m) => m.subjectId === sub.id);
      const score = found ? Number(found.score) : 0;

      subjectScores[sub.id] = score;
      total += score;
    });

    const avg = Math.round(total / (count || 1));

    return {
      subjectScores,
      avg,
      grade: getKnecGrade(avg),
      result: getOverallResult(avg),
    };
  }, [student, marks, subjects]);

  /* ================= CLASS POSITION ================= */
  const classPosition = useMemo(() => {
    if (!student) return null;

    const grouped = {};

    allMarks.forEach((m) => {
      const s = m.studentId;
      if (!grouped[s]) grouped[s] = [];
      grouped[s].push(m);
    });

    const averages = Object.keys(grouped).map((sid) => {
      let total = 0;
      let count = subjects.length;

      subjects.forEach((sub) => {
        const found = grouped[sid].find(
          (m) => m.subjectId === sub.id
        );
        total += found ? Number(found.score) : 0;
      });

      return {
        studentId: sid,
        avg: total / (count || 1),
      };
    });

    averages.sort((a, b) => b.avg - a.avg);

    const pos =
      averages.findIndex((a) => a.studentId === student.id) + 1;

    return pos;
  }, [student, allMarks, subjects]);

  /* ================= PDF EXPORT ================= */
  const downloadPDF = async () => {
    setDownloading(true);
    try {
      const canvas = await html2canvas(reportRef.current, {
        scale: 2,
      });

      const img = canvas.toDataURL("image/png");

      const pdf = new jsPDF("p", "mm", "a4");
      pdf.addImage(img, "PNG", 0, 0, 210, 297);
      pdf.save(`${student.name}_RESULT.pdf`);
    } finally {
      setDownloading(false);
    }
  };

  const mealActive = !!meal?.isActive;
  const mealRemaining = mealActive ? meal.mealsAllocated - meal.mealsUsed : 0;

  return (
    <Screen>
      <PageHeader
        title="Student results"
        Icon={GraduationCap}
        desc="Look up a student's report by admission number."
        actions={student && result ? (
          <Button variant="primary" Icon={Download} loading={downloading} disabled={downloading} onClick={downloadPDF}>Download report</Button>
        ) : null}
      />

      <Panel delay={0} style={{ marginBottom: 20 }}>
        <form onSubmit={findStudent} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end" }}>
          <label className="dc-field" style={{ flex: "1 1 280px" }}>
            <span className="dc-field-label">Admission number</span>
            <div className="dc-input-wrap">
              <Search size={15} />
              <input className="dc-input dc-num" placeholder="e.g. KSM/2024/0141" value={admissionNo} onChange={(e) => setAdmissionNo(e.target.value)} />
            </div>
          </label>
          <Button type="submit" variant="primary" Icon={Search} loading={searching} disabled={searching || !admissionNo.trim()}>View results</Button>
        </form>
        {notFound && (
          <div className="dc-inline" data-tone="warning" role="status" style={{ marginTop: 14 }}>
            <AlertTriangle size={16} color="var(--warning)" /><span>{notFound}</span>
          </div>
        )}
      </Panel>

      {!student && !notFound && (
        <div className="dc-panel" style={{ padding: 8 }}>
          <EmptyState Icon={GraduationCap} title="No student selected" hint="Enter an admission number to see the report." />
        </div>
      )}

      {student && result && (
        <>
          <MetricStrip
            delay={1}
            items={[
              { label: "Average", value: result.avg, Icon: TrendingUp, foot: `${subjects.length} subjects` },
              { label: "Grade", value: result.grade.grade, Icon: Award, foot: result.grade.label },
              { label: "Class position", value: classPosition || "—", Icon: Trophy, foot: student.studentClass ? `Class ${student.studentClass}` : "" },
              { label: "Meals remaining", value: mealRemaining, Icon: UtensilsCrossed, foot: mealActive ? `${meal.mealsUsed} of ${meal.mealsAllocated} used` : "Meal card suspended" },
            ]}
          />

          <Panel title="Report" desc="This is the page that goes into the PDF." delay={2}>
            <div style={paper}>
            {/* Printable document — white A4 sheet, kept out of table export. */}
            <div ref={reportRef} data-no-export style={sheet.card}>
              <div style={sheet.school}>ASUMBI TTC</div>
              <div style={sheet.sub}>Student performance report</div>

              <div style={sheet.info}>
                {[["Name", student.name], ["Admission", student.admissionNo], ["Class", student.studentClass], ["Class position", classPosition]].map(([k, v]) => (
                  <div key={k}><span style={{ color: "#555" }}>{k}: </span><span style={{ fontWeight: 600 }}>{v}</span></div>
                ))}
              </div>

              <div style={sheet.box}>
                <div style={{ fontWeight: 600, marginBottom: 6 }}>Meal status</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
                  <div>Used: <b>{mealActive ? meal.mealsUsed : 0}</b></div>
                  <div>Allocated: <b>{mealActive ? meal.mealsAllocated : 0}</b></div>
                  <div>Remaining: <b>{mealRemaining}</b></div>
                  <div>Status: <b>{mealActive ? "Active" : "Suspended"}</b></div>
                </div>
              </div>

              <table style={sheet.table}>
                <thead>
                  <tr>
                    <th style={sheet.th}>Subject</th>
                    <th style={{ ...sheet.th, textAlign: "right" }}>Score</th>
                    <th style={sheet.th}>Grade</th>
                  </tr>
                </thead>

                <tbody>
                  {subjects.map((sub) => {
                    const score = result.subjectScores[sub.id] || 0;
                    const g = getKnecGrade(score);

                    return (
                      <tr key={sub.id}>
                        <td style={sheet.td}>{sub.name}</td>
                        <td style={{ ...sheet.td, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{score}</td>
                        <td style={sheet.td}>
                          {g.grade} ({g.label})
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div style={{ ...sheet.box, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginTop: 12 }}>
                <div>Average: <b>{result.avg}</b></div>
                <div>Grade: <b>{result.grade.grade}</b></div>
                <div>Result: <b>{result.result}</b></div>
              </div>
            </div>
            </div>

            <div style={{ display: "flex", gap: 6, marginTop: 14 }}>
              <Badge tone={mealActive ? "success" : "danger"}>Meal card {mealActive ? "active" : "suspended"}</Badge>
              <Badge tone={result.grade.label === "Fail" ? "danger" : "success"}>{result.result.toLowerCase().replace(/^./, (c) => c.toUpperCase())}</Badge>
            </div>
          </Panel>
        </>
      )}
    </Screen>
  );
}

const paper = { background: "var(--hover)", borderRadius: "var(--radius-sm)", padding: 20, overflowX: "auto" };

/* Print sheet: neutral black on white. */
const sheet = {
  card: { background: "#fff", color: "#111", padding: "18mm 16mm", width: "210mm", margin: "0 auto", boxShadow: "var(--shadow-sm)", boxSizing: "border-box", fontFamily: "Inter, system-ui, sans-serif", fontSize: 12.5 },
  school: { textAlign: "center", fontSize: 18, fontWeight: 600, letterSpacing: "0.02em" },
  sub: { textAlign: "center", fontSize: 13, color: "#444", margin: "4px 0 16px" },
  info: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px 16px", marginBottom: 12 },
  box: { border: "1px solid #ccc", padding: "8px 10px", marginBottom: 12, borderRadius: 4 },
  table: { width: "100%", borderCollapse: "collapse" },
  th: { textAlign: "left", padding: "7px 8px", borderBottom: "1px solid #999", fontWeight: 600, background: "#f2f2f2" },
  td: { padding: "6px 8px", borderBottom: "1px solid #ddd" },
};
