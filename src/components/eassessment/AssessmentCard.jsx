/* =========================================================================
   UPDATE 81: ONE E-ASSESSMENT CARD FOR THE ADMIN AND THE TEACHER
   Moved out of pages/AdminEAssessments.jsx so the teacher who set an assessment gets exactly the same
   controls: who can sit and when (Manage), desktop only, Safe Exam Browser, exam security, music / art
   drawing tools, writing aids, Start / Stop, stats, the attendance PDF, questions, edit and delete.
   teacherMode: no Approve / Reject (that stays with the admin) and Start only once it is approved.
   children: extra rows shown above the buttons; extraActions: buttons shown under them.
   The server allows the teacher only on their own assessments (backend utils/eaTeacherOwner.js).
========================================================================= */
import React, { useMemo, useState } from "react";
import { Check, X, BarChart3, Download, HelpCircle, Pencil, Trash2, Users, RotateCcw } from "lucide-react";
import { fmtDateTime } from "../mainExams/shared";
import { TeacherApproval, CountsToExamRow } from "./CountsToExam";

const C = {
  bg: "var(--bg)", bgAlt: "var(--bg)", surface: "var(--card)", card: "var(--card)", cardHover: "var(--card-elevated)",
  border: "var(--border)", borderHi: "var(--border)",
  textPri: "var(--text)", textSec: "var(--text-secondary)", textMuted: "var(--text-muted)",
  accent: "var(--primary)",
  success: "var(--success)", danger: "var(--destructive)", warning: "var(--warning)", info: "var(--info)",
  white: "var(--primary-contrast, #ffffff)",
};
const useC = () => C;

const IconCheck = Check;
const IconX = X;
const IconBarChart = BarChart3;
const IconQuestions = HelpCircle;
const IconEdit = Pencil;
const IconTrash = Trash2;

function IconDot({ size = 8, style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" style={style}>
      <circle cx="4" cy="4" r="4" fill="currentColor" />
    </svg>
  );
}

function MiniBtn({ children, icon, onClick, tone, grow, full, neutral, title, style, disabled }) {
  const color = neutral || !tone ? undefined : C[tone];
  return (
    <button type="button" onClick={onClick} title={title} aria-label={!children && title ? title : undefined} disabled={disabled}
      className="dc-btn dc-btn-secondary dc-btn-sm"
      style={{
        color, padding: children ? undefined : "0 8px",
        flex: grow ? 1 : full ? "1 1 100%" : "0 0 auto",
        width: full ? "100%" : undefined,
        ...style,
      }}>
      {icon}{children}
    </button>
  );
}

