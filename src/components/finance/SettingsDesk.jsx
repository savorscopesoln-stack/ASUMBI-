import React, { useCallback, useEffect, useMemo, useState } from "react";
import { KeyRound, Save, Eraser, FlaskConical, AlertTriangle, ShieldCheck } from "lucide-react";
import { Panel, Button, Badge, StatusCard } from "../dashboard/DashboardKit";

/* =========================================================================
   Doravo Finance → "Settings & keys"
   The place to fill in what used to be server environment variables:
   a school's M-Pesa paybill/till + Daraja secrets (choose the school at the
   top), LiveKit for Live Classes, the AI marking provider, referral reward
   amounts and the public site address. Values are stored encrypted in the
   Finance home database and override the server environment immediately —
   no server access, no restart. A value saved here wins; clearing it falls
   back to the server environment, then to the default.
   Secrets are never shown again: leave the box blank to keep the saved one.
   Backend: /api/finance/settings* (controllers/systemSettingsFinance.controller).
========================================================================= */

const when = (d) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
const errOf = (e, fb) => e?.response?.data?.message || fb;
const SOURCE = {
  settings: { label: "Saved here", tone: "success" },
  env: { label: "From the server", tone: "info" },
  default: { label: "Default", tone: "warning" },
  none: { label: "Not set", tone: "danger" },
};
const TESTABLE = { mpesa: "Test M-Pesa", livekit: "Test LiveKit", ai: "Test AI marking" };

function FieldRow({ f, draft, onDraft, onSave, onClear, busy }) {
  const src = SOURCE[f.source] || SOURCE.none;
  const dirty = f.secret ? draft !== "" : (draft ?? f.value ?? "") !== (f.value || "");
  return (
    <label className="dc-field">
      <span className="dc-field-label">
        {f.label} <span className="dc-field-hint" style={{ fontFamily: "monospace" }}>{f.key}</span>
      </span>
      <span style={{ display: "flex", gap: 8, alignItems: "flex-start", flexWrap: "wrap" }}>
        <span style={{ flex: "1 1 260px", minWidth: 0 }}>
          {f.type === "select" ? (
            <select className="dc-input" value={draft ?? f.value ?? ""} onChange={(e) => onDraft(e.target.value)}>
              {(f.options || []).map((o) => <option key={o || "(blank)"} value={o}>{o || "(blank — off)"}</option>)}
            </select>
          ) : (
            <input
              className="dc-input"
              type={f.secret ? "password" : f.type === "number" ? "number" : "text"}
              autoComplete={f.secret ? "new-password" : "off"}
              inputMode={f.type === "number" ? "decimal" : undefined}
              value={draft ?? (f.secret ? "" : f.value || "")}
              placeholder={f.secret
                ? (f.set ? "•••••••• (saved — type to replace)" : "Not set yet")
                : "Not set yet"}
              onChange={(e) => onDraft(e.target.value)}
            />
          )}
        </span>
        <span style={{ display: "flex", gap: 6, alignItems: "center", paddingTop: 2 }}>
          <Badge tone={src.tone}>{src.label}</Badge>
          <Button size="sm" type="button" Icon={Save} loading={busy === `save:${f.key}`} disabled={!dirty || busy} onClick={() => onSave(f)}>Save</Button>
          {f.source === "settings" && (
            <Button size="sm" type="button" variant="ghost" Icon={Eraser} loading={busy === `clear:${f.key}`} disabled={busy} onClick={() => onClear(f)} title="Remove the value saved here and fall back to the server environment">
              Clear
            </Button>
          )}
        </span>
      </span>
      {f.unreadable && (
        <span className="dc-field-hint" style={{ color: "var(--danger, #b42318)" }}>
          Saved, but it cannot be read — the server encryption key has changed. Type the value again to replace it.
        </span>
      )}
      {(f.help || (f.source === "settings" && f.updatedAt)) && (
        <span className="dc-field-hint">
          {f.help}
          {f.source === "settings" && f.updatedAt ? ` Saved ${when(f.updatedAt)}${f.updatedBy ? ` by ${f.updatedBy}` : ""}.` : ""}
        </span>
      )}
    </label>
  );
}

