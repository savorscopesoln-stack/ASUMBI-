import React from "react";
import {
  Routes,
  Route,
  Navigate,
  useNavigate,
  useParams,
} from "react-router-dom";
import { getDefaultRoute, hasPage } from "./permissions";
import useSessionTimeout from "./hooks/useSessionTimeout";

/* =========================================================
   ADMIN PAGES
========================================================= */
import Dashboard from "./pages/Dashboard";
import InstitutionWallet from "./pages/InstitutionWallet";
import useTenantPageAccess from "./hooks/useTenantPageAccess";
import LmsErrorBoundary from "./components/LmsErrorBoundary";
import NavBar from "./components/NavBar";
import AutoTableExport from "./components/AutoTableExport";
import LmsAdmin from "./pages/LmsAdmin";
import TeacherCourses from "./pages/lms/TeacherCourses";
import TeacherMarking from "./pages/lms/TeacherMarking";
import CourseRubrics from "./pages/lms/CourseRubrics";
import CourseGradebook from "./pages/lms/CourseGradebook";
import CourseQuizzes from "./pages/lms/CourseQuizzes";
import CourseQuestions from "./pages/lms/CourseQuestions";
import CourseQuizAttempts from "./pages/lms/CourseQuizAttempts";
import CourseQuizResults from "./pages/lms/CourseQuizResults";
import CourseCertificates from "./pages/lms/CourseCertificates";
import CourseAnnouncements from "./pages/lms/CourseAnnouncements";
import CourseHelp from "./pages/lms/CourseHelp";
import StudentHelp from "./pages/lms/StudentHelp";
import CourseReports from "./pages/lms/CourseReports";
import CourseAttention from "./pages/lms/CourseAttention";
import LmsDepartment from "./pages/lms/LmsDepartment";
import CourseEnrolments from "./pages/lms/CourseEnrolments";
import StudentCourses from "./pages/lms/StudentCourses";
import StudentLearning from "./pages/lms/StudentLearning";
import StudentPlanner from "./pages/lms/StudentPlanner";
import StudentPaths from "./pages/lms/StudentPaths";
import CoursePaths from "./pages/lms/CoursePaths";
import StudentCompetency from "./pages/lms/StudentCompetency";
import CourseCompetency from "./pages/lms/CourseCompetency";
import StudentAnnouncements from "./pages/lms/StudentAnnouncements";
import StudentDiscussions from "./pages/lms/StudentDiscussions";
import StudentPeerReview from "./pages/lms/StudentPeerReview";
import CourseDiscussions from "./pages/lms/CourseDiscussions";
import CourseGroups from "./pages/lms/CourseGroups";
import CourseAssignments from "./pages/lms/CourseAssignments";
import CoursePeerReview from "./pages/lms/CoursePeerReview";
import CourseLessons from "./pages/lms/CourseLessons";
import CoursePlayer from "./pages/lms/CoursePlayer";
import StudentAssignment, { StudentAssignmentList } from "./pages/lms/StudentAssignments";
import StudentQuiz, { StudentQuizList } from "./pages/lms/StudentQuizzes";
import OfflinePacks from "./pages/lms/OfflinePacks";
import FinanceDashboard from "./pages/finance/FinanceDashboard";
import Students from "./pages/Students";
import Teachers from "./pages/Teachers";
import Users from "./pages/Users";
import AdminPasswordReset from "./pages/AdminPasswordReset";
import ProfileChangeRequests from "./pages/ProfileChangeRequests";
import Reports from "./pages/reports";
import Graduation from "./pages/Graduation";
import RegistrationPage from "./pages/RegistrationPage";

import MarksEntry from "./pages/teacher/MarksEntry";
import LeaveOut from "./pages/LeaveOut";
import PortalPages from "./pages/PortalPages";
import Practicum from "./pages/Practicum";
import Meals from "./pages/Meals";
import AttendanceReport from "./pages/AttendanceReport";
import { ExamThemeScope } from "./context/ThemeContext";
import AdminEAssessments from "./pages/AdminEAssessments";
import MainExaminations from "./pages/MainExaminations";
import MainExaminationDashboard from "./pages/MainExaminationDashboard";
import AdminNotifications from "./pages/AdminNotifications";
import AdminNotificationSettings from "./pages/AdminNotificationSettings";
import StudentCouncil from "./pages/StudentCouncil";
import GatePage from "./pages/GatePage";
import KitchenPage from "./pages/KitchenPage";
import Website from "./pages/Website";
import SchoolSettings from "./pages/SchoolSettings";

/* =========================================================
   AUTH
========================================================= */
import Login from "./pages/Login";
import Landing from "./pages/Landing";
import ForcePasswordChange from "./pages/ForcePasswordChange";
import AccountSecurity from "./pages/AccountSecurity";
import BiometricPrompt from "./components/BiometricPrompt";
import CompleteProfile from "./pages/CompleteProfile";

