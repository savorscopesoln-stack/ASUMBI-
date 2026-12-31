import {
  LayoutDashboard, Users, UserRound, MonitorCheck, FolderOpen, DoorOpen, FlaskConical,
  CalendarCheck, Settings, Vote, Receipt, BookOpen, Globe, BarChart3, Wallet, Utensils, PenSquare, CalendarClock, LifeBuoy, NotebookPen, ShoppingBag, Radio, UsersRound, HeartPulse, Library as LibraryIcon, IdCard, BookUser,
} from "lucide-react";

/* =========================================================================
   MODULE HUBS  (decision M8: one menu entry per module, its pages become tabs)

   Every portal menu is built from this file:
     - the sidebar shows one entry per hub; a hub with one page opens it, a hub with several pages opens the
       list of its pages under the entry (AppShell in components/dashboard/DashboardKit.jsx, hooks/useHubShell.js)
     - the admin sidebar is on every admin page (components/dashboard/AdminLayout.jsx)
   A tab is hidden when the user may not open it (permissions / Portal Pages) or when its module is not in the
   school's plan (GET /tenant/pages -> unlicensed). A hub with no visible tab disappears.
   Routes did NOT change, so every old link and bookmark still works.

   module: the licensed module the hub belongs to (backend utils/moduleRegistry.js); "core" = always included.
   Admin tabs: page = permission key (utils/pages.js), fullAdmin = admin / module_admin only,
     anyStaff = every admin-portal account (page is then only used for the Finance / plan locks).
   module (on a tab) = also hide the tab when that module is switched off; for tabs with no page key (Guides).
     alsoPage = a second permission key that also shows the tab (either one is enough).
   Student / teacher tabs: path = the portal route (also the Portal Pages key).
========================================================================= */

/* update 69: the menu is grouped the same way in every portal — Overview, then teaching and learning, then the
   school's day-to-day operations, then everything else. Hub ids and pages are unchanged (guides and Portal
   pages rely on them). */
