import { useEffect, useState } from "react";
import API from "../api";
import { CalendarCheck, AlertTriangle } from "lucide-react";
import { Screen, PageHeader, Panel, EmptyState, Skeleton, Badge, Button } from "../components/dashboard/DashboardKit";

const toneFor = (status = "") => {
  const s = String(status).toLowerCase();
  if (s.includes("present")) return "success";
  if (s.includes("late")) return "warning";
  if (s.includes("absent")) return "danger";
  return undefined;
};

export default function Attendance() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = async () => {
    try {
      setLoading(true);
      const res = await API.get("/attendance");
      setData(res.data || []);
      setError(false);
    } catch (err) {
      console.log(err);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const total = data.reduce((s, a) => s + (Number(a.count) || 0), 0);

  return (
    <Screen>
      <PageHeader title="Attendance" Icon={CalendarCheck} desc="Attendance totals by status." />

      {error && (
        <div className="dc-alert" role="alert">
          <AlertTriangle size={16} />
          <span style={{ flex: 1 }}>Couldn't load attendance.</span>
          <Button size="sm" onClick={load}>Retry</Button>
        </div>
      )}

      <Panel>
        {loading ? (
          <div style={{ display: "grid", gap: 12 }}>
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} h={22} />)}
          </div>
        ) : data.length === 0 ? (
          <EmptyState Icon={CalendarCheck} title="No attendance recorded yet" />
        ) : (
          <div className="dc-list">
            {data.map((a, i) => (
              <div key={i} className="dc-list-row">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="dc-list-title" style={{ textTransform: "capitalize" }}>{a.status}</div>
                </div>
                <span className="dc-num" style={{ fontWeight: 600 }}>{Number(a.count || 0).toLocaleString()}</span>
                <Badge tone={toneFor(a.status)}>{total ? Math.round(((Number(a.count) || 0) / total) * 100) : 0}%</Badge>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </Screen>
  );
}
