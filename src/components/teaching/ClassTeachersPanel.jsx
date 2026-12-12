/* Update 80: Ranks → Class teachers. One class teacher per class, on top of any rank the teacher holds.
   Same data as Staff & Users → Who teaches what and School Settings (ClassTeachers); saved with PUT /api/teaching/class-teacher. */
import React, { useState } from "react";
import { BadgeCheck, Search } from "lucide-react";
import API from "../../api";
import useApiQuery from "../../hooks/useApiQuery";
import { Panel, EmptyState } from "../dashboard/DashboardKit";

const errMsg = (err, fb) => err?.response?.data?.message || fb;

export default function ClassTeachersPanel({ notify }) {
  const { data, loading, error, refetch } = useApiQuery("teaching:overview", () => API.get("/teaching"), { maxAgeMs: 0 });
  const [busy, setBusy] = useState(null);
  const [q, setQ] = useState("");
  if (error) return null; // no Teachers page: the rest of Ranks still works
  const rows = (data?.class_teachers || []).filter((c) => !q.trim() || `${c.class_name} ${c.name || ""}`.toLowerCase().includes(q.trim().toLowerCase()));
  const set = (c) => async (e) => {
    const v = e.target.value;
    setBusy(c.class_id);
    try {
      const r = await API.put("/teaching/class-teacher", { class_id: c.class_id, teacher_id: v ? Number(v) : null });
      notify(r?.data?.message || "Saved.");
      await refetch();
    } catch (err) { notify(errMsg(err, "Could not save the class teacher."), "error"); }
    setBusy(null);
  };
  const setCount = (data?.class_teachers || []).filter((c) => c.teacher_id).length;
  return (
    <Panel title="Class teachers" Icon={BadgeCheck}
      desc={`One class teacher per class, on top of any rank above. ${setCount} of ${(data?.class_teachers || []).length} classes set. Their name is printed on the class's report cards, and they see the whole class on their Students page.`}
      actions={<div className="rk-search"><Search size={14} aria-hidden="true" /><input className="dc-input" placeholder="Search class" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search classes" /></div>}>
      {loading && !data ? <p className="dc-muted">Loading…</p> : rows.length === 0 ? (
        <EmptyState Icon={BadgeCheck} title={q ? "No matches" : "No classes yet"} hint={q ? "Try a different search." : "Add classes under Settings first."} />
      ) : (
        <div className="rk-table-wrap">
          <table className="dc-table" aria-label="Class teachers">
            <thead><tr><th>Class</th><th>Class teacher</th></tr></thead>
            <tbody>{rows.map((c) => (
              <tr key={c.class_id} style={busy === c.class_id ? { opacity: 0.55 } : undefined}>
                <td><b>{c.class_name}</b></td>
                <td>
                  <select className="dc-select rk-ct-select" value={c.teacher_id ? String(c.teacher_id) : ""} disabled={busy !== null} onChange={set(c)} aria-label={`Class teacher of ${c.class_name}`}>
                    <option value="">No class teacher</option>
                    {(data?.teachers || []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
