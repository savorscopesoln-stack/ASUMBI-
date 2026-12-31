import React, { Suspense } from "react";
import {
  Routes,
  Route,
  Navigate,
  useNavigate,
  useParams,
  useLocation,
} from "react-router-dom";
import { getDefaultRoute, hasPage } from "./permissions";
import useSessionTimeout from "./hooks/useSessionTimeout";
import { useLinkAudit } from "./utils/linkAudit"; // Finance link-click/visit audit + referral attribution
import useFreshDataRemount from "./hooks/useFreshDataRemount";
import {
  Dashboard,
  InstitutionWallet,
  LmsAdmin,
  TeacherCourses,
  TeacherMarking,
  CourseRubrics,
  CourseGradebook,
  CourseQuizzes,
  CourseQuestions,
  CourseQuizAttempts,
  CourseQuizResults,
  CourseCertificates,
  CourseAnnouncements,
  CourseHelp,
  StudentHelp,
  CourseReports,
  CourseAttention,
  LmsDepartment,
  CourseEnrolments,
  StudentCourses,
  StudentLearning,
  StudentPlanner,
  StudentPaths,
  CoursePaths,
  StudentCompetency,
  CourseCompetency,
  StudentAnnouncements,
  StudentDiscussions,
  StudentPeerReview,
  CourseDiscussions,
  CourseGroups,
  CourseAssignments,
  CoursePeerReview,
  CourseLessons,
  CoursePlayer,
  StudentAssignment,
  StudentAssignmentList,
  StudentQuiz,
  StudentQuizList,
  OfflinePacks,
  FinanceDashboard,
  Students,
  Teachers,
  Users,
  AdminPasswordReset,
  ProfileChangeRequests,
  Reports,
  ReportCentre,
  ProgressReports,
  CompetencyRatings,
  CbetMarkSheet,
  Graduation,
  Ranks,
  TeachingAssignments,
  RegistrationPage,
  MarksEntry,
  TeacherPaperMarks,
  LeaveOut,
  PortalPages,
  Practicum,
  TimetableGenerator,
  CourseBulletin,
  ExamTimetable,
  CurriculumSetup,
  Fees,
  StudentFees,
  Meals,
  AttendanceReport,
  AdminEAssessments,
  MainExaminations,
  MainExaminationDashboard,
  AdminNotifications,
  AdminNotificationSettings,
  StudentCouncil,
  GatePage,
  KitchenPage,
  Website,
  SchoolSettings,
  AccountSecurity,
  CompleteProfile,
  StudentLeaveOut,
  StudentDashboard,
  StudentMarks,
  StudentProfile,
  StudentReport,
  ReportLink,
  ReportDownload,
  GuardianView,
  VerifyReceipt,
  VerifyDocument,
  IssuedDocuments,
  PublicFeeStructure,
  Admissions,
  GuardianLinks,
  TranscriptLink,
  StudentMainExamTimetable,
  StudentTimetable,
  CourseRegistration,
  StudentNotifications,
  StudentMealCard,
  StudentCouncilPortal,
  TakeAssessment,
  TakeAssessmentPicker,
  StudentEAssessments,
  StudentMarkedPaper,
  StudentResults,
  TeacherDashboard,
  TeacherReports,
  TeacherStudents,
  TeacherProfile,
  TeacherNotifications,
  TeacherAssessments,
  TeacherAttendance,
  TeacherEAssessments,
  AddQuestions,
  TeacherSubmissions,
  Marking,
  AllQuestionsMarking,
  TeacherPracticum,
  TeacherTimetable,
  TeacherProfDocs,
  ProfessionalDocuments,
  Marketplace,
  TeacherMarketplace,
  JointExamsPage,
  ContributorPortal,
  AdminLive,
  TeacherLive,
  StudentLive,
  LiveRoomPage,
  LearnPortal,
  TeacherDocsPortal,
  TeacherMarkingLeaderboard,
  ExamRoom,
  Invigilation,
  OfflineSchool,
  Guides,
} from "./lazyPages";
import PageFallback from "./components/PageFallback";
import PrefetchManager from "./components/PrefetchManager";
import NavProgress from "./components/NavProgress";

/* =========================================================
   ADMIN PAGES
========================================================= */
import useTenantPageAccess from "./hooks/useTenantPageAccess";
import NotInPlanPage from "./components/NotInPlanPage";
import LmsErrorBoundary from "./components/LmsErrorBoundary";
import NavBar from "./components/NavBar";
import GuideHost from "./components/GuideHost";
import FestiveLayer from "./festive/FestiveLayer";
import AutoTableExport from "./components/AutoTableExport";

import { ExamThemeScope } from "./context/ThemeContext";

/* =========================================================
   AUTH
========================================================= */
import Login from "./pages/Login";
// update 39 (slow internet): the public pages are their own downloads now, so a signed-in teacher or student does not
// download the marketing pages every time the app opens. Their pre-rendered HTML stays on screen while the code arrives.
import { lazyPage } from "./utils/lazyPage";
import PrerenderedFallback from "./components/PrerenderedFallback";
import ForcePasswordChange from "./pages/ForcePasswordChange";
import BiometricPrompt from "./components/BiometricPrompt";
import ReauthPanel from "./components/ReauthPanel";
import OfflineStatus from "./components/OfflineStatus";
import ExamModeGate from "./components/ExamModeGate";
import { allowExamStaffSignIn, examModeActive, readExamMode } from "./utils/examMode";
import { explicitAccountMismatch, pickerRequested, resolveLoginAccount } from "./utils/loginAccounts";
import SchemesModeGate from "./components/SchemesModeGate";
import OfflineSchoolBar from "./components/OfflineSchoolBar";
import InstallBanner from "./components/InstallBanner";
import AppUpdateBanner from "./components/AppUpdateBanner";

/* =========================================================
   STUDENT
========================================================= */
import StudentLayout from "./pages/Student/StudentLayout";


/* ================= NEW ================= */

