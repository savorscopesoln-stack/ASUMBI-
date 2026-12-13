import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Users, Plus, RefreshCw, Lock, Unlock, Trash2, FileDown, FileArchive, PenSquare, ArrowUp, ArrowDown, Upload,
  MessageSquare, Send, CheckCircle2, AlertTriangle, Save, X, BookOpen, Eye,
} from "lucide-react";
import { Panel, Button, EmptyState, Toast, PageOverlay, Badge, StatusCard, useConfirm } from "../dashboard/DashboardKit";
import { MarketStyles, Field } from "../market/marketShared";
import { errText, blobError, downloadFrom, fmtDateTime, ZIP_FORMATS } from "../market/marketUtil";

/* =========================================================================
   JOINT EXAMS (update 85) — the school's teachers set ONE main exam together.
   An exam has one paper per subject. Any teacher adds questions with their answer / marking guide to any
   subject paper while the exam is open (each question shows who wrote it; only they or the person managing
   the exam change it), and leaves notes under the paper. The office, or the teacher who started the exam,
   locks it and downloads every subject paper — and, as SEPARATE documents, every marking scheme.
   API: /api/joint-exams (backend/routes/jointExams.js).
========================================================================= */

const QTYPES = [
  { key: "short", label: "Short answer" },
  { key: "structured", label: "Structured" },
  { key: "essay", label: "Essay / long answer" },
  { key: "mcq", label: "Multiple choice" },
];
const LETTERS = "ABCDEFGH".split("");
const DOC_CHOICES = [
  { key: "all", label: "Papers and marking schemes" },
  { key: "questions", label: "Question papers only" },
  { key: "scheme", label: "Marking schemes only" },
];
const thisYear = new Date().getFullYear();
const blankQuestion = () => ({ type: "short", section: "", text: "", marks: 2, guide: "", options: [], answer: "" });
const blankExam = () => ({ title: "", level: "", term: "", year: String(thisYear), instructions: "" });

export default function JointExams({ api }) {
  const [openId, setOpenId] = useState(null);
  const [toast, setToast] = useState(null);
  const notify = useCallback((msg, type = "success") => { setToast({ msg, type, id: Date.now() }); setTimeout(() => setToast(null), 4500); }, []);
  return (
    <>
      <MarketStyles />
      <style>{CSS}</style>
      {openId ? <ExamView api={api} id={openId} notify={notify} onClose={() => setOpenId(null)} /> : <ExamList api={api} notify={notify} onOpen={setOpenId} />}
      <Toast toast={toast} />
    </>
  );
}

/* ---------------- list + start ---------------- */
function ExamList({ api, notify, onOpen }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const load = useCallback(() => api.get("/joint-exams").then((r) => { setRows(r.data.exams || []); setError(""); }).catch((e) => setError(errText(e))), [api]);
  useEffect(() => { load(); }, [load]);
  if (error) return <StatusCard error title="Joint exams unavailable" message={error}><Button Icon={RefreshCw} onClick={load}>Try again</Button></StatusCard>;
  if (!rows) return <StatusCard loading message="Loading joint exams…" />;
  return (
    <>
      {starting && <StartForm api={api} notify={notify} onCancel={() => setStarting(false)} onDone={(id) => { setStarting(false); onOpen(id); }} />}
      <Panel title="Joint exams" Icon={Users} data-guide="jx-list"
        desc="One main exam set by the teachers together: a paper per subject, every question with its marking guide. Download all the papers, with the marking schemes as separate documents."
        actions={<>{!starting && <Button variant="primary" Icon={Plus} onClick={() => setStarting(true)} data-guide="jx-start">Start a joint exam</Button>}<Button Icon={RefreshCw} onClick={load}>Refresh</Button></>}>
        {!rows.length ? (
          <EmptyState Icon={Users} title="No joint exams yet" hint="Start one (for example “End of Term 1 — Grade 9”), add the subjects, and every teacher can add their questions." />
        ) : (
          <div className="mk-grid">
            {rows.map((e) => (
              <button type="button" className="mk-card" key={e.id} onClick={() => onOpen(e.id)}>
                <span className="mk-row">{e.status === "locked" ? <Badge tone="success">Locked — ready to print</Badge> : <Badge tone="warning">Open</Badge>}{e.canManage && <Badge tone="info">You manage it</Badge>}</span>
                <span className="mk-card-title">{e.title}</span>
                <span className="mk-card-meta">{e.level && <span>{e.level}</span>}{e.term && <span>Term {e.term}</span>}{e.year && <span>{e.year}</span>}</span>
                <span className="mk-card-foot"><span className="mk-muted" style={{ fontSize: 12.5 }}>{e.papers} subject{e.papers === 1 ? "" : "s"} · {e.questions} question{e.questions === 1 ? "" : "s"}</span><span className="mk-muted" style={{ fontSize: 12 }}>{fmtDateTime(e.updatedAt)}</span></span>
              </button>
            ))}
          </div>
        )}
      </Panel>
    </>
  );
}

