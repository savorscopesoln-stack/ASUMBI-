/* =========================================================
   SUB-ADMIN PAGE PERMISSIONS
   Single source of truth for the pages an admin can grant a
   "sub_admin" account access to at setup time. Keep the keys
   here in sync with backend/utils/pages.js — they must be the
   exact same strings, since that's what's stored on the
   account and sent back after login.
========================================================= */

export const PAGES = [
  { key: "Dashboard",        label: "Dashboard",         route: "/dashboard" },
  { key: "Students",         label: "Students",          route: "/students" },
  { key: "Teachers",         label: "Teachers",          route: "/teachers" },
  { key: "Marks",            label: "Marks",              route: "/Marks" },
  { key: "E-Assessments",    label: "E-Assessments",     route: "/e-assessments" },
  { key: "Practicum",        label: "Practicum",         route: "/practicum" },
  { key: "Timetable",        label: "Timetabling",       route: "/timetable" },
  { key: "Duty Roster",      label: "Duty Roster",       route: "/duty-roster" },
  { key: "Professional Documents", label: "Professional Documents", route: "/professional-documents" },
  { key: "Marketplace",      label: "Marketplace",       route: "/marketplace" },
  { key: "Live Classes",     label: "Live Classes",      route: "/live" },
  { key: "Live Events",      label: "Live Events",       route: "/live-events" },
  { key: "Registration",     label: "Registration",      route: "/registration" },
  { key: "Users",            label: "Users",              route: "/Users" },
  { key: "Password Reset",   label: "Password Reset",    route: "/password-reset" },
  { key: "Leave-out",        label: "Leave-out",          route: "/leave-out" },
  { key: "Meals",            label: "Meals",               route: "/meals" },
  { key: "AttendanceReport", label: "Attendance Report",  route: "/attendance-report" },
  { key: "Reports",          label: "Reports",             route: "/reports" },
  { key: "Graduation",       label: "Graduation",         route: "/graduation" },
  { key: "Notifications",    label: "Notifications",      route: "/notifications" },
  { key: "Student Council",  label: "Voting",    route: "/student-council" },
  { key: "Gate",             label: "Gate",                route: "/gate" },
  { key: "Kitchen",          label: "Kitchen",             route: "/kitchen" },
  { key: "Profile Change Requests", label: "Profile Change Requests", route: "/profile-change-requests" },
  { key: "Website",          label: "Website",             route: "/website" },
  { key: "School Settings",  label: "School Settings",     route: "/school-settings" },
  { key: "Wallet",           label: "Examination Wallet",  route: "/wallet" },
  { key: "LMS",              label: "LMS",                 route: "/lms" },
  { key: "Fees",             label: "Fees",                route: "/fees" },
  { key: "Invigilator",      label: "Invigilation",        route: "/invigilation" },
  { key: "Parents",          label: "Parents",             route: "/parents" },
  // update 91: student care. Counselling notes are private: only the principal and accounts given this page.
  { key: "Discipline",       label: "Discipline",          route: "/discipline" },
  { key: "Counselling",      label: "Counselling",         route: "/counselling" },
  { key: "Sick bay",         label: "Sick bay",            route: "/sick-bay" },
  // update 93: the librarian and the storekeeper
  { key: "Library",          label: "Library",             route: "/library" },
  { key: "Stores",           label: "Stores & assets",     route: "/stores" },
  // update 95: the visitor book on its own page and the ID cards module
  { key: "Visitors",         label: "Visitor book",        route: "/visitors" },
  { key: "ID Cards",         label: "ID cards",            route: "/id-cards" },
];

export const PAGE_KEYS = PAGES.map((p) => p.key);

/* =========================================================
   PREMADE STAFF ACCOUNT TEMPLATES (mirror of
   backend/utils/accountTemplates.js — keep in sync).
   suggestedPages = the starting tick-list; allowedPages = the hard
   limit the server enforces. Teacher-held roles ride on the teacher
   login as secondaryRoles (sectionPath = where they show up). */