export const ADMIN_HUBS = [
  { group: "Overview", hubs: [
    { id: "dashboard", label: "Dashboard", Icon: LayoutDashboard, module: "core", tabs: [
      { label: "Dashboard", page: "Dashboard", route: "/dashboard" },
    ] },
  ] },
  { group: "Teaching & learning", hubs: [
    { id: "academics", label: "Academics", Icon: FolderOpen, module: "academics", tabs: [
      { label: "Reports", page: "Reports", route: "/reports" },
      { label: "Report centre", page: "Reports", route: "/report-centre" },
      { label: "Progress reports", page: "Reports", route: "/progress-reports" },
      { label: "Issued documents", page: "Reports", route: "/issued-documents", fullAdmin: true }, // update 19: admin / module admin only
      // needs: shown only for institution types that use it (utils/institutionProfile.js profileAllowsTab).
      { label: "Competencies & values", page: "Reports", route: "/competencies", needs: "competencies" },
      { label: "CBET mark sheet", page: "Reports", route: "/cbet-marks", needs: "cbet" },
      // update 27: schemes of work, lesson plans and records of work (review queue, submission report, library)
      { label: "Professional documents", page: "Professional Documents", route: "/professional-documents" },
    ] },
    { id: "exams", label: "Examinations", Icon: MonitorCheck, module: "exams", tabs: [
      { label: "E-Assessments", page: "E-Assessments", route: "/e-assessments" },
      { label: "Main examinations", page: "E-Assessments", route: "/main-exams" },
      // update 85: teachers set one main exam together; papers and marking schemes download separately
      { label: "Joint exams", page: "E-Assessments", route: "/joint-exams" },
      { label: "Invigilation", page: "Invigilator", route: "/invigilation" },
      // anyStaff: every staff account sees it (an invigilator need not have the Invigilation page); the API shows only their rooms.
      { label: "Exam room", page: "Invigilator", anyStaff: true, route: "/exam-room" },
      { label: "Examination wallet", page: "Wallet", route: "/wallet" },
    ] },
    { id: "lms", label: "Learning (LMS)", Icon: BookOpen, module: "lms", tabs: [
      { label: "LMS", page: "LMS", route: "/lms" },
    ] },
    { id: "timetable", label: "Timetabling", Icon: CalendarClock, module: "timetable", tabs: [
      // tt_fixed / tt_registration: Curriculum setup -> timetableMode (utils/institutionProfile.js profileAllowsTab).
      { label: "Class timetable", page: "Timetable", route: "/timetable", needs: "tt_fixed" },
      { label: "Course bulletin", page: "Timetable", route: "/course-bulletin", needs: "tt_registration" },
      { label: "Exam timetable", page: "Timetable", route: "/exam-timetable", needs: "tt_registration" },
    ] },
    // update 35: Live Classes (module "live", sold separately) — the school's live classrooms, lessons and attendance
    { id: "live", label: "Live Classes", Icon: Radio, module: "live", tabs: [
      { label: "Live Classes", page: "Live Classes", route: "/live" },
    ] },
    { id: "practicum", label: "Practicum", Icon: FlaskConical, module: "practicum", tabs: [
      { label: "Practicum", page: "Practicum", route: "/practicum" },
    ] },
    // update 33: Doravo Contributors Marketplace — buy exams, assignments and question sets from verified teachers
    { id: "market", label: "Marketplace", Icon: ShoppingBag, module: "core", tabs: [
      { label: "Marketplace", page: "Marketplace", route: "/marketplace" },
    ] },
  ] },
  { group: "School operations", hubs: [
    { id: "students", label: "Students", Icon: Users, module: "core", tabs: [
      { label: "Students", page: "Students", route: "/students" },
      { label: "Registration", page: "Registration", route: "/registration" },
      { label: "Admissions", page: "Registration", route: "/admissions" },
      { label: "Profile changes", page: "Profile Change Requests", route: "/profile-change-requests" },
      { label: "Graduation", page: "Graduation", route: "/graduation" },
    ] },
    // update 90: the parent portal — messages from parents, notices to parents, portal settings
    { id: "parents", label: "Parents", Icon: UsersRound, module: "parents", tabs: [
      { label: "Parents", page: "Parents", route: "/parents" },
    ] },
    // update 91: student care — discipline cases, private counselling notes, the sick bay
    { id: "care", label: "Student care", Icon: HeartPulse, module: "care", tabs: [
      { label: "Discipline", page: "Discipline", route: "/discipline" },
      { label: "Counselling", page: "Counselling", route: "/counselling" },
      { label: "Sick bay", page: "Sick bay", route: "/sick-bay" },
    ] },
    // update 93: the library (librarian) and stores & assets (storekeeper)
    { id: "library-stores", label: "Library & stores", Icon: LibraryIcon, module: "library", tabs: [
      { label: "Library", page: "Library", route: "/library", module: "library" },
      { label: "Stores & assets", page: "Stores", route: "/stores", module: "stores" },
    ] },
    // update 95: ID cards (module "idcards") and the visitor book (module "visitors"), each sold on its own
    { id: "idcards", label: "ID cards", Icon: IdCard, module: "idcards", tabs: [
      { label: "ID cards", page: "ID Cards", route: "/id-cards", module: "idcards" },
    ] },
    { id: "visitors", label: "Visitor book", Icon: BookUser, module: "visitors", tabs: [
      { label: "Visitor book", page: "Visitors", route: "/visitors", module: "visitors" },
    ] },
    { id: "staff", label: "Staff & Users", Icon: UserRound, module: "core", tabs: [
      { label: "Teachers", page: "Teachers", route: "/teachers" },
      { label: "Who teaches what", page: "Teachers", route: "/teaching-assignments" }, // update 80
      { label: "Ranks", page: "Teachers", alsoPage: "Students", route: "/ranks" },
      { label: "Users", page: "Users", route: "/users" },
      { label: "Password reset", page: "Password Reset", route: "/password-reset" },
      { label: "Duty roster", page: "Duty Roster", route: "/duty-roster" },
      { label: "Live events", page: "Live Events", route: "/live-events" },
    ] },
    { id: "attendance", label: "Attendance", Icon: CalendarCheck, module: "attendance", tabs: [
      { label: "Attendance report", page: "AttendanceReport", route: "/attendance-report" },
      { label: "Check-in", page: "AttendanceReport", route: "/attendance-checkin" },
    ] },
    { id: "fees", label: "Fees & Finance", Icon: Receipt, module: "fees", tabs: [
      { label: "Fees", page: "Fees", route: "/fees" },
    ] },
    { id: "boarding", label: "Boarding & Welfare", Icon: DoorOpen, module: "boarding", tabs: [
      { label: "Leave-out", page: "Leave-out", route: "/leave-out" },
      { label: "Gate", page: "Gate", route: "/gate" },
      { label: "Meals", page: "Meals", route: "/meals" },
      { label: "Kitchen", page: "Kitchen", route: "/kitchen" },
    ] },
  ] },
  { group: "More", hubs: [
    { id: "council", label: "Voting", Icon: Vote, module: "council", tabs: [
      { label: "Voting", page: "Student Council", route: "/student-council" },
    ] },
    { id: "website", label: "Website", Icon: Globe, module: "website", tabs: [
      { label: "Website", page: "Website", route: "/website" },
    ] },
    { id: "settings", label: "Settings", Icon: Settings, module: "core", tabs: [
      { label: "School settings", page: "School Settings", route: "/school-settings" },
      { label: "Curriculum setup", page: "School Settings", route: "/curriculum-setup" },
      { label: "Notifications", page: "Notifications", route: "/notifications" },
      { label: "Notification settings", fullAdmin: true, route: "/notification-settings" },
      { label: "Portal pages", fullAdmin: true, route: "/portal-pages" },
      // update 68: pay Doravo with M-Pesa (pages/Billing.jsx, outside AdminLayout so it works while the school is paused)
      { label: "Subscription & payments", fullAdmin: true, route: "/billing" },
      // update 10: every office account (to enter this computer's key); computers + clashes tabs are admin only
      { label: "Offline mode", page: "School Settings", anyStaff: true, route: "/offline-school" },
    ] },
    { id: "guides", label: "Guides", Icon: LifeBuoy, module: "guides", tabs: [
      { label: "Guides", anyStaff: true, module: "guides", route: "/guides" },
    ] },
  ] },
];

