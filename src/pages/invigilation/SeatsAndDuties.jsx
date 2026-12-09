/* Invigilation ▸ Seats & duties (update 48)
   For the exam rooms of one main examination (or "every offline paper"):
     • rooms grouped into BLOCKS; each block has a supervisor (fixed, or rotated daily).
       Supervisors look after blocks, never invigilate rooms.
     • SEATS per room, and seat allocation by admission number, assessment number,
       class by class, or random.
     • a student : invigilator RATIO (1 : 20 and a room of 40 = 2 invigilators).
     • invigilators FIXED (one arrangement for the whole exam) or ROTATED every exam day.
     • people left out: every admin account automatically, plus the people ticked here
       (e.g. principal, bursar). Their names never appear on the schedule.
     • two PDF reports: seat allocation (one page per room) and the invigilation schedule.
   Backend: /api/offline-exams/admin/plan* (services/offlineExams/planService.js).
   Every control sits at the top of its panel (UI_RULES §5). */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  LayoutGrid, Users, Armchair, CalendarRange, RefreshCw, Plus, Trash2, Download, Wand2, AlertTriangle, Info, Shuffle, Save, Search,
} from "lucide-react";
import API from "../../api";
import { Panel, Button, Badge, MetricStrip, EmptyState, Skeleton, useConfirm } from "../../components/dashboard/DashboardKit";

const BASE = "/offline-exams/admin/plan";
const get = (url, config = {}) => API.get(url, { ...config, noCache: true });
const errMsg = (e, fallback = "Something went wrong. Try again.") => {
  if (e?.response?.data?.message) return e.response.data.message;
  if (e?.isAxiosError && !e.response) return "Could not reach the school server. Check your connection and try again.";
  return e?.message && !/status code/i.test(e.message) ? e.message : fallback;
};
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
const ROLE = { teacher: "Teacher", admin: "Admin", module_admin: "Module admin", sub_admin: "Staff", sub_admin_2: "Staff", staff: "Staff" };
const ORDER = [
  { key: "adm", label: "Admission number" },
  { key: "assessment", label: "Assessment number" },
  { key: "class", label: "Class by class" },
  { key: "random", label: "Random" },
];
const STATUS = {
  pool: { tone: "success", label: "Invigilates" },
  supervisor: { tone: "info", label: "Supervisor" },
  admin: { tone: undefined, label: "Admin · left out" },
  excluded: { tone: "warning", label: "Not invigilating" },
};

function Note({ tone, children }) {
  return <div className="iv-note" data-tone={tone}>{tone === "warning" ? <AlertTriangle size={16} /> : <Info size={16} />}<span>{children}</span></div>;
}
function ErrorLine({ children }) {
  return <div className="dc-alert" role="alert" style={{ margin: 0 }}><AlertTriangle size={16} /><span>{children}</span></div>;
}

