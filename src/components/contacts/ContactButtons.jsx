import React, { useEffect, useState } from "react";
import API from "../../api";
import { Phone, MessageCircle } from "lucide-react";
import { waLink } from "../../utils/leaveCountdown";

/* =========================================================================
   CONTACT BUTTONS (update 90) — Call / WhatsApp the student and the parent from any staff page
   (admission record, fee statement, ...). Phones come from the student's record and admission
   details; WhatsApp numbers saved in Students outside (update 89) win. GET /welfare/contacts/:id.
   Props:
     studentId        required
     parentMessage    text typed into the WhatsApp chat with the parent (default: a greeting)
     studentMessage   text for the student's chat
     showStudent      include the student's buttons (default true)
   WhatsApp opens in the WhatsApp app (phone) or WhatsApp Web / Desktop (computer); Call uses tel:.
   Renders nothing while loading, without access (403) or when there is no number at all.
========================================================================= */
const CSS = `
.cb-row { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.cb-row a { text-decoration: none; }
.cb-note { font-size: 12px; color: var(--text-secondary); }
`;

export default function ContactButtons({ studentId, parentMessage, studentMessage, showStudent = true, style }) {
  const [c, setC] = useState(null);

  useEffect(() => {
    let alive = true;
    if (!studentId) return undefined;
    API.get(`/welfare/contacts/${studentId}`, { noCache: true })
      .then((r) => { if (alive) setC(r.data || null); })
      .catch(() => { if (alive) setC(null); });
    return () => { alive = false; };
  }, [studentId]);

  if (!c) return null;
  const parent = c.guardians?.[0] || null;
  const waS = showStudent ? waLink(c.wa?.student, studentMessage || c.greeting?.student) : null;
  const waP = waLink(c.wa?.parent, parentMessage || c.greeting?.parent);
  const tel = (p) => `tel:${String(p).replace(/\s/g, "")}`;
  if (!waS && !waP && !parent && !(showStudent && c.student?.phone)) return null;
  const parentName = c.whatsapp?.parent_label || parent?.relation || "parent";

  return (
    <div className="cb-row" style={style} aria-label="Contact the student or parent">
      <style>{CSS}</style>
      {parent && (
        <a className="dc-btn dc-btn-secondary dc-btn-sm" href={tel(parent.phone)} title={`Call ${parent.name || "the parent"} (${parent.phone})`}>
          <Phone size={14} /> Call {parentName}
        </a>
      )}
      {waP && (
        <a className="dc-btn dc-btn-secondary dc-btn-sm" href={waP} target="_blank" rel="noreferrer" title={`WhatsApp ${parent?.name || "the parent"} (+${c.wa.parent})`}>
          <MessageCircle size={14} /> WhatsApp {parentName}
        </a>
      )}
      {showStudent && c.student?.phone && (
        <a className="dc-btn dc-btn-ghost dc-btn-sm" href={tel(c.student.phone)} title={`Call ${c.student.name} (${c.student.phone})`}>
          <Phone size={14} /> Call student
        </a>
      )}
      {waS && (
        <a className="dc-btn dc-btn-ghost dc-btn-sm" href={waS} target="_blank" rel="noreferrer" title={`WhatsApp ${c.student?.name} (+${c.wa.student})`}>
          <MessageCircle size={14} /> WhatsApp student
        </a>
      )}
      {c.guardians?.length > 1 && (
        <span className="cb-note">Other contact{c.guardians.length > 2 ? "s" : ""}: {c.guardians.slice(1).map((g) => `${g.name || g.relation || "contact"} ${g.phone}`).join(", ")}</span>
      )}
    </div>
  );
}
