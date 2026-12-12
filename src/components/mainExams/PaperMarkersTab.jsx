import React, { useCallback, useEffect, useMemo, useState } from "react";
import { PenSquare, Send, Square, Save, Wand2, Users, RefreshCw } from "lucide-react";
import API from "../../api";
import { Panel, Button, Badge, EmptyState, useConfirm } from "../dashboard/DashboardKit";

/* "Marks" tab of a paper-and-pen main exam (update 70; backend routes/paperMarks.js).
   Step 1: choose the marker (teacher) of every paper in every class.
   Step 2: press "Request marks". Each marker gets a notice, and "Marks entry" appears in their menu
   with only their papers and classes, until each paper's last day for marks or until the office
   presses "Stop request". Marks already typed are kept when the request stops. */

const fmtDay = (v) => {
  if (!v) return "";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};
const keyOf = (sessionId, classId) => `${sessionId}:${classId}`;

export default function PaperMarkersTab({ id, showToast, onChanged }) {
  const askConfirm = useConfirm();
  const [data, setData] = useState(null); // GET /paper-marks/exams/:id/markers
  const [draft, setDraft] = useState({}); // key -> teacherId ("" = nobody)
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const r = await API.get(`/paper-marks/exams/${id}/markers`);
      setData(r.data);
      const d = {};
      (r.data?.papers || []).forEach((p) => p.classes.forEach((c) => { d[keyOf(p.sessionId, c.classId)] = c.teacherId ? String(c.teacherId) : ""; }));
      setDraft(d);
    } catch (e) {
      setError(e?.response?.data?.message || "Could not load the markers.");
    } finally { setLoading(false); }
  }, [id]);

  useEffect(() => {
    let live = true;
    API.get(`/paper-marks/exams/${id}/markers`)
      .then((r) => {
        if (!live) return;
        setData(r.data);
        const d = {};
        (r.data?.papers || []).forEach((p) => p.classes.forEach((c) => { d[keyOf(p.sessionId, c.classId)] = c.teacherId ? String(c.teacherId) : ""; }));
        setDraft(d);
      })
      .catch((e) => { if (live) setError(e?.response?.data?.message || "Could not load the markers."); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [id]);

  const papers = useMemo(() => data?.papers || [], [data]);
  const teachers = data?.teachers || [];
  const requested = !!data?.exam?.marksRequestedAt;

  const changes = useMemo(() => {
    const out = [];
    papers.forEach((p) => p.classes.forEach((c) => {
      const k = keyOf(p.sessionId, c.classId);
      const was = c.teacherId ? String(c.teacherId) : "";
      if ((draft[k] ?? "") !== was) out.push({ sessionId: p.sessionId, classId: c.classId, teacherId: draft[k] ? Number(draft[k]) : null });
    }));
    return out;
  }, [papers, draft]);
  const slots = papers.reduce((n, p) => n + p.classes.length, 0);
  const savedChosen = data?.assigned || 0;

  // Fill every empty row that has exactly one teacher of that subject in that class.
  const fillSuggested = () => {
    let n = 0;
    const d = { ...draft };
    papers.forEach((p) => p.classes.forEach((c) => {
      const k = keyOf(p.sessionId, c.classId);
      if (!d[k] && c.suggested.length === 1) { d[k] = String(c.suggested[0].id); n++; }
    }));
    setDraft(d);
    showToast(n ? `${n} marker${n === 1 ? "" : "s"} filled from the teaching assignments. Check them, then save.` : "Nothing to fill: every row is chosen, or the subject has no single teacher in that class.");
  };

  const save = async () => {
    if (!changes.length) return;
    setSaving(true);
    try {
      const r = await API.put(`/paper-marks/exams/${id}/markers`, { markers: changes });
      showToast(r.data?.message || "Markers saved.");
      await load();
      onChanged?.();
    } catch (e) {
      showToast(e?.response?.data?.message || "Could not save the markers.", "error");
    } finally { setSaving(false); }
  };

  const toggleRequest = async () => {
    if (!requested) {
      if (changes.length) { showToast("Save the markers first.", "error"); return; }
      if (!savedChosen) { showToast("Choose at least one marker first.", "error"); return; }
      const empty = slots - savedChosen;
      const ok = await askConfirm(`Ask the markers for marks?\n\nEach marker gets a notice, and Marks entry appears in their menu with only their papers and classes, until each paper's last day for marks.${empty ? `\n\n${empty} paper and class row${empty === 1 ? " has" : "s have"} no marker yet: only the office can type ${empty === 1 ? "it" : "those"}.` : ""}`);
      if (!ok) return;
    } else {
      const ok = await askConfirm("Stop asking for marks?\n\nMarks entry goes away from the teachers' menus for this exam. Marks already typed are kept, and you can ask again later.");
      if (!ok) return;
    }
    setSwitching(true);
    try {
      const r = await API.post(`/paper-marks/exams/${id}/request`, { on: !requested });
      showToast(r.data?.message || (requested ? "Request stopped." : "Marks requested."));
      await load();
      onChanged?.();
    } catch (e) {
      showToast(e?.response?.data?.message || "Could not change the request.", "error");
    } finally { setSwitching(false); }
  };

  if (loading && !data) return <Panel><p className="dc-muted" role="status" style={{ margin: 0, fontSize: 13 }}>Loading the markers…</p></Panel>;
  if (error && !data) {
    return (
      <Panel>
        <EmptyState Icon={PenSquare} title="Markers could not be loaded" hint={error} />
        <div style={{ display: "flex", justifyContent: "center", marginTop: 12 }}><Button Icon={RefreshCw} onClick={load}>Try again</Button></div>
      </Panel>
    );
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Panel
        title="Ask teachers for marks"
        Icon={Send}
        desc={requested
          ? `Requested on ${fmtDay(data.exam.marksRequestedAt)}. Markers see Marks entry with only their papers and classes until each paper's last day for marks.`
          : "First choose a marker for each paper and class below and save. Then press Request marks: the markers get a notice and Marks entry appears in their menu."}
        actions={
          <Button variant={requested ? "secondary" : "primary"} Icon={requested ? Square : Send} loading={switching} disabled={switching || (!requested && (!savedChosen || changes.length > 0))} onClick={toggleRequest}>
            {requested ? "Stop request" : "Request marks"}
          </Button>
        }
      >
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <Badge tone={requested ? "success" : undefined}>{requested ? "Marks requested" : "Not requested"}</Badge>
          <Badge tone={savedChosen === slots && slots ? "success" : "warning"}>{savedChosen} of {slots} paper and class rows have a marker</Badge>
        </div>
      </Panel>

      <Panel
        title="Markers"
        Icon={Users}
        desc="One teacher types the marks of each paper in each class. Teachers who teach that subject in that class are suggested. The office can always type any mark itself in Marks entry."
        actions={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Button Icon={Wand2} onClick={fillSuggested} disabled={!papers.length}>Fill from teaching assignments</Button>
            <Button variant="primary" Icon={Save} loading={saving} disabled={saving || !changes.length} onClick={save}>
              {saving ? "Saving…" : changes.length ? `Save ${changes.length} change${changes.length === 1 ? "" : "s"}` : "Saved"}
            </Button>
          </div>
        }
      >
        {!papers.length ? (
          <EmptyState Icon={PenSquare} title="No papers yet" hint="Add the exam's subjects first (Subjects tab). Papers written online are marked through online marking, so they are not listed here." />
        ) : (
          <div className="dc-table-wrap">
            <table className="dc-table" data-no-export aria-label="Markers for each paper and class">
              <thead><tr><th>Paper</th><th>Class</th><th>Marker</th><th>Teaches it</th></tr></thead>
              <tbody>
                {papers.map((p) => p.classes.map((c, i) => {
                  const k = keyOf(p.sessionId, c.classId);
                  const was = c.teacherId ? String(c.teacherId) : "";
                  const dirty = (draft[k] ?? "") !== was;
                  return (
                    <tr key={k}>
                      <td>{i === 0 ? <><strong>{p.name}</strong><div className="dc-muted" style={{ fontSize: 11.5 }}>Out of {p.maxMarks}{p.marksDue ? ` · marks by ${fmtDay(p.marksDue)}` : " · no last day set"}</div></> : <span className="dc-muted" style={{ fontSize: 12 }}>{p.name}</span>}</td>
                      <td>{c.className}</td>
                      <td>
                        <select className="dc-input" style={{ minWidth: 200, height: 34 }} aria-label={`Marker for ${p.name}, ${c.className}`}
                          value={draft[k] ?? ""} onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))}>
                          <option value="">Nobody (office types it)</option>
                          {c.suggested.length > 0 && (
                            <optgroup label="Teaches this subject here">
                              {c.suggested.map((t) => <option key={`s${t.id}`} value={String(t.id)}>{t.name}</option>)}
                            </optgroup>
                          )}
                          <optgroup label="All teachers">
                            {teachers.filter((t) => !c.suggested.some((x) => x.id === t.id)).map((t) => <option key={t.id} value={String(t.id)}>{t.name}</option>)}
                          </optgroup>
                        </select>
                        {dirty && <Badge tone="warning" style={{ marginLeft: 8 }}>Not saved</Badge>}
                      </td>
                      <td className="dc-muted" style={{ fontSize: 12.5 }}>{c.suggested.length ? c.suggested.map((t) => t.name).join(", ") : "No one assigned"}</td>
                    </tr>
                  );
                }))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
