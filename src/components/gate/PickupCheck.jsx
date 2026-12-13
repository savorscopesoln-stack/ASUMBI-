import React, { useState } from "react";
import API from "../../api";
import { ShieldCheck, Send, KeyRound, IdCard, X } from "lucide-react";
import { Panel, Badge, Button } from "../dashboard/DashboardKit";

/* =========================================================================
   SAFE PICK-UP CHECK (update 90) — shown on the Gate page when the gate verify answers
   pickup_required (the school turned the check on in Welfare settings).
   Two ways to let the student out:
     • Parent's code: "Send code to parent" texts a 6-digit code to the guardian phones; the
       collector gives the code and the desk types it in.
     • Collector's ID: name, ID / passport number, relationship (and phone) are recorded. The
       guardians registered at admission are listed so the desk can compare.
   onVerify(pickup) re-runs the gate verify with { method, ... }; the exit is then recorded as usual.
========================================================================= */
const TYPE = { short_stay: "Short stay", long: "Long-stay", emergency: "Emergency" };

export default function PickupCheck({ gateCode, info, error, busy, onVerify, onCancel }) {
  const [mode, setMode] = useState(info.code_valid ? "code" : info.can_send_code ? "code" : "id");
  const [otp, setOtp] = useState("");
  const [sending, setSending] = useState(false);
  const [sentMsg, setSentMsg] = useState(info.code_valid ? "A code was already sent to the parent. Ask the collector for it." : "");
  const [sendErr, setSendErr] = useState("");
  const [form, setForm] = useState({ name: "", id_no: "", relation: "", phone: "" });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const sendCode = async () => {
    if (sending) return;
    setSending(true);
    setSendErr("");
    try {
      const r = await API.post("/gate/pickup-code", { code: gateCode });
      setSentMsg(r.data?.message || "Code sent.");
    } catch (e) {
      setSendErr(e?.response?.data?.message || "The code could not be sent.");
    } finally {
      setSending(false);
    }
  };

  return (
    <Panel
      title="Check who is collecting"
      Icon={ShieldCheck}
      desc={`${info.student_name}${info.admissionNo ? ` (${info.admissionNo})` : ""}${info.studentClass ? `, ${info.studentClass}` : ""} · ${TYPE[info.leave_type] || "Leave"} leave. The school requires a pick-up check before this student goes out.`}
      style={{ marginBottom: 20 }}
      actions={<Button size="sm" Icon={X} onClick={onCancel}>Cancel</Button>}
    >
      <div style={{ display: "flex", gap: 6, marginBottom: 14, flexWrap: "wrap" }} role="group" aria-label="Pick-up check">
        <Button size="sm" Icon={KeyRound} variant={mode === "code" ? "primary" : "secondary"} aria-pressed={mode === "code"} onClick={() => setMode("code")}>Parent's code</Button>
        <Button size="sm" Icon={IdCard} variant={mode === "id" ? "primary" : "secondary"} aria-pressed={mode === "id"} onClick={() => setMode("id")}>Collector's ID</Button>
      </div>

      {error && <div className="dc-inline" data-tone="danger" style={{ marginBottom: 12 }}>{error}</div>}

      {mode === "code" ? (
        <div style={{ display: "grid", gap: 12, maxWidth: 520 }}>
          <div style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5 }}>
            {info.can_send_code
              ? <>The parent gets a 6-digit code by SMS on {info.parent_phones.join(", ")}. Only someone the parent gives the code to can collect the student.</>
              : <>No parent phone was recorded at admission, so no code can be sent. Use <b>Collector's ID</b>.</>}
          </div>
          {info.can_send_code && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <Button size="sm" Icon={Send} loading={sending} disabled={sending} onClick={sendCode}>{sentMsg ? "Send a new code" : "Send code to parent"}</Button>
              {sentMsg && <Badge tone="success">{sentMsg}</Badge>}
            </div>
          )}
          {sendErr && <div className="dc-inline" data-tone="danger">{sendErr}</div>}
          <form
            onSubmit={(e) => { e.preventDefault(); if (otp.replace(/\D/g, "").length === 6) onVerify({ method: "code", code: otp.replace(/\D/g, "") }); }}
            style={{ display: "flex", gap: 8, alignItems: "flex-end", flexWrap: "wrap" }}
          >
            <label className="dc-field" style={{ margin: 0 }}>
              <span className="dc-field-label">Code from the parent</span>
              <input
                className="dc-input dc-num"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={7}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="6 digits"
                style={{ width: 150, letterSpacing: ".2em", fontSize: 18 }}
              />
            </label>
            <Button type="submit" variant="primary" Icon={ShieldCheck} loading={busy} disabled={busy || otp.replace(/\D/g, "").length !== 6}>Check code and let out</Button>
          </form>
        </div>
      ) : (
        <form
          onSubmit={(e) => { e.preventDefault(); onVerify({ method: "id", ...form }); }}
          style={{ display: "grid", gap: 12 }}
        >
          {info.guardians?.length > 0 && (
            <div className="dc-inline" style={{ display: "block", lineHeight: 1.6 }}>
              <b>Registered at admission:</b>{" "}
              {info.guardians.map((g, i) => (
                <span key={i}>{i ? "; " : ""}{g.name}{g.relation ? ` (${g.relation})` : ""}{g.id_no ? `, ID ${g.id_no}` : ""}</span>
              ))}
              . Compare with the collector's ID.
            </div>
          )}
          <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
            <label className="dc-field"><span className="dc-field-label">Collector's full name</span><input className="dc-input" value={form.name} onChange={set("name")} maxLength={150} /></label>
            <label className="dc-field"><span className="dc-field-label">ID or passport number</span><input className="dc-input dc-num" value={form.id_no} onChange={set("id_no")} maxLength={40} /></label>
            <label className="dc-field"><span className="dc-field-label">Relationship to the student</span><input className="dc-input" value={form.relation} onChange={set("relation")} maxLength={60} placeholder="e.g. Mother, Uncle, Driver" /></label>
            <label className="dc-field"><span className="dc-field-label">Phone (optional)</span><input className="dc-input dc-num" inputMode="tel" value={form.phone} onChange={set("phone")} maxLength={30} /></label>
          </div>
          <div><Button type="submit" variant="primary" Icon={ShieldCheck} loading={busy} disabled={busy}>Record collector and let out</Button></div>
        </form>
      )}
    </Panel>
  );
}
