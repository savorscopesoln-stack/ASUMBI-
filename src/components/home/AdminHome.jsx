/* =========================================================================
   ADMIN HOME (update 69) — the top of the admin Dashboard.
     • Greeting with the school name and one Quick action menu
     • Four solid metric cards: active students, attendance today, fees received, marking in progress
     • School pulse (switch: attendance / fees / exams) beside Needs attention (the approvals queue)
     • Recent payments: a compact table with filters and Paid / Pending / Unmatched status chips
     • The detailed charts (update 34) under "More insights", hidden until asked for
   One call: GET /api/dashboard/admin (polled every 2 minutes); the live counts come from the page's /stats.
========================================================================= */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Zap, UserPlus, Receipt, Bell, CalendarCheck, MonitorCheck, DoorOpen, UserRoundCog, FileText, PenLine,
  Inbox, ChevronDown, RefreshCw, ArrowRight, BarChart3, Building2,
} from "lucide-react";
import API from "../../api";
import { Panel, Button, EmptyState, Skeleton, greeting, longDate } from "../dashboard/DashboardKit";
import { TrendChart, Bars } from "../dashboard/DashCharts";
import { TONE, scoreTone, ksh, kshShort, shortDay, weekday, DASH_CHART_CSS } from "../dashboard/dashChartUtil";
import AdminInsights from "../dashboard/AdminInsights";
import { Welcome, StatCards, TaskList, Segmented, StatusChip, SectionTitle } from "./HomeKit";
import { channelLabel } from "../../utils/homeToday";
import useShellContext from "../../hooks/useShellContext";
import { startPoll } from "../../utils/smartPoll";