export const ACCOUNT_TEMPLATES = [
  { key: "full_admin", label: "Full administrator", desc: "Every page, every capability. Create sparingly.", defaultRole: "admin", suggestedPages: [], allowedPages: PAGE_KEYS, standalone: true, teacherOverlay: false },
  { key: "custom", label: "Custom staff account", desc: "Blank page list — tick exactly the pages this person needs.", defaultRole: "sub_admin", suggestedPages: [], allowedPages: PAGE_KEYS, standalone: true, teacherOverlay: false },
  { key: "kitchen", label: "Kitchen", desc: "Meal-code scanning at the kitchen desk and the meals list.", defaultRole: "sub_admin", suggestedPages: ["Kitchen", "Meals"], allowedPages: ["Kitchen", "Meals", "Dashboard"], standalone: true, teacherOverlay: true, assignableOverlay: true, sectionPath: "/teacher/kitchen" },
  { key: "gate", label: "Gate", desc: "Verify leave-out codes, pick-up checks and the visitor book.", defaultRole: "sub_admin", suggestedPages: ["Gate", "Visitors"], allowedPages: ["Gate", "Visitors", "Leave-out", "Dashboard"], standalone: true, teacherOverlay: true, assignableOverlay: true, sectionPath: "/teacher/gate" },
  { key: "tod_office", label: "TOD Office", desc: "Builds the duty roster; follows up leave-outs, gate and discipline.", defaultRole: "sub_admin", suggestedPages: ["Duty Roster", "Discipline", "Leave-out", "Gate", "Visitors"], allowedPages: ["Duty Roster", "Discipline", "Leave-out", "Gate", "Visitors", "Notifications", "Dashboard", "Students"], standalone: true, teacherOverlay: true, assignableOverlay: true, sectionPath: "/teacher/duty-office" },
  { key: "tod", label: "Teacher on Duty (TOD)", desc: "Added automatically for the teacher's duty week (Duty Roster).", defaultRole: "sub_admin", suggestedPages: ["Duty Roster", "Discipline"], allowedPages: ["Duty Roster", "Discipline", "Leave-out", "Gate", "Notifications", "Dashboard"], standalone: false, teacherOverlay: true, assignableOverlay: false, sectionPath: "/teacher/duty" },
  { key: "nurse", label: "School Nurse", desc: "Sick bay and health records: visits, discharge, allergies, conditions.", defaultRole: "sub_admin", suggestedPages: ["Sick bay"], allowedPages: ["Sick bay", "Dashboard", "Students"], standalone: true, teacherOverlay: true, assignableOverlay: true, sectionPath: "/teacher/sick-bay" },
  { key: "counselling", label: "Guidance & Counselling", desc: "Private counselling notes and referrals only.", defaultRole: "sub_admin", suggestedPages: ["Counselling"], allowedPages: ["Counselling", "Discipline", "Dashboard", "Students"], standalone: true, teacherOverlay: true, assignableOverlay: true, sectionPath: "/teacher/counselling" },
  { key: "accountant", label: "Accountant / Bursar", desc: "Fees and the school wallet: billing, balances and reports.", defaultRole: "sub_admin", suggestedPages: ["Fees", "Wallet"], allowedPages: ["Fees", "Wallet", "Reports", "Dashboard", "Students"], standalone: true, teacherOverlay: false },
  { key: "librarian", label: "Librarian", desc: "The library: catalogue, lend and return, lost-book fees.", defaultRole: "sub_admin", suggestedPages: ["Library"], allowedPages: ["Library", "Dashboard", "Students"], standalone: true, teacherOverlay: true, assignableOverlay: true, sectionPath: "/teacher/library" },
  { key: "storekeeper", label: "Storekeeper", desc: "Stores and stock: school property, meal costs and assets.", defaultRole: "sub_admin", suggestedPages: ["Stores"], allowedPages: ["Stores", "Dashboard"], standalone: true, teacherOverlay: true, assignableOverlay: true, sectionPath: "/teacher/stores" },
  { key: "receptionist", label: "Receptionist / Front office", desc: "The front desk: visitor book, parent messages and school notices.", defaultRole: "sub_admin", suggestedPages: ["Visitors", "Notifications"], allowedPages: ["Visitors", "Notifications", "Parents", "Dashboard", "Students", "ID Cards"], standalone: true, teacherOverlay: false },
  { key: "exam_officer", label: "Examinations officer", desc: "Exams and the exam timetable: e-assessments, exam mode, invigilation, results.", defaultRole: "sub_admin", suggestedPages: ["E-Assessments", "Timetable"], allowedPages: ["E-Assessments", "Timetable", "Marks", "Invigilator", "Dashboard", "Students"], standalone: true, teacherOverlay: false },
  { key: "timetabler", label: "Timetabler", desc: "Builds and publishes the school timetable.", defaultRole: "sub_admin", suggestedPages: ["Timetable"], allowedPages: ["Timetable", "Dashboard", "Teachers", "Students"], standalone: true, teacherOverlay: false },
  { key: "boarding_master", label: "Boarding master", desc: "Boarding and dormitories: leave-outs, meals, who is in or out.", defaultRole: "sub_admin", suggestedPages: ["Leave-out", "Meals"], allowedPages: ["Leave-out", "Meals", "Kitchen", "Gate", "Notifications", "Dashboard", "Students"], standalone: true, teacherOverlay: true, assignableOverlay: true },
  { key: "broadcaster", label: "Broadcaster (live events)", desc: "Can go live and stream school events into Doravo (teacher role or nomination).", defaultRole: "sub_admin", suggestedPages: ["Live Events"], allowedPages: ["Live Events", "Notifications", "Dashboard"], standalone: false, teacherOverlay: true, assignableOverlay: true, sectionPath: "/teacher/live-events" }
];
export const templateByKey = (key) => ACCOUNT_TEMPLATES.find((t) => t.key === key) || null;
export const secondaryRolesOf = (user) => (Array.isArray(user?.secondaryRoles) ? user.secondaryRoles : []);
export const hasAccountRole = (user, key) => secondaryRolesOf(user).includes(key);

