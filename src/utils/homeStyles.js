import { useEffect } from "react";

/* update 69: styles of the admin / teacher / student home pages (components/home/HomeKit.jsx).
   Calm and solid: white cards with a fine border, roomy padding, words beside every colour.
   Glass only on the featured "Today" card (and, in DashboardKit, the top bar and floating menus);
   a faint colour wash sits behind the greeting. No one-sided accent borders (UI_RULES §1). */
export const HOME_CSS = `
.hm-welcome {
  /* update 74: no overflow:hidden here — it clipped the admin "Quick action" menu so it showed nothing.
     z-index lifts the open menu above the cards below; the colour wash keeps the rounded corners itself. */
  position: relative; isolation: isolate; z-index: 3; margin: 4px 0 22px; padding: 26px 28px; border-radius: 20px;
  border: 1px solid var(--border); background: var(--card);
  display: flex; align-items: flex-end; justify-content: space-between; gap: 18px; flex-wrap: wrap;
}
.hm-welcome::before {
  content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none; border-radius: inherit;
  background:
    radial-gradient(60% 120% at 0% 0%, color-mix(in srgb, var(--primary) 9%, transparent) 0%, transparent 60%),
    radial-gradient(50% 120% at 100% 0%, color-mix(in srgb, var(--accent-2) 10%, transparent) 0%, transparent 65%);
}
.hm-eyebrow { font-size: 13.5px; color: var(--text-secondary); font-weight: 500; }
.hm-title { margin: 6px 0 0; font-size: 28px; line-height: 1.15; font-weight: 650; letter-spacing: -0.025em; color: var(--text); }
.hm-sub { margin: 8px 0 0; font-size: 14.5px; color: var(--text-secondary); display: flex; flex-wrap: wrap; gap: 6px 14px; align-items: center; }
.hm-sub > span { display: inline-flex; align-items: center; gap: 6px; }
.hm-actions { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.hm-actions .dc-btn { height: 40px; padding: 0 16px; font-size: 14px; border-radius: 11px; }

.hm-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 22px; }
.hm-stat {
  display: flex; flex-direction: column; gap: 4px; min-width: 0; padding: 18px 20px; border-radius: var(--radius);
  background: var(--card); border: 1px solid var(--border); box-shadow: var(--shadow-sm); color: var(--text); text-align: left; font: inherit;
}
button.hm-stat { cursor: pointer; transition: border-color .15s ease, box-shadow .15s ease, transform .15s ease; }
button.hm-stat:hover { border-color: var(--border-strong); box-shadow: var(--shadow); transform: translateY(-1px); }
.hm-stat-label { font-size: 14px; font-weight: 500; color: var(--text-secondary); }
.hm-stat-value { font-size: 30px; line-height: 1.15; font-weight: 650; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hm-stat-value small { font-size: 16px; font-weight: 500; color: var(--text-muted); margin-left: 2px; }
.hm-stat-foot { font-size: 13px; color: var(--text-muted); display: flex; align-items: center; gap: 8px; min-height: 20px; flex-wrap: wrap; }
.hm-trend { display: inline-flex; align-items: center; gap: 3px; font-size: 12.5px; font-weight: 600; padding: 1px 8px; border-radius: 999px; }
.hm-trend[data-tone='success'] { color: var(--success); background: var(--success-tint); }
.hm-trend[data-tone='danger'] { color: var(--destructive); background: var(--destructive-tint); }
.hm-trend[data-tone='muted'] { color: var(--text-muted); background: var(--hover); }

.hm-grid { display: grid; gap: 20px; margin-bottom: 20px; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); align-items: start; }
.hm-grid.is-even { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.hm-stack { display: grid; gap: 20px; min-width: 0; }
@media (max-width: 1080px) { .hm-grid, .hm-grid.is-even { grid-template-columns: minmax(0, 1fr); } }

/* Featured Today card: the only glass block on a page, over the soft wash. */
.hm-today {
  position: relative; isolation: isolate; border-radius: 20px; padding: 22px 22px 18px; overflow: hidden;
  background: var(--glass); border: 1px solid var(--glass-border); box-shadow: var(--glass-shadow);
  backdrop-filter: saturate(1.3) blur(10px); -webkit-backdrop-filter: saturate(1.3) blur(10px);
}
.hm-today::before {
  content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
  background: radial-gradient(70% 90% at 100% 0%, color-mix(in srgb, var(--accent-2) 12%, transparent), transparent 70%),
              radial-gradient(60% 80% at 0% 100%, color-mix(in srgb, var(--primary) 7%, transparent), transparent 70%);
}
.hm-today-label { display: flex; align-items: center; gap: 8px; font-size: 13.5px; font-weight: 600; color: var(--accent-2); }
.hm-today-title { margin: 8px 0 0; font-size: 24px; line-height: 1.2; font-weight: 650; letter-spacing: -0.02em; color: var(--text); }
.hm-today-meta { margin-top: 8px; display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: 14px; color: var(--text-secondary); }
.hm-today-meta span { display: inline-flex; align-items: center; gap: 6px; }
.hm-today-actions { margin-top: 16px; display: flex; gap: 8px; flex-wrap: wrap; }
.hm-today-actions .dc-btn { height: 40px; padding: 0 16px; font-size: 14px; border-radius: 11px; }
.hm-today-empty { margin-top: 8px; font-size: 14.5px; color: var(--text-secondary); }
.hm-today-day { margin-top: 18px; padding-top: 14px; box-shadow: inset 0 1px 0 var(--border); }

/* Short timetable: one row per lesson, the current one tinted. */
.hm-day { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
.hm-day li { display: grid; grid-template-columns: 92px minmax(0, 1fr) auto; gap: 12px; align-items: center; padding: 9px 10px; border-radius: 12px; }
.hm-day li[data-state='now'] { background: var(--primary-tint); }
.hm-day li[data-state='done'] { opacity: .55; }
.hm-day-time { font-size: 13px; font-weight: 600; color: var(--text-secondary); font-variant-numeric: tabular-nums; }
.hm-day-title { font-size: 14.5px; font-weight: 600; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hm-day-detail { font-size: 13px; color: var(--text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* Status chips: colour + a word + a small icon. */
.hm-chip { display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 9px; border-radius: 999px; font-size: 12.5px; font-weight: 600; white-space: nowrap; background: var(--hover); color: var(--text-secondary); }
.hm-chip[data-tone='success'] { background: var(--success-tint); color: var(--success); }
.hm-chip[data-tone='warning'] { background: var(--warning-tint); color: var(--warning); }
.hm-chip[data-tone='danger'] { background: var(--destructive-tint); color: var(--destructive); }
.hm-chip[data-tone='info'] { background: var(--info-tint); color: var(--info); }
.hm-chip[data-tone='primary'] { background: var(--primary-tint); color: var(--primary); }
.hm-chip[data-tone='teal'] { background: var(--accent-2-tint); color: var(--accent-2); }

/* Task list (Needs attention, marking queue, due work). */
.hm-tasks { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: minmax(0, 1fr); }
.hm-tasks > li { min-width: 0; }
.hm-task-chip { display: inline-flex; }
.hm-task > :not(.hm-task-text) { flex-shrink: 0; }
.hm-task { display: flex; align-items: center; gap: 12px; width: 100%; padding: 12px 4px; border: 0; background: transparent; font: inherit; color: var(--text); text-align: left; box-shadow: inset 0 -1px 0 var(--border); }
.hm-tasks li:last-child .hm-task { box-shadow: none; }
button.hm-task { cursor: pointer; border-radius: 10px; transition: background-color .15s ease; }
button.hm-task:hover { background: var(--hover); }
.hm-task-icon { width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; flex-shrink: 0; background: var(--hover); color: var(--text-secondary); }
.hm-task-icon[data-tone='warning'] { background: var(--warning-tint); color: var(--warning); }
.hm-task-icon[data-tone='danger'] { background: var(--destructive-tint); color: var(--destructive); }
.hm-task-icon[data-tone='primary'] { background: var(--primary-tint); color: var(--primary); }
.hm-task-icon[data-tone='teal'] { background: var(--accent-2-tint); color: var(--accent-2); }
.hm-task-icon[data-tone='success'] { background: var(--success-tint); color: var(--success); }
.hm-task-text { flex: 1; min-width: 0; }
.hm-task-title { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; font-size: 14.5px; font-weight: 600; line-height: 1.3; overflow: hidden; overflow-wrap: anywhere; }
.hm-task-meta { display: block; font-size: 13px; color: var(--text-muted); margin-top: 1px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hm-task-count { font-size: 18px; font-weight: 650; font-variant-numeric: tabular-nums; color: var(--text); min-width: 28px; text-align: right; }
.hm-allclear { display: flex; align-items: center; gap: 10px; padding: 14px 4px; font-size: 14px; color: var(--text-secondary); }
.hm-allclear svg { color: var(--success); }

/* Segmented switch (School pulse). */
.hm-seg { display: inline-flex; padding: 3px; gap: 2px; border-radius: 11px; background: var(--hover); }
.hm-seg button { height: 30px; padding: 0 12px; border: 0; border-radius: 8px; background: transparent; font: inherit; font-size: 13px; font-weight: 600; color: var(--text-secondary); cursor: pointer; }
.hm-seg button[aria-pressed='true'] { background: var(--card); color: var(--text); box-shadow: var(--shadow-sm); }
.hm-pulse-figs { display: flex; flex-wrap: wrap; gap: 10px 26px; margin-bottom: 14px; }
.hm-pulse-figs div { display: flex; flex-direction: column; }
.hm-pulse-figs b { font-size: 22px; font-weight: 650; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; color: var(--text); }
.hm-pulse-figs span { font-size: 13px; color: var(--text-muted); }

/* Shortcuts (teacher): the first one is the strongest. */
.hm-shortcuts { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; margin-bottom: 20px; }
.hm-shortcut { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-radius: 14px; border: 1px solid var(--border); background: var(--card); color: var(--text); font: inherit; font-size: 14.5px; font-weight: 600; cursor: pointer; text-align: left; box-shadow: var(--shadow-sm); transition: border-color .15s ease, box-shadow .15s ease, transform .15s ease; }
.hm-shortcut:hover { border-color: var(--border-strong); box-shadow: var(--shadow); transform: translateY(-1px); }
.hm-shortcut small { display: block; font-size: 12.5px; font-weight: 500; color: var(--text-muted); margin-top: 1px; }
.hm-shortcut .hm-task-icon { background: var(--primary-tint); color: var(--primary); }
.hm-shortcut.is-main { background: var(--primary-solid); border-color: var(--primary-solid); color: #fff; }
.hm-shortcut.is-main small { color: rgba(255, 255, 255, .8); }
.hm-shortcut.is-main .hm-task-icon { background: rgba(255, 255, 255, .16); color: #fff; }

/* Compact table (Recent payments). */
.hm-filters { display: flex; gap: 6px; flex-wrap: wrap; }
.hm-filter { height: 30px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--border); background: var(--card); font: inherit; font-size: 13px; font-weight: 600; color: var(--text-secondary); cursor: pointer; }
.hm-filter[aria-pressed='true'] { background: var(--primary-tint); border-color: color-mix(in srgb, var(--primary) 30%, var(--border)); color: var(--primary); }
.hm-table { width: 100%; border-collapse: collapse; font-size: 14px; }
.hm-table th { text-align: left; font-size: 13px; font-weight: 600; color: var(--text-muted); padding: 0 10px 10px; white-space: nowrap; }
.hm-table td { padding: 11px 10px; box-shadow: inset 0 1px 0 var(--border); vertical-align: middle; }
.hm-table td.num { font-variant-numeric: tabular-nums; font-weight: 600; white-space: nowrap; }
.hm-table td.muted { color: var(--text-muted); white-space: nowrap; }
.hm-table-wrap { overflow-x: auto; }
@media (max-width: 640px) { .hm-table .hide-sm { display: none; } }

/* Discreet fee line (student). */
.hm-feeline { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 12px 16px; margin: 0 0 20px; border-radius: 14px; border: 1px solid var(--border); background: var(--card); font-size: 14px; color: var(--text-secondary); }
.hm-feeline b { color: var(--text); font-variant-numeric: tabular-nums; }
.hm-feeline .dc-btn { margin-left: auto; }
.hm-mini-bar { width: 90px; height: 6px; border-radius: 999px; background: var(--track); overflow: hidden; display: inline-block; }
.hm-mini-bar i { display: block; height: 100%; border-radius: inherit; background: var(--accent-2); }

.hm-section-title { display: flex; align-items: center; gap: 10px; margin: 30px 0 14px; font-size: 16px; font-weight: 650; color: var(--text); letter-spacing: -0.01em; }
.hm-section-title span { font-size: 13.5px; font-weight: 500; color: var(--text-muted); }
.hm-notice { padding: 12px 2px; box-shadow: inset 0 -1px 0 var(--border); }
.hm-notice:last-child { box-shadow: none; }
.hm-notice b { display: block; font-size: 14.5px; color: var(--text); }
.hm-notice p { margin: 3px 0 0; font-size: 13.5px; color: var(--text-secondary); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.hm-notice small { display: block; margin-top: 4px; font-size: 12.5px; color: var(--text-muted); }
@media (max-width: 640px) {
  .hm-welcome { padding: 20px 18px; }
  /* the actions wrap under the greeting on the left, so the menu opens to the right and stays on screen */
  .hm-actions .dc-floating[data-align='right'] { left: 0; right: auto; max-width: calc(100vw - 48px); }
  /* teacher quick things: two compact columns so My day stays near the top */
  .hm-shortcuts { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-bottom: 16px; }
  .hm-shortcut { padding: 11px 12px; gap: 10px; font-size: 13.5px; min-width: 0; }
  .hm-shortcut > span:last-child { min-width: 0; overflow-wrap: anywhere; }
  .hm-shortcut small { display: none; }
  .hm-title { font-size: 23px; }
  .hm-day li { grid-template-columns: 72px minmax(0, 1fr); }
  .hm-day li > :last-child:not(:nth-child(2)) { grid-column: 2; justify-self: start; }
}
/* phones: the status chip goes under the title so long titles stay readable (after .hm-task so it wins) */
@media (max-width: 560px) {
  .hm-task { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; column-gap: 12px; row-gap: 6px; }
  .hm-task-icon { grid-row: 1 / span 2; align-self: start; }
  .hm-task-text { grid-column: 2; }
  .hm-task-chip { grid-column: 2; grid-row: 2; justify-self: start; }
  .hm-task-count, .hm-task-go { grid-row: 1 / span 2; align-self: center; }
}
`;

export function useHomeStyles() {
  useEffect(() => {
    if (typeof document === "undefined" || document.getElementById("hm-home-css")) return;
    const el = document.createElement("style");
    el.id = "hm-home-css";
    el.textContent = HOME_CSS;
    document.head.appendChild(el);
  }, []);
}
