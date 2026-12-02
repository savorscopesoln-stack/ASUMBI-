import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, GraduationCap, Users, Wallet, CalendarCheck, UserCog, Settings } from "lucide-react";

/* =========================================================================
   <Sidebar /> — the legacy admin side menu.

   Was: Tailwind utility classes (white text that only worked on a dark parent),
   an emoji before every link, a maroon pill with a red glow for the
   active link and a shouty "MENU" heading.
   Now: the dashboard's sidebar look in plain CSS — its own card surface (so it
   reads correctly on any parent, light or dark theme), lucide icons, a quiet
   "Menu" label, a tinted active item (no side stripe), hover and focus-visible
   states, and aria-current on the active link (NavLink adds it).
   No Tailwind needed any more.

   Routes (unchanged): /dashboard, /students, /teachers, /fees, /attendance,
   /users, and Settings (button → /settings). No props.
========================================================================= */

const LINKS = [
  { to: "/dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { to: "/students", label: "Students", Icon: GraduationCap },
  { to: "/teachers", label: "Teachers", Icon: Users },
  { to: "/fees", label: "Fees", Icon: Wallet },
  { to: "/attendance", label: "Attendance", Icon: CalendarCheck },
  { to: "/users", label: "Users", Icon: UserCog },
];

const CSS = `
.sb { display: flex; flex-direction: column; gap: 2px; min-height: 100%; padding: 14px 10px; box-sizing: border-box;
  background: var(--card); color: var(--text); font-family: 'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; border-right: 1px solid var(--border); font-size: 13.5px; }
.sb-label { margin: 4px 10px 8px; font-size: 11px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--text-muted); }
.sb-link { display: flex; align-items: center; gap: 10px; width: 100%; height: 38px; padding: 0 10px; box-sizing: border-box; border: 0; border-radius: 8px;
  background: transparent; color: var(--text-secondary); font: inherit; font-weight: 500; text-decoration: none; text-align: left; cursor: pointer;
  transition: background-color .15s ease, color .15s ease; }
.sb-link svg { flex-shrink: 0; color: var(--text-muted); transition: color .15s ease; }
.sb-link:hover { background: var(--hover); color: var(--text); }
.sb-link:hover svg { color: var(--text-secondary); }
.sb-link:focus-visible { outline: 2px solid var(--primary); outline-offset: -2px; }
.sb-link.active { background: var(--primary-tint); color: var(--primary); font-weight: 600; }
.sb-link.active svg { color: var(--primary); }
.sb-foot { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--border); }
`;

export default function Sidebar() {
  const navigate = useNavigate();

  return (
    <nav className="sb" aria-label="Main menu">
      <style>{CSS}</style>
      <h2 className="sb-label">Menu</h2>

      {LINKS.map(({ to, label, Icon }) => (
        <NavLink key={to} to={to} className={({ isActive }) => `sb-link${isActive ? " active" : ""}`}>
          <Icon size={17} strokeWidth={2} aria-hidden="true" />
          <span>{label}</span>
        </NavLink>
      ))}

      <div className="sb-foot">
        <button type="button" className="sb-link" onClick={() => navigate("/settings")}>
          <Settings size={17} strokeWidth={2} aria-hidden="true" />
          <span>Settings</span>
        </button>
      </div>
    </nav>
  );
}