function SubjectPicker({ subjects, chosen, setChosen, have = [] }) {
  const [other, setOther] = useState("");
  const taken = new Set(have.map((s) => s.toLowerCase()));
  const avail = subjects.filter((s) => !taken.has(s.name.toLowerCase()));
  const isOn = (name) => chosen.some((c) => c.name.toLowerCase() === name.toLowerCase());
  const flip = (s) => setChosen((c) => (isOn(s.name) ? c.filter((x) => x.name.toLowerCase() !== s.name.toLowerCase()) : [...c, { name: s.name, subjectId: s.id || null }]));
  const addOther = () => { const n = other.trim(); if (n.length >= 2 && !isOn(n) && !taken.has(n.toLowerCase())) setChosen((c) => [...c, { name: n, subjectId: null }]); setOther(""); };
  const extra = chosen.filter((c) => !avail.some((s) => s.name.toLowerCase() === c.name.toLowerCase()));
  return (
    <div className="jx-subjects" data-guide="jx-subjects">
      <div className="mk-row" style={{ marginBottom: 6 }}>
        <Button size="sm" onClick={() => setChosen((c) => [...c, ...avail.filter((s) => !isOn(s.name)).map((s) => ({ name: s.name, subjectId: s.id }))])} disabled={!avail.length}>Every subject</Button>
        <Button size="sm" variant="ghost" onClick={() => setChosen([])} disabled={!chosen.length}>Clear</Button>
        <span className="mk-muted" style={{ fontSize: 12.5 }}>{chosen.length} chosen</span>
      </div>
      <div className="jx-chips">
        {avail.map((s) => <label key={s.id || s.name} className="jx-chip" data-on={String(isOn(s.name))}><input type="checkbox" checked={isOn(s.name)} onChange={() => flip(s)} /> {s.name}</label>)}
        {extra.map((s) => <label key={s.name} className="jx-chip" data-on="true"><input type="checkbox" checked onChange={() => flip(s)} /> {s.name}</label>)}
        {!avail.length && !extra.length && <span className="mk-muted" style={{ fontSize: 13 }}>Every school subject is already in this exam. Type another below.</span>}
      </div>
      <div className="mk-row" style={{ marginTop: 8 }}>
        <input className="dc-input" style={{ maxWidth: 260 }} placeholder="Another subject (e.g. Agriculture P2)" value={other} maxLength={80} onChange={(e) => setOther(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addOther(); } }} />
        <Button size="sm" Icon={Plus} onClick={addOther} disabled={other.trim().length < 2}>Add</Button>
      </div>
    </div>
  );
}

function useSubjects(api) {
  const [subjects, setSubjects] = useState([]);
  useEffect(() => { api.get("/joint-exams/subjects").then((r) => setSubjects(r.data.subjects || [])).catch(() => setSubjects([])); }, [api]);
  return subjects;
}

function ExamFields({ v, set }) {
  return (
    <div className="jx-form">
      <Field label="Exam name" full><input className="dc-input" value={v.title} maxLength={160} placeholder="e.g. End of Term 1 2027 — Grade 9" onChange={(e) => set({ ...v, title: e.target.value })} /></Field>
      <Field label="Class / level"><input className="dc-input" value={v.level} maxLength={60} placeholder="e.g. Grade 9, Form 4" onChange={(e) => set({ ...v, level: e.target.value })} /></Field>
      <Field label="Term">
        <select className="dc-select" value={v.term} onChange={(e) => set({ ...v, term: e.target.value })}>
          <option value="">—</option>{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((t) => <option key={t} value={t}>Term {t}</option>)}
        </select>
      </Field>
      <Field label="Year"><input className="dc-input" type="number" min={2000} max={2100} value={v.year} onChange={(e) => set({ ...v, year: e.target.value })} /></Field>
      <Field label="Instructions for every paper" hint="A subject paper can have its own instructions instead." full>
        <textarea className="dc-input dc-textarea" style={{ minHeight: 60 }} maxLength={2000} value={v.instructions} placeholder="e.g. Answer ALL questions in the spaces provided." onChange={(e) => set({ ...v, instructions: e.target.value })} />
      </Field>
    </div>
  );
}

