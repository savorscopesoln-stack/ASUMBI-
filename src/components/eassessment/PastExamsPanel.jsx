import React, { useCallback, useEffect, useMemo, useState } from "react";
import API from "../../api";
import { downloadTablesPdf } from "../../utils/pdfExport";
import { Folder, FolderOpen, FolderArchive, ChevronRight, RotateCcw, Download, Search } from "lucide-react";

/* "Past Exams" — a folder for every main examination that is finished and fully released.
   Past Exams ▸ <exam name> ▸ papers ▸ submissions. Filing an exam away only changes its status
   (nothing is deleted): its papers and submissions leave the active tabs, released marks stay in the
   Marks table, and the exam can be restored at any time. */

const css = {
  card: { background: "var(--card, #fff)", border: "1px solid var(--border, #E2E5EA)", borderRadius: 12 },
  muted: { color: "var(--text-muted, #64748B)", fontSize: 12 },
  h: { margin: "0 0 10px", fontSize: 15, fontWeight: 700, color: "var(--text, #0B0F19)" },
  btn: { display: "inline-flex", alignItems: "center", gap: 6, padding: "7px 12px", borderRadius: 8, border: "1px solid var(--border, #E2E5EA)", background: "var(--card, #fff)", color: "var(--text, #0B0F19)", fontSize: 12.5, fontWeight: 600, cursor: "pointer" },
  th: { textAlign: "left", fontSize: 11, textTransform: "uppercase", letterSpacing: ".04em", color: "var(--text-muted, #64748B)", padding: "8px 10px", whiteSpace: "nowrap" },
  td: { padding: "8px 10px", fontSize: 13, color: "var(--text, #0B0F19)", borderTop: "1px solid var(--border, #E2E5EA)" },
};
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { dateStyle: "medium" }) : "—");

function Folder_({ exam, open, onToggle, children, right }) {
  return (
    <div style={{ ...css.card, marginBottom: 10, overflow: "hidden" }}>
      <div onClick={onToggle} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onToggle()}
        style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", cursor: "pointer" }}>
        <ChevronRight size={16} style={{ transform: open ? "rotate(90deg)" : "none", transition: "transform .15s" }} />
        {open ? <FolderOpen size={18} /> : <Folder size={18} />}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, color: "var(--text, #0B0F19)" }}>{exam.name}</div>
          <div style={css.muted}>
            {[exam.academic_year, exam.term].filter(Boolean).join(" · ") || "—"} · {exam.paper_count} paper(s) · {exam.submission_count} submission(s)
          </div>
        </div>
        <div onClick={(e) => e.stopPropagation()}>{right}</div>
      </div>
      {open && <div style={{ padding: "0 14px 14px", borderTop: "1px solid var(--border, #E2E5EA)" }}>{children}</div>}
    </div>
  );
}

