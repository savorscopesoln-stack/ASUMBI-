/* =========================================================================
   STUDENT TODAY (update 69) — the top of the student home. Warm and calm; no ranks, badges or points.
     • "Welcome back, Name" with the class
     • Next up (glass Today card): the lesson on now or next, else the next piece of due work, else the
       next exam — followed by today's short timetable
     • Due work (LMS assignments, with Overdue / Due soon chips) and Notices
     • A discreet fee line with a way to pay
   Sources: /timetable/student/me, /lms/me/dashboard (schools with the LMS), /notifications; fees come from
   the page's /dashboard/student (StudentInsights onData), main exams from the page's exam summary.
========================================================================= */
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarClock, Clock, MapPin, ClipboardList, Bell, BookOpen, Wallet, ArrowRight, GraduationCap, IdCard, Megaphone, MonitorCheck, FileText, Radio, DoorOpen, CalendarCheck, Utensils } from "lucide-react";
import API from "../../api";
import { Panel, Button, Skeleton, longDate } from "../dashboard/DashboardKit";
import { ksh } from "../dashboard/dashChartUtil";
import { Welcome, TodayCard, DayList, TaskList, StatusChip, Shortcuts } from "./HomeKit";
import { firstName as firstOf, lessonsToday, coursesToday, dayState, startsIn, dueInfo } from "../../utils/homeToday";
import { dueAtOf } from "../../utils/leaveCountdown";

const ago = (iso) => {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString("en-KE", { day: "numeric", month: "short" });
};

