/* =========================================================================
   UPDATE 79: ADMIN SIDE OF A TEACHER'S ASSESSMENT
   • TeacherApproval — on a teacher's assessment that waits for approval: who set it, for how many students, whether
     it counts towards a main exam, and Approve / Reject (with a reason the teacher sees).
   • CountsToExamPanel — change whether an assessment counts towards a main examination and by how many marks
     (admins can do this any time; the teacher only before approval). Backend: utils/catExamShare.js.
========================================================================= */
import React, { useEffect, useState } from "react";
import API from "../../api";
import { Scale, CheckCircle2, XCircle, Info, AlertTriangle } from "lucide-react";
import { PageOverlay, Panel, Button } from "../dashboard/DashboardKit";
import { blendExample, countsLine, parseCountsWeight } from "./teacherAssessmentMath.js";

const box = { marginTop: 8, padding: "10px 14px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--accent-2-tint)" };

export function TeacherApproval({ a, onDone, showToast }) {
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  if (String(a?.status || "").toLowerCase() !== "pending" || !a?.teacher_id) return null;
  const review = async (status) => {
    if (status === "rejected" && !reason.trim()) { showToast?.("Write why, so the teacher knows what to change.", "error"); return; }
    setBusy(true);
    try {
      await API.put(`/e-assessments/admin/${a.id}/review`, { status, admin_comment: status === "rejected" ? reason.trim() : "" });
      showToast?.(status === "approved" ? `"${a.title}" approved` : `"${a.title}" sent back to the teacher`);
      setRejecting(false); setReason("");
      onDone?.();
    } catch (e) {
      showToast?.(e?.response?.data?.message || "Not saved. Try again.", "error");
    } finally { setBusy(false); }
  };
  const picked = Number(a.restrict_students) === 1 ? `${a.allowed_count || 0} picked student${Number(a.allowed_count) === 1 ? "" : "s"}` : "the whole class";
  return (
    <div style={{ ...box, background: "var(--warning-tint, #FDF6E7)", borderColor: "color-mix(in srgb, var(--warning, #B7791F) 35%, transparent)" }} role="group" aria-label="Waiting for your approval">
      <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text)" }}>Waiting for your approval</div>
      <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.5, marginTop: 2 }}>
        Set by {a.teacher_name || "a teacher"} for {picked}{a.class_name ? ` in ${a.class_name}` : ""}.
        {countsLine(a) ? ` ${countsLine(a)}.` : " Does not count towards a main exam."}
      </div>
      {rejecting && (
        <textarea className="dc-input" rows={2} style={{ marginTop: 8, width: "100%" }} placeholder="Why? The teacher sees this." value={reason} onChange={(e) => setReason(e.target.value)} />
      )}
      <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
        {!rejecting ? (
          <>
            <Button size="sm" variant="primary" Icon={CheckCircle2} loading={busy} disabled={busy} onClick={() => review("approved")}>Approve</Button>
            <Button size="sm" Icon={XCircle} disabled={busy} onClick={() => setRejecting(true)}>Reject</Button>
          </>
        ) : (
          <>
            <Button size="sm" Icon={XCircle} loading={busy} disabled={busy} onClick={() => review("rejected")}>Send back to the teacher</Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => { setRejecting(false); setReason(""); }}>Cancel</Button>
          </>
        )}
      </div>
    </div>
  );
}

export function CountsToExamRow({ a, onChange }) {
  if (a?.main_exam_id) return null; // a main-exam paper itself does not count towards another exam
  const line = countsLine(a);
  return (
    <div style={{ ...box, background: "transparent", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, borderColor: line ? "var(--accent-2)" : "var(--border)" }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text)" }}>Counts towards the main exam</div>
        <div style={{ fontSize: 11, color: "var(--text-muted)", lineHeight: 1.4 }}>{line || "No"}</div>
      </div>
      <Button size="sm" Icon={Scale} onClick={onChange}>Change</Button>
    </div>
  );
}

