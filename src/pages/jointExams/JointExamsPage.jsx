import React from "react";
import { Users } from "lucide-react";
import API from "../../api";
import { Screen, PageHeader, ConfirmProvider } from "../../components/dashboard/DashboardKit";
import JointExams from "../../components/jointExams/JointExams";

/* /joint-exams (office, page key "E-Assessments") and /teacher/joint-exams (update 85): the school's teachers set
   one main exam together — a paper per subject — and download every paper with its marking scheme as a separate document. */
export default function JointExamsPage() {
  return (
    <ConfirmProvider>
      <Screen>
        <PageHeader title="Joint exams" Icon={Users}
          desc="Teachers set one main exam together: each subject's questions with their marking guides, then every paper and marking scheme downloads as separate documents." />
        <JointExams api={API} />
      </Screen>
    </ConfirmProvider>
  );
}