/* =========================================================
   TEACHER
========================================================= */
import TeacherLayout from "./pages/teacher/TeacherLayout";
import AdminLayout from "./components/dashboard/AdminLayout";
import TrialBanner from "./components/TrialBanner";
import BillingBanner from "./components/BillingBanner"; // update 68: Doravo subscription reminders + lock
import { signOut } from "./utils/signOut";
const Landing = lazyPage(() => import("./pages/Landing"));
const FeaturePage = lazyPage(() => import("./pages/FeaturePage"));
const PlansPage = lazyPage(() => import("./pages/FeaturePage").then((m) => ({ default: m.PlansPage })));
// update 58: open a school online (public) and a new school's first-sign-in setup
const StartSchoolForm = lazyPage(() => import("./pages/StartSchool"));
const StartSchoolOrder = lazyPage(() => import("./pages/StartSchool").then((m) => ({ default: m.StartSchoolOrder })));
const SchoolSetup = lazyPage(() => import("./pages/SchoolSetup"));
const DemoDecision = lazyPage(() => import("./pages/DemoDecision")); // update 62
const Billing = lazyPage(() => import("./pages/Billing")); // update 68: Subscription & payments
/* update 90: the parent portal (kept apart from the staff/student login) and the school's side.
   update 92: parents sign in on the normal /login page (phone number + password, 1234 the first time). */
const ParentPassword = lazyPage(() => import("./pages/parent/ParentPassword"));
const ParentPortal = lazyPage(() => import("./pages/parent/ParentPortal"));
const Parents = lazyPage(() => import("./pages/Parents"));
const TeacherParentMessages = lazyPage(() => import("./pages/teacher/TeacherParentMessages"));
// update 91: student care
const Discipline = lazyPage(() => import("./pages/care/Discipline"));
const Counselling = lazyPage(() => import("./pages/care/Counselling"));
const SickBay = lazyPage(() => import("./pages/care/SickBay"));
const DutyRoster = lazyPage(() => import("./pages/DutyRoster")); // premade TOD office + roster
const TeacherDutyDashboard = lazyPage(() => import("./pages/teacher/TeacherDutyDashboard"));
const LiveEvents = lazyPage(() => import("./pages/LiveEvents")); // live event streaming (watch + nominations)
const LiveBroadcast = lazyPage(() => import("./pages/LiveBroadcast")); // broadcaster studio
const LiveWatch = lazyPage(() => import("./pages/LiveWatch")); // live/replay player (MediaSource)
// update 93: the library and stores & assets
const Library = lazyPage(() => import("./pages/library/Library"));
const Stores = lazyPage(() => import("./pages/stores/Stores"));
const IdCards = lazyPage(() => import("./pages/idcards/IdCards")); // update 95
const Visitors = lazyPage(() => import("./pages/visitors/Visitors")); // update 95
const TeacherDiscipline = lazyPage(() => import("./pages/teacher/TeacherDiscipline"));
const LibraryShelfPage = lazyPage(() => import("./pages/library/LibraryShelfPage")); // update 99

/* Check-in attendance (QR + face, RFID cards, class report with photos) — own chunks, loaded on demand. */
const AttendanceCheckin = React.lazy(() => import("./pages/AttendanceCheckin"));
const TeacherAttendanceCheckin = React.lazy(() => import("./pages/teacher/TeacherAttendanceCheckin"));
const StudentAttendance = React.lazy(() => import("./pages/Student/StudentAttendance"));


/* =========================================================
   HELPERS
========================================================= */

const getUser = () => {
  try {
    return JSON.parse(
      localStorage.getItem("user") || "{}"
    );
  } catch {
    return {};
  }
};

const getToken = () => {
  return localStorage.getItem("token");
};

const isLoggedIn = () => {
  return !!getToken();
};

/* =========================================================
   ROLES
========================================================= */

const ROLES = {
  ADMIN: "admin",
  MODULE_ADMIN: "module_admin",
  SUB_ADMIN: "sub_admin",
  SUB_ADMIN_2: "sub_admin_2",
  TEACHER: "teacher",
  STUDENT: "student",
  FINANCE: "finance",
};

/* =========================================================
   PROTECTED ROUTE
========================================================= */

const ADMIN_PORTAL_ROLES = ["admin", "sub_admin", "sub_admin_2", "module_admin"];

const ProtectedRoute = ({
  children,
  allowedRoles = [],
  page, // page key from permissions.js — only enforced for sub_admin; an array means "any one of these"
}) => {
  const user = getUser();
  const pageKeys = Array.isArray(page) ? page : page ? [page] : [];
  // Pages Doravo Finance switched off for this institution: blocked for every admin tier, even by URL.
  const { loaded: pageAccessLoaded, isAdminPageOff, isAdminPageNotInPlan } = useTenantPageAccess();

  const role = String(
    user?.role || ""
  ).toLowerCase();

  if (!isLoggedIn()) {
    return (
      <Navigate
        to="/login"
        replace
      />
    );
  }

  if (
    user?.mustChangePassword &&
    window.location.pathname !== "/force-password-change"
  ) {
    return (
      <Navigate
        to="/force-password-change"
        replace
      />
    );
  }

  if (
    user?.profileIncomplete &&
    window.location.pathname !== "/complete-profile"
  ) {
    return (
      <Navigate
        to="/complete-profile"
        replace
      />
    );
  }

  // update 62: a demo school whose free days are over: its admin only sees the page to keep it or delete it
  if (user?.demoEnded && role === "admin" && window.location.pathname !== "/demo-decision") {
    return <Navigate to="/demo-decision" replace />;
  }

  // update 58: a NEW school's admin fills in the school setup (pages/SchoolSetup.jsx) before any admin page
  if (
    user?.setupRequired &&
    role === "admin" &&
    window.location.pathname !== "/school-setup"
  ) {
    return (
      <Navigate
        to="/school-setup"
        replace
      />
    );
  }

  // Update 31: a page of another role (an old link, or Back into a page of the person signed in before)
  // opens this person's own home page instead of "Unauthorized Access". /unauthorized only when home itself is this page.
  if (
    allowedRoles.length > 0 &&
    !allowedRoles.includes(role)
  ) {
    const home = getDefaultRoute(user);
    return (
      <Navigate
        to={home && home !== window.location.pathname ? home : "/unauthorized"}
        replace
      />
    );
  }

  // An exam-only session (issued by /take-assessment/:id's own
  // username + exam-password gate, not a real portal login) is only
  // ever allowed on that one standalone exam page — never anywhere
  // else in the student portal, even though its role is "student".
  if (
    user?.examOnly &&
    window.location.pathname !== `/take-assessment/${user.examAssessmentId}`
  ) {
    return (
      <Navigate
        to={`/take-assessment/${user.examAssessmentId || ""}`}
        replace
      />
    );
  }

  if (pageKeys.length && ADMIN_PORTAL_ROLES.includes(role)) {
    if (!pageAccessLoaded) return <p role="status" style={{ padding: 24 }}>Loading…</p>; // wait for the list so a switched-off page never flashes (the hook fails open after a few seconds)
    // M6: a module the school has not licensed shows the full "Not in your plan" page; a page Finance switched off goes home.
    if (pageKeys.every((k) => isAdminPageNotInPlan(k))) return <NotInPlanPage portal="admin" pageKey={pageKeys[0]} />;
    if (pageKeys.every((k) => isAdminPageOff(k) || isAdminPageNotInPlan(k))) return <Navigate to="/dashboard" replace />;
  }

  // A sub_admin (either tier) or module_admin only gets in if this
  // page was granted at setup. "admin" is unaffected — hasPage()
  // always returns true for it.
  if (
    (role === ROLES.SUB_ADMIN || role === ROLES.SUB_ADMIN_2 || role === ROLES.MODULE_ADMIN) &&
    pageKeys.length &&
    !pageKeys.some((k) => hasPage(user, k))
  ) {
    const home = getDefaultRoute(user);
    return (
      <Navigate
        to={home && home !== window.location.pathname ? home : "/unauthorized"}
        replace
      />
    );
  }

  return children;
};

