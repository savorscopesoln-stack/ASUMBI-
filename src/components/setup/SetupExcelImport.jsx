import React, { useRef, useState } from "react";
import { FileSpreadsheet, Download, Upload, CheckCircle2, AlertTriangle, KeyRound, RotateCcw } from "lucide-react";
import API from "../../api";
import { Panel, Button, Badge, ProgressBar } from "../dashboard/DashboardKit";
import { saveBlob } from "../../utils/serverPdf";
import { suggestedClasses, suggestedSubjects, yearFromClass } from "../../config/setupSuggestions";
import {
  TEMPLATE_FILE, SIGNIN_FILE, MAX_FILE_BYTES, buildTemplate, parseWorkbook, summarize, makeBatches, buildSignInList, workbookBlob,
} from "../../utils/setupTemplate";

/* =========================================================
   FILL THE SETUP IN EXCEL (update 64) — shown in the school setup (pages/SchoolSetup.jsx),
   steps Classes, Subjects, First teacher and First learner.

     Download template -> fill it in -> Upload filled template -> check screen (counts + rows to fix)
     -> Add them to my school (batches to POST /api/school-setup/import, progress bar)
     -> results + the sign-in list (usernames and one-time passwords, Excel). The list downloads by
        itself once and can be downloaded again until the page is left; passwords are never shown again.

   The file is read here in the browser (utils/setupTemplate.js); xlsx loads only when needed.
========================================================= */
const loadXlsx = () => import("xlsx");
const errText = (e, fb) => e?.response?.data?.message || (e?.message && !/status code/i.test(e.message) ? e.message : fb);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const box = { border: "1px solid var(--border)", borderRadius: 12, padding: 14, background: "var(--surface, transparent)" };

