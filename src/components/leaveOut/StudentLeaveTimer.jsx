import React from "react";
import { Timer, AlertTriangle } from "lucide-react";
import useNow from "../../hooks/useNow";
import { countdown, dueAtOf, isOutside, usedFraction, fmtDue } from "../../utils/leaveCountdown";

/* Update 89: the student's own leave countdown (Leave page and home). The clock starts when the gate
   records the exit and runs to exit time + duration; after that it counts how long they are overdue.
   offset = server clock minus this phone's clock (utils/leaveCountdown clockOffset). */

const formatMins = (m) => {
  const n = Number(m) || 0;
  if (!n) return null;
  if (n < 60) return `${n} minutes`;
  const h = n / 60;
  if (h < 24) return `${Number.isInteger(h) ? h : h.toFixed(1)} hours`;
  const d = h / 24;
  return `${Number.isInteger(d) ? d : d.toFixed(1)} days`;
};

export default function StudentLeaveTimer({ leave, offset = 0, compact = false }) {
  const out = isOutside(leave);
  const due = out ? dueAtOf(leave) : null;
  const tick = useNow(1000, !!due);
  const now = tick + offset;

  if (!out) {
    if (compact) return null;
    const d = formatMins(leave && leave.duration);
    return (
      <div className="dc-inline" style={{ marginTop: 8, padding: "6px 10px" }}>
        <Timer size={13} /> Your countdown starts when the gate records your exit{d ? `. You will have ${d}.` : "."}
      </div>
    );
  }
  if (!due) return null;
  const cd = countdown(due, now);
  const color = cd.tone === "danger" ? "var(--destructive)" : cd.tone === "warning" ? "var(--warning)" : "var(--success)";

  if (compact) {
    return (
      <span style={{ color, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
        {cd.overdue ? `Overdue ${cd.clock}` : `${cd.clock} left`} · back by {fmtDue(due, now)}
      </span>
    );
  }
  const used = usedFraction(Date.parse(leave.exit_time), due, now);
  return (
    <div
      role="timer"
      aria-label={cd.overdue ? `${cd.text}. Report back now.` : `${cd.text}. Be back by ${fmtDue(due, now)}.`}
      style={{
        marginTop: 10, padding: "12px 14px", borderRadius: "var(--radius-sm, 10px)",
        border: `1px solid color-mix(in srgb, ${color} 40%, var(--border))`,
        background: `color-mix(in srgb, ${color} 9%, var(--card))`,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "var(--text-secondary)" }}>
        {cd.overdue ? <AlertTriangle size={14} color={color} /> : <Timer size={14} color={color} />}
        {cd.overdue ? "You are overdue. Report back to the gate now." : "Time left on your leave"}
      </div>
      <div style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 30, fontWeight: 600, color, lineHeight: 1.2, margin: "4px 0", fontVariantNumeric: "tabular-nums" }}>
        {cd.overdue ? `+${cd.clock}` : cd.clock}
      </div>
      <div style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
        Out since {fmtDue(Date.parse(leave.exit_time), now)} · {cd.overdue ? "was due back" : "be back at the gate by"} {fmtDue(due, now)}
      </div>
      <div aria-hidden="true" style={{ height: 5, borderRadius: 99, background: "var(--hover)", overflow: "hidden", marginTop: 8 }}>
        <div style={{ width: `${Math.round(used * 100)}%`, height: "100%", background: color, borderRadius: 99, transition: "width 1s linear" }} />
      </div>
    </div>
  );
}
