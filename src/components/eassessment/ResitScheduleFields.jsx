import React from "react";
import { Clock, CalendarClock } from "lucide-react";
import { eatInput, eatInputToIso } from "../../utils/resitSchedule";

export default function ResitScheduleFields({ value, onChange, prefix = "resit", error = "" }) {
  const set = (patch) => onChange({ ...value, ...patch });
  const changeStart = (starts) => {
    const start = eatInputToIso(starts);
    const expiry = eatInputToIso(value.expires);
    if (start && (!expiry || new Date(expiry) <= new Date(start))) set({ starts, expires: eatInput(new Date(new Date(start).getTime() + 24 * 60 * 60 * 1000)) });
    else set({ starts });
  };
  const now = eatInput();
  const quick = (minutes) => {
    const start = value.mode === "later" ? eatInputToIso(value.starts) : null;
    const base = start ? new Date(start).getTime() : Date.now();
    set({ expires: eatInput(new Date(base + minutes * 60_000)) });
  };
  return (
    <fieldset style={{ margin: "12px 0 16px", padding: 0, border: 0, minWidth: 0 }}>
      <legend style={{ fontSize: 13, fontWeight: 700, color: "var(--text)", marginBottom: 8 }}>When can students take the resit?</legend>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 10 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "var(--text)", cursor: "pointer" }}>
          <input type="radio" name={`${prefix}-start-mode`} checked={value.mode === "now"} onChange={() => set({ mode: "now", starts: "" })} /> Start now
        </label>
        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "var(--text)", cursor: "pointer" }}>
          <input type="radio" name={`${prefix}-start-mode`} checked={value.mode === "later"} onChange={() => set({ mode: "later" })} /> Schedule for later
        </label>
      </div>
      {value.mode === "later" && <label className="dc-field" htmlFor={`${prefix}-starts`} style={{ marginBottom: 10 }}>
        <span className="dc-field-label"><CalendarClock size={13} style={{ verticalAlign: "middle", marginRight: 5 }} />Resit starts (EAT)</span>
        <input id={`${prefix}-starts`} className="dc-input" type="datetime-local" value={value.starts} min={now} onChange={(e) => changeStart(e.target.value)} required />
      </label>}
      <label className="dc-field" htmlFor={`${prefix}-expires`}>
        <span className="dc-field-label"><Clock size={13} style={{ verticalAlign: "middle", marginRight: 5 }} />Resit expires (EAT)</span>
        <input id={`${prefix}-expires`} className="dc-input" type="datetime-local" value={value.expires} min={value.mode === "later" && value.starts ? value.starts : now} onChange={(e) => set({ expires: e.target.value })} required />
      </label>
      <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginTop: 8 }} aria-label="Quick expiry options">
        {[{ m: 30, label: "+30 min" }, { m: 60, label: "+1 hour" }, { m: 1440, label: "+1 day" }].map((o) => <button key={o.m} type="button" className="dc-btn dc-btn-secondary dc-btn-sm" onClick={() => quick(o.m)}>{o.label}</button>)}
      </div>
      <p className="dc-field-hint" style={{ marginTop: 8 }}>Access closes automatically at expiry. Students already sitting get only the remaining time.</p>
      {error && <p role="alert" style={{ margin: "8px 0 0", color: "var(--destructive)", fontSize: 12.5 }}>{error}</p>}
    </fieldset>
  );
}
