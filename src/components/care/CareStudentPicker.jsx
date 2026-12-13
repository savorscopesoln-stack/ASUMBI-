import React, { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import API from "../../api";
import { Button } from "../dashboard/DashboardKit";

/* Update 91: pick a student for a care record. Uses GET /api/care/students, so a class teacher only finds
   their own class. Shows the student's allergies / conditions when the server sends them. */
/* update 93: `endpoint` lets the Library and Stores pages search through their own API (same rows shape). */
export default function CareStudentPicker({ value, onChange, label = "Student", id = "care-student", endpoint = "/care/students" }) {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2 || value) return undefined;
    let alive = true;
    const t = setTimeout(() => {
      setBusy(true);
      API.get(endpoint, { params: { search: term }, noCache: true, background: true })
        .then((r) => { if (alive) setRows(r.data?.rows || []); })
        .catch(() => { if (alive) setRows([]); })
        .finally(() => { if (alive) setBusy(false); });
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [q, value, endpoint]);

  if (value) {
    return (
      <div className="dc-field">
        <span className="dc-field-label">{label}</span>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <b>{value.name}</b>
          <span className="dc-muted" style={{ fontSize: 13 }}>{[value.admissionNo, value.studentClass].filter(Boolean).join(" · ")}</span>
          <Button size="sm" variant="ghost" Icon={X} onClick={() => { onChange(null); setQ(""); setRows([]); }}>Change</Button>
        </div>
      </div>
    );
  }
  const term = q.trim();
  return (
    <div className="dc-field" style={{ position: "relative" }}>
      <label className="dc-field-label" htmlFor={id}>{label}</label>
      <div className="dc-input-wrap">
        <Search size={15} />
        <input id={id} className="dc-input" placeholder="Type a name or admission number" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
      </div>
      {term.length >= 2 && (
        <div role="listbox" aria-label="Matching students" style={{ border: "1px solid var(--border)", borderRadius: 10, marginTop: 6, background: "var(--card)", maxHeight: 260, overflowY: "auto" }}>
          {busy && rows.length === 0 && <div className="dc-muted" style={{ padding: 10, fontSize: 13 }}>Searching…</div>}
          {!busy && rows.length === 0 && <div className="dc-muted" style={{ padding: 10, fontSize: 13 }}>No student found.</div>}
          {rows.map((r) => (
            <button key={r.id} type="button" role="option" aria-selected="false" onClick={() => onChange(r)}
              style={{ display: "block", width: "100%", textAlign: "left", padding: "8px 12px", border: 0, borderBottom: "1px solid var(--border)", background: "transparent", color: "var(--text)", cursor: "pointer", font: "inherit" }}>
              <b>{r.name}</b> <span className="dc-muted" style={{ fontSize: 12.5 }}>{[r.admissionNo, r.studentClass].filter(Boolean).join(" · ")}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