export const STUDENT_HUBS = [
  { group: "Overview", hubs: [
    { id: "s-dashboard", label: "Dashboard", Icon: LayoutDashboard, module: "core", tabs: [{ label: "Dashboard", path: "/student" }] },
  ] },
  { group: "Learning", hubs: [
    { id: "s-learning", label: "Learning", Icon: BookOpen, module: "lms", tabs: [
      { label: "My learning", path: "/student/learning" },
      { label: "Planner", path: "/student/planner" },
      { label: "Announcements", path: "/student/announcements" },
      { label: "Courses", path: "/student/courses" },
    ] },
    { id: "s-timetable", label: "Timetable", Icon: CalendarClock, module: "timetable", tabs: [
      { label: "My timetable", path: "/student/my-timetable" },
      { label: "Course registration", path: "/student/course-registration", needs: "tt_registration" },
    ] },
    { id: "s-results", label: "My Results", Icon: BarChart3, module: "core", tabs: [
      { label: "Marks & grades", path: "/student/marks" },
      { label: "Report card", path: "/student/report" },
      { label: "Results summary", path: "/student/results" },
    ] },
    { id: "s-exams", label: "Exams", Icon: MonitorCheck, module: "exams", tabs: [
      { label: "E-Assessments", path: "/student/e-assessments" },
      { label: "Timetable", path: "/student/timetable" },
    ] },
    { id: "s-live", label: "Live Classes", Icon: Radio, module: "live", tabs: [{ label: "Live classes", path: "/student/live" }] }, // update 35
    { id: "s-live-events", label: "Live Events", Icon: Radio, module: "core", tabs: [{ label: "Live events", path: "/student/live-events" }] },
    { id: "s-library", label: "Library", Icon: LibraryIcon, module: "library", tabs: [{ label: "Free resources", path: "/student/library" }] }, // update 99
  ] },
  { group: "School life", hubs: [
    { id: "s-attendance", label: "Attendance", Icon: CalendarCheck, module: "attendance", tabs: [{ label: "Attendance", path: "/student/attendance" }] },
    { id: "s-fees", label: "Fees & Finance", Icon: Wallet, module: "fees", tabs: [{ label: "Fees & Finance", path: "/student/fees" }] },
    { id: "s-boarding", label: "Boarding", Icon: Utensils, module: "boarding", tabs: [
      { label: "Meals & dining", path: "/student/meals" },
      { label: "Leave requests", path: "/student/leave" },
    ] },
    { id: "s-council", label: "Voting", Icon: Vote, module: "council", tabs: [{ label: "Voting", path: "/student/council" }] },
  ] },
  { group: "More", hubs: [
    { id: "s-profile", label: "Profile", Icon: UserRound, module: "core", badge: "notifications", tabs: [
      { label: "Profile", path: "/student/profile" },
      { label: "Notifications", path: "/student/notifications" },
    ] },
    { id: "s-guides", label: "Guides", Icon: LifeBuoy, module: "guides", tabs: [{ label: "Guides", path: "/student/guides" }] }, // update 11
  ] },
];

