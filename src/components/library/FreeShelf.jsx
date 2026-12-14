/* =========================================================================
   FREE SHELF (update 99) — free, legal online books and learning resources picked for the school type
   (story books, activities, questions and past papers, open textbooks, curriculum and teacher guides,
   reference and classics, special needs). Used by the librarian (Library > Free resources), teachers
   (/teacher/library) and students (/student/library). Doravo only links to the official sites.
   Backend: GET /api/library-shelf?type= (routes/libraryShelf.js, services/library/shelf.js).
========================================================================= */
import React, { useEffect, useMemo, useState } from "react";
import { Globe, Search, ExternalLink, BookOpen, Puzzle, FileQuestion, GraduationCap, ClipboardList, Library as LibraryIcon, Accessibility, Lock, Download } from "lucide-react";
import API from "../../api";
import { Panel, Badge, Skeleton, EmptyState } from "../dashboard/DashboardKit";

const KIND_ICON = { stories: BookOpen, activity: Puzzle, questions: FileQuestion, textbooks: GraduationCap, curriculum: ClipboardList, reference: LibraryIcon, special: Accessibility };

export const SHELF_CSS = `
.fs-filters { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-bottom: 12px; }
.fs-chips { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 14px; }
.fs-chip { border: 1px solid var(--border); background: var(--card, transparent); color: inherit; border-radius: 999px; padding: 5px 12px; font: inherit; font-size: 13px; cursor: pointer; display: inline-flex; gap: 6px; align-items: center; }
.fs-chip[aria-pressed="true"] { background: var(--primary, #2563eb); border-color: var(--primary, #2563eb); color: #fff; }
.fs-grid { display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); }
.fs-card { border: 1px solid var(--border); border-radius: var(--radius-sm, 10px); padding: 14px; display: flex; flex-direction: column; gap: 8px; background: var(--card, transparent); min-width: 0; }
.fs-card h3 { margin: 0; font-size: 15px; line-height: 1.3; }
.fs-by { font-size: 12px; }
.fs-desc { font-size: 13.5px; line-height: 1.45; margin: 0; flex: 1; }
.fs-meta { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.fs-foot { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12px; }
.fs-open { display: inline-flex; gap: 6px; align-items: center; text-decoration: none; }
.fs-note { font-size: 12.5px; margin-top: 12px; }
`;

export default function FreeShelf({ audience = "student" }) {
  const [data, setData] = useState(null);
  const [type, setType] = useState("");
  const [kind, setKind] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    let alive = true;
    API.get("/library-shelf", { params: { type: type || undefined }, noCache: true })
      .then((r) => { if (alive) setData(r.data || { rows: [] }); })
      .catch(() => { if (alive) setData({ rows: [], failed: true }); });
    return () => { alive = false; };
  }, [type]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data?.rows || []).filter((r) => (!kind || r.kind === kind)
      && (!s || [r.title, r.by, r.desc, r.levels, (r.langs || []).join(" ")].join(" ").toLowerCase().includes(s)));
  }, [data, kind, q]);
  const counts = useMemo(() => (data?.rows || []).reduce((a, r) => ({ ...a, [r.kind]: (a[r.kind] || 0) + 1 }), {}), [data]);
  const staff = audience !== "student";
  const failed = !!data?.failed;
  return (
    <Panel title="Free resources" Icon={Globe}
      desc={data?.type_label ? `Free online books and learning material picked for ${data.type_label}. They open on the official websites.` : "Free online books and learning material picked for your school."}>
      <style>{SHELF_CSS}</style>
      <div className="fs-filters">
        <div className="dc-input-wrap" style={{ flex: "0 1 320px" }}><Search size={15} />
          <input className="dc-input" placeholder="Search title, subject or language" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the free resources" /></div>
        {staff && data?.types?.length > 0 && (
          <select className="dc-select" value={type || data.type || ""} onChange={(e) => setType(e.target.value === data.own_type ? "" : e.target.value)} aria-label="Show resources for" style={{ width: "auto" }}>
            {data.types.map((t) => <option key={t.key} value={t.key}>{t.key === data.own_type ? `${t.label} (this school)` : t.label}</option>)}
          </select>
        )}
      </div>
      {data?.kinds?.length > 0 && (
        <div className="fs-chips" role="group" aria-label="Kind of resource">
          <button type="button" className="fs-chip" aria-pressed={!kind} onClick={() => setKind("")}>All ({data.rows.length})</button>
          {data.kinds.filter((k) => counts[k.key]).map((k) => {
            const I = KIND_ICON[k.key] || BookOpen;
            return <button key={k.key} type="button" className="fs-chip" aria-pressed={kind === k.key} onClick={() => setKind(kind === k.key ? "" : k.key)}><I size={14} />{k.label} ({counts[k.key]})</button>;
          })}
        </div>
      )}
      {!data ? <Skeleton h={160} />
        : rows.length === 0 ? <EmptyState Icon={Globe} title={failed ? "Could not load the free resources" : q || kind ? "Nothing matches" : "Nothing here yet"} hint={failed ? "Check the connection and open this page again." : "Try another word or press All."} />
          : (
            <div className="fs-grid">
              {rows.map((r) => {
                const I = KIND_ICON[r.kind] || BookOpen;
                return (
                  <article key={r.id} className="fs-card">
                    <div className="fs-meta"><Badge tone="info"><I size={12} style={{ verticalAlign: "-2px", marginRight: 4 }} />{r.kind_label}</Badge>
                      {r.who === "staff" && <Badge tone="warning">For teachers</Badge>}
                      {r.offline && <Badge tone="success"><Download size={12} style={{ verticalAlign: "-2px", marginRight: 4 }} />Can download</Badge>}</div>
                    <h3>{r.title}</h3>
                    <div className="fs-by dc-muted">{r.by} · {r.levels}</div>
                    <p className="fs-desc">{r.desc}</p>
                    <div className="fs-foot">
                      <span className="dc-muted">{(r.langs || []).slice(0, 4).join(", ")}{(r.langs || []).length > 4 ? " and more" : ""} · {r.licence}{r.account ? " · " : ""}{r.account && <><Lock size={11} style={{ verticalAlign: "-1px" }} /> sign-in</>}</span>
                      <a className="fs-open dc-btn dc-btn-secondary dc-btn-sm" href={r.url} target="_blank" rel="noopener noreferrer">Open <ExternalLink size={13} /></a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
      <div className="fs-note dc-muted">
        These are free, legal sites run by their owners; Doravo only links to them. Some need a free sign-in (a teacher account, or the school's exam-centre login).
        {staff ? " Mobile data may apply; Kenya Education Cloud is free on Airtel." : " Ask your teacher if a link asks for a school login."}
      </div>
    </Panel>
  );
}
