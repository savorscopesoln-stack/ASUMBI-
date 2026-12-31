import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../../api";
import { ShieldCheck, Users, DoorOpen, AlertTriangle, CalendarClock } from "lucide-react";
import { Panel, MetricStrip, Badge, Button, EmptyState, Skeleton } from "../../components/dashboard/DashboardKit";

/* The TOD section in a teacher's own portal. It appears automatically for
   the teacher's duty week (the roster adds the TOD role Mon–Sun) and shows
   the team, the week supervisors, who is currently out, and the discipline
   tools for any student this week. */
const fmt = (d) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }) : "—");
const fmtTime = (d) => (d ? new Date(d).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");

export default function TeacherDutyDashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    API.get("/staff-roles/me", { noCache: true })
      .then((r) => { if (alive) setData(r.data || {}); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);

  if (failed) {
    return <Panel title="Teacher on Duty" Icon={ShieldCheck}><EmptyState Icon={AlertTriangle} title="Could not load your duty details" hint="Check your connection and open this section again." /></Panel>;
  }
  if (!data) return <Panel title="Teacher on Duty" Icon={ShieldCheck}><Skeleton h={180} /></Panel>;

  const duty = data.duty;
  const onDuty = !!(duty && (duty.isDuty || duty.isSupervisor));
  const status = duty?.isSupervisor ? "Week supervisor" : duty?.isDuty ? "On duty" : "Not on duty this week";
  const outside = data.outside || [];
  const counts = data.counts || {};
  const roles = data.roles || [];

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Panel title="Teacher on Duty" Icon={ShieldCheck}
        desc={onDuty
          ? `Your TOD role is active for ${fmt(duty.week.week_start)} – ${fmt(duty.week.week_end)}. Discipline is open to you for every student this week.`
          : "You are not on duty this week. This section switches on by itself when your roster week arrives."}>
        <MetricStrip
          items={[
            { label: "Status", value: status, Icon: ShieldCheck, foot: onDuty ? `${fmt(duty.week.week_start)} – ${fmt(duty.week.week_end)}` : "Roster-controlled" },
            { label: "Duty team", value: duty?.dutyTeam?.length ?? "—", Icon: Users, foot: "This week" },
            { label: "Students outside", value: counts.outside ?? outside.length, Icon: DoorOpen, foot: "Out on leave now" },
            { label: "Emergency pending", value: counts.pendingEmergency ?? 0, Icon: AlertTriangle, foot: "Waiting for approval" },
          ]}
        />
        {onDuty && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
            <Button variant="primary" Icon={ShieldCheck} onClick={() => navigate("/teacher/discipline")}>Open discipline</Button>
          </div>
        )}
      </Panel>

      <Panel title="This week's team" Icon={Users} desc="The teachers on duty with you, and the week supervisors.">
        {!duty ? (
          <EmptyState Icon={CalendarClock} title="No duty week right now" hint="Your next roster week will appear here automatically." />
        ) : (
          <div style={{ display: "grid", gap: 14 }}>
            <div>
              <div className="dc-field-label" style={{ marginBottom: 6 }}>Week supervisors</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {(duty.supervisors || []).map((a) => <Badge key={`s${a.teacher_id}`} tone="warning">{a.teacher_name}</Badge>)}
                {(duty.supervisors || []).length === 0 && <span className="dc-muted">None assigned</span>}
              </div>
            </div>
            <div>
              <div className="dc-field-label" style={{ marginBottom: 6 }}>Teachers on duty</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {(duty.dutyTeam || []).map((a) => <Badge key={`d${a.teacher_id}`}>{a.teacher_name}</Badge>)}
                {(duty.dutyTeam || []).length === 0 && <span className="dc-muted">None assigned</span>}
              </div>
            </div>
          </div>
        )}
      </Panel>

      <Panel title="Students outside now" Icon={DoorOpen} desc="Approved leave-outs who have gone out and not yet come back through the gate.">
        {outside.length === 0 ? (
          <EmptyState Icon={DoorOpen} title="Nobody is out" hint="Students currently outside on approved leave will be listed here." />
        ) : (
          <div className="dc-table-wrap"><table className="dc-table" aria-label="Students outside">
            <thead><tr><th>Student</th><th>Class</th><th>Type</th><th>Out since</th><th>Reason</th></tr></thead>
            <tbody>{outside.map((o) => (
              <tr key={o.id}>
                <td style={{ fontWeight: 600 }}>{o.student_name}<div className="dc-muted" style={{ fontSize: 12, fontWeight: 400 }}>{o.admissionNo}</div></td>
                <td>{o.studentClass || "—"}</td>
                <td>{o.leave_type || "—"}</td>
                <td>{fmtTime(o.exit_time)}</td>
                <td>{o.reason || "—"}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Panel>

      {roles.length > 0 && (
        <Panel title="My added roles" Icon={ShieldCheck} desc="Premade account roles on your teacher login.">
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {roles.map((r) => <Badge key={r.key} tone="warning">{r.label}{r.source === "duty_roster" ? " · duty week" : ""}</Badge>)}
          </div>
        </Panel>
      )}
    </div>
  );
}
