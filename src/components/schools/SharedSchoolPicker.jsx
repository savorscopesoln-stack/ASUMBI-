import React, { useMemo, useState } from "react";
import { Button } from "../dashboard/DashboardKit";
import { ALWAYS_ON, MODULE_DEPENDENCIES, labelOf, needsOf, tickWithNeeds, untickWithDependents } from "../../config/componentAccess";
import { PICKER_GROUPS, PICKER_ITEMS } from "./sharedPickerItems";
const MODULE_TITLE = { core: "Core", other: "Other" };


/* =========================================================================
   update 57: the pages a NEW SHARED SCHOOL gets (Finance > Schools > Mini schools > Add shared school).
   Every page of every module, Core included, starts OFF; only the landing pages are always on.
   Ticking a page also ticks what it needs; unticking one also unticks what cannot work without it, so
   the school never has a page on without the page it relies on (config/componentAccess.js).
   Finance can change all of it later in Modules & plan and Page access.
========================================================================= */
export default function SharedSchoolPicker({ value, onChange }) {
  const [note, setNote] = useState("");
  const [q, setQ] = useState("");
  const on = value.on;
  const total = PICKER_ITEMS.length;
  const count = PICKER_ITEMS.filter((i) => on.has(i.id)).length;
  const examsOn = PICKER_ITEMS.some((i) => i.module === "exams" && on.has(i.id));
  const groups = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return PICKER_GROUPS;
    return PICKER_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => `${i.label} ${g.title}`.toLowerCase().includes(s)) })).filter((g) => g.items.length);
  }, [q]);

  const toggle = (id) => {
    if (ALWAYS_ON.has(id)) return;
    if (on.has(id)) {
      const r = untickWithDependents(on, id);
      setNote(r.removed.length ? `Also off, because they need ${labelOf(id)}: ${r.removed.map(labelOf).join(", ")}.` : "");
      onChange({ ...value, on: r.on });
    } else {
      const r = tickWithNeeds(on, id);
      setNote(r.added.length ? `Also on, because ${labelOf(id)} needs them: ${r.added.map(labelOf).join(", ")}.` : "");
      onChange({ ...value, on: r.on });
    }
  };
  const setGroup = (g, want) => {
    let next = new Set(on);
    for (const i of g.items) next = want ? tickWithNeeds(next, i.id).on : untickWithDependents(next, i.id).on;
    setNote("");
    onChange({ ...value, on: next });
  };

  return (
    <div data-testid="shared-picker">
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", margin: "4px 0 8px" }}>
        <b style={{ fontSize: 13.5 }}>Pages this school gets</b>
        <span className="dc-num" style={{ fontSize: 12.5, color: "var(--text-muted)" }} data-testid="shared-picker-count">{count} of {total} on</span>
        <input className="dc-input" style={{ flex: "1 1 200px", maxWidth: 320 }} placeholder="Search pages" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search pages" />
      </div>
      <div style={{ color: "var(--text-muted)", fontSize: 12.5, marginBottom: 8, lineHeight: 1.5 }}>
        Everything starts off. Tick only what the school needs: fewer pages means less work for the server.
        Dashboards are always on. You can change this later in Modules &amp; plan and Page access.
      </div>
      {note && <div className="dc-alert dc-alert-info" style={{ fontSize: 12.5, marginBottom: 8 }} data-testid="shared-picker-note">{note}</div>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))", gap: 10 }}>
        {groups.map((g) => {
          const n = g.items.filter((i) => on.has(i.id)).length;
          return (
            <div key={`${g.module}-${g.title}`} style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 10, background: "var(--card-elevated)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 6, alignItems: "baseline" }}>
                <b style={{ fontSize: 13.5 }}>{g.title}</b>
                <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{MODULE_TITLE[g.module] || "Module"} · {n}/{g.items.length}</span>
              </div>
              {g.module !== "core" && g.module !== "other" && MODULE_DEPENDENCIES[g.module] && (
                <div style={{ fontSize: 11.5, color: "var(--text-muted)", margin: "2px 0 4px", lineHeight: 1.4 }}>Off: {MODULE_DEPENDENCIES[g.module]}</div>
              )}
              <div style={{ display: "flex", gap: 6, margin: "4px 0" }}>
                <Button size="sm" type="button" onClick={() => setGroup(g, true)}>All on</Button>
                <Button size="sm" type="button" onClick={() => setGroup(g, false)}>All off</Button>
              </div>
              {g.items.map((i) => {
                const locked = ALWAYS_ON.has(i.id);
                const needs = needsOf(i.id);
                return (
                  <label key={i.id} style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "3px 0", fontSize: 13, cursor: locked ? "not-allowed" : "pointer", opacity: locked ? 0.65 : 1 }}>
                    <input type="checkbox" checked={on.has(i.id)} disabled={locked} onChange={() => toggle(i.id)} data-id={i.id} />
                    <span style={{ minWidth: 0 }}>
                      {i.label}
                      {locked && <span style={{ color: "var(--text-muted)" }}> · always on</span>}
                      {!locked && needs.length > 0 && <span style={{ display: "block", fontSize: 11.5, color: "var(--text-muted)" }}>Needs {needs.map(labelOf).join(", ")}</span>}
                    </span>
                  </label>
                );
              })}
              {g.module === "exams" && examsOn && (
                <label style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "6px 0 0", fontSize: 13, borderTop: "1px dashed var(--border)", marginTop: 4 }}>
                  <input type="checkbox" checked={!!value.ai} onChange={(e) => onChange({ ...value, ai: e.target.checked })} />
                  <span>AI marking add-on<span style={{ display: "block", fontSize: 11.5, color: "var(--text-muted)" }}>Off keeps the AI marking worker away from this school.</span></span>
                </label>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
