import React, { useCallback, useEffect, useMemo, useState } from "react";
import { MousePointerClick, LogIn, Users, AlertTriangle, Search, RefreshCw, Download, TrendingUp, DoorOpen } from "lucide-react";
import { Panel, Button, Badge, MetricStrip, StatusCard, Skeleton } from "../dashboard/DashboardKit";
import { downloadCsv as exportCsv } from "../../utils/tableExport"; // house CSV export (UI_RULES §4)

/* =========================================================================
   Finance → "Link clicks & logins" (platform-wide audit)
   Who opened the Doravo link, who clicked what, and who went on to log in.
   Backend: GET /api/finance/link-audit (GET /finance/link-audit with the
   shared api client). Page views + link clicks come from the public beacon
   (POST /api/link-audit); sign-in outcomes are written by the server itself.
   Paths are generalised server-side (numbers -> :id, secrets -> :token).
========================================================================= */

const when = (d) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
const num = (n) => Number(n || 0).toLocaleString("en-KE");
const errOf = (e, fb) => e?.response?.data?.message || fb;
const EVENT_LABEL = {
  "page.view": "Opened link", "link.click": "Clicked link",
  "login.success": "Logged in", "login.failed": "Failed sign-in",
  "login.denied": "Sign-in refused", "login.mfa_challenged": "MFA step",
};
const EVENT_TONE = { "page.view": "info", "link.click": "warning", "login.success": "success", "login.failed": "danger", "login.denied": "danger", "login.mfa_challenged": "warning" };
const DAYS = [7, 30, 90, 365];

function sourceOf(r) {
  return r.utm_source || r.ref_code || r.referrer_host || "direct";
}

