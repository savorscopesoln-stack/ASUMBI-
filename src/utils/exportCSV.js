import { downloadCsv, objectsToTable } from "./tableExport";

/* Legacy helper kept for old imports: exports an array of plain objects as a CSV
   WITH the school letterhead (see utils/tableExport.js). Prefer downloadCsv /
   <ExportButtons /> in new code. */
export const exportCSV = async (data, filename = "data.csv", title) => {
  if (!data || !data.length) return;
  const { head, body } = objectsToTable(data);
  const base = String(filename).replace(/\.csv$/i, "");
  await downloadCsv({ title: title || base.replace(/[-_]+/g, " ").replace(/^./, (c) => c.toUpperCase()), head, body, filename: base });
};
