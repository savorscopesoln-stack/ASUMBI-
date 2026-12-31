import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import API from "../api";
import { Radio, Video, Play, Trash2, UserPlus, Eye, Search } from "lucide-react";
import { Screen, PageHeader, Panel, Button, Badge, Skeleton, EmptyState, Toast } from "../components/dashboard/DashboardKit";

/* Live events: nominated teachers/students stream school events (assemblies,
   matches, chapel, prize days) straight into Doravo; everyone signed in
   watches here, live or as a replay. The administrator nominates who may
   broadcast (teachers can also just be given the Broadcaster role from
   Registration); a teacher holding that role sees "Go live" too. */

const storedUser = () => { try { return JSON.parse(localStorage.getItem("user") || "{}"); } catch { return {}; } };
const fmtTime = (d) => (d ? new Date(d).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
const portalBase = (pathname) =>
  pathname.startsWith("/teacher") ? "/teacher/live-events"
  : pathname.startsWith("/student") ? "/student/live-events"
  : "/live-events";

export default function LiveEvents() {
  const navigate = useNavigate();
  const loc = useLocation();
  const base = portalBase(loc.pathname);
  const user = storedUser();
  const isAdmin = ["admin", "module_admin"].includes(String(user.role || "").toLowerCase());

  const [toast, setToast] = useState(null);
  const notify = useCallback((msg, type = "success") => setToast({ msg, type, id: Date.now() }), []);
  const [broadcasts, setBroadcasts] = useState(null);
  const [canBroadcast, setCanBroadcast] = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const [busy, setBusy] = useState(false);

  const [nominations, setNominations] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [teacherId, setTeacherId] = useState("");
  const [studentQ, setStudentQ] = useState("");
  const [studentResults, setStudentResults] = useState([]);

  const load = useCallback(async () => {
    try {
      const r = await API.get("/live-events", { noCache: true });
      setBroadcasts(r.data?.broadcasts || []);
    } catch (e) {
      setBroadcasts([]);
      notify(e?.response?.data?.message || "Could not load live events.", "error");
    }
  }, [notify]);

  useEffect(() => {
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, [load]);
  useEffect(() => {
    API.get("/live-events/me", { noCache: true })
      .then((r) => setCanBroadcast(!!r.data?.canBroadcast))
      .catch(() => setCanBroadcast(false));
  }, []);

  const loadNominations = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const r = await API.get("/live-events/nominations", { noCache: true });
      setNominations(r.data?.nominations || []);
    } catch { /* panel just stays as-is */ }
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) return undefined;
    loadNominations();
    const t = setInterval(loadNominations, 15000);
    return () => clearInterval(t);
  }, [loadNominations, isAdmin]);
  useEffect(() => {
    if (!isAdmin) return;
    API.get("/staff-roles/teachers", { noCache: true })
      .then((r) => setTeachers(r.data?.teachers || []))
      .catch(() => setTeachers([]));
  }, [isAdmin]);
  useEffect(() => {
    const q = studentQ.trim();
    if (!isAdmin || q.length < 2) { setStudentResults([]); return undefined; }
    const t = setTimeout(() => {
      API.get("/live-events/people", { params: { source: "Students", q }, noCache: true })
        .then((r) => setStudentResults(r.data?.people || []))
        .catch(() => setStudentResults([]));
    }, 350);
    return () => clearTimeout(t);
  }, [studentQ, isAdmin]);

  const nominate = async (source, userId) => {
    try {
      await API.post("/live-events/nominations", { source, user_id: userId });
      notify("Nominated — they can now go live from Live Events.");
      setTeacherId(""); setStudentQ(""); setStudentResults([]);
      loadNominations();
    } catch (e) { notify(e?.response?.data?.message || "Could not nominate.", "error"); }
  };
  const removeNomination = async (id) => {
    try {
      await API.delete(`/live-events/nominations/${id}`);
      notify("Nomination removed.");
      loadNominations();
    } catch (e) { notify(e?.response?.data?.message || "Could not remove the nomination.", "error"); }
  };
  const removeBroadcast = async (b) => {
    if (confirmId !== b.id) { setConfirmId(b.id); return; }
    setBusy(true);
    try {
      await API.delete(`/live-events/broadcasts/${b.id}`);
      setConfirmId(null);
      notify("Broadcast and its recording deleted.");
      load();
    } catch (e) { notify(e?.response?.data?.message || "Could not delete that broadcast.", "error"); }
    finally { setBusy(false); }
  };

  const list = broadcasts || [];
  const liveNow = list.filter((b) => b.status === "live");
  const past = list.filter((b) => b.status !== "live");

  const row = (b) => (
    <tr key={b.id}>
      <td>
        <div style={{ fontWeight: 600 }}>{b.title}</div>
        <div className="dc-muted" style={{ fontSize: 12 }}>{b.host_name} · started {fmtTime(b.created_at)}{b.ended_at ? ` · ended ${fmtTime(b.ended_at)}` : ""}</div>
      </td>
      <td>{b.status === "live" ? <Badge tone="danger">LIVE</Badge> : <Badge>Replay</Badge>}</td>
      <td><Eye size={13} style={{ verticalAlign: "-2px" }} /> {b.viewers || 0} here now</td>
      <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
        <Button size="sm" variant={b.status === "live" ? "primary" : "secondary"} Icon={Play}
          onClick={() => navigate(`${base}/watch/${b.id}`)}>
          {b.status === "live" ? "Watch live" : "Watch replay"}
        </Button>
        {b.canManage && (confirmId === b.id ? (
          <span style={{ display: "inline-flex", gap: 6, alignItems: "center", marginLeft: 8 }}>
            <span className="dc-muted" style={{ fontSize: 12.5 }}>Delete?</span>
            <Button size="sm" disabled={busy} onClick={() => setConfirmId(null)}>Cancel</Button>
            <Button size="sm" variant="danger" loading={busy} disabled={busy} onClick={() => removeBroadcast(b)}>Delete</Button>
          </span>
        ) : (
          <Button size="sm" variant="ghost" Icon={Trash2} disabled={busy} onClick={() => removeBroadcast(b)}>Delete</Button>
        ))}
      </td>
    </tr>
  );

  const table = (title, rows, empty) => (
    <Panel title={title} Icon={Radio}>
      {!broadcasts ? <Skeleton h={140} />
        : rows.length === 0 ? <EmptyState Icon={Radio} title={empty.title} hint={empty.hint} />
        : (
          <div className="dc-table-wrap"><table className="dc-table" aria-label={title}>
            <thead><tr><th>Event</th><th>Status</th><th>Watching</th><th aria-label="Actions" /></tr></thead>
            <tbody>{rows.map(row)}</tbody>
          </table></div>
        )}
    </Panel>
  );

  return (
    <Screen>
      <Toast toast={toast} />
      <PageHeader title="Live events" Icon={Radio}
        desc="School events streamed live into Doravo by nominated teachers and students. Open one to watch — everyone signed in can view."
        actions={canBroadcast ? (
          <Button variant="primary" Icon={Video} onClick={() => navigate(`${base}/broadcast`)}>Go live</Button>
        ) : null} />

      <div style={{ display: "grid", gap: 20 }}>
        {table("On air now", liveNow, { title: "Nothing is live right now", hint: "When a nominated broadcaster goes live, their event appears here immediately." })}
        {table("Past events", past, { title: "No recordings yet", hint: "Finished broadcasts stay here as replays." })}

        {isAdmin && (
          <Panel title="Who may broadcast" Icon={UserPlus}
            desc="Nominate teachers and students to stream events. Teachers can instead be given the Broadcaster role (Registration → Add role to a teacher); administrators can always broadcast.">
            <div style={{ display: "grid", gap: 16 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                  <label className="dc-field" style={{ flex: 1 }}>
                    <span className="dc-field-label">Nominate a teacher</span>
                    <select className="dc-select" value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
                      <option value="">Select a teacher</option>
                      {teachers.map((t) => (
                        <option key={t.id} value={t.id}>{t.name} — {t.staffId}{t.subject ? ` · ${t.subject}` : ""}</option>
                      ))}
                    </select>
                  </label>
                  <Button Icon={UserPlus} disabled={!teacherId} onClick={() => nominate("Teachers", Number(teacherId))}>Nominate</Button>
                </div>
                <label className="dc-field">
                  <span className="dc-field-label">Nominate a student (search by name or admission number)</span>
                  <span style={{ position: "relative", display: "block" }}>
                    <Search size={15} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "var(--muted)" }} />
                    <input className="dc-input" style={{ paddingLeft: 32 }} value={studentQ}
                      placeholder="Start typing a name…" onChange={(e) => setStudentQ(e.target.value)} />
                  </span>
                </label>
              </div>

              {studentResults.length > 0 && (
                <div style={{ display: "grid", gap: 6 }}>
                  {studentResults.map((s) => (
                    <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 10, border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", padding: "7px 12px" }}>
                      <span style={{ fontWeight: 600 }}>{s.name}</span>
                      <span className="dc-muted" style={{ fontSize: 12.5 }}>{s.admissionNo} · {s.studentClass || ""}</span>
                      <span style={{ flex: 1 }} />
                      <Button size="sm" Icon={UserPlus} onClick={() => nominate("Students", s.id)}>Nominate</Button>
                    </div>
                  ))}
                </div>
              )}

              {nominations.length > 0 && (
                <div style={{ display: "grid", gap: 6 }}>
                  <span className="dc-field-label">Current nominations</span>
                  {nominations.map((n) => (
                    <div key={n.id} style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", padding: "7px 12px" }}>
                      <span style={{ fontWeight: 600 }}>{n.user_name || `${n.user_source} ${n.user_id}`}</span>
                      <Badge>{n.user_source === "Teachers" ? "Teacher" : "Student"}</Badge>
                      {!n.is_active && <Badge tone="warning">removed</Badge>}
                      <span className="dc-muted" style={{ fontSize: 12.5 }}>by {n.nominated_by_name || "—"}</span>
                      <span style={{ flex: 1 }} />
                      {n.is_active && <Button size="sm" variant="ghost" onClick={() => removeNomination(n.id)}>Remove</Button>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Panel>
        )}
      </div>
    </Screen>
  );
}
