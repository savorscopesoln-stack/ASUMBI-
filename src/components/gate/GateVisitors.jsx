import React, { useCallback, useEffect, useState } from "react";
import API from "../../api";
import { UserPlus, LogOut, RefreshCw, Users, X } from "lucide-react";
import { Panel, Badge, Button, EmptyState, Skeleton, Toast } from "../dashboard/DashboardKit";
import ExportButtons from "../ExportButtons";

/* =========================================================================
   GATE VISITOR LOG (update 90) — Gate page.
   Sign visitors in (name, ID number, phone, whom they visit, why, vehicle, badge, group size)
   and out again. Shows everyone still on site first, then the day's log; any past day can be
   opened and exported. Backend: GET/POST /gate/visitors, PUT /gate/visitors/:id/out.
========================================================================= */
const EMPTY = { name: "", id_no: "", phone: "", visiting: "", purpose: "", vehicle: "", badge: "", people: 1 };
const todayStr = () => new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);
const fmt = (t) => (t ? new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—");

// update 95: base = "/visitors" on the stand-alone Visitors page (the Visitor book module), "/gate/visitors" in the Gate page
export default function GateVisitors({ base = "/gate/visitors" } = {}) {
  const [date, setDate] = useState(todayStr());
  const [data, setData] = useState({ rows: [], on_site: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState(null);
  const say = (msg, type = "success") => setToast({ msg, type, id: Date.now() });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const load = useCallback(async (d) => {
    try {
      const r = await API.get(base, { params: { date: d }, noCache: true });
      setData({ rows: r.data?.rows || [], on_site: r.data?.on_site || 0, total: r.data?.total || 0 });
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [base]);

  useEffect(() => { load(date); }, [date, load]);

  const signIn = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const r = await API.post(base, { ...form, people: Number(form.people) || 1 });
      say(r.data?.message || "Visitor signed in.");
      setForm(EMPTY);
      setAdding(false);
      if (date !== todayStr()) setDate(todayStr()); else load(date);
    } catch (err) {
      say(err?.response?.data?.message || "The visitor could not be signed in.", "error");
    } finally {
      setSaving(false);
    }
  };

  const signOut = async (v) => {
    if (busyId) return;
    setBusyId(v.id);
    try {
      const r = await API.put(`${base}/${v.id}/out`);
      say(r.data?.message || "Signed out.");
      load(date);
    } catch (err) {
      say(err?.response?.data?.message || "Could not sign the visitor out.", "error");
      load(date);
    } finally {
      setBusyId(null);
    }
  };

  const exportRows = data.rows.map((v) => ({
    Name: v.name, "ID no.": v.id_no || "", Phone: v.phone || "", Visiting: v.visiting, Purpose: v.purpose,
    People: v.people, Vehicle: v.vehicle || "", Badge: v.badge || "", In: fmt(v.time_in), Out: v.time_out ? fmt(v.time_out) : "On site",
    "Signed in by": v.in_by || "", "Signed out by": v.out_by || "",
  }));

  return (
    <Panel
      title="Visitors"
      Icon={Users}
      desc="Sign visitors in at the gate and out when they leave. Everyone still on site is listed first."
      style={{ marginBottom: 20 }}
      actions={
        <>
          <Badge tone={data.on_site ? "warning" : undefined}>{data.on_site} on site</Badge>
          <input type="date" className="dc-input" value={date} max={todayStr()} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Visitor log date" style={{ width: 150 }} />
          <Button size="sm" Icon={RefreshCw} onClick={() => load(date)} aria-label="Refresh visitors">Refresh</Button>
          <Button size="sm" variant={adding ? "secondary" : "primary"} Icon={adding ? X : UserPlus} onClick={() => setAdding((a) => !a)}>{adding ? "Close" : "Sign in a visitor"}</Button>
        </>
      }
    >
      <Toast toast={toast} />
      {adding && (
        <form onSubmit={signIn} style={{ display: "grid", gap: 10, padding: "4px 0 16px", marginBottom: 14, borderBottom: "1px solid var(--border)" }}>
          <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
            <label className="dc-field"><span className="dc-field-label">Full name</span><input className="dc-input" value={form.name} onChange={set("name")} maxLength={150} autoFocus /></label>
            <label className="dc-field"><span className="dc-field-label">ID or passport no. (optional)</span><input className="dc-input dc-num" value={form.id_no} onChange={set("id_no")} maxLength={40} /></label>
            <label className="dc-field"><span className="dc-field-label">Phone (optional)</span><input className="dc-input dc-num" inputMode="tel" value={form.phone} onChange={set("phone")} maxLength={30} /></label>
            <label className="dc-field"><span className="dc-field-label">Visiting</span><input className="dc-input" value={form.visiting} onChange={set("visiting")} maxLength={150} placeholder="Person, office or student" /></label>
            <label className="dc-field"><span className="dc-field-label">Reason for the visit</span><input className="dc-input" value={form.purpose} onChange={set("purpose")} maxLength={200} placeholder="e.g. Parent visit, delivery, meeting" /></label>
            <label className="dc-field"><span className="dc-field-label">Vehicle reg. (optional)</span><input className="dc-input" value={form.vehicle} onChange={set("vehicle")} maxLength={20} placeholder="KDA 123A" /></label>
            <label className="dc-field"><span className="dc-field-label">Badge no. (optional)</span><input className="dc-input" value={form.badge} onChange={set("badge")} maxLength={20} /></label>
            <label className="dc-field"><span className="dc-field-label">People in the group</span><input className="dc-input dc-num" type="number" min={1} max={50} value={form.people} onChange={set("people")} /></label>
          </div>
          <div><Button type="submit" variant="primary" Icon={UserPlus} loading={saving} disabled={saving}>Sign in</Button></div>
        </form>
      )}

      {loading ? (
        <div style={{ display: "grid", gap: 8 }}>{[0, 1].map((i) => <Skeleton key={i} h={40} />)}</div>
      ) : failed ? (
        <EmptyState Icon={Users} title="Could not load the visitors" hint="Check the connection and press Refresh." />
      ) : !data.rows.length ? (
        <EmptyState Icon={Users} title={date === todayStr() ? "No visitors yet today" : "No visitors that day"} hint={date === todayStr() ? "Press Sign in a visitor when someone arrives." : undefined} />
      ) : (
        <>
          <div className="dc-table-wrap" data-no-export>
            <table className="dc-table" aria-label={`Visitors ${date}`}>
              <thead><tr><th>Visitor</th><th>Visiting</th><th>Reason</th><th>In</th><th>Out</th><th aria-label="Actions" /></tr></thead>
              <tbody>
                {data.rows.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{v.name}{v.people > 1 ? ` +${v.people - 1}` : ""}</div>
                      <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{[v.id_no && `ID ${v.id_no}`, v.phone, v.vehicle, v.badge && `Badge ${v.badge}`].filter(Boolean).join(" · ") || "—"}</div>
                    </td>
                    <td>{v.visiting}</td>
                    <td>{v.purpose}</td>
                    <td className="dc-num">{fmt(v.time_in)}</td>
                    <td className="dc-num">{v.time_out ? fmt(v.time_out) : <Badge tone="warning">On site</Badge>}</td>
                    <td style={{ textAlign: "right" }}>
                      {!v.time_out && <Button size="sm" Icon={LogOut} loading={busyId === v.id} disabled={!!busyId} onClick={() => signOut(v)}>Sign out</Button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ marginTop: 10 }}>
            <ExportButtons data={exportRows} filename={`visitors-${date}`} title={`Visitors ${date}`} orientation="landscape" />
          </div>
        </>
      )}
    </Panel>
  );
}
