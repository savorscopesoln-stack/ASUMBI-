import React, { useEffect, useState } from "react";
import { FileText, ScrollText, ArrowLeft, AlertTriangle, Clock } from "lucide-react";
import API from "../api";
import StudentReport from "../pages/Student/StudentReport";
import TranscriptSheet from "./TranscriptSheet";
import { useDashboardStyles, Tabs, Button } from "./dashboard/DashboardKit";

/* =========================================================================
   STUDENT DOWNLOAD HUB — what a student sees after opening a report link
   (/r/…) or the public Download page (/report-download).

   `downloads` comes from the server (Report Download Link → "When can students
   download?"):  { mode: "report" | "transcript" | "both", opensAt, closesAt }
     report      → just the report form (with its own Download PDF button)
     transcript  → just the transcript download
     both        → two tabs: Report form | Transcript

   The transcript comes from GET /report-access/transcript with this tab's
   report-only session (api.js attaches it on these pages). The server checks
   the open/close window again on every download.

   Was: filled pill tabs; a hand-styled 420px card with inline link-buttons,
   hard-coded red errors and a "← Back" text link.
   Now: the dashboard's underline tabs (with icons) in a full-width bar that is
   hidden when printing; the transcript step is the kit's centred card — icon,
   title, the exam checklist as an outlined list with a "3 of 4 selected"
   count and Select all / Clear buttons, kit error alert, full-width primary
   button with a spinner, and the closing date with a clock icon. Once the
   transcript is shown, "Change exams" / "Back" is a kit button.
   Data flow, endpoints and the file download are unchanged.

   Props (unchanged): downloads.
========================================================================= */
const fmtWhen = (iso) => {
  if (!iso) return "";
  try { return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }); } catch { return ""; }
};

const CSS = `
.sdh-font, .sdh-font .dc-center { font-family: 'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; -webkit-font-smoothing: antialiased; }
.sdh-bar { display: flex; justify-content: center; padding: 0 16px; background: var(--card); border-bottom: 1px solid var(--border); }
.sdh-bar .dc-tabs { margin-bottom: 0; border-bottom: 0; }
.sdh-card { text-align: left; }
.sdh-head { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; }
.sdh-icon { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 11px; background: var(--primary-tint); color: var(--primary); flex-shrink: 0; }
.sdh-title { margin: 0; font-size: 17px; font-weight: 600; letter-spacing: -0.01em; }
.sdh-sub { margin: 2px 0 0; font-size: 13.5px; color: var(--text-secondary); line-height: 1.5; }
.sdh-exams-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin: 18px 0 8px; }
.sdh-exams-label { font-size: 13px; font-weight: 600; color: var(--text); }
.sdh-count { font-size: 12.5px; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.sdh-list { border: 1px solid var(--border); border-radius: var(--radius-sm); max-height: 220px; overflow: auto; }
.sdh-opt { display: flex; align-items: flex-start; gap: 10px; padding: 10px 12px; border-top: 1px solid var(--border); font-size: 13.5px; cursor: pointer; transition: background-color .15s ease; }
.sdh-opt:first-child { border-top: 0; }
.sdh-opt:hover { background: var(--hover); }
.sdh-opt input { width: 16px; height: 16px; margin: 1px 0 0; accent-color: var(--primary); flex-shrink: 0; cursor: pointer; }
.sdh-opt-meta { display: block; font-size: 12px; color: var(--text-muted); margin-top: 1px; }
.sdh-tools { display: flex; gap: 6px; margin-top: 8px; }
.sdh-go { width: 100%; justify-content: center; height: 42px; margin-top: 18px; }
.sdh-note { display: flex; align-items: center; justify-content: center; gap: 6px; margin: 12px 0 0; font-size: 12.5px; color: var(--text-muted); }
.sdh-back { display: flex; padding: 14px 16px 0; }
@media print { .dl-hub-tabs, .sdh-back { display: none !important; } }
`;

