import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { getSchoolInfo, drawSchoolHeader } from "./schoolInfo";
import { pdfText, pdfCell } from "./pdfText";

const BRAND = [139, 30, 45]; // matches --primary

const fmtStamp = (d = new Date()) =>
  d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

const slug = (s) => String(s || "report").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "report";

/* Largest font size (15 down to 9) at which `text` fits in `width`; below that the
   text is cut with "..." so it never runs off the coloured title band. */
function fitOneLine(doc, text, width, max = 15, min = 9) {
  for (let size = max; size >= min; size -= 0.5) {
    doc.setFontSize(size);
    if (doc.getTextWidth(text) <= width) return text;
  }
  let t = text;
  while (t.length > 1 && doc.getTextWidth(`${t}...`) > width) t = t.slice(0, -1);
  return `${t.trimEnd()}...`;
}

/**
 * Build a PDF made of one or more titled tables and download it.
 * sections: [{ heading?, note?, head: string[], body: (string|number)[][] }]
 */
export async function downloadTablesPdf({
  title, subtitle, sections, filename, orientation = "landscape", schoolName,
}) {
  const school = await getSchoolInfo();
  // Plain helvetica only draws Windows-1252: see pdfText.js (ĩ/ũ/✓ used to garble the whole line).
  const safeTitle = pdfText(title || "Report");
  const outName = filename ? String(filename) : `${slug(title)}.pdf`;
  const doc = new jsPDF({ orientation, unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 36;

  // school details (logo, name, address, contacts) on top of every report
  const schoolInfo = schoolName && !school.name ? { ...school, name: schoolName } : school;
  const top = drawSchoolHeader(doc, schoolInfo, { margin, top: 24, color: BRAND });

  // title band
  doc.setFillColor(...BRAND);
  doc.rect(0, top, pageW, 46, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.text(fitOneLine(doc, safeTitle, pageW - margin * 2), margin, top + 20);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const sub = pdfText([subtitle, `Generated ${fmtStamp()}`].filter(Boolean).join("  ·  "));
  doc.text(fitOneLine(doc, sub, pageW - margin * 2, 9, 7), margin, top + 36);

  let y = top + 64;
  (sections || []).forEach((raw) => {
    const sec = {
      ...raw,
      heading: raw.heading ? pdfText(raw.heading) : raw.heading,
      note: raw.note ? pdfText(raw.note) : raw.note,
      head: (raw.head || []).map((h) => pdfText(h)),
      body: (raw.body || []).map((r) => (Array.isArray(r) ? r.map(pdfCell) : r)),
    };
    if (sec.heading) {
      if (y > pageH - 90) { doc.addPage(); y = margin; }
      doc.setTextColor(30, 30, 30);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.text(String(sec.heading), pageW / 2, y, { align: "center" });
      y += 6;
      if (sec.note) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(100, 100, 100);
        y += 10;
        doc.text(String(sec.note), pageW / 2, y, { align: "center", maxWidth: pageW - margin * 2 });
      }
      y += 8;
    }
    autoTable(doc, {
      startY: y,
      head: [sec.head],
      body: sec.body.length ? sec.body : [[{ content: "No data", colSpan: Math.max(1, sec.head.length), styles: { halign: "center", textColor: 120 } }]],
      margin: { left: margin, right: margin },
      // Wide tables (one column per subject…) shrink their font instead of
      // wrapping; name-like columns never wrap so names stay on one line.
      styles: {
        fontSize: sec.head.length > 16 ? 6 : sec.head.length > 11 ? 7.5 : 9,
        cellPadding: sec.head.length > 16 ? 2 : 4,
        overflow: "linebreak",
        valign: "middle",
      },
      columnStyles: Object.fromEntries(
        sec.head
          .map((h, i) => [i, /name|subject|assessment|admission/i.test(String(h)) ? { cellWidth: "wrap", halign: "left" } : { halign: "center" }]),
      ),
      headStyles: { fillColor: BRAND, textColor: 255, halign: "center" },
      didParseCell: (d) => {
        if (d.section === "head" && /name|subject/i.test(String(sec.head[d.column.index]))) d.cell.styles.halign = "left";
      },
      alternateRowStyles: { fillColor: [248, 245, 246] },
    });
    y = doc.lastAutoTable.finalY + 22;
  });

  // footer page numbers
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(130, 130, 130);
    doc.text(`Page ${i} of ${pages}`, pageW - margin, pageH - 16, { align: "right" });
  }
  doc.save(outName.toLowerCase().endsWith(".pdf") ? outName : `${outName}.pdf`);
}
