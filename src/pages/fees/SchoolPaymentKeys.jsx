import React, { useCallback, useEffect, useState } from "react";
import { KeyRound, Save, Eraser, FlaskConical, AlertTriangle } from "lucide-react";
import API from "../../api";
import { Button, Badge } from "../../components/dashboard/DashboardKit";
import { FEES_BASE, errMsg } from "../../utils/studentFees";

/* Fees ▸ Banks & M-Pesa ▸ "Daraja keys for this school".
   The bursar types the school's own Daraja app keys here; they are stored
   encrypted (Finance home DB, utils/systemSettings) and used immediately —
   no server env edits, no restart. Finance's Settings & keys desk sees and
   can override the very same values. Secrets are never shown again: a
   blank box keeps the saved secret; Clear falls back to the server value. */
const SOURCE = {
  settings: { label: "Saved here", tone: "success" },
  env: { label: "From the server", tone: "info" },
  default: { label: "Default", tone: "warning" },
  none: { label: "Not set", tone: "danger" },
};

export default function SchoolPaymentKeys({ notify }) {
  const [fields, setFields] = useState(null);
  const [masterReady, setMasterReady] = useState(true);
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState("");
  const [testNote, setTestNote] = useState(null); // { success, message }

  const load = useCallback(() => {
    API.get(`${FEES_BASE}/admin/payment-keys`)
      .then((r) => { setFields(r.data.fields || []); setMasterReady(r.data.masterReady !== false); setDrafts({}); })
      .catch(() => setFields([]));
  }, []);
  useEffect(() => { load(); }, [load]);

  const setDraft = (k, v) => setDrafts((d) => ({ ...d, [k]: v }));
  async function act(kind, f) {
    setBusy(`${kind}:${f.key}`);
    try {
      const r = await API.post(`${FEES_BASE}/admin/payment-keys`, kind === "clear" ? { key: f.key, clear: true } : { key: f.key, value: drafts[f.key] ?? "" });
      notify?.(r.data.message || "Saved.");
      load();
    } catch (e) { notify?.(errMsg(e, "Not saved."), "bad"); }
    finally { setBusy(""); }
  }
  async function testKeys() {
    setBusy("test"); setTestNote(null);
    try {
      const r = await API.post(`${FEES_BASE}/admin/payment-keys/test`, {});
      setTestNote({ success: !!r.data.success, message: r.data.message || "No answer." });
    } catch (e) {
      setTestNote({ success: false, message: errMsg(e, "The test failed.") });
    } finally { setBusy(""); }
  }

  if (!fields) return null;
  return (
    <div style={{ marginTop: 18, borderTop: "1px solid var(--border)", paddingTop: 14 }}>
      <h4 style={{ margin: "0 0 4px", display: "flex", alignItems: "center", gap: 8 }}>
        <KeyRound size={16} /> Daraja keys for this school
      </h4>
      <p className="fc-row-sub" style={{ marginTop: 0 }}>
        Fill these in here — they are encrypted and work at once. (Doravo Finance can also set them for you; it is the same store.)
      </p>
      {!masterReady && (
        <div className="dc-inline" data-tone="warning" style={{ marginBottom: 12 }}>
          <AlertTriangle size={15} />
          <span className="dc-inline-text">Secrets cannot be saved yet: the server has no encryption master key. Ask Doravo Finance to set SETTINGS_ENCRYPTION_KEY on the server.</span>
        </div>
      )}
      {testNote && (
        <div className="dc-inline" data-tone={testNote.success ? "success" : "danger"} style={{ marginBottom: 12 }}>
          <FlaskConical size={15} />
          <span className="dc-inline-text">{testNote.message}</span>
        </div>
      )}
      <div className="dc-form-2">
        {fields.map((f) => {
          const src = SOURCE[f.source] || SOURCE.none;
          const draft = drafts[f.key];
          const dirty = f.secret ? !!draft : (draft ?? f.value ?? "") !== (f.value || "");
          return (
            <label className="dc-field" key={f.key}>
              <span className="dc-field-label">{f.label} <Badge tone={src.tone}>{src.label}</Badge></span>
              {f.type === "select" ? (
                <select className="dc-input" value={draft ?? f.value ?? ""} onChange={(e) => setDraft(f.key, e.target.value)}>
                  {(f.options || []).map((o) => <option key={o || "(blank)"} value={o}>{o || "(blank — off)"}</option>)}
                </select>
              ) : (
                <input
                  className="dc-input" type={f.secret ? "password" : "text"} autoComplete={f.secret ? "new-password" : "off"}
                  value={draft ?? (f.secret ? "" : f.value || "")}
                  placeholder={f.secret ? (f.set ? "•••••••• (saved — type to replace)" : "Not set yet") : "Not set yet"}
                  onChange={(e) => setDraft(f.key, e.target.value)}
                />
              )}
              {f.help && <span className="dc-field-hint">{f.help}</span>}
              <span style={{ display: "flex", gap: 6 }}>
                <Button size="sm" Icon={Save} loading={busy === `save:${f.key}`} disabled={!dirty || !!busy} onClick={() => act("save", f)}>Save</Button>
                {f.source === "settings" && (
                  <Button size="sm" variant="ghost" Icon={Eraser} loading={busy === `clear:${f.key}`} disabled={!!busy} onClick={() => act("clear", f)}>Clear</Button>
                )}
              </span>
            </label>
          );
        })}
      </div>
      <div style={{ marginTop: 10 }}>
        <Button size="sm" Icon={FlaskConical} loading={busy === "test"} onClick={testKeys}>Test M-Pesa</Button>
      </div>
    </div>
  );
}