function FolderContents({ examId }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    let live = true;
    API.get(`/e-assessments/admin/past-exams/${examId}`)
      .then((r) => live && setData(r.data))
      .catch((e) => live && setErr(e?.response?.data?.message || "Could not open this folder"));
    return () => { live = false; };
  }, [examId]);

  const rows = useMemo(() => {
    if (!data) return [];
    const t = q.trim().toLowerCase();
    return t ? data.submissions.filter((s) => [s.student_name, s.admissionNo].some((v) => String(v || "").toLowerCase().includes(t))) : data.submissions;
  }, [data, q]);

  if (err) return <div style={{ color: "var(--destructive, #DC2626)", fontSize: 13, paddingTop: 12 }}>{err}</div>;
  if (!data) return <div style={{ ...css.muted, paddingTop: 12 }}>Loading…</div>;

  const paperName = (id) => { const p = data.papers.find((x) => x.id === id); return p ? `${p.subject || p.title}${p.class_name ? ` (${p.class_name})` : ""}` : "—"; };
  const totalOf = (id) => data.papers.find((x) => x.id === id)?.total_marks;

  const pdf = () => downloadTablesPdf({
    title: `Past Exam — ${data.exam.name}`,
    subtitle: `${data.papers.length} paper(s) · ${data.submissions.length} submission(s)`,
    filename: `past-exam-${data.exam.name}`.replace(/[^\w-]+/g, "-"),
    sections: data.papers.map((p) => ({
      heading: `${p.subject || p.title}${p.class_name ? ` — ${p.class_name}` : ""}`,
      head: ["Student", "Admission", `Score /${p.total_marks || 100}`, "Status", "Released"],
      body: data.submissions.filter((s) => s.e_assessment_id === p.id)
        .map((s) => [s.student_name || "", s.admissionNo || "", s.score ?? "—", s.status, fmtDate(s.released_at)]),
    })),
  });

  return (
    <div style={{ paddingTop: 12 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }}>
        <div style={{ position: "relative", flex: "1 1 220px" }}>
          <Search size={14} style={{ position: "absolute", left: 10, top: 9, color: "var(--text-muted, #64748B)" }} />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search student or admission no…"
            style={{ width: "100%", boxSizing: "border-box", padding: "7px 10px 7px 30px", borderRadius: 8, border: "1px solid var(--border, #E2E5EA)", background: "var(--card, #fff)", color: "var(--text, #0B0F19)", fontSize: 13 }} />
        </div>
        <button type="button" style={css.btn} onClick={pdf}><Download size={13} /> PDF (per paper)</button>
      </div>
      <div style={{ ...css.muted, marginBottom: 8 }}>
        Papers: {data.papers.map((p) => p.subject || p.title).join(", ") || "none"}
      </div>
      <div style={{ overflowX: "auto", maxHeight: "50vh", overflowY: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["Student", "Admission", "Paper", "Score", "Status", "Released"].map((h) => <th key={h} style={css.th}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id}>
                <td style={{ ...css.td, fontWeight: 600 }}>{s.student_name || s.student_id}</td>
                <td style={css.td}>{s.admissionNo || "—"}</td>
                <td style={css.td}>{paperName(s.e_assessment_id)}</td>
                <td style={css.td}>{s.score ?? "—"}{s.score != null && totalOf(s.e_assessment_id) ? ` / ${totalOf(s.e_assessment_id)}` : ""}</td>
                <td style={css.td}>{s.status}</td>
                <td style={css.td}>{fmtDate(s.released_at)}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={6} style={{ ...css.td, textAlign: "center", ...css.muted }}>No submissions</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function PastExamsPanel({ showToast, onChanged }) {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setExams((await API.get("/e-assessments/admin/past-exams")).data || []); }
    catch (e) { showToast?.(e?.response?.data?.message || "Could not load past exams", "error"); }
    finally { setLoading(false); }
  }, [showToast]);
  useEffect(() => { load(); }, [load]);

  const act = async (exam, what) => {
    const msg = what === "archive"
      ? `Move "${exam.name}" to Past Exams?\n\nIts papers and submissions leave the active tabs. Nothing is deleted, released marks stay on report cards, and you can restore it any time.`
      : `Restore "${exam.name}" to the active tabs?`;
    if (!window.confirm(msg)) return;
    setBusy(exam.id);
    try {
      await API.put(`/e-assessments/admin/past-exams/${exam.id}/${what}`);
      showToast?.(what === "archive" ? `"${exam.name}" moved to Past Exams` : `"${exam.name}" restored`);
      setOpen(null);
      await load();
      onChanged?.();
    } catch (e) { showToast?.(e?.response?.data?.message || "Failed", "error"); }
    finally { setBusy(null); }
  };

  const past = exams.filter((e) => e.archived);
  const ready = exams.filter((e) => e.can_archive);
  const waiting = exams.filter((e) => !e.archived && !e.can_archive && Number(e.submission_count) > 0);

  if (loading) return <div style={css.muted}>Loading…</div>;

  return (
    <div>
      {ready.length > 0 && (
        <section style={{ marginBottom: 24 }}>
          <h3 style={css.h}>Ready to move to Past Exams</h3>
          <div style={{ ...css.muted, marginBottom: 8 }}>Finished, and every submission is released.</div>
          {ready.map((e) => (
            <div key={e.id} style={{ ...css.card, display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", marginBottom: 8 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, color: "var(--text, #0B0F19)" }}>{e.name}</div>
                <div style={css.muted}>{e.paper_count} paper(s) · {e.released_count}/{e.submission_count} released</div>
              </div>
              <button type="button" style={css.btn} disabled={busy === e.id} onClick={() => act(e, "archive")}>
                <FolderArchive size={14} /> Move to Past Exams
              </button>
            </div>
          ))}
        </section>
      )}

      <section style={{ marginBottom: 24 }}>
        <h3 style={css.h}><FolderArchive size={15} style={{ verticalAlign: -2 }} /> Past Exams ({past.length})</h3>
        {past.length === 0
          ? <div style={{ ...css.card, padding: 24, textAlign: "center", ...css.muted }}>No past exams yet. Once an exam is finished and all its marks are released it can be filed here.</div>
          : past.map((e) => (
            <Folder_ key={e.id} exam={e} open={open === e.id} onToggle={() => setOpen(open === e.id ? null : e.id)}
              right={<button type="button" style={css.btn} disabled={busy === e.id} onClick={() => act(e, "restore")}><RotateCcw size={13} /> Restore</button>}>
              {open === e.id && <FolderContents examId={e.id} />}
            </Folder_>
          ))}
      </section>

      {waiting.length > 0 && (
        <section>
          <h3 style={css.h}>Not ready yet</h3>
          {waiting.map((e) => (
            <div key={e.id} style={{ ...css.card, padding: "10px 14px", marginBottom: 8, display: "flex", gap: 10 }}>
              <div style={{ flex: 1, fontWeight: 600, color: "var(--text, #0B0F19)" }}>{e.name}</div>
              <div style={css.muted}>{e.blocked_reason}</div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
