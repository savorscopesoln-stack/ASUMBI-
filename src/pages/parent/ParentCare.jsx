/* Parent portal ▸ Conduct & health (update 91).
   Only what the school shares: discipline cases the school ticked "Share with parent" (suspensions and expulsions
   always), sick bay visits it shared (sent home and hospital always), and the child's health record so the parent
   can check it and tell the school what is missing. Counselling notes are never shown.
   Backend: GET /parent/children/:sid/care (routes/parentPortal.js). */
import React, { useEffect, useState } from "react";
import { ShieldCheck, Stethoscope, HeartPulse, AlertTriangle, MessageSquare } from "lucide-react";
import API from "../../api";
import { Panel, Badge, Button, EmptyState, Skeleton } from "../../components/dashboard/DashboardKit";
import { fmtDay, todayKe } from "../../components/care/careOptions";

const TONE = { Warning: "warning", Punishment: "warning", Suspension: "danger", Expulsion: "danger" };
const HEALTH = [["blood_group", "Blood group"], ["allergies", "Allergies"], ["medical_conditions", "Medical conditions"], ["regular_medication", "Regular medicine"], ["special_needs", "Special needs"]];

export default function ParentCare({ child, go }) {
  const [state, setState] = useState({ data: null, error: "" });
  useEffect(() => {
    let alive = true;
    API.get(`/parent/children/${child.id}/care`, { noCache: true })
      .then((r) => { if (alive) setState({ data: r.data, error: "" }); })
      .catch((e) => { if (alive) setState({ data: null, error: e?.response?.data?.message || "Could not load this. Check your connection." }); });
    return () => { alive = false; };
  }, [child.id]);
  const { data, error } = state;
  if (error) return <Panel><EmptyState Icon={AlertTriangle} title="Could not load conduct and health" hint={error} /></Panel>;
  if (!data) return <div style={{ display: "grid", gap: 12 }}><Skeleton h={120} /><Skeleton h={120} /></div>;
  const today = todayKe();
  const first = String(child.name || "").split(" ")[0];
  const h = data.health || {};
  const known = HEALTH.filter(([k]) => h[k]);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Panel title="Conduct" Icon={ShieldCheck} desc="Discipline cases the school has shared with you.">
        {!data.incidents.length ? <EmptyState Icon={ShieldCheck} title="Nothing to report" hint={`The school has not shared any discipline case about ${first}.`} />
          : (
            <div style={{ display: "grid", gap: 10 }}>
              {data.incidents.map((i) => (
                <div key={i.id} style={{ border: "1px solid var(--border)", borderRadius: 12, padding: "10px 12px" }}>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
                    <b>{i.category}</b>{i.action && <Badge tone={TONE[i.action]}>{i.action}</Badge>}
                  </div>
                  <div style={{ color: "var(--text-muted)", fontSize: 13 }}>{fmtDay(i.date)}</div>
                  {i.action === "Suspension" && i.return_on && (
                    <div style={{ marginTop: 6, fontSize: 14 }}>{i.return_on > today ? <b>At home until {fmtDay(i.return_on)}.</b> : <>Suspended {fmtDay(i.suspend_from)} to {fmtDay(i.return_on)}.</>}</div>
                  )}
                  {i.action_detail && <div style={{ marginTop: 6, fontSize: 14 }}>{i.action_detail}</div>}
                  {i.note && <div style={{ marginTop: 6, fontSize: 14 }}><span style={{ color: "var(--text-muted)" }}>From the school: </span>{i.note}</div>}
                </div>
              ))}
            </div>
          )}
      </Panel>
      <Panel title="Sick bay" Icon={Stethoscope} desc="Visits to the school sick bay the school has shared with you.">
        {!data.visits.length ? <EmptyState Icon={Stethoscope} title="No visits shared" hint="If your child is sent home or taken to hospital, you also get an SMS." />
          : (
            <div className="dc-table-wrap"><table className="dc-table" aria-label="Sick bay visits">
              <thead><tr><th>Date</th><th>Complaint</th><th>What happened</th></tr></thead>
              <tbody>{data.visits.map((v) => (
                <tr key={v.id}>
                  <td>{v.time ? fmtDay(todayKe(Date.parse(v.time))) : "—"}</td>
                  <td style={{ whiteSpace: "normal" }}>{v.complaint}{v.treatment ? <div style={{ color: "var(--text-muted)", fontSize: 12.5 }}>{v.treatment}</div> : null}</td>
                  <td>{v.outcome}{v.hospital ? ` (${v.hospital})` : ""}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
      </Panel>
      <Panel title="Health record" Icon={HeartPulse} desc="What the school knows about your child's health. Tell the school if anything is wrong or missing.">
        {!known.length ? <div style={{ color: "var(--text-muted)", fontSize: 14 }}>Nothing recorded yet.</div>
          : <dl style={{ display: "grid", gridTemplateColumns: "max-content 1fr", gap: "6px 14px", margin: 0, fontSize: 14 }}>
            {known.map(([k, l]) => <React.Fragment key={k}><dt style={{ color: "var(--text-muted)" }}>{l}</dt><dd style={{ margin: 0 }}>{h[k]}</dd></React.Fragment>)}
          </dl>}
        {go && <div style={{ marginTop: 12 }}><Button size="sm" Icon={MessageSquare} onClick={() => go({ t: "messages" })}>Write to the school</Button></div>}
      </Panel>
    </div>
  );
}
