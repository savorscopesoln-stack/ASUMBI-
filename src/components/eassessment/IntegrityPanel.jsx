import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ShieldAlert, ChevronDown, ChevronRight, RefreshCw } from "lucide-react";
import API from "../../api";

/* Exam integrity report (admin > E-Assessments > Device locks tab).
   Per-student tallies of the anti-cheat events the exam devices reported
   (tab/app switches, fullscreen exits, blocked shortcuts, kiosk escapes),
   with an expandable timeline per student. Backend:
   GET /e-assessments/admin/:id/integrity (controllers/examIntegrity). */

const fmtWhen = (v) => {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  const sameDay = new Date().toDateString() === d.toDateString();
  const time = d.toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" });
  return sameDay ? `Today ${time}` : `${d.toLocaleDateString("en-KE", { day: "numeric", month: "short" })} ${time}`;
};

const chip = (bg, fg, border) => ({
  display: "inline-block", fontSize: 11, fontWeight: 700, padding: "1px 8px",
  borderRadius: 999, background: bg, color: fg, border: `1px solid ${border}`, whiteSpace: "nowrap",
});

export default function IntegrityPanel({ assessments = [] }) {
  const [aid, setAid] = useState("");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [openStudent, setOpenStudent] = useState(null);

  const options = useMemo(
    () => (assessments || []).filter((a) => a && a.id != null).map((a) => ({ id: a.id, title: a.title || `Assessment #${a.id}` })),
    [assessments],
  );

  useEffect(() => {
    if (!aid && options.length) setAid(String(options[0].id));
  }, [options, aid]);

  const load = useCallback(async (id) => {
    if (!id) return;
    setLoading(true);
    setError("");
    try {
      const r = await API.get(`/e-assessments/admin/${id}/integrity`);
      setReport(r.data || null);
    } catch (err) {
      setReport(null);
      setError(err?.response?.data?.message || "The integrity report did not load.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(aid); }, [aid, load]);

  const eventsByStudent = useMemo(() => {
    const m = new Map();
    for (const e of report?.events || []) {
      const k = String(e.student_id);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(e);
    }
    return m;
  }, [report]);

  const students = report?.students || [];
  const flagged = students.filter((s) => s.serious > 0).length;

  return (
    <div style={{ border: "1px solid var(--border)", borderRadius: 12, padding: "14px 16px", marginBottom: 18, background: "var(--card)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <ShieldAlert size={17} aria-hidden="true" style={{ color: "var(--warning, #b45309)", flexShrink: 0 }} />
        <div style={{ fontSize: 14.5, fontWeight: 700, color: "var(--text)" }}>Exam integrity</div>
        <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
          Flags from exam devices: tab/app switches, fullscreen exits, blocked shortcuts, kiosk escapes.
        </span>
        <span style={{ flex: 1 }} />
        <select
          aria-label="Choose the assessment to see its integrity flags"
          value={aid}
          onChange={(e) => { setAid(e.target.value); setOpenStudent(null); }}
          style={{ fontSize: 13, padding: "6px 8px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--card)", color: "var(--text)", maxWidth: 320 }}
        >
          <option value="" disabled>Choose an assessment…</option>
          {options.map((o) => <option key={o.id} value={String(o.id)}>{o.title}</option>)}
        </select>
        <button
          type="button"
          aria-label="Refresh the integrity report"
          onClick={() => load(aid)}
          disabled={!aid || loading}
          style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 600, padding: "6px 10px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--card)", color: "var(--text)", cursor: "pointer" }}
        >
          <RefreshCw size={13} aria-hidden="true" /> Refresh
        </button>
      </div>

      {loading && <div style={{ fontSize: 13, color: "var(--text-muted)", padding: "14px 2px" }}>Loading flags…</div>}
      {!!error && !loading && (
        <div style={{ fontSize: 13, color: "var(--danger)", padding: "14px 2px" }}>{error}</div>
      )}
      {!loading && !error && report && (
        <>
          <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 8 }}>
            {report.threshold > 0
              ? (report.action === "lock"
                ? <>The exam <strong style={{ color: "var(--text)" }}>locks itself at {report.threshold} serious events</strong> — unlock the student from Device locks below when you are ready (set this on the assessment card under Exam security).</>
                : <>The exam <strong style={{ color: "var(--text)" }}>submits itself at {report.threshold} serious events</strong> (set this on the assessment card under Exam security).</>)
              : <>This assessment is <strong style={{ color: "var(--text)" }}>record-only</strong> — flags are kept here, but the exam never submits or locks itself.</>}
            {flagged > 0 && <> · <strong style={{ color: "var(--text)" }}>{flagged} student{flagged === 1 ? "" : "s"} flagged</strong> so far.</>}
          </div>

          {students.length === 0 ? (
            <div style={{ fontSize: 13, color: "var(--text-muted)", padding: "16px 2px 4px" }}>
              No integrity events recorded for this exam yet. When a student leaves the exam tab or app, exits fullscreen,
              or tries a blocked shortcut, it appears here.
            </div>
          ) : (
            <div style={{ marginTop: 10 }}>
              {students.map((s) => {
                const key = String(s.student_id);
                const open = openStudent === key;
                return (
                  <div key={key} style={{ borderTop: "1px solid var(--border)", padding: "9px 2px" }}>
                    <button
                      type="button"
                      onClick={() => setOpenStudent(open ? null : key)}
                      aria-expanded={open}
                      style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", textAlign: "left", background: "none", border: "none", cursor: "pointer", padding: 0, flexWrap: "wrap" }}
                    >
                      {open ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}
                      <span style={{ fontSize: 13.5, fontWeight: 600, color: "var(--text)" }}>{s.student_name}</span>
                      {s.serious > 0 && (
                        <span style={chip("var(--danger-tint, #fef2f2)", "var(--danger)", "var(--danger)")}>
                          {s.serious} serious
                        </span>
                      )}
                      {s.minor > 0 && (
                        <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{s.minor} minor</span>
                      )}
                      {s.system_submitted && (
                        <span style={chip("var(--warning-tint, #fffbeb)", "var(--warning, #b45309)", "var(--warning, #b45309)")}>
                          Submitted by system
                        </span>
                      )}
                      {!s.system_submitted && s.limit_reached && (
                        <span style={chip("var(--info-tint, #eff6ff)", "var(--primary, #8B1E2D)", "var(--primary, #8B1E2D)")}>
                          Locked at limit
                        </span>
                      )}
                      <span style={{ flex: 1 }} />
                      <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>Last: {fmtWhen(s.last_at)}</span>
                    </button>
                    {open && (
                      <div style={{ margin: "8px 0 2px 25px" }}>
                        {(eventsByStudent.get(key) || []).map((e) => (
                          <div key={e.id} style={{ display: "flex", gap: 8, alignItems: "baseline", fontSize: 12.5, padding: "3px 0", color: "var(--text-secondary, var(--text))" }}>
                            <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: 99, flexShrink: 0, background: e.serious ? "var(--danger)" : "var(--border-strong, #cbd5e1)", transform: "translateY(-1px)" }} />
                            <span style={{ fontWeight: 600, color: e.serious ? "var(--danger)" : "var(--text-muted)", minWidth: 118 }}>{fmtWhen(e.created_at)}</span>
                            <span>{e.label || e.event_type}{e.submit_now ? " — limit reached" : ""}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
