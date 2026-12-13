/* =========================================================================
   ID CARD PDFs (update 95).
     pvc  one card per page at the exact card size (CR80, 85.6 x 54 mm): front, then back, for each card.
          Card printers (Evolis, Zebra, Fargo, Magicard...) print the pages in order; with a duplex printer each
          card gets its back automatically, with a single-sided one print the odd pages, turn the cards, print
          the even pages.
     a4   sheets to cut out: 10 landscape cards (2 x 5) or 9 portrait cards (3 x 3) on A4, with thin cut lines.
          Every front sheet is followed by its back sheet. The back sheet is mirrored left to right so each back
          lands behind its own front when the printer flips the sheet on the long edge.
   Each card side is drawn on a canvas (renderCard.js) at about 280 dpi and placed as a JPEG.
========================================================================= */
import { jsPDF } from "jspdf";
import { renderCardSide } from "./renderCard";
import { sizeOf } from "./templates";
import { a4Slots, perSheet } from "./sheetLayout";

export { a4Slots, perSheet } from "./sheetLayout";

const jpeg = (canvas) => canvas.toDataURL("image/jpeg", 0.92);
const tick = () => new Promise((r) => setTimeout(r, 0)); // let the page breathe between cards

/* items: [{ tpl, data, assets }]. Returns a Blob (application/pdf). */
export async function buildCardsPdf(items, { format = "pvc", mirrorBacks = true, pxPerMm = 11, onProgress } = {}) {
  if (!items.length) throw new Error("No cards to print.");
  let doc = null;
  const total = items.length;
  let done = 0;
  const step = async () => { done += 1; if (onProgress) onProgress(done, total); await tick(); };

  if (format === "pvc") {
    for (const it of items) {
      const { w, h } = sizeOf(it.tpl);
      const orient = w > h ? "landscape" : "portrait";
      for (const side of ["front", "back"]) {
        if (!doc) doc = new jsPDF({ unit: "mm", format: [w, h], orientation: orient, compress: true });
        else doc.addPage([w, h], orient);
        doc.addImage(jpeg(renderCardSide(side, it.tpl, it.data, it.assets, pxPerMm)), "JPEG", 0, 0, w, h, undefined, "FAST");
      }
      await step();
    }
  } else {
    doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
    let firstPage = true;
    // landscape and portrait cards go on separate sheets
    for (const orientation of ["L", "P"]) {
      const group = items.filter((it) => (it.tpl.orientation === "P" ? "P" : "L") === orientation);
      const n = perSheet(orientation);
      for (let i = 0; i < group.length; i += n) {
        const chunk = group.slice(i, i + n);
        for (const side of ["front", "back"]) {
          if (!firstPage) doc.addPage("a4", "portrait");
          firstPage = false;
          const slots = a4Slots(orientation, { mirror: side === "back" && mirrorBacks });
          doc.setFontSize(7);
          doc.setTextColor(120);
          doc.text(side === "front"
            ? `Fronts, sheet ${Math.floor(i / n) + 1}. Print the next page on the back of this sheet (flip on the long edge).`
            : "Backs (mirrored so each back lines up with its front).", 105, 4.5, { align: "center" });
          chunk.forEach((it, k) => {
            const s = slots[k];
            doc.addImage(jpeg(renderCardSide(side, it.tpl, it.data, it.assets, pxPerMm)), "JPEG", s.x, s.y, s.w, s.h, undefined, "FAST");
            doc.setDrawColor(190); doc.setLineWidth(0.1);
            doc.roundedRect(s.x, s.y, s.w, s.h, 3.18, 3.18, "S");
          });
          if (side === "front") for (let k = 0; k < chunk.length; k += 1) await step();
          else await tick();
        }
      }
    }
  }
  return doc.output("blob");
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
