/* =========================================================================
   UPDATE 79: A TEACHER SETS AN E-ASSESSMENT
   - Only for a subject + class the teacher teaches (the admin assigns them under "Assign teacher").
     None assigned: "Ask the admin to assign you your subjects and classes." and no form.
   - The teacher picks the students who sit it (all ticked to start with).
   - It can count towards a Main Examination: N marks of that exam's paper(s) of the same subject.
     Final = paper % x (100 - N)/100 + this assessment % x N/100. Picked but not sat = 0 for this part;
     students not picked keep the exam paper in full.
   - Saved assessments wait for the admin's approval. After approval only the admin can change how it counts.
   Backend: routes/eAssessments.js (/teacher/setup, /teacher/class-students, /teacher/:id/students), utils/catExamShare.js.
   UPDATE 81: everything the admin's Create / Edit has, too: exam password, add-questions deadline, teachers who
   may add questions (/teacher/colleagues), music / art drawing tools, LMS coursework share and the cover page.
   Approving stays with the admin.
========================================================================= */
import React, { useEffect, useMemo, useState } from "react";
import API, { resolveFileUrl } from "../../api";
import { ClipboardPlus, Search, Users, Scale, AlertTriangle, Send, Info, KeyRound, FileText, BookOpen } from "lucide-react";
import { PageOverlay, Panel, Button, Badge, EmptyState, useConfirm } from "../dashboard/DashboardKit";
import { blendExample, pairKey, parseCountsWeight, toDatetimeLocal, isMusicSubject, isArtSubject } from "./teacherAssessmentMath.js";
import useModules from "../../hooks/useModules";
import { LmsShareCreateFields, LmsSharePanel } from "./LmsShare";
import { applyShareToNew } from "./lmsShareApi";

const TF_CSS = `
.taf-grid { display: grid; gap: 16px; }
.taf-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.taf-students { border: 1px solid var(--border); border-radius: var(--radius-sm); max-height: 340px; overflow: auto; }
.taf-st { display: flex; align-items: center; gap: 10px; padding: 9px 12px; border-bottom: 1px solid var(--border); font-size: 13.5px; cursor: pointer; }
.taf-st:last-child { border-bottom: 0; }
.taf-st input { width: 16px; height: 16px; accent-color: #8B1E2D; flex: none; }
.taf-st small { margin-left: auto; color: var(--text-muted); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
.taf-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 10px; }
.taf-search { position: relative; flex: 1 1 200px; }
.taf-search svg { position: absolute; left: 10px; top: 50%; transform: translateY(-50%); color: var(--text-muted); pointer-events: none; }
.taf-search .dc-input { padding-left: 32px; width: 100%; }
.taf-count { font-size: 12.5px; color: var(--text-secondary); }
.taf-toggle { display: flex; align-items: flex-start; gap: 10px; font-size: 14px; cursor: pointer; }
.taf-toggle input { width: 18px; height: 18px; margin-top: 1px; accent-color: #8B1E2D; flex: none; }
.taf-note { display: flex; gap: 8px; align-items: flex-start; padding: 10px 12px; border-radius: var(--radius-sm); background: var(--accent-2-tint); border: 1px solid color-mix(in srgb, var(--accent-2) 25%, transparent); font-size: 13px; line-height: 1.5; color: var(--text); }
.taf-note svg { flex: none; margin-top: 2px; color: var(--accent-2); }
.taf-split { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); border: 1px solid var(--border); border-radius: var(--radius-sm); }
.taf-split > div { padding: 10px 12px; }
.taf-split > div + div { border-left: 1px solid var(--border); }
.taf-split span { display: block; font-size: 11.5px; color: var(--text-muted); }
.taf-split b { font-size: 18px; font-variant-numeric: tabular-nums; }
.taf-actions { display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; }
.taf-setters { border: 1px solid var(--border); border-radius: var(--radius-sm); max-height: 200px; overflow: auto; }
.taf-cover { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 13px; }
.taf-cover a { color: var(--primary); font-weight: 500; display: inline-flex; align-items: center; gap: 6px; }
@media (max-width: 640px) { .taf-2 { grid-template-columns: minmax(0, 1fr); } }
`;

