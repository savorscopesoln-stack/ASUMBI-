import React, { Suspense, useEffect, useState } from "react";
import API from "../../api";
import { useTheme } from "../../context/ThemeContext";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import PageFallback from "../../components/PageFallback";
import { usePortalPageAccess } from "../../hooks/usePortalPageAccess";
import {
  LayoutDashboard, UserRound, Bell, BarChart3, FileText, MonitorCheck,
  PenSquare, CalendarCheck, GraduationCap, ClipboardCheck, Wrench, Trophy, BookOpen, ScanLine, DoorOpen, NotebookPen, ShoppingBag, Radio, MessagesSquare, HeartPulse, Library as LibraryIcon,
  ShieldCheck, CalendarClock, Utensils, Package,
} from "lucide-react";
import useLmsLicence from "../../hooks/useLmsLicence";
import NotInPlanPage from "../../components/NotInPlanPage";
import { visibleHubs } from "../../moduleHubs";
import useInstitutionProfile from "../../hooks/useInstitutionProfile";
import { profileAllowsTab } from "../../utils/institutionProfile";
import useHubShell from "../../hooks/useHubShell";
import useUnreadNotifications from "../../hooks/useUnreadNotifications";
import { AppShell } from "../../components/dashboard/DashboardKit";
import { signOut } from "../../utils/signOut";
import useShellContext from "../../hooks/useShellContext";
import usePaperMarksStatus from "../../hooks/usePaperMarksStatus";

// Exported: the admin Portal Pages screen reads this same registry,
// so a page added here becomes controllable there automatically.
export const NAV_GROUPS = [
  {
    label: "Core Portal",
    items: [
      { name: "Dashboard",     path: "/teacher/dashboard",     Icon: LayoutDashboard },
      { name: "Notifications", path: "/teacher/notifications", Icon: Bell, badgeKey: "notifications" },
      { name: "Profile",       path: "/teacher/profile",       Icon: UserRound },
    ],
  },
  {
    label: "Academics",
    items: [
      // update 70: shown only while the office asks this teacher for paper-exam marks (usePaperMarksStatus)
      { name: "Marks Entry",   path: "/teacher/marks",         Icon: PenSquare },
      // lms: true → shown only when the school has the LMS licence.
      { name: "Courses",       path: "/teacher/courses",       Icon: BookOpen, lms: true },
      { name: "Assessments",   path: "/teacher/assessments",   Icon: ClipboardCheck },
      { name: "E-Assessments", path: "/teacher/e-assessments", Icon: MonitorCheck },
      { name: "Practicum",     path: "/teacher/practicum",     Icon: Wrench },
      { name: "Marking Board", path: "/teacher/marking-leaderboard", Icon: Trophy },
      { name: "Exam Room",     path: "/teacher/exam-room",     Icon: DoorOpen },
      { name: "Live Classes",  path: "/teacher/live",          Icon: Radio },
      { name: "Library",       path: "/teacher/library",       Icon: LibraryIcon }, // update 99: free resources
    ],
  },
  {
    label: "Classes & Reports",
    items: [
      { name: "Class Register",     path: "/teacher/attendance",        Icon: CalendarCheck },
      { name: "Attendance Report",  path: "/teacher/attendance-report", Icon: FileText },
      { name: "Check-in",           path: "/teacher/attendance-checkin", Icon: ScanLine },
      { name: "Students",           path: "/teacher/students",          Icon: GraduationCap },
      { name: "Messages from parents", path: "/teacher/parent-messages", Icon: MessagesSquare }, // update 90
      { name: "Discipline",         path: "/teacher/discipline",        Icon: HeartPulse }, // update 91: class teacher's own class
      { name: "Reports",            path: "/teacher/reports",           Icon: BarChart3 },
      { name: "Competencies & Values", path: "/teacher/competencies",    Icon: ClipboardCheck },
      { name: "CBET Mark Sheet",    path: "/teacher/cbet-marks",        Icon: PenSquare },
      { name: "My Timetable",       path: "/teacher/timetable",         Icon: CalendarCheck },
      { name: "Professional Documents", path: "/teacher/professional-documents", Icon: NotebookPen },
      { name: "Marketplace", path: "/teacher/marketplace", Icon: ShoppingBag },
    ],
  },
];

/* Sections from premade roles held on this teacher login (assigned roles
   plus the TOD role during a duty week). Shown as an "Added roles" group. */
export const ROLE_SECTIONS = {
  tod: { label: "Teacher on Duty", path: "/teacher/duty", Icon: ShieldCheck },
  tod_office: { label: "Duty Office", path: "/teacher/duty-office", Icon: CalendarClock },
  nurse: { label: "Sick Bay", path: "/teacher/sick-bay", Icon: HeartPulse },
  counselling: { label: "Counselling", path: "/teacher/counselling", Icon: MessagesSquare },
  gate: { label: "Gate", path: "/teacher/gate", Icon: DoorOpen },
  kitchen: { label: "Kitchen", path: "/teacher/kitchen", Icon: Utensils },
  storekeeper: { label: "Stores", path: "/teacher/stores", Icon: Package },
};

// Pages of the LMS (kept hidden while the licence is unknown, as before).
const LMS_PATHS = new Set(NAV_GROUPS.flatMap((g) => g.items).filter((i) => i.lms).map((i) => i.path));