function MetaRow({ label, value }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 12px", background: C.bgAlt, borderRadius: 7 }}>
      <span style={{ fontSize: 12, color: C.textMuted }}>{label}</span>
      <span title={typeof value === "string" ? value : undefined} style={{ fontSize: 13, fontWeight: 600, color: C.textSec, maxWidth: "60%", textAlign: "right", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{value}</span>
    </div>
  );
}

function StatusBadge({ status }) {
  const tone = { approved: "success", rejected: "danger", pending: "warning" }[String(status || "").toLowerCase()] || "warning";
  const text = String(status || "pending").replace(/_/g, " ");
  return <span className="dc-badge" data-tone={tone} style={{ gap: 5, textTransform: "capitalize" }}>{text}</span>;
}

function FieldLabel({ children }) {
  return <p className="dc-field-label" style={{ margin: "0 0 6px" }}>{children}</p>;
}

function SaveButton({ onClick, loading, label }) {
  return (
    <button type="button" onClick={onClick} disabled={loading} className="dc-btn dc-btn-primary dc-btn-lg" style={{ width: "100%", justifyContent: "center", marginTop: 8 }}>
      {loading ? "Please wait…" : label}
    </button>
  );
}

function ModalInput({ value, onChange, placeholder, type = "text" }) {
  return (
    <input type={type} value={value} placeholder={placeholder} className="dc-input"
      onChange={(e) => onChange(e.target.value)} style={{ marginBottom: 14 }} />
  );
}

export default function AssessmentCard({ a, selected, onSelect, teacherMode = false, children, extraActions, onStart, onStop, onAccess, onResit, onToggleDesktop, onToggleMusic, onToggleArt, onToggleWritingAid, onToggleSecurity, onSetIntegrityThreshold, onSetIntegrityAction, onSaveSeb, onUploadSebConfig, onRemoveSebConfig, onStats, onAttendance, attendanceBusy, onEdit, onDelete, onAddQuestions, onOpenExam, onCounts, onReviewed, showToast }) {
  const [sebKeysDraft, setSebKeysDraft] = useState(a.seb_keys || "");
  const [sebSaving, setSebSaving] = useState(false);
  const sebKeysDirty = (sebKeysDraft || "").trim() !== (a.seb_keys || "").trim();
  const [sebQuitDraft, setSebQuitDraft] = useState(a.seb_quit_password || "");
  const [sebQuitSaving, setSebQuitSaving] = useState(false);
  const sebQuitDirty = (sebQuitDraft || "").trim() !== (a.seb_quit_password || "").trim();
  const sebFileRef = React.useRef(null);
  const [sebUploading, setSebUploading] = useState(false);
  const C = useC();
  // Exact-match against "Active" — kept in lockstep with the backend's
  // toggle-active logic (see eAssessment.controller.js), which only ever
  // treats the literal string "Active" as on. Reading this as anything
  // else here (e.g. `!== "Inactive"`) is what made the old toggle look
  // broken: a freshly created assessment would render as "Active" on
  // the card while the backend still considered it off, so the first
  // click silently did nothing visible.
  const isActive = a.active_status === "Active";
  // update 81: the teacher who set it runs it too; only an approved assessment can be started by them
  const startBlocked = teacherMode && String(a.status || "").toLowerCase() !== "approved";
  return (
    <div className="dash-card" style={{ background: C.card, borderRadius: 12, padding: 18, border: `1px solid ${selected ? C.accent : C.border}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ margin: "0 0 4px", fontWeight: 600, fontSize: 15, color: C.textPri, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {a.title}
          </p>
          <p style={{ margin: 0, fontSize: 12, color: C.textSec }}>{a.subject}</p>
          {onOpenExam && (
            <button type="button" onClick={onOpenExam} title="Open this examination in Examinations → Main examinations"
              style={{ marginTop: 6, padding: "2px 8px", borderRadius: 999, border: `1px solid ${C.border}`, background: "transparent", color: C.textSec, fontSize: 11, cursor: "pointer", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              Main exam paper · {a.main_exam_name || "examination"}
            </button>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0, marginLeft: 10 }}>
          <StatusBadge status={a.status} />
          {onSelect && (
            <input type="checkbox" checked={!!selected} onChange={onSelect} aria-label={`Select ${a.title}`}
              style={{ accentColor: C.accent, cursor: "pointer", width: 15, height: 15 }} />
          )}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
        <MetaRow label="Class"       value={a.year_of_study ? `Year ${a.year_of_study} (all classes)` : a.class_name || a.class_id || "N/A"} />
        <MetaRow label="Duration"    value={`${a.duration_minutes || 0} min`} />
        <MetaRow label="Total Marks" value={a.total_marks || 100} />
        {Number(a.lms_weight) > 0 && <MetaRow label="LMS coursework" value={`${Number(a.lms_weight)}% of the final mark`} />}
        <MetaRow label="Questions"   value={a.question_count || 0} />
        <MetaRow label="Submissions" value={a.submission_count || 0} />
        <MetaRow
          label="Teacher"
          value={
            a.teacher_name ||
            (Array.isArray(a.question_setter_names) && a.question_setter_names.length > 0
              ? a.question_setter_names.join(", ")
              : "Not assigned")
          }
        />
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 14, padding: "10px 14px", background: C.bgAlt, borderRadius: 8, border: `1px solid ${C.border}` }}>
        <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: isActive ? C.success : C.textMuted, fontWeight: 600 }}>
          <IconDot size={7} /> {isActive ? "Active" : "Inactive"}
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 8, padding: "10px 14px", background: C.bgAlt, borderRadius: 8, border: `1px solid ${a.restrict_students || a.available_from || a.available_until ? C.accent : C.border}` }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: C.textPri }}>Who can sit &amp; schedule</div>
          <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.4 }}>
            {a.restrict_students ? `Only ${a.allowed_count || 0} selected trainee${a.allowed_count === 1 ? "" : "s"}` : "All active trainees"}
            {" · "}
            {a.available_from || a.available_until
              ? `${a.available_from ? fmtDateTime(a.available_from) : "any time"} → ${a.available_until ? fmtDateTime(a.available_until) : "no end"} (EAT)`
              : "No time limit"}
          </div>
        </div>
        <MiniBtn icon={<Users size={12} />} onClick={onAccess} title="Choose which trainees can sit this paper and set its start and finish date/time">Manage</MiniBtn>
      </div>

      {/* update 79: a teacher's assessment: approve / reject, and whether it counts towards a main exam */}
      {!teacherMode && <TeacherApproval a={a} onDone={onReviewed} showToast={showToast} />}
      {onCounts && <CountsToExamRow a={a} onChange={onCounts} />}

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 8, padding: "10px 14px", background: C.bgAlt, borderRadius: 8, border: `1px solid ${a.desktop_only ? C.accent : C.border}` }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: C.textPri }}>Desktop only</div>
          <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.4 }}>
            {a.desktop_only ? "Only Windows & Mac computers. Phones/tablets blocked." : "Any device can take this exam."}
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={!!a.desktop_only}
          aria-label="Desktop only — block phones and tablets"
          title={a.desktop_only ? "Turn off: allow any device" : "Turn on: only Windows & Mac laptops/desktops (works instantly, even mid-exam)"}
          onClick={onToggleDesktop}
          style={{ flexShrink: 0, width: 40, height: 22, borderRadius: 11, border: "none", padding: 2, cursor: "pointer", background: a.desktop_only ? C.accent : C.border, display: "flex", alignItems: "center", justifyContent: a.desktop_only ? "flex-end" : "flex-start", transition: "background .15s" }}
        >
          <span style={{ width: 18, height: 18, borderRadius: "50%", background: "#fff", display: "block", boxShadow: "0 1px 2px rgba(0,0,0,.3)" }} />
        </button>
      </div>

      <div style={{ marginTop: 8, padding: "10px 14px", background: C.bgAlt, borderRadius: 8, border: `1px solid ${a.require_seb ? C.accent : C.border}` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: C.textPri }}>Require Safe Exam Browser</div>
            <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.4 }}>
              {a.require_seb ? "Students can only sign in and sit this exam from Safe Exam Browser." : "Any browser can take this exam."}
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={!!a.require_seb}
            aria-label="Require Safe Exam Browser"
            title={a.require_seb ? "Turn off: allow normal browsers" : "Turn on: only Safe Exam Browser (works instantly, even mid-exam)"}
            onClick={() => onSaveSeb({ enabled: !a.require_seb })}
            style={{ flexShrink: 0, width: 40, height: 22, borderRadius: 11, border: "none", padding: 2, cursor: "pointer", background: a.require_seb ? C.accent : C.border, display: "flex", alignItems: "center", justifyContent: a.require_seb ? "flex-end" : "flex-start", transition: "background .15s" }}
          >
            <span style={{ width: 18, height: 18, borderRadius: "50%", background: "#fff", display: "block", boxShadow: "0 1px 2px rgba(0,0,0,.3)" }} />
          </button>
        </div>
        {a.require_seb && (
          <div style={{ marginTop: 8, padding: 8, borderRadius: 6, border: `1px dashed ${C.border}` }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: C.textPri, marginBottom: 2 }}>SEB configuration file</div>
            <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.4, marginBottom: 6 }}>
              {a.seb_config_name
                ? <>Students download <b>{a.seb_config_name}</b> and open it to start the exam. Paste its Config Key below.</>
                : "Optional. Upload a .seb file from the SEB Config Tool and students will download it instead of the automatic one. Its Start URL must be this exam's page."}
            </div>
            <input
              ref={sebFileRef}
              type="file"
              accept=".seb"
              style={{ display: "none" }}
              onChange={async (e) => {
                const f = e.target.files && e.target.files[0];
                e.target.value = "";
                if (!f) return;
                setSebUploading(true); await onUploadSebConfig(f); setSebUploading(false);
              }}
            />
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <MiniBtn tone="success" disabled={sebUploading} onClick={() => sebFileRef.current && sebFileRef.current.click()}>
                {sebUploading ? "Uploading…" : a.seb_config_name ? "Replace .seb file" : "Upload .seb file"}
              </MiniBtn>
              {a.seb_config_name && <MiniBtn tone="danger" disabled={sebUploading} onClick={onRemoveSebConfig}>Remove</MiniBtn>}
            </div>
          </div>
        )}
        {a.require_seb && (
          <div style={{ marginTop: 8, padding: 8, borderRadius: 6, border: `1px dashed ${C.border}` }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: C.textPri, marginBottom: 2 }}>SEB quit password</div>
            <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.4, marginBottom: 6 }}>
              Students must type this to quit Safe Exam Browser (give it to them only when the exam ends). Applies to the automatic exam file, so students must download the file again after you change it. {a.seb_config_name ? "Your uploaded .seb file uses the password stored inside that file instead." : ""}
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <input
                type="text"
                value={sebQuitDraft}
                onChange={(e) => setSebQuitDraft(e.target.value)}
                maxLength={100}
                autoComplete="off"
                spellCheck={false}
                placeholder="No quit password"
                style={{ flex: 1, minWidth: 0, boxSizing: "border-box", fontSize: 12, padding: "6px 8px", borderRadius: 6, border: `1px solid ${C.border}`, background: C.bg || "transparent", color: C.textPri }}
              />
              <MiniBtn
                tone="success"
                disabled={sebQuitSaving || !sebQuitDirty}
                onClick={async () => { setSebQuitSaving(true); await onSaveSeb({ quitPassword: sebQuitDraft }); setSebQuitSaving(false); }}
              >
                {sebQuitSaving ? "Saving…" : "Save"}
              </MiniBtn>
            </div>
          </div>
        )}
        {a.require_seb && (
          <div style={{ marginTop: 8 }}>
            <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.4, marginBottom: 4 }}>
              SEB Config Key or Browser Exam Key — one per line (64 characters each). From the SEB Config Tool (Exam tab) after saving your .seb file.
            </div>
            <textarea
              value={sebKeysDraft}
              onChange={(e) => setSebKeysDraft(e.target.value)}
              rows={3}
              spellCheck={false}
              placeholder="e.g. 3f9a…(64 hex characters)"
              style={{ width: "100%", boxSizing: "border-box", fontFamily: "monospace", fontSize: 11, padding: 6, borderRadius: 6, border: `1px solid ${C.border}`, background: C.bg || "transparent", color: C.textPri, resize: "vertical" }}
            />
            {!(a.seb_keys || "").trim() && (
              <div style={{ fontSize: 11, color: C.danger, marginTop: 4, lineHeight: 1.4 }}>
                No key saved: only a basic check is applied, which a determined student can fake. Add a key for real protection.
              </div>
            )}
            <div style={{ marginTop: 6 }}>
              <MiniBtn
                tone="success"
                disabled={sebSaving || !sebKeysDirty}
                onClick={async () => { setSebSaving(true); await onSaveSeb({ keys: sebKeysDraft }); setSebSaving(false); }}
              >
                {sebSaving ? "Saving…" : "Save keys"}
              </MiniBtn>
            </div>
          </div>
        )}
      </div>

      <div style={{ marginTop: 8, padding: "10px 14px", background: C.bgAlt, borderRadius: 8, border: `1px solid ${C.border}` }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: C.textPri, marginBottom: 2 }}>Exam security</div>
        <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.4, marginBottom: 6 }}>
          ON = students must comply. Turn a switch OFF for this assessment only when needed.
        </div>
        {[
          ["require_camera", "Camera required", "Students must allow their camera (eye-gaze monitoring and photos)."],
          ["require_screen_share", "Entire-screen sharing required", "Students must share their whole screen before starting and throughout."],
          ["require_fullscreen", "Fullscreen required", "Exam must run in fullscreen. Window mode or minimising locks the student out at once and the reason is shown under Device Locks."],
          ["lock_on_violations", "Act after repeated violations", "Switching tabs/app/windows or blocked shortcuts are recorded and flagged for you; at the limit below the exam either submits itself or locks for you — you choose."],
        ].map(([key, label, desc]) => {
          const on = a[key] == null ? true : !!a[key];
          return (
            <div key={key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "6px 0", borderTop: `1px solid ${C.border}` }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: C.textPri }}>{label}</div>
                <div style={{ fontSize: 10.5, color: C.textMuted, lineHeight: 1.35 }}>{on ? desc : "Turned OFF for this assessment."}</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={label}
                title={on ? "Turn off for this assessment" : "Turn on"}
                onClick={() => onToggleSecurity(key)}
                style={{ flexShrink: 0, width: 40, height: 22, borderRadius: 11, border: "none", padding: 2, cursor: "pointer", background: on ? C.accent : C.border, display: "flex", alignItems: "center", justifyContent: on ? "flex-end" : "flex-start", transition: "background .15s" }}
              >
                <span style={{ width: 18, height: 18, borderRadius: "50%", background: "#fff", display: "block", boxShadow: "0 1px 2px rgba(0,0,0,.3)" }} />
              </button>
            </div>
          );
        })}
        {onSetIntegrityThreshold && (() => {
          const cur = a.integrity_max_serious == null ? 3 : Number(a.integrity_max_serious);
          const act = a.integrity_action === "lock" ? "lock" : "submit";
          const opts = [...new Set([0, 2, 3, 5, 10, cur])].sort((x, y) => x - y);
          const selStyle = { flexShrink: 0, fontSize: 12, padding: "5px 7px", borderRadius: 7, border: `1px solid ${C.border}`, background: C.bg, color: C.textPri };
          return (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "6px 0", borderTop: `1px solid ${C.border}` }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: C.textPri }}>After serious events</div>
                <div style={{ fontSize: 10.5, color: C.textMuted, lineHeight: 1.35 }}>
                  {cur === 0
                    ? "Record only — events are flagged for you, but the exam never submits or locks itself."
                    : act === "lock"
                      ? `At ${cur} serious event${cur === 1 ? "" : "s"} the exam locks itself — unlock the student from Device locks when you are ready.`
                      : `At ${cur} serious event${cur === 1 ? "" : "s"} the exam submits itself and is flagged for your review.`}
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, flexShrink: 0, alignItems: "flex-end" }}>
                <select
                  aria-label="Act after this many serious events (0 = record only)"
                  value={cur}
                  disabled={a.lock_on_violations === false}
                  onChange={(e) => onSetIntegrityThreshold(Number(e.target.value))}
                  style={selStyle}
                >
                  {opts.map((n) => (
                    <option key={n} value={n}>{n === 0 ? "Record only" : `${n} events`}</option>
                  ))}
                </select>
                {cur > 0 && onSetIntegrityAction && (
                  <select
                    aria-label="At the limit: submit the exam or lock it for the invigilator"
                    value={act}
                    disabled={a.lock_on_violations === false}
                    onChange={(e) => onSetIntegrityAction(e.target.value)}
                    style={selStyle}
                  >
                    <option value="submit">Submit automatically</option>
                    <option value="lock">Lock for invigilator</option>
                  </select>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 8, padding: "10px 14px", background: C.bgAlt, borderRadius: 8, border: `1px solid ${a.music_paper ? C.accent : C.border}` }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: C.textPri }}>Music paper (drawing tools)</div>
          <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.4 }}>
            {a.music_paper
              ? "Students get a button to unlock the drawing pad (staves, notes, rests) on essay questions."
              : /music/i.test(a.subject || "")
                ? "This looks like a Music subject — turn on so students can draw staves and notes."
                : "Off — students answer with the normal text box only."}
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={!!a.music_paper}
          aria-label="Music paper — unlock drawing tools for students"
          title={a.music_paper ? "Turn off the drawing tools" : "Turn on: students can draw staves, notes and rests"}
          onClick={onToggleMusic}
          style={{ flexShrink: 0, width: 40, height: 22, borderRadius: 11, border: "none", padding: 2, cursor: "pointer", background: a.music_paper ? C.accent : C.border, display: "flex", alignItems: "center", justifyContent: a.music_paper ? "flex-end" : "flex-start", transition: "background .15s" }}
        >
          <span style={{ width: 18, height: 18, borderRadius: "50%", background: "#fff", display: "block", boxShadow: "0 1px 2px rgba(0,0,0,.3)" }} />
        </button>
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 8, padding: "10px 14px", background: C.bgAlt, borderRadius: 8, border: `1px solid ${a.art_paper ? C.accent : C.border}` }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: C.textPri }}>Art &amp; Craft paper (drawing tools)</div>
          <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.4 }}>
            {a.art_paper
              ? "Students get a button to unlock the drawing pad (brushes, colours, shapes, fill) on essay questions."
              : /\b(art|arts|craft|crafts|creative arts?)\b/i.test(a.subject || "")
                ? "This looks like an Art & Craft subject — turn on so students can draw and colour their answers."
                : "Off — students answer with the normal text box only."}
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={!!a.art_paper}
          aria-label="Art and Craft paper — unlock drawing tools for students"
          title={a.art_paper ? "Turn off the drawing tools" : "Turn on: students can draw and colour their answers"}
          onClick={onToggleArt}
          style={{ flexShrink: 0, width: 40, height: 22, borderRadius: 11, border: "none", padding: 2, cursor: "pointer", background: a.art_paper ? C.accent : C.border, display: "flex", alignItems: "center", justifyContent: a.art_paper ? "flex-end" : "flex-start", transition: "background .15s" }}
        >
          <span style={{ width: 18, height: 18, borderRadius: "50%", background: "#fff", display: "block", boxShadow: "0 1px 2px rgba(0,0,0,.3)" }} />
        </button>
      </div>

      {[
        ["auto_capitalize", "Auto capital letters", "Each sentence the student types starts with a capital letter automatically.", "Students type capitals themselves."],
        ["auto_fullstop", "Auto full stop on Enter", "Pressing Enter at the end of an unfinished line adds the full stop.", "Students add their own full stops."],
      ].map(([field, title, onText, offText]) => {
        const on = !(a[field] === false || a[field] === 0);
        return (
          <div key={field} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 8, padding: "10px 14px", background: C.bgAlt, borderRadius: 8, border: `1px solid ${on ? C.accent : C.border}` }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: C.textPri }}>{title}</div>
              <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.4 }}>{on ? onText : `Off — ${offText.charAt(0).toLowerCase()}${offText.slice(1)}`}</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={on}
              aria-label={`${title} in the student's essay box`}
              title={on ? `Turn off: ${title.toLowerCase()}` : `Turn on: ${title.toLowerCase()}`}
              onClick={() => onToggleWritingAid(field)}
              style={{ flexShrink: 0, width: 40, height: 22, borderRadius: 11, border: "none", padding: 2, cursor: "pointer", background: on ? C.accent : C.border, display: "flex", alignItems: "center", justifyContent: on ? "flex-end" : "flex-start", transition: "background .15s" }}
            >
              <span style={{ width: 18, height: 18, borderRadius: "50%", background: "#fff", display: "block", boxShadow: "0 1px 2px rgba(0,0,0,.3)" }} />
            </button>
          </div>
        );
      })}

      {children}

      <div style={{ display: "flex", gap: 6, marginTop: 14, flexWrap: "wrap" }}>
        <MiniBtn tone="success" grow icon={<IconCheck size={12} />} onClick={onStart} disabled={isActive || startBlocked}
          title={isActive ? "Already started" : startBlocked ? "Waits for the admin's approval. You can start it once it is approved." : teacherMode ? "Open this assessment to the students who sit it" : "Approve (if needed) and open this assessment to students"}>Start</MiniBtn>
        <MiniBtn tone="danger"  grow icon={<IconX size={12} />}     onClick={onStop}  disabled={!isActive} title={!isActive ? "Already stopped" : "Close this assessment to students"}>Stop</MiniBtn>
        <MiniBtn grow icon={<IconBarChart size={12} />} onClick={onStats}>Stats</MiniBtn>
        <MiniBtn icon={<Download size={12} />} onClick={onAttendance} disabled={attendanceBusy} title="Download a PDF (with the school logo) listing the students who did this exam and those who did not">{attendanceBusy ? "Preparing…" : "Attendance PDF"}</MiniBtn>
        {onResit && <MiniBtn icon={<RotateCcw size={12} />} onClick={onResit} title="Grant a scheduled resit to selected students, a class or the school">Grant resit</MiniBtn>}
        <MiniBtn icon={<IconQuestions size={12} />} onClick={onAddQuestions} title="Add / manage questions on this assessment" />
        <MiniBtn icon={<IconEdit size={12} />} onClick={onEdit} title="Edit" />
        <MiniBtn tone="danger" icon={<IconTrash size={12} />} onClick={onDelete} title="Delete" />
      </div>
      {extraActions}
    </div>
  );
}


