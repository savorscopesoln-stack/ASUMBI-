import React, { useCallback, useEffect, useState } from "react";
import { HeartPulse, Server, Database, AlertTriangle, RefreshCw, History, KeyRound, LogIn } from "lucide-react";
import { Panel, Button, Badge, MetricStrip, StatusCard } from "../dashboard/DashboardKit";

/* =========================================================================
   Doravo Finance → "Health & webhooks"
   Are the schools' databases up? Are M-Pesa prompts completing? Who changed
   a key? Tenant databases are pinged live, STK intents stuck pending for
   more than 5 minutes are listed with a one-press Safaricom re-check, and
   the Settings & keys change history is shown. Backend:
   GET /finance/health/overview, POST /finance/health/stk-retry.
========================================================================= */

const when = (d) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
const num = (n) => Number(n || 0).toLocaleString("en-KE");
const errOf = (e, fb) => e?.response?.data?.message || fb;
const mins = (s) => Math.max(0, Math.round((Date.now() - new Date(s).getTime()) / 60000));

export default function HealthDesk({ api }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [retrying, setRetrying] = useState("");
  const [note, setNote] = useState(null); // { tone, text }

  const load = useCallback(() => {
    setBusy(true); setError("");
    api.get("/finance/health/overview")
      .then((r) => setData(r.data))
      .catch((e) => setError(errOf(e, "Could not load the health overview.")))
      .finally(() => setBusy(false));
  }, [api]);
  useEffect(() => { load(); }, [load]);

  async function retry(tenant, intent) {
    const id = `${tenant}:${intent.id}`;
    setRetrying(id); setNote(null);
    try {
      const r = await api.post("/finance/health/stk-retry", { tenant, intentId: intent.id });
      setNote({ tone: "success", text: `${tenant}: ${r.data.message || "checked"}` });
      load();
    } catch (e) {
      setNote({ tone: "bad", text: `${tenant}: ${errOf(e, "The re-check failed.")}` });
    } finally { setRetrying(""); }
  }

  if (error && !data) return <StatusCard error title="Could not load health" message={error} />;
  const s = data?.summary || {};
  const tenants = data?.tenants || [];

  return (
    <div>
      <MetricStrip loading={busy && !data} items={[
        { label: "School databases up", value: `${s.tenantsUp ?? "—"}/${tenants.length || "—"}`, Icon: Database, foot: s.tenantsDown ? `${s.tenantsDown} down — see below` : "every school answering" },
        { label: "M-Pesa prompts stuck", value: num(s.stuckCount), Icon: AlertTriangle, foot: "pending over 5 minutes" },
        { label: "Failed sign-ins (24h)", value: num(s.failedLogins24h), Icon: LogIn, foot: `${num(s.linkEvents24h)} link events in 24h` },
        { label: "Keys saved at desks", value: num(s.settingsSaved), Icon: KeyRound, foot: "encrypted, in Settings & keys" },
      ]} />

      {note && (
        <div className="dc-alert" data-tone={note.tone === "success" ? "success" : undefined} role="status" style={{ margin: "14px 0" }}>
          {note.text}
          <Button size="sm" variant="ghost" onClick={() => setNote(null)}>Dismiss</Button>
        </div>
      )}

      <Panel title="School databases and stuck payments" Icon={HeartPulse} style={{ marginTop: 14 }}
        desc="Each school database is pinged live. A stuck payment is an M-Pesa prompt still pending after 5 minutes — press Re-check to ask Safaricom about it."
        actions={<Button size="sm" Icon={RefreshCw} loading={busy} onClick={load}>Refresh</Button>}>
        {data?.server && (
          <p className="dc-field-hint" style={{ marginTop: 0 }}>
            Server up {num(Math.floor((data.server.uptimeSec || 0) / 3600))}h · Node {data.server.node} · {num(data.server.memoryMB)} MB · checked {when(data.server.now)}
          </p>
        )}
        {!tenants.length && <p className="dc-field-hint">No school databases are configured on this server yet.</p>}
        {tenants.map((t) => (
          <div key={t.tenant} style={{ padding: "10px 0", borderTop: "1px solid var(--border, #e5e0da)" }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <strong>{t.tenant}</strong>
              {t.ok
                ? <Badge tone={t.ms > 800 ? "warning" : "success"}>Up · {t.ms}ms</Badge>
                : <Badge tone="danger">Down{t.error ? ` — ${t.error}` : ""}</Badge>}
              {t.stuck?.length > 0 && <Badge tone="warning">{t.stuck.length} stuck payment{t.stuck.length === 1 ? "" : "s"}</Badge>}
            </div>
            {(t.stuck || []).map((it) => (
              <div key={it.id} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 6, fontSize: 13 }}>
                <span>
                  KES {num(it.amount)} · {it.channel || "mpesa_stk"} · waiting {mins(it.created_at)} min
                  {it.result_desc ? ` · ${it.result_desc}` : ""}
                </span>
                <Button size="sm" loading={retrying === `${t.tenant}:${it.id}`} disabled={!!retrying}
                  onClick={() => retry(t.tenant, it)}>
                  Re-check with Safaricom
                </Button>
              </div>
            ))}
          </div>
        ))}
      </Panel>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))", gap: 14, marginTop: 14 }}>
        <Panel title="Settings & keys — change history" Icon={History}
          desc="Who changed which key or bank detail, and when. Values themselves are never shown.">
          {(data?.settingsAudit || []).length ? (data.settingsAudit || []).map((a) => (
            <div key={a.id} className="fc-row" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "7px 0", borderTop: "1px solid var(--border, #e5e0da)", fontSize: 13 }}>
              <span><strong>{a.setting_key}</strong> · {a.tenant_key} · {a.action === "clear" ? "cleared" : "saved"}</span>
              <span className="dc-field-hint">{when(a.created_at)}{a.changed_by ? ` · ${a.changed_by}` : ""}</span>
            </div>
          )) : <p className="dc-field-hint">No key changes recorded yet — the first save from Settings & keys or a school's Banks & M-Pesa tab will appear here.</p>}
        </Panel>

        <Panel title="Link audit — last 24 hours" Icon={LogIn}
          desc="Opens, presses and sign-in outcomes across the Doravo site.">
          {Object.entries(data?.linkAudit24h || {}).length ? Object.entries(data.linkAudit24h).map(([k, v]) => (
            <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderTop: "1px solid var(--border, #e5e0da)", fontSize: 13 }}>
              <span>{k}</span><strong>{num(v)}</strong>
            </div>
          )) : <p className="dc-field-hint">No link events in the last 24 hours.</p>}
          <p className="dc-field-hint" style={{ marginTop: 10 }}>
            A sudden rise in <strong>login.failed</strong> usually means a school is locked out or being probed — the full trail is under Link clicks &amp; logins.
          </p>
        </Panel>
      </div>
    </div>
  );
}