export default function TeacherAssessmentForm({ assessment = null, onClose, onSaved }) {
  const editing = !!assessment;
  const askConfirm = useConfirm();
  const { has: hasModule } = useModules();
  const lmsAvailable = hasModule("lms");
  const approved = editing && String(assessment.status || "").toLowerCase() === "approved";
  const [setup, setSetup] = useState(null); // { pairs, exams, message }
  const [loadErr, setLoadErr] = useState("");
  const [form, setForm] = useState(() => ({
    pair: "",
    title: assessment?.title || "",
    duration_minutes: assessment?.duration_minutes || 40,
    total_marks: assessment?.total_marks || 50,
    instructions: assessment?.instructions || "",
    counts: Number(assessment?.counts_to_weight) > 0,
    exam_id: assessment?.counts_to_exam_id ? String(assessment.counts_to_exam_id) : "",
    weight: Number(assessment?.counts_to_weight) > 0 ? String(Number(assessment.counts_to_weight)) : "30",
    // update 81: the same extras as the admin's form
    exam_password: assessment?.exam_password || "",
    questions_deadline: assessment?.questions_deadline ? toDatetimeLocal(assessment.questions_deadline) : "",
    setters: Array.isArray(assessment?.question_setter_teacher_ids) ? assessment.question_setter_teacher_ids.map(Number) : [],
    music_paper: null, // null = decide from the subject (as the server does)
    art_paper: null,
    lms: { enabled: false, weight: "30" },
  }));
  const [colleagues, setColleagues] = useState(null);
  const [coverUrl, setCoverUrl] = useState(assessment?.cover_page_url || "");
  const [coverBusy, setCoverBusy] = useState(false);
  const [coverMsg, setCoverMsg] = useState("");
  const [students, setStudents] = useState([]);
  const [picked, setPicked] = useState(() => new Set());
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [released, setReleased] = useState(0);
  const [q, setQ] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  /* subjects + classes the teacher teaches, and the exams it can count towards */
  useEffect(() => {
    let live = true;
    API.get("/e-assessments/teacher/setup")
      .then((res) => {
        if (!live) return;
        const d = res.data || {};
        setSetup({ pairs: d.pairs || [], exams: d.exams || [], message: d.message || null });
        if (assessment) {
          const hit = (d.pairs || []).find((p) => Number(p.class_id) === Number(assessment.class_id)
            && String(p.subject).trim().toLowerCase() === String(assessment.subject || "").trim().toLowerCase());
          setForm((f) => ({ ...f, pair: hit ? pairKey(hit) : "" }));
        } else if ((d.pairs || []).length === 1) {
          setForm((f) => ({ ...f, pair: pairKey(d.pairs[0]) }));
        }
      })
      .catch((e) => { if (live) setLoadErr(e?.response?.data?.message || "Your subjects and classes did not load. Try again."); });
    return () => { live = false; };
  }, [assessment]);

  /* other teachers who may be allowed to add questions */
  useEffect(() => {
    let live = true;
    API.get("/e-assessments/teacher/colleagues")
      .then((res) => { if (live) setColleagues(res.data?.teachers || []); })
      .catch(() => { if (live) setColleagues([]); });
    return () => { live = false; };
  }, []);

  const pair = useMemo(() => (setup?.pairs || []).find((p) => pairKey(p) === form.pair) || null, [setup, form.pair]);
  const classId = pair?.class_id || null;

  /* the class's students: a new assessment starts with everybody ticked; an existing one with its picked students */
  useEffect(() => {
    if (!classId) return undefined;
    let live = true;
    const url = editing && Number(assessment.class_id) === Number(classId)
      ? `/e-assessments/teacher/${assessment.id}/students`
      : `/e-assessments/teacher/class-students?class_id=${classId}`;
    const t = setTimeout(() => {
      setStudentsLoading(true);
      API.get(url)
        .then((res) => {
          if (!live) return;
          const d = res.data || {};
          const list = d.students || [];
          setStudents(list);
          setReleased(Number(d.released_count) || 0);
          const keep = d.restrict_students && Array.isArray(d.allowed_student_ids) ? d.allowed_student_ids : list.map((s) => s.id);
          setPicked(new Set(keep.filter((id) => list.some((s) => s.id === id))));
        })
        .catch((e) => { if (live) setError(e?.response?.data?.message || "The students did not load."); })
        .finally(() => { if (live) setStudentsLoading(false); });
    }, 0);
    return () => { live = false; clearTimeout(t); };
  }, [classId, editing, assessment]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? students.filter((x) => `${x.name || ""} ${x.admissionNo || x.admission_no || ""}`.toLowerCase().includes(s)) : students;
  }, [students, q]);

  const toggle = (id) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const weightN = parseCountsWeight(form.weight);
  const example = form.counts && weightN ? blendExample(weightN) : null;
  const countsLocked = approved; // after approval only the admin changes how it counts
  const musicOn = form.music_paper == null ? isMusicSubject(pair?.subject) : form.music_paper;
  const artOn = form.art_paper == null ? isArtSubject(pair?.subject) : form.art_paper;
  const toggleSetter = (id) => set("setters", form.setters.includes(id) ? form.setters.filter((x) => x !== id) : [...form.setters, id]);

  /* cover page (a PDF students see before they start): uploaded on its own, like the admin's Edit */
  const uploadCover = async (file) => {
    if (!file || !editing) return;
    const fd = new FormData();
    fd.append("cover_page", file);
    setCoverBusy(true); setCoverMsg("");
    try {
      const res = await API.post(`/e-assessments/${assessment.id}/cover-page`, fd, { headers: { "Content-Type": "multipart/form-data" } });
      setCoverUrl(res.data?.cover_page_url || ""); setCoverMsg("Cover page uploaded.");
    } catch (e) {
      setCoverMsg(e?.response?.data?.message || "The cover page was not uploaded.");
    } finally { setCoverBusy(false); }
  };
  const removeCover = async () => {
    if (!(await askConfirm("Remove this assessment's cover page?"))) return;
    setCoverBusy(true); setCoverMsg("");
    try {
      await API.delete(`/e-assessments/${assessment.id}/cover-page`);
      setCoverUrl(""); setCoverMsg("Cover page removed.");
    } catch (e) {
      setCoverMsg(e?.response?.data?.message || "The cover page was not removed.");
    } finally { setCoverBusy(false); }
  };
  const studentsLocked = released > 0;

  const save = async () => {
    setError("");
    if (!pair) { setError("Pick the subject and class."); return; }
    if (!form.title.trim()) { setError("Give the assessment a title."); return; }
    if (!picked.size) { setError("Pick at least one student who sits this assessment."); return; }
    if (form.counts && !countsLocked) {
      if (!form.exam_id) { setError("Pick the main examination it counts towards."); return; }
      if (!weightN) { setError("The marks it counts for must be more than 0 and less than 100."); return; }
    }
    const lmsOn = !editing && lmsAvailable && form.lms?.enabled;
    const lmsWeight = Number(form.lms?.weight);
    if (lmsOn && !(lmsWeight > 0 && lmsWeight < 100)) { setError("The LMS share must be more than 0% and less than 100%."); return; }
    const body = {
      title: form.title.trim(),
      subject: pair.subject,
      class_id: pair.class_id,
      duration_minutes: Number(form.duration_minutes) || 30,
      total_marks: Number(form.total_marks) || 100,
      instructions: form.instructions,
      ...(studentsLocked ? {} : { student_ids: [...picked] }),
      ...(countsLocked ? {} : { counts_to_exam_id: form.counts ? Number(form.exam_id) : null, counts_to_weight: form.counts ? weightN : null }),
    };
    body.exam_password = form.exam_password.trim();
    body.questions_deadline = form.questions_deadline || null;
    body.question_setter_teacher_ids = form.setters;
    if (!editing) {
      body.music_paper = musicOn;
      body.art_paper = artOn;
    }
    setSaving(true);
    try {
      if (editing) {
        await API.put(`/e-assessments/${assessment.id}`, body);
        onSaved?.("Saved.");
      } else {
        const res = await API.post("/e-assessments", body);
        const failed = lmsOn ? (await applyShareToNew([{ id: res.data?.assessment_id, subject: pair.subject }], lmsWeight)).filter((x) => !x.ok) : [];
        onSaved?.(failed.length
          ? `Saved. It now waits for the admin's approval. The LMS share was not set (${failed[0].message}). Open Edit to link a course.`
          : "Saved. It now waits for the admin's approval.");
      }
    } catch (e) {
      setError(e?.response?.data?.message || "The assessment was not saved. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const title = editing ? "Edit assessment" : "New assessment";
  const desc = "For a subject and class you teach. The admin approves it before students can sit it.";

  if (loadErr) {
    return (
      <PageOverlay title={title} desc={desc} Icon={ClipboardPlus} onClose={onClose} backLabel="Back to e-assessments">
        <style>{TF_CSS}</style>
        <Panel><EmptyState Icon={AlertTriangle} title="Not loaded" hint={loadErr} /></Panel>
      </PageOverlay>
    );
  }
  if (setup && !setup.pairs.length) {
    return (
      <PageOverlay title={title} desc={desc} Icon={ClipboardPlus} onClose={onClose} backLabel="Back to e-assessments">
        <style>{TF_CSS}</style>
        <Panel>
          <EmptyState Icon={AlertTriangle} title="No subjects assigned to you yet" hint={setup.message || "Ask the admin to assign you your subjects and classes."} />
        </Panel>
      </PageOverlay>
    );
  }

  return (
    <PageOverlay title={title} desc={desc} Icon={ClipboardPlus} onClose={onClose} backLabel="Back to e-assessments">
      <style>{TF_CSS}</style>
      <div className="taf-grid">
        {error && <div className="dc-alert" role="alert"><AlertTriangle size={16} style={{ flexShrink: 0 }} /><span>{error}</span></div>}

        <Panel title="Details" Icon={ClipboardPlus}>
          <div className="taf-grid">
            <label className="dc-field">
              <span className="dc-field-label">Subject and class</span>
              <select className="dc-select" value={form.pair} onChange={(e) => set("pair", e.target.value)} disabled={!setup}>
                <option value="">{setup ? "Pick one of your subjects" : "Loading…"}</option>
                {(setup?.pairs || []).map((p) => <option key={pairKey(p)} value={pairKey(p)}>{p.subject} · {p.class_name}</option>)}
              </select>
              <span className="dc-field-hint">Only the subjects and classes the admin assigned to you.</span>
            </label>
            <label className="dc-field">
              <span className="dc-field-label">Title</span>
              <input className="dc-input" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="For example, CAT 2: Algebra" maxLength={200} />
            </label>
            <div className="taf-2">
              <label className="dc-field">
                <span className="dc-field-label">Time allowed (minutes)</span>
                <input className="dc-input" type="number" min={5} max={600} value={form.duration_minutes} onChange={(e) => set("duration_minutes", e.target.value)} />
              </label>
              <label className="dc-field">
                <span className="dc-field-label">Out of (marks)</span>
                <input className="dc-input" type="number" min={1} max={1000} value={form.total_marks} onChange={(e) => set("total_marks", e.target.value)} />
              </label>
            </div>
            <label className="dc-field">
              <span className="dc-field-label">Instructions (optional)</span>
              <textarea className="dc-input" rows={3} value={form.instructions} onChange={(e) => set("instructions", e.target.value)} />
            </label>
          </div>
        </Panel>

        <Panel title="Who sits it" Icon={Users} actions={<Badge tone={picked.size ? "success" : "warning"}>{picked.size} picked</Badge>}
          desc={studentsLocked ? "Marks were already released, so only the admin can change who sits it." : "Only the students you tick can see and sit this assessment."}>
          {!classId ? (
            <p className="dc-muted" style={{ margin: 0, fontSize: 13.5 }}>Pick the subject and class first.</p>
          ) : studentsLoading ? (
            <p className="dc-muted" role="status" style={{ margin: 0, fontSize: 13.5 }}>Loading students…</p>
          ) : !students.length ? (
            <p className="dc-muted" style={{ margin: 0, fontSize: 13.5 }}>No active students in {pair?.class_name}.</p>
          ) : (
            <>
              <div className="taf-bar">
                <label className="taf-search">
                  <Search size={15} />
                  <input className="dc-input" type="search" placeholder="Search name or admission no." aria-label="Search students" value={q} onChange={(e) => setQ(e.target.value)} />
                </label>
                <Button size="sm" disabled={studentsLocked} onClick={() => setPicked(new Set(students.map((s) => s.id)))}>Tick all</Button>
                <Button size="sm" disabled={studentsLocked} onClick={() => setPicked(new Set())}>Clear</Button>
                <span className="taf-count">{picked.size} of {students.length}</span>
              </div>
              <div className="taf-students" role="group" aria-label="Students who sit this assessment">
                {shown.map((s) => (
                  <label key={s.id} className="taf-st">
                    <input type="checkbox" checked={picked.has(s.id)} disabled={studentsLocked} onChange={() => toggle(s.id)} />
                    <span>{s.name}</span>
                    <small>{s.admissionNo || s.admission_no || ""}</small>
                  </label>
                ))}
              </div>
            </>
          )}
        </Panel>

        <Panel title="Counts towards the main exam" Icon={Scale}
          desc={countsLocked ? "The admin approved this assessment, so only the admin can change how it counts." : "Choose whether this assessment adds to a main examination's mark, and by how many marks."}>
          <div className="taf-grid">
            <label className="taf-toggle">
              <input type="checkbox" checked={form.counts} disabled={countsLocked} onChange={(e) => set("counts", e.target.checked)} />
              <span>Count this assessment towards a main examination{pair ? ` (${pair.subject})` : ""}</span>
            </label>
            {form.counts && (
              <>
                <div className="taf-2">
                  <label className="dc-field">
                    <span className="dc-field-label">Main examination</span>
                    <select className="dc-select" value={form.exam_id} disabled={countsLocked} onChange={(e) => set("exam_id", e.target.value)}>
                      <option value="">Pick an examination</option>
                      {(setup?.exams || []).map((x) => <option key={x.id} value={String(x.id)}>{[x.name, x.term, x.academic_year].filter(Boolean).join(" · ")}</option>)}
                      {editing && assessment.counts_to_exam_id && !(setup?.exams || []).some((x) => Number(x.id) === Number(assessment.counts_to_exam_id)) && (
                        <option value={String(assessment.counts_to_exam_id)}>{assessment.counts_to_exam_name || "Current examination"}</option>
                      )}
                    </select>
                  </label>
                  <label className="dc-field">
                    <span className="dc-field-label">Marks it counts for (out of 100)</span>
                    <input className="dc-input" type="number" min={1} max={99} step="0.5" value={form.weight} disabled={countsLocked} onChange={(e) => set("weight", e.target.value)} />
                  </label>
                </div>
                {example ? (
                  <>
                    <div className="taf-split" aria-label="How the subject mark is made up">
                      <div><span>This assessment</span><b>{example.cat}</b> marks</div>
                      <div><span>Exam paper</span><b>{example.paper}</b> marks</div>
                    </div>
                    <div className="taf-note"><Info size={15} /><span>
                      Example: {example.catPct}% here and {example.paperPct}% in the exam paper gives <b>{example.result}%</b> for {pair?.subject || "the subject"}.
                      A picked student who doesn&apos;t sit this assessment gets 0 for its {example.cat} marks. Students you didn&apos;t pick keep the exam paper out of 100.
                      It starts counting once the admin approves it.
                    </span></div>
                  </>
                ) : (
                  <span style={{ fontSize: 12.5, color: "var(--destructive)" }}>Type a number more than 0 and less than 100.</span>
                )}
                {!(setup?.exams || []).length && <span className="dc-field-hint">No main examination is open right now. Ask the admin to create it first.</span>}
              </>
            )}
          </div>
        </Panel>

        <Panel title="Exam access and questions" Icon={KeyRound} desc="The same settings the admin has on an assessment.">
          <div className="taf-grid">
            <label className="dc-field">
              <span className="dc-field-label">Exam password (optional)</span>
              <input className="dc-input" value={form.exam_password} onChange={(e) => set("exam_password", e.target.value)} placeholder="For example, MATHS2026" maxLength={100} autoComplete="off" />
              <span className="dc-field-hint">Students can join at the shared exam link with their username and this password, without signing in to the portal. Leave it empty to use the normal sign-in.</span>
            </label>
            <label className="dc-field">
              <span className="dc-field-label">Add-questions deadline (optional)</span>
              <input className="dc-input" type="datetime-local" value={form.questions_deadline} onChange={(e) => set("questions_deadline", e.target.value)} />
              <span className="dc-field-hint">After this time nobody can add more questions. Questions already added stay. Leave it empty for no deadline.</span>
            </label>
            <div className="dc-field">
              <span className="dc-field-label">Other teachers who may add questions (optional)</span>
              <div className="taf-setters" role="group" aria-label="Teachers who may add questions">
                {colleagues == null ? (
                  <p className="dc-muted" role="status" style={{ margin: 0, padding: "9px 12px", fontSize: 13 }}>Loading teachers…</p>
                ) : !colleagues.length ? (
                  <p className="dc-muted" style={{ margin: 0, padding: "9px 12px", fontSize: 13 }}>No other teachers found.</p>
                ) : colleagues.map((t) => (
                  <label key={t.id} className="taf-st">
                    <input type="checkbox" checked={form.setters.includes(Number(t.id))} onChange={() => toggleSetter(Number(t.id))} />
                    <span>{t.name}</span>
                    <small>{t.staffId || ""}</small>
                  </label>
                ))}
              </div>
              <span className="dc-field-hint">{form.setters.length ? `${form.setters.length} picked. ` : ""}They can open this assessment and add questions, and it shows on their E-assessments page.</span>
            </div>
            {!editing && (
              <>
                <label className="taf-toggle">
                  <input type="checkbox" checked={musicOn} onChange={(e) => set("music_paper", e.target.checked)} />
                  <span>Music paper: students can draw staves, notes and rests on essay questions</span>
                </label>
                <label className="taf-toggle">
                  <input type="checkbox" checked={artOn} onChange={(e) => set("art_paper", e.target.checked)} />
                  <span>Art &amp; Craft paper: students can draw and colour their answers</span>
                </label>
                <span className="dc-field-hint" style={{ marginTop: -8 }}>After saving you can change these, the device rules, Safe Exam Browser and exam security on the assessment&apos;s card.</span>
              </>
            )}
          </div>
        </Panel>

        {lmsAvailable && (
          <Panel title="LMS coursework (optional)" Icon={BookOpen} desc="Let part of the mark come from the students' LMS course work.">
            {editing ? (
              <LmsSharePanel key={assessment.id} eAssessmentId={assessment.id} bare showToast={(msg, type) => (type === "error" ? setError(msg) : setCoverMsg(msg))} />
            ) : (
              <LmsShareCreateFields value={form.lms} onChange={(lms) => set("lms", lms)} subject={pair?.subject || null} classId={pair?.class_id || null} yearOfStudy={null} />
            )}
          </Panel>
        )}

        {editing && (
          <Panel title="Cover page (PDF, optional)" Icon={FileText} desc="Students see it before they start this assessment.">
            <div className="taf-grid">
              <div className="taf-cover">
                {coverUrl ? (
                  <>
                    <a href={resolveFileUrl(coverUrl)} target="_blank" rel="noreferrer"><FileText size={14} />View the cover page</a>
                    <Button size="sm" variant="danger" onClick={removeCover} disabled={coverBusy}>Remove</Button>
                  </>
                ) : <span className="dc-muted">No cover page yet.</span>}
              </div>
              <input type="file" accept="application/pdf" aria-label="Upload a cover page PDF" disabled={coverBusy} onChange={(e) => { uploadCover(e.target.files?.[0]); e.target.value = ""; }} />
              {coverBusy && <span className="dc-muted" role="status" style={{ fontSize: 12.5 }}>Please wait…</span>}
              {coverMsg && <span style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>{coverMsg}</span>}
            </div>
          </Panel>
        )}

        <div className="taf-actions">
          <Button onClick={onClose} disabled={saving}>Cancel</Button>
          <Button variant="primary" Icon={Send} onClick={save} loading={saving} disabled={saving || !setup}>
            {editing ? "Save changes" : "Send for approval"}
          </Button>
        </div>
      </div>
    </PageOverlay>
  );
}
