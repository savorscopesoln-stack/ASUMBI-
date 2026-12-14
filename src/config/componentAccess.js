/* =========================================================================
   COMPONENT ACCESS MAP  (Finance -> Page access, components/finance/PageAccessPanel.jsx)

   Every switchable component of every module, grouped by module, and what stops working when a
   component that others rely on is switched off.

   Keys are the same keys tenant_page_access stores and the backend enforces:
     admin   = permission page keys (frontend/src/permissions.js, backend utils/pages.js)
     student = student portal routes (StudentLayout NAV_GROUPS)
     teacher = teacher portal routes (TeacherLayout NAV_GROUPS)
   Module keys match backend utils/moduleRegistry.js (MODULE_DEFS).
========================================================================= */

export const ref = (portal, key) => `${portal}:${key}`;

/* Module -> its components. Core is split into readable groups; it is always licensed. */
export const COMPONENT_GROUPS = [
  { module: "core", title: "People", items: [
    ["admin", "Students", "Students (records)"],
    ["admin", "Registration", "Registration & admissions"],
    ["admin", "Profile Change Requests", "Profile change requests"],
    ["admin", "Graduation", "Graduation"],
    ["admin", "Teachers", "Teachers"],
    ["admin", "Users", "Users & roles"],
    ["admin", "Password Reset", "Password reset"],
    ["teacher", "/teacher/students", "Teacher: Students"],
  ] },
  { module: "academics", title: "Academics & reports", items: [
    ["admin", "Marks", "Marks"],
    ["admin", "Reports", "Reports, report cards, competencies, CBET mark sheet"],
    ["student", "/student/marks", "Student: Marks & grades"],
    ["student", "/student/report", "Student: Report card"],
    ["teacher", "/teacher/marks", "Teacher: Marks entry"],
    ["teacher", "/teacher/assessments", "Teacher: Assessments"],
    ["teacher", "/teacher/reports", "Teacher: Reports"],
    ["teacher", "/teacher/competencies", "Teacher: Competencies & values"],
    ["teacher", "/teacher/cbet-marks", "Teacher: CBET mark sheet"],
    ["admin", "Professional Documents", "Professional documents (review, submission report, curriculum library)"],
    ["teacher", "/teacher/professional-documents", "Teacher: Professional documents (schemes, lesson plans, records of work)"],
    ["admin", "Marketplace", "Contributors marketplace (buy exams, assignments and question sets)"],
    ["teacher", "/teacher/marketplace", "Teacher: Marketplace (school library and selling your own papers)"],
  ] },
  { module: "core", title: "Communication & settings", items: [
    ["admin", "Dashboard", "Admin dashboard"],
    ["admin", "Notifications", "Notifications"],
    ["admin", "School Settings", "School settings & curriculum setup"],
    ["student", "/student", "Student: Dashboard"],
    ["student", "/student/profile", "Student: Profile"],
    ["student", "/student/notifications", "Student: Notifications"],
    ["teacher", "/teacher/dashboard", "Teacher: Dashboard"],
    ["teacher", "/teacher/profile", "Teacher: Profile"],
    ["teacher", "/teacher/notifications", "Teacher: Notifications"],
  ] },
  // update 95: each of these is its own licensed module (Finance -> Modules & plan), so a school can buy just one
  { module: "parents", title: "Parent portal", items: [
    ["admin", "Parents", "Parents (parent portal, messages from parents, notices to parents)"],
    ["teacher", "/teacher/parent-messages", "Teacher: Messages from parents"],
  ] },
  { module: "care", title: "Student care", items: [
    ["admin", "Discipline", "Discipline (incidents, actions, suspensions, conduct for report cards)"],
    ["teacher", "/teacher/discipline", "Teacher: Discipline (class teacher's own class)"],
    ["admin", "Counselling", "Counselling (private notes: counsellor and principal only)"],
    ["admin", "Sick bay", "Sick bay (clinic visits, health records, hospital referrals)"],
  ] },
  { module: "library", title: "Library", items: [
    ["admin", "Library", "Library (catalogue, QR stickers, lend and return, lost books charged to fees, clearance, suggested books)"],
    ["teacher", "/teacher/library", "Teacher: Library free resources (online books, activities, past papers)"],
    ["student", "/student/library", "Student: Library free resources (online story books, activities, practice questions)"],
  ] },
  { module: "stores", title: "Stores & assets", items: [
    ["admin", "Stores", "Stores & assets (deliveries, issues, stock counts, meal cost, student issues, asset register)"],
  ] },
  { module: "visitors", title: "Visitor book", items: [
    ["admin", "Visitors", "Visitor book (sign visitors in and out, who is on site, the day's list)"],
  ] },
  { module: "idcards", title: "ID cards", items: [
    ["admin", "ID Cards", "ID cards (student and staff cards, 100+ designs, QR verification, PVC and A4 printing)"],
  ] },
  { module: "exams", title: "Examinations", items: [
    ["admin", "E-Assessments", "E-Assessments & main examinations"],
    ["admin", "Wallet", "Examination wallet"],
    ["admin", "Invigilator", "Invigilation & offline exams"],
    ["student", "/student/e-assessments", "Student: E-Assessments"],
    ["student", "/student/results", "Student: Results summary"],
    ["student", "/student/timetable", "Student: Exam timetable"],
    ["teacher", "/teacher/e-assessments", "Teacher: E-Assessments"],
    ["teacher", "/teacher/marking-leaderboard", "Teacher: Marking board"],
    ["teacher", "/teacher/exam-room", "Teacher: Exam room"],
  ] },
  { module: "lms", title: "Learning (LMS)", items: [
    ["admin", "LMS", "LMS administration"],
    ["student", "/student/learning", "Student: My learning"],
    ["student", "/student/planner", "Student: Planner"],
    ["student", "/student/announcements", "Student: Announcements"],
    ["student", "/student/courses", "Student: Courses"],
    ["teacher", "/teacher/courses", "Teacher: Courses"],
  ] },
  { module: "attendance", title: "Attendance", items: [
    ["admin", "AttendanceReport", "Attendance report & check-in"],
    ["student", "/student/attendance", "Student: Attendance"],
    ["teacher", "/teacher/attendance", "Teacher: Class register"],
    ["teacher", "/teacher/attendance-report", "Teacher: Attendance report"],
    ["teacher", "/teacher/attendance-checkin", "Teacher: Check-in"],
  ] },
  { module: "fees", title: "Fees & Finance", items: [
    ["admin", "Fees", "Fees (structures, payments, locks)"],
    ["student", "/student/fees", "Student: Fees & finance"],
  ] },
  { module: "boarding", title: "Boarding & Welfare", items: [
    ["admin", "Leave-out", "Leave-out"],
    ["admin", "Gate", "Gate"],
    ["admin", "Meals", "Meals"],
    ["admin", "Kitchen", "Kitchen"],
    ["student", "/student/meals", "Student: Meals & dining"],
    ["student", "/student/leave", "Student: Leave requests"],
  ] },
  { module: "council", title: "Voting", items: [
    ["admin", "Student Council", "Voting administration"],
    ["student", "/student/council", "Student: Voting"],
  ] },
  { module: "live", title: "Live Classes", items: [
    ["admin", "Live Classes", "Live Classes overview & attendance"],
    ["teacher", "/teacher/live", "Teacher: Live classes"],
    ["student", "/student/live", "Student: Live classes"],
  ] },
  { module: "practicum", title: "Practicum", items: [
    ["admin", "Practicum", "Practicum administration"],
    ["teacher", "/teacher/practicum", "Teacher: Practicum"],
  ] },
  { module: "timetable", title: "Timetabling", items: [
    ["admin", "Timetable", "Class timetable, course bulletin, exam timetable"],
    ["student", "/student/my-timetable", "Student: My timetable"],
    ["student", "/student/course-registration", "Student: Course registration"],
    ["teacher", "/teacher/timetable", "Teacher: My timetable"],
  ] },
  { module: "website", title: "School Website", items: [
    ["admin", "Website", "Website editor"],
  ] },
  // Update 12: the admin Guides page is open to every staff account (not a page key); switch the whole
  // module off in Modules & plan, or only the student / teacher Guides here.
  { module: "guides", title: "Interactive guides", items: [
    ["student", "/student/guides", "Student: Guides"],
    ["teacher", "/teacher/guides", "Teacher: Guides"],
  ] },
].map((g) => ({ ...g, items: g.items.map(([portal, key, label]) => ({ portal, key, label, id: ref(portal, key) })) }));