export default function LinkAuditDesk({ api }) {
  const [days, setDays] = useState(30);
  const [q, setQ] = useState("");
  const [qSent, setQSent] = useState("");
  const [event, setEvent] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setBusy(true); setError("");
    api.get("/finance/link-audit", { params: { days, limit: 300, q: qSent || undefined, event: event || undefined } })
      .then((r) => setData(r.data))
      .catch((e) => setError(errOf(e, "Could not load the link audit.")))
      .finally(() => setBusy(false));
  }, [api, days, qSent, event]);
  useEffect(() => { load(); }, [load]);

  const summary = data?.summary || {};
  const maxDay = useMemo(() => Math.max(1, ...((data?.daily || []).map((d) => d.opens + d.clicks))), [data]);

  const downloadCsv = () => {
    exportCsv({
      title: "Doravo link audit",
      subtitle: `Page views, link clicks and sign-ins — last ${days} days`,
      filename: `doravo-link-audit-${days}d`,
      head: ["When", "Event", "Who", "Username", "Role", "School", "Page", "Source", "Device", "Browser", "IP", "Visitor"],
      body: (data?.recent || []).map((r) => [
        r.created_at, r.event_type, r.actor_name || "", r.username || "", r.role || "", r.tenant_key || "",
        r.path || "", sourceOf(r), r.device || "", r.browser || "", r.ip_address || "", String(r.visitor_id || "").slice(0, 12),
      ]),
    });
  };

  if (error && !data) return <StatusCard error title="Could not load the link audit" message={error} />;
  if (!data) return <Skeleton h={320} />;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <MetricStrip loading={busy && !data} items={[
        { label: "Link opens", value: num(summary.linkOpens), Icon: DoorOpen, foot: `${num(summary.totalEvents)} events in ${days} days` },
        { label: "Link clicks", value: num(summary.linkClicks), Icon: MousePointerClick, foot: "presses on links & buttons" },
        { label: "Unique visitors", value: num(summary.uniqueVisitors), Icon: Users, foot: `${num(summary.uniqueUsers)} people logged in` },
        { label: "Successful logins", value: num(summary.successfulLogins), Icon: LogIn, foot: `${num(summary.failedLogins)} failed · ${num(summary.deniedLogins)} refused` },
        { label: "Opened → logged in", value: `${summary.conversionPct || 0}%`, Icon: TrendingUp, foot: "of visitors who signed in" },
      ]} />

      <Panel title="Who opened the link, and who logged in" Icon={MousePointerClick}
        desc="Every page view and link press on the Doravo site, joined to sign-in attempts. Shared-link secrets are never stored — paths show :id / :token instead."
        actions={(
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <span className="fin-seg" role="tablist" aria-label="Period">
              {DAYS.map((d) => <button key={d} type="button" className={days === d ? "is-active" : ""} onClick={() => setDays(d)}>{d === 365 ? "12 mo" : `${d} days`}</button>)}
            </span>
            <Button size="sm" Icon={RefreshCw} loading={busy} onClick={load}>Refresh</Button>
            <Button size="sm" Icon={Download} onClick={downloadCsv}>CSV</Button>
          </div>
        )}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
          <label className="dc-field" style={{ flex: "1 1 260px", minWidth: 220 }}>
            <span className="dc-field-label">Search the audit trail</span>
            <span style={{ display: "flex", gap: 6 }}>
              <input className="dc-input" value={q} placeholder="Name, username, school, page, source, visitor…" onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") setQSent(q.trim()); }} />
              <Button size="sm" Icon={Search} onClick={() => setQSent(q.trim())}>Search</Button>
            </span>
          </label>
          <label className="dc-field">
            <span className="dc-field-label">Event</span>
            <select className="dc-select" value={event} onChange={(e) => setEvent(e.target.value)}>
              <option value="">All events</option>
              {Object.entries(EVENT_LABEL).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
          </label>
        </div>

        <div className="dc-table-wrap" style={{ maxHeight: 380 }}>
          <table className="dc-table" aria-label="Daily link audit">
            <thead><tr><th>Day</th><th>Opens</th><th>Clicks</th><th>Visitors</th><th>Logins</th><th>Failed</th><th /></tr></thead>
            <tbody>
              {[...(data.daily || [])].reverse().map((d) => (
                <tr key={d.day}>
                  <td className="dc-num">{d.day}</td>
                  <td className="dc-num">{num(d.opens)}</td>
                  <td className="dc-num">{num(d.clicks)}</td>
                  <td className="dc-num">{num(d.visitors)}</td>
                  <td className="dc-num">{num(d.logins)}</td>
                  <td className="dc-num">{num(d.failed)}</td>
                  <td style={{ width: "32%" }}>
                    <div style={{ display: "flex", height: 8, borderRadius: 4, background: "var(--bg-elevated, rgba(127,127,127,.15))", overflow: "hidden" }} title={`${num(d.opens)} opens · ${num(d.clicks)} clicks`}>
                      <div style={{ width: `${Math.round(((d.opens + d.clicks) / maxDay) * 100)}%`, background: "var(--primary, #1f6f43)" }} />
                    </div>
                  </td>
                </tr>
              ))}
              {!data.daily?.length && <tr><td colSpan={7}>No events in this period yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))", gap: 16 }}>
        <Panel title="Where visitors came from" Icon={TrendingUp} desc="UTM source, referral code or referring site.">
          <div className="dc-table-wrap" style={{ maxHeight: 300 }}>
            <table className="dc-table" aria-label="Audit by source">
              <thead><tr><th>Source</th><th>Opens</th><th>Clicks</th><th>Visitors</th><th>Logins</th></tr></thead>
              <tbody>
                {(data.bySource || []).map((r) => (
                  <tr key={r.source}><td>{r.source}</td><td className="dc-num">{num(r.opens)}</td><td className="dc-num">{num(r.clicks)}</td><td className="dc-num">{num(r.visitors)}</td><td className="dc-num">{num(r.logins)}</td></tr>
                ))}
                {!(data.bySource || []).length && <tr><td colSpan={5}>Nothing yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="Most opened pages" Icon={DoorOpen}>
          <div className="dc-table-wrap" style={{ maxHeight: 300 }}>
            <table className="dc-table" aria-label="Audit by page">
              <thead><tr><th>Page</th><th>Opens</th><th>Clicks</th></tr></thead>
              <tbody>
                {(data.byPage || []).map((r) => (
                  <tr key={r.path}><td className="dc-num">{r.path}</td><td className="dc-num">{num(r.opens)}</td><td className="dc-num">{num(r.clicks)}</td></tr>
                ))}
                {!(data.byPage || []).length && <tr><td colSpan={3}>Nothing yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="Logins by role" Icon={LogIn}>
          <div className="dc-table-wrap" style={{ maxHeight: 300 }}>
            <table className="dc-table" aria-label="Audit logins by role">
              <thead><tr><th>Role</th><th>Logged in</th><th>Failed</th><th>Refused</th></tr></thead>
              <tbody>
                {(data.byRole || []).map((r) => (
                  <tr key={r.role}><td style={{ textTransform: "capitalize" }}>{r.role}</td><td className="dc-num">{num(r.logins)}</td><td className="dc-num">{num(r.failed)}</td><td className="dc-num">{num(r.denied)}</td></tr>
                ))}
                {!(data.byRole || []).length && <tr><td colSpan={4}>No sign-in attempts in this period.</td></tr>}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <Panel title="Audit trail" Icon={AlertTriangle} desc="Newest first. The same visitor id ties a person's clicks to their sign-in.">
        <div className="dc-table-wrap" style={{ maxHeight: 520 }}>
          <table className="dc-table" aria-label="Link audit trail">
            <thead><tr><th>When</th><th>Event</th><th>Who</th><th>Page / link</th><th>Source</th><th>Device</th><th>IP</th></tr></thead>
            <tbody>
              {(data.recent || []).map((r) => (
                <tr key={r.id}>
                  <td className="dc-num" style={{ whiteSpace: "nowrap" }}>{when(r.created_at)}</td>
                  <td><Badge tone={EVENT_TONE[r.event_type] || "info"}>{EVENT_LABEL[r.event_type] || r.event_type}</Badge></td>
                  <td>
                    {r.actor_name || r.username || "—"}
                    {(r.role || r.tenant_key) && <div className="dc-muted" style={{ fontSize: 12 }}>{[r.role, r.tenant_key].filter(Boolean).join(" · ")}</div>}
                    {r.username && r.actor_name && <div className="dc-muted" style={{ fontSize: 12 }}>{r.username}</div>}
                  </td>
                  <td className="dc-num">
                    {r.path || "—"}
                    {r.detail?.linkText && <div className="dc-muted" style={{ fontSize: 12 }}>“{r.detail.linkText}”{r.detail.targetPath ? ` → ${r.detail.targetPath}` : ""}{r.detail.targetHost ? ` → ${r.detail.targetHost}` : ""}</div>}
                  </td>
                  <td>{sourceOf(r)}{r.visitor_id && <div className="dc-muted dc-num" style={{ fontSize: 12 }}>visitor {String(r.visitor_id).slice(0, 8)}…</div>}</td>
                  <td>{[r.device, r.browser].filter(Boolean).join(" · ") || "—"}</td>
                  <td className="dc-num">{r.ip_address || "—"}</td>
                </tr>
              ))}
              {!(data.recent || []).length && <tr><td colSpan={7}>No audit rows match. Try a wider period or clear the search.</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
