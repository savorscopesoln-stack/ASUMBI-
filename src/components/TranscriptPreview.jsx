import React, { useEffect, useMemo } from "react";
import { Download, FileText } from "lucide-react";
import { useDashboardStyles, Button } from "./dashboard/DashboardKit";

/* =========================================================================
   <TranscriptPreview blob name onDownload /> — shows a transcript PDF on
   screen first; the student then chooses to download it.

   No print button (the viewer toolbar is hidden too, and the whole preview is
   hidden when printing).

   Was: a 900px-capped column with the iframe, a hand-styled button below it
   and the file name in small print under the button.
   Now: a full-width dashboard panel. The header row carries the file name
   (with a document icon) and the kit primary "Download transcript" button,
   so the action is visible without scrolling past the PDF; the PDF fills the
   panel body.

   Props (unchanged): blob, name, onDownload.
========================================================================= */

const CSS = `
.tp-root { font-family: 'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; border: 1px solid var(--border); border-radius: var(--radius); background: var(--card); box-shadow: var(--shadow-sm); overflow: hidden; }
.tp-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 12px 16px; border-bottom: 1px solid var(--border); }
.tp-file { display: flex; align-items: center; gap: 10px; min-width: 0; }
.tp-file-icon { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 8px; background: var(--primary-tint); color: var(--primary); flex-shrink: 0; }
.tp-file-name { margin: 0; font-size: 14px; font-weight: 600; color: var(--text); overflow-wrap: anywhere; }
.tp-file-hint { margin: 2px 0 0; font-size: 12.5px; color: var(--text-muted); }
.tp-frame { display: block; width: 100%; height: 72vh; min-height: 420px; border: 0; background: #fff; }
@media print { .tp-root { display: none !important; } }
`;

export default function TranscriptPreview({ blob, name, onDownload }) {
  useDashboardStyles();
  const url = useMemo(() => (blob ? window.URL.createObjectURL(blob) : null), [blob]);
  useEffect(() => () => { if (url) window.URL.revokeObjectURL(url); }, [url]);
  if (!url) return null;
  return (
    <section className="tp-root" aria-label="Transcript preview">
      <style>{CSS}</style>
      <div className="tp-head">
        <div className="tp-file">
          <span className="tp-file-icon"><FileText size={16} /></span>
          <div style={{ minWidth: 0 }}>
            <p className="tp-file-name">{name || "Transcript"}</p>
            <p className="tp-file-hint">Check the details, then download your copy.</p>
          </div>
        </div>
        <Button variant="primary" Icon={Download} onClick={onDownload}>Download transcript</Button>
      </div>
      <iframe
        className="tp-frame"
        title="Transcript preview"
        src={`${url}#toolbar=0&navpanes=0&view=FitH`}
      />
    </section>
  );
}
