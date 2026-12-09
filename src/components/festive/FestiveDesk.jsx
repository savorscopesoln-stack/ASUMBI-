import React, { useCallback, useEffect, useState } from "react";
import { Sparkles, CalendarDays, Settings2, Image as ImageIcon, History, Eye, Power, Wand2, Moon } from "lucide-react";
import { Panel, Button, Tabs, Toast, StatusCard, Switch, TopActions } from "../dashboard/DashboardKit";
import { errText, fmtDay } from "../live/liveUtil";
import { LOOKS, LOOK_IDS, lookOf } from "../../festive/looks.js";
import PosterStudio from "./PosterStudio";

/* =========================================================================
   Doravo Finance → "Festive themes" desk (update 51)
   Automatic festive greetings across the whole app: a thin greeting line
   ("Happy Mashujaa Day") and light decorations (snow at Christmas, fireworks at
   New Year, flag confetti on national days). Automatic by default from the
   Kenyan calendar; Finance can switch it off, show one theme now, change the
   words and days, confirm Eid and Diwali dates, add a custom celebration and
   download holiday posters. Backend: /api/festive/desk (role finance).
========================================================================= */
const OVERLAY_NAME = { snow: "Falling snow", fireworks: "Fireworks", stars: "Twinkling stars", petals: "Spring petals", confetti: "Confetti", flag: "Flag-colour confetti", leaves: "Green leaves", lights: "Festival lights" };
const Row = ({ children, style }) => <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", ...style }}>{children}</div>;
const Muted = ({ children }) => <div style={{ color: "var(--text-muted)", fontSize: 12.5 }}>{children}</div>;
function Field({ label, hint, children }) {
  return <label className="dc-field"><span className="dc-field-label">{label}</span>{children}{hint && <Muted>{hint}</Muted>}</label>;
}
const day = (d) => (d ? fmtDay(`${d}T09:00:00+03:00`) : "—");

function BannerPreview({ active }) {
  if (!active) return <div className="dc-alert" role="status"><Moon size={16} /><span>No festive theme on this day. The app looks as usual.</span></div>;
  const L = lookOf(active.look);
  return (
    <div style={{ borderRadius: 10, overflow: "hidden", border: "1px solid var(--border)" }} data-testid="festive-preview">
      <div style={{ display: "flex", gap: 10, alignItems: "center", justifyContent: "center", flexWrap: "wrap", padding: "9px 14px", color: "#fff", background: `linear-gradient(90deg, ${L.banner[0]}, ${L.banner[1]})`, textAlign: "center" }}>
        <b style={{ fontFamily: "'Playfair Display', Georgia, serif", color: L.gold, fontSize: 16 }}>{active.greeting}</b>
        {active.sub ? <span style={{ opacity: 0.92, fontSize: 13.5 }}>{active.sub}</span> : null}
      </div>
      {L.kenya ? <div style={{ height: 4, background: "linear-gradient(180deg, #000 0 25%, #fff 25% 37%, #bb0000 37% 63%, #fff 63% 75%, #006600 75%)" }} /> : null}
      <div style={{ padding: "8px 12px", fontSize: 12.5, color: "var(--text-secondary)" }}>
        {active.banner === false ? "Greeting line off · " : ""}{active.overlay === false ? "Decorations off" : `Decorations: ${OVERLAY_NAME[L.overlay] || "none"}`} · shows {day(active.from)} to {day(active.to)}{active.source === "manual" ? " · shown by hand" : ""}
      </div>
    </div>
  );
}

