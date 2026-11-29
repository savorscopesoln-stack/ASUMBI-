import { getSchoolInfo } from "./schoolInfo";
import { downloadTablesPdf } from "./pdfExport";

/* =========================================================================
   tableExport — ONE way to export any table or log from the admin side.

     downloadCsv({ title, subtitle, head, body, filename })
     downloadPdf({ title, subtitle, head, body, filename, orientation })
     tableToData(tableElement)      -> { head, body } read from a rendered <table>
     objectsToTable(rows, columns?) -> { head, body } from an array of objects

   Both formats carry the SCHOOL LETTERHEAD (name, address, phone / email / website
   from School Settings), the report title and the date it was generated:
     PDF  -> logo + school block on top of every export (pdfExport.js)
     CSV  -> the same details as the first rows of the sheet, then a blank row,
             then the column headings and data (UTF-8 with BOM so Excel shows
             accents/symbols correctly).
   See UI_RULES.md §4.
========================================================================= */

const stampNow = () => new Date().toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

const slug = (s) => String(s || "export").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "export";
const dateTag = () => new Date().toISOString().slice(0, 10);
const withExt = (name, ext) => (name.toLowerCase().endsWith(ext) ? name : `${name}${ext}`);
export const defaultFilename = (title) => `${slug(title)}-${dateTag()}`;

/* A cell that starts with = + - @ would be run as a formula by Excel/Sheets
   ("CSV injection"), so it is prefixed with an apostrophe. Plain numbers are left alone. */
export const csvCell = (v) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csvLine = (cells) => cells.map(csvCell).join(",");

const saveBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export async function buildCsv({ title, subtitle, head, body }) {
  const school = await getSchoolInfo();
  const width = Math.max(head?.length || 0, 1);
  const pad = (cells) => [...cells, ...Array(Math.max(0, width - cells.length)).fill("")];
  const lines = [];
  if (school.name) lines.push(csvLine(pad([school.name])));
  if (school.motto) lines.push(csvLine(pad([school.motto])));
  if (school.address) lines.push(csvLine(pad([school.address])));
  const contact = [school.phone && `Tel: ${school.phone}`, school.email && `Email: ${school.email}`, school.website].filter(Boolean).join("  |  ");
  if (contact) lines.push(csvLine(pad([contact])));
  if (lines.length) lines.push(csvLine(pad([""])));
  lines.push(csvLine(pad([title || "Report"])));
  if (subtitle) lines.push(csvLine(pad([subtitle])));
  lines.push(csvLine(pad([`Generated: ${stampNow()}`])));
  lines.push(csvLine(pad([""])));
  lines.push(csvLine(head || []));
  (body || []).forEach((r) => lines.push(csvLine(r)));
  return lines.join("\r\n");
}

export async function downloadCsv({ title, subtitle, head, body, filename }) {
  const csv = await buildCsv({ title, subtitle, head, body });
  saveBlob(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }), withExt(filename || defaultFilename(title), ".csv"));
}

export async function downloadPdf({ title, subtitle, head, body, filename, orientation }) {
  const safeBody = (body || []).map((r) => r.map((c) => (c == null ? "" : String(c))));
  await downloadTablesPdf({
    title: title || "Report",
    subtitle,
    sections: [{ head: head || [], body: safeBody }],
    filename: withExt(filename || defaultFilename(title), ".pdf"),
    orientation: orientation || ((head?.length || 0) > 6 ? "landscape" : "portrait"),
  });
}

/* ---------- array of objects -> { head, body } ---------- */
export function objectsToTable(rows, columns) {
  const list = rows || [];
  const cols = columns && columns.length
    ? columns.map((c) => (typeof c === "string" ? { label: c, value: (r) => r[c] } : c))
    : Object.keys(list[0] || {}).map((k) => ({ label: k, value: (r) => r[k] }));
  return { head: cols.map((c) => c.label), body: list.map((r) => cols.map((c) => c.value(r))) };
}

/* ---------- rendered <table> -> { head, body } ---------- */
const cellText = (cell) => {
  const ctl = cell.querySelectorAll("input:not([type=checkbox]):not([type=radio]):not([type=hidden]), textarea, select");
  if (ctl.length && !(cell.innerText || "").trim()) {
    return Array.from(ctl).map((el) => (el.tagName === "SELECT" ? el.options[el.selectedIndex]?.text || "" : el.value || "")).join(" ").trim();
  }
  return (cell.innerText ?? cell.textContent ?? "").replace(/\s*\n\s*/g, " ").replace(/\s{2,}/g, " ").trim();
};

export function tableToData(table) {
  const allRows = Array.from(table.rows).filter((r) => r.offsetParent !== null || r.getClientRects().length);
  let headRow = Array.from(table.tHead?.rows || []).pop() || allRows.find((r) => r.querySelector("th"));
  if (!headRow) headRow = allRows[0];
  const bodyRows = allRows.filter((r) => r !== headRow && !(table.tHead && table.tHead.contains(r)) && !(table.tFoot && table.tFoot.contains(r)));

  const head = Array.from(headRow?.cells || []).map(cellText);
  const grid = bodyRows.map((r) => {
    const cells = Array.from(r.cells);
    if (cells.length === 1 && cells[0].colSpan > 1) {            // group heading / "No data" row
      const t = cellText(cells[0]);
      return { group: true, cells: [t, ...Array(Math.max(0, head.length - 1)).fill("")] };
    }
    const out = [];
    cells.forEach((c) => { out.push(cellText(c)); for (let k = 1; k < (c.colSpan || 1); k++) out.push(""); });
    return { group: false, cells: out };
  }).filter((r) => r.cells.some((c) => c !== ""));

  // drop columns that are only controls: blank/"Action(s)" heading and no text in any row, or a checkbox-only column
  const keep = head.map((h, i) => {
    const colCells = bodyRows.map((r) => r.cells[i]).filter(Boolean);
    const anyText = grid.some((r) => !r.group && (r.cells[i] || "") !== "");
    const checkboxOnly = colCells.length > 0 && colCells.every((c) => c.querySelector("input[type=checkbox],input[type=radio]") && !(c.innerText || "").trim());
    if (checkboxOnly) return false;
    if (/^\s*(actions?|options?|manage|operations?)\s*$/i.test(h)) return false;                 // button columns
    if (/^\s*#?\s*$/.test(h) && !anyText) return false;
    return anyText || h !== "";
  });
  const pick = (cells) => cells.filter((_, i) => keep[i] ?? true);
  return {
    head: pick(head),
    body: grid.filter((r) => !(r.group && /^no (data|results|records)/i.test(r.cells[0]))).map((r) => pick(r.cells)),
  };
}
