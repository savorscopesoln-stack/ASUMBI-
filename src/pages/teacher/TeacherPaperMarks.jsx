import React, { useCallback, useEffect, useState } from "react";
import { PenSquare, CalendarClock } from "lucide-react";
import API from "../../api";
import { Screen, PageHeader, Panel, EmptyState, Toast } from "../../components/dashboard/DashboardKit";
import PaperMarksEntry from "./PaperMarksEntry";
import { ME_CSS } from "../../utils/marksEntryCss";
import { refreshPaperMarksStatus } from "../../hooks/usePaperMarksStatus";

/* Teacher marks entry (update 70): only paper-and-pen exam papers, only the papers and classes the
   office made this teacher the marker of, and only while the office is asking for marks (until each
   paper's marks date). There is no exam, subject or class to choose: the list is the teacher's work.
   The menu item is hidden the rest of the time (usePaperMarksStatus); a direct visit shows a note. */
export default function TeacherPaperMarks() {
  const [exams, setExams] = useState(null);
  const [toast, setToast] = useState(null);
  const notify = useCallback((msg, type = "success") => { setToast({ msg, type, id: Date.now() }); setTimeout(() => setToast(null), 3200); }, []);

  const load = useCallback(async () => {
    try {
      const r = await API.get("/paper-marks/exams");
      setExams((r.data?.exams || []).filter((e) => e.papers.length));
    } catch (e) {
      setExams([]);
      notify(e?.response?.data?.message || "Could not load your papers.", "error");
    }
  }, [notify]);

  useEffect(() => {
    let live = true;
    API.get("/paper-marks/exams")
      .then((r) => { if (live) setExams((r.data?.exams || []).filter((e) => e.papers.length)); })
      .catch(() => { if (live) setExams([]); });
    return () => { live = false; };
  }, []);

  const reload = useCallback(() => { load(); refreshPaperMarksStatus(); }, [load]);

  return (
    <Screen>
      <style>{ME_CSS}</style>
      <Toast toast={toast} />
      <PageHeader title="Marks entry" desc="The office has asked you for these exam marks. Open a paper and class, type the marks or import them from Excel, then save. The office releases them to students." Icon={PenSquare} />
      {exams === null ? (
        <Panel><p className="dc-muted" role="status" style={{ margin: 0, fontSize: 13 }}>Loading your papers…</p></Panel>
      ) : exams.length ? (
        <PaperMarksEntry exams={exams} onReload={reload} notify={notify} fixed />
      ) : (
        <Panel>
          <EmptyState Icon={CalendarClock} title="No marks requested right now"
            hint="When the office asks you for the marks of a paper-and-pen exam, your papers and classes appear here and in your menu. They go away at the marks date." />
        </Panel>
      )}
    </Screen>
  );
}