const APPROVAL_ICON = {
  "Leave requests": DoorOpen, "Profile changes": UserRoundCog, "Documents to review": FileText,
  "Assessments to approve": MonitorCheck, "Scripts awaiting marking": PenLine, "Unmatched payments": Receipt,
};
const APPROVAL_PAGE = {
  "Leave requests": "Leave-out", "Profile changes": "Profile Change Requests", "Documents to review": "Professional Documents",
  "Assessments to approve": "E-Assessments", "Scripts awaiting marking": "E-Assessments", "Unmatched payments": "Fees",
};
const PAY_FILTERS = [
  { value: "all", label: "All" }, { value: "mpesa", label: "M-Pesa" }, { value: "bank", label: "Bank" },
  { value: "cash", label: "Cash" }, { value: "action", label: "Needs action" },
];
const when = (iso) => new Date(iso).toLocaleString("en-KE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const formatRole = (r = "") => String(r).replace(/_/g, " ");

function QuickAction({ actions }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); window.removeEventListener("keydown", onKey); };
  }, [open]);
  if (!actions.length) return null;
  return (
    <div style={{ position: "relative" }} ref={ref}>
      <Button variant="primary" Icon={Zap} onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}>
        Quick action <ChevronDown size={15} />
      </Button>
      {open && (
        <div className="dc-floating" data-align="right" role="menu" aria-label="Quick actions" style={{ width: 260 }}>
          {actions.map(({ label, hint, Icon, onClick }) => (
            <button key={label} type="button" role="menuitem" className="dc-floating-item" onClick={() => { setOpen(false); onClick(); }}>
              {Icon && <Icon size={16} />} <span>{label}</span>{hint && <small>{hint}</small>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminHome({ user, canSee, stats, statsLoading, graduated = 0 }) {
  const navigate = useNavigate();
  const ctx = useShellContext();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pulse, setPulse] = useState(null);
  const [payFilter, setPayFilter] = useState("all");
  const [showMore, setShowMore] = useState(() => localStorage.getItem("dc-home-insights") === "1");

  const load = useCallback(async (quiet) => {
    if (quiet) setRefreshing(true);
    try { const r = await API.get("/dashboard/admin"); setData(r.data || {}); }
    catch { setData((d) => d || {}); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => {
    load();
    return startPoll(() => load(true), 120000);
  }, [load]);
  useEffect(() => { localStorage.setItem("dc-home-insights", showMore ? "1" : "0"); }, [showMore]);

  const fees = canSee("Fees") ? data?.fees : null;
  const att = canSee("AttendanceReport") ? data?.attendance : null;
  const exams = canSee("E-Assessments") ? data?.exams : null;
  const perf = canSee("Reports") || canSee("Marks") ? data?.performance : null;
  const payments = canSee("Fees") ? data?.payments : null;
  const approvals = (data?.approvals || []).filter((a) => canSee(APPROVAL_PAGE[a.key] || "Dashboard"));

  /* ── metric cards ── */
  const today = att?.daily?.length ? att.daily[att.daily.length - 1] : null;
  const todayIn = att ? (att.today?.present || 0) + (att.today?.late || 0) : 0;
  const last7 = (fees?.daily || []).slice(-7).reduce((s, d) => s + d.amount, 0);
  const prev7 = (fees?.daily || []).slice(-14, -7).reduce((s, d) => s + d.amount, 0);
  const feeTrend = fees && prev7 > 0 ? Math.round(((last7 - prev7) / prev7) * 100) : null;
  const cards = [
    { label: "Active students", value: (stats.activeStudents || 0).toLocaleString("en-KE"),
      foot: stats.students ? `of ${stats.students.toLocaleString("en-KE")} on the register` : "On the register", onClick: canSee("Students") ? () => navigate("/students") : undefined },
    att ? { label: "Attendance today", value: today?.rate != null ? Math.round(today.rate) : todayIn.toLocaleString("en-KE"), suffix: today?.rate != null ? "%" : "",
      foot: att.today?.sessions ? `${todayIn.toLocaleString("en-KE")} checked in${att.today.late ? ` · ${att.today.late} late` : ""}` : "No register today", onClick: () => navigate("/attendance-report") }
      : { label: "Teachers", value: (stats.teachers || 0).toLocaleString("en-KE"), foot: stats.teachers && stats.students ? `1 teacher for ${Math.round(stats.students / stats.teachers)} students` : "" },
    fees ? { label: "Fees received", value: kshShort(fees.last30), foot: `Last 30 days · ${fees.rate}% of charged fees collected`,
      trend: feeTrend == null ? null : { text: `${feeTrend >= 0 ? "+" : ""}${feeTrend}% this week`, tone: feeTrend >= 0 ? "success" : "danger" }, onClick: () => navigate("/fees") }
      : { label: "User accounts", value: (stats.users || 0).toLocaleString("en-KE"), foot: "Staff and office accounts" },
    exams ? { label: "Marking in progress", value: (exams.toMark || 0).toLocaleString("en-KE"), foot: `${exams.live} live assessment${exams.live === 1 ? "" : "s"} · ${exams.submissionsThisWeek} submitted this week`, onClick: () => navigate("/e-assessments") }
      : { label: "Graduated", value: graduated.toLocaleString("en-KE"), foot: "All-time records" },
  ];

  /* ── school pulse ── */
  const pulseOptions = [att && { value: "attendance", label: "Attendance" }, fees && { value: "fees", label: "Fees" }, (exams || perf) && { value: "exams", label: "Exams" }].filter(Boolean);
  const pulseOn = pulseOptions.some((o) => o.value === pulse) ? pulse : pulseOptions[0]?.value;

  /* ── needs attention ── */
  const tasks = approvals.filter((a) => a.count > 0).sort((a, b) => b.count - a.count).map((a) => ({
    key: a.key, title: a.label, Icon: APPROVAL_ICON[a.key] || Inbox, tone: a.key === "Unmatched payments" ? "danger" : "warning",
    count: a.count, meta: a.key === "Unmatched payments" ? "Match them to a student" : "Waiting for a decision", onClick: () => navigate(a.link),
  }));

  /* ── recent payments ── */
  const payRows = (payments || []).filter((p) => (payFilter === "all" ? true
    : payFilter === "action" ? ["unmatched", "pending", "failed"].includes(p.status)
      : payFilter === "mpesa" ? ["mpesa", "m-pesa"].includes(p.channel) : p.channel === payFilter));

  const quick = [
    canSee("Registration") && { label: "Register a student", Icon: UserPlus, onClick: () => navigate("/registration") },
    canSee("Fees") && { label: "Record a payment", Icon: Receipt, onClick: () => navigate("/fees") },
    canSee("Notifications") && { label: "Send a notice", Icon: Bell, onClick: () => navigate("/notifications") },
    canSee("AttendanceReport") && { label: "Today's attendance", Icon: CalendarCheck, onClick: () => navigate("/attendance-report") },
    canSee("E-Assessments") && { label: "New e-assessment", Icon: MonitorCheck, onClick: () => navigate("/e-assessments") },
  ].filter(Boolean);

  const name = user.username || user.name || "there";
  return (
    <>
      <style>{DASH_CHART_CSS}</style>
      <Welcome
        eyebrow={longDate()}
        title={`${greeting()}, ${name}`}
        sub={<>
          {ctx.fullName && <span><Building2 size={15} /> {ctx.fullName}</span>}
          {ctx.term && <span>{ctx.term}</span>}
          <span style={{ textTransform: "capitalize" }}>{formatRole(user.role || "admin")}</span>
        </>}
        actions={<QuickAction actions={quick} />}
      />

      <StatCards items={cards} loading={statsLoading || loading} />

      <div className="hm-grid">
        {pulseOptions.length > 0 ? (
          <Panel title="School pulse" desc={pulseOn === "fees" ? "Money received each day, last 30 days." : pulseOn === "attendance" ? "Check-in rate, last 7 days." : "Online exams and marks."}
            actions={<Segmented label="Show" options={pulseOptions} value={pulseOn} onChange={setPulse} />} delay={2}>
            {loading ? <Skeleton h={240} r={12} /> : pulseOn === "attendance" ? (
              <>
                <div className="hm-pulse-figs">
                  <div><b>{att.today?.sessions || 0}</b><span>Registers today</span></div>
                  <div><b>{att.today?.open || 0}</b><span>Open now</span></div>
                  <div><b>{(att.today?.present || 0).toLocaleString("en-KE")}</b><span>Present</span></div>
                  <div><b>{(att.today?.late || 0).toLocaleString("en-KE")}</b><span>Late</span></div>
                </div>
                {att.daily.some((d) => d.rate != null) ? (
                  <Bars data={att.daily} xKey="date" yKey="rate" name="Checked in" domain={[0, 100]} height={190}
                    tickFormat={weekday} labelFormat={(d, p) => `${shortDay(d)} · ${p ? p.present + p.late : 0} of ${p?.expected || 0} expected`}
                    colorOf={() => TONE.primary} ariaLabel={`Attendance per day: ${att.daily.map((d) => `${d.date} ${d.rate ?? "none"}`).join(", ")}`} />
                ) : <EmptyState Icon={CalendarCheck} title="No closed registers this week" />}
              </>
            ) : pulseOn === "fees" ? (
              <>
                <div className="hm-pulse-figs">
                  <div><b>{kshShort(fees.last30)}</b><span>Received, 30 days</span></div>
                  <div><b>{fees.rate}%</b><span>Of charged fees collected</span></div>
                  <div><b style={{ color: fees.balance > 0 ? "var(--destructive)" : undefined }}>{kshShort(fees.balance)}</b><span>Outstanding</span></div>
                </div>
                <TrendChart data={fees.daily} xKey="date" unit="KSh" domain={[0, "auto"]} height={190}
                  lines={[{ key: "amount", name: "Received", color: TONE.primary, area: true, dots: false }]}
                  tickFormat={shortDay} labelFormat={(d) => new Date(`${d}T00:00:00`).toLocaleDateString("en-KE", { weekday: "long", day: "numeric", month: "long" })}
                  valueFormat={(v) => ksh(v)} ariaLabel={`Fees received per day over 30 days, total ${ksh(fees.last30)}`} />
              </>
            ) : (
              <>
                <div className="hm-pulse-figs">
                  {exams && <div><b>{exams.live}</b><span>Live assessments</span></div>}
                  {exams && <div><b>{exams.submissionsThisWeek.toLocaleString("en-KE")}</b><span>Submitted this week</span></div>}
                  {exams && <div><b>{exams.toMark.toLocaleString("en-KE")}</b><span>Waiting for marking</span></div>}
                  {perf?.overall != null && <div><b>{perf.overall}%</b><span>School average</span></div>}
                </div>
                {perf?.byClass?.length ? (
                  <Bars data={perf.byClass} xKey="className" yKey="avg" name="Average" domain={[0, 100]} height={190}
                    colorOf={(r) => TONE[scoreTone(r.avg)]} refLine={perf.overall != null ? { value: perf.overall } : null}
                    tickFormat={(v) => (String(v).length > 12 ? `${String(v).slice(0, 11)}…` : v)}
                    ariaLabel={`Average per class: ${perf.byClass.map((c) => `${c.className} ${c.avg}%`).join(", ")}`} />
                ) : <EmptyState Icon={BarChart3} title="No marks in the last 6 months" />}
              </>
            )}
          </Panel>
        ) : <span />}

        <Panel title="Needs attention" Icon={Inbox} desc="Requests and payments waiting for someone in the office."
          actions={<Button size="sm" variant="ghost" Icon={RefreshCw} onClick={() => load(true)} loading={refreshing} aria-label="Refresh the dashboard">Refresh</Button>} delay={3}>
          <TaskList items={tasks} loading={loading} allClear="All caught up. Nothing is waiting for you." />
        </Panel>
      </div>

      {(loading || payments) && (
        <Panel title="Recent payments" Icon={Receipt} desc="The latest fee payments and M-Pesa prompts, newest first."
          actions={<>
            <div className="hm-filters" role="group" aria-label="Filter payments">
              {PAY_FILTERS.map((f) => <button key={f.value} type="button" className="hm-filter" aria-pressed={payFilter === f.value} onClick={() => setPayFilter(f.value)}>{f.label}</button>)}
            </div>
            <Button size="sm" variant="ghost" onClick={() => navigate("/fees")}>Open fees <ArrowRight size={14} /></Button>
          </>} delay={4} style={{ marginBottom: 20 }}>
          {loading ? <Skeleton h={180} r={12} /> : !payRows.length ? (
            <EmptyState Icon={Receipt} title={payments.length ? "No payments match this filter" : "No payments yet"} hint={payments.length ? "Choose All to see every payment." : "Payments show here as soon as they arrive."} />
          ) : (
            <div className="hm-table-wrap">
              <table className="hm-table" aria-label="Recent payments">
                <thead><tr><th>Student</th><th>Amount</th><th>Channel</th><th>Status</th><th className="hide-sm">Reference</th><th className="hide-sm">When</th></tr></thead>
                <tbody>
                  {payRows.map((p) => (
                    <tr key={p.id}>
                      <td>{p.name || <span className="dc-muted">Not matched yet</span>}</td>
                      <td className="num">{ksh(p.amount)}</td>
                      <td>{channelLabel(p.channel)}</td>
                      <td><StatusChip status={p.status} /></td>
                      <td className="muted hide-sm">{p.ref || "—"}</td>
                      <td className="muted hide-sm">{when(p.at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      <SectionTitle>
        More insights <span>Enrolment, fee collection, performance and recent activity</span>
        <span style={{ marginLeft: "auto" }}>
          <Button size="sm" onClick={() => setShowMore((v) => !v)} aria-expanded={showMore}>{showMore ? "Hide charts" : "Show charts"}</Button>
        </span>
      </SectionTitle>
      {showMore && <AdminInsights canSee={canSee} data={data} loading={loading} hide={["approvals"]} />}
    </>
  );
}
