/* =========================================================================
   UPDATE 80: STAFF & USERS → WHO TEACHES WHAT
   The admin sets which teacher teaches each subject in each class (TeacherSubjects) and each class's class
   teacher (one per class). Read by the timetable generator, paper-and-pen marks entry and the teacher's Students page.
   Update 83: e-assessments have their own list (E-Assessments → Assign Teacher); it can copy this one.
   API: /api/teaching (backend routes/teaching.js, Teachers page)
     GET /   PUT /cell {class_id, subject_id, teacher_ids}   POST /add {teacher_ids, subject_ids, class_ids}
     DELETE / {ids}   PUT /class-teacher {class_id, teacher_id|null}
========================================================================= */
import React, { useCallback, useMemo, useState } from "react";
import { BookOpenCheck, School, UserRound, X, Plus, Search, Users, BadgeCheck, Layers } from "lucide-react";
import API from "../api";
import useApiQuery from "../hooks/useApiQuery";
import { Screen, PageHeader, Panel, Tabs, Button, Badge, EmptyState, Toast, MetricStrip } from "../components/dashboard/DashboardKit";
import { classRows, teacherRows, classTeacherOf, teachingSummary } from "../components/teaching/teachingMath.js";

const errMsg = (err, fb) => err?.response?.data?.message || fb;
const VIEWS = [
  { key: "class", label: "By class", Icon: School },
  { key: "teacher", label: "By teacher", Icon: UserRound },
];

export default function TeachingAssignments() {
  const { data, loading, refetch } = useApiQuery("teaching:overview", () => API.get("/teaching"), { maxAgeMs: 0 });
  const [view, setView] = useState("class");
  const [toast, setToast] = useState(null);
  const notify = useCallback((msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  }, []);
  const sum = useMemo(() => teachingSummary(data), [data]);

  const call = useCallback(async (fn, fallback) => {
    try {
      const r = await fn();
      if (r?.data?.message) notify(r.data.message);
      await refetch();
      return true;
    } catch (err) {
      notify(errMsg(err, fallback), "error");
      return false;
    }
  }, [notify, refetch]);

  const empty = !loading && data && (!data.classes?.length || !data.subjects?.length || !data.teachers?.length);

  return (
    <Screen>
      <style>{TA_CSS}</style>
      <Toast toast={toast} />
      <PageHeader title="Who teaches what" Icon={BookOpenCheck}
        desc="Set the teacher of each subject in each class, and each class's class teacher. The timetable, paper-and-pen marks entry and each teacher's Students page use this. E-assessments have their own list." />

      <MetricStrip loading={loading} items={[
        { label: "Subjects set", value: sum.entries, Icon: Layers, foot: "Teacher, subject and class" },
        { label: "Classes with teachers", value: `${sum.classesWith} of ${sum.classes}`, Icon: School, foot: "At least one subject set" },
        { label: "Teachers teaching", value: `${sum.teachersWith} of ${sum.teachers}`, Icon: Users, foot: sum.teachersWithout.length ? `Not set yet: ${sum.teachersWithout.slice(0, 2).join(", ")}${sum.teachersWithout.length > 2 ? "…" : ""}` : "Everyone has a class" },
        { label: "Class teachers", value: `${sum.classTeachers} of ${sum.classes}`, Icon: BadgeCheck, foot: "Also under Ranks" },
      ]} />
      <div style={{ height: 20 }} />

      {empty ? (
        <Panel><EmptyState Icon={BookOpenCheck} title="Add classes, subjects and teachers first"
          hint="This page needs at least one class, one subject and one teacher. Add them under Settings and Staff &amp; Users → Teachers." /></Panel>
      ) : (
        <>
          <Tabs value={view} onChange={setView} tabs={VIEWS} />
          <div style={{ height: 16 }} />
          {view === "class"
            ? <ByClass data={data} loading={loading} call={call} />
            : <ByTeacher data={data} loading={loading} call={call} />}
        </>
      )}
    </Screen>
  );
}

