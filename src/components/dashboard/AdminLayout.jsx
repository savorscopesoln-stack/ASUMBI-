import React, { Suspense, useEffect, useState } from "react";
import API from "../../api";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { AppShell } from "./DashboardKit";
import PageFallback from "../PageFallback";
import { useTheme } from "../../context/ThemeContext";
import useHubAccess from "../../hooks/useHubAccess";
import useHubShell from "../../hooks/useHubShell";
import useUnreadNotifications from "../../hooks/useUnreadNotifications";
import { visibleHubs } from "../../moduleHubs";
import useInstitutionProfile from "../../hooks/useInstitutionProfile";
import { profileAllowsTab } from "../../utils/institutionProfile";
import { signOut } from "../../utils/signOut";
import useShellContext from "../../hooks/useShellContext";

/* =========================================================================
   ADMIN LAYOUT — keeps the admin sidebar on every admin page (it used to exist on the Dashboard only, and
   the other pages relied on tabs in the top bar). Each page still sits inside its own ProtectedRoute in
   App.jsx; someone who is not on the admin portal gets the bare page, so ProtectedRoute can send them on
   without the admin menu flashing first.
========================================================================= */
const ADMIN_ROLES = ["admin", "module_admin", "sub_admin", "sub_admin_2"];
const readUser = () => { try { return JSON.parse(localStorage.getItem("user") || "null"); } catch { return null; } };
const formatRole = (r = "") => String(r).replace(/_/g, " ");

export default function AdminLayout() {
  const user = localStorage.getItem("token") ? readUser() : null;
  const role = String(user?.role || "").toLowerCase();
  if (!user || user.examOnly || !ADMIN_ROLES.includes(role)) return <Outlet />;
  return <AdminShell user={user} />;
}

function AdminShell({ user }) {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { count: unread } = useUnreadNotifications();
  const { canSee } = useHubAccess("admin");
  const profile = useInstitutionProfile();
  const hubs = visibleHubs("admin", (tab) => canSee(tab) && profileAllowsTab(tab, profile));
  const context = useShellContext();
  // update 69: the bell opens the notifications inbox (only for accounts that have that page)
  const inboxTab = hubs.flatMap((g) => g.hubs).flatMap((h) => h.tabs).find((t) => t.page === "Notifications");

  const { groups, isActive, onNavigate, onIntent } = useHubShell("admin", hubs, {
    badgeFor: (hub, tab) => (tab
      ? (tab.page === "Notifications" ? unread : 0)
      : (hub.tabs.some((t) => t.page === "Notifications") ? unread : 0)),
  });

  // update 58: a new school's admin who signed in some other way (fingerprint, an older session) is still sent
  // to the school setup. Asked once per session; existing schools answer "not required" at once.
  useEffect(() => {
    if (String(user.role || "").toLowerCase() !== "admin") return;
    try { if (sessionStorage.getItem("school_setup_checked")) return; } catch { /* private mode */ }
    API.get("/school-setup/status", { params: { brief: 1, t: Date.now() } }).then((r) => {
      try { sessionStorage.setItem("school_setup_checked", "1"); } catch { /* private mode */ }
      if (r.data?.required) {
        localStorage.setItem("user", JSON.stringify({ ...user, setupRequired: true }));
        navigate("/school-setup", { replace: true });
      }
    }).catch(() => { /* never block the admin pages on this check */ });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // update 60: a demo school (landing page "Create a demo school") shows when it ends. Asked once per session.
  const [demo, setDemo] = useState(() => { try { return JSON.parse(sessionStorage.getItem("demo_info") || "null"); } catch { return null; } });
  useEffect(() => {
    if (demo || String(user.role || "").toLowerCase() !== "admin") return;
    API.get("/signup/demo/mine", { params: { t: Date.now() } }).then((r) => {
      const v = r.data?.demo ? r.data : { demo: false };
      try { sessionStorage.setItem("demo_info", JSON.stringify(v)); } catch { /* private mode */ }
      setDemo(v);
    }).catch(() => { /* never block the admin pages on this */ });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const demoEnds = demo?.demo && demo.endsAt ? new Date(demo.endsAt).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Nairobi" }) : "";

  const logout = () => signOut(); // update 31: clears everything of this person; Back then shows the landing page

  return (
    <AppShell
      theme={theme}
      onToggleTheme={toggleTheme}
      brand={{ title: "Doravocore", subtitle: "Administration" }}
      groups={groups}
      isActive={isActive}
      onNavigate={onNavigate}
      onIntent={onIntent}
      user={{ name: user.username || "User", meta: formatRole(user.role || "sub_admin"), onClick: () => navigate("/profile") }}
      onLogout={logout}
      routeKey={pathname}
      context={context}
      notifications={inboxTab ? { count: unread, onOpen: () => navigate(inboxTab.route) } : undefined}
    >
      {demoEnds && (
        <div className="dc-alert" data-tone="warning" role="status" style={{ margin: "0 0 12px" }} data-testid="demo-banner">
          <span>This is a <b>demo school</b>. It works until <b>{demoEnds}</b>. Then only you can sign in, to make it a real school or delete it; nothing is deleted by itself.</span>
          <button type="button" className="dc-btn dc-btn-primary dc-btn-sm" style={{ marginLeft: "auto", whiteSpace: "nowrap" }} onClick={() => navigate("/demo-decision")} data-testid="demo-keep">Make it a real school</button>
        </div>
      )}
      <Suspense fallback={<PageFallback />}><Outlet /></Suspense>
    </AppShell>
  );
}
