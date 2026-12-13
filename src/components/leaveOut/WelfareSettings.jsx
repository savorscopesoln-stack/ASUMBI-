import React, { useEffect, useState } from "react";
import API from "../../api";
import { ShieldCheck, Save, Eye, Send, Sunrise } from "lucide-react";
import { Panel, Badge, Button, Skeleton, Toast } from "../dashboard/DashboardKit";

/* =========================================================================
   WELFARE SETTINGS (update 90) — Leave-out page, administrators only.
     • Safe pick-up check at the gate: off / long-stay and emergency leave / all leave.
     • Daily summary to the principal: on/off, the hour (school time) and up to 3 phones for the SMS
       copy (every administrator also gets it in the app). Preview builds today's summary; Send now
       sends it straight away.
   Backend: GET/PUT /welfare/settings, GET /welfare/summary/preview, POST /welfare/summary/send-now.
========================================================================= */
const MODES = [
  ["off", "Off", "The gate lets students out with the gate code alone."],
  ["long_emergency", "Long-stay and emergency leave", "Before the student goes out, the gate checks a code sent to the parent by SMS, or records the collector's ID."],
  ["all", "All leave", "The same check for every leave, short stays included."],
];
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const hourLabel = (h) => `${String(h).padStart(2, "0")}:00`;

export default function WelfareSettings() {
  const [s, setS] = useState(null);
  const [failed, setFailed] = useState(false);
  const [phones, setPhones] = useState("");
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState("");
  const [toast, setToast] = useState(null);
  const say = (msg, type = "success") => setToast({ msg, type, id: Date.now() });

  useEffect(() => {
    let alive = true;
    API.get("/welfare/settings", { noCache: true })
      .then((r) => { if (!alive) return; setS(r.data); setPhones((r.data?.summary_phones || []).join(", ")); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);

  if (failed) return null; // module off or no access
  const set = (k, v) => setS((x) => ({ ...x, [k]: v }));

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const r = await API.put("/welfare/settings", {
        pickup_mode: s.pickup_mode, summary_on: !!s.summary_on, summary_hour: Number(s.summary_hour), summary_phones: phones,
      });
      setS(r.data?.settings || s);
      if (r.data?.settings) setPhones((r.data.settings.summary_phones || []).join(", "));
      say(r.data?.message || "Settings saved.");
    } catch (e) {
      say(e?.response?.data?.message || "Could not save the settings.", "error");
    } finally {
      setSaving(false);
    }
  };

  const showPreview = async () => {
    if (busy) return;
    setBusy("preview");
    try {
      const r = await API.get("/welfare/summary/preview", { noCache: true });
      setPreview(r.data?.text || "");
    } catch (e) {
      say(e?.response?.data?.message || "Could not build the summary.", "error");
    } finally {
      setBusy("");
    }
  };

  const sendNow = async () => {
    if (busy) return;
    setBusy("send");
    try {
      const r = await API.post("/welfare/summary/send-now");
      setPreview(r.data?.text || preview);
      say(r.data?.message || "Summary sent.");
    } catch (e) {
      say(e?.response?.data?.message || "The summary could not be sent.", "error");
    } finally {
      setBusy("");
    }
  };

  return (
    <Panel
      title="Gate pick-up check and daily summary"
      Icon={ShieldCheck}
      desc="Who may collect a student at the gate, and the end-of-day summary for the principal."
      style={{ marginBottom: 20 }}
      actions={s?.updated_by_name ? <Badge>Last changed by {s.updated_by_name}</Badge> : null}
    >
      <Toast toast={toast} />
      {!s ? (
        <Skeleton h={120} />
      ) : (
        <div style={{ display: "grid", gap: 18 }}>
          <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 8 }}>
            <legend className="dc-field-label" style={{ marginBottom: 6 }}>Safe pick-up check at the gate</legend>
            {MODES.map(([k, label, hint]) => (
              <label key={k} style={{ display: "flex", gap: 10, alignItems: "flex-start", cursor: "pointer" }}>
                <input type="radio" name="pickup_mode" checked={s.pickup_mode === k} onChange={() => set("pickup_mode", k)} style={{ marginTop: 3 }} />
                <span><b style={{ fontWeight: 600 }}>{label}</b><br /><span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>{hint}</span></span>
              </label>
            ))}
          </fieldset>

          <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 10 }}>
            <legend className="dc-field-label" style={{ marginBottom: 6 }}><Sunrise size={14} style={{ verticalAlign: -2 }} /> Daily summary to the principal</legend>
            <label style={{ display: "flex", gap: 10, alignItems: "center", cursor: "pointer" }}>
              <input type="checkbox" checked={!!s.summary_on} onChange={(e) => set("summary_on", e.target.checked)} />
              <span>Send every day: leave-outs, students still out or overdue, visitors, fees collected and attendance.</span>
            </label>
            <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", maxWidth: 640 }}>
              <label className="dc-field">
                <span className="dc-field-label">Time</span>
                <select className="dc-input" value={s.summary_hour} onChange={(e) => set("summary_hour", Number(e.target.value))} disabled={!s.summary_on}>
                  {HOURS.map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
                </select>
              </label>
              <label className="dc-field">
                <span className="dc-field-label">SMS copy to (up to 3 phones, optional)</span>
                <input className="dc-input dc-num" value={phones} onChange={(e) => setPhones(e.target.value)} placeholder="0712345678, 0722..." disabled={!s.summary_on} />
              </label>
            </div>
            <div style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>Every administrator also gets the summary in the app.</div>
          </fieldset>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Button variant="primary" Icon={Save} loading={saving} disabled={saving} onClick={save}>Save settings</Button>
            <Button Icon={Eye} loading={busy === "preview"} disabled={!!busy} onClick={showPreview}>Preview today's summary</Button>
            <Button Icon={Send} loading={busy === "send"} disabled={!!busy} onClick={sendNow}>Send summary now</Button>
          </div>
          {preview !== null && (
            <pre style={{ margin: 0, whiteSpace: "pre-wrap", fontFamily: "inherit", fontSize: 13, lineHeight: 1.55, padding: 12, borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface-2, var(--card))" }}>
              {preview || "Nothing to report yet."}
            </pre>
          )}
        </div>
      )}
    </Panel>
  );
}
