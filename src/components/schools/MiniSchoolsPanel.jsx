import React, { useCallback, useEffect, useMemo, useState } from "react";
import { School, Plus, Users, Pencil, Trash2, RotateCcw, Search, UserPlus, UserMinus, FlaskConical, X } from "lucide-react";
import { Panel, Button, Badge, TopActions, EmptyState, StatusCard } from "../dashboard/DashboardKit";
import { errText, fmtDay } from "../live/liveUtil";

/* =========================================================================
   Finance → Schools → Mini schools (update 53)
   Mark one school as a MOCK school (type its key), then make MINI SCHOOLS in
   it: a name, a school type (Primary, Junior, Senior, TVET, TTC, Cambridge,
   IB, …) and a motto. Put existing teachers, students and office accounts in
   each one. Nothing is cleared or copied: they keep their usernames and
   passwords, and see the mini school's name and type after signing in.
   Removing a mini school only ends the grouping; Restore within 30 days.
   Backend: /api/schools-registry/desk/:key/{mock,mini,people,classes}.
========================================================================= */
const Muted = ({ children, style }) => <div style={{ color: "var(--text-muted)", fontSize: 12.5, ...style }}>{children}</div>;
function Field({ label, hint, children }) {
  return <label className="dc-field"><span className="dc-field-label">{label}</span>{children}{hint && <Muted>{hint}</Muted>}</label>;
}
const SOURCE_LABEL = { Students: "Students", Teachers: "Teachers", Users: "Office accounts" };
const keyOf = (p) => `${p.source}:${p.id}`;
const cell = { padding: "7px 6px" };

