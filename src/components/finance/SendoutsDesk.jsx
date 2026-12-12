import React, { useCallback, useEffect, useState } from "react";
import { Send, RefreshCw, CheckCircle2, AlertTriangle } from "lucide-react";
import { Panel, Button, EmptyState, Badge, StatusCard, MetricStrip } from "../dashboard/DashboardKit";
import SendMoneyDialog from "./SendMoneyDialog";
import { SENDOUT_TONE, kshOut, sendErr } from "../../utils/sendMoneyView";

/* =========================================================================
   Doravo Finance → "M-Pesa payouts" (update 72): every refund and creator payout the system sent from
   Doravo's paybill (B2C to a phone, B2B to a till or paybill), with the M-Pesa code when Safaricom answered.
   Open one to check with M-Pesa, type the code from the statement, or mark it as not sent.
   The setup card names any server setting still missing (never the values).
   Backend: /api/finance/send-money (routes/sendMoney.js).
========================================================================= */
const when = (d) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");

export default function SendoutsDesk({ api }) {
  const [setup, setSetup] = useState(null);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [area, setArea] = useState("");
  const [open, setOpen] = useState(null);
  const load = useCallback(() => {
    api.get("/finance/send-money", { params: { status: status || undefined, area: area || undefined } })
      .then((r) => { setRows(r.data.sendouts); setError(""); }).catch((e) => setError(sendErr(e, "Could not load the payments.")));
  }, [api, status, area]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    let live = true;
    api.get("/finance/send-money/status").then((r) => { if (live) setSetup(r.data); }).catch(() => {});
    return () => { live = false; };
  }, [api]);

  const all = rows || [];
  const sum = (st) => all.filter((r) => st.includes(r.status)).reduce((a, r) => a + r.amount, 0);
  return (
    <>
      {setup && (
        <Panel title={setup.ready ? "Sending money with M-Pesa is on" : "Sending money with M-Pesa is not set up yet"} Icon={setup.ready ? CheckCircle2 : AlertTriangle}
          desc={setup.ready ? `${setup.env === "production" ? "Live" : "Sandbox (test)"} · paybill ${setup.shortcode} · phone (B2C), till (Buy Goods) and paybill.` : "Add these settings on the server (Render → Environment), then restart it."}>
          {!setup.ready && <div style={{ fontSize: 13.5 }}>Missing: <b>{setup.missing.join(", ")}</b></div>}
          {!setup.hookBase && <div style={{ fontSize: 13.5, color: "var(--destructive)", marginTop: 6 }}>PUBLIC_API_URL is not set, so M-Pesa cannot send its answers back.</div>}
        </Panel>
      )}
      <Panel title="M-Pesa payouts" Icon={Send} style={{ marginTop: 14 }} desc="Refunds and creator payouts sent from Doravo's paybill. The M-Pesa code is recorded when Safaricom answers."
        actions={<Button size="sm" Icon={RefreshCw} onClick={load}>Refresh</Button>}>
        <MetricStrip items={[
          { label: "Sent (in this list)", value: kshOut(sum(["paid"])) },
          { label: "Waiting for M-Pesa", value: kshOut(sum(["sending", "waiting", "unknown"])) },
          { label: "Not sent", value: String(all.filter((r) => r.status === "failed").length) },
        ]} />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0" }}>
          <select className="dc-input" style={{ width: 190 }} aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Any status</option><option value="waiting">Waiting for M-Pesa</option><option value="unknown">Check with M-Pesa</option><option value="paid">Sent</option><option value="failed">Not sent</option>
          </select>
          <select className="dc-input" style={{ width: 230 }} aria-label="Kind" value={area} onChange={(e) => setArea(e.target.value)}>
            <option value="">All kinds</option>{setup && Object.entries(setup.areas || {}).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        {error ? <StatusCard error title="Could not load" message={error} /> : !rows ? <StatusCard loading title="Loading…" /> : !rows.length ? <EmptyState Icon={Send} title="No payments yet" hint="Press Send by M-Pesa on a refund or payout in the Marketplace, Live Classes, Teacher Docs, sign-up or wallets desk." /> : (
          <div className="dc-table-wrap">
            <table className="dc-table" aria-label="M-Pesa payouts">
              <thead><tr><th>#</th><th>Date</th><th>Kind</th><th>To</th><th>Amount</th><th>Status</th><th>M-Pesa</th><th>By</th><th></th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.id}</td><td>{when(r.at)}</td><td>{r.areaLabel}<div style={{ fontSize: 12, color: "var(--text-muted)" }}>#{r.ref}{r.reason ? ` · ${r.reason}` : ""}</div></td>
                  <td>{r.who}<div style={{ fontSize: 12, color: "var(--text-muted)" }}>{r.destType === "phone" ? r.dest : `${r.destTypeLabel} ${r.dest}${r.account ? ` / ${r.account}` : ""}`}</div></td>
                  <td><b>{kshOut(r.amount)}</b></td>
                  <td><Badge tone={SENDOUT_TONE[r.status]}>{r.statusLabel}</Badge>{r.status !== "paid" && r.resultText ? <div style={{ fontSize: 12, color: "var(--text-muted)", maxWidth: 260 }}>{r.resultText}</div> : null}</td>
                  <td>{r.receipt || "—"}{r.receiverName ? <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{r.receiverName}</div> : null}</td>
                  <td>{r.requestedBy || "—"}</td>
                  <td>{r.open && <Button size="sm" onClick={() => setOpen(r)}>Follow up</Button>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Panel>
      {open && <SendMoneyDialog api={api} area={open.area} refId={open.ref} sendout={open} title={`${open.areaLabel} #${open.ref}`} onClose={() => { setOpen(null); load(); }} onDone={load} />}
    </>
  );
}
