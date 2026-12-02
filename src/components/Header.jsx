import React from "react";
import { LogOut } from "lucide-react";
import { useDashboardStyles, PageHeader, Button, greeting, initials } from "./dashboard/DashboardKit";

/* =========================================================================
   <Header user onLogout /> — page header for the analytics screen.

   The old version referenced a `styles` object that was never defined, so it
   crashed the moment it rendered. It now uses the dashboard kit's PageHeader:
   a normal in-page header (not a second full-width bar; the global NavBar stays
   on top, UI_RULES.md §3), no emoji, no highlighted username.

   Props (unchanged):  user { username | name }, onLogout()
   Optional:           title (default "Analytics"), live (default true)
========================================================================= */

const CSS = `
.hd-user { display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 12px 0 4px; border-radius: 999px;
  border: 1px solid var(--border); background: var(--card); font-size: 13px; font-weight: 500; color: var(--text); max-width: 220px; }
.hd-user .dc-avatar { width: 28px; height: 28px; font-size: 11px; }
.hd-user span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hd-live { display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 12px; border-radius: 999px;
  border: 1px solid var(--border); background: var(--card); font-size: 12px; font-weight: 600; color: var(--text-secondary); letter-spacing: .02em; }
@media (max-width: 560px) { .hd-user { display: none; } }
`;

export default function Header({ user, onLogout, title = "Analytics", live = true }) {
  useDashboardStyles();
  const name = user?.name || user?.username || "";
  const first = name.split(/\s+/)[0];

  return (
    <>
      <style>{CSS}</style>
      <PageHeader
        title={title}
        desc={first ? `${greeting()}, ${first}. Results update automatically.` : "Results update automatically."}
        actions={
          <>
            {live && (
              <span className="hd-live" role="status" title="Figures refresh automatically">
                <span className="dc-live" aria-hidden="true" /> Live
              </span>
            )}
            {name && (
              <span className="hd-user" title={name}>
                <span className="dc-avatar" aria-hidden="true">{initials(name)}</span>
                <span>{name}</span>
              </span>
            )}
            {onLogout && <Button variant="secondary" Icon={LogOut} onClick={onLogout}>Log out</Button>}
          </>
        }
      />
    </>
  );
}
