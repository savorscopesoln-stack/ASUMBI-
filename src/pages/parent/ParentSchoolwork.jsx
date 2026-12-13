/* Parent portal ▸ Attendance and Exams (update 90).
   Attendance: the class registers of the last 60 days — present, late or absent, and the rate.
   Exams: the exam timetable (coming up, now, done) and each examination's full timetable.
   Backend: GET /parent/children/:sid/attendance, /exams, /exams/:mainExamId. */
import React, { useEffect, useState } from "react";
import { CalendarCheck, CalendarClock, AlertTriangle, ChevronRight, ArrowLeft } from "lucide-react";
import API from "../../api";
import { Panel, Badge, Button, EmptyState, Skeleton, MetricStrip } from "../../components/dashboard/DashboardKit";
import { fmtDate } from "../../utils/studentFees";

const STATUS = { present: { label: "Present", tone: "success" }, late: { label: "Late", tone: "warning" }, absent: { label: "Absent", tone: "danger" } };
const time = (t) => (t ? String(t).slice(0, 5) : "");

function useData(url) {
  const [state, setState] = useState({ data: null, error: "" });
  useEffect(() => {
    let alive = true;
    API.get(url, { noCache: true })
      .then((r) => { if (alive) setState({ data: r.data, error: "" }); })
      .catch((e) => { if (alive) setState({ data: null, error: e?.response?.data?.message || "Could not load this. Check your connection." }); });
    return () => { alive = false; };
  }, [url]);
  return state;
}

export function ParentAttendance({ child }) {
  const { data, error } = useData(`/parent/children/${child.id}/attendance`);
  if (error) return <Panel><EmptyState Icon={AlertTriangle} title="Could not load attendance" hint={error} /></Panel>;
  if (!data) return <div style={{ display: "grid", gap: 12 }}><Skeleton h={90} /><Skeleton h={200} /></div>;
  return (
    <>
      <MetricStrip items={[
        { label: "Attendance", value: data.rate === null ? "—" : `${data.rate}%`, Icon: CalendarCheck, foot: `Since ${fmtDate(data.from)}` },
        { label: "Present", value: String(data.present) },
        { label: "Late", value: String(data.late) },
        { label: "Absent", value: String(data.absent) },
      ]} />
      <Panel title="Registers" Icon={CalendarCheck} desc="Every class register taken in the last 60 days. Late still counts as in school.">
        {!data.rows.length ? (
          <EmptyState Icon={CalendarCheck} title="No registers yet" hint={data.notSetUp ? "The school has not started taking registers in Doravo." : "Registers appear here once the class teacher takes them."} />
        ) : (
          <div className="dc-table-wrap">
            <table className="dc-table" aria-label="Attendance registers">
              <thead><tr><th>Date</th><th>Register</th><th>Status</th><th>Time</th></tr></thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.session_id}>
                    <td>{fmtDate(r.date)}</td>
                    <td>{r.title}{r.period ? <span style={{ color: "var(--text-muted)" }}> · {r.period}</span> : null}</td>
                    <td><Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge></td>
                    <td className="dc-num">{r.checked_at ? new Date(r.checked_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}

function Timetable({ child, exam, onBack }) {
  const { data, error } = useData(`/parent/children/${child.id}/exams/${exam.id}`);
  return (
    <Panel title={exam.name} Icon={CalendarClock} actions={<Button size="sm" Icon={ArrowLeft} onClick={onBack}>All exams</Button>}>
      {error ? <EmptyState Icon={AlertTriangle} title="Could not load the timetable" hint={error} />
        : !data ? <Skeleton h={160} />
          : !data.timetable.length ? <EmptyState Icon={CalendarClock} title="No papers for this examination" />
            : (
              <div className="dc-table-wrap">
                <table className="dc-table" aria-label={`${exam.name} timetable`}>
                  <thead><tr><th>Date</th><th>Time</th><th>Subject</th><th>Venue</th></tr></thead>
                  <tbody>
                    {data.timetable.map((s) => (
                      <tr key={s.session_id}>
                        <td>{fmtDate(s.exam_date)}</td>
                        <td className="dc-num">{[time(s.start_time), time(s.end_time)].filter(Boolean).join(" – ") || "—"}</td>
                        <td>{s.subject}</td>
                        <td>{s.venue || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
    </Panel>
  );
}

export function ParentExams({ child }) {
  const { data, error } = useData(`/parent/children/${child.id}/exams`);
  const [exam, setExam] = useState(null);
  if (exam) return <Timetable child={child} exam={exam} onBack={() => setExam(null)} />;
  if (error) return <Panel><EmptyState Icon={AlertTriangle} title="Could not load the exams" hint={error} /></Panel>;
  if (!data) return <Skeleton h={200} />;
  const all = [...(data.active || []), ...(data.upcoming || [])].sort((a, b) => String(a.exam_date).localeCompare(String(b.exam_date)) || String(a.start_time).localeCompare(String(b.start_time)));
  const exams = new Map();
  for (const s of [...all, ...(data.completed || [])]) if (s.main_examination_id && !exams.has(s.main_examination_id)) exams.set(s.main_examination_id, { id: s.main_examination_id, name: s.main_examination_name });
  return (
    <>
      <Panel title="Coming up" Icon={CalendarClock} desc="The papers your child sits next.">
        {!all.length ? <EmptyState Icon={CalendarClock} title="No exams coming up" /> : (
          <div className="dc-table-wrap">
            <table className="dc-table" aria-label="Upcoming exams">
              <thead><tr><th>Date</th><th>Time</th><th>Subject</th><th>Examination</th></tr></thead>
              <tbody>
                {all.map((s) => (
                  <tr key={s.session_id}>
                    <td>{fmtDate(s.exam_date)}{s.status === "active" && <Badge tone="info" style={{ marginLeft: 6 }}>Now</Badge>}</td>
                    <td className="dc-num">{[time(s.start_time), time(s.end_time)].filter(Boolean).join(" – ") || "—"}</td>
                    <td>{s.subject}</td>
                    <td>{s.main_examination_name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      {exams.size > 0 && (
        <Panel title="Full timetables" Icon={CalendarClock}>
          <div style={{ display: "grid", gap: 8 }}>
            {[...exams.values()].map((e) => <Button key={e.id} Icon={ChevronRight} onClick={() => setExam(e)} style={{ justifyContent: "flex-start" }}>{e.name}</Button>)}
          </div>
        </Panel>
      )}
    </>
  );
}