export default function SeatsAndDuties({ notify, mainExams, exam, setExam }) {
  const scope = exam || "all";
  const [view, setView] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null);
  const ask = useConfirm();

  const q = `?exam=${encodeURIComponent(scope)}`;
  const load = useCallback(async () => {
    try { setView((await get(`${BASE}${q}`)).data); setError(""); }
    catch (e) { setError(errMsg(e, "The plan could not be loaded.")); }
  }, [q]);
  useEffect(() => { setView(null); load(); }, [load]);

  const run = async (key, fn, ok) => {
    setBusy(key);
    try { const r = await fn(); if (r?.data?.scope) setView(r.data); if (ok) notify(typeof ok === "function" ? ok(r?.data) : ok); return r; }
    catch (e) { notify(errMsg(e), "error"); return null; }
    finally { setBusy(null); }
  };
  const report = async (kind) => {
    setBusy(`r-${kind}`);
    try {
      const r = await API.get(`${BASE}/report/${kind}${q}`, { responseType: "blob", noCache: true });
      saveBlob(r.data, fileName(r, kind === "seats" ? "Seat-allocation.pdf" : "Invigilation-schedule.pdf"));
    } catch (e) { notify(await blobErr(e, "The report could not be made."), "error"); }
    finally { setBusy(null); }
  };
  const generate = async () => {
    const s = view?.settings;
    const msg = s?.inv_mode === "rotation"
      ? "Make the invigilation schedule? Invigilators change rooms every exam day. Invigilators set by hand in these rooms are replaced by the schedule."
      : "Make the invigilation schedule? People you already put in a room stay there (unless they are left out or are supervisors); the ratio decides how many more each room gets.";
    if (!(await ask(msg, { confirmLabel: "Make schedule" }))) return;
    await run("gen", () => API.post(`${BASE}/schedule${q}`), "Invigilation schedule made.");
  };

  const examName = scope === "all" ? "Every offline paper" : (mainExams || []).find((m) => String(m.id) === String(scope))?.name || view?.scope?.exam_name || "Main examination";

  return (
    <div className="iv-stack">
      <Note>Group rooms into blocks, set the seats in each room, choose who invigilates, then make the schedule. Admin accounts never invigilate. Supervisors are given blocks, not rooms, and look after the invigilators of every room in their block.</Note>
      <Panel
        title="Seats & duties"
        Icon={LayoutGrid}
        desc={examName}
        actions={(
          <div className="iv-toolbar">
            <select className="dc-input" aria-label="Exam" value={scope} onChange={(e) => setExam(e.target.value === "all" ? null : e.target.value)} style={{ minWidth: 200 }}>
              <option value="all">Every offline paper</option>
              {(mainExams || []).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
            <Button size="sm" variant="primary" Icon={Wand2} loading={busy === "gen"} disabled={!view || !view.rooms.length} onClick={generate}>Make schedule</Button>
            <Button size="sm" Icon={Download} loading={busy === "r-seats"} disabled={!view || !view.rooms.length} onClick={() => report("seats")}>Seat allocation PDF</Button>
            <Button size="sm" Icon={Download} loading={busy === "r-schedule"} disabled={!view?.schedule} onClick={() => report("schedule")}>Schedule PDF</Button>
            <Button size="sm" variant="ghost" Icon={RefreshCw} onClick={load} aria-label="Reload" />
          </div>
        )}
        bodyStyle={{ padding: 20 }}
      >
        {error ? <ErrorLine>{error}</ErrorLine> : !view ? <Skeleton h={90} /> : (
          <div className="iv-stack" style={{ gap: 12 }}>
            <MetricStrip items={[
              { label: "Students in rooms", value: view.totals.students, Icon: Users },
              { label: "Seats", value: view.totals.seats, Icon: Armchair },
              { label: `Invigilators needed (1 : ${view.settings.ratio})`, value: view.totals.need, suffix: ` / ${view.totals.pool} available`, Icon: Users },
              { label: "Supervisors", value: view.totals.supervisors, suffix: ` / ${view.blocks.filter((b) => b.rooms.length).length} blocks`, Icon: LayoutGrid },
            ]} />
            {!view.rooms.length && <Note tone="warning">There are no exam rooms for {examName} yet. Add them on the Exam rooms tab.</Note>}
            {view.warnings.map((w) => <Note key={w.code} tone="warning">{w.text}</Note>)}
            {view.stale && <Note tone="warning">Rooms, students or rules changed after the schedule was made. Make the schedule again before printing it.</Note>}
          </div>
        )}
      </Panel>
      {view && (
        <>
          <RulesPanel view={view} run={run} busy={busy} q={q} />
          <BlocksPanel view={view} run={run} busy={busy} q={q} ask={ask} />
          <PeoplePanel view={view} run={run} busy={busy} q={q} />
          <SeatsPanel view={view} run={run} busy={busy} q={q} ask={ask} />
          <SchedulePanel view={view} run={run} busy={busy} q={q} ask={ask} />
        </>
      )}
    </div>
  );
}