export const TEACHER_HUBS = [
  { group: "Overview", hubs: [
    { id: "t-dashboard", label: "Dashboard", Icon: LayoutDashboard, module: "core", tabs: [{ label: "Dashboard", path: "/teacher/dashboard" }] },
  ] },
  { group: "Teaching & learning", hubs: [
    { id: "t-marks", label: "Marks & Reports", Icon: PenSquare, module: "academics", tabs: [
      { label: "Marks entry", path: "/teacher/marks" },
      { label: "Assessments", path: "/teacher/assessments" },
      { label: "Reports", path: "/teacher/reports" },
      { label: "Competencies & values", path: "/teacher/competencies", needs: "competencies" },
      { label: "CBET mark sheet", path: "/teacher/cbet-marks", needs: "cbet" },
    ] },
    { id: "t-courses", label: "Courses", Icon: BookOpen, module: "lms", tabs: [{ label: "Courses", path: "/teacher/courses" }] },
    { id: "t-exams", label: "Examinations", Icon: MonitorCheck, module: "exams", tabs: [
      { label: "E-Assessments", path: "/teacher/e-assessments" },
      { label: "Marking board", path: "/teacher/marking-leaderboard" },
      { label: "Joint exams", path: "/teacher/joint-exams" },
      { label: "Exam room", path: "/teacher/exam-room" },
    ] },
    { id: "t-timetable", label: "Timetable", Icon: CalendarClock, module: "timetable", tabs: [{ label: "My timetable", path: "/teacher/timetable" }] },
    // update 27: schemes of work, lesson plans, records of work (the HoD / Deputy review tab shows inside for reviewers)
    { id: "t-profdocs", label: "Professional Documents", Icon: NotebookPen, module: "academics", tabs: [{ label: "Professional documents", path: "/teacher/professional-documents" }] },
    // update 33: shop (school's bought papers, ask the office to buy) + the contributor studio (sell your own papers)
    // update 35: Live Classes — classrooms, live lessons with screen share / board / notes, attendance, selling public classes
    { id: "t-live", label: "Live Classes", Icon: Radio, module: "live", tabs: [{ label: "Live classes", path: "/teacher/live" }] },
    { id: "t-live-events", label: "Live Events", Icon: Radio, module: "core", tabs: [{ label: "Live events", path: "/teacher/live-events" }] },
    { id: "t-practicum", label: "Practicum", Icon: FlaskConical, module: "practicum", tabs: [{ label: "Practicum", path: "/teacher/practicum" }] },
    // update 99: the library's free digital shelf (story books, activities, past papers, open textbooks)
    { id: "t-library", label: "Library", Icon: LibraryIcon, module: "library", tabs: [{ label: "Free resources", path: "/teacher/library" }] },
  ] },
  { group: "My classes", hubs: [
    { id: "t-attendance", label: "Attendance", Icon: CalendarCheck, module: "attendance", tabs: [
      { label: "Class register", path: "/teacher/attendance" },
      { label: "Attendance report", path: "/teacher/attendance-report" },
      { label: "Check-in", path: "/teacher/attendance-checkin" },
    ] },
    { id: "t-students", label: "Students", Icon: Users, module: "core", tabs: [{ label: "Students", path: "/teacher/students" }] },
    // update 90: what parents write to the class teacher from the parent portal
    { id: "t-parents", label: "Parents", Icon: UsersRound, module: "parents", tabs: [{ label: "Messages from parents", path: "/teacher/parent-messages" }] },
    // update 91: class teachers record discipline cases for their own class (the office decides the action)
    { id: "t-discipline", label: "Discipline", Icon: HeartPulse, module: "care", tabs: [{ label: "Discipline", path: "/teacher/discipline" }] },
  ] },
  { group: "More", hubs: [
    { id: "t-market", label: "Marketplace", Icon: ShoppingBag, module: "core", tabs: [{ label: "Marketplace", path: "/teacher/marketplace" }] },
    { id: "t-profile", label: "Profile", Icon: UserRound, module: "core", badge: "notifications", tabs: [
      { label: "Profile", path: "/teacher/profile" },
      { label: "Notifications", path: "/teacher/notifications" },
    ] },
    { id: "t-guides", label: "Guides", Icon: LifeBuoy, module: "guides", tabs: [{ label: "Guides", path: "/teacher/guides" }] }, // update 11
  ] },
];

