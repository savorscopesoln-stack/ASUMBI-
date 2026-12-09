import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Building2, Plus, KeyRound, RefreshCw, PlugZap, Search, PauseCircle, PlayCircle, Pencil, Server, School } from "lucide-react";
import { Panel, Button, Tabs, Toast, StatusCard, Badge, Switch, TopActions, EmptyState, useConfirm } from "../dashboard/DashboardKit";
import { errText, fmtDay } from "../live/liveUtil";
import MiniSchoolsPanel from "./MiniSchoolsPanel";

/* =========================================================================
   Doravo Finance → "Schools" desk (update 52, scaling steps 1 + 2)
   • The central school list: add a school's database here instead of adding
     DB_* variables on Render, with no restart. Test the connection first.
     Suspend a school (nobody from it can sign in) and turn it back on.
   • The login directory: which school each username belongs to, so sign-in
     asks one school instead of every school. Fill it once after deploying,
     then it keeps itself up to date.
   Backend: /api/schools-registry/desk (role finance).
========================================================================= */
const Muted = ({ children, style }) => <div style={{ color: "var(--text-muted)", fontSize: 12.5, ...style }}>{children}</div>;
function Field({ label, hint, children }) {
  return <label className="dc-field"><span className="dc-field-label">{label}</span>{children}{hint && <Muted>{hint}</Muted>}</label>;
}
const when = (iso) => (iso ? fmtDay(iso) : "never");
const EMPTY = { key: "", name: "", server: "", port: 1433, database: "", dbUser: "", password: "", encrypt: true, trustCert: false, plan: "", notes: "", clearPassword: false };
const keyFromName = (n) => String(n || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^[^a-z]+/, "").replace(/_+$/, "").slice(0, 40);
const MODE_TEXT = {
  assist: "Assist: sign-in asks the directory first and every school only when the directory has no answer.",
  strict: "Strict: sign-in asks only the directory. Fastest; use it once every school has been filled.",
  off: "Off: sign-in asks every school, as before update 52.",
};

