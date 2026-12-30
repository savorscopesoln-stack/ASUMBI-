import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../../api";
import {
  MonitorCheck, Search, X, RefreshCw, Layers, CheckCircle2, Clock, XCircle, AlertTriangle, Inbox,
  BookOpen, FileText, Upload, PenLine, Plus, Scale, Settings2, CalendarClock, BarChart3,
} from "lucide-react";
import { Screen, PageHeader, Panel, MetricStrip, Badge, Button, EmptyState, Toast, PageOverlay, ConfirmProvider, useConfirm } from "../../components/dashboard/DashboardKit";
import TeacherAssessmentForm from "../../components/eassessment/TeacherAssessmentForm";
// update 81: the teacher who set an assessment runs it with the admin's card (approval stays with the admin)
import SharedAssessmentCard, { AccessScheduleForm } from "../../components/eassessment/AssessmentCard";
import useAssessmentControls from "../../components/eassessment/useAssessmentControls";
import { countsLine } from "../../components/eassessment/teacherAssessmentMath.js";

const TE_CSS = `
.tea-search { position: relative; }
.tea-search > svg { position: absolute; left: 10px; top: 50%; transform: translateY(-50%); color: var(--text-muted); pointer-events: none; }
.tea-search .dc-input { padding-left: 32px; padding-right: 30px; width: 280px; }
.tea-clear { position: absolute; right: 6px; top: 50%; transform: translateY(-50%); width: 22px; height: 22px; border: 0; border-radius: 6px; background: transparent; color: var(--text-muted); display: grid; place-items: center; cursor: pointer; }
.tea-clear:hover { background: var(--hover); color: var(--text); }
.tea-meta { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 0 0 14px; font-size: 13px; color: var(--text-muted); min-height: 30px; }
.tea-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr)); gap: 16px; }
.tea-card { display: flex; flex-direction: column; gap: 14px; background: var(--card); border: 1px solid var(--border); border-radius: var(--radius); padding: 18px; box-shadow: var(--shadow-sm); transition: border-color .15s var(--ease); }
.tea-card:hover { border-color: var(--border-strong); }
.tea-top { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
.tea-title { margin: 0; font-size: 15px; font-weight: 600; color: var(--text); line-height: 1.35; }
.tea-subject { display: inline-flex; align-items: center; gap: 5px; margin-top: 4px; font-size: 12.5px; color: var(--text-secondary); }
.tea-badges { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; flex: none; }
.tea-counts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border: 1px solid var(--border); border-radius: var(--radius-sm); }
.tea-counts > div { padding: 10px 12px; }
.tea-counts > div + div { border-left: 1px solid var(--border); }
.tea-counts span { display: block; font-size: 11.5px; color: var(--text-muted); }
.tea-counts b { display: block; margin-top: 2px; font-size: 17px; font-weight: 600; color: var(--text); font-variant-numeric: tabular-nums; }
.tea-dl { margin: 0; display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 6px 16px; font-size: 13px; }
.tea-dl dt { color: var(--text-muted); }
.tea-dl dd { margin: 0; color: var(--text); text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tea-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: auto; }
.tea-actions .dc-btn { justify-content: center; }
.tea-actions .tea-wide { grid-column: 1 / -1; }
.tea-counts-line { display: flex; align-items: flex-start; gap: 6px; font-size: 12.5px; line-height: 1.45; color: var(--text); padding: 8px 10px; border-radius: var(--radius-sm); background: var(--accent-2-tint); }
.tea-counts-line svg { flex: none; margin-top: 2px; color: var(--accent-2); }
.tea-comment { font-size: 12.5px; color: var(--destructive); margin: 0; }
.tea-own { display: flex; flex-direction: column; min-width: 0; }
.tea-wait { margin: 10px 0 0; font-size: 12.5px; line-height: 1.45; color: var(--text); padding: 8px 10px; border-radius: var(--radius-sm); background: color-mix(in srgb, var(--warning) 12%, transparent); }
.tea-stats { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 10px; }
.tea-stats > div { border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 10px 12px; }
.tea-stats span { display: block; font-size: 12px; color: var(--text-muted); }
.tea-stats b { display: block; margin-top: 2px; font-size: 20px; font-weight: 600; font-variant-numeric: tabular-nums; }
@media (max-width: 760px) { .tea-search .dc-input { width: 100%; } }
`;