/* ── By class: pick a class, then the teacher(s) of each subject ── */
function ByClass({ data, loading, call }) {
  const [picked, setPicked] = useState("");
  const [onlySet, setOnlySet] = useState(false);
  const [busy, setBusy] = useState("");
  const classes = data?.classes || [];
  const classId = picked || (classes[0] ? String(classes[0].id) : "");
  const rows = useMemo(() => (classId ? classRows(data, classId, { onlySet }) : []), [data, classId, onlySet]);
  const ct = (data?.class_teachers || []).find((c) => String(c.class_id) === classId);
  const className = classes.find((c) => String(c.id) === classId)?.name || "";

  const setCell = async (row, ids) => {
    setBusy(`s${row.subject_id}`);
    await call(() => API.put("/teaching/cell", { class_id: Number(classId), subject_id: row.subject_id, teacher_ids: ids }), "Could not save the teacher.");
    setBusy("");
  };
  const setCt = async (teacherId) => {
    setBusy("ct");
    await call(() => API.put("/teaching/class-teacher", { class_id: Number(classId), teacher_id: teacherId ? Number(teacherId) : null }), "Could not save the class teacher.");
    setBusy("");
  };

  return (
    <Panel title={className ? `Subjects in ${className}` : "Subjects"} Icon={School}
      desc="Pick the teacher of each subject. A subject can have more than one teacher; a subject the class does not take stays empty."
      actions={
        <div className="ta-tools">
          <select className="dc-select" value={classId} onChange={(e) => setPicked(e.target.value)} aria-label="Class">
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <label className="ta-check"><input type="checkbox" checked={onlySet} onChange={(e) => setOnlySet(e.target.checked)} /> Only subjects with a teacher</label>
        </div>
      }>
      <div className="ta-ct">
        <span className="ta-ct-label"><BadgeCheck size={15} aria-hidden="true" /> Class teacher</span>
        <select className="dc-select" value={ct?.teacher_id ? String(ct.teacher_id) : ""} disabled={busy === "ct" || loading} onChange={(e) => setCt(e.target.value)} aria-label={`Class teacher of ${className}`}>
          <option value="">No class teacher</option>
          {(data?.teachers || []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </div>

      {rows.length === 0 ? (
        <EmptyState Icon={Layers} title="No subjects with a teacher yet" hint="Untick “Only subjects with a teacher” to set them." />
      ) : (
        <div className="ta-table-wrap">
          <table className="dc-table ta-table" aria-label={`Who teaches each subject in ${className}`}>
            <thead><tr><th>Subject</th><th>Teacher</th><th className="ta-add-col">Add a teacher</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.subject_id} data-busy={busy === `s${r.subject_id}` ? "1" : undefined}>
                  <td className="ta-subject">{r.subject}</td>
                  <td>
                    {r.teachers.length ? (
                      <div className="ta-chips">
                        {r.teachers.map((t) => (
                          <span key={t.id} className="ta-chip">{t.name}
                            <button type="button" aria-label={`Remove ${t.name} from ${r.subject}`} disabled={!!busy}
                              onClick={() => setCell(r, r.teacher_ids.filter((id) => id !== t.id))}><X size={12} /></button>
                          </span>
                        ))}
                      </div>
                    ) : <span className="dc-muted">Nobody</span>}
                  </td>
                  <td className="ta-add-col">
                    <select className="dc-select" value="" disabled={!!busy} aria-label={`Add a teacher for ${r.subject}`}
                      onChange={(e) => e.target.value && setCell(r, [...r.teacher_ids, Number(e.target.value)])}>
                      <option value="">{r.teachers.length ? "Add another…" : "Pick a teacher…"}</option>
                      {(data?.teachers || []).filter((t) => !r.teacher_ids.includes(Number(t.id))).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

/* ── By teacher: pick a teacher, see their classes and subjects, add several at once ── */
function ByTeacher({ data, loading, call }) {
  const [picked, setPicked] = useState("");
  const [q, setQ] = useState("");
  const [addClasses, setAddClasses] = useState([]);
  const [addSubjects, setAddSubjects] = useState([]);
  const [busy, setBusy] = useState(false);
  const teachers = data?.teachers || [];
  const shown = teachers.filter((t) => !q.trim() || `${t.name} ${t.staffId || ""}`.toLowerCase().includes(q.trim().toLowerCase()));
  const teacherId = picked || (teachers[0] ? String(teachers[0].id) : "");
  const teacher = teachers.find((t) => String(t.id) === teacherId);
  const groups = useMemo(() => (teacherId ? teacherRows(data, teacherId) : []), [data, teacherId]);
  const ctOf = useMemo(() => (teacherId ? classTeacherOf(data, teacherId) : []), [data, teacherId]);
  const toggle = (list, set, id) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const count = addClasses.length * addSubjects.length;

  const remove = async (entryId) => {
    setBusy(true);
    await call(() => API.delete("/teaching", { data: { ids: [entryId] } }), "Could not remove it.");
    setBusy(false);
  };
  const add = async () => {
    setBusy(true);
    const ok = await call(() => API.post("/teaching/add", { teacher_ids: [Number(teacherId)], subject_ids: addSubjects, class_ids: addClasses }), "Could not add them.");
    if (ok) { setAddClasses([]); setAddSubjects([]); }
    setBusy(false);
  };

  return (
    <div className="ta-grid">
      <Panel title="Teachers" Icon={Users}>
        <div className="ta-search"><Search size={14} aria-hidden="true" /><input className="dc-input" type="search" placeholder="Search name or staff no." value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search teachers" /></div>
        <div className="ta-people" role="listbox" aria-label="Teachers">
          {shown.map((t) => {
            const n = (data?.assignments || []).filter((a) => Number(a.teacher_id) === Number(t.id)).length;
            return (
              <button key={t.id} type="button" role="option" aria-selected={String(t.id) === teacherId} className="ta-person" data-on={String(t.id) === teacherId ? "1" : undefined} onClick={() => setPicked(String(t.id))}>
                <span className="ta-person-name">{t.name}</span>
                <span className="dc-muted">{n ? `${n} subject${n === 1 ? "" : "s"}` : "Not set"}</span>
              </button>
            );
          })}
          {!shown.length && <div className="dc-muted ta-none">No teacher matches.</div>}
        </div>
      </Panel>

      <div className="ta-col">
        <Panel title={teacher ? `${teacher.name} teaches` : "Teaches"} Icon={BookOpenCheck}
          desc={ctOf.length ? undefined : "Press × to take a subject away from this teacher."}>
          {ctOf.length > 0 && <div className="ta-ct-note"><Badge tone="info">Class teacher</Badge> of {ctOf.join(", ")}</div>}
          {groups.length === 0 ? (
            <EmptyState Icon={BookOpenCheck} title="Nothing set yet" hint="Pick classes and subjects below, then press Add." />
          ) : (
            <div className="ta-groups">
              {groups.map((g) => (
                <div key={g.class_id} className="ta-group">
                  <div className="ta-group-name">{g.class_name}</div>
                  <div className="ta-chips">
                    {g.subjects.map((s) => (
                      <span key={s.id} className="ta-chip">{s.subject}
                        <button type="button" aria-label={`Remove ${s.subject} in ${g.class_name}`} disabled={busy || loading} onClick={() => remove(s.id)}><X size={12} /></button>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel title="Add classes and subjects" Icon={Plus} desc="Tick the classes and the subjects. Every subject you tick is added in every class you tick.">
          <div className="ta-pick">
            <fieldset><legend>Classes</legend>
              <div className="ta-boxes">{(data?.classes || []).map((c) => (
                <label key={c.id} className="ta-box"><input type="checkbox" checked={addClasses.includes(c.id)} onChange={() => toggle(addClasses, setAddClasses, c.id)} /> {c.name}</label>
              ))}</div>
            </fieldset>
            <fieldset><legend>Subjects</legend>
              <div className="ta-boxes">{(data?.subjects || []).map((s) => (
                <label key={s.id} className="ta-box"><input type="checkbox" checked={addSubjects.includes(s.id)} onChange={() => toggle(addSubjects, setAddSubjects, s.id)} /> {s.name}</label>
              ))}</div>
            </fieldset>
          </div>
          <div className="ta-actions">
            <Button variant="primary" Icon={Plus} onClick={add} loading={busy} disabled={!teacherId || !count}>
              {count ? `Add ${count} to ${teacher?.name || "this teacher"}` : "Add"}
            </Button>
          </div>
        </Panel>
      </div>
    </div>
  );
}

const TA_CSS = `
.ta-tools{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.ta-tools .dc-select{min-width:180px}
.ta-check{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--text-secondary);min-height:36px}
.ta-ct{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:10px 12px;margin-bottom:14px;border-radius:var(--radius-sm);background:var(--accent-2-tint)}
.ta-ct-label{display:inline-flex;align-items:center;gap:6px;font-weight:600;font-size:13.5px;color:var(--text)}
.ta-ct-label svg{flex:0 0 auto;color:var(--accent-2)}
.ta-ct .dc-select{min-width:220px;flex:1 1 220px;max-width:360px}
.ta-table-wrap{overflow-x:auto}
.ta-table tr[data-busy='1']{opacity:.55}
.ta-subject{font-weight:500;white-space:nowrap}
.ta-add-col{width:240px}
.ta-add-col .dc-select{width:100%;min-width:180px}
.ta-chips{display:flex;flex-wrap:wrap;gap:6px}
.ta-chip{display:inline-flex;align-items:center;gap:4px;padding:3px 4px 3px 10px;border-radius:999px;background:var(--primary-tint);color:var(--text);font-size:13px;font-weight:500}
.ta-chip button{border:0;background:transparent;color:var(--text-secondary);width:24px;height:24px;border-radius:999px;display:grid;place-items:center;cursor:pointer}
.ta-chip button:hover:not(:disabled){background:var(--hover);color:var(--text)}
.ta-chip button:disabled{opacity:.4;cursor:default}
.ta-grid{display:grid;gap:20px;grid-template-columns:minmax(min(100%,260px),1fr) minmax(0,2fr)}
@media (max-width:1000px){.ta-grid{grid-template-columns:1fr}}
.ta-col{display:grid;gap:20px;align-content:start;min-width:0}
.ta-search{display:flex;align-items:center;gap:6px;margin-bottom:10px}
.ta-search svg{flex:0 0 auto;color:var(--text-muted)}
.ta-search .dc-input{flex:1;min-width:0}
.ta-people{display:grid;gap:4px;max-height:520px;overflow:auto}
.ta-person{display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;text-align:left;border:1px solid transparent;background:transparent;border-radius:var(--radius-sm);padding:8px 10px;min-height:44px;font:inherit;font-size:13.5px;color:var(--text);cursor:pointer}
.ta-person:hover{background:var(--hover)}
.ta-person[data-on='1']{background:var(--primary-tint);border-color:var(--border)}
.ta-person-name{font-weight:500;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ta-person .dc-muted{font-size:12px;flex:0 0 auto}
.ta-none{padding:10px;font-size:13px}
.ta-ct-note{display:flex;align-items:center;gap:8px;font-size:13.5px;margin-bottom:12px}
.ta-groups{display:grid;gap:12px}
.ta-group{display:grid;gap:6px;padding-bottom:12px;border-bottom:1px solid var(--border)}
.ta-group:last-child{border-bottom:0;padding-bottom:0}
.ta-group-name{font-weight:600;font-size:13.5px}
.ta-pick{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))}
.ta-pick fieldset{border:1px solid var(--border);border-radius:var(--radius-sm);padding:10px 12px;margin:0;min-width:0}
.ta-pick legend{font-size:12.5px;font-weight:600;color:var(--text-secondary);padding:0 4px}
.ta-boxes{display:grid;gap:2px;max-height:260px;overflow:auto}
.ta-box{display:flex;align-items:center;gap:8px;font-size:13.5px;min-height:34px}
.ta-actions{display:flex;justify-content:flex-end;margin-top:14px}
`;