export const HUBS_BY_PORTAL = { admin: ADMIN_HUBS, student: STUDENT_HUBS, teacher: TEACHER_HUBS };

const lc = (s) => String(s || "").toLowerCase().replace(/\/+$/, "");
const tabTarget = (t) => t.route || t.path;

/* Does `pathname` sit on this tab (the page itself or one of its sub-pages)? Case-insensitive like the router.
   The portal home ("/student") only matches exactly, otherwise it would swallow every student page. */
export function onTab(tab, pathname) {
  const t = lc(tabTarget(tab)), p = lc(pathname);
  if (t === "/student" || t === "/dashboard" || t === "/teacher/dashboard") return p === t;
  return p === t || p.startsWith(t + "/");
}

export function hubForPath(portal, pathname) {
  for (const g of HUBS_BY_PORTAL[portal] || []) for (const h of g.hubs) if (h.tabs.some((t) => onTab(t, pathname))) return h;
  return null;
}

export function portalForPath(pathname) {
  const p = lc(pathname);
  if (p === "/student" || p.startsWith("/student/")) return "student";
  if (p.startsWith("/teacher/")) return "teacher";
  return "admin";
}

/* Pure: keep the tabs `canSee(tab)` allows; drop hubs left empty. */
export function visibleHubs(portal, canSee) {
  return (HUBS_BY_PORTAL[portal] || [])
    .map((g) => ({ ...g, hubs: g.hubs.map((h) => ({ ...h, tabs: h.tabs.filter(canSee) })).filter((h) => h.tabs.length > 0) }))
    .filter((g) => g.hubs.length > 0);
}

export const firstTarget = (hub) => tabTarget(hub.tabs[0]);
export { tabTarget };