export default function StudentToday({ user, pageOn, examDash, fees, attendance = null, leaves = [], mealCard = null, featureOff = {}, children }) {
  const navigate = useNavigate();
  const lmsOn = pageOn("/student/learning");
  const [tt, setTt] = useState(null);
  const [ttLoading, setTtLoading] = useState(true);
  const [lms, setLms] = useState(null);
  const [lmsLoading, setLmsLoading] = useState(lmsOn);
  const [notices, setNotices] = useState([]);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let live = true;
    API.get("/timetable/student/me").then((r) => { if (live) setTt(r.data || {}); }).catch(() => { if (live) setTt({}); }).finally(() => { if (live) setTtLoading(false); });
    if (lmsOn) API.get("/lms/me/dashboard").then((r) => { if (live) setLms(r.data || {}); }).catch(() => { if (live) setLms({}); }).finally(() => { if (live) setLmsLoading(false); });
    API.get("/notifications").then((r) => { if (live) setNotices(Array.isArray(r.data) ? r.data.slice(0, 4) : []); }).catch(() => {});
    const tick = setInterval(() => setNow(new Date()), 60000);
    return () => { live = false; clearInterval(tick); };
  }, [lmsOn]);

  const rows = tt?.classTimetable
    ? lessonsToday(tt.classTimetable.project, tt.classTimetable.placements, "class", tt.classTimetable.classId, now)
    : coursesToday(tt?.courses, now);
  const published = !!tt?.classTimetable || (tt?.courses || []).length > 0;
  const day = dayState(rows, now);
  const lesson = day.current || day.next;

  const tasks = (lms?.pendingTasks || []).map((x) => ({ ...x, due: dueInfo(x.dueAt, now) }))
    .sort((a, b) => (a.dueAt ? Date.parse(a.dueAt) : Infinity) - (b.dueAt ? Date.parse(b.dueAt) : Infinity));
  const nextTask = tasks.find((t) => t.due.status !== "overdue") || tasks[0];
  const nextExam = (examDash?.upcoming || [])[0];

  let focus = null;
  if (lesson) {
    focus = {
      label: day.current ? "On now" : "Next up", title: lesson.title,
      meta: <>
        <span><Clock size={14} /> {lesson.start}{lesson.end ? `–${lesson.end}` : ""}{!day.current && startsIn(lesson.start, now) ? ` · starts ${startsIn(lesson.start, now)}` : ""}</span>
        {lesson.detail && <span><MapPin size={14} /> {lesson.detail}</span>}
      </>,
      action: <Button variant="primary" Icon={CalendarClock} onClick={() => navigate("/student/my-timetable")}>My timetable</Button>,
    };
  } else if (nextTask) {
    focus = {
      label: "Next up", title: nextTask.title,
      meta: <><span><BookOpen size={14} /> {nextTask.courseTitle}</span><StatusChip status={nextTask.due.status} label={nextTask.due.text} /></>,
      action: <Button variant="primary" Icon={ClipboardList} onClick={() => navigate(`/student/courses/${nextTask.courseId}/assignments`)}>Open assignment</Button>,
    };
  } else if (nextExam) {
    focus = {
      label: "Next exam", title: nextExam.subject,
      meta: <>
        {nextExam.exam_date && <span><CalendarClock size={14} /> {new Date(nextExam.exam_date).toLocaleDateString("en-KE", { weekday: "long", day: "numeric", month: "long" })}</span>}
        {nextExam.venue && <span><MapPin size={14} /> {nextExam.venue}</span>}
      </>,
      action: null,
    };
  }

  const dueItems = tasks.slice(0, 5).map((t) => ({
    key: `a-${t.assignmentId}`, title: t.title, meta: t.courseTitle, Icon: ClipboardList,
    tone: t.due.status === "overdue" ? "danger" : t.due.status === "soon" ? "warning" : "teal",
    chip: <StatusChip status={t.due.status} label={t.due.text} />, onClick: () => navigate(`/student/courses/${t.courseId}/assignments`),
  }));
  const announcements = (lms?.announcements || []).slice(0, 2).map((a) => ({ key: `n-${a.id}`, title: a.title, body: a.body, at: a.publishedAt, from: a.courseTitle }));
  const noticeRows = [...announcements, ...notices.map((n) => ({ key: `m-${n.id}`, title: n.title || "Notice", body: n.message || n.body, at: n.createdAt, unread: !n.isRead }))].slice(0, 4);

  const showFees = pageOn("/student/fees") && fees && Number(fees.charged) > 0;
  const balance = showFees ? Number(fees.balance) || 0 : 0;
  const pct = showFees ? Math.max(0, Math.min(100, Math.round(Number(fees.percentPaid) || 0))) : 0;

  /* update 76: what students open most, one press away as tiles (no dropdown menu); each only when the school
     has that page on for students. An "Exam in progress" card (children) stays above them.
     update 78: Leave-out in place of Marks & grades, Attendance in place of Notices, and Meals & dining added
     (Leave-out and Meals also need the feature on for the school: featureOff from the dashboard). */
  const pendingLeave = (leaves || []).filter((l) => String(l.status || "").toLowerCase() === "pending").length;
  const approvedLeave = (leaves || []).some((l) => ["approved", "admin_granted"].includes(String(l.status || "").toLowerCase()) && !l.reentry_time);
  // update 89: while out, the tile says when to be back
  const outLeave = (leaves || []).find((l) => l.exit_time && !l.reentry_time);
  const outDue = outLeave ? dueAtOf(outLeave) : null;
  const leaveHint = outDue ? `Out: back by ${new Date(outDue).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
    : pendingLeave ? `${pendingLeave} waiting for approval` : approvedLeave ? "Leave-out approved" : "Ask to go out or home";
  const attRate = attendance && Number.isFinite(Number(attendance.rate)) ? Math.round(Number(attendance.rate)) : null;
  const mealsLeft = mealCard && String(mealCard.status || "").toLowerCase() === "active" && Number.isFinite(Number(mealCard.meals_remaining)) ? Number(mealCard.meals_remaining) : null;
  const shortcuts = [
    lmsOn && { key: "learn", label: "My learning", hint: tasks.length ? `${tasks.length} to do` : "Lessons and assignments", Icon: BookOpen, onClick: () => navigate("/student/learning"), main: true },
    pageOn("/student/e-assessments") && { key: "eas", label: "E-assessments", hint: nextExam ? `Next: ${nextExam.subject}` : "Tests and exams", Icon: MonitorCheck, onClick: () => navigate("/student/e-assessments") },
    !featureOff.leave && pageOn("/student/leave") && { key: "leave", label: "Leave-out", hint: leaveHint, Icon: DoorOpen, onClick: () => navigate("/student/leave?new=1") },
    pageOn("/student/report") && { key: "report", label: "Report card", hint: "This term's report", Icon: FileText, onClick: () => navigate("/student/report") },
    pageOn("/student/my-timetable") ? { key: "tt", label: "My timetable", hint: "This week's lessons", Icon: CalendarClock, onClick: () => navigate("/student/my-timetable") }
      : pageOn("/student/timetable") && { key: "tt", label: "Class timetable", hint: "This week's lessons", Icon: CalendarClock, onClick: () => navigate("/student/timetable") },
    pageOn("/student/live") && { key: "live", label: "Live classes", hint: "Join a class", Icon: Radio, onClick: () => navigate("/student/live") },
    pageOn("/student/fees") && { key: "fees", label: balance > 0 ? "Pay fees" : "Fees", hint: balance > 0 ? `${ksh(balance)} to pay` : "Statement and receipts", Icon: Wallet, onClick: () => navigate("/student/fees") },
    pageOn("/student/attendance") && { key: "attendance", label: "Attendance", hint: attRate !== null ? `${attRate}% attended` : "Your attendance record", Icon: CalendarCheck, onClick: () => navigate("/student/attendance") },
    !featureOff.meals && pageOn("/student/meals") && { key: "meals", label: "Meals & dining", hint: mealsLeft !== null ? `${mealsLeft} meal${mealsLeft === 1 ? "" : "s"} left` : "Your meal card", Icon: Utensils, onClick: () => navigate("/student/meals") },
  ].filter(Boolean);
  if (shortcuts.length && !shortcuts.some((x) => x.main)) shortcuts[0].main = true;

  return (
    <>
      <Welcome
        eyebrow={longDate(now)}
        title={`Welcome back, ${firstOf(user.name)}`}
        sub={<>
          {user.studentClass && <span><GraduationCap size={15} /> {user.studentClass}</span>}
          {user.admissionNo && <span><IdCard size={15} /> {user.admissionNo}</span>}
          {!ttLoading && published && <span><Clock size={15} /> {rows.length ? `${day.remaining} of ${rows.length} lesson${rows.length === 1 ? "" : "s"} left today` : "No lessons today"}</span>}
        </>}
      />

      {children}

      <Shortcuts items={shortcuts} />

      <div className="hm-grid">
        {ttLoading ? <Skeleton h={280} r={20} /> : (
          <TodayCard
            label={focus?.label || "Next up"} Icon={CalendarClock} ariaLabel="Next up"
            title={focus?.title || null}
            empty={published ? (rows.length ? "No more lessons today, and nothing due. Enjoy your evening." : "No lessons today, and nothing due.") : "Nothing scheduled right now. Your lessons show here once the school publishes the timetable."}
            meta={focus?.meta}
            actions={focus?.action || (pageOn("/student/my-timetable") ? <Button Icon={CalendarClock} onClick={() => navigate("/student/my-timetable")}>My timetable</Button> : null)}
          >
            {rows.length > 0 && <DayList rows={day.rows} />}
          </TodayCard>
        )}

        <div className="hm-stack">
          {lmsOn && (
            <Panel title="Due work" Icon={ClipboardList} desc="Assignments waiting for you, soonest first."
              actions={<Button size="sm" variant="ghost" onClick={() => navigate("/student/learning")}>All work <ArrowRight size={14} /></Button>} delay={3}>
              <TaskList items={dueItems} loading={lmsLoading} allClear="Nothing due. You are up to date." />
            </Panel>
          )}
          <Panel title="Notices" Icon={Megaphone} desc="From your school and teachers."
            actions={pageOn("/student/notifications") && <Button size="sm" variant="ghost" onClick={() => navigate("/student/notifications")}>All <ArrowRight size={14} /></Button>} delay={4}>
            {noticeRows.length === 0 ? <div className="hm-allclear"><Bell size={17} style={{ color: "var(--text-muted)" }} /> No new notices.</div> : (
              <div>
                {noticeRows.map((n) => (
                  <div key={n.key} className="hm-notice">
                    <b>{n.title}{n.unread && <span className="hm-chip" data-tone="primary" style={{ marginLeft: 8, height: 20, fontSize: 11.5 }}>New</span>}</b>
                    {n.body && <p>{String(n.body).slice(0, 220)}</p>}
                    <small>{[n.from, ago(n.at)].filter(Boolean).join(" · ")}</small>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      </div>

      {showFees && (
        <div className="hm-feeline dc-rise" style={{ "--d": 3 }} aria-label="Fees">
          <Wallet size={16} aria-hidden="true" />
          {balance > 0 ? <span>Fee balance <b>{ksh(balance)}</b></span> : <span><b>Fees paid up</b></span>}
          <span className="hm-mini-bar" aria-hidden="true"><i style={{ width: `${pct}%` }} /></span>
          <span>{pct}% paid</span>
          <Button size="sm" variant={balance > 0 ? "primary" : "secondary"} onClick={() => navigate("/student/fees")}>{balance > 0 ? "Pay fees" : "View fees"}</Button>
        </div>
      )}
    </>
  );
}