export default function TeacherLayout() {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const { count: unreadCount } = useUnreadNotifications();
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const [extraRoles, setExtraRoles] = useState(() =>
    Array.isArray(user.accountRoles) && user.accountRoles.length
      ? user.accountRoles
      : (Array.isArray(user.secondaryRoles) ? user.secondaryRoles.map((key) => ({ key })) : []));

  // Refresh held roles from the server on open: a newly assigned role or a
  // duty week that has just arrived joins this login without a new sign-in.
  useEffect(() => {
    let alive = true;
    API.get("/staff-roles/me", { noCache: true })
      .then((r) => {
        if (!alive) return;
        const roles = r.data?.roles || [];
        setExtraRoles(roles);
        try {
          const stored = JSON.parse(localStorage.getItem("user") || "{}");
          const merged = {
            ...stored,
            secondaryRoles: roles.map((x) => x.key),
            accountRoles: roles,
            permissions: Array.from(new Set([...(stored.permissions || []), ...roles.flatMap((x) => x.pages || [])])),
          };
          localStorage.setItem("user", JSON.stringify(merged));
        } catch { /* storage unavailable */ }
        const changed = roles.map((x) => x.key).join(",") !== (user.secondaryRoles || []).join(",");
        if (changed) {
          API.post("/auth/refresh").then((rr) => {
            if (!rr.data?.token) return;
            localStorage.setItem("token", rr.data.token);
            try {
              const s2 = JSON.parse(localStorage.getItem("user") || "{}");
              if (rr.data.permissions) s2.permissions = rr.data.permissions;
              if (rr.data.secondaryRoles) s2.secondaryRoles = rr.data.secondaryRoles;
              if (rr.data.accountRoles) s2.accountRoles = rr.data.accountRoles;
              localStorage.setItem("user", JSON.stringify(s2));
            } catch { /* ignore */ }
          }).catch(() => { /* next sign-in/refresh will carry the roles */ });
        }
      })
      .catch(() => { /* keep whatever the sign-in carried */ });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pages an admin switched off are hidden here, and direct visits bounce to the dashboard.
  const { loaded: pagesLoaded, isEnabled, isPathDisabled, isPathNotInPlan } = usePortalPageAccess("teacher");
  const lmsLicence = useLmsLicence();
  const profile = useInstitutionProfile();
  const marksStatus = usePaperMarksStatus();

  useEffect(() => {
    if (!pagesLoaded) return;
    // M6: a module not in the plan shows the "Not in your plan" page below instead of bouncing home.
    if (isPathDisabled(location.pathname) && !isPathNotInPlan(location.pathname)) {
      navigate("/teacher/dashboard", { replace: true });
    }
  }, [location.pathname, pagesLoaded, isPathDisabled, isPathNotInPlan, navigate]);

  // Menu: one entry per module hub (moduleHubs.js, decision M8); the hub's pages open as a list under it.
  // Show nothing until the disabled-pages list is known, so hidden pages never flash in.
  const baseHubs = pagesLoaded
    ? visibleHubs("teacher", (tab) => isEnabled(tab.path) && (!LMS_PATHS.has(tab.path) || lmsLicence.enabled) && profileAllowsTab(tab, profile)
        && (tab.path !== "/teacher/marks" || marksStatus.show))
    : [];
  const roleHubs = extraRoles
    .map((r) => {
      const sec = ROLE_SECTIONS[r.key];
      return sec ? { id: `extra-${r.key}`, label: sec.label, Icon: sec.Icon, module: "core", tabs: [{ label: sec.label, path: sec.path }] } : null;
    })
    .filter(Boolean);
  const hubs = roleHubs.length ? [...baseHubs, { group: "Added roles", hubs: roleHubs }] : baseHubs;
  // A hub with several pages opens the list of its pages in the sidebar (no tabs in the top bar any more).
  const shell = useHubShell("teacher", hubs, {
    badgeFor: (hub, tab) => (tab ? (tab.path.endsWith("/notifications") ? unreadCount : 0) : (hub.badge === "notifications" ? unreadCount : 0)),
  });

  // "/teacher/attendance" is a prefix of "/teacher/attendance-report", so match on
  // the full path or a following "/" rather than a bare startsWith.
  const isActivePath = (path) =>
    location.pathname === path || location.pathname.startsWith(`${path}/`);

  const context = useShellContext();
  const canInbox = hubs.some((g) => g.hubs.some((h) => h.tabs.some((t) => t.path === "/teacher/notifications")));

  const logout = () => signOut(); // update 31: one sign-out for every role (utils/signOut.js)

  const roleSection = Object.values(ROLE_SECTIONS).find((s) => isActivePath(s.path));
  const currentName =
    roleSection?.label || NAV_GROUPS.flatMap((g) => g.items).find((m) => isActivePath(m.path))?.name || "Dashboard";

  return (
    <AppShell
      theme={theme}
      onToggleTheme={toggleTheme}
      brand={{ title: "Doravocore", subtitle: "Teacher portal" }}
      groups={shell.groups}
      isActive={shell.isActive}
      onNavigate={shell.onNavigate}
      onIntent={shell.onIntent}
      user={{
        name: user.name || user.username || "Teacher",
        meta: user.subject || user.staffId || "Teacher",
        onClick: () => navigate("/teacher/profile"),
      }}
      onLogout={logout}
      title={currentName}
      routeKey={location.pathname}
      context={context}
      notifications={canInbox ? { count: unreadCount, onOpen: () => navigate("/teacher/notifications") } : undefined}
    >
      {!pagesLoaded ? null
        : isPathNotInPlan(location.pathname) ? <NotInPlanPage portal="teacher" pageKey={location.pathname} />
        : !isPathDisabled(location.pathname) ? <Suspense fallback={<PageFallback />}><Outlet /></Suspense> : null}
    </AppShell>
  );
}
