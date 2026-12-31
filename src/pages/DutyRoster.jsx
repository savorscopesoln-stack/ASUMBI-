import React, { useCallback, useEffect, useState } from "react";
import API from "../api";
import { CalendarClock, Users, ShieldCheck, Trash2, RefreshCw, Sparkles } from "lucide-react";
import { Screen, PageHeader, Panel, Button, Badge, Skeleton, EmptyState, Toast, MetricStrip } from "../components/dashboard/DashboardKit";
import ExportButtons from "../components/ExportButtons";

/* Duty roster: a small team of teachers on duty for a whole week at a time
   (rotating through the staff list), plus week supervisors picked
   automatically from the senior teachers — or by hand. When a teacher's
   week arrives, the TOD role is added to their own teacher login for that
   week (Mon–Sun) automatically; the office/TOD account keeps this page. */

const fmt = (d) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "—");
const todayStr = () => new Date().toISOString().slice(0, 10);
function nextMondayStr() {
  const d = new Date();
  const add = ((8 - d.getDay()) % 7) || 7;
  d.setDate(d.getDate() + (d.getDay() === 1 ? 7 : add));
  return d.toISOString().slice(0, 10);
}
const errText = (e, fb) => e?.response?.data?.message || fb;

export default function DutyRoster() {
  const [toast, setToast] = useState(null);
  const notify = useCallback((msg, type = "success") => setToast({ msg, type, id: Date.now() }), []);
  const [weeks, setWeeks] = useState(null);
  const [teachers, setTeachers] = useState([]);
  const [busy, setBusy] = useState(false);
  const [confirmId, setConfirmId] = useState(null);

  const [startDate, setStartDate] = useState(nextMondayStr);
  const [weeksCount, setWeeksCount] = useState(12);
  const [teamSize, setTeamSize] = useState(3);
  const [supervisors, setSupervisors] = useState(1);
  const [supMode, setSupMode] = useState("auto"); // auto = senior teachers rotate
  const [manualSup, setManualSup] = useState([]);

  const load = useCallback(async () => {
    try {
      const r = await API.get("/staff-roles/duty-roster", { noCache: true });
      setWeeks(r.data?.weeks || []);
    } catch (e) {
      setWeeks([]);
      notify(errText(e, "Could not load the duty roster."), "error");
    }
  }, [notify]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    API.get("/staff-roles/teachers", { noCache: true })
      .then((r) => setTeachers(r.data?.teachers || []))
      .catch(() => setTeachers([]));
  }, []);

  const generate = async () => {
    if (busy) return;
    if (supMode === "manual" && manualSup.length === 0) { notify("Pick at least one week supervisor, or use automatic senior rotation.", "error"); return; }
    setBusy(true);
    try {
      const r = await API.post("/staff-roles/duty-roster/generate", {
        start_date: startDate,
        weeks: Number(weeksCount),
        team_size: Number(teamSize),
        supervisors_per_week: Number(supervisors),
        supervisor_ids: supMode === "manual" ? manualSup : [],
      });
      notify(r.data?.message || "Roster generated.");
      await load();
    } catch (e) {
      notify(errText(e, "Could not generate the roster."), "error");
    } finally { setBusy(false); }
  };

  const removeWeek = async (id) => {
    if (confirmId !== id) { setConfirmId(id); return; }
    setBusy(true);
    try {
      await API.delete(`/staff-roles/duty-roster/${id}`);
      setConfirmId(null);
      notify("Roster week deleted.");
      await load();
    } catch (e) { notify(errText(e, "Could not delete that week."), "error"); }
    finally { setBusy(false); }
  };

  const today = todayStr();
  const current = (weeks || []).find((w) => today >= w.week_start && today <= w.week_end) || null;
  const exportRows = (weeks || []).flatMap((w) => [
    ...(w.supervisors || []).map((a) => [`${fmt(w.week_start)} – ${fmt(w.week_end)}`, "Week supervisor", a.teacher_name, a.staffId || "", a.subject || ""]),
    ...(w.duty_team || []).map((a) => [`${fmt(w.week_start)} – ${fmt(w.week_end)}`, "Teacher on duty", a.teacher_name, a.staffId || "", a.subject || ""]),
  ]);

  return (
    <Screen>
      <Toast toast={toast} />
      <PageHeader title="Duty roster" Icon={CalendarClock}
        desc="Teachers on duty work in a team for a whole week (Mon–Sun), then the next team takes over. A teacher's TOD role is added automatically for their week."
        actions={<Button Icon={RefreshCw} onClick={load} loading={busy}>Refresh</Button>} />

      <div style={{ marginBottom: 20 }}>
        <MetricStrip
          loading={!weeks}
          items={[
            { label: "Roster weeks", value: (weeks || []).length, Icon: CalendarClock, foot: "Generated" },
            { label: "Teachers", value: teachers.length || "—", Icon: Users, foot: "Rotation pool" },
            { label: "On duty now", value: current ? (current.duty_team || []).length : 0, Icon: Users, foot: current ? `${fmt(current.week_start)} – ${fmt(current.week_end)}` : "No duty team this week" },
            { label: "Supervisors now", value: current ? (current.supervisors || []).length : 0, Icon: ShieldCheck, foot: "This week" },
          ]}
        />
      </div>

      <div style={{ display: "grid", gap: 20 }}>
        <Panel title="Generate roster" Icon={Sparkles} desc="Teams rotate through the staff list week by week. Supervisors rotate through the senior teachers (the earliest staff records) unless you pick names. Regenerating a week replaces that week.">
          <div style={{ display: "grid", gap: 14 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
              <label className="dc-field"><span className="dc-field-label">First week (Monday)</span>
                <input className="dc-input" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></label>
              <label className="dc-field"><span className="dc-field-label">Weeks to generate</span>
                <input className="dc-input dc-num" type="number" min="1" max="52" value={weeksCount} onChange={(e) => setWeeksCount(e.target.value)} /></label>
              <label className="dc-field"><span className="dc-field-label">Teachers on duty per week</span>
                <input className="dc-input dc-num" type="number" min="1" max="20" value={teamSize} onChange={(e) => setTeamSize(e.target.value)} /></label>
              <label className="dc-field"><span className="dc-field-label">Week supervisors</span>
                <input className="dc-input dc-num" type="number" min="1" max="10" value={supervisors} onChange={(e) => setSupervisors(e.target.value)} /></label>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
              <label className="dc-field"><span className="dc-field-label">Week supervisors</span>
                <select className="dc-select" value={supMode} onChange={(e) => setSupMode(e.target.value)}>
                  <option value="auto">Automatic — senior teachers rotate</option>
                  <option value="manual">I will pick the supervisors</option>
                </select></label>
            </div>
            {supMode === "manual" && (
              <fieldset style={{ border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", padding: 14, margin: 0 }}>
                <legend className="dc-field-label" style={{ padding: "0 6px" }}>Supervisor pool ({manualSup.length} picked — they rotate week to week)</legend>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))", gap: 8, maxHeight: 220, overflowY: "auto" }}>
                  {teachers.map((t) => (
                    <label key={t.id} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, cursor: "pointer" }}>
                      <input type="checkbox" checked={manualSup.includes(t.id)}
                        onChange={() => setManualSup((cur) => (cur.includes(t.id) ? cur.filter((x) => x !== t.id) : [...cur, t.id]))}
                        style={{ accentColor: "var(--primary)" }} />
                      {t.name}<span className="dc-muted">({t.staffId})</span>
                    </label>
                  ))}
                  {teachers.length === 0 && <span className="dc-muted">No teachers loaded.</span>}
                </div>
              </fieldset>
            )}
            <div><Button variant="primary" Icon={Sparkles} loading={busy} disabled={busy || !startDate} onClick={generate}>Generate roster</Button></div>
          </div>
        </Panel>

        <Panel title="Roster" Icon={CalendarClock} desc="The TOD role switches on automatically for a teacher when their week arrives, and off again when it ends."
          actions={exportRows.length > 0 ? <ExportButtons title="Duty roster" head={["Week", "Role", "Teacher", "Staff ID", "Subject"]} rows={exportRows} /> : null}>
          {!weeks ? <Skeleton h={160} />
            : weeks.length === 0 ? <EmptyState Icon={CalendarClock} title="No roster yet" hint="Generate a roster above. Weeks already generated will appear here." />
            : (
              <div className="dc-table-wrap"><table className="dc-table" aria-label="Duty roster">
                <thead><tr><th>Week</th><th>Week supervisors</th><th>Teachers on duty</th><th aria-label="Actions" /></tr></thead>
                <tbody>{weeks.map((w) => {
                  const isCurrent = today >= w.week_start && today <= w.week_end;
                  return (
                    <tr key={w.id}>
                      <td style={{ fontWeight: 600 }}>{fmt(w.week_start)} – {fmt(w.week_end)}{isCurrent && <div style={{ marginTop: 4 }}><Badge tone="success">This week</Badge></div>}</td>
                      <td>{(w.supervisors || []).map((a) => <div key={`s${a.teacher_id}`}>{a.teacher_name}</div>)}</td>
                      <td>{(w.duty_team || []).map((a) => <div key={`d${a.teacher_id}`}>{a.teacher_name}</div>)}</td>
                      <td style={{ textAlign: "right" }}>
                        {confirmId === w.id ? (
                          <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                            <span className="dc-muted" style={{ fontSize: 12.5 }}>Delete this week?</span>
                            <Button size="sm" disabled={busy} onClick={() => setConfirmId(null)}>Cancel</Button>
                            <Button size="sm" variant="danger" loading={busy} disabled={busy} onClick={() => removeWeek(w.id)}>Delete</Button>
                          </span>
                        ) : (
                          <Button size="sm" variant="ghost" Icon={Trash2} disabled={busy} onClick={() => removeWeek(w.id)}>Delete</Button>
                        )}
                      </td>
                    </tr>
                  );
                })}</tbody>
              </table></div>
            )}
        </Panel>
      </div>
    </Screen>
  );
}
