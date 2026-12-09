/* =========================================================================
   GUIDE HOST (update 11) — shows the interactive guide player while a guide is running.
   Tiny on purpose: the player and the guide texts (guides/GuideOverlay.jsx, guides/guides.js) are
   their own chunk, fetched only when someone presses Show me / Guide me on the Guides page.
   A guide stops by itself when the person signs out, opens a page without the NavBar (sign-in,
   the exam page, shared report links) or the guide belongs to another portal (update 50: guides of Teacher Docs, contributors, Live Classes and
   Finance run on those pages only), and when Doravo Finance
   has switched the interactive guides off for the school (update 12, guides/useGuidesEnabled.js).
========================================================================= */
import React, { Suspense, lazy, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { guideState, useGuideState, portalForRole } from "../guides/guideState";
import { isHiddenRoute } from "../utils/navbarRoutes";
import useGuidesEnabled from "../guides/useGuidesEnabled";
import { isStandalonePortal, standalonePortalFor } from "../guides/standalonePortals";

const GuideOverlay = lazy(() => import("../guides/GuideOverlay"));
const readUser = () => { try { return JSON.parse(localStorage.getItem("user") || "null"); } catch { return null; } };

export default function GuideHost() {
  const st = useGuideState();
  const { pathname } = useLocation();
  const user = localStorage.getItem("token") ? readUser() : null;
  const portal = portalForRole(user?.role);
  // update 50: Teacher Docs, contributors, Live Classes for the public and Finance have their own
  // sign-in and no school menu; their guides run on their own pages only (guides/guidesPortals.js)
  const standalone = !!st && isStandalonePortal(st.portal);
  const ok = standalone
    ? standalonePortalFor(pathname) === st.portal
    : !!st && !!portal && !user?.examOnly && !isHiddenRoute(pathname) && (!st.portal || st.portal === portal);

  // signed out / exam page / someone else's guide: end it instead of resuming later by surprise
  useEffect(() => { if (st && !ok) guideState.stop(); }, [st, ok]);

  if (!ok) return null;
  if (standalone) return <Suspense fallback={null}><GuideOverlay /></Suspense>;
  return <SwitchedOn portal={portal} />;
}

/* Only reached while a guide is running for a signed-in user, so the module lookup never runs on public pages. */
function SwitchedOn({ portal }) {
  const { loaded, on } = useGuidesEnabled(portal);
  useEffect(() => { if (loaded && !on) guideState.stop(); }, [loaded, on]);
  if (!on) return null;
  return <Suspense fallback={null}><GuideOverlay /></Suspense>;
}
