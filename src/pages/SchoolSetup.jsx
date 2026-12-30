import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, Layers, BookOpen, UserRound, GraduationCap, CheckCircle2, Circle, LogOut, Plus, Trash2, Copy as CopyIcon, ArrowRight, ArrowLeft, PartyPopper, ClipboardList } from "lucide-react";
import API, { clearApiCache } from "../api";
import { Screen, Panel, Button, Badge, StatusCard, ProgressBar } from "../components/dashboard/DashboardKit";
import AssessmentModePicker from "../components/AssessmentModePicker";
import { ASSESSMENT_MODE_INFO, effectiveAssessmentMode } from "../utils/assessmentMode";
import { ensureThemeTokens } from "../utils/themeTokens";
import { signOut } from "../utils/signOut";
import { suggestedClasses, suggestedSubjects, typeLabel, yearFromClass } from "../config/setupSuggestions";
import SetupExcelImport from "../components/setup/SetupExcelImport";

/* =========================================================================
   SCHOOL SETUP (update 58) — /school-setup
   A NEW school's admin (opened online, or a shared school Finance made) fills in what the school needs
   before the admin pages open: school details, classes, subjects, one teacher and one learner.
   App.jsx sends the admin here while user.setupRequired is true; the API is /api/school-setup.
   Existing schools never see it.
========================================================================= */
const STEPS = [
  { key: "details", title: "School details", Icon: Building2, hint: "Name, phone and where the school is." },
  { key: "classes", title: "Classes", Icon: Layers, hint: "The classes or levels you teach." },
  { key: "subjects", title: "Subjects", Icon: BookOpen, hint: "The subjects your learners take." },
  { key: "assessmentMode", title: "How exams are run", Icon: ClipboardList, hint: "Online, pen and paper, or a blend." },
  { key: "teacher", title: "First teacher", Icon: UserRound, hint: "At least one teacher." },
  { key: "learner", title: "First learner", Icon: GraduationCap, hint: "At least one learner." },
];
const errText = (e, fb = "Could not save. Try again.") => e?.response?.data?.message || (e?.message && !/status code/i.test(e.message) ? e.message : fb);
const readUser = () => { try { return JSON.parse(localStorage.getItem("user") || "{}"); } catch { return {}; } };

function Field({ label, hint, children, wide }) {
  return (
    <label className="dc-field" style={{ gridColumn: wide ? "1 / -1" : undefined }}>
      <span className="dc-field-label">{label}</span>
      {children}
      {hint && <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{hint}</span>}
    </label>
  );
}
const grid = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 };

function Chips({ items, picked, onToggle, have }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {items.map((n) => {
        const already = have.has(n.toLowerCase());
        const on = already || picked.includes(n);
        return (
          <button key={n} type="button" disabled={already} onClick={() => onToggle(n)} aria-pressed={on}
            style={{ padding: "6px 12px", borderRadius: 999, fontSize: 13, cursor: already ? "default" : "pointer",
              border: `1px solid ${on ? "var(--primary, #2563eb)" : "var(--border)"}`, background: on ? "var(--primary-soft, rgba(37,99,235,.12))" : "var(--surface, transparent)",
              color: on ? "var(--primary, #2563eb)" : "var(--text-secondary)", opacity: already ? 0.7 : 1 }}>
            {on ? "✓ " : "+ "}{n}
          </button>
        );
      })}
    </div>
  );
}

function Credentials({ who, cred }) {
  const [copied, setCopied] = useState(false);
  const text = `Doravo sign-in for ${who}\nUsername: ${cred.username}\nPassword: ${cred.password}\nThey choose their own password at the first sign-in.`;
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* not allowed */ } };
  return (
    <div className="dc-alert" data-tone="success" role="status" style={{ marginTop: 12, display: "block" }}>
      <strong>Give {who} these details now.</strong> The password is shown only once.
      <div style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", margin: "8px 0", lineHeight: 1.7 }}>
        Username: <b data-testid="cred-username">{cred.username}</b><br />Password: <b data-testid="cred-password">{cred.password}</b>
      </div>
      <Button size="sm" Icon={CopyIcon} onClick={copy}>{copied ? "Copied" : "Copy"}</Button>
    </div>
  );
}

