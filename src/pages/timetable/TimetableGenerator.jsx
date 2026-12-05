import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarClock, AlertTriangle, CheckCircle2, Save, Plus, Trash2, ArrowUp, ArrowDown, Wand2, Download,
  Lock, Unlock, Eye, Send, Undo2, Import, X, Info, Shuffle, Split, RotateCcw,
} from "lucide-react";
import API from "../../api";
import { Screen, PageHeader, Panel, Button, EmptyState, Skeleton, Tabs } from "../../components/dashboard/DashboardKit";
import TimetableGrid, { TT_CSS, PeriodCounts } from "../../components/timetable/TimetableGrid";
import { DAY_NAMES, slotMap, lessonPeriods, cardLengths, lookups, entityList, tableData, subjectLabel, classNeed } from "../../utils/timetableView";
import { downloadCsv } from "../../utils/tableExport";
import { downloadTimetablePdf, downloadMasterPdf, COLOUR_BY } from "../../utils/timetablePdf";

/* =========================================================================
   CLASS TIMETABLE GENERATOR  (/timetable, page "Timetable")
   Modelled on aSc Timetables (backend utils/timetableSolver.js):
     Week      school days, the day's periods with bell times, breaks, lunch
     Classes   classes (with periods they are not in school) and rooms
     Teachers  availability, most periods a day, gaps allowed a day
     Subjects  short name, difficult (early in the day), doubles over a break
     Lessons   subject + class(es) + teacher(s) + room + periods a week +
               doubles (or an aSc pattern such as 2111)
     Generate  check the data, then generate: every lesson becomes cards that
               are placed without clashes; leftovers are listed with a reason
     Timetables versions; view by class, teacher or room; click a card then a
               period to move it (a busy period swaps); lock, take off, place
               leftovers by hand; publish one version to teachers and students;
               PDF / CSV.
========================================================================= */

const CSS = `
${TT_CSS}
.tg-row { display: flex; gap: 12px; flex-wrap: wrap; align-items: flex-end; }
.tg-row .dc-field { flex: 1 1 160px; }
.tg-row .dc-field.tg-narrow { flex: 0 1 110px; }
.tg-days { display: flex; gap: 8px; flex-wrap: wrap; }
.tg-chip { border: 1px solid var(--border); background: var(--card); color: var(--text-secondary); border-radius: 999px; padding: 6px 12px; font: inherit; font-size: 13px; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
.tg-chip:hover { border-color: var(--border-strong); color: var(--text); }
.tg-chip[aria-pressed="true"] { border-color: var(--primary); background: var(--primary-tint); color: var(--primary); font-weight: 600; }
.tg-tablewrap { overflow-x: auto; }
.dc-table td.tg-wrap { white-space: normal; min-width: 180px; }
.tg-in { width: 100%; min-width: 64px; }
.tg-in-xs { width: 74px; }
.tg-in-sm { width: 132px; }
.tg-narrow select#tg-kind { min-width: 140px; }
.tg-sel-md { min-width: 150px; }
.tg-lessons { min-width: 1380px; }
.tg-help { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; margin: 0 0 14px; }
.tg-help div { border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px; font-size: 12.5px; color: var(--text-secondary); line-height: 1.45; background: var(--card); }
.tg-help b { display: block; color: var(--text); font-size: 13px; margin-bottom: 2px; }
.tg-teach-none { font-size: 12px; color: var(--text-muted); }
.tg-joint { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: 4px; }
.tg-joint-chip { font-size: 11.5px; font-weight: 600; padding: 2px 8px; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--warning) 45%, var(--border)); background: var(--warning-tint); color: var(--text); }
.tg-warn { display: flex; gap: 10px; align-items: flex-start; border: 1px solid color-mix(in srgb, var(--warning) 45%, var(--border)); background: var(--warning-tint); border-radius: 10px; padding: 10px 12px; margin: 0 0 14px; font-size: 13px; color: var(--text); line-height: 1.45; }
.tg-warn > svg { flex: none; margin-top: 2px; color: var(--warning); }
.tg-warn ul { margin: 4px 0 8px; padding-left: 18px; }
.tg-warn .tg-picks { margin-top: 2px; }
.tg-confirm { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; border: 1px solid var(--border); background: var(--hover); border-radius: 10px; padding: 8px 12px; margin-top: 12px; font-size: 13px; }
.tg-picks { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.tg-pick { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; padding: 3px 4px 3px 9px; border-radius: 999px; border: 1px solid var(--border); background: var(--hover); color: var(--text); }
.tg-pick button { border: 0; background: transparent; color: var(--text-muted); cursor: pointer; padding: 0 2px; display: inline-flex; }
.tg-pick-add { min-width: 120px; max-width: 170px; height: 30px; font-size: 12.5px; }
.tg-avail { display: inline-grid; gap: 3px; margin-top: 8px; }
.tg-avail-h { font-size: 10.5px; color: var(--text-muted); text-align: center; }
.tg-avail-d { font-size: 11.5px; color: var(--text-secondary); padding-right: 6px; display: flex; align-items: center; }
.tg-av { width: 28px; height: 24px; border-radius: 5px; border: 1px solid var(--border); background: var(--success-tint); cursor: pointer; padding: 0; }
.tg-av[aria-pressed="true"] { background: var(--destructive-tint); border-color: var(--destructive); }
.tg-note { font-size: 12.5px; color: var(--text-muted); margin: 8px 0 0; line-height: 1.5; }
.tg-bar { display: flex; gap: 10px; align-items: center; justify-content: space-between; flex-wrap: wrap; }
.tg-bar-l { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; font-size: 13px; color: var(--text-secondary); }
.tg-ok { display: inline-flex; gap: 8px; align-items: center; padding: 8px 12px; border-radius: 10px; background: var(--success-tint); color: var(--success); font-size: 13px; }
.tg-problems { display: flex; flex-direction: column; gap: 6px; margin: 10px 0 0; padding: 0; list-style: none; }
.tg-problems li { display: flex; gap: 8px; align-items: flex-start; font-size: 13px; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border); }
.tg-problems li[data-l="error"] { background: var(--destructive-tint); border-color: transparent; color: var(--destructive); }
.tg-problems li[data-l="warning"] { background: var(--warning-tint); border-color: transparent; color: var(--warning); }
.tg-load { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 10px; }
.tg-load span { font-size: 12px; padding: 3px 9px; border-radius: 999px; border: 1px solid var(--border); color: var(--text-secondary); }
.tg-load span[data-over="true"] { background: var(--destructive-tint); color: var(--destructive); border-color: transparent; }
.tg-unplaced { display: flex; gap: 8px; flex-wrap: wrap; }
.tg-uncard { text-align: left; border: 1px dashed var(--border-strong); background: var(--card); border-radius: 8px; padding: 7px 10px; font: inherit; font-size: 12.5px; cursor: pointer; color: var(--text); max-width: 260px; }
.tg-uncard small { display: block; color: var(--text-muted); font-size: 11.5px; }
.tg-uncard[aria-pressed="true"] { border-style: solid; border-color: var(--primary); background: var(--primary-tint); }
.tg-sel { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; padding: 10px 12px; border-radius: 10px; background: var(--info-tint); color: var(--info); font-size: 13px; }
.tg-sel b { color: var(--text); }
.tg-dl { display: flex; gap: 4px 6px; align-items: center; flex-wrap: wrap; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--border); font-size: 13px; color: var(--text-secondary); }
.tg-dl .tg-dl-l { font-weight: 600; color: var(--text); }
.tg-dl select { width: auto; min-width: 0; height: 32px; margin-right: 4px; }
.tg-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.tg-dl .dc-btn.dc-btn-ghost { padding-left: 8px; padding-right: 8px; }
.tg-dl .tg-dl-l { margin-right: 6px; }
.tg-dl .tg-dl-g { color: var(--text-muted); font-size: 12.5px; }
.tg-dl .tg-dl-sep { width: 1px; height: 22px; background: var(--border); margin: 0 4px; }
.tg-stat { display: flex; gap: 18px; flex-wrap: wrap; font-size: 13px; color: var(--text-secondary); }
.tg-stat b { color: var(--text); font-size: 15px; margin-right: 4px; }
`;

