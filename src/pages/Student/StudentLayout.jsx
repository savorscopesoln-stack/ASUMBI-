import React, { Suspense, useEffect } from "react";
import { useTheme } from "../../context/ThemeContext";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import PageFallback from "../../components/PageFallback";
import FeeLockGate from "../../components/fees/FeeLockGate";
import { prefetchRoute } from "../../utils/routePrefetch";
import { usePortalPageAccess } from "../../hooks/usePortalPageAccess";
import useUnreadNotifications from "../../hooks/useUnreadNotifications";
import {
  LayoutDashboard, UserRound, Bell, BarChart3, FileText, MonitorCheck,
  Trophy, CalendarDays, CalendarCheck, Wallet, Utensils, DoorOpen,
  Settings, Vote, BookOpen, Megaphone,
} from "lucide-react";
import useLmsLicence from "../../hooks/useLmsLicence";
import { wipeOfflineDeviceData } from "../../utils/lmsOfflineWipe";
import { AppShell } from "../../components/dashboard/DashboardKit";

// Exported: the admin Portal Pages screen reads this same registry,
// so a page added here becomes controllable there automatically.
export const NAV_GROUPS = [
  {
    label: "Core Portal",
    items: [
      { name: "Dashboard",     path: "/student",               Icon: LayoutDashboard },
      { name: "Profile",       path: "/student/profile",        Icon: UserRound },
      { name: "Notifications", path: "/student/notifications",  Icon: Bell, badgeKey: "notifications" },
    ],
  },
  {
    label: "Academics",
    items: [
      // lms: true → shown only when the school has the LMS licence.
      { name: "My Learning",      path: "/student/learning",       Icon: BookOpen, lms: true },
      { name: "My Planner",       path: "/student/planner",        Icon: CalendarDays, lms: true },
      { name: "Announcements",    path: "/student/announcements",  Icon: Megaphone, lms: true },
      { name: "Courses",          path: "/student/courses",        Icon: BookOpen, lms: true },
      { name: "Marks & Grades",   path: "/student/marks",          Icon: BarChart3 },
      { name: "Report Card",      path: "/student/report",         Icon: FileText },
      { name: "E-Assessments",    path: "/student/e-assessments",  Icon: MonitorCheck },
      { name: "Results Summary",  path: "/student/results",        Icon: Trophy },
      { name: "Class Timetable",  path: "/student/timetable",      Icon: CalendarDays },
    ],
  },
  {
    label: "Management",
    items: [
      { name: "Attendance",      path: "/student/attendance-report", Icon: CalendarCheck },
      { name: "Fees & Finance",  path: "/student/fees",              Icon: Wallet },
      { name: "Meals & Dining",  path: "/student/meals",             Icon: Utensils },
      { name: "Leave Requests",  path: "/student/leave",             Icon: DoorOpen },
      { name: "Student Council", path: "/student/council",           Icon: Vote },
      { name: "Settings",        path: "/student/settings",          Icon: Settings },
    ],
  },
];

export default function StudentLayout() {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  // Pages an admin switched off are hidden here, and direct visits bounce to the dashboard.
  const { loaded: pagesLoaded, isEnabled, isPathDisabled } = usePortalPageAccess("student");
  const { count: unreadCount } = useUnreadNotifications();
  const lmsLicence = useLmsLicence();

  useEffect(() => {
    if (!pagesLoaded) return;
    if (isPathDisabled(location.pathname)) {
      navigate("/student", { replace: true });
    }
  }, [location.pathname, pagesLoaded, isPathDisabled, navigate]);

  // Show nothing until the disabled-pages list is known, so hidden pages never flash in.
  const visibleNavGroups = pagesLoaded
    ? NAV_GROUPS
        .map((group) => ({ ...group, items: group.items.filter((item) => isEnabled(item.path) && (!item.lms || lmsLicence.enabled)) }))
        .filter((group) => group.items.length > 0)
    : [];

  const isActivePath = (path) => {
    if (path === "/student") return location.pathname === "/student";
    return location.pathname.startsWith(path);
  };

  const logout = () => {
    wipeOfflineDeviceData();
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = "/login";
  };

  const groups = visibleNavGroups.map((g) => ({
    label: g.label,
    items: g.items.map((i) => ({
      key: i.path,
      label: i.name,
      Icon: i.Icon,
      badge: i.badgeKey === "notifications" ? unreadCount : 0,
    })),
  }));

  const currentName =
    NAV_GROUPS.flatMap((g) => g.items).find((i) => isActivePath(i.path))?.name || "Dashboard";

  return (
    <AppShell
      theme={theme}
      onToggleTheme={toggleTheme}
      brand={{ title: "Doravocore", subtitle: "Student portal" }}
      groups={groups}
      isActive={(item) => isActivePath(item.key)}
      onNavigate={(item) => navigate(item.key)}
      onIntent={(item) => prefetchRoute(item.key)}
      user={{
        name: user.name || user.username || "Student",
        meta: user.admissionNo || user.studentClass || "Student",
        onClick: () => navigate("/student/profile"),
      }}
      onLogout={logout}
      title={currentName}
      routeKey={location.pathname}
    >
      {/* Pages the fees office paused for overdue fees show a "Pay fees" notice instead (the API enforces it too). */}
      {pagesLoaded && !isPathDisabled(location.pathname) ? <FeeLockGate path={location.pathname}><Suspense fallback={<PageFallback />}><Outlet /></Suspense></FeeLockGate> : null}
    </AppShell>
  );
}
