/* =========================================================================
   TEACHER OVERVIEW (update 34) — the top of the teacher dashboard.
   One call: GET /api/dashboard/teacher. Shows the teacher's classes and how
   they are doing, the marks trend, the grade spread, who needs support,
   what is waiting (scripts to mark, returned documents) and attendance.
========================================================================= */
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users, LineChart as LineIcon, PieChart as PieIcon, LifeBuoy, Trophy, FileText, CalendarCheck,
  PenLine, BookOpen, Undo2, ArrowRight, Plus,
} from "lucide-react";
import API from "../../api";
import { usePortalPageAccess } from "../../hooks/usePortalPageAccess";
import { Panel, Button, Badge, EmptyState, Skeleton, ProgressBar } from "./DashboardKit";
import TeacherToday from "../home/TeacherToday";
import { TrendChart, Bars, Ring, ActionTile } from "./DashCharts";
import { TONE, BAND_COLOURS, scoreTone, shortDay, weekday, DASH_CHART_CSS } from "./dashChartUtil";

const KIND = [
  { key: "scheme", label: "Schemes of work" },
  { key: "lesson_plan", label: "Lesson plans" },
  { key: "record", label: "Records of work" },
];
const STATUS_TONE = { draft: undefined, submitted: "info", returned: "warning", approved: "success" };