function StartForm({ api, notify, onCancel, onDone }) {
  const subjects = useSubjects(api);
  const [v, setV] = useState(blankExam);
  const [chosen, setChosen] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function create() {
    setBusy(true); setError("");
    try {
      const r = await api.post("/joint-exams", { ...v, term: v.term || null, year: v.year || null, subjects: chosen });
      notify("Joint exam started. Every teacher can now add questions to the subject papers.");
      onDone(r.data.id);
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }
  return (
    <Panel title="Start a joint exam" Icon={Plus} style={{ marginBottom: 14 }} desc="Name the exam and choose the subjects. Teachers add the questions; you can add more subjects later.">
      {error && <div className="dc-alert" role="alert">{error}</div>}
      <ExamFields v={v} set={setV} />
      <strong style={{ display: "block", margin: "10px 0 6px", fontSize: 13.5 }}>Subject papers</strong>
      <SubjectPicker subjects={subjects} chosen={chosen} setChosen={setChosen} />
      <div className="mk-row" style={{ marginTop: 12 }}>
        <Button variant="primary" Icon={CheckCircle2} loading={busy} disabled={v.title.trim().length < 3} onClick={create}>Start the exam</Button>
        <Button Icon={X} onClick={onCancel}>Cancel</Button>
      </div>
    </Panel>
  );
}

/* ---------------- one exam ---------------- */
function ExamView({ api, id, notify, onClose }) {
  const askConfirm = useConfirm();
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  const [paperId, setPaperId] = useState(null);
  const [busy, setBusy] = useState("");
  const [fmt, setFmt] = useState("pdf");
  const [docs, setDocs] = useState("all");
  const [editDetails, setEditDetails] = useState(null);
  const [adding, setAdding] = useState(null); // chosen subjects while adding papers
  const editingRef = useRef(false);
  const subjects = useSubjects(api);
  const load = useCallback(() => api.get(`/joint-exams/${id}`).then((r) => { setD(r.data); setError(""); }).catch((e) => setError(errText(e))), [api, id]);
  useEffect(() => { load(); }, [load]);
  // Teachers work at the same time: pick up their questions every 30 seconds (not while you are typing).
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden && !editingRef.current) load(); }, 30000);
    return () => clearInterval(t);
  }, [load]);

  if (error && !d) return <PageOverlay title="Joint exam" onClose={onClose}><EmptyState Icon={AlertTriangle} title="Not available" hint={error} /></PageOverlay>;
  if (!d) return <PageOverlay title="Joint exam" onClose={onClose}><StatusCard loading message="Loading…" /></PageOverlay>;
  const ex = d.exam;
  const open = ex.status !== "locked";
  const paper = d.papers.find((p) => p.id === paperId) || d.papers[0] || null;
  const totals = d.papers.reduce((s, p) => ({ q: s.q + p.progress.questions, m: s.m + p.progress.marks }), { q: 0, m: 0 });

  async function act(key, fn, ok) {
    setBusy(key);
    try { await fn(); if (ok) notify(ok); await load(); } catch (e) { notify(errText(e), "error"); } finally { setBusy(""); }
  }
  async function lock(locked) {
    if (locked && d.problems.length && !(await askConfirm(`Some papers are not finished (${d.problems.length} thing${d.problems.length === 1 ? "" : "s"} to fix). Lock anyway?`, { confirmLabel: "Lock it" }))) return;
    act("lock", () => api.post(`/joint-exams/${id}/status`, { status: locked ? "locked" : "open" }), locked ? "Locked. Nobody can change questions now; download the papers and marking schemes." : "Unlocked. Teachers can change questions again.");
  }
  async function remove() {
    if (!(await askConfirm(`Delete "${ex.title}" with every paper, question and note? This cannot be undone.`, { confirmLabel: "Delete exam", danger: true }))) return;
    setBusy("del");
    try { await api.delete(`/joint-exams/${id}`); notify("Exam deleted."); onClose(); } catch (e) { notify(errText(e), "error"); setBusy(""); }
  }
  async function downloadAll() {
    setBusy("zip");
    try { await downloadFrom(api, `/joint-exams/${id}/download?format=${fmt}&docs=${docs}`, `${ex.title}.zip`); notify("Downloaded: the question papers and the marking schemes are in separate folders."); }
    catch (e) { notify(await blobError(e), "error"); } finally { setBusy(""); }
  }

  return (
    <PageOverlay title={ex.title} Icon={Users} onClose={onClose} backLabel="Back to joint exams"
      desc={<span className="mk-row">{open ? <Badge tone="warning">Open — teachers are adding questions</Badge> : <Badge tone="success">Locked{ex.lockedBy ? ` by ${ex.lockedBy}` : ""}</Badge>}
        <span>{[ex.level, ex.term ? `Term ${ex.term}` : "", ex.year].filter(Boolean).join(" · ")}</span><span>{d.papers.length} subjects · {totals.q} questions</span>{ex.createdBy && <span className="mk-muted">Started by {ex.createdBy}</span>}</span>}
      actions={<>
        <Button Icon={RefreshCw} onClick={load}>Refresh</Button>
        {ex.canManage && open && <Button Icon={PenSquare} onClick={() => setEditDetails({ title: ex.title, level: ex.level, term: ex.term ? String(ex.term) : "", year: ex.year ? String(ex.year) : "", instructions: ex.instructions })}>Edit details</Button>}
        {ex.canManage && (open ? <Button Icon={Lock} loading={busy === "lock"} onClick={() => lock(true)} data-guide="jx-lock">Lock for printing</Button>
          : <Button Icon={Unlock} loading={busy === "lock"} onClick={() => lock(false)}>Unlock</Button>)}
        {ex.canManage && <Button variant="ghost" Icon={Trash2} aria-label="Delete exam" loading={busy === "del"} onClick={remove} />}
      </>}>
      {!open && <div className="mk-note" data-tone="ok"><CheckCircle2 size={14} style={{ verticalAlign: -2 }} /> Locked for printing. Questions cannot change until it is unlocked.</div>}
      {open && !ex.canManage && <div className="mk-note">Add your questions to your subject paper. Only you (or {ex.createdBy || "the person managing the exam"} and the office) can change the questions you write. Use the notes under a paper to suggest changes to someone else's question.</div>}
      {!!d.problems.length && (
        <div className="mk-note" data-tone="warn"><strong>Still to do</strong>
          <ul className="jx-problems">{d.problems.slice(0, 12).map((p) => <li key={p}>{p}</li>)}{d.problems.length > 12 && <li>…and {d.problems.length - 12} more</li>}</ul>
        </div>
      )}

      {editDetails && (
        <Panel title="Exam details" Icon={PenSquare} style={{ marginBottom: 14 }}>
          <ExamFields v={editDetails} set={setEditDetails} />
          <div className="mk-row" style={{ marginTop: 10 }}>
            <Button variant="primary" Icon={Save} loading={busy === "details"} onClick={() => act("details", async () => { await api.put(`/joint-exams/${id}`, { ...editDetails, term: editDetails.term || null, year: editDetails.year || null }); setEditDetails(null); }, "Details saved.")}>Save details</Button>
            <Button Icon={X} onClick={() => setEditDetails(null)}>Cancel</Button>
          </div>
        </Panel>
      )}

      <Panel title="Download the whole exam" Icon={FileArchive} style={{ marginBottom: 14 }} data-guide="jx-download"
        desc="One ZIP: “Question papers” has one document per subject; “Marking schemes” has each subject's answers and marking guide as a separate document.">
        <div className="mk-row">
          <select className="dc-select" aria-label="File type" style={{ width: "auto" }} value={fmt} onChange={(e) => setFmt(e.target.value)}>{ZIP_FORMATS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}</select>
          <select className="dc-select" aria-label="What to download" style={{ width: "auto" }} value={docs} onChange={(e) => setDocs(e.target.value)}>{DOC_CHOICES.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}</select>
          <Button variant="primary" Icon={FileArchive} loading={busy === "zip"} disabled={!totals.q} onClick={downloadAll}>Download all subjects (ZIP)</Button>
        </div>
      </Panel>

      <div className="jx-layout">
        <div>
          <strong className="jx-side-title">Subject papers</strong>
          <div className="jx-papers" role="list">
            {d.papers.map((p) => (
              <button type="button" role="listitem" key={p.id} className="jx-paper" data-on={String(paper && paper.id === p.id)} onClick={() => setPaperId(p.id)}>
                <span className="jx-paper-name">{p.subject}{p.status === "ready" && <CheckCircle2 size={14} className="jx-ok" aria-label="Ready" />}</span>
                <span className="jx-paper-meta">{p.progress.questions} q · {p.progress.marks} marks{p.progress.missingScheme ? ` · ${p.progress.missingScheme} without answer` : ""}</span>
              </button>
            ))}
            {!d.papers.length && <span className="mk-muted" style={{ fontSize: 13 }}>No subject papers yet.</span>}
          </div>
          {open && (adding ? (
            <div style={{ marginTop: 10 }}>
              <SubjectPicker subjects={subjects} chosen={adding} setChosen={setAdding} have={d.papers.map((p) => p.subject)} />
              <div className="mk-row" style={{ marginTop: 8 }}>
                <Button size="sm" variant="primary" Icon={Plus} loading={busy === "papers"} disabled={!adding.length} onClick={() => act("papers", async () => { await api.post(`/joint-exams/${id}/papers`, { subjects: adding }); setAdding(null); }, "Subject papers added.")}>Add {adding.length || ""} paper{adding.length === 1 ? "" : "s"}</Button>
                <Button size="sm" Icon={X} onClick={() => setAdding(null)}>Cancel</Button>
              </div>
            </div>
          ) : <Button size="sm" Icon={Plus} style={{ marginTop: 10 }} onClick={() => setAdding([])} data-guide="jx-add-papers">Add subject papers</Button>)}
        </div>
        <div>
          {paper ? <PaperView key={paper.id} api={api} exam={ex} paper={paper} open={open} reload={load} notify={notify} editingRef={editingRef} />
            : <EmptyState Icon={BookOpen} title="Add the subjects" hint="Each subject gets its own paper and marking scheme." />}
        </div>
      </div>
    </PageOverlay>
  );
}