export default function FestiveDesk({ api }) {
  const [tab, setTab] = useState("now");
  const [toast, setToast] = useState(null);
  const [view, setView] = useState(null);
  const [draft, setDraft] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const notify = useCallback((msg, type = "success") => setToast({ msg, type, id: Date.now() }), []);
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(null), 4000); return () => clearTimeout(t); }, [toast]);

  const load = useCallback(() => api.get("/festive/desk").then((r) => { setView(r.data); setDraft(r.data.settings); setDirty(false); setError(""); }).catch((e) => setError(errText(e))), [api]);
  useEffect(() => { load(); }, [load]);
  const edit = (fn) => { setDraft((d) => fn(d)); setDirty(true); };
  const save = async (next = draft, msg = "Saved. Everyone sees it within a few minutes.") => {
    setBusy(true);
    try {
      const r = await api.put("/festive/desk", { settings: next });
      setView(r.data); setDraft(r.data.settings); setDirty(false);
      window.dispatchEvent(new CustomEvent("doravo-festive", { detail: { active: r.data.active } }));
      notify(msg);
    } catch (e) { notify(errText(e), "error"); }
    setBusy(false);
  };

  if (error) return <StatusCard error title="Could not load festive themes" message={error}><Button onClick={load}>Try again</Button></StatusCard>;
  if (!view || !draft) return <StatusCard loading title="Loading…" />;
  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <Tabs value={tab} onChange={setTab} tabs={[
          { key: "now", label: "Now", Icon: Sparkles },
          { key: "calendar", label: "Calendar", Icon: CalendarDays },
          { key: "settings", label: "Settings", Icon: Settings2 },
          { key: "posters", label: "Posters", Icon: ImageIcon },
          { key: "audit", label: "Audit", Icon: History },
        ]} />
      </div>
      {(tab === "calendar" || tab === "settings") && <TopActions><Button variant="primary" loading={busy} disabled={!dirty} onClick={() => save()}>Save</Button></TopActions>}
      {tab === "now" && <Now api={api} view={view} busy={busy} save={save} />}
      {tab === "calendar" && <Calendar view={view} draft={draft} edit={edit} />}
      {tab === "settings" && <SettingsTab view={view} draft={draft} edit={edit} />}
      {tab === "posters" && <PosterStudio view={view} notify={notify} />}
      {tab === "audit" && <Audit view={view} />}
      <Toast toast={toast} />
    </div>
  );
}

function Now({ api, view, busy, save }) {
  const s = view.settings;
  const [pday, setPday] = useState("");
  const [prev, setPrev] = useState(null);
  const [pick, setPick] = useState(s.manualId || "christmas");
  const preview = async (d) => {
    setPday(d);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) { setPrev(null); return; }
    try { const r = await api.get(`/festive/desk?date=${d}`); setPrev(r.data.preview); } catch { setPrev(null); }
  };
  const modeText = s.mode === "off" ? "Off: no festive themes anywhere." : s.mode === "manual" ? "Showing one theme by hand until you switch back to automatic." : "Automatic: themes follow the Kenyan calendar.";
  return (
    <>
      <Panel title="Today" Icon={Sparkles} desc={`${day(view.today)} · ${modeText}`}>
        <BannerPreview active={view.active} />
        <Row style={{ marginTop: 14 }}>
          <Button Icon={Wand2} variant={s.mode === "auto" ? "primary" : "secondary"} disabled={busy || s.mode === "auto"} onClick={() => save({ ...s, mode: "auto" }, "Automatic festive themes are on.")}>Automatic</Button>
          <Button Icon={Power} variant={s.mode === "off" ? "primary" : "secondary"} disabled={busy || s.mode === "off"} onClick={() => save({ ...s, mode: "off" }, "Festive themes are off.")}>Off</Button>
          <select className="dc-input" style={{ width: "auto", minWidth: 170 }} value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Theme to show now">
            {view.festivals.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            {s.custom ? <option value="custom">{s.custom.name}</option> : null}
          </select>
          <Button Icon={Eye} disabled={busy} onClick={() => save({ ...s, mode: "manual", manualId: pick }, "Showing it now.")}>Show now</Button>
        </Row>
      </Panel>
      <Panel title="Coming up" Icon={CalendarDays} style={{ marginTop: 14 }}>
        {view.upcoming.length ? (
          <div style={{ display: "grid", gap: 8 }}>
            {view.upcoming.map((u) => (
              <Row key={`${u.id}${u.year}`} style={{ justifyContent: "space-between", borderBottom: "1px solid var(--border)", paddingBottom: 8 }}>
                <span><b>{u.name}</b> · {u.greeting}</span>
                <Muted>{day(u.day)} · shows from {day(u.from)}{u.moon && !u.confirmed ? " · date waits for the moon" : ""}</Muted>
              </Row>
            ))}
          </div>
        ) : <Muted>Nothing switched on in the next months.</Muted>}
      </Panel>
      <Panel title="See any day" Icon={Eye} desc="Pick a date to see what the app will show then (uses the saved settings)." style={{ marginTop: 14 }}>
        <Row><input className="dc-input" type="date" style={{ width: "auto" }} value={pday} onChange={(e) => preview(e.target.value)} aria-label="Date to preview" /></Row>
        {prev ? <div style={{ marginTop: 12 }}><BannerPreview active={prev.active} /></div> : null}
      </Panel>
    </>
  );
}

