import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { downloadCsv, downloadPdf, tableToData, defaultFilename } from "../utils/tableExport";

/* =========================================================================
   AutoTableExport — the safety net that guarantees EVERY table and log on the
   admin side can be exported as PDF and CSV with the school letterhead, now and
   for any table added in future (UI_RULES.md §4).

   It watches the page, and above every data table it adds a small "PDF | CSV"
   toolbar. The files contain what the table shows (headings + rows, minus action
   buttons / checkboxes), the report title and the school letterhead.

   Opt out for a table that already has its own export (or is a printable
   document such as a report card): put  data-no-export  on the <table> or any
   parent. Explicit exports should use <ExportButtons /> (components/ExportButtons.jsx),
   which can export ALL rows of a paged log, not just the page on screen.

   Only active for admin-side users; students, teachers, public pages and the
   exam-taking page never get it.
========================================================================= */

const SKIP_EXACT = new Set(["/", "/login", "/register", "/unauthorized", "/report-download", "/force-password-change", "/complete-profile"]);
const SKIP_PREFIX = ["/take-assessment", "/student", "/teacher", "/r/", "/t/", "/g/"];

const readUser = () => { try { return JSON.parse(localStorage.getItem("user") || "null"); } catch { return null; } };
const isAdminSide = (path) => {
  if (!localStorage.getItem("token")) return false;
  if (SKIP_EXACT.has(path) || SKIP_PREFIX.some((p) => path.startsWith(p))) return false;
  const role = String(readUser()?.role || "").toLowerCase();
  return role !== "student" && role !== "teacher" && role !== "guardian" && role !== "parent";
};

const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();

function deriveTitle(anchor) {
  const label = anchor.querySelector?.("table")?.getAttribute("aria-label") || anchor.getAttribute?.("aria-label");
  const table = anchor.tagName === "TABLE" ? anchor : anchor.querySelector("table");
  const cap = table?.caption?.innerText;
  if (clean(cap)) return clean(cap);
  if (clean(label)) return clean(label);
  let node = anchor;
  for (let depth = 0; node && depth < 7; depth++, node = node.parentElement) {
    let sib = node.previousElementSibling;
    for (let n = 0; sib && n < 5; n++, sib = sib.previousElementSibling) {
      if (sib.hasAttribute?.("data-export-toolbar")) continue;
      const h = /^H[1-4]$/.test(sib.tagName) ? sib : sib.querySelector?.("h1,h2,h3,h4");
      if (h && clean(h.innerText)) return clean(h.innerText);
    }
  }
  return "";
}
const pageTitle = () => clean(document.querySelector("h1")?.innerText) || clean(document.title) || "Report";

/* A table that already has BOTH a PDF and a CSV button just above it keeps its own. */
function hasOwnPdfAndCsv(anchor) {
  let text = "";
  let node = anchor;
  for (let depth = 0; node && depth < 4; depth++, node = node.parentElement) {
    let sib = node.previousElementSibling;
    for (let n = 0; sib && n < 3; n++, sib = sib.previousElementSibling) {
      if (sib.hasAttribute?.("data-export-toolbar")) continue;
      sib.querySelectorAll?.("button,a").forEach((b) => { text += ` ${b.innerText} ${b.title || ""}`; });
      if (/^(BUTTON|A)$/.test(sib.tagName)) text += ` ${sib.innerText}`;
    }
  }
  return /\bpdf\b/i.test(text) && /\bcsv\b/i.test(text);
}

const BTN = "display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 10px;border-radius:8px;border:1px solid var(--border,#E2E5EA);background:var(--card,#fff);color:var(--text,#0B0F19);font:700 12.5px/1 inherit;font-family:inherit;cursor:pointer;";

function makeToolbar(getSpec) {
  const bar = document.createElement("div");
  bar.setAttribute("data-export-toolbar", "auto");
  bar.setAttribute("data-no-export", "");
  bar.className = "auto-export-bar";
  bar.style.cssText = "display:flex;justify-content:flex-end;align-items:center;gap:6px;margin:0 0 6px;";
  const msg = document.createElement("span");
  msg.setAttribute("role", "status");
  msg.style.cssText = "font-size:12px;color:var(--danger,#B42318);";
  const mk = (label, kind) => {
    const b = document.createElement("button");
    b.type = "button";
    b.style.cssText = BTN;
    b.textContent = label;
    b.title = `Download as ${label} with the school letterhead`;
    b.addEventListener("click", async () => {
      if (b.disabled) return;
      msg.textContent = "";
      const prev = b.textContent;
      bar.querySelectorAll("button").forEach((x) => { x.disabled = true; });
      b.textContent = "Preparing…";
      try {
        const spec = getSpec();
        if (!spec.body.length) { msg.textContent = "Nothing to export"; return; }
        if (kind === "pdf") await downloadPdf(spec); else await downloadCsv(spec);
      } catch (e) { console.error("Export failed:", e); msg.textContent = "Export failed"; }
      finally { b.textContent = prev; bar.querySelectorAll("button").forEach((x) => { x.disabled = false; }); }
    });
    return b;
  };
  bar.append(msg, mk("PDF", "pdf"), mk("CSV", "csv"));
  return bar;
}

export default function AutoTableExport() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (!isAdminSide(pathname)) return undefined;
    const bars = new Map(); // toolbar -> table
    let timer = null;

    const scan = () => {
      timer = null;
      // drop toolbars whose table is gone
      bars.forEach((table, bar) => { if (!table.isConnected || !bar.isConnected) { bar.remove(); bars.delete(bar); } });
      document.querySelectorAll("table").forEach((table) => {
        if (table.dataset.autoExport || table.closest("[data-no-export]")) return;
        const cols = table.tHead?.rows?.[table.tHead.rows.length - 1]?.cells?.length || table.querySelector("tr th")?.parentElement?.cells?.length || 0;
        if (cols < 2) return;
        table.dataset.autoExport = "1";
        let anchor = table;
        while (anchor.parentElement && anchor.parentElement.children.length === 1) {
          const ov = getComputedStyle(anchor.parentElement).overflowX;
          if (ov === "auto" || ov === "scroll") anchor = anchor.parentElement; else break;
        }
        if (hasOwnPdfAndCsv(anchor)) return;
        const getSpec = () => {
          const { head, body } = tableToData(table);
          const own = deriveTitle(anchor);
          const page = pageTitle();
          const title = own || page;
          return {
            title, subtitle: own && own !== page ? page : undefined, head, body,
            filename: defaultFilename(title),
            orientation: head.length > 6 ? "landscape" : "portrait",
          };
        };
        const bar = makeToolbar(getSpec);
        anchor.parentNode.insertBefore(bar, anchor);
        bars.set(bar, table);
      });
    };
    const schedule = () => { if (!timer) timer = setTimeout(scan, 250); };

    scan();
    const mo = new MutationObserver(schedule);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      if (timer) clearTimeout(timer);
      bars.forEach((table, bar) => { bar.remove(); delete table.dataset.autoExport; });
      bars.clear();
    };
  }, [pathname]);

  return null;
}