// Stored times are EAT wall-clock digits labelled as UTC, so the UTC getters
// give back exactly what the admin typed (datetime-local wants no zone).
const toLocalInput = (v) => {
  if (!v) return "";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 16);
};

export function AccessScheduleForm({ a, data, onSave }) {
  const C = useC();
  const [restrict, setRestrict] = useState(!!data.restrict_students);
  const [picked, setPicked] = useState(() => new Set(data.allowed_student_ids || []));
  const [q, setQ] = useState("");
  const [from, setFrom] = useState(toLocalInput(data.available_from));
  const [until, setUntil] = useState(toLocalInput(data.available_until));
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    const rows = (data.students || []).filter((s) =>
      !t || `${s.name || ""} ${s.username || ""} ${s.studentClass || ""}`.toLowerCase().includes(t));
    return rows;
  }, [q, data.students]);
  const MAX_ROWS = 300;

  const toggle = (id) => setPicked((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const selectShown = () => setPicked((p) => { const n = new Set(p); shown.forEach((s) => n.add(s.id)); return n; });
  const clearShown = () => setPicked((p) => { const n = new Set(p); shown.forEach((s) => n.delete(s.id)); return n; });

  const submit = async () => {
    setErr("");
    if (restrict && picked.size === 0) return setErr("Pick at least one trainee, or choose “All active trainees”.");
    if (from && until && until <= from) return setErr("The finish time must be after the start time.");
    setSaving(true);
    await onSave({
      restrict_students: restrict,
      student_ids: restrict ? [...picked] : (data.allowed_student_ids || []),
      available_from: from || null,
      available_until: until || null,
    });
    setSaving(false);
  };

  const radio = (on, label, hint, onClick) => (
    <label onClick={onClick} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "10px 12px", borderRadius: 8, cursor: "pointer", marginBottom: 8, background: C.bgAlt, border: `1px solid ${on ? C.accent : C.border}` }}>
      <input type="radio" readOnly checked={on} style={{ marginTop: 3, accentColor: C.accent }} />
      <span><div style={{ fontSize: 13, fontWeight: 600, color: C.textPri }}>{label}</div><div style={{ fontSize: 11.5, color: C.textMuted }}>{hint}</div></span>
    </label>
  );

  return (
    <div>
      <FieldLabel>Who can sit this paper</FieldLabel>
      {radio(!restrict, "All active trainees (default)", "Every active trainee in this assessment's class / year. Inactive or suspended trainees are always blocked.", () => setRestrict(false))}
      {radio(restrict, "Only selected trainees", "Only the trainees you tick below can see and sit it.", () => setRestrict(true))}

      {restrict && (
        <div style={{ marginBottom: 14 }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, username or class…"
            style={{ width: "100%", padding: "9px 12px", borderRadius: 8, border: `1px solid ${C.border}`, background: C.bgAlt, color: C.textPri, fontSize: 13, outline: "none", boxSizing: "border-box", marginBottom: 6 }} />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, color: C.textMuted, marginBottom: 6 }}>
            <span>{picked.size} selected · {shown.length} shown</span>
            <span style={{ display: "flex", gap: 8 }}>
              <button type="button" onClick={selectShown} style={{ background: "none", border: "none", color: C.accent, cursor: "pointer", fontSize: 12, fontWeight: 600 }}>Select shown</button>
              <button type="button" onClick={clearShown} style={{ background: "none", border: "none", color: C.accent, cursor: "pointer", fontSize: 12, fontWeight: 600 }}>Clear shown</button>
            </span>
          </div>
          <div style={{ maxHeight: 240, overflowY: "auto", border: `1px solid ${C.border}`, borderRadius: 8 }}>
            {shown.length === 0 && <div style={{ padding: 14, fontSize: 12, color: C.textMuted }}>No active trainees found for this class / year.</div>}
            {shown.slice(0, MAX_ROWS).map((s) => (
              <label key={s.id} style={{ display: "flex", gap: 10, alignItems: "center", padding: "7px 12px", borderBottom: `1px solid ${C.border}`, cursor: "pointer", fontSize: 13, color: C.textPri }}>
                <input type="checkbox" checked={picked.has(s.id)} onChange={() => toggle(s.id)} style={{ accentColor: C.accent }} />
                <span style={{ flex: 1, minWidth: 0 }}>{s.name || s.username}</span>
                <span style={{ fontSize: 11, color: C.textMuted }}>{s.studentClass || ""}</span>
              </label>
            ))}
          </div>
          {shown.length > MAX_ROWS && <div style={{ fontSize: 11, color: C.textMuted, marginTop: 4 }}>Showing the first {MAX_ROWS}. Type in the search box to narrow the list.</div>}
        </div>
      )}

      <FieldLabel>Start &amp; finish (East Africa Time)</FieldLabel>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <div>
          <div style={{ fontSize: 11.5, color: C.textMuted, marginBottom: 4 }}>Opens</div>
          <ModalInput type="datetime-local" value={from} onChange={setFrom} />
        </div>
        <div>
          <div style={{ fontSize: 11.5, color: C.textMuted, marginBottom: 4 }}>Closes</div>
          <ModalInput type="datetime-local" value={until} onChange={setUntil} />
        </div>
      </div>
      <div style={{ fontSize: 11.5, color: C.textMuted, lineHeight: 1.5, marginTop: -4, marginBottom: 6 }}>
        Leave both empty for no time limit. It opens by itself at the start time and closes at the finish time;
        trainees can't enter outside these times. A trainee already sitting keeps their own timer.
        {a.status !== "approved" && (from || until) ? " Note: this assessment isn't approved yet, so it will not open automatically until it is." : ""}
        {(from || until) && (
          <> <button type="button" onClick={() => { setFrom(""); setUntil(""); }} style={{ background: "none", border: "none", color: C.accent, cursor: "pointer", fontSize: 11.5, fontWeight: 600, padding: 0 }}>Clear times</button></>
        )}
      </div>

      {err && <div style={{ color: C.danger, fontSize: 12.5, marginTop: 6 }}>{err}</div>}
      <SaveButton onClick={submit} loading={saving} label="Save" />
    </div>
  );
}