const STATUS = {
  approved: { tone: "success", Icon: CheckCircle2 },
  pending: { tone: "warning", Icon: Clock },
  rejected: { tone: "danger", Icon: XCircle },
};

function AssessmentCard({ a, navigate, onEdit }) {
  const status = String(a.status || "pending").toLowerCase();
  const st = STATUS[status] || STATUS.pending;
  const StatusIcon = st.Icon;
  const isActive = a.active_status !== "Inactive";

  // These counts need the backend to include them in /e-assessments;
  // until then show "—" instead of a misleading 0.
  const hasStudentData = a.total_students != null;
  const hasSubmissionData = a.total_submissions != null;
  const hasPendingData = a.pending_students != null;

  return (
    <article className="tea-card">
      <div className="tea-top">
        <div style={{ minWidth: 0 }}>
          <h3 className="tea-title">{a.title}</h3>
          <span className="tea-subject"><BookOpen size={13} />{a.subject || "—"}</span>
        </div>
        <div className="tea-badges">
          <Badge tone={st.tone}><StatusIcon size={12} />{status.charAt(0).toUpperCase() + status.slice(1)}</Badge>
          <Badge tone={isActive ? undefined : "danger"}>{isActive ? "Active" : "Inactive"}</Badge>
          {Number(a.assigned_only) === 1 && <Badge tone="info">Assigned to you</Badge>}
          {Number(a.restrict_students) === 1 && a.allowed_count != null && <Badge>{a.allowed_count} picked</Badge>}
        </div>
      </div>

      <div className="tea-counts">
        <div><span>Students</span><b>{hasStudentData ? a.total_students : "—"}</b></div>
        <div><span>Submitted</span><b>{hasSubmissionData ? a.total_submissions : "—"}</b></div>
        <div><span>Not submitted</span><b>{hasPendingData ? a.pending_students : "—"}</b></div>
      </div>

      {countsLine(a) && <div className="tea-counts-line"><Scale size={13} /><span>{countsLine(a)}</span></div>}
      {status === "rejected" && a.admin_comment && <p className="tea-comment">Admin: {a.admin_comment}</p>}

      <dl className="tea-dl">
        <dt>Class</dt><dd>{a.class_name || a.class_id || "N/A"}</dd>
        <dt>Duration</dt><dd>{a.duration_minutes || 30} min</dd>
        <dt>Teacher</dt><dd>{a.teacher_name || "N/A"}</dd>
      </dl>

      <div className="tea-actions">
        <Button Icon={FileText} onClick={() => navigate(`/teacher/e-assessments/${a.id}/questions`)}>Questions</Button>
        <Button Icon={Upload} onClick={() => navigate(`/teacher/e-assessments/${a.id}/submissions`)}>Submissions</Button>
        <Button variant="primary" Icon={PenLine} className="tea-wide" onClick={() => navigate(`/teacher/e-assessments/${a.id}/all-questions-marking`)}>Mark submissions</Button>
        {/* update 79: the teacher's own assessment: subject, students and how it counts */}
        {Number(a.assigned_only) !== 1 && !a.main_exam_id && (
          <Button Icon={Settings2} className="tea-wide" onClick={() => onEdit(a)}>{status === "rejected" ? "Edit and send again" : "Edit and students"}</Button>
        )}
      </div>
    </article>
  );
}

/* update 81: the quick stats of one assessment (the same numbers as the admin's Stats) */
function QuickStatsView({ stats, onClose }) {
  const d = stats.data || {};
  const items = [
    ["Submitted", d.submitted_count], ["Marked", d.marked_count], ["Released", d.released_count], ["Remarks", d.remark_count],
    ...(d.average_score != null ? [["Average", `${d.average_score}%`], ["Highest", d.highest_score], ["Lowest", d.lowest_score]] : []),
  ];
  return (
    <PageOverlay title="Stats" desc={stats.a.title} Icon={BarChart3} onClose={onClose} backLabel="Back to e-assessments">
      <Panel>
        {stats.loading ? <p className="dc-muted" role="status" style={{ margin: 0 }}>Loading stats…</p> : (
          <div className="tea-stats">
            {items.map(([label, value]) => <div key={label}><span>{label}</span><b>{value ?? "—"}</b></div>)}
          </div>
        )}
      </Panel>
    </PageOverlay>
  );
}

