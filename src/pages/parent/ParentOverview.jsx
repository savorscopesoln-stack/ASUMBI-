/* Parent portal ▸ Overview (update 90): the child at a glance — fee balance, out on leave now (live countdown),
   leave waiting for the parent, attendance rate, next exam. Each card opens its tab.
   Backend: GET /parent/children/:sid/overview. */
import React, { useEffect, useState } from "react";
import { Wallet, DoorOpen, CalendarCheck, CalendarClock, ChevronRight, AlertTriangle, MessageSquare } from "lucide-react";
import API, { resolveFileUrl } from "../../api";
import { Panel, Badge, Skeleton, Avatar, Button } from "../../components/dashboard/DashboardKit";
import { kes, fmtDate } from "../../utils/studentFees";
import useNow from "../../hooks/useNow";
import { countdown, dueAtOf, clockOffset, fmtDue } from "../../utils/leaveCountdown";

const CARD = { display: "grid", gap: 6, padding: 16, borderRadius: "var(--radius-sm)", border: "1px solid var(--border)", background: "var(--card)", cursor: "pointer", textAlign: "left", font: "inherit", color: "var(--text)", width: "100%" };
const LABEL = { display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "var(--text-muted)", fontWeight: 600 };
const BIG = { fontSize: 22, fontWeight: 700, fontVariantNumeric: "tabular-nums" };

function Card(props) {
  const { Icon, label, children, onClick, tone } = props;
  return (
    <button type="button" style={{ ...CARD, borderColor: tone === "danger" ? "var(--destructive)" : tone === "warning" ? "var(--warning)" : "var(--border)" }} onClick={onClick}>
      <span style={LABEL}><Icon size={15} />{label}<ChevronRight size={14} style={{ marginLeft: "auto" }} /></span>
      {children}
    </button>
  );
}

export default function ParentOverview({ me, child, onOpen }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    let alive = true;
    API.get(`/parent/children/${child.id}/overview`, { noCache: true })
      .then((r) => { if (!alive) return; setData(r.data); setOffset(clockOffset(r.data?.leave?.server_now, Date.now())); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [child.id]);

  const out = data?.leave?.out_now || null;
  const now = useNow(1000, !!out) + offset;
  const cd = out ? countdown(dueAtOf(out), now) : null;
  const s = me?.sections || {};

  return (
    <>
      <Panel>
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <Avatar name={child.name} photo={child.photoUrl ? resolveFileUrl(child.photoUrl) : null} size={56} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 18, fontWeight: 700 }}>{child.name}</div>
            <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>{[child.studentClass, child.admissionNo && `Adm. ${child.admissionNo}`].filter(Boolean).join(" · ")}</div>
            {child.relation && <div style={{ fontSize: 12, color: "var(--text-muted)" }}>You are listed as: {child.relation}</div>}
          </div>
        </div>
      </Panel>

      {data?.leave?.waiting_for_you > 0 && (
        <div className="dc-alert" role="status" data-tone="info" style={{ margin: 0 }}>
          <AlertTriangle size={16} />
          <span style={{ flex: 1 }}>{child.name.split(" ")[0]} asked for long-stay leave. The school waits for your answer.</span>
          <Button size="sm" variant="primary" onClick={() => onOpen("leave")}>Answer now</Button>
        </div>
      )}

      {!data && !failed ? (
        <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={96} />)}</div>
      ) : (
        <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
          {s.fees && (
            <Card Icon={Wallet} label="Fee balance" onClick={() => onOpen("fees")} tone={data?.fees?.overdue > 0 ? "warning" : undefined}>
              {data?.fees ? (
                <>
                  <span style={BIG}>{kes(data.fees.balance)}</span>
                  <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>{data.fees.overdue > 0 ? `${kes(data.fees.overdue)} overdue` : data.fees.balance > 0 ? "Nothing overdue" : "All paid. Thank you."}</span>
                </>
              ) : <span style={{ fontSize: 13, color: "var(--text-muted)" }}>Open to see the fees</span>}
            </Card>
          )}
          {s.leave && (
            <Card Icon={DoorOpen} label="Leave" onClick={() => onOpen("leave")} tone={cd?.overdue ? "danger" : undefined}>
              {out && cd ? (
                <>
                  <span style={{ ...BIG, color: cd.overdue ? "var(--destructive)" : undefined }}>{cd.clock}</span>
                  <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>{cd.overdue ? "Overdue: should be back by " : "Out of school · back by "}{fmtDue(dueAtOf(out), now)}</span>
                </>
              ) : <><span style={{ ...BIG, fontSize: 17 }}>In school</span><span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>Not out on leave now</span></>}
            </Card>
          )}
          {s.attendance && (
            <Card Icon={CalendarCheck} label="Attendance (60 days)" onClick={() => onOpen("attendance")} tone={data?.attendance?.rate !== null && data?.attendance?.rate < 80 ? "warning" : undefined}>
              {data?.attendance && data.attendance.total ? (
                <>
                  <span style={BIG}>{data.attendance.rate}%</span>
                  <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>{data.attendance.absent} absent · {data.attendance.late} late of {data.attendance.total}</span>
                </>
              ) : <span style={{ fontSize: 13, color: "var(--text-muted)" }}>No registers yet</span>}
            </Card>
          )}
          {s.exams && (
            <Card Icon={CalendarClock} label="Next exam" onClick={() => onOpen("exams")}>
              {data?.exams?.next ? (
                <>
                  <span style={{ fontSize: 15.5, fontWeight: 700 }}>{data.exams.next.subject}</span>
                  <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>{fmtDate(data.exams.next.exam_date)}{data.exams.next.start_time ? ` · ${String(data.exams.next.start_time).slice(0, 5)}` : ""}</span>
                </>
              ) : <span style={{ fontSize: 13, color: "var(--text-muted)" }}>No exams coming up</span>}
            </Card>
          )}
        </div>
      )}

      {s.messages && (
        <Panel title="Talk to the school" Icon={MessageSquare} desc="Write to the class teacher or the school office. You get the answer here (and by SMS if you have not opened the portal for a few days).">
          <Button variant="primary" Icon={MessageSquare} onClick={() => onOpen("messages")}>Write a message</Button>
          {me?.unread?.messages > 0 && <Badge tone="info" style={{ marginLeft: 10 }}>{me.unread.messages} new</Badge>}
        </Panel>
      )}
    </>
  );
}