const newId = (prefix, list) => {
  let n = list.length + 1;
  const ids = new Set(list.map((x) => String(x.id)));
  while (ids.has(`${prefix}${n}`)) n++;
  return `${prefix}${n}`;
};
const WEIGHTS = [["0", "Off"], ["2", "Low"], ["4", "Normal"], ["8", "High"]];

/* Chips of chosen ids + a select to add one more. */
function ChipPicker({ options, offer, value, onChange, label, placeholder = "Add…" }) {
  const byId = new Map(options.map((o) => [String(o.id), o]));
  const rest = (offer || options).filter((o) => !value.includes(String(o.id)));
  return (
    <div className="tg-picks">
      {value.map((id) => (
        <span key={id} className="tg-pick">{(byId.get(id) || {}).name || id}
          <button type="button" aria-label={`Remove ${(byId.get(id) || {}).name || id}`} onClick={() => onChange(value.filter((x) => x !== id))}><X size={12} /></button>
        </span>
      ))}
      {rest.length > 0 && (
        <select className="dc-select tg-pick-add" aria-label={label} value="" onChange={(e) => e.target.value && onChange([...value, e.target.value])}>
          <option value="">{placeholder}</option>
          {rest.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      )}
    </div>
  );
}

/* Periods the class / teacher cannot have: tap to switch a period off (red) or on. */
function Availability({ project, value, onChange, who }) {
  const { S, lessonIdx } = slotMap(project.periods);
  const off = new Set(value || []);
  const toggle = (k) => { const n = new Set(off); if (n.has(k)) n.delete(k); else n.add(k); onChange([...n]); };
  return (
    <div className="tg-avail" style={{ gridTemplateColumns: `auto repeat(${S}, 28px)` }} role="group" aria-label={`Availability of ${who}`}>
      <span />
      {lessonIdx.map((pi) => <span key={pi} className="tg-avail-h">{project.periods[pi].label}</span>)}
      {project.days.map((d, di) => (
        <React.Fragment key={d}>
          <span className="tg-avail-d">{d.slice(0, 3)}</span>
          {Array.from({ length: S }, (_, s) => {
            const k = `${di}-${s}`;
            return <button key={k} type="button" className="tg-av" aria-pressed={off.has(k)} title={`${d} period ${project.periods[lessonIdx[s]].label}: ${off.has(k) ? "not available" : "available"}`} onClick={() => toggle(k)} />;
          })}
        </React.Fragment>
      ))}
    </div>
  );
}

export default function TimetableGenerator() {
  const [project, setProject] = useState(null);
  const [savedJson, setSavedJson] = useState("");
  const [catalog, setCatalog] = useState({ classes: [], teachers: [], subjects: [] });
  const [tab, setTab] = useState("week");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [openAvail, setOpenAvail] = useState("");
  const [problems, setProblems] = useState(null);
  const [versions, setVersions] = useState(null);
  const [genName, setGenName] = useState("");
  const [keepFrom, setKeepFrom] = useState("");
  const [generating, setGenerating] = useState(false);
  const [version, setVersion] = useState(null);
  const [view, setView] = useState({ kind: "class", id: "" });
  const [confirmShuffle, setConfirmShuffle] = useState(false);
  const [selected, setSelected] = useState("");
  const [colourBy, setColourBy] = useState("auto");
  const [printing, setPrinting] = useState("");
  const [busy, setBusy] = useState(false);

  const dirty = project && JSON.stringify(project) !== savedJson;
  const flash = (m) => { setNotice(m); setError(""); };
  const fail = (e, m) => { setError(e?.response?.data?.message || e?.message || m); setNotice(""); };

  useEffect(() => {
    API.get("/timetable/project").then((r) => {
      setProject(r.data.project);
      setSavedJson(JSON.stringify(r.data.project));
      setCatalog(r.data.catalog || { classes: [], teachers: [], subjects: [] });
    }).catch((e) => fail(e, "Could not load the timetable setup."));
  }, []);

  const loadVersions = useCallback(() => API.get("/timetable/versions").then((r) => setVersions(r.data.versions || [])).catch((e) => fail(e, "Could not load the timetables.")), []);
  useEffect(() => { if (tab === "generate" || tab === "timetables") loadVersions(); }, [tab, loadVersions]);

  const up = (patch) => { setNotice(""); setProject((p) => ({ ...p, ...patch })); };
  const upList = (key, i, patch) => up({ [key]: project[key].map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const removeAt = (key, i) => up({ [key]: project[key].filter((_, j) => j !== i) });

  /* Teachers offered for a lesson: those set to teach every class of it (and the subject, when they list
     subjects). A teacher with no classes set yet is offered everywhere. */
  const teachesLesson = (t, l) => {
    const cls = t.classIds || [], subs = t.subjectIds || [];
    if (cls.length && !(l.classIds || []).every((c) => cls.includes(c))) return false;
    if (subs.length && !subs.includes(l.subjectId)) return false;
    return true;
  };
  const fillTeachesFromLessons = () => {
    let changed = 0;
    const teachers = project.teachers.map((t) => {
      const mine = project.lessons.filter((l) => (l.teacherIds || []).includes(t.id));
      const classIds = [...new Set([...(t.classIds || []), ...mine.flatMap((l) => l.classIds || [])])];
      const subjectIds = [...new Set([...(t.subjectIds || []), ...mine.map((l) => l.subjectId)])];
      if (classIds.length !== (t.classIds || []).length || subjectIds.length !== (t.subjectIds || []).length) changed++;
      return { ...t, classIds, subjectIds };
    });
    up({ teachers });
    flash(changed ? `Classes and subjects filled in for ${changed} teacher${changed === 1 ? "" : "s"} from the lessons they already have. Save to keep it.` : "Every teacher already lists the classes and subjects of their lessons.");
  };
  /* One joint lesson for several classes -> one lesson per class (same subject, teacher, periods). */
  const separateLessons = (ids) => {
    const want = new Set(ids);
    let made = 0, cleared = 0;
    const lessons = [];
    const used = [...project.lessons];
    for (const l of project.lessons) {
      if (!want.has(l.id) || (l.classIds || []).length < 2) { lessons.push(l); continue; }
      if (l.together) cleared++;
      l.classIds.forEach((c, k) => {
        const id = k === 0 ? l.id : newId("L", used);
        const copy = { ...l, id, classIds: [c], together: "" };
        used.push(copy); lessons.push(copy); made++;
      });
    }
    up({ lessons });
    flash(`${made} separate lessons made, one per class, each with the same periods a week. Check each teacher's periods a week on the Teachers tab, then save.${cleared ? " Their Run together names were cleared." : ""}`);
  };
  // joint lessons that look accidental: several classes, no group and no Run together (options across streams are meant to be joint)
  const jointLessons = project ? project.lessons.filter((l) => (l.classIds || []).length > 1 && !l.group && !l.together) : [];
  const duplicateTeachers = (() => {
    if (!project) return [];
    const m = new Map();
    for (const t of project.teachers) { const k = String(t.name || "").trim().toLowerCase().replace(/\s+/g, " "); if (!m.has(k)) m.set(k, []); m.get(k).push(t); }
    return [...m.values()].filter((x) => x.length > 1);
  })();
  const nameOf = (list, id) => (list.find((x) => String(x.id) === String(id)) || {}).name || id;
  const togetherNames = [...new Set(project ? project.lessons.map((l) => l.together).filter(Boolean) : [])].sort();
  const groupNames = [...new Set(["Group A", "Group B", "Boys", "Girls", ...(project ? project.lessons.map((l) => l.group).filter(Boolean) : [])])];

  const save = async () => {
    setSaving(true);
    try {
      const r = await API.put("/timetable/project", { project });
      setProject(r.data.project);
      setSavedJson(JSON.stringify(r.data.project));
      setProblems(r.data.problems || []);
      flash("Setup saved.");
      return true;
    } catch (e) { fail(e, "Could not save the setup."); return false; } finally { setSaving(false); }
  };

  /* ---- data helpers ---- */
  const S = project ? slotMap(project.periods).S : 0;
  const weekSlots = project ? S * project.days.length : 0;
  const L = useMemo(() => (project ? lookups(project) : null), [project]);
  const classLoad = useMemo(() => {
    if (!project) return [];
    return project.classes.map((c) => {
      const need = classNeed(project.lessons, c.id); // parallel groups and "run together" blocks count once
      return { c, need, avail: weekSlots - (c.unavailable || []).length };
    });
  }, [project, weekSlots]);

  const addFromCatalog = (key, items) => {
    const have = new Set(project[key].map((x) => String(x.id)));
    const extra = items.filter((x) => !have.has(String(x.id))).map((x) => (key === "classes" ? { id: x.id, name: x.name, unavailable: [] }
      : key === "teachers" ? { id: x.id, name: x.name, unavailable: [], maxPerDay: null, maxGapsPerDay: null, classIds: [], subjectIds: [] }
        : { id: x.id, name: x.name, short: "", difficult: false, doubleOverBreak: false, maxPerDay: null }));
    up({ [key]: [...project[key], ...extra] });
    flash(extra.length ? `${extra.length} added.` : "Everything is already in the list.");
  };

  const importAssignments = async () => {
    try {
      const r = await API.get("/timetable/assignments");
      const list = r.data.assignments || [];
      if (!list.length) { flash("No teaching assignments found. Assign teachers to subjects and classes first, or add lessons by hand."); return; }
      const next = JSON.parse(JSON.stringify(project));
      const ensure = (key, id, name, blank) => { if (!next[key].some((x) => String(x.id) === id)) next[key].push({ id, name, ...blank }); };
      let added = 0;
      for (const a of list) {
        ensure("classes", a.classId, a.className, { unavailable: [] });
        ensure("teachers", a.teacherId, a.teacher, { unavailable: [], maxPerDay: null, maxGapsPerDay: null, classIds: [], subjectIds: [] });
        const tch = next.teachers.find((x) => String(x.id) === a.teacherId);
        tch.classIds = [...new Set([...(tch.classIds || []), a.classId])];
        tch.subjectIds = [...new Set([...(tch.subjectIds || []), a.subjectId])];
        ensure("subjects", a.subjectId, a.subject, { short: "", difficult: false, doubleOverBreak: false, maxPerDay: null });
        const exists = next.lessons.some((l) => String(l.subjectId) === a.subjectId && (l.classIds || []).includes(a.classId));
        if (!exists) { next.lessons.push({ id: newId("L", next.lessons), subjectId: a.subjectId, classIds: [a.classId], teacherIds: [a.teacherId], roomId: null, perWeek: 4, doubles: 0, pattern: "" }); added++; }
      }
      setProject(next);
      flash(`${added} lesson${added === 1 ? "" : "s"} added from teaching assignments, at 4 periods a week. Set the real periods and doubles, then save.`);
    } catch (e) { fail(e, "Could not load the teaching assignments."); }
  };

  /* ---- generate ---- */
  const runCheck = async () => {
    try { const r = await API.post("/timetable/check", { project }); setProblems(r.data.problems || []); if (!(r.data.problems || []).length) flash(`No problems found. ${r.data.cards} cards to place.`); } catch (e) { fail(e, "Could not check the setup."); }
  };
  const generate = async () => {
    if (dirty && !(await save())) return;
    setGenerating(true); setError(""); setNotice("");
    try {
      const r = await API.post("/timetable/generate", { name: genName, fromVersionId: keepFrom ? Number(keepFrom) : undefined });
      flash(`Generated "${r.data.name}": ${r.data.stats.placed} of ${r.data.stats.cards} cards placed${r.data.unplaced ? `, ${r.data.unplaced} left over` : ""}.${r.data.relaxed?.length ? ` Rules relaxed: ${r.data.relaxed.join("; ")}.` : ""}`);
      setGenName("");
      await loadVersions();
      await openVersion(r.data.id);
    } catch (e) { fail(e, "Could not generate the timetable."); } finally { setGenerating(false); }
  };

  const openVersion = async (id) => {
    try {
      const r = await API.get(`/timetable/versions/${id}`);
      const v = r.data.version;
      setVersion(v);
      setSelected("");
      const first = v.project.classes[0];
      setView((cur) => (entityList(v.project, cur.kind).some((x) => x.id === cur.id) ? cur : { kind: "class", id: first ? first.id : "" }));
      setTab("timetables");
    } catch (e) { fail(e, "Could not open the timetable."); }
  };

  const act = async (fn, ok) => {
    setBusy(true);
    try { const r = await fn(); if (r?.data?.result) setVersion((v) => ({ ...v, result: r.data.result })); if (ok) flash(typeof ok === "function" ? ok(r) : ok); return r; } catch (e) { fail(e, "That did not work."); return null; } finally { setBusy(false); }
  };
  const moveTo = async (day, slot, here) => {
    if (!selected) { if (here.length) setSelected(here[0].card.id); return; }
    if (here.some((x) => x.card.id === selected)) return;
    const r = await act(() => API.put(`/timetable/versions/${version.id}/move`, { cardId: selected, day, slot, swap: here.length > 0 }), (res) => (res.data.swappedWith ? "Swapped." : "Moved."));
    if (r) setSelected("");
  };
  const placedSel = version?.result?.placements.find((p) => p.cardId === selected);
  const selCard = selected && L && version ? lookups(version.project).cards.get(selected) : null;

  /* Downloads. CSV = the plain grid; PDFs = the printed colour timetables (utils/timetablePdf). */
  const exportCsv = async () => {
    const ent = entityList(version.project, view.kind).find((x) => x.id === view.id);
    const { head, body } = tableData(version.project, version.result.placements, view.kind, view.id);
    await downloadCsv({ title: `Timetable: ${ent ? ent.name : ""}`, subtitle: version.name, head, body });
  };
  const printPdf = async (what) => {
    setPrinting(what);
    try {
      const base = { project: version.project, placements: version.result.placements, versionName: version.name, colourBy };
      if (what === "view" && view.kind === "department") {
        const dep = entityList(version.project, "department").find((x) => x.id === view.id);
        await downloadMasterPdf({ ...base, department: { id: view.id, name: dep ? dep.name : "Department" } });
      } else if (what === "view") await downloadTimetablePdf({ ...base, sheets: [{ kind: view.kind, id: view.id }] });
      else if (what.startsWith("all-")) {
        const kind = what.slice(4);
        await downloadTimetablePdf({ ...base, sheets: entityList(version.project, kind).map((e) => ({ kind, id: e.id })) });
      } else await downloadMasterPdf({ ...base, rows: what.slice(7) }); // "master-class" | "master-teacher" | "master-room"
    } catch (e) { fail(e, "Could not create the PDF."); }
    setPrinting("");
  };

  /* Reshuffle: the same lessons, new places (locked cards stay). One step back with undo. */
  const reshuffle = async (undo = false) => {
    setConfirmShuffle(false);
    const r = await act(() => API.post(`/timetable/versions/${version.id}/reshuffle`, undo ? { undo: true } : {}),
      (res) => (undo ? "Back to the arrangement before the reshuffle." : `Reshuffled: ${res.data.stats?.placed ?? ""} of ${res.data.stats?.cards ?? ""} cards placed in new periods${res.data.locked ? `; ${res.data.locked} locked card${res.data.locked === 1 ? "" : "s"} kept in place` : ""}${res.data.unplaced ? `; ${res.data.unplaced} left over` : ""}.`));
    if (r) { setSelected(""); await openVersion(version.id); }
  };

  if (!project) {
    return <Screen><style>{CSS}</style><PageHeader title="Class timetable" Icon={CalendarClock} />{error ? <div className="dc-alert" role="alert"><AlertTriangle size={16} /><span>{error}</span></div> : <Panel><Skeleton h={200} /></Panel>}</Screen>;
  }

  const TABS = [
    { key: "week", label: "Week" }, { key: "classes", label: `Classes & rooms (${project.classes.length})` }, { key: "teachers", label: `Teachers (${project.teachers.length})` },
    { key: "subjects", label: `Subjects (${project.subjects.length})` }, { key: "lessons", label: `Lessons (${project.lessons.length})` }, { key: "generate", label: "Generate" }, { key: "timetables", label: "Timetables" },
  ];
  const setupTab = !["generate", "timetables"].includes(tab);

  return (
    <Screen>
      <style>{CSS}</style>
      <PageHeader
        title="Class timetable"
        desc="Describe the week, classes, teachers and lessons; the generator places every lesson without clashes. Edit by hand, then publish to teachers and students."
        Icon={CalendarClock}
        actions={setupTab ? <Button variant="primary" Icon={Save} loading={saving} disabled={!dirty || saving} onClick={save}>{dirty ? "Save setup" : "Saved"}</Button> : null}
      />
      {error && <div className="dc-alert" role="alert"><AlertTriangle size={16} /><span>{error}</span></div>}
      {notice && <div className="tg-ok" role="status" style={{ marginBottom: 12 }}><CheckCircle2 size={15} />{notice}</div>}

      <Tabs value={tab} onChange={setTab} tabs={TABS} />
      <div style={{ height: 14 }} />

      {tab === "week" && (
        <>
          <Panel title="School days">
            <div className="tg-days" role="group" aria-label="School days">
              {DAY_NAMES.map((d) => {
                const on = project.days.includes(d);
                return <button key={d} type="button" className="tg-chip" aria-pressed={on} onClick={() => up({ days: on ? project.days.filter((x) => x !== d) : DAY_NAMES.filter((x) => x === d || project.days.includes(x)) })}>{d}</button>;
              })}
            </div>
            <p className="tg-note">Changing the days or periods clears availability marks that no longer exist when you save.</p>
          </Panel>
          <Panel title="Periods of the day" desc={`${S} lesson periods a day, ${weekSlots} a week. Breaks and lunch separate them; a double lesson never runs across lunch, and across a break only if the subject allows it.`}>
            <div className="tg-tablewrap">
              <table className="dc-table" data-no-export aria-label="Periods of the day">
                <thead><tr><th>Label</th><th>Starts</th><th>Ends</th><th>Type</th><th /></tr></thead>
                <tbody>
                  {project.periods.map((p, i) => (
                    <tr key={i}>
                      <td><input className="dc-cell-input tg-in" aria-label={`Label of row ${i + 1}`} value={p.label} onChange={(e) => upList("periods", i, { label: e.target.value })} /></td>
                      <td><input className="dc-cell-input tg-in" type="time" aria-label={`Start of ${p.label}`} value={p.start} onChange={(e) => upList("periods", i, { start: e.target.value })} /></td>
                      <td><input className="dc-cell-input tg-in" type="time" aria-label={`End of ${p.label}`} value={p.end} onChange={(e) => upList("periods", i, { end: e.target.value })} /></td>
                      <td>
                        <select className="dc-select" aria-label={`Type of ${p.label}`} value={p.kind} onChange={(e) => upList("periods", i, { kind: e.target.value })}>
                          <option value="lesson">Lesson</option><option value="break">Break</option><option value="lunch">Lunch</option>
                        </select>
                      </td>
                      <td>
                        <div className="tg-picks">
                          <Button size="sm" variant="ghost" Icon={ArrowUp} aria-label="Move up" disabled={i === 0} onClick={() => { const a = [...project.periods]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; up({ periods: a }); }} />
                          <Button size="sm" variant="ghost" Icon={ArrowDown} aria-label="Move down" disabled={i === project.periods.length - 1} onClick={() => { const a = [...project.periods]; [a[i + 1], a[i]] = [a[i], a[i + 1]]; up({ periods: a }); }} />
                          <Button size="sm" variant="ghost" Icon={Trash2} aria-label={`Remove ${p.label}`} onClick={() => removeAt("periods", i)} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="tg-picks" style={{ marginTop: 12 }}>
              <Button Icon={Plus} onClick={() => { const last = project.periods[project.periods.length - 1]; const n = project.periods.filter((x) => x.kind === "lesson").length + 1; up({ periods: [...project.periods, { label: String(n), start: last?.end || "", end: "", kind: "lesson" }] }); }}>Add lesson period</Button>
              <Button Icon={Plus} variant="ghost" onClick={() => { const last = project.periods[project.periods.length - 1]; up({ periods: [...project.periods, { label: "Break", start: last?.end || "", end: "", kind: "break" }] }); }}>Add break</Button>
            </div>
          </Panel>
          <Panel title="Priorities" desc="How hard the generator tries to keep these. Clashes are never allowed whatever you choose.">
            <div className="tg-row">
              {[["classGapWeight", "No free periods in the middle of a class's day"], ["teacherGapWeight", "Few gaps in teachers' days"], ["spreadWeight", "A subject spread over the week"], ["difficultWeight", "Difficult subjects early"]].map(([k, label]) => (
                <label key={k} className="dc-field" htmlFor={`tg-${k}`}>
                  <span className="dc-field-label">{label}</span>
                  <select id={`tg-${k}`} className="dc-select" value={String(project.options?.[k] ?? ({ classGapWeight: 6, teacherGapWeight: 3, spreadWeight: 3, difficultWeight: 2 })[k])} onChange={(e) => up({ options: { ...(project.options || {}), [k]: Number(e.target.value) } })}>
                    {WEIGHTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    {!WEIGHTS.some(([v]) => v === String(project.options?.[k] ?? "")) && project.options?.[k] != null && <option value={String(project.options[k])}>Custom ({project.options[k]})</option>}
                  </select>
                </label>
              ))}
              <label className="dc-field" htmlFor="tg-relax">
                <span className="dc-field-label">When not everything fits</span>
                <select id="tg-relax" className="dc-select" value={project.options?.allowRelax === false ? "no" : "yes"} onChange={(e) => up({ options: { ...(project.options || {}), allowRelax: e.target.value === "yes" } })}>
                  <option value="yes">Relax rules step by step</option>
                  <option value="no">Leave the cards unplaced</option>
                </select>
              </label>
            </div>
          </Panel>
        </>
      )}

      {tab === "classes" && (
        <>
          <Panel title="Classes" desc="Mark periods a class is not in school (for example games afternoon). Free lessons are the periods left after all its lessons." actions={<Button Icon={Plus} onClick={() => addFromCatalog("classes", catalog.classes)}>Add all classes</Button>}>
            {project.classes.length === 0 ? <EmptyState Icon={CalendarClock} title="No classes yet" hint="Add the school's classes, or import lessons from teaching assignments on the Lessons tab." /> : (
              <div className="tg-tablewrap">
                <table className="dc-table" data-no-export aria-label="Classes in the timetable">
                  <thead><tr><th>Class</th><th>Periods a week</th><th>Not available</th><th /></tr></thead>
                  <tbody>
                    {project.classes.map((c, i) => {
                      const load = classLoad[i];
                      return (
                        <React.Fragment key={c.id}>
                          <tr>
                            <td><input className="dc-cell-input tg-in" aria-label="Class name" value={c.name} onChange={(e) => upList("classes", i, { name: e.target.value })} /></td>
                            <td>{load.need} of {load.avail}{load.need > load.avail ? " (too many)" : load.avail - load.need ? `, ${load.avail - load.need} free` : ""}</td>
                            <td>{(c.unavailable || []).length || "None"}</td>
                            <td><div className="tg-picks">
                              <Button size="sm" variant="ghost" onClick={() => setOpenAvail(openAvail === `c${c.id}` ? "" : `c${c.id}`)}>{openAvail === `c${c.id}` ? "Close" : "Availability"}</Button>
                              <Button size="sm" variant="ghost" Icon={Trash2} aria-label={`Remove ${c.name}`} onClick={() => up({ classes: project.classes.filter((_, j) => j !== i), teachers: project.teachers.map((t) => ({ ...t, classIds: (t.classIds || []).filter((x) => x !== c.id) })), lessons: project.lessons.map((l) => ({ ...l, classIds: (l.classIds || []).filter((x) => x !== c.id) })).filter((l) => l.classIds.length) })} />
                            </div></td>
                          </tr>
                          {openAvail === `c${c.id}` && <tr><td colSpan={4}><Availability project={project} who={c.name} value={c.unavailable} onChange={(v) => upList("classes", i, { unavailable: v })} /><p className="tg-note">Red = not available.</p></td></tr>}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {catalog.classes.filter((x) => !project.classes.some((c) => c.id === x.id)).length > 0 && (
              <div style={{ marginTop: 10 }}><ChipPicker label="Add a class" placeholder="Add one class…" options={catalog.classes.filter((x) => !project.classes.some((c) => c.id === x.id))} value={[]} onChange={(ids) => addFromCatalog("classes", catalog.classes.filter((x) => ids.includes(String(x.id))))} /></div>
            )}
          </Panel>
          <Panel title="Rooms" desc="Only rooms that must not be double-booked (labs, workshops, halls). A lesson without a room uses the class's own room." actions={<Button Icon={Plus} onClick={() => up({ rooms: [...project.rooms, { id: newId("R", project.rooms), name: "", capacity: null }] })}>Add room</Button>}>
            {project.rooms.length === 0 ? <p className="tg-note">No shared rooms.</p> : (
              <table className="dc-table" data-no-export aria-label="Rooms">
                <thead><tr><th>Room</th><th>Seats</th><th /></tr></thead>
                <tbody>{project.rooms.map((r, i) => (
                  <tr key={r.id}>
                    <td><input className="dc-cell-input tg-in" aria-label="Room name" placeholder="e.g. Chemistry lab" value={r.name} onChange={(e) => upList("rooms", i, { name: e.target.value })} /></td>
                    <td><input className="dc-cell-input tg-in-xs" type="number" min="1" aria-label="Seats" value={r.capacity ?? ""} onChange={(e) => upList("rooms", i, { capacity: e.target.value === "" ? null : Number(e.target.value) })} /></td>
                    <td><Button size="sm" variant="ghost" Icon={Trash2} aria-label={`Remove ${r.name}`} onClick={() => up({ rooms: project.rooms.filter((_, j) => j !== i), lessons: project.lessons.map((l) => (l.roomId === r.id ? { ...l, roomId: null } : l)) })} /></td>
                  </tr>
                ))}</tbody>
              </table>
            )}
          </Panel>
        </>
      )}

      {tab === "teachers" && (
        <Panel title="Teachers" desc="The classes and subjects each teacher teaches (a lesson then offers only those teachers), periods they cannot teach, the most periods a day, and gaps allowed a day." actions={<div className="tg-picks"><Button onClick={fillTeachesFromLessons} disabled={!project.lessons.length}>Fill classes from lessons</Button><Button Icon={Plus} onClick={() => addFromCatalog("teachers", catalog.teachers)}>Add all teachers</Button></div>}>
          {duplicateTeachers.length > 0 && (
            <div className="tg-warn" role="alert"><AlertTriangle size={16} /><div>
              <b>The same name is listed more than once.</b> The generator treats each entry as a different person, so it can put that teacher in two classes at the same time. Keep one entry, move its lessons to it, and remove the other.
              <ul>{duplicateTeachers.map((list) => <li key={list[0].id}>{list[0].name}: {list.length} entries ({list.map((t) => { const n = project.lessons.filter((l) => (l.teacherIds || []).includes(t.id)).length; return `${n} lesson${n === 1 ? "" : "s"}`; }).join(", ")})</li>)}</ul>
            </div></div>
          )}
          {project.teachers.length === 0 ? <EmptyState Icon={CalendarClock} title="No teachers yet" hint="Add teachers here or import lessons from teaching assignments." /> : (
            <div className="tg-tablewrap">
              <table className="dc-table" data-no-export aria-label="Teachers in the timetable">
                <thead><tr><th>Teacher</th><th>Teaches classes</th><th>Subjects</th><th>Periods a week</th><th>Most a day</th><th>Gaps a day</th><th>Not available</th><th /></tr></thead>
                <tbody>
                  {project.teachers.map((t, i) => {
                    const load = project.lessons.filter((l) => (l.teacherIds || []).includes(t.id)).reduce((a, l) => a + lessonPeriods(l), 0);
                    return (
                      <React.Fragment key={t.id}>
                        <tr>
                          <td>{t.name}</td>
                          <td className="tg-wrap">
                            <ChipPicker label={`Add a class ${t.name} teaches`} placeholder="Add class…" options={project.classes} value={t.classIds || []} onChange={(v) => upList("teachers", i, { classIds: v })} />
                            {!(t.classIds || []).length && <span className="tg-teach-none">Not set: offered for every class</span>}
                          </td>
                          <td className="tg-wrap">
                            <ChipPicker label={`Add a subject ${t.name} teaches`} placeholder="Add subject…" options={project.subjects} value={t.subjectIds || []} onChange={(v) => upList("teachers", i, { subjectIds: v })} />
                            {!(t.subjectIds || []).length && <span className="tg-teach-none">Any subject</span>}
                          </td>
                          <td>{load}</td>
                          <td><input className="dc-cell-input tg-in-xs" type="number" min="1" max={S} aria-label={`Most periods a day for ${t.name}`} placeholder="Any" value={t.maxPerDay ?? ""} onChange={(e) => upList("teachers", i, { maxPerDay: e.target.value === "" ? null : Number(e.target.value) })} /></td>
                          <td><input className="dc-cell-input tg-in-xs" type="number" min="0" max={S} aria-label={`Gaps a day for ${t.name}`} placeholder="1" value={t.maxGapsPerDay ?? ""} onChange={(e) => upList("teachers", i, { maxGapsPerDay: e.target.value === "" ? null : Number(e.target.value) })} /></td>
                          <td>{(t.unavailable || []).length || "None"}</td>
                          <td><div className="tg-picks">
                            <Button size="sm" variant="ghost" onClick={() => setOpenAvail(openAvail === `t${t.id}` ? "" : `t${t.id}`)}>{openAvail === `t${t.id}` ? "Close" : "Availability"}</Button>
                            <Button size="sm" variant="ghost" Icon={Trash2} aria-label={`Remove ${t.name}`} onClick={() => up({ teachers: project.teachers.filter((_, j) => j !== i), lessons: project.lessons.map((l) => ({ ...l, teacherIds: (l.teacherIds || []).filter((x) => x !== t.id) })) })} />
                          </div></td>
                        </tr>
                        {openAvail === `t${t.id}` && <tr><td colSpan={8}><Availability project={project} who={t.name} value={t.unavailable} onChange={(v) => upList("teachers", i, { unavailable: v })} /><p className="tg-note">Red = cannot teach.</p></td></tr>}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {tab === "subjects" && (
        <Panel title="Subjects" desc="Short names show on the grid. Difficult subjects go early in the day. A subject is at most once a day per class unless you allow more." actions={<Button Icon={Plus} onClick={() => addFromCatalog("subjects", catalog.subjects)}>Add all subjects</Button>}>
          {project.subjects.length === 0 ? <EmptyState Icon={CalendarClock} title="No subjects yet" hint="Add subjects here or import lessons from teaching assignments." /> : (
            <div className="tg-tablewrap">
              <table className="dc-table" data-no-export aria-label="Subjects in the timetable">
                <thead><tr><th>Subject</th><th>Short</th><th>Difficult</th><th>Double over a break</th><th>Times a day</th><th /></tr></thead>
                <tbody>{project.subjects.map((s, i) => (
                  <tr key={s.id}>
                    <td>{s.name}</td>
                    <td><input className="dc-cell-input tg-in-xs" maxLength={8} aria-label={`Short name for ${s.name}`} placeholder={s.name.slice(0, 4)} value={s.short || ""} onChange={(e) => upList("subjects", i, { short: e.target.value })} /></td>
                    <td><input type="checkbox" aria-label={`${s.name} is difficult`} checked={!!s.difficult} onChange={(e) => upList("subjects", i, { difficult: e.target.checked })} /></td>
                    <td><input type="checkbox" aria-label={`${s.name} doubles may run over a break`} checked={!!s.doubleOverBreak} onChange={(e) => upList("subjects", i, { doubleOverBreak: e.target.checked })} /></td>
                    <td><input className="dc-cell-input tg-in-xs" type="number" min="1" max="4" aria-label={`Times a day for ${s.name}`} placeholder="1" value={s.maxPerDay ?? ""} onChange={(e) => upList("subjects", i, { maxPerDay: e.target.value === "" ? null : Number(e.target.value) })} /></td>
                    <td><Button size="sm" variant="ghost" Icon={Trash2} aria-label={`Remove ${s.name}`} onClick={() => up({ subjects: project.subjects.filter((_, j) => j !== i), teachers: project.teachers.map((t) => ({ ...t, subjectIds: (t.subjectIds || []).filter((x) => x !== s.id) })), departments: (project.departments || []).map((d) => ({ ...d, subjectIds: (d.subjectIds || []).filter((x) => x !== s.id) })), lessons: project.lessons.filter((l) => l.subjectId !== s.id) })} /></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </Panel>
      )}
      {tab === "subjects" && (
        <Panel title="Departments" desc="Group subjects into departments (for example Sciences: Biology, Chemistry, Physics) to view and print a department timetable showing where each of its teachers is. Every subject can also be viewed on its own without this."
          actions={<Button Icon={Plus} disabled={!project.subjects.length} onClick={() => up({ departments: [...(project.departments || []), { id: newId("D", project.departments || []), name: "", subjectIds: [] }] })}>Add department</Button>}>
          {!(project.departments || []).length ? <p className="tg-note" style={{ margin: 0 }}>No departments yet. A timetable can still be viewed by subject.</p> : (
            <div className="tg-tablewrap">
              <table className="dc-table" data-no-export aria-label="Departments">
                <thead><tr><th>Department</th><th>Subjects</th><th /></tr></thead>
                <tbody>{project.departments.map((d, i) => (
                  <tr key={d.id}>
                    <td><input className="dc-cell-input" maxLength={80} aria-label="Department name" placeholder="Sciences" value={d.name} onChange={(e) => upList("departments", i, { name: e.target.value })} /></td>
                    <td className="tg-wrap"><ChipPicker label={`Add a subject to ${d.name || "the department"}`} placeholder="Add subject…" options={project.subjects} value={d.subjectIds || []} onChange={(v) => upList("departments", i, { subjectIds: v })} /></td>
                    <td><Button size="sm" variant="ghost" Icon={Trash2} aria-label={`Remove ${d.name || "department"}`} onClick={() => removeAt("departments", i)} /></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {tab === "lessons" && (
        <Panel title="Lessons" desc="One row per subject taught to a class: who teaches, periods a week, and how many of them are double lessons. A pattern such as 2111 (one double and three singles) overrides the two numbers." actions={<div className="tg-picks"><Button Icon={Import} onClick={importAssignments}>Import teaching assignments</Button><Button Icon={Plus} variant="primary" disabled={!project.subjects.length || !project.classes.length} onClick={() => up({ lessons: [...project.lessons, { id: newId("L", project.lessons), subjectId: project.subjects[0].id, classIds: [project.classes[0].id], teacherIds: [], roomId: null, perWeek: 4, doubles: 0, pattern: "" }] })}>Add lesson</Button></div>}>
          <div className="tg-help">
            <div><b>Combine classes</b>Add more than one class to a lesson (for example Form 1W and Form 1E for PE). They are taught together.</div>
            <div><b>Split a class</b>Give each part its own lesson with a group, such as Group A and Group B, or Boys and Girls, and give the lessons the same Run together name so the groups are taught at the same time.</div>
            <div><b>Run together</b>Lessons with the same Run together name always get the same periods: options (CRE / IRE, History / Geography) or a class split between teachers. They need the same periods and doubles, and different groups, teachers and rooms.</div>
          </div>
          {jointLessons.length > 0 && (
            <div className="tg-warn" role="alert"><AlertTriangle size={16} /><div>
              <b>{jointLessons.length} joint lesson{jointLessons.length === 1 ? "" : "s"}: several classes on one lesson are taught together, at the same time.</b> That is right for a combined class (for example PE for two streams). If each class has its own lessons with the teacher, separate them, or the teacher will be in all those classes at once.
              <ul>{jointLessons.slice(0, 8).map((l) => <li key={l.id}>{nameOf(project.subjects, l.subjectId)}: {(l.classIds || []).map((c) => nameOf(project.classes, c)).join(", ")}{(l.teacherIds || []).length ? ` · ${(l.teacherIds || []).map((t) => nameOf(project.teachers, t)).join(", ")}` : ""}</li>)}{jointLessons.length > 8 && <li>and {jointLessons.length - 8} more</li>}</ul>
              <div className="tg-picks"><Button size="sm" Icon={Split} onClick={() => separateLessons(jointLessons.map((l) => l.id))}>Separate all into one lesson per class</Button></div>
            </div></div>
          )}
          <datalist id="tg-groups">{groupNames.map((g) => <option key={g} value={g} />)}</datalist>
          <datalist id="tg-together">{togetherNames.map((g) => <option key={g} value={g} />)}</datalist>
          {project.lessons.length === 0 ? <EmptyState Icon={CalendarClock} title="No lessons yet" hint={project.subjects.length && project.classes.length ? "Add lessons, or import them from teaching assignments." : "Add classes and subjects first, or import teaching assignments."} /> : (
            <div className="tg-tablewrap">
              <table className="dc-table tg-lessons" data-no-export aria-label="Lessons">
                <thead><tr><th>Subject</th><th>Class(es)</th><th>Group</th><th>Teacher(s)</th><th>Room</th><th>Periods / week</th><th>Doubles</th><th>Pattern</th><th>Run together</th><th /></tr></thead>
                <tbody>{project.lessons.map((l, i) => {
                  const okLen = !!cardLengths(l);
                  return (
                    <tr key={l.id}>
                      <td><select className="dc-select tg-sel-md" aria-label="Subject" value={l.subjectId} onChange={(e) => upList("lessons", i, { subjectId: e.target.value })}>{project.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></td>
                      <td className="tg-wrap">
                        <ChipPicker label="Add a class" options={project.classes} value={l.classIds || []} onChange={(v) => upList("lessons", i, { classIds: v })} />
                        {(l.classIds || []).length > 1 && <div className="tg-joint"><span className="tg-joint-chip" title="These classes are taught together, at the same time">Joint: taught together</span><Button size="sm" variant="ghost" Icon={Split} onClick={() => separateLessons([l.id])} aria-label={`Separate ${nameOf(project.subjects, l.subjectId)} into one lesson per class`}>Separate</Button></div>}
                      </td>
                      <td><input className="dc-cell-input tg-in-sm" list="tg-groups" maxLength={40} aria-label="Group (empty = whole class)" placeholder="Whole class" value={l.group || ""} onChange={(e) => upList("lessons", i, { group: e.target.value })} /></td>
                      <td className="tg-wrap">
                        <ChipPicker label="Add a teacher" placeholder="Add teacher…" options={project.teachers} offer={project.teachers.filter((t) => teachesLesson(t, l))} value={l.teacherIds || []} onChange={(v) => upList("lessons", i, { teacherIds: v })} />
                        {!project.teachers.some((t) => teachesLesson(t, l) && !(l.teacherIds || []).includes(t.id)) && !(l.teacherIds || []).length && <span className="tg-teach-none">No teacher teaches this class and subject. Set it on the Teachers tab.</span>}
                      </td>
                      <td><select className="dc-select tg-sel-md" aria-label="Room" value={l.roomId || ""} onChange={(e) => upList("lessons", i, { roomId: e.target.value || null })}><option value="">Class room</option>{project.rooms.map((r) => <option key={r.id} value={r.id}>{r.name || r.id}</option>)}</select></td>
                      <td><input className="dc-cell-input tg-in-xs" type="number" min="1" max="40" aria-label="Periods a week" disabled={!!l.pattern} value={l.pattern ? lessonPeriods(l) : l.perWeek} onChange={(e) => upList("lessons", i, { perWeek: Number(e.target.value) })} /></td>
                      <td><input className="dc-cell-input tg-in-xs" type="number" min="0" max="20" aria-label="Double lessons a week" disabled={!!l.pattern} value={l.pattern ? (cardLengths(l) || []).filter((n) => n === 2).length : l.doubles} onChange={(e) => upList("lessons", i, { doubles: Number(e.target.value) })} /></td>
                      <td><input className="dc-cell-input tg-in-xs" aria-label="Lesson pattern" placeholder="2111" value={l.pattern || ""} onChange={(e) => upList("lessons", i, { pattern: e.target.value.replace(/[^1-4]/g, "").slice(0, 20) })} />{!okLen && <span className="tg-note" style={{ color: "var(--destructive)" }}> check</span>}</td>
                      <td><input className="dc-cell-input tg-in-sm" list="tg-together" maxLength={40} aria-label="Run together with (block name)" placeholder="No" value={l.together || ""} onChange={(e) => upList("lessons", i, { together: e.target.value })} />{l.together && project.lessons.some((o) => o !== l && o.together === l.together && (cardLengths(o) || []).join("") !== (cardLengths(l) || []).join("")) && <span className="tg-note" style={{ color: "var(--destructive)" }}> periods differ</span>}</td>
                      <td><Button size="sm" variant="ghost" Icon={Trash2} aria-label="Remove lesson" onClick={() => removeAt("lessons", i)} /></td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
          )}
          {classLoad.length > 0 && (
            <div className="tg-load" aria-label="Periods per class">
              {classLoad.map(({ c, need, avail }) => <span key={c.id} data-over={need > avail}>{c.name}: {need}/{avail}</span>)}
            </div>
          )}
        </Panel>
      )}

      {tab === "generate" && (
        <>
          <Panel title="Check the data" desc="Finds classes or teachers with more periods than the week allows, and lessons that cannot be spread one a day.">
            <div className="tg-bar">
              <div className="tg-bar-l">{dirty ? "You have unsaved changes; they are saved before generating." : "Setup saved."}</div>
              <Button Icon={Eye} onClick={runCheck}>Check</Button>
            </div>
            {problems && problems.length > 0 && (
              <ul className="tg-problems">{problems.map((p, i) => <li key={i} data-l={p.level}><AlertTriangle size={15} />{p.message}</li>)}</ul>
            )}
          </Panel>
          <Panel title="Generate" desc="Most constrained lessons first, each to the best free period; when a lesson cannot be placed the lessons in its way are moved. Takes a few seconds for a large school.">
            <div className="tg-row">
              <label className="dc-field" htmlFor="tg-name"><span className="dc-field-label">Name</span><input id="tg-name" className="dc-input" placeholder="e.g. Term 1 draft" value={genName} onChange={(e) => setGenName(e.target.value)} /></label>
              <label className="dc-field" htmlFor="tg-keep">
                <span className="dc-field-label">Keep locked cards from</span>
                <select id="tg-keep" className="dc-select" value={keepFrom} onChange={(e) => setKeepFrom(e.target.value)}>
                  <option value="">Start fresh</option>
                  {(versions || []).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
              </label>
              <Button variant="primary" Icon={Wand2} loading={generating} disabled={generating || !project.lessons.length} onClick={generate}>Generate timetable</Button>
            </div>
          </Panel>
        </>
      )}

      {tab === "timetables" && !version && (
        <Panel title="Timetables">
          {versions === null ? <Skeleton h={80} /> : versions.length === 0 ? <EmptyState Icon={CalendarClock} title="No timetables yet" hint="Generate one on the Generate tab." /> : (
            <div className="tg-tablewrap">
              <table className="dc-table" aria-label="Generated timetables">
                <thead><tr><th>Name</th><th>Created</th><th>Placed</th><th>Left over</th><th>Status</th><th /></tr></thead>
                <tbody>{versions.map((v) => (
                  <tr key={v.id}>
                    <td>{v.name}</td>
                    <td>{new Date(v.created_at).toLocaleString()}</td>
                    <td>{v.stats ? `${v.stats.placed} of ${v.stats.cards}` : "—"}</td>
                    <td>{v.unplaced}</td>
                    <td>{v.published ? "Published" : "Draft"}</td>
                    <td><div className="tg-picks">
                      <Button size="sm" Icon={Eye} onClick={() => openVersion(v.id)}>Open</Button>
                      <Button size="sm" variant="ghost" Icon={Trash2} aria-label={`Delete ${v.name}`} disabled={v.published} onClick={async () => { try { await API.delete(`/timetable/versions/${v.id}`); loadVersions(); } catch (e) { fail(e, "Could not delete."); } }} />
                    </div></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {tab === "timetables" && version && (() => {
        const vp = version.project;
        const VL = lookups(vp);
        const list = entityList(vp, view.kind);
        const res = version.result;
        const isPub = version.published;
        return (
          <>
            <Panel>
              <div className="tg-bar">
                <div className="tg-bar-l">
                  <Button size="sm" variant="ghost" Icon={Undo2} onClick={() => { setVersion(null); setSelected(""); loadVersions(); }}>All timetables</Button>
                  <strong style={{ color: "var(--text)" }}>{version.name}</strong>
                  <span>{isPub ? "Published to teachers and students" : "Draft"}</span>
                </div>
                <div className="tg-bar-l">
                  {res.canUndoReshuffle && <Button size="sm" variant="ghost" Icon={RotateCcw} loading={busy} onClick={() => reshuffle(true)} title="Go back to the arrangement before the last reshuffle">Undo reshuffle</Button>}
                  <Button size="sm" Icon={Shuffle} loading={busy} onClick={() => (isPub ? setConfirmShuffle(true) : reshuffle())} title="Same lessons, new periods. Locked cards stay where they are.">Reshuffle</Button>
                  <Button size="sm" variant={isPub ? "secondary" : "primary"} Icon={Send} loading={busy} onClick={async () => { const r = await act(() => API.post(`/timetable/versions/${version.id}/publish`, { published: !isPub }), isPub ? "Unpublished." : "Published. Teachers and students now see this timetable."); if (r) setVersion((v) => ({ ...v, published: !isPub })); }}>{isPub ? "Unpublish" : "Publish"}</Button>
                </div>
              </div>
              {confirmShuffle && (
                <div className="tg-confirm" role="alert">
                  <span>This timetable is published: teachers and students will see the new periods straight away. Locked cards stay where they are.</span>
                  <Button size="sm" variant="primary" Icon={Shuffle} onClick={() => reshuffle()}>Reshuffle anyway</Button>
                  <Button size="sm" variant="ghost" onClick={() => setConfirmShuffle(false)}>Cancel</Button>
                </div>
              )}
              <div className="tg-stat" style={{ marginTop: 12 }}>
                <span><b>{res.placements.length}</b>of {res.stats?.cards ?? res.placements.length} cards placed</span>
                <span><b>{(res.unplaced || []).length}</b>left over</span>
                <span><b>{res.stats?.classGaps ?? 0}</b>class gaps</span>
                <span><b>{res.stats?.teacherGaps ?? 0}</b>teacher gaps</span>
              </div>
              {(res.relaxed || []).length > 0 && <p className="tg-note"><Info size={13} /> Rules relaxed to fit everything: {res.relaxed.join("; ")}.</p>}
              {(res.lockProblems || []).length > 0 && <p className="tg-note">Locked cards that could not be kept: {res.lockProblems.map((x) => `${x.cardId} (${x.reason})`).join(", ")}.</p>}
              <div className="tg-dl" role="group" aria-label="Download timetables">
                <span className="tg-dl-l">Download</span>
                <label htmlFor="tg-colour" className="tg-sr">Colour by</label>
                <select id="tg-colour" className="dc-select" value={colourBy} onChange={(e) => setColourBy(e.target.value)} title="What decides each card's colour in the PDF">
                  {COLOUR_BY.map((o) => <option key={o.value} value={o.value}>{o.value === "auto" ? "Colours: automatic" : `Colour by ${o.label.toLowerCase()}`}</option>)}
                </select>
                <Button size="sm" Icon={Download} loading={printing === "view"} disabled={!view.id || !!printing} aria-label="This timetable (PDF)" onClick={() => printPdf("view")}>{view.kind === "class" ? "This class" : view.kind === "teacher" ? "This teacher" : view.kind === "department" ? "This department" : "This room"}</Button>
                <Button size="sm" Icon={Download} variant="ghost" disabled={!view.id} onClick={exportCsv}>CSV</Button>
                <span className="tg-dl-sep" aria-hidden="true" />
                <span className="tg-dl-g">Each:</span>
                <Button size="sm" Icon={Download} variant="ghost" loading={printing === "all-class"} disabled={!vp.classes.length || !!printing} aria-label="Every class timetable (PDF)" onClick={() => printPdf("all-class")}>Classes</Button>
                <Button size="sm" Icon={Download} variant="ghost" loading={printing === "all-teacher"} disabled={!vp.teachers.length || !!printing} aria-label="Every teacher timetable (PDF)" onClick={() => printPdf("all-teacher")}>Teachers</Button>
                {vp.rooms.length > 0 && <Button size="sm" Icon={Download} variant="ghost" loading={printing === "all-room"} disabled={!!printing} aria-label="Every room timetable (PDF)" onClick={() => printPdf("all-room")}>Rooms</Button>}
                <span className="tg-dl-sep" aria-hidden="true" />
                <span className="tg-dl-g">Master:</span>
                <Button size="sm" Icon={Download} variant="ghost" loading={printing === "master-class"} disabled={!vp.classes.length || !!printing} aria-label="Master timetable of all classes (PDF)" onClick={() => printPdf("master-class")}>Classes</Button>
                <Button size="sm" Icon={Download} variant="ghost" loading={printing === "master-teacher"} disabled={!vp.teachers.length || !!printing} aria-label="Master timetable of all teachers (PDF)" onClick={() => printPdf("master-teacher")}>Teachers</Button>
              </div>
            </Panel>

            <Panel>
              <div className="tg-row" style={{ marginBottom: 12 }}>
                <label className="dc-field tg-narrow" htmlFor="tg-kind">
                  <span className="dc-field-label">View by</span>
                  <select id="tg-kind" className="dc-select" value={view.kind} onChange={(e) => { const k = e.target.value; const l = entityList(vp, k); setView({ kind: k, id: l[0] ? l[0].id : "" }); }}>
                    <option value="class">Class</option><option value="teacher">Teacher</option><option value="department">Department</option><option value="room" disabled={!vp.rooms.length}>Room</option>
                  </select>
                </label>
                <label className="dc-field" htmlFor="tg-ent">
                  <span className="dc-field-label">{view.kind === "class" ? "Class" : view.kind === "teacher" ? "Teacher" : view.kind === "department" ? "Department or subject" : "Room"}</span>
                  <select id="tg-ent" className="dc-select" value={view.id} onChange={(e) => setView({ ...view, id: e.target.value })}>
                    {list.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select>
                </label>
              </div>
              {selCard ? (
                <div className="tg-sel" role="status" style={{ marginBottom: 12 }}>
                  <span>Selected <b>{subjectLabel(VL, selCard)}</b> · {selCard.classIds.map((c) => VL.classes.get(c)?.name || c).join(", ")}{selCard.len > 1 ? ` · ${selCard.len} periods` : ""}. Click a free period to move it there, or a busy one to swap.</span>
                  {placedSel && <Button size="sm" variant="ghost" Icon={placedSel.locked ? Unlock : Lock} loading={busy} onClick={() => act(() => API.put(`/timetable/versions/${version.id}/lock`, { cardId: selected, locked: !placedSel.locked }), placedSel.locked ? "Unlocked." : "Locked. It stays here when you regenerate from this timetable.")}>{placedSel.locked ? "Unlock" : "Lock"}</Button>}
                  {placedSel && !placedSel.locked && <Button size="sm" variant="ghost" Icon={X} loading={busy} onClick={async () => { const r = await act(() => API.put(`/timetable/versions/${version.id}/unplace`, { cardId: selected }), "Taken off. It is in the left-over list."); if (r) setSelected(""); }}>Take off</Button>}
                  <Button size="sm" variant="ghost" onClick={() => setSelected("")}>Cancel</Button>
                </div>
              ) : <p className="tg-note" style={{ margin: "0 0 12px" }}>{view.kind === "department" ? "Where each teacher of the department is, period by period. Click a card to select it, then click a period to move it." : "Click a card to select it, then click a period to move it. Dashed cards are locked."}</p>}
              <TimetableGrid project={vp} placements={res.placements} kind={view.kind} id={view.id} selectedCardId={selected}
                onCardClick={(card) => setSelected(selected === card.id ? "" : card.id)} onCellClick={moveTo}
                label={`Timetable for ${(list.find((x) => x.id === view.id) || {}).name || ""}`} />
              <PeriodCounts project={vp} placements={res.placements} kind={view.kind} id={view.id}
                title={view.kind === "class" ? "Periods a week per subject" : view.kind === "teacher" ? "Periods a week per class" : view.kind === "department" ? "Periods a week per class and subject" : "Periods a week in this room"} />
            </Panel>

            {(res.unplaced || []).length > 0 && (
              <Panel title={`Left over (${res.unplaced.length})`} desc="Select a card, then click a period in the grid to place it by hand. The system refuses a period that would cause a clash.">
                <div className="tg-unplaced">
                  {res.unplaced.map((u) => {
                    const c = VL.cards.get(u.cardId);
                    if (!c) return null;
                    return (
                      <button key={u.cardId} type="button" className="tg-uncard" aria-pressed={selected === u.cardId} onClick={() => { setSelected(selected === u.cardId ? "" : u.cardId); if (c.classIds[0] && view.kind === "class") setView({ kind: "class", id: c.classIds[0] }); }}>
                        <b>{subjectLabel(VL, c)}</b>{c.len > 1 ? ` (${c.len} periods)` : ""}
                        <small>{c.classIds.map((x) => VL.classes.get(x)?.name || x).join(", ")} · {c.teacherIds.map((x) => VL.teachers.get(x)?.name || x).join(", ") || "no teacher"}</small>
                        <small>{u.reason}</small>
                      </button>
                    );
                  })}
                </div>
              </Panel>
            )}
          </>
        );
      })()}
    </Screen>
  );
}
