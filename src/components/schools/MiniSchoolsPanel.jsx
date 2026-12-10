import React, { useCallback, useEffect, useMemo, useState } from "react";
import { School, Plus, Trash2, RotateCcw, FlaskConical, KeyRound, Copy as CopyIcon, Building2, PauseCircle, PlayCircle } from "lucide-react";
import { Panel, Button, Badge, TopActions, EmptyState, StatusCard } from "../dashboard/DashboardKit";
import { errText, fmtDay } from "../live/liveUtil";
import SharedSchoolPicker from "./SharedSchoolPicker";
import { PICKER_ITEMS, emptyPick } from "./sharedPickerItems";
import { setupFromPicked } from "../../config/componentAccess";

/* =========================================================================
   Finance → Schools → Mini schools (update 53)
   Mark one school as a MOCK school (type its key). Its own tables are never
   changed. Each MINI SCHOOL made in it is a full school with its own key:
   its own copy of every table inside the same database (copied from the mock
   school, or empty), set to the chosen school type. People sign in to it as
   username@<key> with the same password. Removing a mini school deletes only
   its copy, so the mock school is exactly as before.
   Backend: /api/schools-registry/desk/:key/{mock,mini,mini/:k/retry,mini/:k/remove}.

   update 57: SHARED SCHOOLS. Real, permanent schools for small schools, made the same way inside this
   school's database (no mock mark needed). They start empty with admin@key / 123456 (changed at first
   sign-in), people sign in with their plain username like any school, and Finance picks every page they
   get (everything starts off: SharedSchoolPicker). They cannot be removed, only suspended. At most
   `perHost` (50) schools per host database.
========================================================================= */
const Muted = ({ children, style }) => <div style={{ color: "var(--text-muted)", fontSize: 12.5, ...style }}>{children}</div>;
function Field({ label, hint, children }) {
  return <label className="dc-field"><span className="dc-field-label">{label}</span>{children}{hint && <Muted>{hint}</Muted>}</label>;
}
const keyFrom = (name) => {
  const k = String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 30);
  return /^[a-z]/.test(k) ? k : k ? `m_${k}`.slice(0, 30) : "";
};
const BUSY = ["creating", "copying", "removing"];
const STEP = { user: "Making its database user", tables: "Making all its tables", structure: "Copying the rest of the table layout", copy: "Copying the data", type: "Setting the school type", pages: "Switching on the pages you picked" };

function statusBadge(m) {
  if (m.status === "ready") return <Badge tone="success">Ready</Badge>;
  if (m.status === "suspended") return <Badge tone="warning">Suspended</Badge>;
  if (m.status === "locked") return <Badge tone="warning">Demo ended</Badge>; // update 62: only its admin can sign in, to decide
  if (m.status === "failed") return <Badge tone="danger">Not ready</Badge>;
  if (m.status === "removing") return <Badge tone="warning">Removing…</Badge>;
  return <Badge tone="primary">Being made…</Badge>;
}

