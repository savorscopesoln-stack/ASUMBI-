import React, { useEffect, useState } from "react";
import API from "../api";
import { Wallet, AlertTriangle } from "lucide-react";
import { Screen, PageHeader, Panel, EmptyState, Skeleton, Badge, Button } from "../components/dashboard/DashboardKit";

const statusTone = (s = "") => {
  const v = String(s).toLowerCase();
  if (v === "paid" || v === "cleared") return "success";
  if (v === "partial") return "warning";
  if (v === "overdue") return "danger";
  return undefined;
};

export default function Fees() {
  const [fees, setFees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadFees = async () => {
    try {
      setLoading(true);
      const res = await API.get("/fees");
      setFees(res.data || []);
      setError(false);
    } catch (err) {
      console.log("Fees error:", err);
      setFees([]);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadFees(); }, []);

  return (
    <Screen>
      <PageHeader title="Fees" Icon={Wallet} desc="Fee records and payment status." />

      {error && (
        <div className="dc-alert" role="alert">
          <AlertTriangle size={16} />
          <span style={{ flex: 1 }}>Couldn't load fee records.</span>
          <Button size="sm" onClick={loadFees}>Retry</Button>
        </div>
      )}

      <Panel bodyStyle={{ padding: loading || fees.length === 0 ? undefined : 0 }}>
        {loading ? (
          <div style={{ display: "grid", gap: 12 }}>
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} h={22} />)}
          </div>
        ) : fees.length === 0 ? (
          <EmptyState Icon={Wallet} title="No fee records" hint="Fee statements will appear here once the finance office posts them." />
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="dc-table" aria-label="Fee records">
              <thead>
                <tr><th>Student</th><th style={{ textAlign: "right" }}>Amount</th><th>Status</th></tr>
              </thead>
              <tbody>
                {fees.map((fee, index) => (
                  <tr key={index}>
                    <td style={{ fontWeight: 500 }}>{fee.student || "—"}</td>
                    <td className="dc-num" style={{ textAlign: "right" }}>{Number(fee.amount || 0).toLocaleString("en-KE")}</td>
                    <td><Badge tone={statusTone(fee.status)}>{fee.status || "pending"}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </Screen>
  );
}
