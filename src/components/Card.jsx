import React from "react";
import { ChevronRight } from "lucide-react";
import { useDashboardStyles, Badge } from "./dashboard/DashboardKit";

/* =========================================================================
   <Card title desc icon onClick status /> — a clickable tile (e.g. an assessment).

   Was: a translucent glass card with gradient glow, a pulsing gradient bar, a
   4xl emoji and scale-on-hover, and only clickable with a mouse.
   Now: the dashboard's flat card — 1px outline, icon in a tinted square,
   status as a badge, and a real <button> when clickable (keyboard + screen reader).

   Props (unchanged): title, desc, icon (a lucide component, an element, or text),
   onClick, status ("Active" | "Expired" | "Scheduled" | anything else → neutral).
========================================================================= */

const CSS = `
.cd { position: relative; display: flex; flex-direction: column; gap: 10px; width: 100%; min-width: 0; text-align: left;
  padding: 16px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--card); color: var(--text);
  box-shadow: var(--shadow-sm); font: inherit; transition: border-color .15s ease, box-shadow .15s ease, background-color .15s ease; }
button.cd { cursor: pointer; }
button.cd:hover { border-color: var(--border-strong); box-shadow: var(--shadow); }
button.cd:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
.cd-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.cd-icon { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 10px; background: var(--primary-tint); color: var(--primary); font-size: 17px; line-height: 1; flex-shrink: 0; }
.cd-title { margin: 0; font-size: 14.5px; font-weight: 600; line-height: 1.35; color: var(--text); overflow-wrap: anywhere; }
.cd-desc { margin: 0; font-size: 13px; line-height: 1.5; color: var(--text-secondary);
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.cd-foot { display: flex; align-items: center; justify-content: flex-end; margin-top: auto; padding-top: 4px; font-size: 12.5px; font-weight: 500; color: var(--text-muted); gap: 2px; }
button.cd:hover .cd-foot { color: var(--primary); }
`;

const TONE = { active: "success", expired: "danger", scheduled: "info", draft: undefined, closed: "danger", open: "success" };

function renderIcon(icon) {
  if (!icon) return null;
  if (React.isValidElement(icon)) return icon;
  if (typeof icon === "function" || (typeof icon === "object" && icon.$$typeof)) {
    const Icon = icon;
    return <Icon size={18} strokeWidth={2} />;
  }
  return <span aria-hidden="true">{icon}</span>;
}

export default function Card({ title, desc, icon, onClick, status }) {
  useDashboardStyles();
  const Tag = onClick ? "button" : "div";
  const iconNode = renderIcon(icon);
  return (
    <Tag className="cd" {...(onClick ? { type: "button", onClick } : {})}>
      <style>{CSS}</style>
      {(iconNode || status) && (
        <div className="cd-top">
          {iconNode ? <span className="cd-icon">{iconNode}</span> : <span />}
          {status && <Badge tone={TONE[String(status).toLowerCase()]}>{status}</Badge>}
        </div>
      )}
      <h3 className="cd-title">{title}</h3>
      {desc && <p className="cd-desc">{desc}</p>}
      {onClick && <span className="cd-foot" aria-hidden="true">Open <ChevronRight size={14} /></span>}
    </Tag>
  );
}