/* =========================================================
   STUDENT
========================================================= */
import StudentLeaveOut from "./pages/Student/StudentLeaveOut";
import StudentLayout from "./pages/Student/StudentLayout";
import StudentDashboard from "./pages/Student/StudentDashboard";
import StudentMarks from "./pages/Student/StudentMarks";
import StudentProfile from "./pages/Student/StudentProfile";
import StudentReport from "./pages/Student/StudentReport";
import ReportLink from "./pages/ReportLink";
import ReportDownload from "./pages/ReportDownload";
import GuardianView from "./pages/lms/GuardianView";
import GuardianLinks from "./pages/lms/GuardianLinks";
import TranscriptLink from "./pages/TranscriptLink";
import StudentMainExamTimetable from "./pages/Student/StudentMainExamTimetable";
import StudentNotifications from "./pages/Student/StudentNotifications";
import StudentMealCard from "./pages/Student/StudentMealCard";
import StudentCouncilPortal from "./pages/Student/StudentCouncil";
import TakeAssessment from "./pages/Student/TakeEAssessment";
import TakeAssessmentPicker from "./pages/Student/TakeAssessmentPicker";


/* ================= NEW ================= */
import StudentEAssessments from "./pages/Student/StudentEAssessments";
import StudentMarkedPaper from "./pages/Student/StudentMarkedPaper";
import StudentResults from "./pages/Student/StudentResults";

/* =========================================================
   TEACHER
========================================================= */
import TeacherLayout from "./pages/teacher/TeacherLayout";
import TeacherDashboard from "./pages/teacher/TeacherDashboard";
import TeacherReports from "./pages/teacher/TeacherReports";
import TeacherStudents from "./pages/teacher/TeacherStudents";
import TeacherProfile from "./pages/teacher/TeacherProfile";
import TeacherNotifications from "./pages/teacher/TeacherNotifications";
import TeacherAssessments from "./pages/teacher/Teacherassessments";
import TeacherAttendance from "./pages/teacher/Teacherattendance";
import TeacherEAssessments from "./pages/teacher/TeacherEAssessments";
import AddQuestions from "./pages/teacher/AddQuestions";
import TeacherSubmissions from "./pages/teacher/TeacherSubmissions";
import Marking from "./pages/teacher/Marking";
import AllQuestionsMarking from "./pages/teacher/AllQuestionsMarking";
import TeacherPracticum from "./pages/teacher/TeacherPracticum";
import TeacherMarkingLeaderboard from "./pages/teacher/TeacherMarkingLeaderboard";
import TrialBanner from "./components/TrialBanner";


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
  page, // page key from permissions.js — only enforced for sub_admin
}) => {
  const user = getUser();
  // Pages Doravo Finance switched off for this institution: blocked for every admin tier, even by URL.
  const { loaded: pageAccessLoaded, isAdminPageOff } = useTenantPageAccess();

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

  if (
    allowedRoles.length > 0 &&
    !allowedRoles.includes(role)
  ) {
    return (
      <Navigate
        to="/unauthorized"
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

  if (page && ADMIN_PORTAL_ROLES.includes(role)) {
    if (!pageAccessLoaded) return <p role="status" style={{ padding: 24 }}>Loading…</p>; // wait for the list so a switched-off page never flashes (the hook fails open after a few seconds)
    if (isAdminPageOff(page)) return <Navigate to="/dashboard" replace />;
  }

  // A sub_admin (either tier) or module_admin only gets in if this
  // page was granted at setup. "admin" is unaffected — hasPage()
  // always returns true for it.
  if (
    (role === ROLES.SUB_ADMIN || role === ROLES.SUB_ADMIN_2 || role === ROLES.MODULE_ADMIN) &&
    page &&
    !hasPage(user, page)
  ) {
    return (
      <Navigate
        to="/unauthorized"
        replace
      />
    );
  }

  return children;
};

/* =========================================================
   PUBLIC ROUTE
========================================================= */

const PublicRoute = ({
  children,
}) => {
  // Exam-only sessions don't count as "logged in" here — see the "/" route.
  if (isLoggedIn() && !getUser()?.examOnly) {
    const user = getUser();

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

        <button
          style={styles.logoutBtn}
          onClick={() => {
            localStorage.clear();

            navigate("/login");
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
  return <Navigate to={`/take-assessment/${id}`} replace />;
};

/* =========================================================
   APP
========================================================= */

export default function App() {
  // Global: 5-minute inactivity logout + 24-hour absolute session
  // limit, enforced for every logged-in user across every route.
  useSessionTimeout();

  return (
    <>
    <NavBar />
    <AutoTableExport />
    <TrialBanner />
    <BiometricPrompt />
    <Routes>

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
            <Landing />
          )
        }
      />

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

      {/* =====================================================
          ADMIN
      ===================================================== */}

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
        path="/practicum"
        element={
          <ProtectedRoute
            allowedRoles={[ROLES.ADMIN, ROLES.MODULE_ADMIN, ROLES.SUB_ADMIN, ROLES.SUB_ADMIN_2]}
            page="Practicum"
          >
            <Practicum />
          </ProtectedRoute>
        }
      /> <Route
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

        <Route
          path="profile"
          element={<TeacherProfile />}
        />

        <Route
          path="notifications"
          element={<TeacherNotifications />}
        />

        <Route
          path="marks"
          element={<MarksEntry />}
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
        <Route
          path="marking-leaderboard"
          element={<ExamThemeScope><TeacherMarkingLeaderboard /></ExamThemeScope>}
        />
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

        <Route
          path="report"
          element={<StudentReport />}
        />

        <Route
          path="notifications"
          element={<StudentNotifications />}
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

        {/* TAKE EXAM — moved to the standalone /take-assessment/:id
            route (outside this ProtectedRoute) so it can be reached
            without a portal login. This old path just forwards there
            so any existing links/bookmarks keep working. */}
        <Route
          path="e-assessments/:id"
          element={<TakeAssessmentRedirect />}
        />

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