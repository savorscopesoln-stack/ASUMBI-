/* Parent portal ▸ Results (update 90): marks per exam (newest first) with the mean, and the report form.
   The school's fee lock applies here exactly like on the child's own results page (402 FEES_LOCKED), and the
   report form follows the school's download window.
   Backend: GET /parent/children/:sid/results, POST /parent/children/:sid/report-link -> /r/<token>. */
import React, { useEffect, useState } from "react";
import { BarChart3, FileText, Lock, ChevronDown, ChevronUp, AlertTriangle } from "lucide-react";
import API from "../../api";
import { Panel, Badge, Button, EmptyState, Skeleton, Toast } from "../../components/dashboard/DashboardKit";
import { kes, fmtDate } from "../../utils/studentFees";

const tone = (p) => (p === null || p === undefined ? undefined : p >= 70 ? "success" : p >= 50 ? "info" : p >= 40 ? "warning" : "danger");

export default function ParentResults({ child, onOpen, me }) {
  const [exams, setExams] = useState(null);
  const [locked, setLocked] = useState(null);
  const [failed, setFailed] = useState("");
  const [open, setOpen] = useState(0);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    let alive = true;
    API.get(`/parent/children/${child.id}/results`, { noCache: true })
      .then((r) => { if (alive) setExams(r.data?.exams || []); })
      .catch((e) => {
        if (!alive) return;
        if (e?.response?.status === 402) setLocked(e.response.data || {});
        else setFailed(e?.response?.data?.message || "Could not load the results.");
      });
    return () => { alive = false; };
  }, [child.id]);

  const report = async () => {
    const w = window.open("", "_blank");
    setBusy(true);
    try {
      const r = await API.post(`/parent/children/${child.id}/report-link`);
      if (w) w.location.href = r.data.url; else window.location.assign(r.data.url);
    } catch (e) {
      if (w) w.close();
      setToast({ msg: e?.response?.data?.message || "The report form could not be opened.", type: "error", id: Date.now() });
    } finally {
      setBusy(false);
    }
  };

  if (locked) {
    return (
      <Panel>
        <EmptyState Icon={Lock} title="Results are paused until the fees are cleared" hint={locked.message || `The school shows results once the fee balance${locked.balance ? ` (${kes(locked.balance)})` : ""} is cleared.`}>
          {me?.sections?.fees && <Button variant="primary" onClick={() => onOpen("fees")}>Go to fees</Button>}
        </EmptyState>
      </Panel>
    );
  }
  if (failed) return <Panel><EmptyState Icon={AlertTriangle} title="Could not load the results" hint={failed} /></Panel>;
  if (!exams) return <div style={{ display: "grid", gap: 12 }}><Skeleton h={60} /><Skeleton h={180} /></div>;

  return (
    <>
      <Toast toast={toast} />
      <Panel title="Report form" Icon={FileText} desc="Opens the official report form in a new tab, when the school has made report forms available.">
        <Button variant="primary" Icon={FileText} loading={busy} disabled={busy} onClick={report}>Open report form</Button>
      </Panel>
      {!exams.length ? (
        <Panel><EmptyState Icon={BarChart3} title="No marks yet" hint="Marks appear here as soon as the teachers enter them." /></Panel>
      ) : exams.map((e, i) => (
        <Panel
          key={e.key}
          title={e.name}
          Icon={BarChart3}
          desc={[e.term, e.year, e.last && `Updated ${fmtDate(e.last)}`].filter(Boolean).join(" · ")}
          actions={<>
            {e.mean !== null && <Badge tone={tone(e.mean)}>Mean {e.mean}%</Badge>}
            <Button size="sm" variant="ghost" Icon={open === i ? ChevronUp : ChevronDown} onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>{open === i ? "Hide" : `${e.subjects.length} subjects`}</Button>
          </>}
        >
          {open === i && (
            <div className="dc-table-wrap">
              <table className="dc-table" aria-label={`${e.name} marks`}>
                <thead><tr><th>Subject</th><th style={{ textAlign: "right" }}>Score</th><th style={{ textAlign: "right" }}>%</th><th>Grade</th></tr></thead>
                <tbody>
                  {e.subjects.map((s, j) => (
                    <tr key={`${s.subject}-${j}`}>
                      <td>{s.subject}</td>
                      <td className="dc-num" style={{ textAlign: "right" }}>{s.score === null ? "—" : `${s.score}${s.out_of ? ` / ${s.out_of}` : ""}`}</td>
                      <td className="dc-num" style={{ textAlign: "right" }}>{s.percentage === null ? "—" : `${s.percentage}%`}</td>
                      <td>{s.grade ? <Badge tone={tone(s.percentage)}>{s.grade}</Badge> : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      ))}
    </>
  );
}
