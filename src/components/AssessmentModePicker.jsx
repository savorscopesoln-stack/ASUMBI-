import React from "react";
import { MonitorSmartphone, PenLine, Layers, Check } from "lucide-react";
import { ASSESSMENT_MODE_OPTIONS } from "../utils/assessmentMode";

/* The three ways a school can run its exams — Online, Pen and paper, or
   Blend (a mix) — as three selectable cards. Shared by the school setup
   step and the School Settings page so the choice reads the same in both.

   value: "online" | "paper" | "blend" | "" (nothing picked yet)
   onChange(mode): called when a card is pressed. */

const ICONS = { online: MonitorSmartphone, paper: PenLine, blend: Layers };

export default function AssessmentModePicker({ value, onChange, name = "Assessment mode" }) {
  return (
    <div role="radiogroup" aria-label={name} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10 }}>
      {ASSESSMENT_MODE_OPTIONS.map((opt) => {
        const Icon = ICONS[opt.mode] || Layers;
        const on = value === opt.mode;
        return (
          <button
            key={opt.mode}
            type="button"
            role="radio"
            aria-checked={on}
            data-testid={`assessment-mode-${opt.mode}`}
            onClick={() => onChange(opt.mode)}
            style={{
              textAlign: "left", cursor: "pointer", font: "inherit",
              padding: "14px 16px", borderRadius: 12,
              border: `1.5px solid ${on ? "var(--primary, #2563eb)" : "var(--border)"}`,
              background: on ? "var(--primary-soft, rgba(37,99,235,.10))" : "var(--surface, transparent)",
              color: "var(--text)",
              boxShadow: on ? "0 0 0 3px var(--primary-soft, rgba(37,99,235,.15))" : "none",
            }}
          >
            <span style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, fontSize: 15 }}>
              <Icon size={18} color="var(--primary, #2563eb)" />
              {opt.label}
              {on && <Check size={16} color="var(--success, #16a34a)" aria-label="Chosen" style={{ marginLeft: "auto" }} />}
            </span>
            <span style={{ display: "block", marginTop: 6, fontSize: 12.5, lineHeight: 1.5, color: "var(--text-muted)" }}>
              {opt.description}
            </span>
          </button>
        );
      })}
    </div>
  );
}
