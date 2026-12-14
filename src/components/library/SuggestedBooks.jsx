/* =========================================================================
   SUGGESTED BOOKS (update 99) — Library > Suggested books (librarian). Set books (Senior School 2026-2030 and
   KCSE 2023-2026), Grade 10 approved course books, readers and story books, activity books, reference and
   revision books, picked for the school type. Tick the ones the school has (or is buying), type the copies,
   and press Add: they go into the Catalogue with accession numbers, ready for stickers.
   Backend: GET/POST /api/library/suggested (services/library/shelf.js).
========================================================================= */
import React, { useEffect, useMemo, useState } from "react";
import { Lightbulb, Search, BookPlus, CheckCircle2 } from "lucide-react";
import API from "../../api";
import { Panel, Button, Badge, Skeleton, EmptyState } from "../dashboard/DashboardKit";
import ExportButtons from "../ExportButtons";

const errText = (e, fallback) => e?.response?.data?.message || fallback;
const GROUPS = [["reader", "Set books and readers"], ["textbook", "Course books"], ["fiction", "Story books"], ["activity", "Activity books"], ["reference", "Reference"], ["revision", "Revision and questions"]];
const LABEL = Object.fromEntries(GROUPS);

export default function SuggestedBooks({ notify, onChanged }) {
  const [data, setData] = useState(null);
  const [type, setType] = useState("");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [hideHave, setHideHave] = useState(false);
  const [picked, setPicked] = useState(() => ({})); // id -> copies (string)
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    API.get("/library/suggested", { params: { type: type || undefined }, noCache: true })
      .then((r) => { if (alive) setData(r.data || { rows: [] }); })
      .catch((e) => { if (alive) { setData({ rows: [] }); notify(errText(e, "Could not load the suggested books."), "error"); } });
    return () => { alive = false; };
  }, [type, tick, notify]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data?.rows || []).filter((r) => (!cat || r.category === cat) && (!hideHave || !r.in_catalogue)
      && (!s || [r.title, r.author, r.publisher, r.subject, r.level, r.note].join(" ").toLowerCase().includes(s)));
  }, [data, q, cat, hideHave]);
  const ids = Object.keys(picked);
  const toggle = (id) => setPicked((p) => { const n = { ...p }; if (id in n) delete n[id]; else n[id] = "1"; return n; });
  const pickAll = () => setPicked((p) => { const n = { ...p }; rows.filter((r) => !r.in_catalogue).forEach((r) => { if (!(r.id in n)) n[r.id] = "1"; }); return n; });
  const add = async () => {
    setBusy(true);
    try {
      const r = await API.post("/library/suggested", { items: ids.map((id) => ({ id, copies: picked[id] === "" ? 0 : Number(picked[id]) })) });
      notify(r.data?.message || "Books added.");
      setPicked({}); setTick((n) => n + 1); onChanged?.();
    } catch (e) { notify(errText(e, "Could not add the books."), "error"); } finally { setBusy(false); }
  };
  const groups = GROUPS.map(([k, l]) => [k, l, rows.filter((r) => r.category === k)]).filter(([, , list]) => list.length);
  return (
    <Panel title="Suggested books" Icon={Lightbulb}
      desc={data?.type_label ? `Books worth having for ${data.type_label}: set books, approved course books, story and activity books, reference. Tick what you have or are buying, then press Add.` : "Books worth having in the library."}
      actions={<Button variant="primary" Icon={BookPlus} onClick={add} loading={busy} disabled={busy || ids.length === 0}>{ids.length ? `Add ${ids.length} to the catalogue` : "Add to the catalogue"}</Button>}>
      <div className="lib-filters">
        <div className="dc-input-wrap" style={{ flex: "0 1 300px" }}><Search size={15} />
          <input className="dc-input" placeholder="Title, author, subject or grade" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the suggested books" /></div>
        <select className="dc-select" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Kind of book" style={{ width: "auto" }}>
          <option value="">All kinds</option>{GROUPS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        {data?.types?.length > 0 && (
          <select className="dc-select" value={type || data.type || ""} onChange={(e) => { setType(e.target.value === data.own_type ? "" : e.target.value); setPicked({}); }} aria-label="Suggestions for" style={{ width: "auto" }}>
            {data.types.map((t) => <option key={t.key} value={t.key}>{t.key === data.own_type ? `${t.label} (this school)` : t.label}</option>)}
          </select>
        )}
        <label style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 13.5 }}>
          <input type="checkbox" checked={hideHave} onChange={(e) => setHideHave(e.target.checked)} /> Hide books already in the catalogue</label>
        {rows.some((r) => !r.in_catalogue) && <Button size="sm" onClick={pickAll}>Tick all shown</Button>}
        {ids.length > 0 && <Button size="sm" onClick={() => setPicked({})}>Clear ticks</Button>}
        {rows.length > 0 && <ExportButtons title={`Suggested library books${data?.type_label ? ` — ${data.type_label}` : ""}`} head={["Title", "Author", "Publisher", "Subject", "Level", "Kind", "Why", "In the catalogue"]}
          rows={rows.map((r) => [r.title, r.author || "", r.publisher || "", r.subject || "", r.level || "", LABEL[r.category] || r.category, r.note || "", r.in_catalogue ? "Yes" : "No"])} />}
      </div>
      {!data ? <Skeleton h={160} />
        : rows.length === 0 ? <EmptyState Icon={Lightbulb} title={q || cat || hideHave ? "No book matches" : "No suggestions for this school type"} hint="Try another word or kind." />
          : groups.map(([k, l, list]) => (
            <div key={k} style={{ marginBottom: 18 }}>
              <h3 style={{ fontSize: 14, margin: "4px 0 8px" }}>{l} <span className="dc-muted" style={{ fontWeight: 400 }}>({list.length})</span></h3>
              <div className="dc-table-wrap"><table className="dc-table" aria-label={l}>
                <thead><tr><th aria-label="Pick" style={{ width: 36 }} /><th>Book</th><th>Subject · level</th><th style={{ width: 110 }}>Copies</th></tr></thead>
                <tbody>{list.map((r) => (
                  <tr key={r.id}>
                    <td>{r.in_catalogue ? <CheckCircle2 size={18} aria-label="Already in the catalogue" style={{ color: "var(--success, #16a34a)" }} />
                      : <input type="checkbox" checked={r.id in picked} onChange={() => toggle(r.id)} aria-label={`Pick ${r.title}`} />}</td>
                    <td style={{ fontWeight: 600 }}>{r.title}
                      <div className="dc-muted" style={{ fontSize: 12, fontWeight: 400 }}>{[r.author, r.publisher].filter(Boolean).join(" · ")}</div>
                      {r.note && <div className="dc-muted" style={{ fontSize: 12, fontWeight: 400, fontStyle: "italic" }}>{r.note}</div>}</td>
                    <td>{[r.subject, r.level].filter(Boolean).join(" · ")}</td>
                    <td>{r.in_catalogue ? <Badge tone="success">In the catalogue</Badge>
                      : r.id in picked ? <input type="number" min={0} max={200} className="dc-input" style={{ width: 80 }} value={picked[r.id]} aria-label={`Copies of ${r.title}`}
                        onChange={(e) => setPicked((p) => ({ ...p, [r.id]: e.target.value }))} />
                        : <span className="dc-muted">—</span>}</td>
                  </tr>
                ))}</tbody>
              </table></div>
            </div>
          ))}
      <div className="dc-muted" style={{ fontSize: 12.5 }}>
        The ISBN is left empty because it changes from edition to edition: open the book in the Catalogue and scan its barcode when the copies arrive.
        Set books follow the Ministry of Education circular of 23 Feb 2026 (Senior School, 2026-2030) and the KCSE 2023-2026 list; course books are examples from the KICD approved list (Orange Book), so check the full list before buying.
      </div>
    </Panel>
  );
}
