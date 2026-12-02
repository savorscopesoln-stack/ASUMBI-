import React, { useRef } from "react";
import { ClipboardList, BarChart3, Award } from "lucide-react";

/* =========================================================================
   <Tabs activeTab setActiveTab /> — Marks · Analytics · Results switcher.

   Was: a grey pill tray with emoji icons, a different two-colour fill per
   active tab, a lift-and-shadow effect and mouseover/mouseout JS for hover.
   Now: the dashboard's tab strip — lucide icons, a 1px baseline with a
   primary underline on the active tab (allowed by UI_RULES §1), CSS hover,
   and a real ARIA tablist: role="tab", aria-selected, roving tabindex and
   ←/→/Home/End to move between tabs from the keyboard.

   Props (unchanged): activeTab ("marks" | "analytics" | "results"), setActiveTab.
========================================================================= */

const TABS = [
  { key: "marks", label: "Marks", Icon: ClipboardList },
  { key: "analytics", label: "Analytics", Icon: BarChart3 },
  { key: "results", label: "Results", Icon: Award },
];

const CSS = `
.tb { font-family: 'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; display: flex; gap: 2px; border-bottom: 1px solid var(--border); overflow-x: auto; scrollbar-width: none; }
.tb::-webkit-scrollbar { display: none; }
.tb-tab { position: relative; display: inline-flex; align-items: center; gap: 7px; height: 40px; padding: 0 14px; border: 0; background: transparent;
  font: inherit; font-size: 13.5px; font-weight: 500; color: var(--text-secondary); white-space: nowrap; cursor: pointer; transition: color .15s ease; }
.tb-tab svg { color: var(--text-muted); transition: color .15s ease; }
.tb-tab:hover { color: var(--text); }
.tb-tab:focus-visible { outline: 2px solid var(--primary); outline-offset: -2px; border-radius: 6px; }
.tb-tab[aria-selected="true"] { color: var(--text); }
.tb-tab[aria-selected="true"] svg { color: var(--primary); }
.tb-tab[aria-selected="true"]::after { content: ""; position: absolute; left: 10px; right: 10px; bottom: -1px; height: 2px; border-radius: 2px; background: var(--primary); }
`;

export default function Tabs({ activeTab, setActiveTab }) {
  const refs = useRef({});

  const onKeyDown = (e) => {
    const i = TABS.findIndex((t) => t.key === activeTab);
    let next = null;
    if (e.key === "ArrowRight") next = TABS[(i + 1) % TABS.length];
    else if (e.key === "ArrowLeft") next = TABS[(i - 1 + TABS.length) % TABS.length];
    else if (e.key === "Home") next = TABS[0];
    else if (e.key === "End") next = TABS[TABS.length - 1];
    if (!next) return;
    e.preventDefault();
    setActiveTab(next.key);
    refs.current[next.key]?.focus();
  };

  return (
    <div className="tb" role="tablist" aria-label="Sections" onKeyDown={onKeyDown}>
      <style>{CSS}</style>
      {TABS.map(({ key, label, Icon }) => {
        const selected = activeTab === key;
        return (
          <button
            key={key}
            ref={(el) => { refs.current[key] = el; }}
            type="button"
            role="tab"
            id={`tab-${key}`}
            aria-selected={selected}
            tabIndex={selected || (!TABS.some((t) => t.key === activeTab) && key === TABS[0].key) ? 0 : -1}
            className="tb-tab"
            onClick={() => setActiveTab(key)}
          >
            <Icon size={15} strokeWidth={2} aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