/* ---------- rules: ratio, fixed / rotation, exam days ---------- */
function RulesPanel({ view, run, busy, q }) {
  const s = view.settings;
  const [form, setForm] = useState(() => ({ ratio: s.ratio, inv_mode: s.inv_mode, sup_mode: s.sup_mode, days: s.days.join(", ") }));
  const dirty = Number(form.ratio) !== s.ratio || form.inv_mode !== s.inv_mode || form.sup_mode !== s.sup_mode || form.days !== s.days.join(", ");
  const save = (e) => {
    e?.preventDefault();
    const days = form.days.split(/[\s,;]+/).map((d) => d.trim()).filter(Boolean);
    const bad = days.filter((d) => !/^\d{4}-\d{2}-\d{2}$/.test(d));
    if (bad.length) { run("rules", () => Promise.reject(new Error(`Write exam days as YYYY-MM-DD (not ${bad[0]}).`))); return; }
    run("rules", () => API.put(`${BASE}/settings${q}`, { ratio: Number(form.ratio), inv_mode: form.inv_mode, sup_mode: form.sup_mode, days }), "Rules saved. Make the schedule again to use them.");
  };
  const choice = (key, value, label, hint) => (
    <label className="iv-choice" data-on={form[key] === value ? "" : undefined}>
      <input type="radio" name={key} checked={form[key] === value} onChange={() => setForm((f) => ({ ...f, [key]: value }))} />
      <span><strong>{label}</strong><span className="iv-sub" style={{ display: "block" }}>{hint}</span></span>
    </label>
  );
  return (
    <Panel title="Rules" Icon={Users} desc="How many invigilators each room needs, and whether people stay or rotate." bodyStyle={{ padding: 20 }}
      actions={<Button size="sm" variant="primary" Icon={Save} loading={busy === "rules"} disabled={!dirty} onClick={save}>Save rules</Button>}>
      <form onSubmit={save} className="iv-stack" style={{ gap: 18 }}>
        <label className="dc-field" style={{ maxWidth: 360 }}>
          <span className="dc-field-label">Students per invigilator</span>
          <span className="iv-toolbar"><span>1 invigilator for every</span>
            <input className="dc-input" type="number" min={1} max={500} value={form.ratio} onChange={(e) => setForm((f) => ({ ...f, ratio: e.target.value }))} style={{ width: 90 }} aria-label="Students per invigilator" />
            <span>students</span></span>
          <span className="iv-sub">A room of 40 at 1 : 20 gets 2 invigilators; a room of 41 gets 3.</span>
        </label>
        <div className="iv-grid">
          <div className="iv-stack" style={{ gap: 10 }}>
            <div className="dc-field-label">Invigilators</div>
            {choice("inv_mode", "fixed", "Fixed", "The same invigilators stay in the same room for the whole exam.")}
            {choice("inv_mode", "rotation", "Rotate every exam day", "A new arrangement each exam day: fair shares, and nobody keeps the same room two days running when it can be avoided.")}
          </div>
          <div className="iv-stack" style={{ gap: 10 }}>
            <div className="dc-field-label">Block supervisors</div>
            {choice("sup_mode", "fixed", "Fixed", "Each block keeps its supervisor for the whole exam.")}
            {choice("sup_mode", "rotation", "Rotate every exam day", "Supervisors move between blocks each exam day.")}
          </div>
        </div>
        <div className="dc-field">
          <span className="dc-field-label">Exam days</span>
          <div className="iv-toolbar" style={{ gap: 6 }}>
            {view.days.detected.length ? view.days.detected.map((d) => <Badge key={d}>{d}</Badge>) : <span className="iv-sub">None found on the timetable.</span>}
          </div>
          <span className="iv-sub">Taken from the exam timetable. Add other days below if needed (YYYY-MM-DD, separated by commas). Rotation uses these days.</span>
          <input className="dc-input" value={form.days} onChange={(e) => setForm((f) => ({ ...f, days: e.target.value }))} placeholder="e.g. 2026-12-07, 2026-12-08" aria-label="Extra exam days" />
        </div>
      </form>
    </Panel>
  );
}

