/* =========================================================================
   TEACHER TODAY (update 69) — the top of the teacher dashboard: a daily planner, not an analytics console.
     • "Good morning, Name" and My day
     • Shortcuts: Take attendance (strongest), Create assignment, Enter marks; update 74 adds the other
       everyday jobs as tiles (lesson plan, mark scripts, live class, timetable, students, notices) — no menu button
     • Next class (glass Today card) with its time, class and room, and Take attendance / Open class,
       followed by today's short timetable
     • Marking queue and upcoming deadlines (invigilation duties in the next 14 days)
   Today's lessons come from GET /api/timetable/teacher/me (the published timetable, or the course
   bulletin at colleges that register for units). The counts come from the overview's /dashboard/teacher.
========================================================================= */
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarCheck, PenSquare, ClipboardPlus, PenLine, Undo2, LifeBuoy, Clock, MapPin, Users, CalendarClock,
  DoorOpen, ShieldCheck, NotebookPen, Radio, GraduationCap, Bell,
} from "lucide-react";
import usePaperMarksStatus from "../../hooks/usePaperMarksStatus";
import API from "../../api";
import { Panel, Button, Skeleton, greeting, longDate } from "../dashboard/DashboardKit";
import { Welcome, TodayCard, DayList, TaskList, Shortcuts, StatusChip } from "./HomeKit";
import { lessonsToday, coursesToday, dayState, startsIn, upcomingWithin } from "../../utils/homeToday";

const dateWords = (iso) => new Date(`${String(iso).slice(0, 10)}T00:00:00`).toLocaleDateString("en-KE", { weekday: "short", day: "numeric", month: "short" });

