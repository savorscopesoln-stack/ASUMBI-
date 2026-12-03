import React, { Suspense, useEffect } from "react";
import { useTheme } from "../../context/ThemeContext";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import PageFallback from "../../components/PageFallback";
import { prefetchRoute } from "../../utils/routePrefetch";
import { usePortalPageAccess } from "../../hooks/usePortalPageAccess";
import {
  LayoutDashboard, UserRound, Bell, BarChart3, FileText, MonitorCheck,
  PenSquare, CalendarCheck, GraduationCap, ClipboardCheck, Wrench, Trophy, BookOpen, ScanLine,
} from "lucide-react";
import useLmsLicence from "../../hooks/useLmsLicence";
import useUnreadNotifications from "../../hooks/useUnreadNotifications";
import { AppShell } from "../../components/dashboard/DashboardKit";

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
      { name: "Marks Entry",   path: "/teacher/marks",         Icon: PenSquare },
      // lms: true → shown only when the school has the LMS licence.
      { name: "Courses",       path: "/teacher/courses",       Icon: BookOpen, lms: true },
      { name: "Assessments",   path: "/teacher/assessments",   Icon: ClipboardCheck },
      { name: "E-Assessments", path: "/teacher/e-assessments", Icon: MonitorCheck },
      { name: "Practicum",     path: "/teacher/practicum",     Icon: Wrench },
      { name: "Marking Board", path: "/teacher/marking-leaderboard", Icon: Trophy },
    ],
  },
  {
    label: "Classes & Reports",
    items: [
      { name: "Class Register",     path: "/teacher/attendance",        Icon: CalendarCheck },
      { name: "Attendance Report",  path: "/teacher/attendance-report", Icon: FileText },
      { name: "Check-in",           path: "/teacher/attendance-checkin", Icon: ScanLine },
      { name: "Students",           path: "/teacher/students",          Icon: GraduationCap },
      { name: "Reports",            path: "/teacher/reports",           Icon: BarChart3 },
    ],
  },
];

export default function TeacherLayout() {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const { count: unreadCount } = useUnreadNotifications();
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  // Pages an admin switched off are hidden here, and direct visits bounce to the dashboard.
  const { loaded: pagesLoaded, isEnabled, isPathDisabled } = usePortalPageAccess("teacher");
  const lmsLicence = useLmsLicence();

  useEffect(() => {
    if (!pagesLoaded) return;
    if (isPathDisabled(location.pathname)) {
      navigate("/teacher/dashboard", { replace: true });
    }
  }, [location.pathname, pagesLoaded, isPathDisabled, navigate]);

  // Show nothing until the disabled-pages list is known, so hidden pages never flash in.
  const visibleNavGroups = pagesLoaded
    ? NAV_GROUPS
        .map((group) => ({ ...group, items: group.items.filter((item) => isEnabled(item.path) && (!item.lms || lmsLicence.enabled)) }))
        .filter((group) => group.items.length > 0)
    : [];

  // "/teacher/attendance" is a prefix of "/teacher/attendance-report", so match on
  // the full path or a following "/" rather than a bare startsWith.
  const isActivePath = (path) =>
    location.pathname === path || location.pathname.startsWith(`${path}/`);

  const logout = () => {
    localStorage.clear();
    navigate("/login");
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
    NAV_GROUPS.flatMap((g) => g.items).find((m) => isActivePath(m.path))?.name || "Dashboard";

  return (
    <AppShell
      theme={theme}
      onToggleTheme={toggleTheme}
      brand={{ title: "Doravocore", subtitle: "Teacher portal" }}
      groups={groups}
      isActive={(item) => isActivePath(item.key)}
      onNavigate={(item) => navigate(item.key)}
      onIntent={(item) => prefetchRoute(item.key)}
      user={{
        name: user.name || user.username || "Teacher",
        meta: user.subject || user.staffId || "Teacher",
        onClick: () => navigate("/teacher/profile"),
      }}
      onLogout={logout}
      title={currentName}
      routeKey={location.pathname}
    >
      {pagesLoaded && !isPathDisabled(location.pathname) ? <Suspense fallback={<PageFallback />}><Outlet /></Suspense> : null}
    </AppShell>
  );
}