function PeopleManager({ api, base, mini, minis, notify, onChanged, onClose }) {
  const [members, setMembers] = useState(null);
  const [source, setSource] = useState("Students");
  const [cls, setCls] = useState("");
  const [classes, setClasses] = useState([]);
  const [q, setQ] = useState("");
  const [found, setFound] = useState([]);
  const [pick, setPick] = useState({});
  const [out, setOut] = useState({});
  const [busy, setBusy] = useState("");
  const nameOf = useMemo(() => Object.fromEntries(minis.map((m) => [m.id, m.name])), [minis]);

  const loadMembers = useCallback(() => api.get(`${base}/mini/${mini.id}/members`).then((r) => setMembers(r.data.members)).catch((e) => notify(errText(e), "error")), [api, base, mini.id, notify]);
  useEffect(() => { loadMembers(); }, [loadMembers]);
  useEffect(() => { api.get(`${base}/classes`).then((r) => setClasses(r.data.classes)).catch(() => setClasses([])); }, [api, base]);
  const fetchPeople = useCallback((text) => api.get(`${base}/people`, { params: { source, q: text, class: source === "Students" ? cls : "" } })
    .then((r) => { setFound(r.data.people); setPick({}); }).catch((e) => notify(errText(e), "error")), [api, base, source, cls, notify]);
  const find = () => { setBusy("find"); fetchPeople(q).finally(() => setBusy("")); };
  // a new list type or class: show its people straight away (the search box keeps its words for Search)
  useEffect(() => { fetchPeople(""); }, [fetchPeople]);

  const add = async (list) => {
    if (!list.length) return;
    setBusy("add");
    try { const r = await api.post(`${base}/mini/${mini.id}/members`, { add: list.map((p) => ({ source: p.source, id: p.id })) }); notify(r.data.message); await loadMembers(); find(); onChanged(); }
    catch (e) { notify(errText(e), "error"); }
    setBusy("");
  };
  const takeOut = async () => {
    const list = (members || []).filter((m) => out[keyOf(m)]);
    if (!list.length) return;
    setBusy("out");
    try { const r = await api.post(`${base}/mini/${mini.id}/members`, { remove: list.map((p) => ({ source: p.source, id: p.id })) }); notify(r.data.message); setOut({}); await loadMembers(); find(); onChanged(); }
    catch (e) { notify(errText(e), "error"); }
    setBusy("");
  };
  const picked = found.filter((p) => pick[keyOf(p)]);

  return (
    <Panel title={`People in ${mini.name}`} Icon={Users} desc="Put existing people in this mini school. They keep their usernames and passwords. A person can be in one mini school at a time.">
      <TopActions><Button Icon={X} onClick={onClose}>Close</Button></TopActions>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
        <div>
          <b>In this mini school ({members ? members.length : "…"})</b>
          {!members ? <Muted>Loading…</Muted> : !members.length ? <EmptyState title="Nobody yet" hint="Find people on the right and add them." /> : (
            <div style={{ maxHeight: 420, overflow: "auto", marginTop: 8 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <tbody>{members.map((m) => (
                  <tr key={keyOf(m)} style={{ borderTop: "1px solid var(--border)" }}>
                    <td style={cell}><input type="checkbox" aria-label={`Take out ${m.name}`} checked={!!out[keyOf(m)]} onChange={(e) => setOut((o) => ({ ...o, [keyOf(m)]: e.target.checked }))} /></td>
                    <td style={cell}><b>{m.name}</b><Muted>{SOURCE_LABEL[m.source]} · {m.username}{m.detail ? ` · ${m.detail}` : ""}</Muted></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
          <div style={{ marginTop: 8 }}><Button size="sm" Icon={UserMinus} disabled={!Object.values(out).some(Boolean)} loading={busy === "out"} onClick={takeOut}>Take out selected</Button></div>
        </div>
        <div>
          <b>Find people</b>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "8px 0" }}>
            <select className="dc-input" style={{ width: "auto" }} value={source} onChange={(e) => setSource(e.target.value)} aria-label="Who">
              {Object.entries(SOURCE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            {source === "Students" && (
              <select className="dc-input" style={{ width: "auto" }} value={cls} onChange={(e) => setCls(e.target.value)} aria-label="Class">
                <option value="">All classes</option>
                {classes.map((c) => <option key={c.name} value={c.name}>{c.name} ({c.n})</option>)}
              </select>
            )}
            <span className="dc-input-wrap" style={{ position: "relative", flex: 1, minWidth: 160 }}>
              <Search size={15} style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
              <input className="dc-input" style={{ paddingLeft: 34 }} placeholder="Name, username or number" aria-label="Search people" value={q}
                onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); find(); } }} />
            </span>
            <Button size="sm" Icon={Search} loading={busy === "find"} onClick={find}>Search</Button>
          </div>
          <div style={{ maxHeight: 380, overflow: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <tbody>{found.map((p) => (
                <tr key={keyOf(p)} style={{ borderTop: "1px solid var(--border)" }}>
                  <td style={cell}><input type="checkbox" aria-label={`Pick ${p.name}`} checked={!!pick[keyOf(p)]} disabled={p.mini_id === mini.id} onChange={(e) => setPick((o) => ({ ...o, [keyOf(p)]: e.target.checked }))} /></td>
                  <td style={cell}><b>{p.name}</b><Muted>{p.username}{p.detail ? ` · ${p.detail}` : ""}{p.number ? ` · ${p.number}` : ""}</Muted></td>
                  <td style={{ ...cell, textAlign: "right" }}>{p.mini_id === mini.id ? <Badge tone="success">In it</Badge> : p.mini_id ? <Badge tone="warning">{nameOf[p.mini_id] || "Another mini school"}</Badge> : null}</td>
                </tr>
              ))}</tbody>
            </table>
            {!found.length && <Muted style={{ marginTop: 8 }}>Nobody found.</Muted>}
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
            <Button size="sm" variant="primary" Icon={UserPlus} disabled={!picked.length} loading={busy === "add"} onClick={() => add(picked)}>Add selected ({picked.length})</Button>
            <Button size="sm" Icon={UserPlus} disabled={!found.some((p) => p.mini_id !== mini.id)} loading={busy === "add"} onClick={() => add(found.filter((p) => p.mini_id !== mini.id))}>Add all shown</Button>
          </div>
          <Muted style={{ marginTop: 6 }}>Someone already in another mini school moves to this one.</Muted>
        </div>
      </div>
    </Panel>
  );
}

export default function MiniSchoolsPanel({ api, school, notify, confirm }) {
  const base = `/schools-registry/desk/${encodeURIComponent(school.key)}`;
  const [view, setView] = useState(null);
  const [error, setError] = useState("");
  const [typed, setTyped] = useState("");
  const [form, setForm] = useState(null); // { id?, name, type, motto }
  const [people, setPeople] = useState(null); // mini school whose people are open
  const [removing, setRemoving] = useState(null); // { id, name, typed }
  const [busy, setBusy] = useState("");

  const load = useCallback(() => api.get(`${base}/mini`).then((r) => { setView(r.data); setError(""); }).catch((e) => setError(errText(e))), [api, base]);
  useEffect(() => { load(); }, [load]);
  const typeLabel = useMemo(() => Object.fromEntries(((view && view.types) || []).map((t) => [t.key, t.label])), [view]);

  const setMock = async (on) => {
    setBusy("mock");
    try { const r = await api.post(`${base}/mock`, { on, confirm: typed }); notify(r.data.message); setTyped(""); await load(); }
    catch (e) { notify(errText(e), "error"); }
    setBusy("");
  };
  const saveMini = async (e) => {
    if (e) e.preventDefault();
    setBusy("save");
    try {
      const body = { name: form.name, type: form.type, motto: form.motto };
      const r = form.id ? await api.put(`${base}/mini/${form.id}`, body) : await api.post(`${base}/mini`, body);
      notify(r.data.message); setForm(null); await load();
      if (!form.id && r.data.school) setPeople(r.data.school);
    } catch (err) { notify(errText(err), "error"); }
    setBusy("");
  };
  const remove = async () => {
    setBusy("remove");
    try { const r = await api.post(`${base}/mini/${removing.id}/remove`, { confirm: removing.typed }); notify(r.data.message); setRemoving(null); if (people && people.id === removing.id) setPeople(null); await load(); }
    catch (e) { notify(errText(e), "error"); }
    setBusy("");
  };
  const restore = async (m) => {
    if (!(await confirm(`Restore ${m.name} with its people?`, { confirmLabel: "Restore" }))) return;
    try { const r = await api.post(`${base}/mini/${m.id}/restore`); notify(r.data.message); await load(); } catch (e) { notify(errText(e), "error"); }
  };

  if (error) return <StatusCard error title="Could not load mini schools" message={error}><Button onClick={load}>Try again</Button></StatusCard>;
  if (!view) return <StatusCard loading title="Loading…" />;

  if (!view.mock) {
    return (
      <Panel title={`Make ${school.name} a mock school`} Icon={FlaskConical}
        desc="For demos and testing. Make mini schools inside it, one per school type, using the teachers, students and accounts already in this school.">
        <ul style={{ margin: "0 0 12px 18px", lineHeight: 1.6, fontSize: 13.5 }}>
          <li><b>Nothing is deleted or copied.</b> People keep their usernames and passwords.</li>
          <li>Each mini school has its own name, type (Primary, Junior, Senior, TVET, TTC, Cambridge, IB and more) and motto.</li>
          <li>People you put in a mini school see its name and type after signing in. Everyone else sees the school as it is now.</li>
          <li>Classes, marks and other records are shared by the whole school.</li>
        </ul>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
          <Field label={`Type the school key "${school.key}" to confirm`}>
            <input className="dc-input" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={school.key} autoComplete="off" style={{ minWidth: 240 }} />
          </Field>
          <Button variant="primary" Icon={FlaskConical} disabled={typed.trim().toLowerCase() !== school.key} loading={busy === "mock"} onClick={() => setMock(true)}>Make mock school</Button>
        </div>
      </Panel>
    );
  }

  const active = view.schools.filter((m) => !m.removedAt);
  const removed = view.schools.filter((m) => m.removedAt);
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <Panel title={`Mini schools in ${school.name}`} Icon={School} desc={`${active.length} mini school(s). This is a mock school: members see their mini school's name and type.`}>
        <TopActions><Button variant="primary" Icon={Plus} onClick={() => setForm({ name: "", type: view.types[0].key, motto: "" })}>Add mini school</Button></TopActions>
        {form && (
          <form onSubmit={saveMini} style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 12, marginBottom: 12 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
              <Field label="Mini school name"><input className="dc-input" required maxLength={160} value={form.name} placeholder="e.g. Doravo Demo Primary" onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
              <Field label="School type">
                <select className="dc-input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                  {view.types.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                </select>
              </Field>
              <Field label="Motto (optional)"><input className="dc-input" maxLength={200} value={form.motto || ""} onChange={(e) => setForm({ ...form, motto: e.target.value })} /></Field>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <Button variant="primary" type="submit" loading={busy === "save"}>{form.id ? "Save mini school" : "Create mini school"}</Button>
              <Button onClick={() => setForm(null)}>Cancel</Button>
            </div>
          </form>
        )}
        {!active.length ? <EmptyState Icon={School} title="No mini schools yet" hint="Press Add mini school, pick a type, then put people in it." /> : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 12 }}>
            {active.map((m) => (
              <div key={m.id} className="dc-panel" style={{ padding: 14 }} data-testid={`mini-${m.id}`}>
                <b style={{ fontSize: 15 }}>{m.name}</b>
                <Muted>{typeLabel[m.institutionType] || m.institutionType}</Muted>
                {m.motto && <Muted style={{ fontStyle: "italic" }}>“{m.motto}”</Muted>}
                <div style={{ margin: "8px 0", fontSize: 13 }}>{m.students || 0} students · {m.teachers || 0} teachers · {Math.max(0, (m.members || 0) - (m.students || 0) - (m.teachers || 0))} office</div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <Button size="sm" variant="primary" Icon={Users} onClick={() => setPeople(m)}>People</Button>
                  <Button size="sm" Icon={Pencil} onClick={() => setForm({ id: m.id, name: m.name, type: m.institutionType, motto: m.motto || "" })}>Edit</Button>
                  <Button size="sm" Icon={Trash2} onClick={() => setRemoving({ id: m.id, name: m.name, typed: "" })}>Remove</Button>
                </div>
                {removing && removing.id === m.id && (
                  <div style={{ marginTop: 10, borderTop: "1px solid var(--border)", paddingTop: 10 }}>
                    <Muted>People stay in the school. Type “{m.name}” to remove the mini school.</Muted>
                    <input className="dc-input" style={{ margin: "6px 0" }} value={removing.typed} aria-label="Type the mini school name" onChange={(e) => setRemoving({ ...removing, typed: e.target.value })} />
                    <div style={{ display: "flex", gap: 6 }}>
                      <Button size="sm" variant="danger" disabled={removing.typed.trim() !== m.name} loading={busy === "remove"} onClick={remove}>Remove mini school</Button>
                      <Button size="sm" onClick={() => setRemoving(null)}>Cancel</Button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        {removed.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <b>Removed (restore within {view.keepRemovedDays} days)</b>
            {removed.map((m) => (
              <div key={m.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid var(--border)", padding: "8px 0" }}>
                <span>{m.name} <Muted style={{ display: "inline" }}>· {typeLabel[m.institutionType] || m.institutionType} · removed {fmtDay(m.removedAt)}</Muted></span>
                <Button size="sm" Icon={RotateCcw} onClick={() => restore(m)}>Restore</Button>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {people && <PeopleManager api={api} base={base} mini={people} minis={active} notify={notify} onChanged={load} onClose={() => setPeople(null)} />}

      {!active.length && (
        <Panel title="Make it a normal school again" Icon={FlaskConical} desc="Only when it has no mini schools. Nothing is deleted.">
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
            <Field label={`Type the school key "${school.key}" to confirm`}><input className="dc-input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" /></Field>
            <Button disabled={typed.trim().toLowerCase() !== school.key} loading={busy === "mock"} onClick={() => setMock(false)}>Make normal school</Button>
          </div>
        </Panel>
      )}
    </div>
  );
}