export default function TeacherEAssessments() {
  return <ConfirmProvider><TeacherEAssessmentsPage /></ConfirmProvider>;
}

function TeacherEAssessmentsPage() {
  const navigate = useNavigate();
  const askConfirm = useConfirm();

  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  // update 79: a teacher sets assessments for the subjects they teach (admin approves them)
  const [formFor, setFormFor] = useState(null); // null | "new" | assessment
  const [toast, setToast] = useState(null);


  /* ── Fetch ── */
  const fetchAssessments = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await API.get("/e-assessments");
      const data = res?.data?.data || res?.data || [];
      setAssessments(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.response?.data?.message || "Assessments could not be loaded. Try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAssessments(); }, []);

  /* ── Filter ── */
  const filtered = useMemo(() => {
    return assessments.filter((a) => {
      const q = search.toLowerCase();
      const matchSearch =
        !q ||
        String(a.title || "").toLowerCase().includes(q) ||
        String(a.subject || "").toLowerCase().includes(q) ||
        String(a.teacher_name || "").toLowerCase().includes(q);
      const matchStatus =
        statusFilter === "all" ||
        String(a.status || "pending").toLowerCase() === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [assessments, search, statusFilter]);

  /* ── Stats ── */
  const stats = useMemo(() => {
    const s = (a, v) => String(a.status || "").toLowerCase() === v;
    return {
      total: assessments.length,
      approved: assessments.filter((a) => s(a, "approved")).length,
      pending: assessments.filter((a) => s(a, "pending")).length,
      rejected: assessments.filter((a) => s(a, "rejected")).length,
    };
  }, [assessments]);

  const filtersOn = search || statusFilter !== "all";

  const showToast = (msg, type = "success") => { setToast({ msg, type }); setTimeout(() => setToast(null), 4000); };
  const ctl = useAssessmentControls({ setList: setAssessments, reload: fetchAssessments, showToast, askConfirm });

  if (ctl.access) {
    return (
      <PageOverlay title="Who can sit and when" desc={ctl.access.a.title} Icon={CalendarClock} onClose={() => ctl.setAccess(null)} backLabel="Back to e-assessments">
        <Toast toast={toast} />
        <Panel>
          {ctl.access.loading || !ctl.access.data
            ? <p className="dc-muted" role="status" style={{ margin: 0 }}>Loading students…</p>
            : <AccessScheduleForm a={ctl.access.a} data={ctl.access.data} onSave={(payload) => ctl.saveAccess(ctl.access.a, payload)} />}
        </Panel>
      </PageOverlay>
    );
  }
  if (ctl.stats) return <><style>{TE_CSS}</style><QuickStatsView stats={ctl.stats} onClose={() => ctl.setStats(null)} /></>;

  if (formFor) {
    return (
      <TeacherAssessmentForm
        assessment={formFor === "new" ? null : formFor}
        onClose={() => setFormFor(null)}
        onSaved={(msg) => { setFormFor(null); setToast({ msg, type: "success" }); setTimeout(() => setToast(null), 4000); fetchAssessments(); }}
      />
    );
  }

  return (
    <Screen>
      <style>{TE_CSS}</style>
      <Toast toast={toast} />
      <PageHeader
        title="E-assessments"
        desc="Set questions, follow submissions and mark scripts."
        Icon={MonitorCheck}
        actions={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <label className="tea-search">
              <Search size={15} />
              <input className="dc-input" type="search" placeholder="Search title, subject or teacher" aria-label="Search assessments" value={search} onChange={(e) => setSearch(e.target.value)} />
              {search && <button type="button" className="tea-clear" onClick={() => setSearch("")} aria-label="Clear search"><X size={13} /></button>}
            </label>
            <select className="dc-select" style={{ width: "auto" }} aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All statuses</option>
              <option value="approved">Approved</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
            </select>
            <Button Icon={RefreshCw} onClick={fetchAssessments} disabled={loading} aria-label="Refresh" title="Refresh" />
            <Button variant="primary" Icon={Plus} onClick={() => setFormFor("new")}>New assessment</Button>
          </div>
        }
      />

      <MetricStrip
        loading={loading}
        items={[
          { label: "Assessments", value: stats.total, Icon: Layers, foot: "Visible to you" },
          { label: "Approved", value: stats.approved, Icon: CheckCircle2, foot: "Ready for students" },
          { label: "Pending", value: stats.pending, Icon: Clock, foot: "Awaiting approval" },
          { label: "Rejected", value: stats.rejected, Icon: XCircle, foot: "Need changes" },
        ]}
      />

      {error ? (
        <Panel>
          <EmptyState Icon={AlertTriangle} title="Assessments did not load" hint={error}>
            <Button size="sm" Icon={RefreshCw} onClick={fetchAssessments}>Try again</Button>
          </EmptyState>
        </Panel>
      ) : loading ? (
        <Panel><p className="dc-muted" role="status" style={{ margin: 0, fontSize: 13.5 }}>Loading assessments…</p></Panel>
      ) : (
        <>
          <div className="tea-meta">
            <span>
              {filtered.length} assessment{filtered.length !== 1 ? "s" : ""}
              {statusFilter !== "all" ? ` · ${statusFilter}` : ""}
              {search ? ` · “${search}”` : ""}
            </span>
            {filtersOn && <Button size="sm" onClick={() => { setSearch(""); setStatusFilter("all"); }}>Clear filters</Button>}
          </div>
          {filtered.length === 0 ? (
            <Panel><EmptyState Icon={Inbox} title="No assessments found" hint={filtersOn ? "Try a different search or status." : "Press New assessment to set one for a subject you teach. Assessments assigned to you also appear here."} /></Panel>
          ) : (
            <div className="tea-grid">
              {filtered.map((a) => (Number(a.assigned_only) === 1 || a.main_exam_id
                ? <AssessmentCard key={a.id} a={a} navigate={navigate} onEdit={setFormFor} />
                : (
                  <div key={a.id} className="tea-own">
                    <SharedAssessmentCard
                      a={a}
                      teacherMode
                      onStart={() => ctl.start(a)}
                      onStop={() => ctl.stop(a)}
                      onAccess={() => ctl.openAccess(a)}
                      onToggleDesktop={() => ctl.toggleDesktop(a)}
                      onToggleMusic={() => ctl.toggleMusic(a)}
                      onToggleArt={() => ctl.toggleArt(a)}
                      onToggleWritingAid={(field) => ctl.toggleWritingAid(a, field)}
                      onToggleSecurity={(key) => ctl.toggleSecurity(a, key)}
                      onSetIntegrityThreshold={(n) => ctl.setIntegrityThreshold(a, n)}
                      onSetIntegrityAction={(action) => ctl.setIntegrityAction(a, action)}
                      onSaveSeb={(payload) => ctl.saveSeb(a, payload)}
                      onUploadSebConfig={(file) => ctl.uploadSebConfig(a, file)}
                      onRemoveSebConfig={() => ctl.removeSebConfig(a)}
                      onStats={() => ctl.openStats(a)}
                      onAttendance={() => ctl.downloadAttendance(a)}
                      attendanceBusy={ctl.attendanceBusy === a.id}
                      onEdit={() => setFormFor(a)}
                      onDelete={() => ctl.remove(a)}
                      onAddQuestions={() => navigate(`/teacher/e-assessments/${a.id}/questions`)}
                      onCounts={() => setFormFor(a)}
                      showToast={showToast}
                    >
                      {String(a.status || "").toLowerCase() === "rejected" && a.admin_comment && <p className="tea-comment" style={{ marginTop: 10 }}>Admin: {a.admin_comment}</p>}
                      {String(a.status || "").toLowerCase() === "pending" && <p className="tea-wait">Waiting for the admin&apos;s approval. You can set everything now and start it once it is approved.</p>}
                    </SharedAssessmentCard>
                    <div className="tea-actions" style={{ marginTop: 10 }}>
                      <Button Icon={Upload} onClick={() => navigate(`/teacher/e-assessments/${a.id}/submissions`)}>Submissions</Button>
                      <Button variant="primary" Icon={PenLine} onClick={() => navigate(`/teacher/e-assessments/${a.id}/all-questions-marking`)}>Mark submissions</Button>
                      <Button Icon={Settings2} className="tea-wide" onClick={() => setFormFor(a)}>{String(a.status || "").toLowerCase() === "rejected" ? "Edit and send again" : "Edit and students"}</Button>
                    </div>
                  </div>
                )))}
            </div>
          )}
        </>
      )}
    </Screen>
  );
}