/* A premade-role section inside the teacher portal: only teachers whose
   login carries that secondary role (assigned, or TOD in a duty week)
   may open it; everyone else is sent back to the teacher home. */
const TeacherRoleRoute = ({ roleKey, children }) => {
  const user = getUser();
  const roles = Array.isArray(user?.secondaryRoles) && user.secondaryRoles.length
    ? user.secondaryRoles
    : (user?.accountRoles || []).map((r) => r.key);
  if (!roles.includes(roleKey)) return <Navigate to="/teacher" replace />;
  return children;
};

/* =========================================================
   PUBLIC ROUTE
========================================================= */

const PublicRoute = ({
  children,
}) => {
  const user = getUser();
  // Exam-only sessions don't count as "logged in" here. A regular student can also open
  // staff sign-in on a shared exam device without destroying their own session first.
  const savedExam = readExamMode();
  const loginAccount = resolveLoginAccount(window.location.search, { examMode: examModeActive(savedExam) });
  if (isLoggedIn() && !user?.examOnly && loginAccount !== "parent" && !pickerRequested(window.location.search) && !explicitAccountMismatch(window.location.search, user?.role) && !allowExamStaffSignIn({ saved: savedExam, user })) {
    if (user?.mustChangePassword) {
      return (
        <Navigate
          to="/force-password-change"
          replace
        />
      );
    }

    if (user?.profileIncomplete) {
      return (
        <Navigate
          to="/complete-profile"
          replace
        />
      );
    }

    if (user?.demoEnded && String(user?.role || "").toLowerCase() === "admin") return <Navigate to="/demo-decision" replace />; // update 62

    if (user?.setupRequired && String(user?.role || "").toLowerCase() === "admin") {
      return (
        <Navigate
          to="/school-setup"
          replace
        />
      );
    }

    return (
      <Navigate
        to={getDefaultRoute(user)}
        replace
      />
    );
  }

  return children;
};

/* =========================================================
   UNAUTHORIZED
========================================================= */

const Unauthorized = () => {
  const navigate =
    useNavigate();

  return (
    <div style={styles.unauthorized}>
      <div style={styles.unauthorizedCard}>
        <h1>403</h1>

        <h2>
          Unauthorized Access
        </h2>

        <p>
          You do not have
          permission to view
          this page.
        </p>

        {isLoggedIn() && getDefaultRoute(getUser()) !== "/unauthorized" && (
          <button
            style={{ ...styles.logoutBtn, marginRight: 10, background: "transparent", color: "inherit", border: "1px solid currentColor" }}
            onClick={() => navigate(getDefaultRoute(getUser()), { replace: true })}
          >
            My home page
          </button>
        )}

        <button
          style={styles.logoutBtn}
          onClick={() => {
            signOut(); // update 31: one sign-out for every role (utils/signOut.js)
          }}
        >
          Logout
        </button>
      </div>
    </div>
  );
};

/* =========================================================
   OLD /student/e-assessments/:id LINKS — forward to the new
   standalone /take-assessment/:id route.
========================================================= */
const TakeAssessmentRedirect = () => {
  const { id } = useParams();
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: `/take-assessment/${id}`, search, hash }} replace />;
};

/* =========================================================
   APP
========================================================= */

