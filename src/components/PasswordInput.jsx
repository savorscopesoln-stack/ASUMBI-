import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

/* =========================================================================
   <PasswordInput … /> — accessible password field with a visibility toggle.
   Purely presentational — value/onChange are controlled by the parent form,
   so it doesn't touch auth state or logic.

   Was: no focus state at all (outline: none, nothing in its place), a bold
   label, a 46px field with radius 11 and an eye button with no hover/focus.
   Now: the dashboard's field — 500-weight label, 44px input with radius 10,
   a primary border + soft ring on focus, a hover state, and an eye button
   with hover and a visible keyboard focus ring. Caps Lock is announced under
   the field while typing ("Caps Lock is on"), because it is the most common
   cause of "wrong password".

   The named export `authStyles` keeps the same keys (label, input, eyeBtn) so
   other auth forms that spread it onto their own inputs keep working; the
   focus ring for those comes from adding className="pi-input" (optional).

   Props (unchanged): id, label, value, onChange, autoComplete, required,
   inputStyle, wrapStyle.
========================================================================= */

const CSS = `
.pi-input:hover { border-color: var(--border-strong, var(--border)) !important; }
.pi-input:focus { border-color: var(--primary) !important; box-shadow: 0 0 0 3px var(--primary-tint, rgba(139,30,45,.12)); }
.pi-eye:hover { background: var(--hover, rgba(0,0,0,.05)) !important; color: var(--text) !important; }
.pi-eye:focus-visible { outline: 2px solid var(--primary); outline-offset: 0; }
.pi-caps { margin: 0; font-size: 12.5px; font-weight: 500; color: var(--warning, #b45309); }
`;

export default function PasswordInput({
  id = "password",
  label = "Password",
  value,
  onChange,
  autoComplete = "current-password",
  required = true,
  inputStyle,
  wrapStyle,
}) {
  const [visible, setVisible] = useState(false);
  const [caps, setCaps] = useState(false);
  const readCaps = (e) => { if (typeof e.getModifierState === "function") setCaps(e.getModifierState("CapsLock")); };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, ...wrapStyle }}>
      <style>{CSS}</style>
      <label htmlFor={id} style={authStyles.label}>{label}</label>
      <div style={{ position: "relative" }}>
        <input
          id={id}
          className="pi-input"
          type={visible ? "text" : "password"}
          value={value}
          onChange={onChange}
          onKeyDown={readCaps}
          onKeyUp={readCaps}
          onBlur={() => setCaps(false)}
          autoComplete={autoComplete}
          required={required}
          aria-describedby={caps ? `${id}-caps` : undefined}
          style={{ ...authStyles.input, paddingRight: 44, ...inputStyle }}
        />
        <button
          type="button"
          className="pi-eye"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          aria-controls={id}
          title={visible ? "Hide password" : "Show password"}
          style={authStyles.eyeBtn}
        >
          {visible ? <EyeOff size={17} strokeWidth={2} /> : <Eye size={17} strokeWidth={2} />}
        </button>
      </div>
      {caps && <p id={`${id}-caps`} className="pi-caps" role="status">Caps Lock is on</p>}
    </div>
  );
}

const authStyles = {
  label: {
    fontSize: 13,
    fontWeight: 500,
    color: "var(--text-secondary)",
  },
  input: {
    width: "100%",
    height: 44,
    padding: "0 14px",
    background: "var(--card)",
    border: "1px solid var(--border)",
    borderRadius: 10,
    color: "var(--text)",
    fontSize: 14.5,
    fontFamily: "inherit",
    outline: "none",
    boxSizing: "border-box",
    transition: "border-color 0.15s ease, box-shadow 0.15s ease",
  },
  eyeBtn: {
    position: "absolute",
    right: 5,
    top: "50%",
    transform: "translateY(-50%)",
    background: "transparent",
    border: "none",
    color: "var(--text-muted)",
    width: 34,
    height: 34,
    borderRadius: 8,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    transition: "background-color 0.15s ease, color 0.15s ease",
  },
};

export { authStyles };
