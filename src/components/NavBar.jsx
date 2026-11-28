import React, { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Home } from "lucide-react";
import { getDefaultRoute } from "../permissions";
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
========================================================================= */
export const NAVBAR_HEIGHT = 46;

const HIDDEN_EXACT = new Set(["/", "/login", "/register", "/unauthorized", "/report-download", "/force-password-change", "/complete-profile"]);
const HIDDEN_PREFIX = ["/take-assessment", "/r/", "/t/", "/g/"];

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
      `}</style>
      <nav className="app-navbar" aria-label="Page navigation" style={st.bar}>
        <button type="button" onClick={goBack} disabled={!canGoBack && atHome} style={{ ...st.btn, opacity: !canGoBack && atHome ? 0.45 : 1 }} aria-label="Go back" title="Back">
          <ArrowLeft size={16} /> <span>Back</span>
        </button>
        <button type="button" onClick={goHome} style={{ ...st.btn, ...(atHome ? st.active : null) }} aria-label="Go to home" aria-current={atHome ? "page" : undefined} title="Home">
          <Home size={16} /> <span>Home</span>
        </button>
      </nav>
    </>
  );
}

const st = {
  bar: {
    position: "sticky", top: 0, zIndex: 900, height: NAVBAR_HEIGHT, boxSizing: "border-box",
    display: "flex", alignItems: "center", gap: 8, padding: "0 14px",
    background: "var(--card, #fff)", borderBottom: "1px solid var(--border, #E2E5EA)",
    boxShadow: "var(--shadow-sm, 0 1px 2px rgba(0,0,0,.06))",
  },
  btn: {
    display: "inline-flex", alignItems: "center", gap: 6, height: 32, padding: "0 12px", borderRadius: 8,
    border: "1px solid var(--border, #E2E5EA)", background: "var(--bg, #fff)", color: "var(--text, #0B0F19)",
    fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
  },
  active: { borderColor: "var(--primary, #8B1E2D)", color: "var(--primary, #8B1E2D)" },
};