export default function SettingsDesk({ api, institutions = [] }) {
  const [tenant, setTenant] = useState("default");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState(null); // { tone, text }
  const [tests, setTests] = useState({}); // groupId -> { success, message }

  const load = useCallback(() => {
    setError("");
    api.get("/finance/settings", { params: { tenant } })
      .then((r) => { setData(r.data); setDrafts({}); })
      .catch((e) => setError(errOf(e, "Could not load the settings.")));
  }, [api, tenant]);
  useEffect(() => { load(); }, [load]);

  const tenantOptions = useMemo(() => {
    const byKey = new Map();
    byKey.set("default", "Doravo platform (all schools)");
    for (const i of institutions || []) {
      const k = String(i.tenantKey || "").toLowerCase();
      if (k) byKey.set(k, `${i.institutionName || k} (${k})`);
    }
    for (const k of data?.tenantsWithSettings || []) {
      if (!byKey.has(k)) byKey.set(k, k === "default" ? "Doravo platform (all schools)" : `${k} (has saved keys)`);
    }
    return [...byKey.entries()].map(([k, label]) => ({ value: k, label }));
  }, [institutions, data?.tenantsWithSettings]);

  const setDraft = (key, v) => setDrafts((d) => ({ ...d, [key]: v }));

  async function saveField(f) {
    setBusy(`save:${f.key}`); setNote(null);
    try {
      const r = await api.post("/finance/settings", { tenant, key: f.key, value: drafts[f.key] ?? "" });
      setNote({ tone: "success", text: r.data.message || `${f.label} saved.` });
      load();
    } catch (e) {
      setNote({ tone: "bad", text: errOf(e, "Not saved.") });
    } finally { setBusy(""); }
  }
  async function clearField(f) {
    setBusy(`clear:${f.key}`); setNote(null);
    try {
      const r = await api.post("/finance/settings", { tenant, key: f.key, clear: true });
      setNote({ tone: "success", text: r.data.message || `${f.label} cleared.` });
      load();
    } catch (e) {
      setNote({ tone: "bad", text: errOf(e, "Not cleared.") });
    } finally { setBusy(""); }
  }
  async function testGroup(groupId) {
    setBusy(`test:${groupId}`);
    try {
      const r = await api.post("/finance/settings/test", { tenant, group: groupId });
      setTests((t) => ({ ...t, [groupId]: { success: !!r.data.success, message: r.data.message || "No answer." } }));
    } catch (e) {
      setTests((t) => ({ ...t, [groupId]: { success: false, message: errOf(e, "The test failed.") } }));
    } finally { setBusy(""); }
  }

  if (error && !data) return <StatusCard error title="Could not load the settings" message={error} />;

  const groups = (data?.groups || []).filter((g) => tenant === "default" || g.scope === "tenant");
  return (
    <div>
      {!data?.masterReady && data && (
        <div className="dc-alert" role="alert" style={{ marginBottom: 14 }}>
          <AlertTriangle size={16} style={{ verticalAlign: "-3px", marginRight: 6 }} />
          No encryption master key is set on the server yet, so pastes and secrets cannot be saved safely.
          Set <strong>SETTINGS_ENCRYPTION_KEY</strong> (16+ characters) in the server environment — everything else on this page works without touching the server again.
        </div>
      )}
      {note && (
        <div className="dc-alert" data-tone={note.tone === "success" ? "success" : undefined} role="status" style={{ marginBottom: 14 }}>
          {note.text}
          <Button size="sm" variant="ghost" onClick={() => setNote(null)}>Dismiss</Button>
        </div>
      )}

      <Panel title="Settings and keys" Icon={KeyRound}
        desc="Fill in the keys Doravo needs — no server access, no restart. A value saved here wins over the server environment; clearing it falls back to the server, then to the default. Secrets are encrypted and never shown again.">
        <label className="dc-field" style={{ maxWidth: 420 }}>
          <span className="dc-field-label">Whose keys are these?</span>
          <select className="dc-input" value={tenant} onChange={(e) => { setTenant(e.target.value); setTests({}); setNote(null); }}>
            {tenantOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <span className="dc-field-hint">M-Pesa keys are per school. LiveKit, AI marking and rewards are platform-wide, under “Doravo platform”.</span>
        </label>
      </Panel>

      {groups.map((g) => (
        <Panel key={g.id} title={g.title} desc={g.desc} style={{ marginTop: 14 }}
          actions={TESTABLE[g.id] ? (
            <Button size="sm" type="button" Icon={FlaskConical} loading={busy === `test:${g.id}`} onClick={() => testGroup(g.id)}>
              {TESTABLE[g.id]}
            </Button>
          ) : undefined}>
          {tests[g.id] && (
            <div className="dc-alert" data-tone={tests[g.id].success ? "success" : undefined} role="status" style={{ marginBottom: 12 }}>
              {tests[g.id].message}
            </div>
          )}
          {g.fields.map((f) => (
            <FieldRow
              key={f.key} f={f}
              draft={drafts[f.key] ?? (f.secret ? "" : undefined)}
              onDraft={(v) => setDraft(f.key, v)}
              onSave={saveField} onClear={clearField}
              busy={busy}
            />
          ))}
        </Panel>
      ))}

      {tenant !== "default" && (
        <Panel title="Platform-wide settings" style={{ marginTop: 14 }}>
          <p className="dc-field-hint">
            Live Classes video, AI marking and referral rewards are set once for all schools.
            Choose <strong>Doravo platform</strong> above to fill them in.
          </p>
        </Panel>
      )}

      <Panel title="Server-only keys (read-only)" Icon={ShieldCheck} style={{ marginTop: 14 }}
        desc="These must stay in the server environment — Doravo cannot reach its own database, sign-ins or webhooks without them. Their values are never shown here.">
        {(data?.serverOnly || []).map((s) => (
          <div key={s.id} style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "8px 0", borderBottom: "1px solid var(--border, #e5e0da)" }}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ fontWeight: 600 }}>{s.label}</span>
              <span className="dc-field-hint" style={{ display: "block" }}>{s.help}</span>
            </span>
            <Badge tone={s.set ? "success" : "danger"}>{s.set ? "Set on the server" : "Not set"}</Badge>
          </div>
        ))}
        <p className="dc-field-hint" style={{ marginTop: 10 }}>
          SMS and email for forgot-password codes are filled in under <strong>Notification settings</strong> on the left — they already work this way.
        </p>
      </Panel>
    </div>
  );
}
