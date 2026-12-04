/* Staff ▸ Invigilation — offline e-assessments written in Safe Exam Browser with no internet.
   Route: /invigilation (admin, and staff given the "Invigilator" page).
   Backend: /api/offline-exams/admin/* (routes/offlineExams.js).

   Offline exams are an OPTION. Nothing changes for any exam until the school turns them on
   (Setup) and then chooses papers; a paper that is not switched to offline runs online exactly
   as before, and an offline paper can still be written online.
   Papers   : papers by day (single exams and main-exam papers); offline switch; per-paper detail.
   Main exams: each Main Examination's generated timetable; offline per paper or for all papers.
   Rooms    : one entry per invigilator laptop. The room key is shown once, for the invigilator app.
   Answers  : copies that only reached the school through an invigilator laptop (student never
              reconnected) and copies that need review.
   Activity : what happened on student laptops and invigilator laptops (internet on, clock changed...).
   Setup    : invigilator app download, the Safe Exam Browser file for students, the backup file.
   The open tab is kept in ?tab= (and an open paper in ?paper=) so Back works. */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ShieldCheck, FileText, Wifi, Inbox, Activity, Settings2, RefreshCw, ChevronLeft, ChevronRight, Plus, X,
  Download, Copy, KeyRound, AlertTriangle, Send, Laptop, MonitorCheck, Info, CalendarDays, Power,
} from "lucide-react";
import API from "../api";
import {
  Screen, PageHeader, Tabs, Toast, ConfirmProvider, useConfirm, Button, Badge, Panel, MetricStrip, EmptyState,
  Skeleton, Switch,
} from "../components/dashboard/DashboardKit";

const BASE = "/offline-exams";
const get = (url, config = {}) => API.get(url, { ...config, noCache: true });
const errMsg = (e, fallback = "Something went wrong. Try again.") => {
  if (e?.response?.data?.message) return e.response.data.message;
  if (e?.isAxiosError && !e.response) return "Could not reach the school server. Check your connection and try again.";
  return e?.message && !/status code/i.test(e.message) ? e.message : fallback;
};
/* Blob responses carry the server's JSON error as a Blob. */
const blobErr = async (e, fallback) => {
  try { if (e?.response?.data instanceof Blob) { const t = JSON.parse(await e.response.data.text()); if (t?.message) return t.message; } } catch { /* not JSON */ }
  return errMsg(e, fallback);
};
const saveBlob = (data, name) => {
  const url = URL.createObjectURL(data);
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};
const fileName = (res, fallback) => {
  const m = /filename="?([^";]+)"?/i.exec(res?.headers?.["content-disposition"] || "");
  return m ? m[1] : fallback;
};

