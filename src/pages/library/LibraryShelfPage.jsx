/* =========================================================================
   LIBRARY: FREE RESOURCES for teachers (/teacher/library) and students (/student/library) — update 99.
   The school library's digital shelf: free online story books, activities, past papers and open textbooks
   picked for the school type (components/library/FreeShelf.jsx). Module "library".
========================================================================= */
import React from "react";
import { Library as LibraryIcon } from "lucide-react";
import { Screen, PageHeader } from "../../components/dashboard/DashboardKit";
import FreeShelf from "../../components/library/FreeShelf";

export default function LibraryShelfPage({ audience = "student" }) {
  return (
    <Screen>
      <PageHeader title="Library" Icon={LibraryIcon}
        desc={audience === "teacher"
          ? "Free online books, activities, past papers and teacher guides for your school. Share the links with your classes."
          : "Free online story books, activities, practice questions and textbooks. Read them on your phone or computer."} />
      <FreeShelf audience={audience} />
    </Screen>
  );
}
