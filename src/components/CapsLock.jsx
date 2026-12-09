/* "Caps Lock is on" note shown under a password box (update 49). The state comes from useCapsLock()
   in utils/capsLock.js. */
import React from "react";

export function CapsLockNote({ on, id, style }) {
  if (!on) return null;
  return (
    <span
      id={id}
      role="status"
      aria-live="polite"
      className="dc-field-hint dc-capslock"
      data-tone="warning"
      style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 600, color: "var(--warning, #b45309)", ...style }}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3 4 12h4v4h8v-4h4z" /><path d="M8 20h8" />
      </svg>
      Caps Lock is on
    </span>
  );
}