export default function TeacherOverview({ firstName }) {
  const navigate = useNavigate();
  const { isEnabled: pageOn } = usePortalPageAccess("teacher");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    API.get("/dashboard/teacher")
      .then((r) => { if (live) setData(r.data); })
      .catch(() => { if (live) setFailed(true); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);

  const classes = data?.classes || [];
  const todo = data?.todo || {};
  const docsOn = pageOn("/teacher/professional-documents");

  return (
    <section aria-label="Overview" style={{ marginBottom: 28 }}>
      <style>{DASH_CHART_CSS}</style>
      {/* update 69: the daily planner (greeting, shortcuts, next class, today's lessons, marking queue, deadlines) */}
      <TeacherToday firstName={firstName} data={data} loading={loading} pageOn={pageOn} />

      {failed ? null : (
        <>
          <h2 className="hm-section-title">Class snapshot <span>How your classes are doing</span></h2>
          <div className="dc-grid dc-grid-main">
            <Panel title="My classes" Icon={Users} desc="Average mark of each class in the subject you teach them." delay={2}>
              {loading ? <Skeleton h={220} r={12} /> : !classes.length ? (
                <EmptyState Icon={Users} title="No classes assigned yet" hint="Ask the office to assign your subjects and classes." />
              ) : classes.some((c) => c.avg != null) ? (
                <div className="dc-list">
                  {classes.map((c) => (
                    <div key={`${c.subjectId}:${c.classId}`} className="dc-list-row">
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="dc-list-title">{c.className}</div>
                        <div className="dc-list-sub">{c.code ? `${c.code} · ` : ""}{c.subject} · {c.students} learners · {c.assessments} assessment{c.assessments === 1 ? "" : "s"}</div>
                      </div>
                      {c.avg != null && <span style={{ width: 90 }}><ProgressBar value={c.avg} tone={scoreTone(c.avg)} height={6} /></span>}
                      <Badge tone={c.avg == null ? undefined : scoreTone(c.avg)}>{c.avg == null ? "No marks yet" : `${c.avg}%`}</Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="dc-list">
                  {classes.map((c) => (
                    <div key={`${c.subjectId}:${c.classId}`} className="dc-list-row">
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="dc-list-title">{c.className}</div>
                        <div className="dc-list-sub">{c.subject} · {c.students} learners</div>
                      </div>
                      <Badge>No marks yet</Badge>
                    </div>
                  ))}
                </div>
              )}
            </Panel>

            <Panel title="Grade spread" Icon={PieIcon} desc="Your learners' marks in the last 6 months, by band." delay={3}>
              {loading ? <Skeleton h={220} r={12} /> : !data?.bands ? (
                <EmptyState Icon={PieIcon} title="No marks yet" />
              ) : (
                <Bars data={data.bands} xKey="band" yKey="count" name="Marks" unit="" colorOf={(r) => BAND_COLOURS[r.band]}
                  ariaLabel={`Marks per band: ${data.bands.map((b) => `${b.band}% ${b.count}`).join(", ")}`} />
              )}
            </Panel>
          </div>

          <div className="dc-grid dc-grid-2">
            <Panel title="Marks trend" Icon={LineIcon} desc="Average of your learners in each assessment." delay={4}>
              {loading ? <Skeleton h={220} r={12} /> : !(data?.trend || []).length ? (
                <EmptyState Icon={LineIcon} title="No assessments marked yet" />
              ) : (
                <TrendChart data={data.trend} xKey="name" lines={[{ key: "avg", name: "Average", color: TONE.primary, area: true }]}
                  refLine={{ value: 50, label: "50%" }}
                  tickFormat={(v) => (String(v).length > 12 ? `${String(v).slice(0, 11)}…` : v)}
                  labelFormat={(l, p) => `${l}${p?.term ? ` · Term ${p.term} ${p.year || ""}` : ""} (${p?.marks || 0} marks)`}
                  ariaLabel={`Average per assessment: ${data.trend.map((x) => `${x.name} ${x.avg}%`).join(", ")}`} />
              )}
            </Panel>

            <Panel title="Learners" Icon={Trophy} desc="Average across your subjects in the last 6 months." delay={5} id="to-support">
              {loading ? <Skeleton h={220} r={12} /> : !data?.learners ? (
                <EmptyState Icon={Trophy} title="No marks yet" />
              ) : (
                <div className="dc-grid dc-grid-2" style={{ marginBottom: 0, gap: 18 }}>
                  <div>
                    <div className="dch-section-title"><Trophy size={14} /> Top performers</div>
                    <div className="dch-people">
                      {data.learners.top.map((p, i) => (
                        <div key={p.id} className="dch-person">
                          <span className="dch-person-rank">{i + 1}</span>
                          <span className="dch-person-name">{p.name}<div className="dch-person-sub">{p.className}</div></span>
                          <Badge tone={scoreTone(p.avg)}>{p.avg}%</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="dch-section-title"><LifeBuoy size={14} /> Need support</div>
                    {data.learners.support.length === 0 ? <div className="dc-muted" style={{ fontSize: 13 }}>Everyone is at 50% or above.</div> : (
                      <div className="dch-people">
                        {data.learners.support.map((p) => (
                          <div key={p.id} className="dch-person">
                            <span className="dch-person-name">{p.name}<div className="dch-person-sub">{p.className}</div></span>
                            <Badge tone="danger">{p.avg}%</Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </Panel>
          </div>

          <div className={docsOn && data?.attendance ? "dc-grid dc-grid-2" : "dc-grid"}>
            {docsOn && (
              <Panel title="Professional documents" Icon={FileText} desc="Your schemes of work, lesson plans and records of work."
                actions={<Button size="sm" variant="ghost" onClick={() => navigate("/teacher/professional-documents")}>Open <ArrowRight size={14} /></Button>} delay={6}>
                {loading ? <Skeleton h={140} r={12} /> : (
                  <div className="dc-list">
                    {KIND.map((k) => {
                      const s = (todo.docs || {})[k.key] || {};
                      const total = Object.values(s).reduce((a, b) => a + b, 0);
                      return (
                        <div key={k.key} className="dc-list-row">
                          <div className="sd-row-icon" style={{ background: "var(--primary-tint)", color: "var(--primary)", width: 30, height: 30, borderRadius: 9, display: "grid", placeItems: "center" }}>
                            {k.key === "lesson_plan" ? <BookOpen size={15} /> : <FileText size={15} />}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div className="dc-list-title">{k.label}</div>
                            <div className="dch-chips" style={{ marginTop: 4 }}>
                              {total === 0 ? <span className="dc-muted" style={{ fontSize: 12.5 }}>None yet</span> : Object.entries(s).filter(([, n]) => n).map(([st, n]) => <Badge key={st} tone={STATUS_TONE[st]}>{n} {st}</Badge>)}
                            </div>
                          </div>
                          {k.key === "lesson_plan" && <Button size="sm" Icon={Plus} onClick={() => navigate("/teacher/professional-documents?new=lesson_plan")}>New</Button>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Panel>
            )}
            {data?.attendance && (
              <Panel title="Attendance of my classes" Icon={CalendarCheck} desc="Check-in register, last 14 days." delay={7}>
                <div className="dch-split">
                  <Ring value={data.attendance.rate} label="Attendance" sub="checked in" size={100} />
                  <div className="dch-grow">
                    <Bars data={data.attendance.daily} xKey="date" yKey="rate" name="Checked in" domain={[0, 100]} height={150}
                      tickFormat={weekday} labelFormat={(d, p) => `${shortDay(d)} · ${p?.present + p?.late} of ${p?.expected}`}
                      colorOf={(r) => TONE[scoreTone(r.rate == null ? null : r.rate - 10)]}
                      ariaLabel={`Daily attendance: ${data.attendance.daily.map((d) => `${d.date} ${d.rate}%`).join(", ")}`} />
                  </div>
                </div>
              </Panel>
            )}
          </div>
        </>
      )}
    </section>
  );
}
