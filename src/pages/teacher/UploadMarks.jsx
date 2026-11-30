import React, { useEffect, useState } from "react";
import API from "../../api";
import * as XLSX from "xlsx";
import { PenSquare, ClipboardList, BookOpen, School, Upload, Save, FileSpreadsheet, CheckCircle2, AlertTriangle, Users } from "lucide-react";
import { Screen, PageHeader, Panel, Badge, Button, EmptyState, Toast } from "../../components/dashboard/DashboardKit";

const getGrade = (p) => {
  if (p >= 75) return { g: "Distinction", tone: "success" };
  if (p >= 60) return { g: "Credit", tone: "info" };
  if (p >= 40) return { g: "Pass", tone: "warning" };
  return { g: "Fail", tone: "danger" };
};

const UM_CSS = `
.um-steps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; margin-bottom: 20px; }
.um-step-n { width: 22px; height: 22px; border-radius: 50%; display: inline-grid; place-items: center; font-size: 11.5px; font-weight: 600; background: var(--hover); color: var(--text-secondary); border: 1px solid var(--border); flex: none; }
.um-step-n[data-done="true"] { background: var(--success-tint); color: var(--success); border-color: color-mix(in srgb, var(--success) 40%, transparent); }
.um-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.um-chip { height: 32px; padding: 0 12px; border-radius: 8px; border: 1px solid var(--border); background: var(--card); color: var(--text); font-family: inherit; font-size: 13px; font-weight: 500; line-height: 1; cursor: pointer; transition: border-color .15s ease, background-color .15s ease; }
.um-chip:hover { border-color: var(--border-strong); background: var(--hover); }
.um-chip[aria-pressed="true"] { border-color: var(--primary); background: var(--primary-tint); color: var(--primary); }
.um-chip small { color: var(--text-muted); font-weight: 400; margin-left: 4px; }
.um-drop { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 14px; margin-top: 16px; border: 1px dashed var(--border-strong); border-radius: var(--radius-sm); background: var(--hover); }
.um-drop p { margin: 0; font-size: 12.5px; color: var(--text-secondary); flex: 1; min-width: 220px; }
.um-drop code { font-size: 12px; padding: 1px 5px; border-radius: 5px; background: var(--card); border: 1px solid var(--border); }
.um-table th.dc-num, .um-table td.dc-num { text-align: right; }
.um-score { width: 96px; height: 32px; text-align: right; font-variant-numeric: tabular-nums; }
@media (max-width: 960px) { .um-steps { grid-template-columns: minmax(0, 1fr); } }
`;

function StepTitle({ n, done, children }) {
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><span className="um-step-n" data-done={done ? "true" : undefined}>{done ? <CheckCircle2 size={13} /> : n}</span>{children}</span>;
}