const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const dayLabel = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
const hm = (ms) => (ms ? new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—");
const when = (v) => {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
};
const ago = (v) => {
  if (!v) return "Never";
  const s = Math.round((Date.now() - new Date(v).getTime()) / 1000);
  if (s < 90) return "Just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return when(v);
};

/* "Mozilla/5.0 (Windows NT 10.0 ...) SEB/3.10.3" -> "Windows · SEB 3.10.3" */
const laptopLabel = (ua) => {
  const s = String(ua || "");
  if (!s) return "—";
  const os = /Windows/i.test(s) ? "Windows" : /Mac OS|Macintosh|macOS/i.test(s) ? "macOS" : /iPad|iPhone/i.test(s) ? "iPad" : /Linux/i.test(s) ? "Linux" : "";
  const seb = /SEB\/([\d.]+)/.exec(s);
  return [os, seb ? `SEB ${seb[1]}` : ""].filter(Boolean).join(" · ") || s.slice(0, 40);
};

const EVENT = {
  internet_on: { label: "Internet turned on", tone: "danger" },
  internet_off: { label: "Internet turned off" },
  clock_changed: { label: "Laptop clock changed", tone: "warning" },
  paper_started: { label: "Paper opened" },
  paper_reopened: { label: "Paper reopened", tone: "warning" },
  paper_submitted: { label: "Paper submitted", tone: "success" },
  time_up: { label: "Time up" },
  stopped_by_invigilator: { label: "Stopped by invigilator", tone: "danger" },
  time_added: { label: "Extra time added", tone: "info" },
  reopen_allowed: { label: "Reopen allowed", tone: "info" },
  room_link_lost: { label: "Invigilator link lost", tone: "warning" },
  room_link_ok: { label: "Invigilator link back" },
  left_window: { label: "Opened outside its time", tone: "danger" },
  storage_lost: { label: "Paper given again (laptop lost it)", tone: "warning" },
  started_twice: { label: "Open on two laptops", tone: "danger" },
  note: { label: "Note" },
};
const COPY_STATUS = {
  pending: { label: "Waiting", tone: "warning" },
  submitted: { label: "Submitted", tone: "success" },
  duplicate: { label: "Already submitted" },
  superseded: { label: "Replaced by newer copy" },
  rejected: { label: "Rejected", tone: "danger" },
};

const CSS = `
.iv-note { display: flex; gap: 10px; align-items: flex-start; padding: 11px 14px; border: 1px solid var(--border); border-radius: var(--radius-sm, 10px); background: var(--surface-2, var(--hover, rgba(0,0,0,.03))); font-size: 13.5px; color: var(--text); }
.iv-note > svg { flex-shrink: 0; margin-top: 2px; color: var(--text-muted); }
.iv-note[data-tone="warning"] > svg { color: var(--warning, #b7791f); }
.iv-stack { display: grid; gap: 20px; }
.iv-toolbar { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.iv-key { display: grid; gap: 10px; }
.iv-key textarea { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12.5px; min-height: 92px; word-break: break-all; }
.iv-steps { margin: 0; padding-left: 20px; display: grid; gap: 8px; font-size: 13.5px; }
.iv-steps li::marker { color: var(--text-muted); font-weight: 600; }
.iv-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12.5px; word-break: break-all; }
.iv-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 20px; }
.iv-sub { font-size: 12.5px; color: var(--text-muted); }
`;

function Note({ tone, children }) {
  return <div className="iv-note" data-tone={tone}>{tone === "warning" ? <AlertTriangle size={16} /> : <Info size={16} />}<span>{children}</span></div>;
}
function ErrorLine({ children, style }) {
  return <div className="dc-alert" role="alert" style={{ margin: 0, ...style }}><AlertTriangle size={16} /><span>{children}</span></div>;
}

/* ───────────────────────────── Papers ───────────────────────────── */
function PapersTab({ data, date, setDate, reload, notify, openPaper, enabled }) {
  const [busy, setBusy] = useState(null);
  const [warn, setWarn] = useState(null);
  const papers = data?.papers || [];
  const onDay = papers.filter((p) => p.on_day);
  const others = papers.filter((p) => !p.on_day && p.offline_mode);

  const toggle = async (p, enabled) => {
    setBusy(p.id); setWarn(null);
    try {
      const r = await API.put(`${BASE}/admin/papers/${p.id}/offline`, { enabled });
      if (r.data.warnings?.length) setWarn({ title: p.title, list: r.data.warnings });
      notify(enabled ? `${p.title} will be written offline.` : `${p.title} is back to online only.`);
      await reload();
    } catch (e) { notify(errMsg(e, "Could not change the paper."), "error"); }
    finally { setBusy(null); }
  };

  const table = (list, label) => (
    <div className="dc-table-wrap">
      <table className="dc-table" aria-label={label}>
        <thead><tr><th>Paper</th><th>Time</th><th>Exam password</th><th>Offline</th><th>Downloaded</th><th>Submitted</th><th>Via invigilator</th></tr></thead>
        <tbody>
          {list.map((p) => (
            <tr key={p.id} className="is-clickable" onClick={() => openPaper(p.id)}>
              <td>
                <div style={{ fontWeight: 600 }}>{p.title}</div>
                <div className="iv-sub">{[p.subject, p.class_name, p.venue].filter(Boolean).join(" · ")}</div>
                {p.main_exam && <div style={{ marginTop: 4 }}><Badge tone="info">{p.main_exam.name || "Main examination"}{p.main_exam.published === false ? " · timetable not published" : ""}</Badge></div>}
              </td>
              <td style={{ whiteSpace: "nowrap" }}>{p.from_label ? <>{p.from_label}<div className="iv-sub">to {p.until_label}</div></> : <span className="dc-muted">Not set</span>}</td>
              <td>{p.password_ok ? (p.password_strong ? <Badge tone="success">Set</Badge> : <Badge tone="warning">Short</Badge>) : <Badge tone="danger">Missing</Badge>}</td>
              <td onClick={(e) => e.stopPropagation()}>
                <Switch checked={p.offline_mode} disabled={busy === p.id || (!enabled && !p.offline_mode)} title={!enabled && !p.offline_mode ? "Turn on offline exams in Setup first" : undefined} label={`Write ${p.title} offline`} onChange={(v) => toggle(p, v)} />
              </td>
              <td>{p.offline_mode ? p.downloaded : "—"}</td>
              <td>{p.offline_mode ? p.submitted : "—"}</td>
              <td>{p.room_pending ? <Badge tone="warning">{p.room_pending} waiting</Badge> : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="iv-stack">
      <Panel
        title="Papers"
        Icon={FileText}
        desc="Single exams and main-exam papers open on this day. Turn on Offline only for papers written in Safe Exam Browser with no internet; every other paper stays online as before. Main-exam papers use the time in their timetable."
        bodyStyle={{ padding: 0 }}
      >
        <div className="iv-toolbar" style={{ padding: "16px 20px 0" }}>
          <Button size="sm" variant="ghost" Icon={ChevronLeft} aria-label="Previous day" onClick={() => setDate(addDays(date, -1))} />
          <input type="date" className="dc-input" aria-label="Date" style={{ width: "auto" }} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          <Button size="sm" variant="ghost" Icon={ChevronRight} aria-label="Next day" onClick={() => setDate(addDays(date, 1))} />
          <span className="iv-sub" style={{ marginLeft: 6 }}>{dayLabel(date)}</span>
          <Button size="sm" variant="ghost" Icon={RefreshCw} aria-label="Refresh" style={{ marginLeft: "auto" }} onClick={reload} />
        </div>
        {warn && (
          <div style={{ padding: "14px 20px 0" }}>
            <Note tone="warning"><strong>{warn.title}:</strong> {warn.list.join(" ")}</Note>
          </div>
        )}
        <div style={{ padding: 20 }}>
          {!data ? <Skeleton height={160} /> : onDay.length ? table(onDay, `Papers on ${dayLabel(date)}`) : (
            <EmptyState Icon={FileText} title="No papers open on this day" hint="Papers appear here on the day their open time is set (E-Assessments, Access)." />
          )}
        </div>
      </Panel>
      {others.length > 0 && (
        <Panel title="Other offline papers this fortnight" Icon={FileText} bodyStyle={{ padding: 20 }}>
          {table(others, "Other offline papers")}
        </Panel>
      )}
    </div>
  );
}

/* ───────────────────────────── Paper detail ───────────────────────────── */
function PaperDetail({ id, data, back, notify }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null);
  const ask = useConfirm();
  const paper = (data?.papers || []).find((p) => p.id === id);

  const load = useCallback(async () => {
    setError("");
    try { setDetail((await get(`${BASE}/admin/papers/${id}/copies`)).data); }
    catch (e) { setError(errMsg(e, "Could not load this paper.")); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const submit = async (c) => {
    if (!(await ask(`Submit the invigilator laptop copy for ${c.student_name}? It is marked like a normal submission.`, { confirmLabel: "Submit copy" }))) return;
    setBusy(c.id);
    try {
      const r = await API.post(`${BASE}/admin/copies/${c.id}/submit`);
      notify(r.data.status === "submitted" ? `${c.student_name}'s answers were submitted.` : `Nothing to submit: ${r.data.status.replace(/_/g, " ")}.`);
      await load();
    } catch (e) { notify(errMsg(e, "Could not submit the copy."), "error"); }
    finally { setBusy(null); }
  };

  return (
    <div className="iv-stack">
      <div className="iv-toolbar">
        <Button size="sm" Icon={ChevronLeft} onClick={back}>All papers</Button>
        <div style={{ marginLeft: 6 }}>
          <div style={{ fontWeight: 650, fontSize: 16 }}>{paper?.title || `Paper #${id}`}</div>
          {paper?.from_label && <div className="iv-sub">{[paper.subject, `${paper.from_label} to ${paper.until_label}`].filter(Boolean).join(" · ")}</div>}
        </div>
        <Button size="sm" variant="ghost" Icon={RefreshCw} aria-label="Refresh" style={{ marginLeft: "auto" }} onClick={load} />
      </div>
      <MetricStrip
        loading={!detail}
        items={[
          { label: "Downloaded", value: detail?.downloads?.length ?? 0, Icon: Download },
          { label: "Submitted", value: (detail?.copies || []).filter((c) => c.status === "submitted").length, Icon: Send },
          { label: "Copies received", value: detail?.copies?.length ?? 0, Icon: Inbox },
          { label: "Flags", value: (detail?.events || []).filter((e) => EVENT[e.type]?.tone === "danger").length, Icon: AlertTriangle },
        ]}
      />
      {error && <ErrorLine>{error}</ErrorLine>}
      <Panel title="Answer copies" Icon={Inbox} desc="Each student laptop uploads its own copy after the last paper; the invigilator laptop uploads a copy too. The newest one is marked." bodyStyle={{ padding: 20 }}>
        {!detail ? <Skeleton height={120} /> : detail.copies.length ? (
          <div className="dc-table-wrap">
            <table className="dc-table" aria-label="Answer copies">
              <thead><tr><th>Student</th><th>From</th><th>Answered</th><th>Saved</th><th>Received</th><th>Status</th><th /></tr></thead>
              <tbody>
                {detail.copies.map((c) => (
                  <tr key={c.id}>
                    <td><div style={{ fontWeight: 600 }}>{c.student_name}</div><div className="iv-sub">{c.admission_no}</div></td>
                    <td>{c.source === "room" ? `Invigilator laptop${c.room_name ? ` (${c.room_name})` : ""}` : "Student laptop"}</td>
                    <td>{c.answered ?? "—"}</td>
                    <td className="iv-sub">#{c.seq}{c.stopped ? " · stopped" : ""}{c.extra_minutes ? ` · +${c.extra_minutes} min` : ""}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{when(c.received_at)}</td>
                    <td><Badge tone={COPY_STATUS[c.status]?.tone}>{COPY_STATUS[c.status]?.label || c.status}</Badge>{c.note && <div className="iv-sub">{c.note}</div>}</td>
                    <td>{c.status === "pending" && <Button size="sm" Icon={Send} loading={busy === c.id} onClick={() => submit(c)}>Submit</Button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState Icon={Inbox} title="No copies yet" hint="Copies arrive when students reconnect after their last paper, or when the invigilator laptop uploads." />}
      </Panel>
      <div className="iv-grid">
        <Panel title="Downloads" Icon={Laptop} bodyStyle={{ padding: 20 }}>
          {!detail ? <Skeleton height={100} /> : detail.downloads.length ? (
            <div className="dc-table-wrap">
              <table className="dc-table" aria-label="Downloads">
                <thead><tr><th>Student</th><th>Laptop</th><th>Downloaded</th></tr></thead>
                <tbody>{detail.downloads.map((d, i) => (
                  <tr key={`${d.student_id}-${d.device_id}-${i}`}><td>{d.student_name}<div className="iv-sub">{d.admission_no}</div></td><td className="iv-sub">{laptopLabel(d.platform)}</td><td style={{ whiteSpace: "nowrap" }}>{when(d.downloaded_at)}</td></tr>
                ))}</tbody>
              </table>
            </div>
          ) : <EmptyState Icon={Laptop} title="Not downloaded yet" />}
        </Panel>
        <Panel title="Activity" Icon={Activity} bodyStyle={{ padding: 20 }}>
          {!detail ? <Skeleton height={100} /> : <EventsTable events={detail.events} label="Paper activity" compact />}
        </Panel>
      </div>
    </div>
  );
}

/* ───────────────────────────── Main exams ───────────────────────────── */
const SESSION_STATUS = {
  draft: { label: "Draft" }, scheduled: { label: "Scheduled", tone: "info" }, waiting: { label: "Waiting", tone: "info" },
  active: { label: "Active", tone: "success" }, ended: { label: "Ended" }, marking: { label: "Marking", tone: "warning" }, completed: { label: "Completed" },
};

function MainExamsTab({ enabled, notify, go, openExamId, reloadOverview }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setError("");
    try { setList((await get(`${BASE}/admin/main-exams`)).data.main_exams); }
    catch (e) { setError(errMsg(e, "Could not load main examinations.")); }
  }, []);
  useEffect(() => { if (!openExamId) load(); }, [load, openExamId]);

  if (openExamId) return <MainExamDetail id={openExamId} enabled={enabled} notify={notify} back={() => go("main", {})} reloadOverview={reloadOverview} />;
  return (
    <Panel
      title="Main examinations"
      Icon={CalendarDays}
      desc="Each main examination's generated timetable. Open one to choose which papers are written offline; the date, time and venue come from the timetable."
      actions={<Button size="sm" variant="ghost" Icon={RefreshCw} aria-label="Refresh" onClick={load} />}
      bodyStyle={{ padding: 20 }}
    >
      {error && <ErrorLine style={{ marginBottom: 12 }}>{error}</ErrorLine>}
      {!list ? <Skeleton height={140} /> : list.length ? (
        <div className="dc-table-wrap">
          <table className="dc-table" aria-label="Main examinations">
            <thead><tr><th>Examination</th><th>Timetable</th><th>Dates</th><th>Papers</th><th>Offline</th></tr></thead>
            <tbody>
              {list.map((m) => (
                <tr key={m.id} className="is-clickable" onClick={() => go("main", { exam: m.id })}>
                  <td><div style={{ fontWeight: 600 }}>{m.name}</div><div className="iv-sub">{[m.term, m.academic_year].filter(Boolean).join(" · ")}</div></td>
                  <td>{m.status === "published" ? <Badge tone="success">Published</Badge> : <Badge>{m.status ? m.status[0].toUpperCase() + m.status.slice(1) : "Draft"}</Badge>}</td>
                  <td style={{ whiteSpace: "nowrap" }}>{m.first_paper ? `${when(m.first_paper)} – ${when(m.last_paper)}` : <span className="dc-muted">No times yet</span>}</td>
                  <td>{m.paper_count} / {m.session_count}</td>
                  <td>{m.offline_count ? <Badge tone="primary">{m.offline_count} offline</Badge> : <span className="dc-muted">All online</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <EmptyState Icon={CalendarDays} title="No main examinations" hint="Main examinations and their timetables are created in E-Assessments, Main examinations." />}
    </Panel>
  );
}

function MainExamDetail({ id, enabled, notify, back, reloadOverview }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null);
  const [report, setReport] = useState(null);
  const ask = useConfirm();

  const load = useCallback(async () => {
    setError("");
    try { setData((await get(`${BASE}/admin/main-exams/${id}`)).data); }
    catch (e) { setError(errMsg(e, "Could not load this examination.")); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const toggle = async (s, on) => {
    setBusy(s.session_id); setReport(null);
    try {
      const r = await API.put(`${BASE}/admin/papers/${s.paper.id}/offline`, { enabled: on });
      if (r.data.warnings?.length) setReport({ tone: "warning", lines: r.data.warnings.map((w) => `${s.subject}: ${w}`) });
      notify(on ? `${s.subject} will be written offline.` : `${s.subject} is back to online only.`);
      await load(); reloadOverview();
    } catch (e) { notify(errMsg(e, "Could not change the paper."), "error"); }
    finally { setBusy(null); }
  };
  const all = async (on) => {
    const n = (data?.sessions || []).filter((s) => s.paper).length;
    if (!(await ask(on
      ? `Write all ${n} papers in ${data.exam.name} offline? Papers that are not ready are skipped and stay online.`
      : `Turn offline off for every paper in ${data.exam.name}? They go back to online only.`, { confirmLabel: on ? "Make all offline" : "Turn all off", danger: !on }))) return;
    setBusy("all"); setReport(null);
    try {
      const r = (await API.put(`${BASE}/admin/main-exams/${id}/offline`, { enabled: on })).data;
      const lines = r.results.filter((x) => !x.ok).map((x) => `${x.subject}: ${x.message}`)
        .concat(r.results.flatMap((x) => (x.warnings || []).map((w) => `${x.subject}: ${w}`)));
      setReport(lines.length ? { tone: "warning", lines } : null);
      notify(`${r.changed} paper${r.changed === 1 ? "" : "s"} changed${r.skipped ? `, ${r.skipped} skipped` : ""}.`, r.changed || !r.skipped ? "success" : "error");
      await load(); reloadOverview();
    } catch (e) { notify(errMsg(e, "Could not change the papers."), "error"); }
    finally { setBusy(null); }
  };

  const sessions = data?.sessions || [];
  const offlineCount = sessions.filter((s) => s.paper?.offline_mode).length;
  return (
    <div className="iv-stack">
      <div className="iv-toolbar">
        <Button size="sm" Icon={ChevronLeft} onClick={back}>All main examinations</Button>
        <div style={{ marginLeft: 6 }}>
          <div style={{ fontWeight: 650, fontSize: 16 }}>{data?.exam?.name || "Main examination"}</div>
          {data && <div className="iv-sub">{[data.exam.term, data.exam.academic_year, data.published ? "Timetable published" : "Timetable not published"].filter(Boolean).join(" · ")}</div>}
        </div>
        <div className="iv-toolbar" style={{ marginLeft: "auto" }}>
          <Button size="sm" Icon={Power} disabled={!data || !enabled || busy === "all"} loading={busy === "all"} title={!enabled ? "Turn on offline exams in Setup first" : undefined} onClick={() => all(true)}>Make all offline</Button>
          <Button size="sm" variant="ghost" disabled={!data || !offlineCount || busy === "all"} onClick={() => all(false)}>Turn all off</Button>
          <Button size="sm" variant="ghost" Icon={RefreshCw} aria-label="Refresh" onClick={load} />
        </div>
      </div>
      {error && <ErrorLine>{error}</ErrorLine>}
      {data && !data.published && <Note tone="warning">This timetable is not published. Students can download offline papers once it is published, on the day of each paper.</Note>}
      {report && <Note tone={report.tone}>{report.lines.map((l, i) => <span key={i} style={{ display: "block" }}>{l}</span>)}</Note>}
      <Panel title="Timetable" Icon={CalendarDays} desc="Generated timetable. Offline papers download on their day and open with the paper's exam password, only between the start and end time shown." bodyStyle={{ padding: 20 }}>
        {!data ? <Skeleton height={160} /> : sessions.length ? (
          <div className="dc-table-wrap">
            <table className="dc-table" aria-label={`${data.exam.name} timetable`}>
              <thead><tr><th>Date and time</th><th>Subject</th><th>Paper</th><th>Exam password</th><th>Offline</th><th>Downloaded</th><th>Submitted</th></tr></thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.session_id}>
                    <td style={{ whiteSpace: "nowrap" }}>{s.from_label ? <>{s.from_label}<div className="iv-sub">to {s.until_label}{s.duration_minutes ? ` · ${s.duration_minutes} min` : ""}</div></> : <span className="dc-muted">Not set</span>}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{s.subject}</div>
                      <div className="iv-sub">{[s.class_name, s.venue].filter(Boolean).join(" · ")}</div>
                      <div style={{ marginTop: 4 }}><Badge tone={SESSION_STATUS[s.session_status]?.tone}>{SESSION_STATUS[s.session_status]?.label || s.session_status}</Badge></div>
                    </td>
                    <td>{s.paper ? <>{s.paper.title}<div className="iv-sub">{s.paper.question_count} question{s.paper.question_count === 1 ? "" : "s"}{s.paper.drawing_paper ? " · drawing pad not offline" : ""}</div></> : <span className="dc-muted">No paper attached</span>}
                      {s.problems.length > 0 && s.paper && <div className="iv-sub" style={{ color: "var(--destructive)" }}>{s.problems.join(" · ")}</div>}
                    </td>
                    <td>{!s.paper ? "—" : s.paper.password_ok ? (s.paper.password_strong ? <Badge tone="success">Set</Badge> : <Badge tone="warning">Short</Badge>) : <Badge tone="danger">Missing</Badge>}</td>
                    <td>{s.paper ? <Switch checked={s.paper.offline_mode} disabled={busy === s.session_id || busy === "all" || (!enabled && !s.paper.offline_mode)} title={!enabled && !s.paper.offline_mode ? "Turn on offline exams in Setup first" : undefined} label={`Write ${s.subject} offline`} onChange={(v) => toggle(s, v)} /> : "—"}</td>
                    <td>{s.paper?.offline_mode ? s.paper.downloaded : "—"}</td>
                    <td>{s.paper?.offline_mode ? s.paper.submitted : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState Icon={CalendarDays} title="No subjects in this timetable yet" />}
      </Panel>
    </div>
  );
}

/* ───────────────────────────── Rooms ───────────────────────────── */
function RoomsTab({ data, reload, notify }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(null);
  const [formError, setFormError] = useState("");
  const [shownKey, setShownKey] = useState(null);
  const ask = useConfirm();
  const rooms = data?.rooms || [];

  const create = async (e) => {
    e.preventDefault();
    setFormError(""); setBusy("new");
    try {
      const r = await API.post(`${BASE}/admin/rooms`, { name: name.trim() });
      setShownKey({ room: r.data.room.name, key: r.data.room_key });
      setAdding(false); setName("");
      await reload();
    } catch (er) { setFormError(errMsg(er, "Could not add the room.")); }
    finally { setBusy(null); }
  };
  const update = async (room, body, msg) => {
    setBusy(room.id);
    try {
      const r = await API.put(`${BASE}/admin/rooms/${room.id}`, body);
      if (r.data.room_key) setShownKey({ room: room.name, key: r.data.room_key });
      if (msg) notify(msg);
      await reload();
    } catch (e) { notify(errMsg(e, "Could not update the room."), "error"); }
    finally { setBusy(null); }
  };
  const newKey = async (room) => {
    if (!(await ask(`Make a new room key for ${room.name}? The invigilator laptop using the old key stops working until the new key is entered.`, { confirmLabel: "Make new key", danger: true }))) return;
    update(room, { new_key: true });
  };
  const backupSeb = async (room) => {
    setBusy(`seb-${room.id}`);
    try {
      const r = await API.get(`${BASE}/seb-config`, { params: { room: room.id }, responseType: "blob", noCache: true });
      saveBlob(r.data, fileName(r, `offline-exams-backup-${room.id}.seb`));
    } catch (e) { notify(await blobErr(e, "Could not make the backup file."), "error"); }
    finally { setBusy(null); }
  };
  const copyKey = async () => {
    try { await navigator.clipboard.writeText(shownKey.key); notify("Room key copied."); }
    catch { notify("Select the key and copy it.", "error"); }
  };

  return (
    <div className="iv-stack">
      {shownKey && (
        <Panel title={`Room key for ${shownKey.room}`} Icon={KeyRound} desc="Paste it into the invigilator app on that laptop (Set up). It is shown only now; make a new key if it is lost." actions={<Button size="sm" variant="ghost" Icon={X} onClick={() => setShownKey(null)}>Done</Button>} bodyStyle={{ padding: 20 }}>
          <div className="iv-key">
            <textarea className="dc-input dc-textarea" readOnly value={shownKey.key} aria-label="Room key" onFocus={(e) => e.target.select()} />
            <div><Button variant="primary" Icon={Copy} onClick={copyKey}>Copy key</Button></div>
          </div>
        </Panel>
      )}
      {adding && (
        <Panel title="Add an exam room" Icon={Plus} desc="One room per invigilator laptop, e.g. Main Hall or Computer Lab 1." actions={<Button size="sm" variant="ghost" Icon={X} onClick={() => { setAdding(false); setFormError(""); }}>Cancel</Button>} bodyStyle={{ padding: 20 }}>
          <form onSubmit={create} className="iv-stack" style={{ gap: 12 }}>
            <div className="dc-form-2">
              <label className="is-full">
                <span className="iv-sub">Room name</span>
                <input className="dc-input" value={name} maxLength={120} autoFocus onChange={(e) => setName(e.target.value)} placeholder="Main Hall" />
              </label>
            </div>
            {formError && <ErrorLine>{formError}</ErrorLine>}
            <div><Button type="submit" variant="primary" Icon={Plus} loading={busy === "new"} disabled={!name.trim()}>Add room</Button></div>
          </form>
        </Panel>
      )}
      <Panel
        title="Exam rooms"
        Icon={Wifi}
        desc="Each invigilator laptop runs the invigilator app and creates the exam-room Wi-Fi. Student laptops send their progress to it every few seconds."
        actions={!adding && <Button size="sm" variant="primary" Icon={Plus} onClick={() => setAdding(true)}>Add room</Button>}
        bodyStyle={{ padding: 20 }}
      >
        {!data ? <Skeleton height={120} /> : rooms.length ? (
          <div className="dc-table-wrap">
            <table className="dc-table" aria-label="Exam rooms">
              <thead><tr><th>Room</th><th>Last seen</th><th>Address for students</th><th>Certificate</th><th>Active</th><th /></tr></thead>
              <tbody>
                {rooms.map((r) => (
                  <tr key={r.id}>
                    <td style={{ fontWeight: 600 }}>{r.name}</td>
                    <td>{ago(r.last_seen_at)}</td>
                    <td>{r.address ? <span className="iv-mono">{r.address}</span> : <span className="dc-muted">Not reported yet</span>}</td>
                    <td>{r.cert_issued_at ? when(r.cert_issued_at) : <span className="dc-muted">Not issued</span>}</td>
                    <td><Switch checked={r.is_active} disabled={busy === r.id} label={`${r.name} active`} onChange={(v) => update(r, { is_active: v }, v ? `${r.name} turned on.` : `${r.name} turned off. Its laptop can no longer download papers.`)} /></td>
                    <td>
                      <div className="iv-toolbar" style={{ justifyContent: "flex-end" }}>
                        <Button size="sm" Icon={Download} disabled={!r.address} loading={busy === `seb-${r.id}`} title={r.address ? "Opens this room's invigilator laptop if a student closed Safe Exam Browser while offline" : "Start the invigilator app with internet first"} onClick={() => backupSeb(r)}>Backup file</Button>
                        <Button size="sm" variant="ghost" Icon={KeyRound} disabled={busy === r.id} onClick={() => newKey(r)}>New key</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState Icon={Wifi} title="No exam rooms yet" hint="Add a room, then enter its key in the invigilator app on that laptop." />}
      </Panel>
    </div>
  );
}

/* ───────────────────────────── Answers ───────────────────────────── */
function AnswersTab({ data, reload, notify }) {
  const [busy, setBusy] = useState(null);
  const ask = useConfirm();
  const pending = data?.pending_room_copies || [];
  const flagged = data?.flagged_copies || [];

  const submit = async (c) => {
    if (!(await ask(`Submit the invigilator laptop copy for ${c.student_name} (${c.paper_title})? It is marked like a normal submission.`, { confirmLabel: "Submit copy" }))) return;
    setBusy(c.id);
    try {
      const r = await API.post(`${BASE}/admin/copies/${c.id}/submit`);
      notify(r.data.status === "submitted" ? `${c.student_name}'s answers were submitted.` : `Nothing to submit: ${String(r.data.status).replace(/_/g, " ")}.`);
      await reload();
    } catch (e) { notify(errMsg(e, "Could not submit the copy."), "error"); }
    finally { setBusy(null); }
  };

  return (
    <div className="iv-stack">
      <Panel
        title="Waiting for the student laptop"
        Icon={Inbox}
        desc="Answers that reached the school only through an invigilator laptop. They are submitted by themselves after 48 hours if the student laptop never reconnects; submit now if the laptop is lost or broken."
        bodyStyle={{ padding: 20 }}
      >
        {!data ? <Skeleton height={120} /> : pending.length ? (
          <div className="dc-table-wrap">
            <table className="dc-table" aria-label="Copies waiting for the student laptop">
              <thead><tr><th>Student</th><th>Paper</th><th>Room</th><th>Answered</th><th>Received</th><th /></tr></thead>
              <tbody>
                {pending.map((c) => (
                  <tr key={c.id}>
                    <td><div style={{ fontWeight: 600 }}>{c.student_name}</div><div className="iv-sub">{c.admission_no}</div></td>
                    <td>{c.paper_title}</td>
                    <td>{c.room_name || "—"}</td>
                    <td>{c.answered ?? "—"}{c.is_final ? "" : <div className="iv-sub">not submitted on the laptop</div>}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{when(c.received_at)}</td>
                    <td><Button size="sm" Icon={Send} loading={busy === c.id} onClick={() => submit(c)}>Submit</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState Icon={Inbox} title="Nothing waiting" hint="Every answer copy from the invigilator laptops has been matched or submitted." />}
      </Panel>
      {flagged.length > 0 && (
        <Panel title="Review" Icon={AlertTriangle} desc="The invigilator laptop saw newer answers than the student laptop uploaded." bodyStyle={{ padding: 20 }}>
          <div className="dc-table-wrap">
            <table className="dc-table" aria-label="Copies to review">
              <thead><tr><th>Student</th><th>Paper</th><th>Note</th><th>Received</th></tr></thead>
              <tbody>{flagged.map((c) => (
                <tr key={c.id}><td>{c.student_name}<div className="iv-sub">{c.admission_no}</div></td><td>{c.paper_title}</td><td>{c.note}</td><td style={{ whiteSpace: "nowrap" }}>{when(c.received_at)}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </Panel>
      )}
    </div>
  );
}

/* ───────────────────────────── Activity ───────────────────────────── */
function EventsTable({ events, label, compact }) {
  const [onlyFlags, setOnlyFlags] = useState(false);
  const list = (events || []).filter((e) => !onlyFlags || ["danger", "warning"].includes(EVENT[e.type]?.tone));
  return (
    <div className="iv-stack" style={{ gap: 12 }}>
      <div><Switch checked={onlyFlags} onChange={setOnlyFlags} label="Only flags" /> <span className="iv-sub" style={{ marginLeft: 6 }}>Only flags</span></div>
      {list.length ? (
        <div className="dc-table-wrap">
          <table className="dc-table" aria-label={label}>
            <thead><tr><th>Time</th>{!compact && <th>Paper</th>}<th>Student</th><th>What happened</th>{!compact && <th>Where</th>}</tr></thead>
            <tbody>
              {list.map((e) => (
                <tr key={e.id}>
                  <td style={{ whiteSpace: "nowrap" }}>{when(e.at || e.received_at)}</td>
                  {!compact && <td>{e.paper_title || "—"}</td>}
                  <td>{e.student_name || "—"}{e.admission_no && <div className="iv-sub">{e.admission_no}</div>}</td>
                  <td><Badge tone={EVENT[e.type]?.tone}>{EVENT[e.type]?.label || e.type}</Badge>{e.detail && <div className="iv-sub">{e.detail}</div>}</td>
                  {!compact && <td>{e.room_name || (e.source === "room" ? "Invigilator laptop" : "Student laptop")}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <EmptyState Icon={Activity} title={onlyFlags ? "No flags" : "No activity yet"} />}
    </div>
  );
}

/* ───────────────────────────── Setup ───────────────────────────── */
function SchoolSwitch({ enabled, notify, reload }) {
  const [busy, setBusy] = useState(false);
  const ask = useConfirm();
  const change = async (on) => {
    if (!on && !(await ask("Turn off offline exams? Students can no longer download papers and every exam runs online only. Answers already written offline can still be uploaded.", { confirmLabel: "Turn off", danger: true }))) return;
    setBusy(true);
    try {
      await API.put(`${BASE}/admin/settings`, { enabled: on });
      notify(on ? "Offline exams turned on. Choose papers in Papers or Main exams." : "Offline exams turned off. All exams run online.");
      await reload();
    } catch (e) { notify(errMsg(e, "Could not change the setting."), "error"); }
    finally { setBusy(false); }
  };
  return (
    <Panel title="Offline exams for this school" Icon={Power} bodyStyle={{ padding: 20 }}>
      <div className="iv-toolbar" style={{ justifyContent: "space-between", alignItems: "flex-start", gap: 16 }}>
        <div style={{ flex: "1 1 420px", fontSize: 13.5 }}>
          {enabled
            ? "On. Papers you switch to Offline (single exams or main-exam papers) can be downloaded in the morning and written in Safe Exam Browser with no internet. All other papers stay online."
            : "Off. Every exam runs online exactly as before. Turn this on to choose papers that are written offline."}
        </div>
        <div className="iv-toolbar"><Switch checked={!!enabled} disabled={busy || enabled == null} label="Offline exams for this school" onChange={change} /><span className="iv-sub">{enabled ? "On" : "Off"}</span></div>
      </div>
    </Panel>
  );
}

function SetupTab({ notify, enabled, reload }) {
  const [busy, setBusy] = useState(null);
  const download = async (key, url, params, fallback) => {
    setBusy(key);
    try {
      const r = await API.get(url, { params, responseType: "blob", noCache: true });
      saveBlob(r.data, fileName(r, fallback));
    } catch (e) { notify(await blobErr(e, "Download failed."), "error"); }
    finally { setBusy(null); }
  };
  return (
    <div className="iv-stack">
    <SchoolSwitch enabled={enabled} notify={notify} reload={reload} />
    <div className="iv-grid">
      <Panel title="Invigilator laptop" Icon={MonitorCheck} desc="Windows or macOS. One laptop per exam room." bodyStyle={{ padding: 20 }}>
        <div className="iv-stack" style={{ gap: 14 }}>
          <ol className="iv-steps">
            <li>Install Node.js (LTS) from nodejs.org.</li>
            <li>Download the invigilator app below and unzip it.</li>
            <li>Windows: run <strong>allow-firewall.cmd</strong> once (Run as administrator), then double-click <strong>start-invigilator.cmd</strong>. macOS: double-click <strong>start-invigilator.command</strong>.</li>
            <li>In Rooms, add the room and paste its key into the app. With internet, press Download today&apos;s papers.</li>
            <li>Turn on the laptop&apos;s hotspot (Windows Mobile hotspot gives 192.168.137.1). Students join it; the internet can then be switched off.</li>
          </ol>
          <div><Button variant="primary" Icon={Download} loading={busy === "kit"} onClick={() => download("kit", `${BASE}/admin/install-kit`, undefined, "invigilator-app.zip")}>Download invigilator app</Button></div>
        </div>
      </Panel>
      <Panel title="Student laptops" Icon={Laptop} desc="Safe Exam Browser 3.x on Windows 10/11 or macOS." bodyStyle={{ padding: 20 }}>
        <div className="iv-stack" style={{ gap: 14 }}>
          <ol className="iv-steps">
            <li>Windows only, once per laptop: from the invigilator app folder, run <strong>install-certificate.cmd</strong> as administrator. macOS trusts the certificate from the exam file.</li>
            <li>In the morning, with internet: open the exam file below in Safe Exam Browser, sign in and press Download today&apos;s papers.</li>
            <li>Keep Safe Exam Browser open. Switch off the internet and join the exam-room Wi-Fi before the first paper.</li>
            <li>After the last paper, reconnect to the internet; the answers are sent by themselves.</li>
          </ol>
          <div className="iv-toolbar">
            <Button variant="primary" Icon={Download} loading={busy === "seb"} onClick={() => download("seb", `${BASE}/seb-config`, { origin: window.location.origin }, "offline-exams.seb")}>Download exam file (.seb)</Button>
          </div>
          <Note>If a student closes Safe Exam Browser during the exam, give them the room&apos;s backup file (Rooms). It opens the papers from the invigilator laptop with no internet.</Note>
        </div>
      </Panel>
      <Panel title="Before exam day" Icon={ShieldCheck} bodyStyle={{ padding: 20 }}>
        <ol className="iv-steps">
          <li>Turn on offline exams for the school above.</li>
          <li>Each offline paper needs an exam password of 8 or more characters, and a time: its open and close time (single exams) or its slot in the main examination timetable.</li>
          <li>Turn on Offline for the paper in Papers, or for a whole main examination in Main exams.</li>
          <li>Try one paper end to end with a test student a day before.</li>
          <li>The exam password is the only key to a downloaded paper. Read it out only when the paper starts, and do not change it after students download.</li>
          <li>Main examinations: publish the timetable, then use Main exams to make papers offline. The paper opens at the timetable time.</li>
        </ol>
      </Panel>
    </div>
    </div>
  );
}

/* ───────────────────────────── page ───────────────────────────── */
const TABS = [
  { key: "papers", label: "Papers", Icon: FileText },
  { key: "main", label: "Main exams", Icon: CalendarDays },
  { key: "rooms", label: "Rooms", Icon: Wifi },
  { key: "answers", label: "Answers", Icon: Inbox },
  { key: "activity", label: "Activity", Icon: Activity },
  { key: "setup", label: "Setup", Icon: Settings2 },
];

export default function Invigilation() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
  const [date, setDate] = useState(() => params.get("date") || todayISO());

  const notify = useCallback((msg, type = "success") => setToast({ msg, type, id: Date.now() }), []);
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(null), 3800); return () => clearTimeout(t); }, [toast]);

  const load = useCallback(async () => {
    setError("");
    try { setData((await get(`${BASE}/admin/overview`, { params: { date } })).data); }
    catch (e) { setError(errMsg(e, "Invigilation could not be loaded.")); }
  }, [date]);
  useEffect(() => { load(); }, [load]);

  const go = useCallback((key, extra = {}) => {
    const next = new URLSearchParams();
    next.set("tab", key);
    if (date !== todayISO()) next.set("date", date);
    Object.entries(extra).forEach(([k, v]) => v != null && v !== "" && next.set(k, String(v)));
    setParams(next);
  }, [setParams, date]);

  const tab = TABS.some((t) => t.key === params.get("tab")) ? params.get("tab") : "papers";
  const paperId = Number(params.get("paper")) || null;
  const examId = Number(params.get("exam")) || null;
  const enabled = data ? !!data.enabled : null;

  const counts = useMemo(() => ({
    answers: (data?.pending_room_copies?.length || 0) + (data?.flagged_copies?.length || 0),
    flags: (data?.events || []).filter((e) => EVENT[e.type]?.tone === "danger").length,
  }), [data]);
  const todayOffline = (data?.papers || []).filter((p) => p.on_day && p.offline_mode);

  let body;
  if (error && !data) body = <ErrorLine>{error}</ErrorLine>;
  else if (tab === "papers" && paperId) body = <PaperDetail id={paperId} data={data} back={() => go("papers")} notify={notify} />;
  else if (tab === "papers") body = <PapersTab data={data} date={date} setDate={setDate} reload={load} notify={notify} enabled={enabled} openPaper={(id) => go("papers", { paper: id })} />;
  else if (tab === "main") body = <MainExamsTab enabled={enabled} notify={notify} go={go} openExamId={examId} reloadOverview={load} />;
  else if (tab === "rooms") body = <RoomsTab data={data} reload={load} notify={notify} />;
  else if (tab === "answers") body = <AnswersTab data={data} reload={load} notify={notify} />;
  else if (tab === "activity") body = (
    <Panel title="Activity" Icon={Activity} desc="From student laptops (after they reconnect) and invigilator laptops (when they upload). Live monitoring during the exam is on the invigilator laptop." actions={<Button size="sm" variant="ghost" Icon={RefreshCw} aria-label="Refresh" onClick={load} />} bodyStyle={{ padding: 20 }}>
      {!data ? <Skeleton height={140} /> : <EventsTable events={data.events} label="Offline exam activity" />}
    </Panel>
  );
  else body = <SetupTab notify={notify} enabled={enabled} reload={load} />;

  return (
    <ConfirmProvider>
      <Screen>
        <style>{CSS}</style>
        <Toast toast={toast} />
        <PageHeader
          title="Invigilation"
          Icon={ShieldCheck}
          desc="Optional offline e-assessments in Safe Exam Browser, for single exams and main-exam papers. Exams not switched to offline stay online as before."
        />
        <MetricStrip
          loading={!data && !error}
          items={[
            { label: "Offline papers today", value: todayOffline.length, Icon: FileText },
            { label: "Downloaded today", value: todayOffline.reduce((n, p) => n + (p.downloaded || 0), 0), Icon: Download },
            { label: "Rooms seen today", value: (data?.rooms || []).filter((r) => r.last_seen_at && Date.now() - new Date(r.last_seen_at).getTime() < 86400000).length, suffix: ` / ${(data?.rooms || []).filter((r) => r.is_active).length}`, Icon: Wifi },
            { label: "Flags (2 days)", value: counts.flags, Icon: AlertTriangle },
          ]}
        />
        {enabled === false && (
          <div style={{ marginBottom: 16 }}>
            <Note>Offline exams are off for this school, so every exam runs online as usual. {tab !== "setup" && <button type="button" className="dc-btn dc-btn-ghost dc-btn-sm" style={{ marginLeft: 6 }} onClick={() => go("setup")}>Turn on in Setup</button>}</Note>
          </div>
        )}
        <Tabs tabs={TABS.map(({ key, label, Icon }) => ({ key, label, Icon, count: key === "answers" && counts.answers ? counts.answers : undefined }))} value={tab} onChange={(k) => go(k)} />
        <div style={{ marginTop: 20 }}>{body}</div>
      </Screen>
    </ConfirmProvider>
  );
}
