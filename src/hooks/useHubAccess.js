import { useCallback } from "react";
import { getStoredUser, hasPage } from "../permissions";
import useTenantPageAccess from "./useTenantPageAccess";
import { usePortalPageAccess } from "./usePortalPageAccess";

/* May the signed-in user see this hub tab (moduleHubs.js)?
     admin portal: the page permission (hasPage), Finance / plan locks (GET /tenant/pages), full-admin-only pages
     student / teacher: Portal Pages switches + Finance / plan locks (GET /portal-pages/:portal)
   Both hooks are always called (rules of hooks); the one for the other portal is simply not used. */
const FULL_ADMIN = ["admin", "module_admin"];

export default function useHubAccess(portal) {
  const admin = useTenantPageAccess();
  const portalAccess = usePortalPageAccess(portal === "admin" ? null : portal);
  const user = getStoredUser();
  const role = String(user?.role || "").toLowerCase();

  const canSee = useCallback((tab) => {
    if (portal === "admin") {
      if (tab.fullAdmin) return FULL_ADMIN.includes(role);
      return hasPage(user, tab.page) && !admin.isAdminPageOff(tab.page);
    }
    return portalAccess.isEnabled(tab.path);
  }, [portal, role, user, admin, portalAccess]);

  const loaded = portal === "admin" ? admin.loaded : portalAccess.loaded;
  return { loaded, canSee };
}