/* ---------------- one subject paper ---------------- */
function PaperView({ api, exam, paper, open, reload, notify, editingRef }) {
  const askConfirm = useConfirm();
  const base = `/joint-exams/${exam.id}/papers/${paper.id}`;
  const [editing, setEditingState] = useState(null); // null | "new" | question id
  const [settings, setSettings] = useState(null);
  const [answers, setAnswers] = useState(true);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState("");
  const fileRef = useRef(null);
  const setEditing = (v) => { editingRef.current = v !== null; setEditingState(v); };

  async function act(key, fn, ok) {
    setBusy(key);
    try { await fn(); if (ok) notify(ok); await reload(); return true; } catch (e) { notify(errText(e), "error"); return false; } finally { setBusy(""); }
  }
  async function dl(doc, format) {
    setBusy(`${doc}${format}`);
    try { await downloadFrom(api, `${base}/download?doc=${doc}&format=${format}`, `${paper.subject}${doc === "scheme" ? " - marking scheme" : ""}.${format}`); } catch (e) { notify(await blobError(e), "error"); } finally { setBusy(""); }
  }
  async function saveQuestion(q) {
    const ok = await act("q", () => (editing === "new" ? api.post(`${base}/questions`, q) : api.put(`${base}/questions/${editing}`, q)), editing === "new" ? "Question added." : "Question saved.");
    if (ok) setEditing(null);
  }
  async function removeQuestion(q, n) {
    if (!(await askConfirm(`Remove question ${n}${q.author ? ` (by ${q.author})` : ""}?`, { confirmLabel: "Remove", danger: true }))) return;
    act(`del${q.id}`, () => api.delete(`${base}/questions/${q.id}`), "Question removed.");
  }
  async function importDocx(file) {
    if (!file) return;
    const fd = new FormData(); fd.append("file", file);
    await act("import", async () => { const r = await api.post(`${base}/import`, fd, { headers: { "Content-Type": "multipart/form-data" } }); notify(`Imported ${r.data.added} question(s). Check each one, especially the answers and marks.`); });
    if (fileRef.current) fileRef.current.value = "";
  }
  const g = paper.progress;
  return (
    <Panel title={paper.subject} Icon={BookOpen}
      desc={<span className="mk-row"><span>{g.questions} questions · {g.marks} marks</span>{paper.durationMin && <span>{paper.durationMin} min</span>}{g.contributors.length > 0 && <span className="mk-muted">By {g.contributors.join(", ")}</span>}{paper.status === "ready" ? <Badge tone="success">Ready</Badge> : <Badge tone="neutral">Drafting</Badge>}</span>}
      actions={open && <Button size="sm" Icon={PenSquare} onClick={() => setSettings(settings ? null : { durationMin: paper.durationMin || "", instructions: paper.instructions || "", status: paper.status })}>Paper settings</Button>}>
      <div className="jx-dl" data-guide="jx-paper-download">
        <span className="mk-muted" style={{ fontSize: 12.5 }}>Download this subject:</span>
        <Button size="sm" Icon={FileDown} loading={busy === "questionspdf"} disabled={!g.questions} onClick={() => dl("questions", "pdf")}>Questions (PDF)</Button>
        <Button size="sm" Icon={FileDown} loading={busy === "questionsdocx"} disabled={!g.questions} onClick={() => dl("questions", "docx")}>Questions (Word)</Button>
        <Button size="sm" Icon={FileDown} loading={busy === "schemepdf"} disabled={!g.questions} onClick={() => dl("scheme", "pdf")}>Marking scheme (PDF)</Button>
        <Button size="sm" Icon={FileDown} loading={busy === "schemedocx"} disabled={!g.questions} onClick={() => dl("scheme", "docx")}>Marking scheme (Word)</Button>
      </div>

      {settings && (
        <div className="jx-box">
          <div className="jx-form">
            <Field label="Time allowed (minutes)"><input className="dc-input" type="number" min={5} max={600} value={settings.durationMin} onChange={(e) => setSettings({ ...settings, durationMin: e.target.value })} /></Field>
            <Field label="Paper status">
              <select className="dc-select" value={settings.status} onChange={(e) => setSettings({ ...settings, status: e.target.value })}><option value="drafting">Drafting</option><option value="ready">Ready — the questions are final</option></select>
            </Field>
            <Field label="Instructions for this paper" hint="Leave empty to use the exam's instructions." full><textarea className="dc-input dc-textarea" style={{ minHeight: 56 }} maxLength={2000} value={settings.instructions} onChange={(e) => setSettings({ ...settings, instructions: e.target.value })} /></Field>
          </div>
          <div className="mk-row" style={{ marginTop: 8 }}>
            <Button size="sm" variant="primary" Icon={Save} loading={busy === "settings"} onClick={async () => { if (await act("settings", () => api.put(base, settings), "Paper settings saved.")) setSettings(null); }}>Save paper settings</Button>
            <Button size="sm" Icon={X} onClick={() => setSettings(null)}>Cancel</Button>
          </div>
        </div>
      )}

      <div className="mk-spread" style={{ margin: "12px 0 8px" }}>
        <label className="mk-row" style={{ fontSize: 13 }}><input type="checkbox" checked={answers} onChange={(e) => setAnswers(e.target.checked)} /> <Eye size={14} /> Show answers and marking guides</label>
        {open && (
          <span className="mk-row">
            <Button size="sm" variant="primary" Icon={Plus} disabled={editing !== null} onClick={() => setEditing("new")} data-guide="jx-add-question">Add a question</Button>
            <Button size="sm" Icon={Upload} loading={busy === "import"} onClick={() => fileRef.current && fileRef.current.click()} data-guide="jx-import">Import from Word</Button>
            <input ref={fileRef} type="file" accept=".docx" hidden onChange={(e) => importDocx(e.target.files && e.target.files[0])} />
          </span>
        )}
      </div>
      {open && <p className="mk-muted" style={{ fontSize: 12.5, marginTop: 0 }}>Word layout: Q1. question text (2 marks), then A) B) C) for choices and “Answer: B”, or “Marking guide:” with the expected answer. A school marketplace paper can also be added from Marketplace → Our library.</p>}

      {!paper.questions.length && editing !== "new" && <EmptyState Icon={PenSquare} title="No questions yet" hint={open ? "Press “Add a question” or import them from Word." : "This paper had no questions when the exam was locked."} />}
      {paper.questions.map((q, i) => (editing === q.id
        ? <QuestionForm key={q.id} initial={q} n={i + 1} busy={busy === "q"} onSave={saveQuestion} onCancel={() => setEditing(null)} />
        : (
          <div className="mk-q" key={q.id}>
            <div className="mk-q-head">
              <span>{q.section ? `${q.section} · ` : ""}Question {i + 1} <span className="mk-muted" style={{ fontWeight: 400 }}>· {QTYPES.find((t) => t.key === q.type)?.label}{q.author ? ` · by ${q.author}` : ""}{q.source === "marketplace" ? " · from the marketplace" : q.source === "word" ? " · from Word" : ""}</span></span>
              <span className="mk-row">
                <span className="mk-muted">({q.marks} mark{q.marks === 1 ? "" : "s"})</span>
                {q.canEdit && editing === null && <>
                  <Button size="sm" variant="ghost" Icon={ArrowUp} aria-label="Move up" disabled={i === 0} onClick={() => act(`mv${q.id}`, () => api.post(`${base}/questions/${q.id}/move`, { dir: "up" }))} />
                  <Button size="sm" variant="ghost" Icon={ArrowDown} aria-label="Move down" disabled={i === paper.questions.length - 1} onClick={() => act(`mv${q.id}`, () => api.post(`${base}/questions/${q.id}/move`, { dir: "down" }))} />
                  <Button size="sm" variant="ghost" Icon={PenSquare} aria-label="Edit question" onClick={() => setEditing(q.id)} />
                  <Button size="sm" variant="ghost" Icon={Trash2} aria-label="Remove question" loading={busy === `del${q.id}`} onClick={() => removeQuestion(q, i + 1)} />
                </>}
              </span>
            </div>
            <div className="mk-q-text">{q.text}</div>
            {q.type === "mcq" && <ul className="mk-opts">{(q.options || []).map((o) => <li key={o.label} className={answers && q.answer === o.label ? "mk-opt-ok" : ""}>{o.label}. {o.text}{answers && q.answer === o.label ? "  ✓" : ""}</li>)}</ul>}
            {answers && (q.guide ? <div className="mk-note" style={{ marginTop: 8, marginBottom: 0 }}><strong>Marking guide:</strong> <span style={{ whiteSpace: "pre-wrap" }}>{q.guide}</span></div>
              : (q.type !== "mcq" || !q.answer) && <div className="mk-note" data-tone="warn" style={{ marginTop: 8, marginBottom: 0 }}>No answer or marking guide yet.</div>)}
          </div>
        )))}
      {editing === "new" && <QuestionForm initial={blankQuestion()} n={paper.questions.length + 1} busy={busy === "q"} onSave={saveQuestion} onCancel={() => setEditing(null)} />}

      <div className="jx-notes" data-guide="jx-notes">
        <strong className="mk-row" style={{ fontSize: 13.5 }}><MessageSquare size={15} /> Notes for the {paper.subject} teachers</strong>
        {!paper.notes.length && <p className="mk-muted" style={{ fontSize: 12.5, margin: "6px 0" }}>Agree who sets which section, or suggest a change to a question.</p>}
        {paper.notes.map((n) => <div className="jx-note" key={n.id}><span className="jx-note-who">{n.author}{n.mine ? " (you)" : ""}</span><span className="mk-muted" style={{ fontSize: 11.5 }}>{fmtDateTime(n.at)}</span><div style={{ whiteSpace: "pre-wrap" }}>{n.body}</div></div>)}
        <div className="mk-row" style={{ marginTop: 8, alignItems: "flex-start" }}>
          <textarea className="dc-input dc-textarea" style={{ minHeight: 44, flex: 1 }} maxLength={1000} placeholder="Write a note…" value={note} onChange={(e) => setNote(e.target.value)} />
          <Button size="sm" Icon={Send} loading={busy === "note"} disabled={!note.trim()} onClick={async () => { if (await act("note", () => api.post(`${base}/notes`, { body: note }))) setNote(""); }}>Post note</Button>
        </div>
      </div>
    </Panel>
  );
}

