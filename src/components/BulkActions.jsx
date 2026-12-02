import React, { useState } from "react";
import { Save } from "lucide-react";
import { useDashboardStyles, Button } from "./dashboard/DashboardKit";
import ExportButtons from "./ExportButtons";

/* =========================================================================
   <BulkActions /> — the action row under a marks / results table.

   Was: a green "Save All" and a black "Export" button with NO click handlers,
   so both did nothing. Now both are wired through props, and export uses the
   standard letterhead PDF / CSV pair (never a hand-built CSV, UI_RULES.md §4).

   Props (all optional, so existing <BulkActions /> calls still render):
     onSave()            async OK; shows a spinner while it runs. Without it the Save button is hidden.
     saveLabel           default "Save all"
     dirtyCount          number of unsaved changes, shown next to the button
     disabled
     exportTitle         report title for the export, e.g. "Form 2 East — Maths CAT 1"
     head, rows | data, columns | getData   passed straight to <ExportButtons />. Without any, export is hidden.

   When you give it export data, put  data-no-export  on the table above it, otherwise the
   automatic exporter (AutoTableExport) adds a second PDF / CSV pair above that table.
========================================================================= */

export default function BulkActions({
  onSave, saveLabel = "Save all", dirtyCount, disabled,
  exportTitle = "Export", head, rows, data, columns, getData,
}) {
  useDashboardStyles();
  const [saving, setSaving] = useState(false);
  const canExport = !!(getData || data || (head && rows));
  if (!onSave && !canExport) return null;

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try { await onSave(); } finally { setSaving(false); }
  };

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 20 }}>
      {onSave && (
        <Button variant="primary" Icon={Save} loading={saving} disabled={disabled || saving} onClick={save}>
          {saving ? "Saving…" : saveLabel}
        </Button>
      )}
      {onSave && dirtyCount > 0 && !saving && (
        <span className="dc-muted" style={{ fontSize: 12.5 }} role="status">
          {dirtyCount} unsaved change{dirtyCount === 1 ? "" : "s"}
        </span>
      )}
      {canExport && (
        <ExportButtons title={exportTitle} head={head} rows={rows} data={data} columns={columns} getData={getData}
          compact={false} disabled={disabled} style={{ marginLeft: "auto" }} />
      )}
    </div>
  );
}