export function CountsToExamPanel({ a, onClose, onSaved }) {
  const [exams, setExams] = useState(null);
  const [counts, setCounts] = useState(Number(a?.counts_to_weight) > 0);
  const [examId, setExamId] = useState(a?.counts_to_exam_id ? String(a.counts_to_exam_id) : "");
  const [weight, setWeight] = useState(Number(a?.counts_to_weight) > 0 ? String(Number(a.counts_to_weight)) : "30");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    API.get("/e-assessments/counts-options")
      .then((res) => { if (live) setExams(res.data?.exams || []); })
      .catch(() => { if (live) { setExams([]); setError("The examinations did not load."); } });
    return () => { live = false; };
  }, []);
  const n = parseCountsWeight(weight);
  const ex = counts && n ? blendExample(n) : null;
  const save = async () => {
    setError("");
    if (counts && !examId) { setError("Pick the main examination."); return; }
    if (counts && !n) { setError("The marks must be more than 0 and less than 100."); return; }
    setSaving(true);
    try {
      const res = await API.put(`/e-assessments/admin/${a.id}/counts-to-exam`, { counts_to_exam_id: counts ? Number(examId) : null, counts_to_weight: counts ? n : null });
      onSaved?.(res.data?.message || "Saved.");
    } catch (e) {
      setError(e?.response?.data?.message || "Not saved. Try again.");
    } finally { setSaving(false); }
  };
  return (
    <PageOverlay title="Counts towards the main exam" desc={`${a.title} · ${a.subject}${a.class_name ? ` · ${a.class_name}` : ""}`} Icon={Scale} onClose={onClose} backLabel="Back to e-assessments">
      <Panel>
        <div style={{ display: "grid", gap: 16, maxWidth: 620 }}>
          {error && <div className="dc-alert" role="alert"><AlertTriangle size={16} style={{ flexShrink: 0 }} /><span>{error}</span></div>}
          <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 14, cursor: "pointer" }}>
            <input type="checkbox" checked={counts} onChange={(e) => setCounts(e.target.checked)} style={{ width: 18, height: 18, accentColor: "#8B1E2D" }} />
            <span>Count this assessment towards a main examination ({a.subject})</span>
          </label>
          {counts && (
            <>
              <label className="dc-field">
                <span className="dc-field-label">Main examination</span>
                <select className="dc-select" value={examId} onChange={(e) => setExamId(e.target.value)} disabled={!exams}>
                  <option value="">{exams ? "Pick an examination" : "Loading…"}</option>
                  {(exams || []).map((x) => <option key={x.id} value={String(x.id)}>{[x.name, x.term, x.academic_year].filter(Boolean).join(" · ")}</option>)}
                  {a.counts_to_exam_id && exams && !exams.some((x) => Number(x.id) === Number(a.counts_to_exam_id)) && (
                    <option value={String(a.counts_to_exam_id)}>{a.counts_to_exam_name || "Current examination"}</option>
                  )}
                </select>
              </label>
              <label className="dc-field">
                <span className="dc-field-label">Marks it counts for (out of 100)</span>
                <input className="dc-input" type="number" min={1} max={99} step="0.5" value={weight} onChange={(e) => setWeight(e.target.value)} />
              </label>
              {ex && (
                <div style={{ display: "flex", gap: 8, padding: "10px 12px", borderRadius: 8, background: "var(--accent-2-tint)", fontSize: 13, lineHeight: 1.5 }}>
                  <Info size={15} style={{ flex: "none", marginTop: 2, color: "var(--accent-2)" }} />
                  <span>This assessment is worth {ex.cat} marks and the exam paper {ex.paper}. Example: {ex.catPct}% here and {ex.paperPct}% in the paper gives <b>{ex.result}%</b>.
                    Picked students who don&apos;t sit it get 0 for its part; students not picked keep the paper out of 100. It counts only while approved.</span>
                </div>
              )}
            </>
          )}
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <Button onClick={onClose} disabled={saving}>Cancel</Button>
            <Button variant="primary" Icon={Scale} onClick={save} loading={saving} disabled={saving}>Save</Button>
          </div>
        </div>
      </Panel>
    </PageOverlay>
  );
}
