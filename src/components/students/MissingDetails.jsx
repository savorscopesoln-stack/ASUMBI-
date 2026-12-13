import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, ClipboardList, Pencil, Save, ArrowRight, ExternalLink, CheckCircle2, Info, RefreshCw } from "lucide-react";
import API from "../../api";
import { Panel, Button, Badge, Skeleton, EmptyState } from "../dashboard/DashboardKit";
import { RELATIONSHIPS, BLOOD_GROUPS, KENYA_COUNTIES } from "../admissions/admissionsApi";

/* Update 90: Students ▸ Missing details.
   Every field of the admission form is checked for every current student (leavers are not listed). Pick a field
   ("who has no guardian phone?"), a class, or search, then "Fill in" opens the student's missing fields only and
   saves just what you type (nothing else on the record changes). Photo and admission number are listed but are
   set on the student's admission record (they have their own steps).
   Backend: GET /api/admissions/missing/list, PATCH /api/admissions/:id/details (backend/utils/admissions.js). */

const SELECTS = {
  gender: ["Male", "Female"],
  residence: [["boarder", "Boarder"], ["day", "Day scholar"]],
  blood_group: BLOOD_GROUPS,
  county: KENYA_COUNTIES,
  guardian1_relationship: RELATIONSHIPS, guardian2_relationship: RELATIONSHIPS, guardian3_relationship: RELATIONSHIPS,
};
const DATES = new Set(["date_of_birth", "admission_date"]);
const LONG = new Set(["home_address", "medical_conditions", "allergies", "special_needs"]);
const inputType = (k) => (DATES.has(k) ? "date" : /phone$/.test(k) ? "tel" : /email$/.test(k) ? "email" : k === "yearOfStudy" ? "number" : "text");

function FieldInput({ field, value, onChange }) {
  const id = `md-${field.key}`;
  const opts = SELECTS[field.key];
  const label = <span className="dc-field-label">{field.label}</span>;
  if (opts) {
    return (
      <label className="dc-field" htmlFor={id}>{label}
        <select id={id} className="dc-input" value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">Choose…</option>
          {opts.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o} value={o}>{o}</option>))}
        </select>
      </label>
    );
  }
  if (LONG.has(field.key)) {
    return (
      <label className="dc-field md-wide" htmlFor={id}>{label}
        <textarea id={id} className="dc-input" rows={2} value={value} onChange={(e) => onChange(e.target.value)} />
      </label>
    );
  }
  return (
    <label className="dc-field" htmlFor={id}>{label}
      <input id={id} className="dc-input" type={inputType(field.key)} value={value} onChange={(e) => onChange(e.target.value)}
        {...(field.key === "yearOfStudy" ? { min: 1, max: 12 } : {})}
        {...(/phone$/.test(field.key) ? { placeholder: "07XX XXX XXX", inputMode: "tel" } : {})}
        max={field.key === "date_of_birth" ? new Date().toISOString().slice(0, 10) : undefined} />
    </label>
  );
}

