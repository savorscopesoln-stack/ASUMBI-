/* Parent portal ▸ Notices (update 90): what the school posts for all parents or for one class (closing days,
   meetings, trips). Opening the tab marks them read. Backend: GET /parent/notices. */
import React, { useEffect, useState } from "react";
import { Megaphone, AlertTriangle } from "lucide-react";
import API from "../../api";
import { Panel, Badge, EmptyState, Skeleton } from "../../components/dashboard/DashboardKit";
import { fmtDateTime } from "../../utils/studentFees";

export default function ParentNotices({ onChanged }) {
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState("");
  useEffect(() => {
    let alive = true;
    API.get("/parent/notices", { noCache: true })
      .then((r) => { if (!alive) return; setRows(r.data?.rows || []); if (onChanged) onChanged(); })
      .catch((e) => { if (alive) setFailed(e?.response?.data?.message || "Could not load the notices."); });
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (failed) return <Panel><EmptyState Icon={AlertTriangle} title="Could not load the notices" hint={failed} /></Panel>;
  if (!rows) return <Skeleton h={180} />;
  if (!rows.length) return <Panel><EmptyState Icon={Megaphone} title="No notices yet" hint="Notices from the school appear here." /></Panel>;
  return rows.map((n) => (
    <Panel key={n.id} title={n.title} Icon={Megaphone}
      desc={[fmtDateTime(n.created_at), n.audience === "class" ? `For ${n.class_name}` : "For all parents", n.by].filter(Boolean).join(" · ")}
      actions={n.unread ? <Badge tone="info">New</Badge> : undefined}>
      <div style={{ whiteSpace: "pre-wrap", fontSize: 14.5, lineHeight: 1.55 }}>{n.body}</div>
    </Panel>
  ));
}