/* Landing pages are always on (the backend refuses to switch them off too). */
export const ALWAYS_ON = new Set([ref("admin", "Dashboard"), ref("student", "/student"), ref("teacher", "/teacher/dashboard")]);

/* Shared components: switching off `id` stops each of `breaks` from working, for the reason given.
   Shown before saving; nothing is switched off automatically. */
export const COMPONENT_DEPENDENCIES = [
  { id: ref("admin", "Students"), reason: "Student records are where every other page finds its learners.", breaks: [
    ref("admin", "Registration"), ref("admin", "Marks"), ref("admin", "Reports"), ref("admin", "Graduation"), ref("admin", "Fees"),
    ref("admin", "Leave-out"), ref("admin", "Timetable"), ref("admin", "Profile Change Requests"), ref("teacher", "/teacher/students")] },
  { id: ref("admin", "Teachers"), reason: "Teacher records and teaching assignments feed marks entry, timetables and practicum.", breaks: [
    ref("admin", "Timetable"), ref("admin", "Practicum"), ref("teacher", "/teacher/marks"), ref("teacher", "/teacher/timetable")] },
  { id: ref("admin", "Users"), reason: "Staff log-ins are created and reset from Users.", breaks: [ref("admin", "Password Reset")] },
  { id: ref("admin", "Marks"), reason: "Report cards, result slips and graduation lists are built from marks.", breaks: [
    ref("admin", "Reports"), ref("admin", "Graduation"), ref("student", "/student/marks"), ref("student", "/student/report"), ref("teacher", "/teacher/marks")] },
  { id: ref("admin", "Reports"), reason: "Report cards are prepared and released from Reports.", breaks: [
    ref("student", "/student/report"), ref("teacher", "/teacher/reports"), ref("teacher", "/teacher/competencies"), ref("teacher", "/teacher/cbet-marks")] },
  { id: ref("admin", "School Settings"), reason: "The school name, logo, officials, grading and curriculum choices come from School settings.", breaks: [
    ref("admin", "Reports"), ref("student", "/student/report"), ref("admin", "Fees"), ref("admin", "Timetable")] },
  { id: ref("admin", "Notifications"), reason: "Messages to students and teachers are sent from Notifications.", breaks: [
    ref("student", "/student/notifications"), ref("teacher", "/teacher/notifications")] },
  { id: ref("admin", "E-Assessments"), reason: "Assessments and main examinations are created and published here.", breaks: [
    ref("admin", "Wallet"), ref("admin", "Invigilator"), ref("student", "/student/e-assessments"), ref("student", "/student/results"),
    ref("student", "/student/timetable"), ref("teacher", "/teacher/e-assessments"), ref("teacher", "/teacher/marking-leaderboard"), ref("teacher", "/teacher/exam-room")] },
  { id: ref("admin", "Invigilator"), reason: "Offline exam rooms and invigilator assignments are set here.", breaks: [ref("teacher", "/teacher/exam-room")] },
  { id: ref("admin", "Wallet"), reason: "AI marking is paid from the examination wallet.", breaks: [ref("teacher", "/teacher/marking-leaderboard")] },
  { id: ref("admin", "LMS"), reason: "Courses and enrolments are managed in LMS administration.", breaks: [
    ref("student", "/student/learning"), ref("student", "/student/planner"), ref("student", "/student/announcements"), ref("student", "/student/courses"), ref("teacher", "/teacher/courses")] },
  { id: ref("teacher", "/teacher/attendance"), reason: "The class register is where attendance is taken.", breaks: [
    ref("admin", "AttendanceReport"), ref("student", "/student/attendance"), ref("teacher", "/teacher/attendance-report")] },
  { id: ref("admin", "Fees"), reason: "Fee structures, payments and fee locks are set here.", breaks: [ref("student", "/student/fees")],
    note: "Fee locks (including the course registration rule) stop applying." },
  { id: ref("admin", "Leave-out"), reason: "The gate checks students out against approved leave-outs.", breaks: [ref("admin", "Gate"), ref("student", "/student/leave")] },
  { id: ref("admin", "Meals"), reason: "Meal cards and menus are set up under Meals.", breaks: [ref("admin", "Kitchen"), ref("student", "/student/meals")] },
  { id: ref("admin", "Student Council"), reason: "Elections are created and opened here.", breaks: [ref("student", "/student/council")] },
  { id: ref("admin", "Practicum"), reason: "Practicum placements and assessors are assigned here.", breaks: [ref("teacher", "/teacher/practicum")] },
  { id: ref("admin", "Timetable"), reason: "Timetables, the course bulletin and the exam timetable are made and published here.", breaks: [
    ref("student", "/student/my-timetable"), ref("student", "/student/course-registration"), ref("teacher", "/teacher/timetable")] },
];

