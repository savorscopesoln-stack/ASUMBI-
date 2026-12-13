/* =========================================================================
   DISCIPLINE (update 91) — /discipline, page key "Discipline".
   Record incidents, decide the action (warning, punishment, suspension, expulsion), send a suspended student
   home with a gate code, SMS the parents, refer to the counsellor, and the conduct line for report cards.
   Class teachers record incidents for their own class in the teacher portal (/teacher/discipline).
   Backend: /api/care/* (routes/care.js, services/care/discipline.js).
========================================================================= */
import React, { useCallback, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { Screen, PageHeader, Toast, ConfirmProvider } from "../../components/dashboard/DashboardKit";
import { getStoredUser } from "../../permissions";
import DisciplineDesk from "../../components/care/DisciplineDesk";

function DisciplinePage() {
  const [toast, setToast] = useState(null);
  const notify = useCallback((msg, type = "success") => setToast({ msg, type, id: Date.now() }), []);
  const isAdmin = String(getStoredUser()?.role || "").toLowerCase() === "admin";
  return (
    <Screen>
      <PageHeader title="Discipline" Icon={ShieldAlert} desc="Incidents, the action taken, suspensions with a gate code, parent SMS and the conduct line for report cards." />
      <Toast toast={toast} />
      <DisciplineDesk isAdmin={isAdmin} notify={notify} />
    </Screen>
  );
}

export default function Discipline() {
  return <ConfirmProvider><DisciplinePage /></ConfirmProvider>;
}