function Calendar({ view, draft, edit }) {
  const years = Object.keys(view.calendar).sort();
  const [year, setYear] = useState(years[0]);
  const rows = view.calendar[year] || [];
  const setF = (id, patch) => edit((d) => ({ ...d, festivals: { ...d.festivals, [id]: { ...d.festivals[id], ...patch } } }));
  return (
    <Panel title="Festival calendar" Icon={CalendarDays} desc="Switch festivals on or off, change the words and how many days the theme shows. Changes show here after Save.">
      <Row style={{ marginBottom: 12 }}>
        {years.map((y) => <Button key={y} size="sm" variant={y === year ? "primary" : "secondary"} onClick={() => setYear(y)}>{y}</Button>)}
      </Row>
      <div style={{ display: "grid", gap: 12 }}>
        {rows.map((c) => {
          const f = draft.festivals[c.id];
          return (
            <div key={c.id} style={{ border: "1px solid var(--border)", borderRadius: 12, padding: 12, opacity: f.on ? 1 : 0.65 }} data-festival={c.id}>
              <Row style={{ justifyContent: "space-between" }}>
                <Row><Switch checked={f.on} onChange={(v) => setF(c.id, { on: !!v })} label={`${c.name} on`} /><b>{c.name}</b>{!c.holiday ? <Muted>(not a public holiday)</Muted> : null}</Row>
                <Muted>{day(c.day)} · shows {day(c.from)} to {day(c.to)}{c.moon ? (c.confirmed ? " · date confirmed" : " · expected date, set the gazetted one below") : ""}</Muted>
              </Row>
              <div className="dc-form-2" style={{ marginTop: 10 }}>
                <Field label="Greeting" hint={c.id === "newyear" ? "{year} becomes the new year" : null}><input className="dc-input" value={f.greeting} maxLength={60} onChange={(e) => setF(c.id, { greeting: e.target.value })} /></Field>
                <Field label="Message"><input className="dc-input" value={f.sub} maxLength={120} onChange={(e) => setF(c.id, { sub: e.target.value })} /></Field>
                <Field label="Days before"><input className="dc-input" type="number" min={0} max={31} value={f.before} onChange={(e) => setF(c.id, { before: Number(e.target.value) })} /></Field>
                <Field label="Days after"><input className="dc-input" type="number" min={0} max={14} value={f.after} onChange={(e) => setF(c.id, { after: Number(e.target.value) })} /></Field>
                {c.moon ? <Field label={`Gazetted date ${year}`} hint="Eid follows the moon sighting (Chief Kadhi); set it once gazetted"><input className="dc-input" type="date" min={`${year}-01-01`} max={`${year}-12-31`} value={f.dates?.[year] || ""} onChange={(e) => setF(c.id, { dates: { ...(f.dates || {}), [year]: e.target.value || undefined } })} /></Field> : null}
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

function SettingsTab({ draft, edit }) {
  const set = (patch) => edit((d) => ({ ...d, ...patch }));
  const c = draft.custom || { on: true, name: "", greeting: "", sub: "", look: "newyear", start: "", end: "" };
  const setC = (patch) => edit((d) => ({ ...d, custom: { ...c, ...patch } }));
  return (
    <>
      <Panel title="How themes show" Icon={Settings2}>
        <Field label="Mode">
          <select className="dc-input" value={draft.mode} onChange={(e) => set({ mode: e.target.value })} data-testid="festive-mode">
            <option value="auto">Automatic (follows the Kenyan calendar)</option>
            <option value="manual">Show one theme now</option>
            <option value="off">Off</option>
          </select>
        </Field>
        {draft.mode === "manual" && (
          <Field label="Theme to show">
            <select className="dc-input" value={draft.manualId} onChange={(e) => set({ manualId: e.target.value })}>
              {LOOK_IDS.map((id) => <option key={id} value={id}>{LOOKS[id].label}</option>)}
              {draft.custom ? <option value="custom">{draft.custom.name || "Custom celebration"}</option> : null}
            </select>
          </Field>
        )}
        <Row style={{ margin: "12px 0" }}><Switch checked={draft.banner} onChange={(v) => set({ banner: !!v })} label="Greeting line" /><span>Greeting line under the top bar ("Happy Mashujaa Day"). Anyone can hide it for the day.</span></Row>
        <Row style={{ margin: "12px 0" }}><Switch checked={draft.overlay} onChange={(v) => set({ overlay: !!v })} label="Decorations" /><span>Decorations over the pages (snow, fireworks, confetti …). They never block a press and skip people who ask for less motion.</span></Row>
        <Field label="Amount of decoration">
          <select className="dc-input" value={draft.intensity} onChange={(e) => set({ intensity: e.target.value })}>
            <option value="light">Light (recommended)</option>
            <option value="normal">Normal</option>
          </select>
        </Field>
        <Muted>Nothing festive shows on exam pages or while exam mode is on.</Muted>
      </Panel>
      <Panel title="Custom celebration" Icon={Sparkles} desc="For your own day: prize giving, a school anniversary, a national event. Shows between the two dates in automatic mode." style={{ marginTop: 14 }}>
        <div className="dc-form-2">
          <Field label="Name"><input className="dc-input" value={c.name} maxLength={60} placeholder="e.g. Prize giving day" onChange={(e) => setC({ name: e.target.value })} /></Field>
          <Field label="Greeting"><input className="dc-input" value={c.greeting} maxLength={60} placeholder="e.g. Congratulations, class of 2026" onChange={(e) => setC({ greeting: e.target.value })} /></Field>
          <Field label="Message"><input className="dc-input" value={c.sub} maxLength={120} onChange={(e) => setC({ sub: e.target.value })} /></Field>
          <Field label="Look">
            <select className="dc-input" value={c.look} onChange={(e) => setC({ look: e.target.value })}>
              {LOOK_IDS.map((id) => <option key={id} value={id}>{LOOKS[id].label}</option>)}
            </select>
          </Field>
          <Field label="From"><input className="dc-input" type="date" value={c.start} onChange={(e) => setC({ start: e.target.value })} /></Field>
          <Field label="To"><input className="dc-input" type="date" value={c.end} onChange={(e) => setC({ end: e.target.value })} /></Field>
        </div>
        <Row style={{ marginTop: 10 }}>
          <Switch checked={c.on !== false} onChange={(v) => setC({ on: !!v })} label="Custom celebration on" /><span>On</span>
          {draft.custom ? <Button size="sm" onClick={() => edit((d) => ({ ...d, custom: null, manualId: d.manualId === "custom" ? "christmas" : d.manualId }))}>Remove</Button> : null}
        </Row>
        <Muted>Needs a greeting and both dates; otherwise it is not saved.</Muted>
      </Panel>
    </>
  );
}

function Audit({ view }) {
  return (
    <Panel title="Changes" Icon={History} desc="The last 20 changes to festive themes.">
      {view.audit.length ? (
        <div style={{ display: "grid", gap: 8 }}>
          {view.audit.map((a, i) => <Row key={i} style={{ justifyContent: "space-between", borderBottom: "1px solid var(--border)", paddingBottom: 6 }}><span>{a.what}</span><Muted>{a.by} · {new Date(a.at).toLocaleString("en-KE")}</Muted></Row>)}
        </div>
      ) : <Muted>No changes yet.</Muted>}
    </Panel>
  );
}
