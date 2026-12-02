import React from "react";
import { X, SlidersHorizontal } from "lucide-react";
import { useDashboardStyles } from "./dashboard/DashboardKit";

/* =========================================================================
   <FiltersBar /> — class / subject / term / year filters for analytics.

   The old version referenced a `styles` object that was never defined (crash
   on render) and its chips showed raw keys and IDs ("subject: 7"). Now:
     - labelled selects in the dashboard's form style,
     - active filters shown as removable chips with readable names
       (subject IDs are resolved to the subject name),
     - "Clear all" when anything is set.

   Props (unchanged): classes[], subjects[{id,name}], terms[], years[], filters, setFilters
   `filters` keys: class, subject, term, year (any extra keys are kept untouched).
========================================================================= */

const CSS = `
.fb { padding: 14px 16px; margin-bottom: 20px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--card); box-shadow: var(--shadow-sm); }
.fb-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
@media (max-width: 900px) { .fb-row { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 480px) { .fb-row { grid-template-columns: minmax(0, 1fr); } }
.fb-row .dc-field { margin: 0; }
.fb-chips { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--border); }
.fb-chips-label { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--text-muted); margin-right: 2px; }
.fb-chip { display: inline-flex; align-items: center; gap: 4px; height: 26px; padding: 0 4px 0 10px; border-radius: 999px;
  background: var(--primary-tint); color: var(--primary); font-size: 12px; font-weight: 500; border: 1px solid transparent; }
.fb-chip b { font-weight: 600; }
.fb-chip button { display: inline-grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; border: 0; background: transparent; color: inherit; cursor: pointer; }
.fb-chip button:hover { background: color-mix(in srgb, var(--primary) 14%, transparent); }
.fb-chip button:focus-visible { outline: 2px solid var(--primary); outline-offset: 1px; }
.fb-clear { margin-left: auto; border: 0; background: none; color: var(--text-secondary); font: inherit; font-size: 12.5px; font-weight: 500; cursor: pointer; padding: 4px 6px; border-radius: 6px; }
.fb-clear:hover { color: var(--text); background: var(--hover); }
`;

const FIELDS = [
  { key: "class", label: "Class", all: "All classes" },
  { key: "subject", label: "Subject", all: "All subjects" },
  { key: "term", label: "Term", all: "All terms" },
  { key: "year", label: "Year", all: "All years" },
];

export default function FiltersBar({ classes = [], subjects = [], terms = [], years = [], filters = {}, setFilters }) {
  useDashboardStyles();
  const set = (key, value) => setFilters({ ...filters, [key]: value });

  const options = {
    class: classes.map((c) => ({ value: String(c), label: String(c) })),
    subject: subjects.map((s) => ({ value: String(s.id), label: s.name })),
    term: terms.map((t) => ({ value: String(t), label: String(t) })),
    year: years.map((y) => ({ value: String(y), label: String(y) })),
  };
  const labelOf = (key, value) => options[key]?.find((o) => o.value === String(value))?.label ?? String(value);
  const active = FIELDS.filter((f) => filters[f.key] !== undefined && filters[f.key] !== null && filters[f.key] !== "");

  return (
    <section className="fb" aria-label="Filters">
      <style>{CSS}</style>
      <div className="fb-row">
        {FIELDS.map((f) => (
          <label key={f.key} className="dc-field">
            <span className="dc-field-label">{f.label}</span>
            <select className="dc-select" value={filters[f.key] ?? ""} onChange={(e) => set(f.key, e.target.value)}>
              <option value="">{f.all}</option>
              {options[f.key].map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
        ))}
      </div>

      {active.length > 0 && (
        <div className="fb-chips">
          <span className="fb-chips-label"><SlidersHorizontal size={13} /> Showing</span>
          {active.map((f) => (
            <span key={f.key} className="fb-chip">
              {f.label}: <b>{labelOf(f.key, filters[f.key])}</b>
              <button type="button" onClick={() => set(f.key, "")} aria-label={`Remove ${f.label} filter`}><X size={12} /></button>
            </span>
          ))}
          <button type="button" className="fb-clear"
            onClick={() => setFilters({ ...filters, ...Object.fromEntries(FIELDS.map((f) => [f.key, ""])) })}>
            Clear all
          </button>
        </div>
      )}
    </section>
  );
}