function TranscriptPanel({ closesAt }) {
  useDashboardStyles();
  const [busy, setBusy] = useState(false);        // loading the on-screen transcript
  const [error, setError] = useState("");
  const [view, setView] = useState(null);         // the transcript data — drawn on screen like a report card
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  // Exams the student may choose from (the school's allowed list). They can tick one or more.
  const [exams, setExams] = useState([]);
  const [picked, setPicked] = useState([]);
  useEffect(() => {
    let cancelled = false;
    API.get("/report-access/transcript-exams").then((r) => {
      if (cancelled) return;
      const list = r.data?.exams || [];
      setExams(list); setPicked(list.map((e) => e.id));
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);
  const toggle = (id) => { setView(null); setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])); };

  // Every exam ticked = no filter (the server then uses the school's full list).
  const examParams = () => (exams.length > 1 && picked.length < exams.length ? { examIds: picked.join(",") } : undefined);

  const load = async () => {
    setError(""); setDownloadError(""); setView(null);
    try {
      setBusy(true);
      const res = await API.get("/report-access/transcript-view", { params: examParams() });
      setView(res.data);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not load your transcript. Kindly check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  // The Download button (on top of the transcript) asks for the PDF — that request is what the school's history records.
  const download = async () => {
    setDownloadError("");
    try {
      setDownloading(true);
      const res = await API.get("/report-access/transcript", { responseType: "blob", params: examParams() });
      const disposition = res.headers?.["content-disposition"] || "";
      const name = /filename="?([^"]+)"?/i.exec(disposition)?.[1] || view?.filename || "transcript.pdf";
      // the PDF is built by the server — this only saves the response
      const url = window.URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    } catch (err) {
      let message = "Could not download your transcript. Kindly check your connection and try again.";
      try {
        const text = await err?.response?.data?.text?.();
        if (text) message = JSON.parse(text).message || message;
      } catch { /* keep the generic message */ }
      setDownloadError(message);
    } finally {
      setDownloading(false);
    }
  };

  // Once loaded, the transcript takes over the page (download button on top), with a way back to the exam choice.
  if (view) {
    return (
      <>
        <style>{CSS}</style>
        <div className="sdh-back sdh-font">
          <Button size="sm" variant="ghost" Icon={ArrowLeft} onClick={() => { setView(null); setDownloadError(""); }}>
            {exams.length > 1 ? "Change exams" : "Back"}
          </Button>
        </div>
        <TranscriptSheet data={view} onDownload={download} downloading={downloading} error={downloadError} />
      </>
    );
  }

  const nothingPicked = exams.length > 1 && picked.length === 0;

  return (
    <div className="dc-center sdh-font">
      <style>{CSS}</style>
      <div className="dc-center-card sdh-card">
        <div className="sdh-head">
          <span className="sdh-icon"><ScrollText size={19} /></span>
          <div>
            <h1 className="sdh-title">Your transcript</h1>
            <p className="sdh-sub">View your examination results, then download the PDF.</p>
          </div>
        </div>

        {exams.length > 1 && (
          <div>
            <div className="sdh-exams-head">
              <span className="sdh-exams-label" id="sdh-exams-label">Exams to include</span>
              <span className="sdh-count" aria-live="polite">{picked.length} of {exams.length} selected</span>
            </div>
            <div className="sdh-list" role="group" aria-labelledby="sdh-exams-label">
              {exams.map((ex) => (
                <label key={ex.id} className="sdh-opt">
                  <input type="checkbox" checked={picked.includes(ex.id)} onChange={() => toggle(ex.id)} />
                  <span>
                    {ex.name}
                    {(ex.academic_year || ex.term) && <span className="sdh-opt-meta">{[ex.academic_year, ex.term].filter(Boolean).join(" · ")}</span>}
                  </span>
                </label>
              ))}
            </div>
            <div className="sdh-tools">
              <Button size="sm" variant="ghost" onClick={() => { setView(null); setPicked(exams.map((e) => e.id)); }} disabled={picked.length === exams.length}>Select all</Button>
              <Button size="sm" variant="ghost" onClick={() => { setView(null); setPicked([]); }} disabled={picked.length === 0}>Clear</Button>
            </div>
          </div>
        )}

        {error && <div className="dc-alert" role="alert" style={{ margin: "16px 0 0" }}><AlertTriangle size={16} /><span>{error}</span></div>}

        <Button variant="primary" className="sdh-go" loading={busy} onClick={load} disabled={busy || nothingPicked}>
          {busy ? "Preparing…" : nothingPicked ? "Choose at least one exam" : "View transcript"}
        </Button>
        {closesAt && <p className="sdh-note"><Clock size={13} />Downloads close on {fmtWhen(closesAt)}.</p>}
      </div>
    </div>
  );
}

export default function StudentDownloadHub({ downloads }) {
  useDashboardStyles();
  const mode = downloads?.mode || "report";
  const [tab, setTab] = useState(mode === "transcript" ? "transcript" : "report");

  if (mode === "report") return <StudentReport />;
  if (mode === "transcript") return <TranscriptPanel closesAt={downloads?.closesAt} />;

  return (
    <>
      <style>{CSS}</style>
      <div className="dl-hub-tabs sdh-bar sdh-font">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { key: "report", label: "Report form", Icon: FileText },
            { key: "transcript", label: "Transcript", Icon: ScrollText },
          ]}
        />
      </div>
      {tab === "report" ? <StudentReport /> : <TranscriptPanel closesAt={downloads?.closesAt} />}
    </>
  );
}