export default function App() {
  // Global: 5-minute inactivity logout + 24-hour absolute session
  // limit, enforced for every logged-in user across every route.
  useSessionTimeout();
  // Last-seen lists / settings shown while the server was slow: remount once when fresher data arrives.
  const freshKey = useFreshDataRemount();
  // Link audit: records page views + link clicks (Finance desk) and remembers utm/ref attribution.
  useLinkAudit();

  return (
    <>
    <NavBar />
    {/* update 51: festive greeting line + light decorations set by Finance (hidden on exam pages and in exam mode) */}
    <FestiveLayer />
    {/* update 11: the interactive guide player (ring + pointer + step bar docked at the bottom) while a guide runs */}
    <GuideHost />
    {/* update 8: offline line + "Confirm it's you" panel (in the page flow, never a popup) */}
    <OfflineStatus />
    {/* update 10: approved offline computer: working from its copy, changes waiting, clashes */}
    <OfflineSchoolBar />
    {/* "Install the Doravo app" line on phones: one "Install now" button; Android installs, iPhone/iPad shows the two Safari taps (update 10) */}
    <InstallBanner />
    {/* update 30: apps older than 1.2.0 cannot update themselves: one line asks to install the new version once */}
    <AppUpdateBanner />
    <ReauthPanel />
    <AutoTableExport />
    <TrialBanner />
    <BillingBanner />
    <BiometricPrompt />
    <PrefetchManager />
    <NavProgress />
    <Suspense fallback={<PageFallback />}>
    {/* update 10: exam mode sends students and signed-out visitors to the Take exam page (staff pass) */}
    <ExamModeGate>
    {/* update 44: the Doravo app set up from /schemes shows Teacher Docs and the marketplace only */}
    <SchemesModeGate>
    <Routes key={freshKey}>

      {/* ROOT — the marketing landing page for anyone not logged in yet.
          Logged-in users are bounced straight to their own dashboard
          (see Landing.jsx's own header comment for the reasoning). */}
      <Route
        path="/"
        element={
          // An exam-only sign-in (from /take-assessment/:id) is fenced to its
          // one exam page, so bouncing it to a dashboard just throws it
          // straight back into the exam — it could never reach the home page.
          // Show the landing page instead; the exam session stays intact, so
          // the student can still go back to their exam link and resume.
          isLoggedIn() && !getUser()?.examOnly ? (
            <Navigate
              to={getDefaultRoute(getUser())}
              replace
            />
          ) : (
            <Suspense fallback={<PrerenderedFallback />}><Landing /></Suspense>
          )
        }
      />

      {/* Public marketing pages, one per module, plus plans (prerendered for search and AI engines). */}
      <Route path="/features/:slug" element={<Suspense fallback={<PrerenderedFallback />}><FeaturePage /></Suspense>} />
      <Route path="/plans" element={<Suspense fallback={<PrerenderedFallback />}><PlansPage /></Suspense>} />
      {/* update 58: anyone opens a school online: pay the fee for the school type, the school is made at once */}
      <Route path="/start-school" element={<Suspense fallback={<PrerenderedFallback />}><StartSchoolForm /></Suspense>} />
      <Route path="/start-school/order/:token" element={<Suspense fallback={<PageFallback />}><StartSchoolOrder /></Suspense>} />

      {/* LOGIN */}
      <Route
        path="/login"
        element={
          <PublicRoute>
            <Login />
          </PublicRoute>
        }
      />

      {/* REPORT DOWNLOAD — public page, no login (like /take-assessment): a student verifies with their username +
          password, updates their profile if it was never filled in, then downloads their report form */}
      <Route path="/report-download" element={<ExamThemeScope><ReportDownload /></ExamThemeScope>} />

      {/* REPORT LINK — a student opens their report form from the link the school sent (no login) */}
      <Route path="/r/:token" element={<ReportLink />} />
      {/* TRANSCRIPT LINK — a student downloads their own transcript PDF from the link the school sent */}
      <Route path="/t/:token" element={<TranscriptLink />} />
      {/* GUARDIAN VIEW — a guardian opens the private link the school gave them (no login): progress and missed work only */}
      <Route path="/g/:school/:secret" element={<GuardianView />} />
      <Route path="/parent/login" element={<Navigate to="/login?account=parent" replace />} />
      <Route path="/parent/password" element={<ParentPassword />} />
      <Route path="/parent" element={<ParentPortal />} />
      {/* RECEIPT VERIFICATION — anyone scanning the QR on a fee receipt (no login): genuine or not + minimal details */}
      <Route path="/verify/receipt/:school/:code?" element={<VerifyReceipt />} />
      <Route path="/verify/doc/:school/:code?" element={<VerifyDocument />} />
      <Route path="/f/:school/:code" element={<PublicFeeStructure />} />
      {/* BECOME A CONTRIBUTOR — independent teachers sign up, write, submit and track earnings (own login, update 33) */}
      <Route path="/contribute" element={<ContributorPortal />} />
      {/* LIVE CLASSES FOR THE PUBLIC (update 35): catalogue, class pages, learner sign-up, M-Pesa, my classes, the live lesson (own login) */}
      <Route path="/learn" element={<LearnPortal />} />
      <Route path="/learn/my" element={<LearnPortal />} />
      <Route path="/learn/class/:id" element={<LearnPortal />} />
      <Route path="/learn/room/:id" element={<LiveRoomPage audience="public" />} />
      {/* update 40: Doravo Teacher Docs, public (own login, not the school one) */}
      <Route path="/schemes" element={<TeacherDocsPortal />} />
      <Route path="/schemes/my" element={<TeacherDocsPortal />} />
      <Route path="/schemes/terms" element={<TeacherDocsPortal />} />
      <Route path="/schemes/privacy" element={<TeacherDocsPortal />} />
      <Route path="/schemes/doc/:id" element={<TeacherDocsPortal />} />

      {/* UNAUTHORIZED */}
      <Route
        path="/unauthorized"
        element={<Unauthorized />}
      />

      {/* =====================================================
          STANDALONE EXAM ENTRY POINT — PICKER
          A student can just go to /take-assessment (no id needed),
          log in with their student account, and choose from the
          list of available assessments instead of needing a
          teacher/admin to send them a specific /take-assessment/:id
          link. Deliberately outside any ProtectedRoute — it does
          its own lightweight login gate.
      ===================================================== */}
      <Route
        path="/take-assessment"
        element={<ExamThemeScope><TakeAssessmentPicker /></ExamThemeScope>}
      />

      {/* =====================================================
          STANDALONE EXAM ENTRY POINT
          Deliberately outside /student and any ProtectedRoute —
          a student reaches this directly from a link shared by
          their teacher/admin, and logs in with just their
          username + this assessment's exam password (set in
          Admin E-Assessments). No prior /login required.
          TakeEAssessment itself shows its own login gate when
          there's no usable session yet for this assessment.
      ===================================================== */}
      <Route
        path="/take-assessment/:id"
        element={<ExamThemeScope><TakeAssessment /></ExamThemeScope>}
      />

      {/* Old exam links must work without a portal session, including when exam mode is on. */}
      <Route path="/student/e-assessments/:id" element={<TakeAssessmentRedirect />} />

      {/* FORCE PASSWORD CHANGE — any logged-in role, no allowedRoles filter */}
      <Route
        path="/force-password-change"
        element={
          isLoggedIn() ? (
            <ForcePasswordChange />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      {/* COMPLETE PROFILE — students only, shown right after their
          first forced password change (see ProtectedRoute/PublicRoute
          above and api.js's response interceptor) */}
      <Route
        path="/complete-profile"
        element={
          isLoggedIn() ? (
            <CompleteProfile />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      {/* SCHOOL SETUP (update 58) — a new school's admin, right after the forced password change.
          Outside AdminLayout: no menu until the setup is done. */}
      <Route
        path="/school-setup"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
            <Suspense fallback={<PageFallback />}><SchoolSetup /></Suspense>
          </ProtectedRoute>
        }
      />

      {/* DEMO DECISION (update 62) — a demo school's admin makes it a real school (M-Pesa) or deletes it.
          Outside AdminLayout; the only page that works once the demo's free days are over. */}
      <Route
        path="/demo-decision"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
            <Suspense fallback={<PageFallback />}><DemoDecision /></Suspense>
          </ProtectedRoute>
        }
      />

      {/* SUBSCRIPTION & PAYMENTS (update 68) — the school admin pays Doravo with M-Pesa (renewals, invoices, exam credits,
          AI-marking money, SMS bundles). Outside AdminLayout: the only page that works while the school is paused. */}
      <Route
        path="/billing"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN]}>
            <Suspense fallback={<PageFallback />}><Billing /></Suspense>
          </ProtectedRoute>
        }
      />

      {/* =====================================================
          ADMIN
      ===================================================== */}

      {/* =====================================================
          DORAVO FINANCE
          Its own role, not layered on the admin/sub-admin page-
          permission system above — see middleware/financeAuth.js
          on the backend for why "finance" is checked strictly,
          with no admin bypass.
      ===================================================== */}
      <Route
        path="/finance"
        element={
          <ProtectedRoute allowedRoles={[ROLES.FINANCE]}>
            <FinanceDashboard />
          </ProtectedRoute>
        }
      />

      {/* Every admin page below keeps the admin sidebar (components/dashboard/AdminLayout.jsx).
          A module with several pages opens the list of its pages there; each page keeps its own ProtectedRoute. */}
      <Route element={<AdminLayout />}>
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Dashboard"
          >
            <Dashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/lms/guardian"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="LMS"
          >
            <LmsErrorBoundary><GuardianLinks back="/lms" /></LmsErrorBoundary>
          </ProtectedRoute>
        }
      />

      <Route
        path="/lms/department"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="LMS"
          >
            <LmsErrorBoundary><LmsDepartment back="/lms" /></LmsErrorBoundary>
          </ProtectedRoute>
        }
      />

      <Route
        path="/lms"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="LMS"
          >
            <LmsErrorBoundary><LmsAdmin /></LmsErrorBoundary>
          </ProtectedRoute>
        }
      />

      <Route
        path="/wallet"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Wallet"
          >
            <InstitutionWallet />
          </ProtectedRoute>
        }
      />

      <Route
        path="/e-assessments"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="E-Assessments"
          >
            <ExamThemeScope><AdminEAssessments /></ExamThemeScope>
          </ProtectedRoute>
        }
      />

      {/* Main Examinations (§3 of the Main Examination spec) — a
          sub-section of E-Assessments in the nav ("Dashboard →
          E-Assessments → Main Examinations"), so it reuses the same
          "E-Assessments" page permission rather than introducing a new
          grantable page key, matching backend/routes/mainExams.js. */}
      {/* update 85: joint exams — teachers set one main exam together; same "E-Assessments" page key as Main examinations. */}
      <Route
        path="/joint-exams"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]} page="E-Assessments">
            <JointExamsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/main-exams"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="E-Assessments"
          >
            <ExamThemeScope><MainExaminations /></ExamThemeScope>
          </ProtectedRoute>
        }
      />

      <Route
        path="/main-exams/:id"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="E-Assessments"
          >
            <ExamThemeScope><MainExaminationDashboard /></ExamThemeScope>
          </ProtectedRoute>
        }
      />

      <Route
        path="/students"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Students"
          >
            <Students />
          </ProtectedRoute>
        }
      />

      
      <Route
        path="/Marks"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Marks"
          >
            <MarksEntry />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teachers"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Teachers"
          >
            <Teachers />
          </ProtectedRoute>
        }
      />

      <Route
        path="/Users"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Users"
          >
            <Users />
          </ProtectedRoute>
        }
      />

      <Route
        path="/password-reset"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Password Reset"
          >
            <AdminPasswordReset />
          </ProtectedRoute>
        }
      />

      <Route
        path="/profile-change-requests"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Profile Change Requests"
          >
            <ProfileChangeRequests />
          </ProtectedRoute>
        }
      />

      <Route
        path="/reports"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Reports"
          >
            <Reports />
          </ProtectedRoute>
        }
      />

      {/* Update 19: register of issued documents (search, check, revoke). The API is admin only. */}
      <Route
        path="/issued-documents"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN]} page="Reports">
            <IssuedDocuments />
          </ProtectedRoute>
        }
      />

      {/* Learner progress report across every examination (with comparison); CBE competencies + values; CBET mark sheet. */}
      <Route
        path="/progress-reports"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]} page="Reports">
            <ProgressReports />
          </ProtectedRoute>
        }
      />
      <Route
        path="/competencies"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]} page="Reports">
            <CompetencyRatings />
          </ProtectedRoute>
        }
      />
      <Route
        path="/cbet-marks"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]} page="Reports">
            <CbetMarkSheet />
          </ProtectedRoute>
        }
      />

      {/* Report centre: every downloadable report; each card checks its own page, so any page that owns reports opens it. */}
      <Route
        path="/report-centre"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page={["Reports", "E-Assessments", "Students", "Teachers", "Fees", "AttendanceReport", "Gate", "Leave-out", "Meals", "Graduation", "Student Council"]}
          >
            <ReportCentre />
          </ProtectedRoute>
        }
      />
 <Route
        path="/graduation"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Graduation"
          >
            <Graduation />
          </ProtectedRoute>
        }
      />
      <Route
        path="/ranks"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page={["Teachers", "Students"]}
          >
            <Ranks />
          </ProtectedRoute>
        }
      />
      <Route
        path="/teaching-assignments"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Teachers"
          >
            <TeachingAssignments />
          </ProtectedRoute>
        }
      />
       <Route
        path="/registration"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Registration"
          >
            <RegistrationPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admissions"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Registration"
          >
            <Admissions />
          </ProtectedRoute>
        }
      />
       
      
       <Route
        path="/fees"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Fees"
          >
            <Fees />
          </ProtectedRoute>
        }
      />
      <Route
        path="/practicum"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Practicum"
          >
            <Practicum />
          </ProtectedRoute>
        }
      />
      {/* Professional documents (update 27, Core): review queue, submission report, curriculum library, settings. */}
      <Route
        path="/professional-documents"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]} page="Professional Documents">
            <ProfessionalDocuments />
          </ProtectedRoute>
        }
      />
      {/* Contributors marketplace (update 33): browse, buy with M-Pesa, library, put into E-Assessments / question bank. */}
      <Route
        path="/marketplace"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]} page="Marketplace">
            <Marketplace />
          </ProtectedRoute>
        }
      />
      {/* Live Classes (module "live", update 35): the office overview + the live lesson for any signed-in school user. */}
      <Route
        path="/live"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]} page="Live Classes">
            <AdminLive />
          </ProtectedRoute>
        }
      />
      <Route
        path="/live/room/:id"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2, ROLES.TEACHER, ROLES.STUDENT]}>
            <LiveRoomPage audience="school" />
          </ProtectedRoute>
        }
      />
      {/* Timetabling (module "timetable"): class timetable generator, course bulletin, paper exam timetable. */}
      <Route
        path="/timetable"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]} page="Timetable">
            <TimetableGenerator />
          </ProtectedRoute>
        }
      />
      <Route
        path="/course-bulletin"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]} page="Timetable">
            <CourseBulletin />
          </ProtectedRoute>
        }
      />
      <Route
        path="/exam-timetable"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]} page="Timetable">
            <ExamTimetable />
          </ProtectedRoute>
        }
      />
      {/* Curriculum setup: the choices each school makes inside its institution type. */}
      <Route
        path="/curriculum-setup"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]} page="School Settings">
            <CurriculumSetup />
          </ProtectedRoute>
        }
      />
      <Route
        path="/leave-out"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Leave-out"
          >
            <LeaveOut />
          </ProtectedRoute>
        }
      />
      <Route
        path="/portal-pages"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN]}>
            <PortalPages />
          </ProtectedRoute>
        }
      />
       <Route
        path="/meals"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Meals"
          >
            <Meals />
          </ProtectedRoute>
        }
      />
       <Route
        path="/attendance-report"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="AttendanceReport"
          >
            <AttendanceReport />
          </ProtectedRoute>
        }
      />
      <Route
        path="/invigilation"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Invigilator"
          >
            <Invigilation />
          </ProtectedRoute>
        }
      />
      {/* Update 10, Offline mode: every office account may open it to enter this computer's key; the Computers
          and Clashes tabs are for admins (the API checks too). */}
      <Route
        path="/offline-school"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}>
            <OfflineSchool />
          </ProtectedRoute>
        }
      />
      {/* Update 11, Guides: interactive walk-throughs of the user manual; every admin-portal account. */}
      <Route
        path="/guides"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}>
            <Guides />
          </ProtectedRoute>
        }
      />
      {/* Exam room: every staff account may open it; the API shows only the rooms the person invigilates. */}
      <Route
        path="/exam-room"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}>
            <ExamRoom />
          </ProtectedRoute>
        }
      />
      <Route
        path="/attendance-checkin"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="AttendanceReport"
          >
            <AttendanceCheckin />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin-e-assessments"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="E-Assessments"
          >
            <ExamThemeScope><AdminEAssessments /></ExamThemeScope>
          </ProtectedRoute>
        }
      />

      {/* Admin/sub-admin version of the teacher's "Add Questions" screen —
          same component, same API calls (the backend already lets
          admin/sub_admin manage questions on ANY assessment, see
          canManageAssessmentQuestions in eAssessment.controller.js), just
          reached by an admin picking an assessment from AdminEAssessments
          instead of a teacher picking one from their own list. */}
      <Route
        path="/admin-e-assessments/:id/questions"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="E-Assessments"
          >
            <ExamThemeScope><AddQuestions /></ExamThemeScope>
          </ProtectedRoute>
        }
      />

      <Route
        path="/notifications"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Notifications"
          >
            <AdminNotifications />
          </ProtectedRoute>
        }
      />

      <Route
        path="/student-council"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Student Council"
          >
            <StudentCouncil />
          </ProtectedRoute>
        }
      />

      <Route
        path="/discipline"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Discipline"
          >
            <Discipline />
          </ProtectedRoute>
        }
      />

      <Route
        path="/counselling"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Counselling"
          >
            <Counselling />
          </ProtectedRoute>
        }
      />

      <Route
        path="/sick-bay"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Sick bay"
          >
            <SickBay />
          </ProtectedRoute>
        }
      />
      <Route
        path="/duty-roster"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Duty Roster"
          >
            <DutyRoster />
          </ProtectedRoute>
        }
      />
      <Route
        path="/live-events"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Live Events"
          >
            <LiveEvents />
          </ProtectedRoute>
        }
      />
      <Route
        path="/live-events/broadcast"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Live Events"
          >
            <LiveBroadcast />
          </ProtectedRoute>
        }
      />
      <Route
        path="/live-events/watch/:id"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Live Events"
          >
            <LiveWatch />
          </ProtectedRoute>
        }
      />

      <Route
        path="/library"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Library"
          >
            <Library />
          </ProtectedRoute>
        }
      />

      <Route
        path="/stores"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Stores"
          >
            <Stores />
          </ProtectedRoute>
        }
      />

      {/* update 95: ID cards and the visitor book (each its own licensed module) */}
      <Route
        path="/id-cards"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="ID Cards"
          >
            <IdCards />
          </ProtectedRoute>
        }
      />

      <Route
        path="/visitors"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Visitors"
          >
            <Visitors />
          </ProtectedRoute>
        }
      />

      <Route
        path="/parents"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Parents"
          >
            <Parents />
          </ProtectedRoute>
        }
      />

      <Route
        path="/gate"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Gate"
          >
            <GatePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/kitchen"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Kitchen"
          >
            <KitchenPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/website"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Website"
          >
            <Website />
          </ProtectedRoute>
        }
      />

      <Route
        path="/profile"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}>
            <AccountSecurity />
          </ProtectedRoute>
        }
      />

      <Route
        path="/school-settings"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="School Settings"
          >
            <SchoolSettings />
          </ProtectedRoute>
        }
      />

      {/* Admin-only (never gated by page="Notifications" — a sub_admin
          granted the broadcast page still shouldn't be able to see/edit
          the SMTP/Africa's Talking/Twilio API credentials this page manages). */}
      <Route
        path="/notification-settings"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN]}>
            <AdminNotificationSettings />
          </ProtectedRoute>
        }
      />
      </Route>
     

      {/* =====================================================
          TEACHER
      ===================================================== */}

      <Route
        path="/teacher"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.TEACHER]}
          >
            <TeacherLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<TeacherDashboard />} />

        <Route
          path="dashboard"
          element={<TeacherDashboard />}
        />

        <Route
          path="students"
          element={<TeacherStudents />}
        />

        <Route
          path="courses"
          element={<LmsErrorBoundary><TeacherCourses /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/lessons"
          element={<LmsErrorBoundary><CourseLessons /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/marking"
          element={<LmsErrorBoundary><TeacherMarking /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/rubrics"
          element={<LmsErrorBoundary><CourseRubrics /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/gradebook"
          element={<LmsErrorBoundary><CourseGradebook /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/quizzes"
          element={<LmsErrorBoundary><CourseQuizzes /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/questions"
          element={<LmsErrorBoundary><CourseQuestions /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/quizzes/:quizId/attempts"
          element={<LmsErrorBoundary><CourseQuizAttempts /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/quizzes/:quizId/results"
          element={<LmsErrorBoundary><CourseQuizResults /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/certificates"
          element={<LmsErrorBoundary><CourseCertificates /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/announcements"
          element={<LmsErrorBoundary><CourseAnnouncements /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/help"
          element={<LmsErrorBoundary><CourseHelp /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/discussions"
          element={<LmsErrorBoundary><CourseDiscussions /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/groups"
          element={<LmsErrorBoundary><CourseGroups /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/paths"
          element={<LmsErrorBoundary><CoursePaths /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/outcomes"
          element={<LmsErrorBoundary><CourseCompetency /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/assignments"
          element={<LmsErrorBoundary><CourseAssignments /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/peer-review"
          element={<LmsErrorBoundary><CoursePeerReview /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/enrolments"
          element={<LmsErrorBoundary><CourseEnrolments /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/reports"
          element={<LmsErrorBoundary><CourseReports /></LmsErrorBoundary>}
        />

        <Route
          path="department"
          element={<LmsErrorBoundary><LmsDepartment /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/attention"
          element={<LmsErrorBoundary><CourseAttention /></LmsErrorBoundary>}
        />

        <Route
          path="reports"
          element={<TeacherReports />}
        />

        <Route path="competencies" element={<CompetencyRatings />} />
        <Route path="cbet-marks" element={<CbetMarkSheet />} />

        <Route
          path="profile"
          element={<TeacherProfile />}
        />

        {/* update 11: interactive guides */}
        <Route path="guides" element={<Guides />} />

        <Route
          path="notifications"
          element={<TeacherNotifications />}
        />

        {/* update 90: messages parents send to the class teacher */}
        <Route path="parent-messages" element={<TeacherParentMessages />} />
        <Route path="discipline" element={<TeacherDiscipline />} />
        {/* update 99: the library's free digital shelf */}
        <Route path="library" element={<LibraryShelfPage audience="teacher" />} />
        {/* premade roles held on this teacher login (assigned roles + TOD duty week) */}
        <Route path="duty" element={<TeacherRoleRoute roleKey="tod"><TeacherDutyDashboard /></TeacherRoleRoute>} />
        <Route path="sick-bay" element={<TeacherRoleRoute roleKey="nurse"><SickBay /></TeacherRoleRoute>} />
        <Route path="counselling" element={<TeacherRoleRoute roleKey="counselling"><Counselling /></TeacherRoleRoute>} />
        <Route path="gate" element={<TeacherRoleRoute roleKey="gate"><GatePage /></TeacherRoleRoute>} />
        <Route path="kitchen" element={<TeacherRoleRoute roleKey="kitchen"><KitchenPage /></TeacherRoleRoute>} />
        <Route path="duty-office" element={<TeacherRoleRoute roleKey="tod_office"><DutyRoster /></TeacherRoleRoute>} />
        <Route path="stores" element={<TeacherRoleRoute roleKey="storekeeper"><Stores /></TeacherRoleRoute>} />
        {/* live events: every teacher can watch; broadcasting needs the Broadcaster role/nomination (checked in-page) */}
        <Route path="live-events" element={<LiveEvents />} />
        <Route path="live-events/broadcast" element={<LiveBroadcast />} />
        <Route path="live-events/watch/:id" element={<LiveWatch />} />

        <Route
          path="marks"
          element={<TeacherPaperMarks />}
        />

        <Route
          path="assessments"
          element={<ExamThemeScope><TeacherAssessments /></ExamThemeScope>}
        />

        <Route
          path="attendance"
          element={<TeacherAttendance />}
        />

        <Route
          path="attendance-report"
          element={<AttendanceReport />}
        />

        <Route
          path="attendance-checkin"
          element={<TeacherAttendanceCheckin />}
        />

        <Route
          path="e-assessments"
          element={<ExamThemeScope><TeacherEAssessments /></ExamThemeScope>}
        />

        <Route
          path="e-assessments/:id/questions"
          element={<ExamThemeScope><AddQuestions /></ExamThemeScope>}
        />

        <Route
          path="e-assessments/:id/submissions"
          element={<ExamThemeScope><TeacherSubmissions /></ExamThemeScope>}
        />

        <Route
          path="e-assessments/marking/:id"
          element={<ExamThemeScope><Marking /></ExamThemeScope>}
        />

        <Route
          path="practicum"
          element={<TeacherPracticum />}
        />
        <Route path="timetable" element={<TeacherTimetable />} />
        <Route path="professional-documents" element={<TeacherProfDocs />} />
        <Route path="marketplace" element={<TeacherMarketplace />} />
        <Route path="live" element={<TeacherLive />} />
        <Route
          path="marking-leaderboard"
          element={<ExamThemeScope><TeacherMarkingLeaderboard /></ExamThemeScope>}
        />
        <Route path="exam-room" element={<ExamRoom />} />
        <Route path="joint-exams" element={<JointExamsPage />} />
        <Route
  path="/teacher/e-assessments/:id/all-questions-marking"
  element={<ExamThemeScope><AllQuestionsMarking /></ExamThemeScope>}
/>
      </Route>

      {/* =====================================================
          STUDENTvgf
      ===================================================== */}

      <Route
        path="/student"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.STUDENT]}
          >
            <StudentLayout />
          </ProtectedRoute>
        }
      >
        <Route
          index
          element={<StudentDashboard />}
        />

        <Route
          path="dashboard"
          element={<StudentDashboard />}
        />

        <Route
          path="marks"
          element={<StudentMarks />}
        />

        <Route
          path="learning"
          element={<LmsErrorBoundary><StudentLearning /></LmsErrorBoundary>}
        />

        <Route
          path="planner"
          element={<LmsErrorBoundary><StudentPlanner /></LmsErrorBoundary>}
        />

        <Route
          path="announcements"
          element={<LmsErrorBoundary><StudentAnnouncements /></LmsErrorBoundary>}
        />

        <Route
          path="courses"
          element={<LmsErrorBoundary><StudentCourses /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/learn"
          element={<LmsErrorBoundary><CoursePlayer /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/paths"
          element={<LmsErrorBoundary><StudentPaths /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/outcomes"
          element={<LmsErrorBoundary><StudentCompetency /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/assignments"
          element={<LmsErrorBoundary><StudentAssignmentList /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/assignments/:assignmentId"
          element={<LmsErrorBoundary><StudentAssignment /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/quizzes"
          element={<LmsErrorBoundary><StudentQuizList /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/discussions"
          element={<LmsErrorBoundary><StudentDiscussions /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/help"
          element={<LmsErrorBoundary><StudentHelp /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/peer-review"
          element={<LmsErrorBoundary><StudentPeerReview /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/offline"
          element={<LmsErrorBoundary><OfflinePacks /></LmsErrorBoundary>}
        />

        <Route
          path="courses/:courseId/quizzes/:quizId"
          element={<LmsErrorBoundary><StudentQuiz /></LmsErrorBoundary>}
        />

        <Route
          path="profile"
          element={<StudentProfile />}
        />
        {/* update 11: interactive guides */}
        <Route path="guides" element={<Guides />} />
        {/* The student menu's "Settings" link had no page and fell through to the public landing page.
            Password, fingerprint/face sign-in and photo all live on the Profile page. */}
        <Route path="settings" element={<Navigate to="/student/profile" replace />} />

        <Route
          path="report"
          element={<StudentReport />}
        />

        <Route
          path="notifications"
          element={<StudentNotifications />}
        />

        {/* update 35: Live Classes (module "live") */}
        <Route path="live" element={<StudentLive />} />
        {/* update 99: the library's free digital shelf */}
        <Route path="library" element={<LibraryShelfPage audience="student" />} />

        <Route
          path="fees"
          element={<StudentFees />}
        />

        {/* Check in (QR + face) and own history. The classroom QR links here: keep this path. */}
        <Route
          path="attendance"
          element={<StudentAttendance />}
        />

        {/* The student menu used to point here, but no page existed. */}
        <Route
          path="attendance-report"
          element={<Navigate to="/student/attendance" replace />}
        />

        <Route
          path="leave"
          element={<StudentLeaveOut />}
        />

        <Route
          path="meals"
          element={<StudentMealCard />}
        />

        <Route
          path="council"
          element={<StudentCouncilPortal />}
        />

        {/* ================= FIXED E-ASSESSMENTS ================= */}

        {/* LIST OF AVAILABLE EXAMS */}
        <Route
          path="e-assessments"
          element={<ExamThemeScope><StudentEAssessments /></ExamThemeScope>}
        />

        {/* The old exam link is a public alias above; marked papers still require a portal session. */}
        {/* MARKED PAPER — a student's own graded paper, only ever
            populated once the submission's marks are released (see
            getStudentResult / StudentMarkedPaper.jsx). Requires a full
            portal session (this whole /student tree is wrapped in
            ProtectedRoute above), unlike the exam-taking flow. */}
        <Route
          path="e-assessments/:id/result"
          element={<ExamThemeScope><StudentMarkedPaper /></ExamThemeScope>}
        />

        {/* RESULTS SUMMARY — the "Results Summary" sidebar item already
            existed in StudentLayout's NAV_GROUPS (and so already showed
            up in the admin Portal Pages toggle, which reads that same
            registry) but had no route/component behind it. This rounds
            up every released result and links each into the marked-paper
            breakdown above. */}
        <Route
          path="results"
          element={<StudentResults />}
        />

        {/* CLASS TIMETABLE — the "Class Timetable" sidebar item already
            existed in StudentLayout's NAV_GROUPS (linking to
            /student/timetable) but had no route/component behind it,
            so it 404'd. Backed by the existing GET /student/main-exams/
            :mainExamId/timetable (item 3 in NOT_DONE.md). */}
        <Route
          path="timetable"
          element={<ExamThemeScope><StudentMainExamTimetable /></ExamThemeScope>}
        />
        <Route path="my-timetable" element={<StudentTimetable />} />
        <Route path="course-registration" element={<CourseRegistration />} />
        {/* live events: students watch; nominated broadcasters get the studio */}
        <Route path="live-events" element={<LiveEvents />} />
        <Route path="live-events/broadcast" element={<LiveBroadcast />} />
        <Route path="live-events/watch/:id" element={<LiveWatch />} />
      </Route>

      {/* =====================================================
          FALLBACK
      ===================================================== */}

      <Route
        path="*"
        element={
          <Navigate
            to="/"
            replace
          />
        }
      />
    </Routes>
    </SchemesModeGate>
    </ExamModeGate>
    </Suspense>
    </>
  );
}

/* =========================================================
   STYLES
========================================================= */

const styles = {
  unauthorized: {
    minHeight: "100vh",
    background:
      "linear-gradient(135deg,#020617,#111827,#1e1b4b)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },

  unauthorizedCard: {
    background:
      "rgba(255,255,255,0.06)",
    padding: 40,
    borderRadius: 24,
    textAlign: "center",
    color: "#fff",
    width: 420,
    maxWidth: "100%",
    border:
      "1px solid rgba(255,255,255,0.08)",
    backdropFilter:
      "blur(12px)",
  },

  logoutBtn: {
    marginTop: 20,
    padding:
      "14px 24px",
    border: "none",
    borderRadius: 14,
    background:
      "linear-gradient(135deg,#dc2626,#ef4444)",
    color: "#fff",
    fontWeight: 700,
    cursor: "pointer",
  },
};