export default function SchoolSetup() {
  ensureThemeTokens();
  const navigate = useNavigate();
  const [st, setSt] = useState(null);
  const [loadErr, setLoadErr] = useState("");
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [details, setDetails] = useState({ schoolName: "", shortName: "", motto: "", phone: "", email: "", address: "", website: "" });
  const [pickClasses, setPickClasses] = useState([]);
  const [pickSubjects, setPickSubjects] = useState([]);
  const [typed, setTyped] = useState("");
  const [teacher, setTeacher] = useState({ name: "", staffId: "", phone: "", email: "", subjectId: "", classIds: [] });
  const [learner, setLearner] = useState({ name: "", admissionNo: "", classId: "", gender: "", yearOfStudy: "" });
  const [assessmentMode, setAssessmentMode] = useState("");
  const [cred, setCred] = useState(null);

  const load = useCallback(async (moveOn = false) => {
    try {
      const r = await API.get("/school-setup/status", { params: { t: Date.now() } });
      setSt(r.data);
      setLoadErr("");
      if (moveOn === "first") {
        const d = r.data.details || {};
        setDetails((x) => ({ ...x, ...Object.fromEntries(Object.keys(x).map((k) => [k, d[k] || x[k]])) }));
        setAssessmentMode(r.data.assessmentMode?.stored || "");
        const first = STEPS.findIndex((s) => !r.data.done[s.key]);
        setStep(first === -1 ? STEPS.length : first);
      }
      return r.data;
    } catch (e) {
      setLoadErr(errText(e, "Could not open the school setup."));
      return null;
    }
  }, []);
  useEffect(() => { load("first"); }, [load]);

  const type = st?.details?.institutionType || "";
  const haveClasses = useMemo(() => new Set((st?.classes || []).map((c) => c.name.toLowerCase())), [st]);
  const haveSubjects = useMemo(() => new Set((st?.subjects || []).map((c) => c.name.toLowerCase())), [st]);
  const doneCount = st ? STEPS.filter((s) => st.done[s.key]).length : 0;

  const run = async (fn, okMove = true) => {
    setBusy(true); setMsg(null);
    try {
      const out = await fn();
      const fresh = await load();
      if (out?.message) setMsg({ tone: "success", text: out.message });
      if (okMove && fresh) { const cur = STEPS[step]; if (cur && fresh.done[cur.key] && !out?.credentials) setStep((s) => Math.min(s + 1, STEPS.length)); }
      return out;
    } catch (e) {
      setMsg({ tone: "warning", text: errText(e) });
      return null;
    } finally { setBusy(false); }
  };
  const go = (i) => { setMsg(null); setCred(null); setTyped(""); setStep(i); };

  const saveDetails = (e) => { e.preventDefault(); run(async () => (await API.put("/school-setup/details", details)).data); };
  const saveAssessmentMode = () => run(async () => (await API.put("/school-setup/assessment-mode", { assessmentMode })).data);
  const addNames = (kind, list) => run(async () => {
    const names = [...list, ...typed.split(/[,\n]/).map((x) => x.trim()).filter(Boolean)];
    const r = (await API.post(`/school-setup/${kind}`, { names })).data;
    setTyped(""); if (kind === "classes") setPickClasses([]); else setPickSubjects([]);
    return r;
  });
  const remove = (kind, id) => run(async () => (await API.delete(`/school-setup/${kind}/${id}`)).data, false);
  /* update 64: after the Excel import, refresh and go to the first step still missing (or Finish) */
  const afterImport = async () => {
    const fresh = await load();
    if (!fresh) return;
    const first = STEPS.findIndex((s) => !fresh.done[s.key]);
    setMsg(null); setCred(null);
    setStep(first === -1 ? STEPS.length : first);
  };
  const addTeacher = (e) => {
    e.preventDefault();
    run(async () => {
      const subj = (st?.subjects || []).find((s) => String(s.id) === String(teacher.subjectId));
      const r = (await API.post("/school-setup/teacher", { name: teacher.name, staffId: teacher.staffId, phone: teacher.phone, email: teacher.email, subject: subj ? subj.name : "",
        teaches: subj ? teacher.classIds.map((c) => ({ subjectId: subj.id, classId: Number(c) })) : [] })).data;
      setCred({ who: r.name, ...r.credentials });
      setTeacher({ name: "", staffId: "", phone: "", email: "", subjectId: "", classIds: [] });
      return r;
    });
  };
  const addLearner = (e) => {
    e.preventDefault();
    run(async () => {
      const r = (await API.post("/school-setup/learner", learner)).data;
      setCred({ who: r.name, ...r.credentials });
      setLearner({ name: "", admissionNo: "", classId: "", gender: "", yearOfStudy: "" });
      return r;
    });
  };
  const finish = () => run(async () => {
    const r = (await API.post("/school-setup/finish")).data;
    localStorage.setItem("user", JSON.stringify({ ...readUser(), setupRequired: false }));
    try { sessionStorage.setItem("school_setup_checked", "1"); } catch { /* private mode */ }
    try { clearApiCache && clearApiCache(); } catch { /* ignore */ }
    navigate("/dashboard", { replace: true });
    return r;
  }, false);

  if (!st) {
    return <Screen><div style={{ padding: "24px 0" }}><StatusCard loading={!loadErr} error={loadErr || null} title={loadErr ? "School setup" : undefined} message={loadErr}>
      {loadErr && <Button onClick={() => load("first")}>Try again</Button>}</StatusCard></div></Screen>;
  }

  const cur = STEPS[step];
  const footer = (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginTop: 16, flexWrap: "wrap" }}>
      <Button Icon={ArrowLeft} disabled={step === 0} onClick={() => go(step - 1)}>Back</Button>
      {cur && st.done[cur.key] && <Button variant="primary" Icon={ArrowRight} onClick={() => go(step + 1)}>Next</Button>}
    </div>
  );

  return (
    <Screen>
      <div style={{ width: "100%", padding: "20px 0 48px" }}>
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 22 }}>Set up {st.details.schoolName || "your school"}</h1>
            <p style={{ margin: "4px 0 0", color: "var(--text-muted)", fontSize: 14 }}>
              {type ? `${typeLabel(type)} · ` : ""}Fill in these steps once. Then your admin pages open.
            </p>
          </div>
          <Button Icon={LogOut} onClick={() => signOut()}>Sign out</Button>
        </header>
        <div style={{ marginBottom: 16 }}><ProgressBar value={doneCount} max={STEPS.length} /></div>

        <div style={{ display: "grid", gridTemplateColumns: "minmax(200px, 260px) 1fr", gap: 16 }} className="dc-setup-grid">
          <nav aria-label="Setup steps" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {STEPS.map((s, i) => {
              const ok = st.done[s.key];
              return (
                <button key={s.key} type="button" onClick={() => go(i)} data-testid={`step-${s.key}`} aria-current={i === step ? "step" : undefined}
                  style={{ display: "flex", gap: 10, alignItems: "center", textAlign: "left", padding: "10px 12px", borderRadius: 10, cursor: "pointer",
                    border: `1px solid ${i === step ? "var(--primary, #2563eb)" : "var(--border)"}`, background: i === step ? "var(--hover)" : "transparent", color: "var(--text)" }}>
                  {ok ? <CheckCircle2 size={18} color="var(--success, #16a34a)" /> : <Circle size={18} color="var(--text-muted)" />}
                  <span><span style={{ display: "block", fontWeight: 600, fontSize: 14 }}>{i + 1}. {s.title}</span>
                    <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{s.hint}</span></span>
                </button>
              );
            })}
            <button type="button" onClick={() => go(STEPS.length)} data-testid="step-finish"
              style={{ display: "flex", gap: 10, alignItems: "center", padding: "10px 12px", borderRadius: 10, cursor: "pointer", border: `1px solid ${step === STEPS.length ? "var(--primary, #2563eb)" : "var(--border)"}`, background: "transparent", color: "var(--text)" }}>
              <PartyPopper size={18} /> <span style={{ fontWeight: 600, fontSize: 14 }}>Finish</span>
            </button>
          </nav>

          <div>
            {msg && <div className="dc-alert" data-tone={msg.tone} role="status" style={{ marginBottom: 12 }}><span>{msg.text}</span></div>}

            {/* update 64: subjects, classes, teachers and learners from one Excel template (stays mounted so its results survive a step change) */}
            <SetupExcelImport st={st} type={type} show={[1, 2, 4, 5].includes(step)} onImported={afterImport} />

            {cur?.key === "details" && (
              <Panel title="School details" Icon={Building2} desc="These show on report forms, receipts and the sign-in page. You can change them later in School Settings.">
                <form onSubmit={saveDetails}>
                  {/* update 59: a trial copied from another school starts with that school's details */}
                  {!st.done.details && st.details.schoolName && st.details.phone && (
                    <div className="dc-alert" data-tone="warning" data-testid="details-check" style={{ marginBottom: 12 }}>
                      These details are filled in from the school this one was made from. Change them to this school's own name, phone and address, then press Save details.
                    </div>
                  )}
                  <div style={grid}>
                    <Field label="School name" wide><input className="dc-input" required value={details.schoolName} maxLength={200} onChange={(e) => setDetails({ ...details, schoolName: e.target.value })} /></Field>
                    <Field label="Short name (optional)" hint="e.g. HSA"><input className="dc-input" value={details.shortName} maxLength={40} onChange={(e) => setDetails({ ...details, shortName: e.target.value })} /></Field>
                    <Field label="Motto (optional)"><input className="dc-input" value={details.motto} maxLength={300} onChange={(e) => setDetails({ ...details, motto: e.target.value })} /></Field>
                    <Field label="School phone"><input className="dc-input" required inputMode="tel" placeholder="0712 345 678" value={details.phone} onChange={(e) => setDetails({ ...details, phone: e.target.value })} /></Field>
                    <Field label="School email (optional)"><input className="dc-input" type="email" value={details.email} onChange={(e) => setDetails({ ...details, email: e.target.value })} /></Field>
                    <Field label="Address" wide hint="Town, county or postal address."><input className="dc-input" required value={details.address} maxLength={300} onChange={(e) => setDetails({ ...details, address: e.target.value })} /></Field>
                  </div>
                  <div style={{ marginTop: 14 }}><Button variant="primary" type="submit" loading={busy}>Save details</Button></div>
                </form>
                {footer}
              </Panel>
            )}

            {(cur?.key === "classes" || cur?.key === "subjects") && (() => {
              const isC = cur.key === "classes";
              const kind = isC ? "classes" : "subjects";
              const list = isC ? st.classes : st.subjects;
              const sugg = isC ? suggestedClasses(type) : suggestedSubjects(type);
              const picked = isC ? pickClasses : pickSubjects;
              const setPicked = isC ? setPickClasses : setPickSubjects;
              const toggle = (n) => setPicked(picked.includes(n) ? picked.filter((x) => x !== n) : [...picked, n]);
              return (
                <Panel title={isC ? "Classes" : "Subjects"} Icon={cur.Icon} desc={isC ? "Tick the classes your school has, or type your own (for example Grade 4 East)." : "Tick the subjects taught, or type others. You can add more later."}>
                  <p style={{ margin: "0 0 8px", fontSize: 13, color: "var(--text-muted)" }}>Suggested for {type ? typeLabel(type) : "your school"}</p>
                  <Chips items={sugg} picked={picked} have={isC ? haveClasses : haveSubjects} onToggle={toggle} />
                  <Field label={isC ? "Other classes (separate with commas)" : "Other subjects (separate with commas)"}>
                    <input className="dc-input" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={isC ? "Grade 4 East, Grade 4 West" : "French, Music"} />
                  </Field>
                  <div style={{ marginTop: 12 }}>
                    <Button variant="primary" Icon={Plus} loading={busy} disabled={!picked.length && !typed.trim()} onClick={() => addNames(kind, picked)} data-testid={`add-${kind}`}>
                      Add {picked.length + typed.split(",").filter((x) => x.trim()).length || ""} {isC ? "class(es)" : "subject(s)"}
                    </Button>
                  </div>
                  {list.length > 0 && (
                    <div style={{ marginTop: 16 }}>
                      <div className="dc-field-label" style={{ marginBottom: 6 }}>In your school ({list.length})</div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        {list.map((c) => (
                          <span key={c.id} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 6px 4px 12px", borderRadius: 999, border: "1px solid var(--border)", fontSize: 13 }}>
                            {c.name}
                            <button type="button" aria-label={`Remove ${c.name}`} onClick={() => remove(kind, c.id)} style={{ border: 0, background: "transparent", cursor: "pointer", color: "var(--text-muted)", display: "inline-flex" }}><Trash2 size={14} /></button>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {footer}
                </Panel>
              );
            })()}

            {cur?.key === "assessmentMode" && (
              <Panel title="How exams are run" Icon={ClipboardList} desc="Choose how your school runs its examinations and assessments: online, on pen and paper, or a blend of both.">
                <AssessmentModePicker value={assessmentMode} onChange={setAssessmentMode} name="How exams are run" />
                <p style={{ margin: "12px 0 0", fontSize: 13, color: "var(--text-muted)", lineHeight: 1.6 }}>
                  This sets the starting choice for new examinations. Each examination can still be made the
                  other way when it is created, and you can change this later in <b>School Settings</b>.
                  Reports and analytics work the same either way — online sittings and typed-in paper marks
                  feed the same results.
                </p>
                <div style={{ marginTop: 14 }}>
                  <Button variant="primary" loading={busy} disabled={!assessmentMode} onClick={saveAssessmentMode} data-testid="save-assessment-mode">Save how exams are run</Button>
                </div>
                {footer}
              </Panel>
            )}

            {cur?.key === "teacher" && (
              <Panel title="First teacher" Icon={UserRound} desc="Add at least one teacher here, or all of them with the Excel template above. The staff number becomes their username.">
                {!st.subjects.length && <div className="dc-alert" data-tone="warning" role="status" style={{ marginBottom: 12 }}><span>Add subjects first (step 3).</span></div>}
                <form onSubmit={addTeacher}>
                  <div style={grid}>
                    <Field label="Full name"><input className="dc-input" required value={teacher.name} onChange={(e) => setTeacher({ ...teacher, name: e.target.value })} /></Field>
                    <Field label="Staff number" hint="Their username, e.g. TSC/12345 or T001"><input className="dc-input" required value={teacher.staffId} onChange={(e) => setTeacher({ ...teacher, staffId: e.target.value })} /></Field>
                    <Field label="Phone"><input className="dc-input" required inputMode="tel" placeholder="0712 345 678" value={teacher.phone} onChange={(e) => setTeacher({ ...teacher, phone: e.target.value })} /></Field>
                    <Field label="Email (optional)"><input className="dc-input" type="email" value={teacher.email} onChange={(e) => setTeacher({ ...teacher, email: e.target.value })} /></Field>
                    <Field label="Main subject">
                      <select className="dc-input" required value={teacher.subjectId} onChange={(e) => setTeacher({ ...teacher, subjectId: e.target.value })}>
                        <option value="">Pick a subject…</option>
                        {st.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                    </Field>
                  </div>
                  {teacher.subjectId && st.classes.length > 0 && (
                    <div style={{ marginTop: 12 }}>
                      <div className="dc-field-label" style={{ marginBottom: 6 }}>Teaches this subject in (optional)</div>
                      <Chips items={st.classes.map((c) => c.name)} have={new Set()} picked={st.classes.filter((c) => teacher.classIds.includes(String(c.id))).map((c) => c.name)}
                        onToggle={(n) => { const c = st.classes.find((x) => x.name === n); const id = String(c.id); setTeacher({ ...teacher, classIds: teacher.classIds.includes(id) ? teacher.classIds.filter((x) => x !== id) : [...teacher.classIds, id] }); }} />
                    </div>
                  )}
                  <div style={{ marginTop: 14 }}><Button variant="primary" type="submit" Icon={Plus} loading={busy} disabled={!st.subjects.length}>Add teacher</Button></div>
                </form>
                {cred && <Credentials who={cred.who} cred={cred} />}
                {st.teachers.length > 0 && <p style={{ marginTop: 14, fontSize: 13, color: "var(--text-muted)" }}>Teachers so far: {st.teachers.map((t) => t.name).join(", ")}</p>}
                {footer}
              </Panel>
            )}

            {cur?.key === "learner" && (
              <Panel title="First learner" Icon={GraduationCap} desc="Add at least one learner here, or all of them with the Excel template above. The admission number becomes their username.">
                {!st.classes.length && <div className="dc-alert" data-tone="warning" role="status" style={{ marginBottom: 12 }}><span>Add classes first (step 2).</span></div>}
                <form onSubmit={addLearner}>
                  <div style={grid}>
                    <Field label="Full name"><input className="dc-input" required value={learner.name} onChange={(e) => setLearner({ ...learner, name: e.target.value })} /></Field>
                    <Field label="Admission number" hint="Their username"><input className="dc-input" required value={learner.admissionNo} onChange={(e) => setLearner({ ...learner, admissionNo: e.target.value })} /></Field>
                    <Field label="Class">
                      <select className="dc-input" required value={learner.classId} onChange={(e) => { const c = st.classes.find((x) => String(x.id) === e.target.value); setLearner({ ...learner, classId: e.target.value, yearOfStudy: learner.yearOfStudy || (c ? String(yearFromClass(c.name)) : "") }); }}>
                        <option value="">Pick a class…</option>
                        {st.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </Field>
                    <Field label="Gender">
                      <select className="dc-input" required value={learner.gender} onChange={(e) => setLearner({ ...learner, gender: e.target.value })}>
                        <option value="">Pick…</option><option>Female</option><option>Male</option>
                      </select>
                    </Field>
                    <Field label="Year of study" hint="1 for the first year in the school"><input className="dc-input" required type="number" min={1} max={13} value={learner.yearOfStudy} onChange={(e) => setLearner({ ...learner, yearOfStudy: e.target.value })} /></Field>
                  </div>
                  <div style={{ marginTop: 14 }}><Button variant="primary" type="submit" Icon={Plus} loading={busy} disabled={!st.classes.length}>Add learner</Button></div>
                </form>
                {cred && <Credentials who={cred.who} cred={cred} />}
                {st.learners.length > 0 && <p style={{ marginTop: 14, fontSize: 13, color: "var(--text-muted)" }}>Learners so far: {st.learners.map((t) => `${t.name} (${t.studentClass})`).join(", ")}</p>}
                {footer}
              </Panel>
            )}

            {step === STEPS.length && (
              <Panel title={st.complete ? "All set" : "Almost there"} Icon={PartyPopper}>
                <ul style={{ listStyle: "none", padding: 0, margin: "0 0 14px", display: "grid", gap: 6 }}>
                  {STEPS.map((s, i) => (
                    <li key={s.key} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      {st.done[s.key] ? <CheckCircle2 size={16} color="var(--success, #16a34a)" /> : <Circle size={16} color="var(--text-muted)" />}
                      <span>{s.title}</span>
                      {s.key === "classes" && <Badge>{st.counts.classes}</Badge>}
                      {s.key === "subjects" && <Badge>{st.counts.subjects}</Badge>}
                      {s.key === "assessmentMode" && st.assessmentMode?.stored && <Badge>{ASSESSMENT_MODE_INFO[effectiveAssessmentMode(st.assessmentMode.stored)].label}</Badge>}
                      {s.key === "teacher" && <Badge>{st.counts.teachers}</Badge>}
                      {s.key === "learner" && <Badge>{st.counts.learners}</Badge>}
                      {!st.done[s.key] && <Button size="sm" onClick={() => go(i)}>Open</Button>}
                    </li>
                  ))}
                </ul>
                <p style={{ fontSize: 14, color: "var(--text-secondary)" }}>
                  Your school starts with the pages Doravo switched on for it. Need more (for example the LMS or fees)? Open the feature from the menu and press
                  <b> Request this feature</b>, and Doravo switches it on.
                </p>
                <Button variant="primary" Icon={ArrowRight} disabled={!st.complete} loading={busy} onClick={finish} data-testid="finish-setup">Open my school</Button>
              </Panel>
            )}
          </div>
        </div>
      </div>
      <style>{"@media (max-width: 760px){ .dc-setup-grid{ grid-template-columns: 1fr !important; } }"}</style>
    </Screen>
  );
}
