import React, { useState } from "react";
import { FileText, FileSpreadsheet } from "lucide-react";
import { downloadCsv, downloadPdf, objectsToTable } from "../utils/tableExport";

/* =========================================================================
   <ExportButtons /> — the standard "PDF | CSV" pair for any admin table or log.
   Both files carry the school letterhead (see utils/tableExport.js).

   Give it the data one of three ways:
     <ExportButtons title="Fee payments" head={["Student","Amount"]} rows={[["A", 100]]} />
     <ExportButtons title="Users" data={users} columns={[{label:"Name", value:u=>u.name}]} />
     <ExportButtons title="Activity log" getData={async () => ({ head, body })} />   // fetch ALL rows, not just this page

   Mark a table you export yourself with data-no-export so the automatic exporter
   (components/AutoTableExport.jsx) does not add a second toolbar to it.
========================================================================= */
export default function ExportButtons({
  title, subtitle, filename, head, rows, data, columns, getData, orientation, disabled, style, compact = true,
}) {
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");

  const resolve = async () => {
    if (getData) return await getData();
    if (data) return objectsToTable(data, columns);
    return { head: head || [], body: rows || [] };
  };

  const run = async (kind) => {
    if (busy) return;
    setBusy(kind); setErr("");
    try {
      const { head: h, body } = await resolve();
      if (!body || !body.length) { setErr("Nothing to export"); return; }
      const spec = { title, subtitle, head: h, body, filename, orientation };
      if (kind === "pdf") await downloadPdf(spec); else await downloadCsv(spec);
    } catch (e) {
      console.error("Export failed:", e);
      setErr("Export failed");
    } finally { setBusy(""); }
  };

  const btn = {
    display: "inline-flex", alignItems: "center", gap: 6, height: compact ? 30 : 36, padding: compact ? "0 10px" : "0 14px",
    borderRadius: 8, border: "1px solid var(--border, #E2E5EA)", background: "var(--card, #fff)", color: "var(--text, #0B0F19)",
    fontSize: 12.5, fontWeight: 700, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.5 : 1, fontFamily: "inherit",
  };
  return (
    <span data-export-toolbar style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap", ...style }}>
      <button type="button" style={btn} disabled={disabled || !!busy} onClick={() => run("pdf")} title="Download as PDF with the school letterhead">
        <FileText size={14} /> {busy === "pdf" ? "Preparing…" : "PDF"}
      </button>
      <button type="button" style={btn} disabled={disabled || !!busy} onClick={() => run("csv")} title="Download as CSV with the school letterhead">
        <FileSpreadsheet size={14} /> {busy === "csv" ? "Preparing…" : "CSV"}
      </button>
      {err && <span role="status" style={{ fontSize: 12, color: "var(--danger, #B42318)" }}>{err}</span>}
    </span>
  );
}
