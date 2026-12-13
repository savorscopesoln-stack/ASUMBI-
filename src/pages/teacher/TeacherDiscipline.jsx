/* Teacher ▸ Discipline (update 91): a class teacher records incidents for students in their own class and sees
   what the discipline office decided. The conduct tab gives the report-card line. Backend scope: ClassTeachers.
   update 92: a teacher on invigilation duty (published exam timetable or an offline exam room) records cases for
   any student while the exams are on (GET /care/me -> invigilator). */
import React, { useCallback, useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import API from "../../api";
import { Screen, PageHeader, Toast, ConfirmProvider, Panel, EmptyState, Skeleton } from "../../components/dashboard/DashboardKit";
import DisciplineDesk from "../../components/care/DisciplineDesk";

export default function TeacherDiscipline() {
  const [toast, setToast] = useState(null);
  const notify = useCallback((msg, type = "success") => setToast({ msg, type, id: Date.now() }), []);
  const [me, setMe] = useState(null);
  useEffect(() => {
    let alive = true;
    API.get("/care/me", { noCache: true }).then((r) => { if (alive) setMe(r.data || {}); }).catch(() => { if (alive) setMe({}); });
    return () => { alive = false; };
  }, []);
  return (
    <ConfirmProvider>
      <Screen>
        <PageHeader title="Discipline" Icon={ShieldAlert} desc="Record incidents for your class, or for any student while you are invigilating. The discipline office decides the action and tells the parents." />
        <Toast toast={toast} />
        {!me ? <Panel title="Discipline" Icon={ShieldAlert}><Skeleton h={120} /></Panel>
          : me.discipline ? <DisciplineDesk teacher invigilator={!!me.invigilator} notify={notify} />
            : (
              <Panel title="Discipline" Icon={ShieldAlert}>
                <EmptyState Icon={ShieldAlert} title="You are not a class teacher or an invigilator" hint="Class teachers record cases for their own class here, and invigilators for any student while the exams are on. Otherwise, tell the discipline office about the incident." />
              </Panel>
            )}
      </Screen>
    </ConfirmProvider>
  );
}