function QuestionForm({ initial, n, busy, onSave, onCancel }) {
  const [q, setQ] = useState(() => ({ ...blankQuestion(), ...initial, options: initial.options && initial.options.length ? initial.options.map((o) => ({ text: o.text })) : [] }));
  const setType = (type) => setQ((p) => ({ ...p, type, options: type === "mcq" ? (p.options.length ? p.options : [{ text: "" }, { text: "" }, { text: "" }, { text: "" }]) : [], answer: type === "mcq" ? p.answer : "" }));
  const setOpt = (k, text) => setQ((p) => ({ ...p, options: p.options.map((o, i) => (i === k ? { text } : o)) }));
  const save = () => onSave({ type: q.type, section: q.section, text: q.text, marks: Number(q.marks) || 1, guide: q.guide, options: q.type === "mcq" ? q.options : undefined, answer: q.type === "mcq" ? q.answer : undefined });
  return (
    <div className="jx-box jx-qform">
      <strong style={{ fontSize: 13.5 }}>{initial.id ? `Edit question ${n}` : `New question ${n}`}</strong>
      <div className="jx-form" style={{ marginTop: 8 }}>
        <Field label="Type"><select className="dc-select" value={q.type} onChange={(e) => setType(e.target.value)}>{QTYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select></Field>
        <Field label="Marks"><input className="dc-input" type="number" min={1} max={100} value={q.marks} onChange={(e) => setQ({ ...q, marks: e.target.value })} /></Field>
        <Field label="Section (optional)"><input className="dc-input" maxLength={60} placeholder="e.g. Section A" value={q.section} onChange={(e) => setQ({ ...q, section: e.target.value })} /></Field>
        <Field label="Question" full><textarea className="dc-input dc-textarea" style={{ minHeight: 80 }} maxLength={6000} value={q.text} onChange={(e) => setQ({ ...q, text: e.target.value })} /></Field>
      </div>
      {q.type === "mcq" && (
        <div className="jx-opts">
          {q.options.map((o, k) => (
            <div className="mk-row" key={k} style={{ flexWrap: "nowrap" }}>
              <label className="mk-row" style={{ fontSize: 13, flexWrap: "nowrap" }} title="Correct answer"><input type="radio" name={`ans-${initial.id || "new"}`} checked={q.answer === LETTERS[k]} onChange={() => setQ({ ...q, answer: LETTERS[k] })} /> {LETTERS[k]}.</label>
              <input className="dc-input" value={o.text} maxLength={600} placeholder={`Choice ${LETTERS[k]}`} onChange={(e) => setOpt(k, e.target.value)} />
              {q.options.length > 2 && <Button size="sm" variant="ghost" Icon={X} aria-label={`Remove choice ${LETTERS[k]}`} onClick={() => setQ({ ...q, options: q.options.filter((_, i) => i !== k), answer: "" })} />}
            </div>
          ))}
          {q.options.length < 8 && <Button size="sm" Icon={Plus} onClick={() => setQ({ ...q, options: [...q.options, { text: "" }] })}>Add a choice</Button>}
          <span className="mk-muted" style={{ fontSize: 12.5 }}>Tick the correct answer.</span>
        </div>
      )}
      <Field label={q.type === "mcq" ? "Explanation for the marking scheme (optional)" : "Marking guide / expected answer"} full>
        <textarea className="dc-input dc-textarea" style={{ minHeight: 64 }} maxLength={6000} value={q.guide} placeholder="What earns the marks, e.g. any two points × 1 mark." onChange={(e) => setQ({ ...q, guide: e.target.value })} />
      </Field>
      <div className="mk-row" style={{ marginTop: 8 }}>
        <Button size="sm" variant="primary" Icon={Save} loading={busy} disabled={!q.text.trim()} onClick={save}>{initial.id ? "Save question" : "Add question"}</Button>
        <Button size="sm" Icon={X} onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}

const CSS = `
.jx-form { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px 12px; }
.jx-form .is-full { grid-column: 1 / -1; }
@media (max-width: 760px) { .jx-form { grid-template-columns: minmax(0, 1fr); } }
.jx-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.jx-chip { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border: 1px solid var(--border); border-radius: 999px; font-size: 13px; cursor: pointer; }
.jx-chip[data-on="true"] { border-color: var(--accent-2); background: var(--primary-tint, rgba(139,30,45,.07)); font-weight: 600; }
.jx-chip input { accent-color: var(--accent-2); }
.jx-layout { display: grid; grid-template-columns: minmax(200px, 260px) minmax(0, 1fr); gap: 16px; align-items: start; }
@media (max-width: 900px) { .jx-layout { grid-template-columns: minmax(0, 1fr); } }
.jx-side-title { display: block; font-size: 13.5px; margin-bottom: 8px; }
.jx-papers { display: grid; gap: 6px; }
.jx-paper { display: grid; gap: 2px; text-align: left; padding: 9px 11px; border: 1px solid var(--border); border-radius: var(--radius-sm, 8px); background: var(--surface, transparent); color: var(--text); font: inherit; cursor: pointer; }
.jx-paper:hover { border-color: var(--border-strong); }
.jx-paper[data-on="true"] { border-color: var(--accent-2); box-shadow: inset 3px 0 0 var(--accent-2); }
.jx-paper-name { display: flex; align-items: center; gap: 6px; font-weight: 700; font-size: 13.5px; }
.jx-paper-meta { font-size: 12px; color: var(--text-muted); }
.jx-ok { color: var(--success, #15803d); }
.jx-dl { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding-bottom: 10px; border-bottom: 1px solid var(--border); }
.jx-box { border: 1px dashed var(--border-strong, var(--border)); border-radius: var(--radius-sm, 8px); padding: 12px; margin: 10px 0; }
.jx-opts { display: grid; gap: 6px; margin: 8px 0; }
.jx-problems { margin: 6px 0 0; padding-left: 18px; }
.jx-notes { margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--border); }
.jx-note { padding: 8px 10px; border-radius: var(--radius-sm, 8px); background: var(--surface-2, rgba(0,0,0,.03)); margin-top: 6px; font-size: 13.5px; display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; }
.jx-note > div { grid-column: 1 / -1; }
.jx-note-who { font-weight: 700; font-size: 12.5px; }
`;