export default function MarksEntryUpload() {
  const [assessments, setAssessments] = useState([]);
  const [selected, setSelected] = useState(null);

  const [classes, setClasses] = useState([]);

  const [subjects, setSubjects] = useState([]);

  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSubject, setSelectedSubject] = useState(null);

  const [students, setStudents] = useState([]);
  const [marks, setMarks] = useState({});

  const [saving, setSaving] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState(null);
  const [toast, setToast] = useState(null);
  const notify = (msg, type = "success") => { setToast({ msg, type, id: Date.now() }); setTimeout(() => setToast(null), 3200); };

  /* ================= LOAD ================= */
  useEffect(() => {
    API.get("/assessments")
      .then((r) => setAssessments(Array.isArray(r.data) ? r.data : []))
      .catch(() => setAssessments([]));
  }, []);

  /* ================= SELECT ASSESSMENT ================= */
  const selectAssessment = async (a) => {
    setSelected(a);
    setSelectedClass("");
    setSelectedSubject(null);
    setStudents([]);
    setMarks({});
    setSubjects([]);

    try {
      const id = a.id;

      const [classRes, subjectRes] = await Promise.all([
        API.get(`/assessment-students/${id}`),
        API.get(`/assessments/${id}/subjects`),
      ]);

      const studentList = Array.isArray(classRes.data) ? classRes.data : [];
      const subjectList = Array.isArray(subjectRes.data) ? subjectRes.data : [];

      setStudents(studentList);
      setSubjects(subjectList);

      const uniqueClasses = [
        ...new Set(studentList.map((s) => s.studentClass)),
      ].map((c) => ({ studentClass: c }));

      setClasses(uniqueClasses);
    } catch (err) {
      console.error(err);
    }
  };

  /* ================= SUBJECT ================= */
  const selectSubject = (subject) => {
    setSelectedSubject(subject);
    setSelectedClass("");
    setStudents([]);
    setMarks({});
  };

  /* ================= CLASS ================= */
  const selectClass = async (cls) => {
    if (!selectedSubject) { notify("Select a subject first.", "error"); return; }

    setSelectedClass(cls);

    try {
      const [studentsRes, marksRes] = await Promise.all([
        API.get(`/assessment-students/${selected.id}`, {
          params: { classLevel: cls },
        }),
        API.get(`/marks/${selected.id}`, {
          params: { subjectId: selectedSubject.id },
        }),
      ]);

      const studentList = Array.isArray(studentsRes.data)
        ? studentsRes.data
        : [];

      const marksList = Array.isArray(marksRes.data) ? marksRes.data : [];

      setStudents(studentList);

      const map = {};
      studentList.forEach((s) => {
        const found = marksList.find(
          (m) => Number(m.studentId) === Number(s.id)
        );
        map[s.id] = found ? found.rawScore : "";
      });

      setMarks(map);
    } catch (err) {
      console.error(err);
    }
  };

  /* ================= CHANGE MARK ================= */
  const changeMark = (studentId, value) => {
    const safe = Number(value || 0);

    setMarks((prev) => ({
      ...prev,
      [studentId]: safe,
    }));
  };

  /* ================= SAVE ALL ================= */
  const saveAll = async () => {
    setSaving(true);

    try {
      await API.post("/marks/save", {
        assessmentId: selected.id,
        data: students.map((s) => ({
          studentId: s.id,
          subjectId: selectedSubject.id,
          rawScore: marks[s.id] || 0,
        })),
      });

      notify("Marks saved.");
    } catch (err) {
      console.error(err);
      notify("Marks could not be saved. Try again.", "error");
    } finally {
      setSaving(false);
    }
  };

  /* ================= UPLOAD EXCEL ================= */
  const handleUpload = async (file) => {
    if (!file) return;

    const reader = new FileReader();

    reader.onload = async (e) => {
      const data = new Uint8Array(e.target.result);
      const wb = XLSX.read(data, { type: "array" });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json(sheet);

      const payload = [];

      json.forEach((row) => {
        const studentId = row["ADM.NO"];
        if (!studentId) return;

        subjects.forEach((sub) => {
          payload.push({
            studentId: Number(studentId),
            subjectId: sub.id,
            rawScore: Number(row[sub.code] || 0),
          });
        });
      });

      try {
        setUploading(true);

        await API.post("/marks/save", {
          assessmentId: selected.id,
          data: payload,
        });

        setUploadMsg({ tone: "success", text: `Uploaded ${payload.length} marks from ${file.name}.` });
      } catch (err) {
        console.error(err);
        setUploadMsg({ tone: "danger", text: "The upload failed. Check the file and try again." });
      } finally {
        setUploading(false);
      }
    };

    reader.readAsArrayBuffer(file);
  };

  const fileInputId = "um-file";

  return (
    <Screen>
      <style>{UM_CSS}</style>
      <Toast toast={toast} />
      <PageHeader title="Marks entry" desc="Pick an assessment, subject and class, then type the marks or upload a spreadsheet." Icon={PenSquare} />

      <div className="um-steps">
        <Panel title={<StepTitle n={1} done={!!selected}>Assessment</StepTitle>} style={{ alignSelf: "start" }}>
          {assessments.length ? (
            <div className="um-chips">
              {assessments.map((a) => (
                <button key={a.id} type="button" className="um-chip" aria-pressed={selected?.id === a.id} onClick={() => selectAssessment(a)}>{a.name}</button>
              ))}
            </div>
          ) : <EmptyState Icon={ClipboardList} title="No assessments" hint="Assessments created by the admin appear here." />}
        </Panel>

        <Panel title={<StepTitle n={2} done={!!selectedSubject}>Subject</StepTitle>} style={{ alignSelf: "start" }}>
          {!selected ? (
            <p className="dc-muted" style={{ margin: 0, fontSize: 13 }}>Choose an assessment first.</p>
          ) : subjects.length === 0 ? (
            <EmptyState Icon={BookOpen} title="No subjects found" hint="This assessment has no subjects yet." />
          ) : (
            <div className="um-chips">
              {subjects.map((s) => (
                <button key={s.id} type="button" className="um-chip" aria-pressed={selectedSubject?.id === s.id} onClick={() => selectSubject(s)}>
                  {s.name}<small>{s.code}</small>
                </button>
              ))}
            </div>
          )}
        </Panel>

        <Panel title={<StepTitle n={3} done={!!selectedClass}>Class</StepTitle>} style={{ alignSelf: "start" }}>
          {!selected ? (
            <p className="dc-muted" style={{ margin: 0, fontSize: 13 }}>Choose an assessment first.</p>
          ) : (
            <div className="um-chips">
              {classes.map((c, i) => (
                <button key={i} type="button" className="um-chip" aria-pressed={selectedClass === c.studentClass} onClick={() => selectClass(c.studentClass)}>{c.studentClass}</button>
              ))}
            </div>
          )}
        </Panel>
      </div>

      {selected && (
        <Panel title="Upload a spreadsheet" desc="Saves marks for every subject in one go." Icon={FileSpreadsheet} style={{ marginBottom: 20 }}>
          <div className="um-drop" style={{ marginTop: 0 }}>
            <p>Use an Excel sheet with an <code>ADM.NO</code> column and one column per subject code{subjects.length ? <> (for example <code>{subjects[0].code}</code>)</> : null}.</p>
            <input id={fileInputId} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(e) => { handleUpload(e.target.files[0]); e.target.value = ""; }} />
            <Button Icon={Upload} loading={uploading} disabled={uploading} onClick={() => document.getElementById(fileInputId)?.click()}>
              {uploading ? "Uploading…" : "Choose file"}
            </Button>
          </div>
          {uploadMsg && (
            <div className="dc-inline" data-tone={uploadMsg.tone} role="status">
              {uploadMsg.tone === "success" ? <CheckCircle2 size={15} style={{ color: "var(--success)", flexShrink: 0 }} /> : <AlertTriangle size={15} style={{ color: "var(--destructive)", flexShrink: 0 }} />}
              <span className="dc-inline-text">{uploadMsg.text}</span>
            </div>
          )}
        </Panel>
      )}

      {students.length > 0 && selectedSubject && selectedClass ? (
        <Panel
          title={`Marks · ${selectedSubject?.name}`}
          desc={`${selectedClass} · ${students.length} students`}
          Icon={Users}
          actions={<Button variant="primary" Icon={Save} loading={saving} disabled={saving} onClick={saveAll}>{saving ? "Saving…" : "Save all"}</Button>}
        >
          <div className="dc-table-wrap">
            <table className="dc-table um-table" aria-label={`Marks for ${selectedSubject?.name}, ${selectedClass}`}>
              <thead>
                <tr><th>Student</th><th className="dc-num">Marks</th><th className="dc-num">%</th><th>Grade</th></tr>
              </thead>
              <tbody>
                {students.map((s) => {
                  const blank = marks[s.id] === undefined || marks[s.id] === "";
                  const raw = marks[s.id] || 0;
                  const grade = getGrade(raw);
                  return (
                    <tr key={s.id}>
                      <td>{s.name}</td>
                      <td className="dc-num">
                        <input
                          className="dc-input um-score"
                          inputMode="decimal"
                          aria-label={`Marks for ${s.name}`}
                          value={marks[s.id] || ""}
                          onChange={(e) => changeMark(s.id, e.target.value)}
                        />
                      </td>
                      <td className="dc-num">{blank ? <span className="dc-muted">—</span> : `${raw}%`}</td>
                      <td>{blank ? <span className="dc-muted">Not entered</span> : <Badge tone={grade.tone}>{grade.g}</Badge>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : selected ? (
        <Panel><EmptyState Icon={School} title="Pick a subject and class" hint="The class list with mark boxes appears here." /></Panel>
      ) : null}
    </Screen>
  );
}