export default function SchoolsDesk({ api }) {
  const [tab, setTab] = useState("schools");
  const [view, setView] = useState(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
  const [q, setQ] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null); // key being edited, or null = new school
  const [busy, setBusy] = useState("");
  const [test, setTest] = useState(null);
  const [miniKey, setMiniKey] = useState(""); // update 53: school whose mini schools are open
  const confirm = useConfirm();
  const notify = useCallback((msg, type = "success") => setToast({ msg, type, id: Date.now() }), []);
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(null), 4500); return () => clearTimeout(t); }, [toast]);

  const load = useCallback(() => api.get("/schools-registry/desk").then((r) => { setView(r.data); setError(""); }).catch((e) => setError(errText(e))), [api]);
  useEffect(() => { load(); }, [load]);
  const notifyAndReload = useCallback((m, t) => { notify(m, t); load(); }, [notify, load]); // stable: the mini-school panel loads on it
  // while the directory is being filled, refresh every few seconds
  const running = !!(view && view.job && view.job.running);
  useEffect(() => { if (!running) return undefined; const t = setInterval(load, 4000); return () => clearInterval(t); }, [running, load]);

  const schools = useMemo(() => {
    const list = ((view && view.schools) || []).filter((x) => !x.mini); // update 53: mini schools are under their mock school
    const s = q.trim().toLowerCase();
    return s ? list.filter((x) => `${x.name} ${x.key} ${x.database || ""}`.toLowerCase().includes(s)) : list;
  }, [view, q]);

  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setTest(null); };
  const startNew = () => { setForm(EMPTY); setEditing(null); setTest(null); setTab("add"); };
  const startEdit = (s) => {
    setForm({ ...EMPTY, key: s.key, name: s.name, server: s.server || "", port: s.port || 1433, database: s.database || "", dbUser: s.dbUser || "", encrypt: s.encrypt !== false, trustCert: !!s.trustCert, plan: s.plan || "", notes: s.notes || "" });
    setEditing(s.key); setTest(null); setTab("add");
  };
  const body = () => ({ ...form, port: Number(form.port) || 1433, dbUser: form.dbUser.trim() || null });

  const runTest = async () => {
    setBusy("test");
    try { const r = await api.post("/schools-registry/desk/test", body()); setTest(r.data); }
    catch (e) { setTest({ ok: false, message: errText(e) }); }
    setBusy("");
  };
  const save = async (e) => {
    if (e) e.preventDefault();
    const key = editing || form.key.trim().toLowerCase();
    if (!editing && !test?.ok && !(await confirm("You have not tested this database yet. Save anyway?", { confirmLabel: "Save anyway" }))) return;
    setBusy("save");
    try {
      const r = await api.put(`/schools-registry/desk/${encodeURIComponent(key)}`, body());
      notify(r.data.message || "Saved.", r.data.school && r.data.school.problem ? "error" : "success");
      await load(); setTab("schools"); setForm(EMPTY); setEditing(null);
    } catch (err) { notify(errText(err), "error"); }
    setBusy("");
  };
  const setStatus = async (s, status) => {
    if (status === "suspended" && !(await confirm(`Suspend ${s.name}? Nobody from this school can sign in until you turn it back on. Nothing is deleted.`, { danger: true, confirmLabel: "Suspend" }))) return;
    setBusy(`st:${s.key}`);
    try { const r = await api.post(`/schools-registry/desk/${encodeURIComponent(s.key)}/status`, { status }); notify(r.data.message); await load(); }
    catch (e) { notify(errText(e), "error"); }
    setBusy("");
  };
  const fill = async (key) => {
    setBusy(key ? `fill:${key}` : "fill");
    try {
      const r = await api.post("/schools-registry/desk/directory/rebuild", key ? { key } : {});
      if (key) notify(r.data.error ? `Could not read ${key}: ${r.data.error}` : `${key}: ${r.data.total} usernames (${r.data.added} added, ${r.data.removed} removed).`, r.data.error ? "error" : "success");
      else notify("Filling the directory for every school, two at a time. You can leave this page.");
      await load();
    } catch (e) { notify(errText(e), "error"); }
    setBusy("");
  };

  if (error) return <StatusCard error title="Could not load schools" message={error}><Button onClick={load}>Try again</Button></StatusCard>;
  if (!view) return <StatusCard loading title="Loading…" />;
  const fromList = view.schools.filter((s) => s.source === "catalog").length;
  const filled = view.schools.filter((s) => s.directory.usernames > 0).length;

  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <Tabs value={tab} onChange={setTab} tabs={[
          { key: "schools", label: "Schools", Icon: Building2 },
          { key: "add", label: editing ? "Edit school" : "Add school", Icon: Plus },
          { key: "directory", label: "Login directory", Icon: KeyRound },
          { key: "mini", label: "Mini schools", Icon: School },
        ]} />
      </div>

      {view.catalogError && (
        <div className="dc-alert" data-tone="danger" role="alert" style={{ marginBottom: 12 }}>
          <span>The school list could not be read: {view.catalogError}. Schools set on Render still work.</span>
        </div>
      )}

      {tab === "schools" && (
        <Panel title="Schools" Icon={Building2} desc={`${view.schools.length} schools · ${fromList} added here · ${view.openPools} connected now (most close after 10 minutes unused)`}>
          <TopActions>
            <Button Icon={RefreshCw} onClick={load}>Refresh</Button>
            <Button variant="primary" Icon={Plus} onClick={startNew}>Add school</Button>
          </TopActions>
          <label className="dc-field" style={{ marginBottom: 10 }}>
            <span className="dc-input-wrap" style={{ position: "relative" }}>
              <Search size={15} style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
              <input className="dc-input" style={{ paddingLeft: 34 }} placeholder="Search schools" aria-label="Search schools" value={q} onChange={(e) => setQ(e.target.value)} />
            </span>
          </label>
          {!schools.length ? <EmptyState title="No school matches" hint="Try another name or key." /> : (
            <div style={{ overflowX: "auto" }}>
              <table className="dc-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
                <thead><tr style={{ textAlign: "left", color: "var(--text-muted)" }}>
                  <th style={{ padding: "8px 6px" }}>School</th><th style={{ padding: "8px 6px" }}>Where it is set</th><th style={{ padding: "8px 6px" }}>Status</th>
                  <th style={{ padding: "8px 6px" }}>Login directory</th><th style={{ padding: "8px 6px" }}>Last used</th><th style={{ padding: "8px 6px" }} />
                </tr></thead>
                <tbody>
                  {schools.map((s) => (
                    <tr key={s.key} style={{ borderTop: "1px solid var(--border)" }} data-testid={`school-${s.key}`}>
                      <td style={{ padding: "9px 6px" }}><b>{s.name}</b>{s.mock && <> <Badge tone="warning">Mock school</Badge> <Muted style={{ display: "inline" }}>{view.schools.filter((x) => x.mini && x.mini.parent === s.key).length} mini</Muted></>}<Muted>{s.key}{s.database ? ` · ${s.database}` : ""}{s.plan ? ` · ${s.plan}` : ""}</Muted>{s.problem && <Muted style={{ color: "var(--danger, #b42318)" }}>{s.problem}</Muted>}</td>
                      <td style={{ padding: "9px 6px" }}>{s.source === "catalog" ? <Badge tone="info">This list</Badge> : <Badge>Render</Badge>}</td>
                      <td style={{ padding: "9px 6px" }}>{s.status === "suspended" ? <Badge tone="danger">Suspended</Badge> : <Badge tone="success">{s.connected ? "Active · connected" : "Active"}</Badge>}</td>
                      <td style={{ padding: "9px 6px" }}>{s.directory.usernames ? `${s.directory.usernames.toLocaleString()} usernames` : <span style={{ color: "var(--text-muted)" }}>not filled</span>}{s.sync && s.sync.error ? <Muted style={{ color: "var(--danger, #b42318)" }}>{s.sync.error}</Muted> : null}</td>
                      <td style={{ padding: "9px 6px" }}>{s.lastUsed ? when(s.lastUsed) : "—"}</td>
                      <td style={{ padding: "9px 6px", whiteSpace: "nowrap", textAlign: "right" }}>
                        {s.status !== "suspended" && <Button size="sm" Icon={School} onClick={() => { setMiniKey(s.key); setTab("mini"); }}>Mini schools</Button>}{" "}
                        {s.source === "catalog" && <Button size="sm" Icon={Pencil} onClick={() => startEdit(s)}>Edit</Button>}{" "}
                        {s.source === "catalog" && (s.status === "suspended"
                          ? <Button size="sm" Icon={PlayCircle} loading={busy === `st:${s.key}`} onClick={() => setStatus(s, "active")}>Turn on</Button>
                          : <Button size="sm" Icon={PauseCircle} loading={busy === `st:${s.key}`} onClick={() => setStatus(s, "suspended")}>Suspend</Button>)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Muted style={{ marginTop: 10 }}>Schools set on Render (DB_TENANTS) keep working and are changed there. Schools added here go live straight away, without a restart.</Muted>
        </Panel>
      )}

      {tab === "add" && (
        <Panel title={editing ? `Edit ${form.name || editing}` : "Add a school"} Icon={Server}
          desc="Create the school's empty database on Azure first (an elastic pool is cheapest), then type its details here. Doravo creates the tables the first time the school is used.">
          <form onSubmit={save}>
            <TopActions>
              <Button Icon={PlugZap} loading={busy === "test"} onClick={runTest}>Test connection</Button>
              <Button variant="primary" type="submit" loading={busy === "save"}>{editing ? "Save changes" : "Add school"}</Button>
            </TopActions>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 12 }}>
              <Field label="School name"><input className="dc-input" value={form.name} maxLength={160} required placeholder="e.g. Kisumu Girls High School"
                onChange={(e) => set({ name: e.target.value, ...(editing || form.keyTouched ? {} : { key: keyFromName(e.target.value) }) })} /></Field>
              <Field label="School key" hint="Small letters, numbers and _ only. It cannot be changed later.">
                <input className="dc-input" value={form.key} maxLength={40} required disabled={!!editing} placeholder="e.g. kisumu_girls"
                  onChange={(e) => set({ key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""), keyTouched: true })} /></Field>
              <Field label="Database server"><input className="dc-input" value={form.server} maxLength={200} required placeholder="e.g. doravo-sql.database.windows.net" onChange={(e) => set({ server: e.target.value.trim() })} /></Field>
              <Field label="Database name"><input className="dc-input" value={form.database} maxLength={128} required placeholder="e.g. kisumu_girls" onChange={(e) => set({ database: e.target.value.trim() })} /></Field>
              <Field label="Port"><input className="dc-input" type="number" min={1} max={65535} value={form.port} onChange={(e) => set({ port: e.target.value })} /></Field>
              <Field label="Plan (optional)"><input className="dc-input" value={form.plan} maxLength={40} placeholder="e.g. Standard" onChange={(e) => set({ plan: e.target.value })} /></Field>
              <Field label="Database login (optional)" hint={view.serverLogin ? "Empty: the server-wide login (TENANT_DB_USER) is used." : "Empty: the main database login is used."}>
                <input className="dc-input" value={form.dbUser} maxLength={128} autoComplete="off" placeholder="Leave empty for the server-wide login" onChange={(e) => set({ dbUser: e.target.value })} /></Field>
              <Field label="Database password" hint={view.canStorePasswords ? (editing ? "Leave empty to keep the saved password." : "Stored encrypted. Never shown again.") : "To keep a password here, set TENANT_SECRET_KEY on Render first."}>
                <input className="dc-input" type="password" value={form.password} maxLength={256} autoComplete="new-password" onChange={(e) => set({ password: e.target.value })} /></Field>
            </div>
            <div style={{ display: "flex", gap: 18, flexWrap: "wrap", margin: "12px 0" }}>
              <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}><Switch checked={form.encrypt} onChange={(v) => set({ encrypt: v })} label="Encrypt the connection" /> Encrypt the connection (keep on for Azure)</span>
              <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}><Switch checked={form.trustCert} onChange={(v) => set({ trustCert: v })} label="Trust the server certificate" /> Trust the server certificate</span>
              {editing && <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}><Switch checked={form.clearPassword} onChange={(v) => set({ clearPassword: v, ...(v ? { dbUser: "" } : {}) })} label="Remove the saved login" /> Remove the saved login</span>}
            </div>
            <Field label="Notes (optional)"><input className="dc-input" value={form.notes} maxLength={400} onChange={(e) => set({ notes: e.target.value })} /></Field>
            {test && <div className="dc-alert" data-tone={test.ok ? "success" : "warning"} role="status" style={{ marginTop: 12 }}><span>{test.message}</span></div>}
          </form>
        </Panel>
      )}

      {tab === "directory" && (
        <Panel title="Login directory" Icon={KeyRound} desc="Which school each username belongs to. Sign-in asks only that school instead of every school, so it stays fast as schools are added.">
          <TopActions>
            <Button Icon={RefreshCw} onClick={load}>Refresh</Button>
            <Button variant="primary" Icon={KeyRound} loading={busy === "fill" || running} disabled={running} onClick={() => fill("")}>Fill for every school</Button>
          </TopActions>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10, marginBottom: 12 }}>
            <div className="dc-panel" style={{ padding: 12 }}><Muted>Schools filled</Muted><b style={{ fontSize: 20 }}>{filled} / {view.schools.length}</b></div>
            <div className="dc-panel" style={{ padding: 12 }}><Muted>Mode (LOGIN_DIRECTORY on Render)</Muted><b style={{ fontSize: 16, textTransform: "capitalize" }}>{view.mode}</b></div>
            <div className="dc-panel" style={{ padding: 12 }}><Muted>Connections per school</Muted><b style={{ fontSize: 20 }}>{view.poolPerSchool}</b><Muted>at most {view.maxOpenPools} schools open at once</Muted></div>
          </div>
          <div className="dc-alert" data-tone="info" role="status" style={{ marginBottom: 12 }}><span>{MODE_TEXT[view.mode]}</span></div>
          {view.job && (view.job.running || view.job.finishedAt) && (
            <div className="dc-alert" data-tone={view.job.running ? "info" : view.job.errors ? "warning" : "success"} role="status" style={{ marginBottom: 12 }}>
              <span>{view.job.running ? `Filling… ${view.job.done} of ${view.job.total} schools.` : `Last fill: ${view.job.done} schools${view.job.errors ? `, ${view.job.errors} with problems` : ""} (${when(view.job.finishedAt)}).`}</span>
            </div>
          )}
          <div style={{ overflowX: "auto" }}>
            <table className="dc-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
              <thead><tr style={{ textAlign: "left", color: "var(--text-muted)" }}><th style={{ padding: "8px 6px" }}>School</th><th style={{ padding: "8px 6px" }}>Usernames</th><th style={{ padding: "8px 6px" }}>Last filled</th><th style={{ padding: "8px 6px" }} /></tr></thead>
              <tbody>
                {view.schools.map((s) => (
                  <tr key={s.key} style={{ borderTop: "1px solid var(--border)" }}>
                    <td style={{ padding: "9px 6px" }}><b>{s.name}</b><Muted>{s.key}</Muted></td>
                    <td style={{ padding: "9px 6px" }}>{s.directory.usernames.toLocaleString()}{s.sync && s.sync.error ? <Muted style={{ color: "var(--danger, #b42318)" }}>{s.sync.error}</Muted> : null}</td>
                    <td style={{ padding: "9px 6px" }}>{when(s.directory.at)}</td>
                    <td style={{ padding: "9px 6px", textAlign: "right" }}>{s.status !== "suspended" && <Button size="sm" Icon={RefreshCw} loading={busy === `fill:${s.key}`} onClick={() => fill(s.key)}>Fill now</Button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Muted style={{ marginTop: 10 }}>After that it keeps itself up to date: a school is re-read about a minute after people are added there, sign-in fixes missing names, and every school is re-read once a day.</Muted>
        </Panel>
      )}
      {tab === "mini" && (
        <div>
          <label className="dc-field" style={{ marginBottom: 12, maxWidth: 420 }}>
            <span className="dc-field-label">School</span>
            <select className="dc-input" value={miniKey} onChange={(e) => setMiniKey(e.target.value)} aria-label="School for mini schools">
              <option value="">Pick a school…</option>
              {view.schools.filter((s) => s.status !== "suspended" && !s.mini).map((s) => <option key={s.key} value={s.key}>{s.name}{s.mock ? " (mock school)" : ""}</option>)}
            </select>
          </label>
          {miniKey
            ? <MiniSchoolsPanel key={miniKey} api={api} school={view.schools.find((s) => s.key === miniKey) || { key: miniKey, name: miniKey }} notify={notifyAndReload} confirm={confirm} />
            : <EmptyState Icon={School} title="Pick the school to use as a mock school" hint="Each mini school gets its own key and its own copy of every table in that database. The school itself is never changed." />}
        </div>
      )}
      <Toast toast={toast} />
    </div>
  );
}