/* ---------- blocks + rooms (seats, block) ---------- */
function BlocksPanel({ view, run, busy, q, ask }) {
  const [name, setName] = useState("");
  const [seats, setSeats] = useState({});
  const supervisors = view.people.filter((p) => p.status === "supervisor");
  const addBlock = async (e) => {
    e?.preventDefault();
    if (!name.trim()) return;
    const r = await run("block-add", () => API.post(`${BASE}/blocks${q}`, { name: name.trim() }), `${name.trim()} added.`);
    if (r) setName("");
  };
  const roomField = (r, body, msg) => run(`room-${r.id}`, () => API.put(`${BASE}/rooms/${r.id}`, body), msg);
  const saveSeats = (r) => {
    const v = seats[r.id];
    if (v === undefined || String(v) === String(r.seats ?? "")) return;
    roomField(r, { seats: v === "" ? null : Number(v) }, `${r.name}: ${v || "no"} seats.`).then(() => setSeats((s) => { const n = { ...s }; delete n[r.id]; return n; }));
  };
  const removeBlock = async (b) => {
    if (!(await ask(`Delete the block ${b.name}? Its rooms stay, but are no longer in a block.`, { confirmLabel: "Delete block", danger: true }))) return;
    run(`block-del-${b.id}`, () => API.delete(`${BASE}/blocks/${b.id}`), `${b.name} deleted.`);
  };
  return (
    <Panel title="Blocks and rooms" Icon={LayoutGrid} desc="Put each room in a block and set its seats. Each block has one supervisor." bodyStyle={{ padding: 20 }}
      actions={(
        <form className="iv-toolbar" onSubmit={addBlock}>
          <input className="dc-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="New block, e.g. Science Block" maxLength={120} aria-label="New block name" style={{ minWidth: 200 }} />
          <Button size="sm" type="submit" variant="primary" Icon={Plus} loading={busy === "block-add"} disabled={!name.trim()}>Add block</Button>
        </form>
      )}>
      <div className="iv-stack" style={{ gap: 18 }}>
        {view.blocks.length > 0 && (
          <div className="dc-table-wrap">
            <table className="dc-table" aria-label="Blocks" data-no-export="">
              <thead><tr><th>Block</th><th>Rooms</th><th>Supervisor{view.settings.sup_mode === "rotation" ? " (rotates daily)" : ""}</th><th aria-label="Actions" /></tr></thead>
              <tbody>
                {view.blocks.map((b) => (
                  <tr key={b.id}>
                    <td style={{ fontWeight: 600 }}>{b.name}</td>
                    <td>{b.rooms.length ? b.rooms.map((id) => view.rooms.find((r) => r.id === id)?.name).filter(Boolean).join(", ") : <Badge tone="warning">No rooms</Badge>}</td>
                    <td>
                      {view.settings.sup_mode === "rotation" ? <span className="iv-sub">Chosen each day from the supervisors</span> : (
                        <select className="dc-input" value={b.supervisor || ""} disabled={busy === `block-${b.id}`} aria-label={`Supervisor of ${b.name}`}
                          onChange={(e) => run(`block-${b.id}`, () => API.put(`${BASE}/blocks/${b.id}`, { supervisor: e.target.value || null }), "Supervisor saved.")}>
                          <option value="">{supervisors.length ? "Any supervisor (chosen when the schedule is made)" : "Tick supervisors under People first"}</option>
                          {supervisors.map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}
                        </select>
                      )}
                    </td>
                    <td style={{ textAlign: "right" }}><Button size="sm" variant="ghost" Icon={Trash2} aria-label={`Delete ${b.name}`} loading={busy === `block-del-${b.id}`} onClick={() => removeBlock(b)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!view.rooms.length ? <EmptyState Icon={LayoutGrid} title="No exam rooms for this exam" hint="Add the rooms on the Exam rooms tab, then come back to set seats and blocks." /> : (
          <div className="dc-table-wrap">
            <table className="dc-table" aria-label="Rooms, seats and blocks" data-no-export="">
              <thead><tr><th>Room</th><th>Block</th><th>Seats</th><th>Students</th><th>Invigilators needed</th></tr></thead>
              <tbody>
                {view.rooms.map((r) => (
                  <tr key={r.id}>
                    <td style={{ fontWeight: 600 }}>{r.name}</td>
                    <td>
                      <select className="dc-input" value={r.block_id || ""} disabled={busy === `room-${r.id}`} aria-label={`Block of ${r.name}`}
                        onChange={(e) => roomField(r, { block_id: e.target.value ? Number(e.target.value) : null }, `${r.name} moved.`)}>
                        <option value="">No block</option>
                        {view.blocks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                      </select>
                    </td>
                    <td>
                      <input className="dc-input" type="number" min={0} max={2000} style={{ width: 96 }} aria-label={`Seats in ${r.name}`}
                        value={seats[r.id] ?? (r.seats ?? "")} placeholder="—"
                        onChange={(e) => setSeats((s) => ({ ...s, [r.id]: e.target.value }))} onBlur={() => saveSeats(r)}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); saveSeats(r); } }} />
                    </td>
                    <td>{r.students}{r.seats && r.students > r.seats ? <> <Badge tone="danger">over by {r.students - r.seats}</Badge></> : null}</td>
                    <td>{r.need}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Panel>
  );
}

/* ---------- people: supervisors and those left out ---------- */
function PeoplePanel({ view, run, busy, q }) {
  const [sup, setSup] = useState(() => new Set(view.settings.supervisors));
  const [exc, setExc] = useState(() => new Set(view.settings.excluded));
  const [search, setSearch] = useState("");
  const dirty = sup.size !== view.settings.supervisors.length || exc.size !== view.settings.excluded.length
    || view.settings.supervisors.some((k) => !sup.has(k)) || view.settings.excluded.some((k) => !exc.has(k));
  const shown = useMemo(() => {
    const s = search.trim().toLowerCase();
    return view.people.filter((p) => !s || String(p.name).toLowerCase().includes(s) || String(ROLE[p.role] || p.role || "").toLowerCase().includes(s));
  }, [view.people, search]);
  const toggle = (set, setter, other, otherSetter, key) => {
    const n = new Set(set);
    if (n.has(key)) n.delete(key); else { n.add(key); if (other.has(key)) { const o = new Set(other); o.delete(key); otherSetter(o); } }
    setter(n);
  };
  const save = () => run("people", () => API.put(`${BASE}/settings${q}`, { supervisors: [...sup], excluded: [...exc] }), "People saved. Make the schedule again to use them.");
  const isAdmin = (p) => p.kind === "staff" && ["admin", "module_admin"].includes(String(p.role || "").toLowerCase());
  return (
    <Panel title="People" Icon={Users} desc={`${view.totals.pool} invigilate · ${view.totals.supervisors} supervise · ${view.totals.left_out} left out`} bodyStyle={{ padding: 20 }}
      actions={(
        <div className="iv-toolbar">
          <span className="dc-input" style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "0 10px" }}>
            <Search size={14} aria-hidden="true" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search people" aria-label="Search people" style={{ border: 0, outline: 0, background: "transparent", minWidth: 140, height: 32 }} />
          </span>
          <Button size="sm" variant="primary" Icon={Save} loading={busy === "people"} disabled={!dirty} onClick={save}>Save people</Button>
        </div>
      )}>
      <div className="iv-stack" style={{ gap: 12 }}>
        <Note>Admin accounts are left out automatically. Tick <strong>Not invigilating</strong> for anyone else who should never appear (e.g. principal, bursar). Tick <strong>Supervisor</strong> for the people who look after blocks; they never invigilate rooms.</Note>
        <div className="dc-table-wrap">
          <table className="dc-table" aria-label="Invigilation people" data-no-export="">
            <thead><tr><th>Name</th><th>Role</th><th>Supervisor</th><th>Not invigilating</th><th>Now</th></tr></thead>
            <tbody>
              {shown.map((p) => {
                const st = sup.has(p.key) ? "supervisor" : exc.has(p.key) ? "excluded" : isAdmin(p) ? "admin" : "pool";
                return (
                  <tr key={p.key}>
                    <td style={{ fontWeight: 600 }}>{p.name}</td>
                    <td>{ROLE[p.role] || p.role || "Staff"}</td>
                    <td><input type="checkbox" checked={sup.has(p.key)} onChange={() => toggle(sup, setSup, exc, setExc, p.key)} aria-label={`${p.name} is a supervisor`} /></td>
                    <td>{isAdmin(p) && !exc.has(p.key) ? <span className="iv-sub">Automatic</span> : <input type="checkbox" checked={exc.has(p.key)} onChange={() => toggle(exc, setExc, sup, setSup, p.key)} aria-label={`${p.name} does not invigilate`} />}</td>
                    <td><Badge tone={STATUS[st].tone}>{STATUS[st].label}</Badge></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </Panel>
  );
}

/* ---------- seat allocation ---------- */
function SeatsPanel({ view, run, busy, q, ask }) {
  const [order, setOrder] = useState(view.settings.seat_order || "adm");
  const [source, setSource] = useState("keep");
  const [classes, setClasses] = useState([]);
  const [picked, setPicked] = useState(() => new Set());
  useEffect(() => { get("/offline-exams/admin/student-picker").then((r) => setClasses(r.data.classes || [])).catch(() => {}); }, []);
  const go = async () => {
    if (source !== "keep" && !(await ask(source === "classes"
      ? `Seat every student of ${picked.size} class${picked.size === 1 ? "" : "es"} across the rooms? This replaces the students now in the rooms of this exam.`
      : "Spread the students now in the rooms across all rooms by seats? Students may move to another room.", { confirmLabel: "Allocate seats" }))) return;
    run("seats", () => API.post(`${BASE}/seats${q}`, { order, source, classes: [...picked] }), (d) => `${d?.seated ?? 0} students seated.`);
  };
  const choice = (value, label, hint) => (
    <label className="iv-choice" data-on={source === value ? "" : undefined}>
      <input type="radio" name="seat-source" checked={source === value} onChange={() => setSource(value)} />
      <span><strong>{label}</strong><span className="iv-sub" style={{ display: "block" }}>{hint}</span></span>
    </label>
  );
  return (
    <Panel title="Seat allocation" Icon={Armchair} desc="Number the seats, room by room (blocks in order, then rooms by name)." bodyStyle={{ padding: 20 }}
      actions={(
        <div className="iv-toolbar">
          <select className="dc-input" value={order} onChange={(e) => setOrder(e.target.value)} aria-label="Seat order">
            {ORDER.map((o) => <option key={o.key} value={o.key}>By {o.label.toLowerCase()}</option>)}
          </select>
          <Button size="sm" variant="primary" Icon={order === "random" ? Shuffle : Armchair} loading={busy === "seats"}
            disabled={!view.rooms.length || (source === "classes" && !picked.size)} onClick={go}>Allocate seats</Button>
        </div>
      )}>
      <div className="iv-stack" style={{ gap: 12 }}>
        <div className="iv-grid">
          {choice("keep", "Keep students in their rooms", "Only the seat numbers change, in the order chosen above.")}
          {choice("rooms", "Spread the students across the rooms", "The students already in these rooms are re-seated room after room, up to each room's seats.")}
          {choice("classes", "Seat whole classes", "Every student of the ticked classes is seated room after room. Choose \"class by class\" to keep classes together, or \"random\" to mix them.")}
        </div>
        {source === "classes" && (
          <div className="iv-toolbar" style={{ gap: 6 }}>
            {classes.length ? classes.map((c) => (
              <label key={c} className="dc-badge" style={{ cursor: "pointer", display: "inline-flex", gap: 6, alignItems: "center" }}>
                <input type="checkbox" checked={picked.has(c)} onChange={() => setPicked((s) => { const n = new Set(s); if (n.has(c)) n.delete(c); else n.add(c); return n; })} />{c}
              </label>
            )) : <span className="iv-sub">No classes found.</span>}
          </div>
        )}
        <span className="iv-sub">If the seats are not enough, nothing is changed and you are told how many more seats are needed.</span>
      </div>
    </Panel>
  );
}

/* ---------- the schedule ---------- */
function SchedulePanel({ view, run, busy, q, ask }) {
  const s = view.schedule;
  const clear = async () => {
    if (!(await ask("Clear the invigilation schedule? Rotating invigilators lose access to rooms until a new schedule is made.", { confirmLabel: "Clear", danger: true }))) return;
    run("clear", () => API.delete(`${BASE}/schedule${q}`), "Schedule cleared.");
  };
  return (
    <Panel title="Invigilation schedule" Icon={CalendarRange}
      desc={s ? `Invigilators ${s.inv_mode === "rotation" ? "rotate daily" : "fixed"} · supervisors ${s.sup_mode === "rotation" ? "rotate daily" : "fixed"}${view.generated_at ? ` · made ${new Date(view.generated_at).toLocaleString()}` : ""}` : "Not made yet"}
      actions={s && <Button size="sm" variant="ghost" Icon={Trash2} loading={busy === "clear"} onClick={clear}>Clear</Button>}
      bodyStyle={{ padding: 20 }}>
      {!s ? <EmptyState Icon={CalendarRange} title="No schedule yet" hint="Set the rules, blocks, seats and people, then press Make schedule at the top." /> : (
        <div className="iv-stack" style={{ gap: 20 }}>
          {s.warnings.map((w) => <Note key={w.code} tone="warning">{w.text}</Note>)}
          {s.days.map((d) => (
            <div key={d.day || "all"} className="iv-stack" style={{ gap: 8 }}>
              <div style={{ fontWeight: 700 }}>{d.label}</div>
              <div className="dc-table-wrap">
                <table className="dc-table" aria-label={`Invigilation schedule ${d.label}`}>
                  <thead><tr><th>Block</th><th>Supervisor</th><th>Room</th><th>Students</th><th>Invigilators</th></tr></thead>
                  <tbody>
                    {d.blocks.flatMap((b) => b.rooms.map((r, i) => (
                      <tr key={`${b.id}-${r.id}`}>
                        <td style={{ fontWeight: 600 }}>{i === 0 ? b.name : ""}</td>
                        <td>{i === 0 ? (b.supervisor ? b.supervisor.name : b.id ? <Badge tone="warning">None</Badge> : "") : ""}</td>
                        <td>{r.name}</td>
                        <td>{r.students}</td>
                        <td>{r.invigilators.map((p) => p.name).join(", ") || (r.need ? "" : "—")}{r.short ? <> <Badge tone="danger">{r.short} more needed</Badge></> : null}</td>
                      </tr>
                    )))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
          {s.duties.length > 0 && (
            <div className="iv-stack" style={{ gap: 8 }}>
              <div style={{ fontWeight: 700 }}>Duties per person</div>
              <div className="dc-table-wrap">
                <table className="dc-table" aria-label="Duties per person">
                  <thead><tr><th>Name</th><th>Invigilation</th><th>Supervision</th></tr></thead>
                  <tbody>{s.duties.map((p) => <tr key={p.key}><td>{p.name}</td><td>{p.invigilate}</td><td>{p.supervise}</td></tr>)}</tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}