export default function MiniSchoolsPanel({ api, school, notify, confirm }) {
  const base = `/schools-registry/desk/${encodeURIComponent(school.key)}`;
  const [view, setView] = useState(null);
  const [error, setError] = useState("");
  const [typed, setTyped] = useState("");
  const [form, setForm] = useState(null); // { name, key, keyTouched, type, motto, copyData }
  const [removing, setRemoving] = useState(null); // { key, typed }
  const [busy, setBusy] = useState("");
  const [sform, setSform] = useState(null); // shared school: { name, key, keyTouched, type, motto, pick }
  const [statusing, setStatusing] = useState(null); // { key, to, typed }

  const load = useCallback(() => api.get(`${base}/mini`).then((r) => { setView(r.data); setError(""); }).catch((e) => setError(errText(e))), [api, base]);
  useEffect(() => { load(); }, [load]);
  const working = !!(view && view.schools.some((m) => m.building || BUSY.includes(m.status)));
  useEffect(() => {
    if (!working) return undefined;
    const t = setInterval(load, 3000); // progress while a mini school is being made or removed
    return () => clearInterval(t);
  }, [working, load]);
  const typeLabel = useMemo(() => Object.fromEntries(((view && view.types) || []).map((t) => [t.key, t.label])), [view]);

  const setMock = async (on) => {
    setBusy("mock");
    try { const r = await api.post(`${base}/mock`, { on, confirm: typed }); notify(r.data.message); setTyped(""); await load(); }
    catch (e) { notify(errText(e), "error"); }
    setBusy("");
  };
  const create = async (e) => {
    if (e) e.preventDefault();
    setBusy("save");
    try {
      const r = await api.post(`${base}/mini`, { name: form.name, key: form.key, type: form.type, motto: form.motto, copyData: form.copyData });
      notify(r.data.message); setForm(null); await load();
    } catch (err) { notify(errText(err), "error"); }
    setBusy("");
  };
  const retry = async (m) => {
    try { const r = await api.post(`${base}/mini/${m.key}/retry`); notify(r.data.message); await load(); } catch (e) { notify(errText(e), "error"); }
  };
  const remove = async () => {
    setBusy("remove");
    try { const r = await api.post(`${base}/mini/${removing.key}/remove`, { confirm: removing.typed }); notify(r.data.message); setRemoving(null); await load(); }
    catch (e) { notify(errText(e), "error"); await load(); }
    setBusy("");
  };
  const createShared = async (e) => {
    if (e) e.preventDefault();
    setBusy("shared");
    try {
      const setup = setupFromPicked(sform.pick.on, PICKER_ITEMS, { aiMarking: sform.pick.ai });
      const r = await api.post(`${base}/mini`, { kind: "shared", name: sform.name, key: sform.key, type: sform.type, motto: sform.motto, setup });
      notify(r.data.message); setSform(null); await load();
    } catch (err) { notify(errText(err), "error"); }
    setBusy("");
  };
  const changeStatus = async () => {
    setBusy("status");
    try { const r = await api.post(`${base}/mini/${statusing.key}/status`, { status: statusing.to, confirm: statusing.typed }); notify(r.data.message); setStatusing(null); await load(); }
    catch (e) { notify(errText(e), "error"); }
    setBusy("");
  };
  const copySignIn = async (m) => {
    try { await navigator.clipboard.writeText(`@${m.key}`); notify(`Copied "@${m.key}". Add it after any username.`); } catch { notify(`Sign in as username@${m.key}`); }
  };
  const openForm = async () => {
    if (!(await confirm(`Each mini school gets its own copy of every table inside ${school.name}'s database. ${school.name}'s own data is never changed.`, { confirmLabel: "Continue" }))) return;
    setForm({ name: "", key: "", keyTouched: false, type: view.types[0].key, motto: "", copyData: true });
  };

  if (error) return <StatusCard error title="Could not load mini schools" message={error}><Button onClick={load}>Try again</Button></StatusCard>;
  if (!view) return <StatusCard loading title="Loading…" />;

  const all = view.schools;
  const sharedList = all.filter((m) => m.kind === "shared");
  const list = all.filter((m) => m.kind !== "shared");
  const perHost = view.perHost || 50;
  const full = all.length >= perHost;

  const removeBox = (m, text, label) => removing && removing.key === m.key && (
    <div style={{ marginTop: 10, borderTop: "1px solid var(--border)", paddingTop: 10 }}>
      <Muted>{text} Type “{m.key}” to remove it.</Muted>
      <input className="dc-input" style={{ margin: "6px 0" }} value={removing.typed} aria-label="Type the school key" onChange={(e) => setRemoving({ ...removing, typed: e.target.value })} />
      <div style={{ display: "flex", gap: 6 }}>
        <Button size="sm" variant="danger" disabled={removing.typed.trim().toLowerCase() !== m.key} loading={busy === "remove"} onClick={remove}>{label}</Button>
        <Button size="sm" onClick={() => setRemoving(null)}>Cancel</Button>
      </div>
    </div>
  );

  const sharedPanel = (
    <Panel title={`Shared schools in ${school.name}`} Icon={Building2}
      desc={`Real schools for small schools that do not need their own database. ${all.length} of ${perHost} schools in this database.`}>
      <ul style={{ margin: "0 0 10px 18px", lineHeight: 1.6, fontSize: 13.5 }}>
        <li><b>Permanent.</b> A shared school is a real school: it cannot be removed, only suspended. {school.name}&apos;s own data is never changed.</li>
        <li>Each gets its <b>own key</b> and its <b>own empty tables</b> in this database, set to the school type you pick.</li>
        <li>People sign in with their <b>plain username</b>, like any other school (username@key works too).</li>
        <li>It starts with <b>admin@key</b>, password <b>123456</b>, which must be changed at the first sign-in.</li>
        <li><b>You pick every page it gets.</b> Everything starts off; background work runs only for what is on.</li>
      </ul>
      <TopActions><Button variant="primary" Icon={Plus} onClick={() => setSform({ name: "", key: "", keyTouched: false, type: view.types[0].key, motto: "", pick: emptyPick() })} disabled={!!sform || full}>Add shared school</Button></TopActions>
      {full && <div className="dc-alert dc-alert-warning" style={{ fontSize: 12.5, marginBottom: 10 }}>This database already holds {perHost} schools. Use another host school.</div>}
      {sform && (
        <form onSubmit={createShared} style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 12, marginBottom: 12 }} data-testid="shared-form">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, marginBottom: 12 }}>
            <Field label="School name">
              <input className="dc-input" required maxLength={160} value={sform.name} placeholder="e.g. Hillside Academy"
                onChange={(e) => setSform({ ...sform, name: e.target.value, key: sform.keyTouched ? sform.key : keyFrom(e.target.value) })} />
            </Field>
            <Field label="Key" hint={sform.key ? `First sign-in: admin@${sform.key}` : "Small letters, numbers and _"}>
              <input className="dc-input" required maxLength={40} value={sform.key} placeholder="hillside"
                onChange={(e) => setSform({ ...sform, key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""), keyTouched: true })} />
            </Field>
            <Field label="School type">
              <select className="dc-input" value={sform.type} onChange={(e) => setSform({ ...sform, type: e.target.value })}>
                {view.types.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
              </select>
            </Field>
            <Field label="Motto (optional)"><input className="dc-input" maxLength={200} value={sform.motto} onChange={(e) => setSform({ ...sform, motto: e.target.value })} /></Field>
          </div>
          <SharedSchoolPicker value={sform.pick} onChange={(pick) => setSform({ ...sform, pick })} />
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <Button variant="primary" type="submit" loading={busy === "shared"} disabled={!sform.name.trim() || sform.key.length < 2}>Create shared school</Button>
            <Button onClick={() => setSform(null)}>Cancel</Button>
          </div>
        </form>
      )}
      {!sharedList.length ? <EmptyState Icon={Building2} title="No shared schools yet" hint="Press Add shared school, pick its type and the pages it needs." /> : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 12 }}>
          {sharedList.map((m) => {
            const p = m.progress;
            const busyNow = m.building || BUSY.includes(m.status);
            return (
              <div key={m.key} className="dc-panel" style={{ padding: 14 }} data-testid={`shared-${m.key}`}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
                  <b style={{ fontSize: 15 }}>{m.name}</b>{statusBadge(m)}
                </div>
                <Muted>{typeLabel[m.type] || m.type} · shared school</Muted>
                {m.motto && <Muted style={{ fontStyle: "italic" }}>“{m.motto}”</Muted>}
                <div style={{ margin: "8px 0", fontSize: 13, display: "grid", gap: 2 }}>
                  <span><KeyRound size={13} style={{ verticalAlign: -2 }} /> Key <code>{m.key}</code></span>
                  {m.status === "ready" && <span>People sign in with their username. First sign-in: <b>admin@{m.key}</b>, password <b>123456</b>.</span>}
                  {m.picked && <Muted>On: {m.picked.modules.length ? m.picked.modules.join(", ") : "Core pages only"} · {m.picked.pagesOff} page(s) off</Muted>}
                  {m.status === "ready" && <Muted>Change its pages in Finance: pick {m.name}, then Modules &amp; plan or Page access.</Muted>}
                  {m.createdAt && <Muted>Made {fmtDay(m.createdAt)}{m.createdBy ? ` by ${m.createdBy}` : ""}</Muted>}
                </div>
                {busyNow && p && <Muted>{STEP[p.step] || "Working"}…</Muted>}
                {m.message && <div className="dc-alert dc-alert-warning" style={{ fontSize: 12.5, margin: "6px 0" }}>{m.message}</div>}
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                  {m.status === "ready" && <Button size="sm" Icon={CopyIcon} onClick={() => copySignIn(m)}>Copy @{m.key}</Button>}
                  {m.status === "ready" && <Button size="sm" Icon={PauseCircle} onClick={() => setStatusing({ key: m.key, to: "suspended", typed: "" })}>Suspend</Button>}
                  {["suspended", "locked"].includes(m.status) && <Button size="sm" variant="primary" Icon={PlayCircle} onClick={() => setStatusing({ key: m.key, to: "active", typed: "" })}>Turn back on</Button>}
                  {m.status === "failed" && !busyNow && !/remove/i.test(m.message || "") && <Button size="sm" variant="primary" Icon={RotateCcw} onClick={() => retry(m)}>Try again</Button>}
                  {m.status === "failed" && !busyNow && <Button size="sm" Icon={Trash2} onClick={() => setRemoving({ key: m.key, typed: "" })}>Remove</Button>}
                </div>
                {statusing && statusing.key === m.key && (
                  <div style={{ marginTop: 10, borderTop: "1px solid var(--border)", paddingTop: 10 }}>
                    <Muted>{statusing.to === "suspended" ? "Nobody from this school can sign in until you turn it back on. Nothing is deleted." : "People can sign in again."} Type “{m.key}” to confirm.</Muted>
                    <input className="dc-input" style={{ margin: "6px 0" }} value={statusing.typed} aria-label="Type the school key" onChange={(e) => setStatusing({ ...statusing, typed: e.target.value })} />
                    <div style={{ display: "flex", gap: 6 }}>
                      <Button size="sm" variant={statusing.to === "suspended" ? "danger" : "primary"} disabled={statusing.typed.trim().toLowerCase() !== m.key} loading={busy === "status"} onClick={changeStatus}>{statusing.to === "suspended" ? "Suspend school" : "Turn back on"}</Button>
                      <Button size="sm" onClick={() => setStatusing(null)}>Cancel</Button>
                    </div>
                  </div>
                )}
                {removeBox(m, "It was never ready, so nothing in it is in use. Its tables are deleted.", "Remove school")}
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );

  if (!view.mock) {
    return (
      <div style={{ display: "grid", gap: 14 }}>
        {sharedPanel}
        <Panel title={`Trial mini schools: make ${school.name} a mock school`} Icon={FlaskConical}
          desc="For trials and demos only. Mini schools are made inside this school's database, one for any school type.">
          <ul style={{ margin: "0 0 12px 18px", lineHeight: 1.6, fontSize: 13.5 }}>
            <li><b>{school.name} stays as it is.</b> Its tables and data are never changed.</li>
            <li>Each mini school gets its <b>own key</b> and its <b>own copy of every table</b>, copied from {school.name} or empty, and set to the type you pick (Primary, Junior, Senior, TVET, TTC, Cambridge, IB and more).</li>
            <li>People sign in to a mini school as <b>username@key</b> with the same password.</li>
            <li>An empty mini school comes with <b>admin@key</b>, password <b>123456</b>.</li>
            <li>At the first sign-in its admin fills in the school setup (the school's own details, classes, subjects, a teacher and a learner) before the admin pages open.</li>
            <li>When the trial is over, remove the mini school. Only its copy is deleted.</li>
          </ul>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
            <Field label={`Type the school key "${school.key}" to confirm`}>
              <input className="dc-input" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={school.key} autoComplete="off" style={{ minWidth: 240 }} />
            </Field>
            <Button variant="primary" Icon={FlaskConical} disabled={typed.trim().toLowerCase() !== school.key} loading={busy === "mock"} onClick={() => setMock(true)}>Make mock school</Button>
          </div>
        </Panel>
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: 14 }}>
      {sharedPanel}
      <Panel title={`Trial mini schools in ${school.name}`} Icon={School} desc={`${list.length} mini school(s) for trials and demos. ${school.name}'s own data is never changed.`}>
        <TopActions><Button variant="primary" Icon={Plus} onClick={openForm} disabled={!!form || full}>Add mini school</Button></TopActions>
        {form && (
          <form onSubmit={create} style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 12, marginBottom: 12 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
              <Field label="Mini school name">
                <input className="dc-input" required maxLength={160} value={form.name} placeholder="e.g. Doravo Demo Primary"
                  onChange={(e) => setForm({ ...form, name: e.target.value, key: form.keyTouched ? form.key : keyFrom(e.target.value) })} />
              </Field>
              <Field label="Key" hint={form.key ? `Sign in as username@${form.key}` : "Small letters, numbers and _"}>
                <input className="dc-input" required maxLength={40} value={form.key} placeholder="demo_primary"
                  onChange={(e) => setForm({ ...form, key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""), keyTouched: true })} />
              </Field>
              <Field label="School type">
                <select className="dc-input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                  {view.types.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                </select>
              </Field>
              <Field label="Motto (optional)"><input className="dc-input" maxLength={200} value={form.motto} onChange={(e) => setForm({ ...form, motto: e.target.value })} /></Field>
            </div>
            <div style={{ display: "grid", gap: 6, marginTop: 10, fontSize: 13.5 }}>
              <label style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                <input type="radio" name="copyData" checked={form.copyData} onChange={() => setForm({ ...form, copyData: true })} />
                <span><b>Copy everything from {school.name}</b>: teachers, students, accounts, classes, marks and the rest. Same usernames and passwords, with @{form.key || "key"} added.</span>
              </label>
              <label style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                <input type="radio" name="copyData" checked={!form.copyData} onChange={() => setForm({ ...form, copyData: false })} />
                <span><b>Start empty</b>: all the tables, with one school admin: <b>admin@{form.key || "key"}</b>, password <b>123456</b>.</span>
              </label>
            </div>
            {/* update 59 */}
            <p style={{ margin: "10px 0 0", fontSize: 13, color: "var(--muted)" }} data-testid="trial-setup-note">
              At the first sign-in the school admin fills in the school setup before the admin pages open: the school's own name, phone and address, then classes, subjects, a teacher and a learner. A copied school already has these, so the admin checks them and saves the details.
            </p>
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <Button variant="primary" type="submit" loading={busy === "save"} disabled={!form.name.trim() || form.key.length < 2}>Create mini school</Button>
              <Button onClick={() => setForm(null)}>Cancel</Button>
            </div>
          </form>
        )}
        {!list.length ? <EmptyState Icon={School} title="No mini schools yet" hint="Press Add mini school, pick a type, and it gets its own copy of every table." /> : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 12 }}>
            {list.map((m) => {
              const p = m.progress;
              const busyNow = m.building || BUSY.includes(m.status);
              return (
                <div key={m.key} className="dc-panel" style={{ padding: 14 }} data-testid={`mini-${m.key}`}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
                    <b style={{ fontSize: 15 }}>{m.name}</b>{statusBadge(m)}
                  </div>
                  <Muted>{typeLabel[m.type] || m.type}</Muted>
                  {m.motto && <Muted style={{ fontStyle: "italic" }}>“{m.motto}”</Muted>}
                  <div style={{ margin: "8px 0", fontSize: 13, display: "grid", gap: 2 }}>
                    <span><KeyRound size={13} style={{ verticalAlign: -2 }} /> Key <code>{m.key}</code> · {m.copyData ? `copied from ${school.key}` : "started empty"}</span>
                    {m.status === "ready" && (m.copyData
                      ? <span>Sign in as <b>username@{m.key}</b></span>
                      : <span>Sign in as <b>admin@{m.key}</b>, password <b>123456</b></span>)}
                    {m.createdAt && <Muted>Made {fmtDay(m.createdAt)}{m.createdBy ? ` by ${m.createdBy}` : ""}</Muted>}
                  </div>
                  {busyNow && p && <Muted>{STEP[p.step] || "Working"}{p.step === "copy" && p.total ? `: table ${p.done} of ${p.total}` : "…"}</Muted>}
                  {m.message && <div className="dc-alert dc-alert-warning" style={{ fontSize: 12.5, margin: "6px 0" }}>{m.message}</div>}
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                    {m.status === "ready" && <Button size="sm" Icon={CopyIcon} onClick={() => copySignIn(m)}>Copy @{m.key}</Button>}
                    {m.status === "failed" && !busyNow && !/remove/i.test(m.message || "") && <Button size="sm" variant="primary" Icon={RotateCcw} onClick={() => retry(m)}>Try again</Button>}
                    {!busyNow && <Button size="sm" Icon={Trash2} onClick={() => setRemoving({ key: m.key, typed: "" })}>Remove</Button>}
                  </div>
                  {removing && removing.key === m.key && (
                    <div style={{ marginTop: 10, borderTop: "1px solid var(--border)", paddingTop: 10 }}>
                      <Muted>Deletes this mini school&apos;s copy of every table, for good. {school.name} is not touched. Type “{m.key}” to remove it.</Muted>
                      <input className="dc-input" style={{ margin: "6px 0" }} value={removing.typed} aria-label="Type the mini school key" onChange={(e) => setRemoving({ ...removing, typed: e.target.value })} />
                      <div style={{ display: "flex", gap: 6 }}>
                        <Button size="sm" variant="danger" disabled={removing.typed.trim().toLowerCase() !== m.key} loading={busy === "remove"} onClick={remove}>Remove mini school</Button>
                        <Button size="sm" onClick={() => setRemoving(null)}>Cancel</Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      {!list.length && (
        <Panel title="Make it a normal school again" Icon={FlaskConical} desc="Only when it has no mini schools. Nothing is changed in it.">
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
            <Field label={`Type the school key "${school.key}" to confirm`}><input className="dc-input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" /></Field>
            <Button disabled={typed.trim().toLowerCase() !== school.key} loading={busy === "mock"} onClick={() => setMock(false)}>Make normal school</Button>
          </div>
        </Panel>
      )}
    </div>
  );
}
