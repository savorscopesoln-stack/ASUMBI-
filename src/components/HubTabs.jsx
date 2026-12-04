import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { hubForPath, portalForPath, onTab, tabTarget } from "../moduleHubs";
import useHubAccess from "../hooks/useHubAccess";
import { prefetchRoute } from "../utils/routePrefetch";

/* =========================================================================
   HUB TABS  (decision M8). Rendered inside the global NavBar, after Back / Home.
   While you are on a page that belongs to a module hub with 2+ pages you may open, its pages show here as
   tabs, so the sidebar needs only one entry per module. Sits inside the existing bar (no extra bar, UI rules
   §3); the active tab is a tinted chip, like the Home button. Scrolls sideways on narrow screens.
========================================================================= */
export default function HubTabs() {
  const { pathname } = useLocation();
  const portal = portalForPath(pathname);
  const hub = hubForPath(portal, pathname);
  if (!hub || hub.tabs.length < 2) return null;
  return <HubTabsInner key={`${portal}:${hub.id}`} portal={portal} hub={hub} pathname={pathname} />;
}

function HubTabsInner({ portal, hub, pathname }) {
  const navigate = useNavigate();
  const { loaded, canSee } = useHubAccess(portal);
  if (!loaded) return null;
  const tabs = hub.tabs.filter(canSee);
  if (tabs.length < 2) return null;
  return (
    <>
      <style>{`
        .hub-tabs { display: flex; flex: 1 1 auto; flex-wrap: nowrap !important; align-items: center; gap: 4px; min-width: 0; overflow-x: auto; scrollbar-width: none; margin-left: 6px; padding-left: 10px; border-left: 1px solid var(--border, #E2E5EA); }
        .hub-tabs::-webkit-scrollbar { display: none; }
        .hub-tabs-label { font-size: 12px; font-weight: 600; color: var(--text-muted, #64748B); white-space: nowrap; margin-right: 4px; }
        .hub-tab { flex-shrink: 0; display: inline-flex; align-items: center; height: 30px; padding: 0 11px; border-radius: 8px; border: 1px solid transparent;
          background: transparent; color: var(--text-secondary, #334155); font-family: inherit; font-size: 13px; font-weight: 500;
          white-space: nowrap; cursor: pointer; transition: background-color .15s ease, color .15s ease; }
        .hub-tab:hover { background: var(--hover, rgba(28,25,23,.045)); }
        .hub-tab:focus-visible { outline: 2px solid var(--primary, #8B1E2D); outline-offset: 2px; }
        .hub-tab[aria-current="page"] { background: var(--primary-tint, #F8EDEE); color: var(--primary, #8B1E2D); }
        @media (max-width: 640px) { .hub-tabs-label { display: none; } }
      `}</style>
      <div className="hub-tabs" role="navigation" aria-label={`${hub.label} pages`}>
        <span className="hub-tabs-label">{hub.label}</span>
        {tabs.map((t) => {
          const current = onTab(t, pathname);
          return (
            <button key={tabTarget(t)} type="button" className="hub-tab" aria-current={current ? "page" : undefined}
              onMouseEnter={() => prefetchRoute(tabTarget(t))} onFocus={() => prefetchRoute(tabTarget(t))}
              onClick={() => { if (!current || pathname.toLowerCase() !== tabTarget(t).toLowerCase()) navigate(tabTarget(t)); }}>
              {t.label}
            </button>
          );
        })}
      </div>
    </>
  );
}