/* Whole modules (Finance -> Modules & plan): what else is affected when a module is switched off. */
export const MODULE_DEPENDENCIES = {
  exams: "Report cards that take their marks from a Main Examination, the student exam timetable and results summary stop working. Offline exams and AI marking go with it.",
  fees: "Fee locks stop applying, including the course registration rule; students lose fee statements and online payment.",
  attendance: "Attendance figures on dashboards and report cards stay empty.",
  boarding: "Gate passes, leave-outs and meal cards stop together; the gate cannot check leave-outs without this module.",
  timetable: "Students lose course registration and their timetable; the paper exam timetable stops. Teachers lose their timetable.",
  lms: "Students and teachers lose courses, lessons, assignments and the planner.",
  council: "Open elections close for students.",
  practicum: "Teachers lose their practicum assessments.",
  website: "The school's public website can no longer be edited (it stays online).",
  academics: "Teachers cannot enter marks; students lose their marks and report cards; professional documents close. Marks already entered are kept.",
  parents: "Parents can no longer sign in to the parent portal, and long-stay leave no longer waits for a parent.",
  care: "Discipline, counselling and the sick bay close; conduct no longer shows on report cards or in the parent portal.",
  library: "The Library page and the free resources for teachers and students close. Books on loan stay recorded.",
  stores: "The Stores page closes; the meal cost per student stops updating.",
  visitors: "The visitor book closes on the Visitors page and in the Gate page.",
  idcards: "No new ID cards can be printed. Cards already printed still verify by their QR code.",
  guides: "The Guides button, the Guides pages and every Show me / Guide me walk-through disappear for staff, teachers and students. The printed user manual is not affected.",
};

