/* =========================================================================
   VISITOR BOOK (update 95) — /visitors, page key "Visitors". The visitor book on its own page, so reception
   can use it and a school can buy it without Boarding & Welfare (module "visitors"). Same book as the Gate
   page's visitor log. Backend: /api/visitors (routes/visitors.js, services/gate/visitors.js).
========================================================================= */
import React from "react";
import { BookUser } from "lucide-react";
import { Screen, PageHeader } from "../../components/dashboard/DashboardKit";
import GateVisitors from "../../components/gate/GateVisitors";

export default function Visitors() {
  return (
    <Screen>
      <PageHeader title="Visitor book" Icon={BookUser} desc="Sign visitors in and out at reception or the gate, see who is still on site and export any day's list." />
      <GateVisitors base="/visitors" />
    </Screen>
  );
}