export const getStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    return {};
  }
};

/* Three independent tiers whose access is scoped to whichever pages
   were granted at setup: "sub_admin" and "sub_admin_2" are two
   equally-capable limited-access tiers; "module_admin" is the same
   page-scoping but paired with full admin CAPABILITIES everywhere
   else in the app (see backend/middleware/authMiddleware.js's
   authorize() bypass) — for someone who should be able to fully
   manage whatever they're let into, without being handed every page
   in the system the way a plain "admin" is. */
export const SUB_ADMIN_ROLES = ["sub_admin", "sub_admin_2"];
export const PAGE_SCOPED_ROLES = [...SUB_ADMIN_ROLES, "module_admin"];

/* Does this user have access to the given page key?
   - "admin" always has full access.
   - "sub_admin" / "sub_admin_2" / "module_admin" only have whatever
     pages were granted at setup. */
export const hasPage = (user, pageKey) => {
  const role = String(user?.role || "").toLowerCase();
  if (role === "admin") return true;
  const perms = Array.isArray(user?.permissions) ? user.permissions : [];
  if (PAGE_SCOPED_ROLES.includes(role)) return perms.includes(pageKey);
  // A teacher holding a premade extra role carries that role's pages on
  // their own login (merged into permissions at sign-in/refresh).
  if (role === "teacher") return perms.includes(pageKey);
  return false;
};

/* Where should this user land after login? Admins/teachers/students go to
   their fixed home page; a page-scoped account (sub_admin, sub_admin_2,
   or module_admin) goes to the first page they were granted (falls back
   to /dashboard, which will just bounce to /unauthorized if they truly
   have nothing — better than a broken redirect). */
export const getDefaultRoute = (user) => {
  const role = String(user?.role || "").toLowerCase();

  if (role === "student") return "/student";
  if (role === "teacher") return "/teacher";
  if (role === "admin") return "/dashboard";

  if (PAGE_SCOPED_ROLES.includes(role)) {
    const perms = Array.isArray(user?.permissions) ? user.permissions : [];
    const firstAllowed = PAGES.find((p) => perms.includes(p.key));
    return firstAllowed ? firstAllowed.route : "/dashboard";
  }

  return "/dashboard";
};