const ALL = COMPONENT_GROUPS.flatMap((g) => g.items);
export const COMPONENT_BY_ID = new Map(ALL.map((c) => [c.id, c]));
export const labelOf = (id) => (COMPONENT_BY_ID.get(id) || {}).label || id.split(":").slice(1).join(":");

/* Pure: for a set of switched-off component ids, the warnings to show.
   -> [{ id, label, reason, note, breaks:[{id,label}] }] where breaks lists only components still switched ON. */
export function dependencyWarnings(offIds) {
  const off = new Set(offIds);
  return COMPONENT_DEPENDENCIES
    .filter((d) => off.has(d.id))
    .map((d) => ({ id: d.id, label: labelOf(d.id), reason: d.reason, note: d.note || "", breaks: d.breaks.filter((b) => !off.has(b)).map((b) => ({ id: b, label: labelOf(b) })) }))
    .filter((w) => w.breaks.length || w.note);
}

/* =========================================================================
   update 57: picking the pages of a NEW SHARED SCHOOL (components/schools/SharedSchoolPicker.jsx).
   Everything starts off except the landing pages. Ticking a page also ticks what it needs (its "shared"
   components, from COMPONENT_DEPENDENCIES); unticking one also unticks the pages that cannot work without it.
   So whatever is picked, no page is left on without the page it relies on.
========================================================================= */
const NEEDS = new Map(); // id -> [ids it needs]
for (const d of COMPONENT_DEPENDENCIES) for (const b of d.breaks) NEEDS.set(b, [...(NEEDS.get(b) || []), d.id]);
export const needsOf = (id) => NEEDS.get(id) || [];

/* -> { on: Set, added: [ids also ticked] } */
export function tickWithNeeds(onSet, id) {
  const on = new Set(onSet);
  const added = [];
  const walk = (x) => { if (on.has(x)) return; on.add(x); if (x !== id) added.push(x); needsOf(x).forEach(walk); };
  walk(id);
  return { on, added };
}

/* -> { on: Set, removed: [ids also unticked] }. Landing pages never go off. */
export function untickWithDependents(onSet, id) {
  const on = new Set(onSet);
  const removed = [];
  const walk = (x) => {
    if (!on.has(x) || ALWAYS_ON.has(x)) return;
    on.delete(x); if (x !== id) removed.push(x);
    const d = COMPONENT_DEPENDENCIES.find((c) => c.id === x);
    if (d) d.breaks.forEach(walk);
  };
  walk(id);
  return { on, removed };
}

/* Picked pages -> the setup the backend stores (utils/tenancy/sharedSetup.js).
   items: [{ portal, key, id, module }] every page the picker shows; aiMarking: the AI marking add-on.
   A module is on when any of its pages is picked; core is always licensed. Pages are listed as off only for
   core and for modules that are on: a module that is off already hides all its pages, and when Finance
   switches it on later all its pages appear. */
export const SWITCHABLE_MODULES = ["exams", "lms", "attendance", "fees", "boarding", "council", "practicum", "timetable", "live", "guides", "website"];
export function setupFromPicked(onSet, items, { aiMarking = false } = {}) {
  const modulesOn = new Set(items.filter((i) => onSet.has(i.id) && i.module !== "core" && i.module !== "other").map((i) => i.module));
  const offline = onSet.has(ref("admin", "Invigilator")) || onSet.has(ref("teacher", "/teacher/exam-room"));
  const modules = {};
  for (const m of SWITCHABLE_MODULES) {
    const addons = m === "exams" && modulesOn.has("exams") ? [...(aiMarking ? ["exams_ai"] : []), ...(offline ? ["exams_offline"] : [])] : [];
    modules[m] = { on: modulesOn.has(m), addons };
  }
  const pagesOff = { admin: [], student: [], teacher: [] };
  for (const i of items) {
    if (onSet.has(i.id) || ALWAYS_ON.has(i.id)) continue;
    if (i.module === "core" || i.module === "other" || modulesOn.has(i.module)) pagesOff[i.portal].push(i.key);
  }
  return { modules, pagesOff };
}