/* Fill in one student's missing fields. Opens in place of the list (no popup); Save is in the sticky panel head. */
function FillIn({ row, fields, onSaved, onBack, nextRow, notify }) {
  const navigate = useNavigate();
  const [vals, setVals] = useState({});
  const [busy, setBusy] = useState(false);
  const byKey = useMemo(() => Object.fromEntries(fields.map((f) => [f.key, f])), [fields]);
  const editable = row.missing.map((k) => byKey[k]).filter((f) => f && f.editable);
  const listed = row.missing.map((k) => byKey[k]).filter((f) => f && !f.editable);
  const groups = [...new Set(editable.map((f) => f.group))];
  const filled = Object.entries(vals).filter(([, v]) => String(v).trim() !== "");

  const save = async (goNext) => {
    if (!filled.length) { notify("Type at least one detail first.", "error"); return; }
    setBusy(true);
    try {
      const r = await API.patch(`/admissions/${row.id}/details`, Object.fromEntries(filled.map(([k, v]) => [k, String(v).trim()])));
      notify(r.data?.message || "Saved.");
      onSaved(goNext ? nextRow : null);
    } catch (e) {
      notify(e?.response?.data?.message || "Could not save. Try again.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel
      title={`Fill in: ${row.name}`}
      Icon={Pencil}
      desc={`${row.admissionNo || "No admission number yet"} · ${row.studentClass || "No class"} · ${row.missing.length} missing`}
      actions={
        <>
          <Button onClick={onBack} disabled={busy}>Back to the list</Button>
          {nextRow && <Button Icon={ArrowRight} onClick={() => save(true)} loading={busy} disabled={busy || !filled.length}>Save and next</Button>}
          <Button variant="primary" Icon={Save} onClick={() => save(false)} loading={busy} disabled={busy || !filled.length}>Save</Button>
        </>
      }
    >
      {editable.length === 0 && <div className="dc-muted">Nothing here can be typed in: see below.</div>}
      {groups.map((g) => (
        <fieldset key={g} className="md-group">
          <legend>{g}</legend>
          <div className="md-grid">
            {editable.filter((f) => f.group === g).map((f) => (
              <FieldInput key={f.key} field={f} value={vals[f.key] ?? ""} onChange={(v) => setVals((s) => ({ ...s, [f.key]: v }))} />
            ))}
          </div>
        </fieldset>
      ))}
      {listed.length > 0 && (
        <div className="dc-alert" style={{ marginTop: 12 }}>
          <Info size={15} />
          <span>
            Also missing: <b>{listed.map((f) => f.label.toLowerCase()).join(" and ")}</b>. Set {listed.length === 1 ? "it" : "them"} on the student's admission record.{" "}
            <Button size="sm" variant="ghost" Icon={ExternalLink} onClick={() => navigate(`/admissions?tab=register&id=${row.id}`)}>Open the record</Button>
          </span>
        </div>
      )}
      <div className="dc-muted" style={{ fontSize: 12.5, marginTop: 10 }}>Only the boxes you fill are saved. Leave a box empty if you don't know it yet.</div>
    </Panel>
  );
}

export default function MissingDetails({ notify, onCount }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState("");
  const [tick, setTick] = useState(0);
  const [field, setField] = useState("");
  const [cls, setCls] = useState("");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    let alive = true;
    API.get("/admissions/missing/list", { noCache: true })
      .then((r) => { if (alive) { setData(r.data); setFailed(""); } })
      .catch((e) => { if (alive) setFailed(e?.response?.data?.message || "Could not load the missing details."); });
    return () => { alive = false; };
  }, [tick]);
  const reload = () => setTick((n) => n + 1);

  const fields = useMemo(() => data?.fields || [], [data]);
  const all = useMemo(() => data?.rows || [], [data]);
  const withGaps = useMemo(() => all.filter((r) => r.missing.length), [all]);
  useEffect(() => { if (onCount && data) onCount(withGaps.length); }, [onCount, data, withGaps.length]);
  const labelOf = useMemo(() => Object.fromEntries(fields.map((f) => [f.key, f.label])), [fields]);
  const classes = useMemo(() => [...new Set(all.map((r) => r.studentClass).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })), [all]);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return withGaps.filter((r) => (!field || r.missing.includes(field))
      && (!cls || r.studentClass === cls)
      && (!term || String(r.name || "").toLowerCase().includes(term) || String(r.admissionNo || "").toLowerCase().includes(term)));
  }, [withGaps, field, cls, q]);

  const groups = useMemo(() => [...new Set(fields.map((f) => f.group))], [fields]);
  const open = openId ? all.find((r) => r.id === openId) : null;
  const idx = open ? shown.findIndex((r) => r.id === open.id) : -1;
  const nextRow = idx >= 0 ? shown[idx + 1] || null : null;

  return <><style>{MD_CSS}</style>{body()}</>;

  function body() {
  if (failed && !data) {
    return (
      <Panel title="Missing details" Icon={ClipboardList}>
        <EmptyState title="Could not load" hint={failed}><Button Icon={RefreshCw} onClick={reload}>Try again</Button></EmptyState>
      </Panel>
    );
  }

  if (open) {
    return (
      <FillIn key={open.id} row={open} fields={fields} nextRow={nextRow} notify={notify}
        onBack={() => setOpenId(null)}
        onSaved={(next) => { setOpenId(next ? next.id : null); reload(); }} />
    );
  }

  const complete = all.length - withGaps.length;
  const top = [...fields].filter((f) => f.missing > 0).sort((a, b) => b.missing - a.missing).slice(0, 5);

  return (
    <Panel
      title="Missing details"
      Icon={ClipboardList}
      desc={!data ? "Loading…" : `${withGaps.length} of ${all.length} current students have gaps · ${complete} complete${field ? ` · showing: no ${labelOf[field]?.toLowerCase()}` : ""}`}
      actions={<Button size="sm" Icon={RefreshCw} onClick={reload}>Refresh</Button>}
    >
      <div className="tc-toolbar">
        <div className="dc-input-wrap" style={{ flex: "0 1 320px" }}>
          <Search size={15} />
          <input className="dc-input" placeholder="Search by name or admission number" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search students with missing details" />
        </div>
        <select className="dc-input" style={{ width: "auto", minWidth: 220 }} value={field} onChange={(e) => setField(e.target.value)} aria-label="Missing field">
          <option value="">Any missing detail</option>
          {groups.map((g) => (
            <optgroup key={g} label={g}>
              {fields.filter((f) => f.group === g).map((f) => <option key={f.key} value={f.key}>No {f.label.toLowerCase()} ({f.missing})</option>)}
            </optgroup>
          ))}
        </select>
        <select className="dc-input" style={{ width: "auto", minWidth: 160 }} value={cls} onChange={(e) => setCls(e.target.value)} aria-label="Class">
          <option value="">All classes</option>
          {classes.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        {(field || cls || q) && <Button size="sm" variant="ghost" onClick={() => { setField(""); setCls(""); setQ(""); }}>Clear</Button>}
      </div>

      {data && top.length > 0 && (
        <div className="md-top" aria-label="Most often missing">
          <span className="dc-muted" style={{ fontSize: 12.5 }}>Most often missing:</span>
          {top.map((f) => (
            <button key={f.key} type="button" className={`md-chip${field === f.key ? " is-on" : ""}`} onClick={() => setField(field === f.key ? "" : f.key)}>
              {f.label} <b>{f.missing}</b>
            </button>
          ))}
        </div>
      )}

      {!data ? (
        <div style={{ display: "grid", gap: 8 }}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={38} />)}</div>
      ) : withGaps.length === 0 ? (
        <EmptyState Icon={CheckCircle2} title="Every record is complete" hint="All current students have every admission detail filled in." />
      ) : shown.length === 0 ? (
        <EmptyState title="No student matches" hint="Change the field, class or search." />
      ) : (
        <div className="dc-table-wrap">
          <table className="dc-table" aria-label="Students with missing details">
            <thead>
              <tr><th>Student</th><th>Adm. no.</th><th>Class</th><th>Missing</th><th>What is missing</th><th aria-label="Actions" /></tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const names = r.missing.map((k) => labelOf[k] || k);
                return (
                  <tr key={r.id}>
                    <td style={{ fontWeight: 600 }}>{r.name}</td>
                    <td>{r.admissionNo || <span className="dc-muted">Pending</span>}</td>
                    <td>{r.studentClass || "—"}</td>
                    <td><Badge tone={r.missing.length > 10 ? "danger" : r.missing.length > 3 ? "warning" : undefined}>{r.missing.length}</Badge></td>
                    <td className="md-names">
                      {names.slice(0, 6).join(", ")}{names.length > 6 && <span className="dc-muted">{` +${names.length - 6} more`}</span>}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <Button size="sm" Icon={Pencil} onClick={() => setOpenId(r.id)}>Fill in</Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
  }
}

const MD_CSS = `
.md-top { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 0 0 12px; }
.md-chip { border: 1px solid var(--border); background: var(--card); color: var(--text-secondary); border-radius: 999px;
  padding: 4px 10px; font-size: 12.5px; cursor: pointer; display: inline-flex; gap: 6px; align-items: center; }
.md-chip:hover { background: var(--hover); }
.md-chip.is-on { background: var(--primary-tint); color: var(--text); border-color: var(--primary); }
.dc-table td.md-names { font-size: 13px; color: var(--text-secondary); white-space: normal; min-width: 220px; max-width: 420px; line-height: 1.4; }
.md-group { border: 1px solid var(--border); border-radius: var(--radius-sm, 10px); padding: 10px 14px 14px; margin: 0 0 12px; }
.md-group legend { font-weight: 600; padding: 0 6px; color: var(--text); }
.md-grid { display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); }
.md-wide { grid-column: 1 / -1; }
`;