export default function TeacherToday({ firstName, data, loading, pageOn }) {
  const navigate = useNavigate();
  const [tt, setTt] = useState(null);
  const [ttLoading, setTtLoading] = useState(true);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let live = true;
    API.get("/timetable/teacher/me")
      .then((r) => { if (live) setTt(r.data || {}); })
      .catch(() => { if (live) setTt({}); })
      .finally(() => { if (live) setTtLoading(false); });
    const tick = setInterval(() => setNow(new Date()), 60000); // "on now / next" moves on by itself
    return () => { live = false; clearInterval(tick); };
  }, []);

  const rows = tt?.teaching
    ? lessonsToday(tt.teaching.project, tt.teaching.placements, "teacher", tt.teaching.teacherId, now)
    : coursesToday(tt?.courses, now);
  const published = !!tt?.teaching || (tt?.courses || []).length > 0;
  const day = dayState(rows, now);
  const focus = day.current || day.next;

  const classes = data?.classes || [];
  const learners = classes.reduce((s, c) => s + (c.students || 0), 0);
  const todo = data?.todo || {};
  const can = (p) => pageOn(p);
  const marksStatus = usePaperMarksStatus();

  const shortcuts = [
    can("/teacher/attendance") && { key: "att", label: "Take attendance", hint: "Open the class register", Icon: CalendarCheck, onClick: () => navigate("/teacher/attendance"), main: true },
    can("/teacher/courses") ? { key: "asg", label: "Create assignment", hint: "In one of your courses", Icon: ClipboardPlus, onClick: () => navigate("/teacher/courses") }
      : can("/teacher/assessments") && { key: "asg", label: "Create assessment", hint: "Set a CAT or assignment", Icon: ClipboardPlus, onClick: () => navigate("/teacher/assessments") },
    // update 70: only while the office is asking this teacher for paper-exam marks
    can("/teacher/marks") && marksStatus.show && { key: "marks", label: "Enter exam marks", hint: `${marksStatus.papers} paper${marksStatus.papers === 1 ? "" : "s"} to mark`, Icon: PenSquare, onClick: () => navigate("/teacher/marks") },
    // update 74: everyday jobs one press away, each only when the school has that page on for teachers
    can("/teacher/professional-documents") && { key: "plan", label: "New lesson plan", hint: "Professional documents", Icon: NotebookPen, onClick: () => navigate("/teacher/professional-documents?new=lesson_plan") },
    can("/teacher/e-assessments") && { key: "scripts", label: "Mark scripts", hint: todo.toMark > 0 ? `${todo.toMark} waiting` : "E-assessments", Icon: PenLine, onClick: () => navigate("/teacher/e-assessments") },
    can("/teacher/live") && { key: "live", label: "Live class", hint: "Start or join one", Icon: Radio, onClick: () => navigate("/teacher/live") },
    can("/teacher/timetable") && { key: "tt", label: "My timetable", hint: "This week's lessons", Icon: CalendarClock, onClick: () => navigate("/teacher/timetable") },
    can("/teacher/students") && { key: "students", label: "My students", hint: "Class lists and profiles", Icon: GraduationCap, onClick: () => navigate("/teacher/students") },
    can("/teacher/notifications") && { key: "notices", label: "Notices", hint: "From the office", Icon: Bell, onClick: () => navigate("/teacher/notifications") },
  ].filter(Boolean);
  if (shortcuts.length && !shortcuts.some((s) => s.main)) shortcuts[0].main = true;

  const queue = [
    can("/teacher/e-assessments") && todo.toMark > 0 && { key: "mark", title: "Scripts to mark", meta: "Submitted, not yet marked", Icon: PenLine, tone: "warning", count: todo.toMark, onClick: () => navigate("/teacher/e-assessments") },
    can("/teacher/professional-documents") && todo.docsReturned > 0 && { key: "docs", title: "Documents returned", meta: "Need your changes", Icon: Undo2, tone: "danger", count: todo.docsReturned, onClick: () => navigate("/teacher/professional-documents") },
    (data?.learners?.support?.length || 0) > 0 && { key: "support", title: "Learners below 50%", meta: "Across your subjects", Icon: LifeBuoy, tone: "primary", count: data.learners.support.length, onClick: () => document.getElementById("to-support")?.scrollIntoView({ behavior: "smooth", block: "start" }) },
  ].filter(Boolean);

  const duties = upcomingWithin(tt?.duties || [], 14, now).slice(0, 5);
  const deadlines = duties.map((d, i) => {
    const days = Math.round((new Date(`${d.date}T00:00:00`) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
    return {
      key: `duty-${d.sessionId}-${i}`, title: `Invigilation · ${d.venue}`, meta: `${dateWords(d.date)}${d.start ? ` · ${d.start}${d.end ? `–${d.end}` : ""}` : ""}${d.papers ? ` · ${d.papers}` : ""}`,
      Icon: ShieldCheck, tone: days <= 2 ? "warning" : "teal", chip: days <= 2 ? <StatusChip status="soon" label={days === 0 ? "Today" : days === 1 ? "Tomorrow" : "In 2 days"} /> : null,
      onClick: can("/teacher/exam-room") ? () => navigate("/teacher/exam-room") : undefined,
    };
  });

  const lessonsLeft = day.remaining;
  return (
    <>
      <Welcome
        eyebrow={`My day · ${longDate(now)}`}
        title={`${greeting(now)}, ${firstName}`}
        sub={<>
          {!ttLoading && published && <span><Clock size={15} /> {rows.length ? `${lessonsLeft} of ${rows.length} lesson${rows.length === 1 ? "" : "s"} left today` : "No lessons today"}</span>}
          {!loading && classes.length > 0 && <span><Users size={15} /> {classes.length} subject class{classes.length === 1 ? "" : "es"} · {learners.toLocaleString("en-KE")} learners</span>}
        </>}
      />

      <Shortcuts items={shortcuts} />

      <div className="hm-grid">
        {ttLoading ? <Skeleton h={300} r={20} /> : (
          <TodayCard
            label={day.current ? "On now" : "Next class"} Icon={CalendarClock} ariaLabel="My day"
            title={focus ? focus.title : null}
            empty={!published ? "Your timetable has not been published yet. Your lessons will show here once the office publishes it."
              : rows.length ? "No more lessons today. Well done." : "No lessons on your timetable today."}
            meta={focus && <>
              <span><Clock size={14} /> {focus.start}{focus.end ? `–${focus.end}` : ""}{!day.current && startsIn(focus.start, now) ? ` · starts ${startsIn(focus.start, now)}` : ""}</span>
              {focus.detail && <span><MapPin size={14} /> {focus.detail}</span>}
              {focus.period && <span>Period {focus.period}</span>}
            </>}
            actions={focus ? <>
              {can("/teacher/attendance") && <Button variant="primary" Icon={CalendarCheck} onClick={() => navigate("/teacher/attendance")}>Take attendance</Button>}
              {can("/teacher/students") && <Button Icon={DoorOpen} onClick={() => navigate("/teacher/students")}>Open class</Button>}
            </> : can("/teacher/timetable") ? <Button Icon={CalendarClock} onClick={() => navigate("/teacher/timetable")}>Open my timetable</Button> : null}
          >
            {rows.length > 0 && <DayList rows={day.rows} />}
          </TodayCard>
        )}

        <div className="hm-stack">
          <Panel title="Marking queue" Icon={PenLine} desc="Work waiting for you." delay={3}>
            <TaskList items={queue} loading={loading} allClear="All caught up. Nothing to mark or fix." />
          </Panel>
          <Panel title="Upcoming deadlines" Icon={CalendarClock} desc="Exam duties in the next two weeks." delay={4}>
            <TaskList items={deadlines} loading={ttLoading} allClear="No deadlines in the next two weeks." />
          </Panel>
        </div>
      </div>
    </>
  );
}
