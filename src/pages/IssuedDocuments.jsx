/* Issued documents (update 19, report overhaul Phase 4).
   Every official PDF the school produces (report cards, transcripts, receipts, statements, fee
   structures, analyses, lists, attendance registers, certificates...) is written to a register
   with its document number and verification code. Here an admin can search that register and
   revoke a document, for example a report card printed with a wrong mark. A revoked document
   still opens on the verify page, but it says REVOKED with the reason. */
import React, { useCallback, useEffect, useState } from "react";
import { ShieldCheck, Search, ShieldX, ExternalLink, RefreshCw } from "lucide-react";
import API from "../api";
import { getUser } from "../utils/auth";
import { Screen, PageHeader, Panel, Button, Badge, EmptyState, Skeleton } from "../components/dashboard/DashboardKit";

const DOC_TYPES = [
  ["", "All documents"],
  ["report-card", "Report cards"], ["result-slip", "Result slips"], ["transcript", "Transcripts"],
  ["exam-report", "Exam reports"], ["progress-report", "Progress reports"], ["analysis", "Exam analyses"],
  ["teacher-report", "Subject reports"], ["list", "Lists"], ["receipt", "Fee receipts"], ["statement", "Fee statements"],
  ["fee-structure", "Fee structures"], ["attendance-report", "Attendance registers"], ["practicum", "Practicum"],
  ["certificate", "Certificates"], ["gate-pass", "Gate passes"], ["leave-out", "Leave-out permits"], ["id-card", "Meal and ID cards"], ["invoice", "Invoices"], ["timetable", "Timetables"], ["document", "Other"],
];
const typeLabel = (t) => (DOC_TYPES.find(([k]) => k === t) || [t, t])[1];
const fmt = (d) => { try { return new Date(d).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }); } catch { return String(d || ""); } };
const PAGE = 50;
const tenantSlug = () => { try { return (getUser() || {}).tenant || "default"; } catch { return "default"; } };

export default function IssuedDocuments() {
  const [type, setType] = useState("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revoking, setRevoking] = useState(null); // code
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const { data } = await API.get("/documents/issued", { params: { type: type || undefined, q: query || undefined, limit: PAGE, offset } });
      setRows(Array.isArray(data?.rows) ? data.rows : []);
    } catch (e) {
      setError(e?.response?.data?.message || "The register could not be loaded.");
      setRows([]);
    } finally { setLoading(false); }
  }, [type, query, offset]);
  useEffect(() => { load(); }, [load]);

  const revoke = async (code) => {
    if (!reason.trim()) return;
    setBusy(true); setNote("");
    try {
      await API.post(`/documents/issued/${encodeURIComponent(code)}/revoke`, { reason: reason.trim() });
      setNote(`Document ${code} revoked. Anyone who checks it now sees REVOKED and your reason.`);
      setRevoking(null); setReason("");
      load();
    } catch (e) {
      setNote(e?.response?.data?.message || "The document could not be revoked.");
    } finally { setBusy(false); }
  };

  return (
    <Screen>
      <PageHeader title="Issued documents" Icon={ShieldCheck}
        desc="Every official PDF with its document number and verification code. Search it, check a document, or revoke one that was issued in error." />

      <Panel title="Register" Icon={Search}
        actions={<Button size="sm" Icon={RefreshCw} onClick={load} loading={loading}>Refresh</Button>}>
        <form className="idoc-filters" onSubmit={(e) => { e.preventDefault(); setOffset(0); setQuery(q.trim()); }}>
          <label className="dc-field"><span>Type</span>
            <select className="dc-select" aria-label="Type" value={type} onChange={(e) => { setOffset(0); setType(e.target.value); }}>
              {DOC_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          <label className="dc-field" style={{ flex: 1, minWidth: 220 }}><span>Search</span>
            <input className="dc-input" aria-label="Search" placeholder="Document no., code, title or name" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} />
          </label>
          <Button type="submit" variant="primary" Icon={Search}>Search</Button>
        </form>

        {note && <div role="status" className="dc-inline" data-tone="info" style={{ margin: "12px 0" }}>{note}</div>}
        {error && <div role="alert" className="dc-inline" data-tone="danger" style={{ margin: "12px 0" }}>{error}</div>}

        {loading ? (
          <div style={{ display: "grid", gap: 8, marginTop: 12 }}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={34} />)}</div>
        ) : !rows.length ? (
          <EmptyState Icon={ShieldCheck} title="No documents found" hint={query || type ? "Try another search or type." : "Documents appear here as soon as they are downloaded or printed."} />
        ) : (
          <div className="dc-table-wrap" style={{ marginTop: 12 }}>
            <table className="dc-table" aria-label="Issued documents">
              <thead><tr><th>Document no.</th><th>Type</th><th>Title</th><th>Holder</th><th>Issued</th><th>Status</th><th style={{ textAlign: "right" }}>Actions</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <React.Fragment key={r.code}>
                    <tr>
                      <td><b>{r.docNo}</b><div className="dc-muted" style={{ fontSize: 12, fontFamily: "monospace" }}>{r.code}</div></td>
                      <td>{typeLabel(r.type)}</td>
                      <td style={{ maxWidth: 320 }}>{r.title || "—"}</td>
                      <td>{r.holder || "—"}</td>
                      <td>{fmt(r.issuedAt)}</td>
                      <td>{r.revokedAt ? <Badge tone="danger">Revoked</Badge> : <Badge tone="success">Valid</Badge>}
                        {r.revokedAt && <div className="dc-muted" style={{ fontSize: 12 }}>{fmt(r.revokedAt)}{r.revokeReason ? ` · ${r.revokeReason}` : ""}</div>}</td>
                      <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                        <a className="dc-btn dc-btn-ghost dc-btn-sm" style={{ display: "inline-flex", alignItems: "center", gap: 4, textDecoration: "none" }} href={`/verify/doc/${encodeURIComponent(tenantSlug())}/${encodeURIComponent(r.code)}`} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Check</a>
                        {!r.revokedAt && <Button size="sm" variant="ghost" Icon={ShieldX} onClick={() => { setRevoking(revoking === r.code ? null : r.code); setReason(""); }}>Revoke</Button>}
                      </td>
                    </tr>
                    {revoking === r.code && (
                      <tr><td colSpan={7}>
                        <form className="idoc-revoke" onSubmit={(e) => { e.preventDefault(); revoke(r.code); }}>
                          <label className="dc-field" style={{ flex: 1 }}><span>Reason (shown to anyone who checks it)</span>
                            <input className="dc-input" aria-label="Reason" autoFocus maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Printed with a wrong Mathematics mark; replaced by a new copy" />
                          </label>
                          <Button type="submit" variant="danger" disabled={!reason.trim()} loading={busy}>Revoke document</Button>
                          <Button type="button" onClick={() => setRevoking(null)}>Cancel</Button>
                        </form>
                      </td></tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
          <span className="dc-muted" style={{ fontSize: 13 }}>{rows.length ? `Showing ${offset + 1}–${offset + rows.length}` : ""}</span>
          <div style={{ display: "flex", gap: 8 }}>
            <Button size="sm" disabled={offset === 0 || loading} onClick={() => setOffset(Math.max(0, offset - PAGE))}>Previous</Button>
            <Button size="sm" disabled={rows.length < PAGE || loading} onClick={() => setOffset(offset + PAGE)}>Next</Button>
          </div>
        </div>
      </Panel>
      <style>{`
.idoc-filters,.idoc-revoke{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end}
.idoc-filters .dc-field,.idoc-revoke .dc-field{display:grid;gap:4px;font-size:13px}
`}</style>
    </Screen>
  );
}
