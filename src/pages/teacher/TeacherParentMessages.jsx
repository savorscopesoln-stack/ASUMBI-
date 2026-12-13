/* Teacher ▸ Messages from parents (update 90): conversations parents start with the class teacher of their
   child's class in the parent portal. Only the teacher's own classes show (backend scope). */
import React from "react";
import { MessagesSquare } from "lucide-react";
import { Screen, PageHeader } from "../../components/dashboard/DashboardKit";
import ParentInbox from "../../components/parents/ParentInbox";

export default function TeacherParentMessages() {
  return (
    <Screen>
      <PageHeader title="Messages from parents" Icon={MessagesSquare} desc="Parents of your class write to you from the parent portal. Your reply reaches them in the portal, or by SMS if they have not opened it lately." />
      <ParentInbox teacher />
    </Screen>
  );
}
