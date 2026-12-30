import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Lock, LockOpen, CalendarClock, Plus, Trash2, RefreshCw, Info, ShieldAlert } from "lucide-react";
import API from "../../api";
import { Panel, Button, Badge, Skeleton, EmptyState, useConfirm } from "../dashboard/DashboardKit";

/* E-Assessments > Exam mode (update 10)
   While exam mode is on, every device that has ever opened this school's Doravo opens only the Take exam
   page for students and signed-out visitors; staff who sign in with their password get the normal app.
     Switch on now / off now   reaches each device the next time it is online
     Scheduled periods         saved on every device ahead of time, so they lock on time even with no internet
   Backend: /api/exam-mode (routes/examMode.js). Device side: utils/examMode.js, components/ExamModeGate.jsx. */

const fmt = (v) => (v ? new Date(v).toLocaleString("en-KE", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
const pad = (n) => String(n).padStart(2, "0");
const localInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const stateOf = (w, now) => {
  if (w.cancelled) return { label: "Cancelled", tone: undefined };
  const a = new Date(w.start).getTime(), b = new Date(w.end).getTime();
  if (now >= b) return { label: "Ended", tone: undefined };
  if (now >= a) return { label: "Running", tone: "warning" };
  return { label: "Coming", tone: "info" };
};

export default function ExamModePanel({ showToast }) {
  const confirm = useConfirm();
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(() => {
    const s = new Date(); s.setDate(s.getDate() + 1); s.setHours(8, 0, 0, 0);
    const e = new Date(s); e.setHours(17, 0, 0, 0);
    return { start: localInput(s), end: localInput(e), label: "" };
  });

  const load = useCallback(async () => {
    setErr("");
    try { const r = await API.get("/exam-mode", { noCache: true }); setData(r.data); }
    catch (e) { setErr(e?.response?.data?.message || "Could not load exam mode."); }
  }, []);
  useEffect(() => { load(); }, [load]);

  // Anti-cheat flags in the last 24 hours (Device locks tab has the detail).
  const [flags, setFlags] = useState(null);
  useEffect(() => {
    let live = true;
    API.get("/e-assessments/admin/integrity-recent?hours=24")
      .then((r) => { if (live) setFlags(r.data || null); })
      .catch(() => {});
    return () => { live = false; };
  }, []);

  const now = Date.now();
  const windows = useMemo(() => (data?.all || []).slice().sort((a, b) => new Date(b.start) - new Date(a.start)), [data]);

  const setSwitch = async (on) => {
    const ok = await confirm(on
      ? "Switch exam mode on now? Students will open only the Take exam page, and the Doravo apps will lock themselves into the exam kiosk, as soon as each device is online. Staff can still sign in with their password."
      : "Switch exam mode off now? This also ends a scheduled period that is running now. Later periods still start on time.",
    { confirmLabel: on ? "Switch on" : "Switch off", danger: on });
    if (!ok) return;
    setBusy(true);
    try { const r = await API.post("/exam-mode/switch", { on }); showToast?.(r.data?.message || "Saved."); await load(); }
    catch (e) { showToast?.(e?.response?.data?.message || "Could not change exam mode.", "error"); }
    finally { setBusy(false); }
  };

  const addWindow = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await API.post("/exam-mode/windows", { startsAt: new Date(form.start).toISOString(), endsAt: new Date(form.end).toISOString(), label: form.label });
      showToast?.("Period added. Devices save it the next time they are online.");
      setForm((f) => ({ ...f, label: "" }));
      await load();
    } catch (e2) { showToast?.(e2?.response?.data?.message || "Could not add the period.", "error"); }
    finally { setBusy(false); }
  };

  const cancelWindow = async (w) => {
    if (!(await confirm(`Cancel the exam mode period ${fmt(w.start)} to ${fmt(w.end)}?`, { confirmLabel: "Cancel period", danger: true }))) return;
    setBusy(true);
    try { await API.delete(`/exam-mode/windows/${w.id}`); showToast?.("Period cancelled."); await load(); }
    catch (e) { showToast?.(e?.response?.data?.message || "Could not cancel the period.", "error"); }
    finally { setBusy(false); }
  };

  if (err) return <Panel title="Exam mode" Icon={Lock}><EmptyState Icon={Info} title={err}><Button Icon={RefreshCw} onClick={load}>Try again</Button></EmptyState></Panel>;
  if (!data) return <Panel title="Exam mode" Icon={Lock}><Skeleton h={18} w="40%" /><Skeleton h={14} w="70%" style={{ marginTop: 12 }} /></Panel>;

  const manualOn = !!data.manual?.on;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Panel
        title="Exam mode"
        Icon={data.active ? Lock : LockOpen}
        desc="While it is on, students open only the Take exam page, and the Doravo apps lock themselves into the exam kiosk on every phone and computer. Teachers and office staff who sign in with their password get the normal app."
        actions={manualOn || data.active
          ? <Button variant="secondary" Icon={LockOpen} loading={busy} onClick={() => setSwitch(false)}>Switch off now</Button>
          : <Button variant="primary" Icon={Lock} loading={busy} onClick={() => setSwitch(true)}>Switch on now</Button>}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", fontSize: 13.5 }}>
          <Badge tone={data.active ? "warning" : "success"}>{data.active ? "On" : "Off"}</Badge>
          <span style={{ color: "var(--text-secondary)" }}>
            {manualOn ? "Switched on by hand. It stays on until you switch it off."
              : data.active ? `A scheduled period is running until ${fmt(data.until)}.`
              : data.windows?.length ? `Next period starts ${fmt(data.windows[0].start)}.` : "No period is scheduled."}
            {data.updatedBy ? ` Last changed by ${data.updatedBy}, ${fmt(data.updatedAt)}.` : ""}
          </span>
        </div>
        {flags && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 12, fontSize: 12.5, color: "var(--text-secondary)", flexWrap: "wrap" }}>
            <ShieldAlert size={14} aria-hidden="true" style={{ color: flags.flaggedStudents > 0 ? "var(--warning, #b45309)" : "var(--text-muted)", flexShrink: 0 }} />
            {flags.flaggedStudents > 0 ? (
              <span>
                <strong style={{ color: "var(--text)" }}>{flags.flaggedStudents} student{flags.flaggedStudents === 1 ? "" : "s"} flagged</strong> in the last 24 hours ({flags.seriousEvents} serious event{flags.seriousEvents === 1 ? "" : "s"}). Details are under the Device locks tab → Exam integrity.
              </span>
            ) : (
              <span>No students were flagged by the exam kiosk in the last 24 hours.</span>
            )}
          </div>
        )}
        <p style={{ margin: "12px 0 0", fontSize: 12.5, color: "var(--text-muted)", lineHeight: 1.55 }}>
          The Doravo apps (Android phones and the Windows Exam Kiosk) remember this switch on the device itself, so a scheduled
          period locks them on time even with no internet, and the app itself becomes the kiosk. A normal browser remembers
          nothing: it checks live and locks only while a student is signed in. Switching on or off by hand reaches every device the next time it is online.
        </p>
      </Panel>

      <Panel title="Scheduled periods" Icon={CalendarClock} desc="Set them a day or more ahead, so every device has saved them before the exams start. One period can last up to 14 days.">
        <form onSubmit={addWindow} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 10, alignItems: "end" }}>
          <label className="dc-field"><span className="dc-field-label">Starts</span><input className="dc-input" type="datetime-local" required value={form.start} onChange={(e) => setForm((f) => ({ ...f, start: e.target.value }))} /></label>
          <label className="dc-field"><span className="dc-field-label">Ends</span><input className="dc-input" type="datetime-local" required value={form.end} onChange={(e) => setForm((f) => ({ ...f, end: e.target.value }))} /></label>
          <label className="dc-field"><span className="dc-field-label">Name (optional)</span><input className="dc-input" maxLength={120} placeholder="e.g. End of term exams" value={form.label} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} /></label>
          <Button type="submit" variant="primary" Icon={Plus} loading={busy}>Add period</Button>
        </form>

        {windows.length === 0 ? (
          <div style={{ marginTop: 14 }}><EmptyState Icon={CalendarClock} title="No periods yet" hint="Add the dates and times of your exams above." /></div>
        ) : (
          <div className="dc-table-wrap" style={{ marginTop: 16 }}>
            <table className="dc-table" aria-label="Exam mode periods">
              <thead><tr><th>Starts</th><th>Ends</th><th>Name</th><th>Added by</th><th>Status</th><th aria-label="Actions" /></tr></thead>
              <tbody>
                {windows.map((w) => {
                  const st = stateOf(w, now);
                  return (
                    <tr key={w.id}>
                      <td>{fmt(w.start)}</td>
                      <td>{fmt(w.end)}</td>
                      <td>{w.label || "—"}</td>
                      <td>{w.by || "—"}</td>
                      <td><Badge tone={st.tone}>{st.label}</Badge></td>
                      <td style={{ textAlign: "right" }}>
                        {!w.cancelled && st.label !== "Ended" && <Button size="sm" variant="ghost" Icon={Trash2} disabled={busy} onClick={() => cancelWindow(w)}>Cancel</Button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
