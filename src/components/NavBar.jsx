import React, { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Home } from "lucide-react";
import { getDefaultRoute } from "../permissions";
import HubTabs from "./HubTabs";
const readUser = () => { try { return JSON.parse(localStorage.getItem("user") || "null"); } catch { return null; } };
const hasToken = () => !!localStorage.getItem("token");

/* =========================================================================
   GLOBAL NAV BAR — a slim Back + Home bar pinned to the top of every signed-in
   page, so people can move around without hunting for a menu.

     Back  one step back in history (goes Home when there is nothing to go back to)
     Home  the signed-in user's own home screen (same rule as the login redirect)

   Not shown on: public / signed-out pages, shared report & transcript links,
   the exam-taking page (students must not wander off mid-exam), and exam-only
   sessions. While it is visible it sets --navbar-h, and full-screen overlays
   (modals) start below it so they never hide the bar (see the style tag below).

   Look: matches the dashboard — quiet outlined buttons (medium weight, not bold),
   hover tint, a visible keyboard focus ring, and Home shown as the current page
   with a tinted chip instead of a coloured border.
========================================================================= */
export const NAVBAR_HEIGHT = 46;

const HIDDEN_EXACT = new Set(["/", "/login", "/register", "/unauthorized", "/report-download", "/force-password-change", "/complete-profile"]);
const HIDDEN_PREFIX = ["/take-assessment", "/r/", "/t/", "/g/", "/verify/", "/f/"];

const isHiddenRoute = (path) => HIDDEN_EXACT.has(path) || HIDDEN_PREFIX.some((p) => path.startsWith(p));

export default function NavBar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const user = hasToken() ? readUser() : null;
  const visible = !!user && !user.examOnly && !isHiddenRoute(pathname);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--navbar-h", visible ? `${NAVBAR_HEIGHT}px` : "0px");
    document.body.classList.toggle("has-navbar", visible);
    return () => { root.style.setProperty("--navbar-h", "0px"); document.body.classList.remove("has-navbar"); };
  }, [visible]);

  if (!visible) return null;

  const home = getDefaultRoute(user);
  const atHome = pathname === home;
  const canGoBack = typeof window !== "undefined" && (window.history.state?.idx ?? 0) > 0;

  const goBack = () => { if (canGoBack) navigate(-1); else if (!atHome) navigate(home); };
  const goHome = () => { if (!atHome) navigate(home); else window.scrollTo({ top: 0, behavior: "smooth" }); };

  return (
    <>
      <style>{`
        body.has-navbar [style*="position: fixed"][style*="inset: 0px"] { top: var(--navbar-h) !important; }
        @media print { .app-navbar { display: none !important; } }
        /* One row always: the module tabs scroll sideways instead of wrapping under the bar (mobile-fixes.css wraps flex rows). */
        .app-navbar > .app-navbar-btn { flex-shrink: 0; }
        @media (max-width: 520px) { .app-navbar:has(.hub-tabs) .app-navbar-btn span { display: none; } }
        .app-navbar-btn { display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 12px; border-radius: 8px;
          border: 1px solid var(--border, #E2E5EA); background: var(--card, #fff); color: var(--text, #0B0F19);
          font-family: inherit; font-size: 13px; font-weight: 500; line-height: 1; cursor: pointer;
          transition: background-color .15s ease, border-color .15s ease, color .15s ease; }
        .app-navbar-btn svg { color: var(--text-muted, #64748B); flex-shrink: 0; }
        .app-navbar-btn:hover:not(:disabled) { background: var(--hover, rgba(28,25,23,.045)); border-color: var(--border-strong, #CBD2DB); }
        .app-navbar-btn:focus-visible { outline: 2px solid var(--primary, #8B1E2D); outline-offset: 2px; }
        .app-navbar-btn:disabled { opacity: .45; cursor: default; }
        .app-navbar-btn[aria-current="page"] { background: var(--primary-tint, #F8EDEE); border-color: transparent; color: var(--primary, #8B1E2D); }
        .app-navbar-btn[aria-current="page"] svg { color: currentColor; }
      `}</style>
      <nav className="app-navbar" aria-label="Page navigation" style={st.bar}>
        <button type="button" className="app-navbar-btn" onClick={goBack} disabled={!canGoBack && atHome} aria-label="Go back" title="Back">
          <ArrowLeft size={16} /> <span>Back</span>
        </button>
        <button type="button" className="app-navbar-btn" onClick={goHome} aria-label="Go to home" aria-current={atHome ? "page" : undefined} title="Home">
          <Home size={16} /> <span>Home</span>
        </button>
        {/* The current module's pages as tabs (one menu entry per module, decision M8). */}
        <HubTabs />
      </nav>
    </>
  );
}

const st = {
  bar: {
    position: "sticky", top: 0, zIndex: 900, height: NAVBAR_HEIGHT, boxSizing: "border-box",
    display: "flex", alignItems: "center", gap: 8, padding: "0 14px",
    overflowX: "hidden", // keeps mobile-fixes.css from wrapping the bar (it skips overflow-x elements); module tabs scroll inside
    background: "var(--card, #fff)", borderBottom: "1px solid var(--border, #E2E5EA)",
  },
};