export default function SetupExcelImport({ st, type, show = true, onImported }) {
  const fileRef = useRef(null);
  const [phase, setPhase] = useState("idle"); // idle | checked | importing | done
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");
  const [parsed, setParsed] = useState(null);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [result, setResult] = useState(null);

  if (!show && phase !== "done") return null;

  const schoolName = st?.details?.schoolName || "";
  const haveClasses = (st?.classes || []).map((c) => c.name);
  const haveSubjects = (st?.subjects || []).map((c) => c.name);

  const downloadTemplate = async () => {
    setBusy("t"); setError("");
    try {
      const XLSX = await loadXlsx();
      const wb = buildTemplate(XLSX, {
        schoolName,
        classes: haveClasses.length ? haveClasses : suggestedClasses(type),
        subjects: haveSubjects.length ? haveSubjects : suggestedSubjects(type),
      });
      saveBlob(workbookBlob(XLSX, wb), TEMPLATE_FILE);
    } catch (e) { setError(errText(e, "Could not make the template. Try again.")); }
    setBusy("");
  };

  const pickFile = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    setError(""); setResult(null);
    if (!/\.(xlsx|xls|csv)$/i.test(f.name)) { setError("Choose an Excel file (.xlsx or .xls)."); return; }
    if (f.size > MAX_FILE_BYTES) { setError("That file is bigger than 5 MB. Use the Doravo template."); return; }
    setBusy("f");
    try {
      const XLSX = await loadXlsx();
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array" });
      const p = parseWorkbook(XLSX, wb, { yearFromClass });
      const found = Object.values(p.sheetsFound).some(Boolean);
      if (!found) { setError("This file has no Subjects, Classes, Teachers or Learners sheet. Download the template and fill that in."); setBusy(""); return; }
      const s = summarize(p, { classes: haveClasses, subjects: haveSubjects });
      if (!s.teachers && !s.learners && !s.newClasses.length && !s.newSubjects.length && !p.problems.length) {
        setError("The file has nothing new to add. Fill in the Teachers and Learners sheets, then upload it again."); setBusy(""); return;
      }
      setParsed(p); setFileName(f.name); setPhase("checked");
    } catch { setError("Could not read that file. Save it as an Excel workbook (.xlsx) and try again."); }
    setBusy("");
  };

  const runImport = async () => {
    const batches = makeBatches(parsed);
    const total = parsed.teachers.length + parsed.learners.length;
    const out = { teachers: [], learners: [], classesAdded: 0, subjectsAdded: 0, stopped: "" };
    setPhase("importing"); setError(""); setProgress({ done: 0, total });
    let done = 0;
    for (const b of batches) {
      try {
        const r = (await API.post("/school-setup/import", b, { timeout: 120000, longRunning: true })).data;
        out.teachers.push(...(r.teachers || []));
        out.learners.push(...(r.learners || []));
        out.classesAdded += r.classesAdded || 0;
        out.subjectsAdded += r.subjectsAdded || 0;
      } catch (e) {
        out.stopped = errText(e, "The connection dropped.");
        break;
      }
      done += b.teachers.length + b.learners.length;
      setProgress({ done, total });
    }
    out.notSent = total - done;
    setResult(out);
    setPhase("done");
    if (out.teachers.some((x) => x.ok) || out.learners.some((x) => x.ok)) await saveSignIns(out);
    if (onImported) onImported(out);
  };

  const saveSignIns = async (r = result) => {
    try {
      const XLSX = await loadXlsx();
      saveBlob(workbookBlob(XLSX, buildSignInList(XLSX, { schoolName, teachers: r.teachers, learners: r.learners })), SIGNIN_FILE);
    } catch { setError("Could not make the sign-in list. Press Download the sign-in list again."); }
  };

  const reset = () => { setPhase("idle"); setParsed(null); setResult(null); setError(""); setFileName(""); };

  const sum = parsed ? summarize(parsed, { classes: haveClasses, subjects: haveSubjects }) : null;
  const okT = result ? result.teachers.filter((x) => x.ok).length : 0;
  const okL = result ? result.learners.filter((x) => x.ok).length : 0;
  const failed = result ? [...result.teachers.filter((x) => !x.ok).map((x) => ["Teachers", x]), ...result.learners.filter((x) => !x.ok).map((x) => ["Learners", x])] : [];

  return (
    <Panel title="Fill it in Excel instead" Icon={FileSpreadsheet} style={{ marginBottom: 16 }} data-testid="setup-excel"
      desc="Have your lists already? Download the template, fill in subjects, classes, teachers and learners, and upload it. Everyone is added at once.">
      <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={pickFile} style={{ display: "none" }} data-testid="setup-excel-file" />
      {error && <div className="dc-alert" data-tone="warning" role="alert" style={{ marginBottom: 12 }}><span>{error}</span></div>}

      {phase === "idle" && (
        <>
          <ol style={{ margin: "0 0 12px", paddingLeft: 20, fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.7 }}>
            <li>Download the template. Subjects and Classes already have your school's list.</li>
            <li>Fill in one row for each teacher and each learner, then save the file.</li>
            <li>Upload it. Doravo checks every row before adding anyone.</li>
          </ol>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Button Icon={Download} loading={busy === "t"} onClick={downloadTemplate} data-testid="setup-excel-template">Download template</Button>
            <Button variant="primary" Icon={Upload} loading={busy === "f"} onClick={() => fileRef.current && fileRef.current.click()} data-testid="setup-excel-upload">Upload filled template</Button>
          </div>
        </>
      )}

      {phase === "checked" && sum && (
        <div data-testid="setup-excel-check">
          <p style={{ margin: "0 0 10px", fontSize: 14 }}>In <b>{fileName}</b>:</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8, marginBottom: 12 }}>
            {[["Teachers", sum.teachers], ["Learners", sum.learners], ["New classes", sum.newClasses.length], ["New subjects", sum.newSubjects.length]].map(([k, n]) => (
              <div key={k} style={box}><div style={{ fontSize: 22, fontWeight: 700 }}>{n}</div><div style={{ fontSize: 13, color: "var(--text-muted)" }}>{k}</div></div>
            ))}
          </div>
          {parsed.problems.length > 0 && (
            <div className="dc-alert" data-tone="warning" role="status" style={{ display: "block", marginBottom: 12 }}>
              <strong><AlertTriangle size={15} style={{ verticalAlign: "-2px" }} /> {plural(parsed.problems.length, "row")} will not be added until fixed:</strong>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 13, lineHeight: 1.6 }}>
                {parsed.problems.slice(0, 25).map((p, i) => <li key={i}>{p.sheet}, row {p.row}: {p.message}</li>)}
                {parsed.problems.length > 25 && <li>and {parsed.problems.length - 25} more.</li>}
              </ul>
              <div style={{ marginTop: 6, fontSize: 13 }}>Fix them in the file and upload it again, or add the others now and the rest later.</div>
            </div>
          )}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Button variant="primary" Icon={CheckCircle2} disabled={!sum.teachers && !sum.learners && !sum.newClasses.length && !sum.newSubjects.length} onClick={runImport} data-testid="setup-excel-import">
              Add {[sum.teachers && plural(sum.teachers, "teacher"), sum.learners && plural(sum.learners, "learner")].filter(Boolean).join(" and ") || "them"} to my school
            </Button>
            <Button Icon={Upload} onClick={() => fileRef.current && fileRef.current.click()}>Upload another file</Button>
            <Button variant="ghost" onClick={reset}>Cancel</Button>
          </div>
        </div>
      )}

      {phase === "importing" && (
        <div data-testid="setup-excel-progress" role="status">
          <p style={{ margin: "0 0 8px", fontSize: 14 }}>Adding {progress.done} of {progress.total}… Keep this page open.</p>
          <ProgressBar value={progress.done} max={Math.max(progress.total, 1)} />
        </div>
      )}

      {phase === "done" && result && (
        <div data-testid="setup-excel-done">
          <div className="dc-alert" data-tone={result.stopped ? "warning" : "success"} role="status" style={{ display: "block", marginBottom: 12 }}>
            <strong>Added {plural(okT, "teacher")} and {plural(okL, "learner")}</strong>
            {(result.classesAdded > 0 || result.subjectsAdded > 0) && <span>, with {plural(result.classesAdded, "new class", "new classes")} and {plural(result.subjectsAdded, "new subject")}</span>}.
            {result.stopped && <div style={{ marginTop: 4 }}>It stopped early: {result.stopped} {result.notSent > 0 ? `${plural(result.notSent, "row")} were not sent. Upload the file again; rows already added are skipped.` : ""}</div>}
          </div>
          {(okT + okL) > 0 && (
            <div style={{ ...box, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginBottom: 12 }}>
              <KeyRound size={20} color="var(--primary, #2563eb)" />
              <div style={{ flex: "1 1 240px", fontSize: 14 }}>
                <b>The sign-in list has downloaded.</b> It has every username and one-time password. Keep it safe and give each person their own line;
                they choose a new password at the first sign-in. The passwords cannot be shown again after you leave this page.
              </div>
              <Button variant="primary" Icon={Download} onClick={() => saveSignIns()} data-testid="setup-excel-signins">Download the sign-in list</Button>
            </div>
          )}
          {failed.length > 0 && (
            <div className="dc-alert" data-tone="warning" role="status" style={{ display: "block", marginBottom: 12 }}>
              <strong>{plural(failed.length, "row")} not added:</strong>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 13, lineHeight: 1.6 }}>
                {failed.slice(0, 25).map(([sheet, x], i) => <li key={i}>{sheet}, row {x.row}{x.name ? ` (${x.name})` : ""}: {x.error}</li>)}
                {failed.length > 25 && <li>and {failed.length - 25} more.</li>}
              </ul>
            </div>
          )}
          <Button Icon={RotateCcw} onClick={reset}>Upload another file</Button>
          {okT + okL > 0 && <Badge style={{ marginLeft: 8 }}>{plural(okT + okL, "person", "people")} added</Badge>}
        </div>
      )}
    </Panel>
  );
}
