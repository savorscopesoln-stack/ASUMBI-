import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ChevronLeft, Menu, LogOut, Sun, Moon, GraduationCap, X, Inbox, Eye, EyeOff, ArrowLeft, AlertTriangle,
} from "lucide-react";

/* Shared look for the admin, student and teacher dashboards.
   Tokens are scoped to .dc-app (not :root) so the older "dash-tokens"
   sheet that other pages still inject can't override them. The legacy
   variable names (--card, --primary, ...) are kept so pages rendered
   inside the layouts pick up the same palette. */

const CSS = `
html:root, html:root > body, .dc-app, .dc-scope {
  --bg: #F7F7F5;
  --sidebar: #FBFBFA;
  --card: #FFFFFF;
  --card-elevated: #FFFFFF;
  --border: #E8E6E2;
  --border-strong: #D9D6D0;
  --hover: rgba(28, 25, 23, 0.045);
  --track: #EFEDE9;
  --text: #1C1917;
  --text-secondary: #57534E;
  --text-muted: #78716C;
  --primary: #8B1E2D;
  --primary-dark: #6F1725;
  --primary-solid: #8B1E2D;
  --primary-tint: #F8EDEE;
  --ring: rgba(139, 30, 45, 0.22);
  --success: #15803D;  --success-tint: #EAF6EE;
  --warning: #B45309;  --warning-tint: #FCF3E6;
  --destructive: #DC2626; --destructive-solid: #DC2626; --destructive-tint: #FDEFEF;
  --info: #1D4ED8;     --info-tint: #EDF2FD;
  --shadow-sm: 0 1px 2px rgba(28, 25, 23, 0.05);
  --shadow: 0 1px 2px rgba(28, 25, 23, 0.04), 0 4px 14px rgba(28, 25, 23, 0.05);
  --shadow-lg: 0 24px 48px -12px rgba(28, 25, 23, 0.25);
  --radius: 14px;
  --radius-sm: 10px;
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
  --backdrop: transparent;
}
.dc-app {
  display: flex;
  min-height: 100vh;
  background: var(--bg);
  color: var(--text);
  font-family: 'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  font-feature-settings: 'cv11', 'ss01';
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  transition: background-color .3s ease, color .3s ease;
}
html[data-theme='dark'], html[data-theme='dark'] > body, html > body[data-theme='dark'],
.dc-app[data-theme='dark'], .dc-scope[data-theme='dark'] {
  --bg: #0C0C0E;
  --sidebar: #111113;
  --card: #161618;
  --card-elevated: #1C1C1F;
  --border: #26262B;
  --border-strong: #34343A;
  --hover: rgba(255, 255, 255, 0.045);
  --track: #232328;
  --text: #F4F4F5;
  --text-secondary: #B4B4BB;
  --text-muted: #85858D;
  --primary: #EBA9B1;
  --primary-dark: #F5CBD0;
  --primary-solid: #A8323F;
  --primary-tint: rgba(235, 169, 177, 0.11);
  --ring: rgba(235, 169, 177, 0.28);
  --success: #4ADE80;  --success-tint: rgba(74, 222, 128, 0.11);
  --warning: #FBBF24;  --warning-tint: rgba(251, 191, 36, 0.11);
  --destructive: #F87171; --destructive-solid: #C53030; --destructive-tint: rgba(248, 113, 113, 0.11);
  --info: #93B4FF;     --info-tint: rgba(147, 180, 255, 0.11);
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.4);
  --shadow: 0 1px 2px rgba(0, 0, 0, 0.4), 0 4px 14px rgba(0, 0, 0, 0.25);
  --shadow-lg: 0 24px 48px -12px rgba(0, 0, 0, 0.7);
}

html:root > body { background: var(--bg); color: var(--text); }
html:has(.dc-app), html:has(.dc-app) body { background: #F7F7F5; }
html:has(.dc-app[data-theme='dark']), html:has(.dc-app[data-theme='dark']) body { background: #0C0C0E; }

.dc-app :where(.dc-sidebar, .dc-topbar, .dc-page) *,
.dc-app :where(.dc-sidebar, .dc-topbar, .dc-page) *::before,
.dc-app :where(.dc-sidebar, .dc-topbar, .dc-page) *::after { box-sizing: border-box; }

.dc-app :is(button, a, input, select, [tabindex]):focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}

/* ── keyframes ── */
@keyframes dcRise   { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@keyframes dcFade   { from { opacity: 0; } to { opacity: 1; } }
@keyframes dcGrow   { from { transform: scaleX(0); } to { transform: scaleX(1); } }
@keyframes dcShimmer{ from { background-position: 200% 0; } to { background-position: -200% 0; } }
@keyframes dcSpin   { to { transform: rotate(360deg); } }
@keyframes dcPing   { 0% { transform: scale(1); opacity: .55; } 80%, 100% { transform: scale(2.4); opacity: 0; } }
@keyframes dcToast  { from { opacity: 0; transform: translateY(-8px) scale(.98); } to { opacity: 1; transform: none; } }
@keyframes dcSlideDown { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }

/* legacy helpers some inner pages still rely on */
@keyframes fadeUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes softPulse { 0%, 100% { opacity: 1; } 50% { opacity: .5; } }
.dash-spin, .dc-spin { animation: dcSpin .8s linear infinite; }

/* ── sidebar ── */
.dc-sidebar {
  position: sticky; top: var(--navbar-h, 0px); height: calc(100vh - var(--navbar-h, 0px)); flex-shrink: 0;
  width: 264px;
  background: var(--sidebar);
  border-right: 1px solid var(--border);
  transition: width .38s var(--ease), background-color .3s ease, transform .38s var(--ease);
  z-index: 50;
}
.dc-sidebar[data-collapsed='true'] { width: 72px; }
.dc-sidebar-inner { height: 100%; display: flex; flex-direction: column; overflow: hidden; }

.dc-brand { display: flex; align-items: center; gap: 11px; height: 64px; padding: 0 18px; flex-shrink: 0; }
.dc-logo {
  width: 34px; height: 34px; flex-shrink: 0; border-radius: 10px;
  display: grid; place-items: center; color: #fff;
  background: var(--primary-solid);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.18), 0 1px 2px rgba(0,0,0,.12);
}
.dc-brand-text { min-width: 0; line-height: 1.2; }
.dc-brand-title { font-size: 14px; font-weight: 600; letter-spacing: -0.01em; color: var(--text); white-space: nowrap; }
.dc-brand-sub { font-size: 12px; color: var(--text-muted); white-space: nowrap; margin-top: 1px; }

.dc-fade-label { transition: opacity .2s ease, transform .3s var(--ease); white-space: nowrap; }
.dc-sidebar[data-collapsed='true'] .dc-fade-label { opacity: 0; transform: translateX(-4px); pointer-events: none; }

.dc-collapse {
  position: absolute; top: 20px; right: -12px; z-index: 2;
  width: 24px; height: 24px; border-radius: 999px;
  display: grid; place-items: center; cursor: pointer;
  background: var(--card); color: var(--text-secondary);
  border: 1px solid var(--border); box-shadow: var(--shadow-sm);
  opacity: 0; transition: opacity .2s ease, color .15s ease, transform .38s var(--ease);
}
.dc-sidebar:hover .dc-collapse, .dc-collapse:focus-visible { opacity: 1; }
.dc-collapse:hover { color: var(--text); }
.dc-sidebar[data-collapsed='true'] .dc-collapse { transform: rotate(180deg); }

.dc-nav { position: relative; flex: 1; overflow-y: auto; overflow-x: hidden; padding: 6px 12px 12px; scrollbar-width: thin; scrollbar-color: var(--border) transparent; }
.dc-group + .dc-group { margin-top: 18px; }
.dc-group-label {
  position: relative; height: 22px; display: flex; align-items: center;
  padding: 0 10px; margin-bottom: 2px;
  font-size: 11.5px; font-weight: 500; color: var(--text-muted);
}
.dc-group-label::after {
  content: ""; position: absolute; left: 14px; right: 14px; top: 50%; height: 1px;
  background: var(--border); opacity: 0; transition: opacity .2s ease;
}
.dc-sidebar[data-collapsed='true'] .dc-group-label::after { opacity: 1; }

.dc-nav-indicator {
  position: absolute; left: 12px; right: 12px; top: 0; z-index: 0;
  border-radius: 9px;
  background: var(--card);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-sm);
  transition: transform .42s var(--ease), height .42s var(--ease), opacity .2s ease;
  pointer-events: none;
}
.dc-app[data-theme='dark'] .dc-nav-indicator { background: var(--card-elevated); }

.dc-nav-item {
  position: relative; z-index: 1;
  display: flex; align-items: center; gap: 12px;
  width: 100%; height: 36px; padding: 0 10px; margin: 1px 0;
  border: 0; border-radius: 9px; background: transparent; cursor: pointer;
  font: inherit; font-size: 13.5px; font-weight: 500; text-align: left;
  color: var(--text-secondary);
  transition: background-color .15s ease, color .15s ease;
}
.dc-nav-item:hover { background: var(--hover); color: var(--text); }
.dc-nav-item.is-active { color: var(--text); background: transparent; }
.dc-nav-item.is-active .dc-nav-icon { color: var(--primary); }
.dc-nav-icon { position: relative; width: 20px; display: grid; place-items: center; flex-shrink: 0; transition: color .15s ease; }
.dc-nav-text { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.dc-nav-count {
  min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px;
  display: inline-flex; align-items: center; justify-content: center;
  background: var(--primary-solid); color: #fff; font-size: 11px; font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.dc-nav-dot {
  position: absolute; top: -2px; right: -2px; width: 7px; height: 7px; border-radius: 50%;
  background: var(--primary-solid); box-shadow: 0 0 0 2px var(--sidebar);
  opacity: 0; transform: scale(.4); transition: opacity .2s ease, transform .3s var(--ease);
}
.dc-sidebar[data-collapsed='true'] .dc-nav-dot { opacity: 1; transform: none; }

.dc-sidebar-foot { border-top: 1px solid var(--border); padding: 10px 12px; display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
.dc-sidebar[data-collapsed='true'] .dc-sidebar-foot { flex-direction: column; }
.dc-sidebar[data-collapsed='true'] .dc-user { flex: none; }
.dc-sidebar[data-collapsed='true'] .dc-user > .dc-fade-label { flex: 0 0 0 !important; width: 0; overflow: hidden; }
.dc-user {
  flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px;
  padding: 6px; border: 0; border-radius: 10px; background: transparent; cursor: pointer;
  font: inherit; text-align: left; color: inherit;
  transition: background-color .15s ease;
}
.dc-user:hover { background: var(--hover); }
.dc-avatar {
  width: 32px; height: 32px; border-radius: 50%; flex-shrink: 0;
  display: grid; place-items: center;
  background: var(--primary-tint); color: var(--primary);
  font-size: 12.5px; font-weight: 600; letter-spacing: .01em;
}
.dc-user-name { font-size: 13px; font-weight: 600; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dc-user-meta { font-size: 12px; color: var(--text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-transform: capitalize; }

/* ── icon button ── */
.dc-icon-btn {
  position: relative; width: 34px; height: 34px; flex-shrink: 0;
  display: grid; place-items: center; overflow: hidden;
  border: 1px solid transparent; border-radius: 9px; background: transparent;
  color: var(--text-secondary); cursor: pointer;
  transition: background-color .15s ease, color .15s ease, border-color .15s ease, transform .12s ease;
}
.dc-icon-btn:hover { background: var(--hover); color: var(--text); }
.dc-icon-btn:active { transform: scale(.94); }
.dc-icon-btn.is-danger:hover { color: var(--destructive); background: var(--destructive-tint); }
.dc-theme-icon { position: absolute; display: grid; place-items: center; transition: transform .5s var(--ease), opacity .3s ease; }
.dc-theme-icon[data-on='false'] { opacity: 0; transform: rotate(-90deg) scale(.5); }

/* ── main / topbar ── */
.dc-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.dc-topbar {
  position: sticky; top: var(--navbar-h, 0px); z-index: 30;
  height: 64px; display: flex; align-items: center; gap: 12px; padding: 0 32px;
  background: color-mix(in srgb, var(--bg) 82%, transparent);
  backdrop-filter: saturate(1.4) blur(10px);
  -webkit-backdrop-filter: saturate(1.4) blur(10px);
  border-bottom: 1px solid transparent;
  transition: border-color .2s ease, background-color .3s ease;
}
.dc-topbar.is-scrolled { border-bottom-color: var(--border); }
.dc-topbar-title { font-size: 14px; font-weight: 600; color: var(--text); letter-spacing: -0.005em; }
.dc-topbar-crumb { font-size: 14px; color: var(--text-muted); }
.dc-topbar-right { margin-left: auto; display: flex; align-items: center; gap: 8px; }
.dc-date { font-size: 13px; color: var(--text-muted); font-variant-numeric: tabular-nums; margin-right: 4px; }
.dc-menu-btn { display: none !important; }
.dc-content { flex: 1; padding: 12px 32px 64px; min-width: 0; }
/* fill "backwards": no transform is left behind after the entrance, so position:fixed children (exam lock screens, overlays) stay viewport-relative */
.dc-route { animation: dcRise .5s var(--ease) backwards; }

.dc-backdrop {
  position: fixed; top: var(--navbar-h, 0px); left: 0; right: 0; bottom: 0; z-index: 45;
  background: transparent; pointer-events: none;
}

@media (max-width: 960px) {
  .dc-sidebar { position: fixed; left: 0; top: var(--navbar-h, 0px); height: calc(100dvh - var(--navbar-h, 0px)); width: 280px !important; transform: translateX(-100%); }
  .dc-sidebar.is-open { transform: none; box-shadow: var(--shadow-lg); }
  .dc-sidebar .dc-fade-label { opacity: 1 !important; transform: none !important; pointer-events: auto !important; }
  .dc-sidebar .dc-group-label::after, .dc-sidebar .dc-nav-dot { opacity: 0 !important; }
  .dc-sidebar .dc-sidebar-foot { flex-direction: row !important; }
  .dc-collapse { display: none; }
  .dc-backdrop.is-open { pointer-events: auto; }
  .dc-menu-btn { display: grid !important; }
  .dc-topbar { padding: 0 16px; }
  .dc-content { padding: 8px 16px 48px; }
  .dc-date { display: none; }
}

/* ── page building blocks ── */
.dc-page { width: 100%; }
.dc-rise { animation: dcRise .6s var(--ease) backwards; animation-delay: calc(var(--d, 0) * 70ms); }

.dc-hero { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin: 8px 0 24px; }
.dc-eyebrow { font-size: 13px; color: var(--text-muted); margin-bottom: 6px; font-variant-numeric: tabular-nums; }
.dc-h1 { margin: 0; font-size: 28px; line-height: 1.15; font-weight: 600; letter-spacing: -0.028em; color: var(--text); }
.dc-lede { margin: 6px 0 0; font-size: 14px; color: var(--text-secondary); }

.dc-metrics-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); margin: 0 -1px -1px 0; }
.dc-metrics {
  background: var(--card);
  border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden;
  box-shadow: var(--shadow-sm); margin-bottom: 20px;
}
.dc-metric { background: var(--card); padding: 18px 20px 18px; min-width: 0; box-shadow: inset -1px 0 0 var(--border), inset 0 -1px 0 var(--border); transition: background-color .2s ease; }
.dc-metric:hover { background: color-mix(in srgb, var(--card) 96%, var(--text)); }
.dc-metric-label { display: flex; align-items: center; gap: 7px; font-size: 13px; color: var(--text-secondary); font-weight: 500; }
.dc-metric-label svg { color: var(--text-muted); }
.dc-metric-value { margin-top: 10px; font-size: 28px; line-height: 1.1; font-weight: 600; letter-spacing: -0.03em; color: var(--text); font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dc-metric-value small { font-size: 16px; font-weight: 500; color: var(--text-muted); margin-left: 1px; letter-spacing: -0.01em; }
.dc-metric-foot { margin-top: 6px; font-size: 12.5px; color: var(--text-muted); min-height: 18px; display: flex; align-items: center; gap: 6px; }

.dc-panel {
  background: var(--card); border: 1px solid var(--border); border-radius: var(--radius);
  box-shadow: var(--shadow-sm); min-width: 0;
  transition: border-color .2s ease, box-shadow .3s ease, background-color .3s ease;
}
.dc-panel-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 18px 20px 0; }
.dc-panel-title { margin: 0; font-size: 15px; font-weight: 600; letter-spacing: -0.01em; color: var(--text); display: flex; align-items: center; gap: 8px; }
.dc-panel-desc { margin: 3px 0 0; font-size: 13px; color: var(--text-muted); }
.dc-panel-body { padding: 16px 20px 20px; }
.dc-panel-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }

.dc-grid { display: grid; gap: 20px; margin-bottom: 20px; }
.dc-grid-2 { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.dc-grid-main { grid-template-columns: minmax(0, 1.65fr) minmax(0, 1fr); }
@media (max-width: 1080px) { .dc-grid-2, .dc-grid-main { grid-template-columns: minmax(0, 1fr); } }

/* standalone screens (admin pages, auth pages) */
.dc-screen {
  min-height: 100vh; padding: 28px 32px 64px; background: var(--bg); color: var(--text);
  font-family: 'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  font-feature-settings: 'cv11', 'ss01'; -webkit-font-smoothing: antialiased; box-sizing: border-box;
  transition: background-color .3s ease, color .3s ease;
}
.dc-screen *, .dc-screen *::before, .dc-screen *::after { box-sizing: border-box; }
.dc-content .dc-screen { min-height: 0; padding: 0; background: transparent; }
@media (max-width: 960px) { .dc-screen { padding: 20px 16px 48px; } }
.dc-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin: 4px 0 24px; animation: dcRise .5s var(--ease) both; }
.dc-head-title { margin: 0; font-size: 24px; line-height: 1.2; font-weight: 600; letter-spacing: -0.022em; color: var(--text); display: flex; align-items: center; gap: 10px; }
.dc-head-icon { width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center; background: var(--primary-tint); color: var(--primary); flex-shrink: 0; }
.dc-head-desc { margin: 6px 0 0; font-size: 14px; color: var(--text-secondary); max-width: 70ch; }
.dc-head-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

/* Auth screens (login, forced password change, profile completion).
   Two panes that fill the viewport below the NavBar; the form column keeps a readable line length. */
.dc-auth { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); min-height: calc(100vh - var(--navbar-h, 0px)); background: var(--card); color: var(--text);
  font-family: 'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; -webkit-font-smoothing: antialiased; }
.dc-auth *, .dc-auth *::before, .dc-auth *::after { box-sizing: border-box; }
.dc-auth-side { position: relative; overflow: hidden; background: #2A0B11; color: #F5EDEE; padding: 40px 44px; display: flex; flex-direction: column; justify-content: space-between; gap: 32px; }
.dc-auth-side img.dc-auth-photo { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: .38; }
.dc-auth-side > * { position: relative; }
.dc-auth-brand { display: flex; align-items: center; gap: 12px; }
.dc-auth-logo { width: 40px; height: 40px; border-radius: 10px; background: #fff; display: grid; place-items: center; flex-shrink: 0; overflow: hidden; }
.dc-auth-brand-name { font-size: 15px; font-weight: 600; letter-spacing: .02em; }
.dc-auth-brand-sub { font-size: 12.5px; color: rgba(245, 237, 238, .7); margin-top: 1px; }
.dc-auth-quote { font-size: 26px; line-height: 1.3; font-weight: 600; letter-spacing: -0.02em; margin: 0; max-width: 22ch; }
.dc-auth-meta { font-size: 12.5px; color: rgba(245, 237, 238, .65); }
.dc-auth-main { display: flex; flex-direction: column; padding: 28px 40px; }
.dc-auth-top { display: flex; justify-content: flex-end; align-items: center; gap: 8px; min-height: 36px; }
.dc-auth-body { flex: 1; display: flex; align-items: center; justify-content: center; padding: 32px 0; }
.dc-auth-form { width: 100%; max-width: 400px; display: flex; flex-direction: column; gap: 18px; animation: dcRise .5s var(--ease) both; }
.dc-auth-form.is-wide { max-width: 560px; }
.dc-auth-title { margin: 0; font-size: 26px; line-height: 1.2; font-weight: 600; letter-spacing: -0.022em; }
.dc-auth-desc { margin: 8px 0 0; font-size: 14px; line-height: 1.55; color: var(--text-secondary); }
.dc-auth-foot { font-size: 12px; color: var(--text-muted); text-align: center; }
.dc-auth .dc-input, .dc-auth .dc-select { height: 44px; font-size: 16px; }
.dc-auth .dc-btn-lg { height: 46px; font-size: 14.5px; justify-content: center; width: 100%; }
.dc-pw { position: relative; }
.dc-pw .dc-input { padding-right: 44px; }
.dc-pw-toggle { position: absolute; right: 4px; top: 50%; transform: translateY(-50%); width: 36px; height: 36px; border: 0; background: transparent; color: var(--text-muted); border-radius: 8px; display: grid; place-items: center; cursor: pointer; }
.dc-pw-toggle:hover { color: var(--text); background: var(--hover); }
.dc-pw-toggle:focus-visible { outline: 2px solid var(--primary); outline-offset: 1px; }
.dc-field-hint { font-size: 12.5px; color: var(--text-muted); }
.dc-form-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.dc-form-2 > .is-full { grid-column: 1 / -1; }
@media (max-width: 640px) { .dc-form-2 { grid-template-columns: minmax(0, 1fr); } }
.dc-field-hint[data-tone='danger'] { color: var(--destructive); }
@media (max-width: 900px) {
  .dc-auth { grid-template-columns: 1fr; }
  .dc-auth-side { padding: 22px 20px; }
  .dc-auth-side .dc-auth-quote, .dc-auth-side .dc-auth-meta { display: none; }
  .dc-auth-main { padding: 16px 20px 28px; }
}
.dc-tabs { display: flex; gap: 2px; border-bottom: 1px solid var(--border); margin-bottom: 20px; overflow-x: auto; }
.dc-tab { position: relative; height: 40px; padding: 0 14px; border: 0; background: transparent; cursor: pointer; font: inherit; font-size: 13.5px; font-weight: 500; color: var(--text-secondary); white-space: nowrap; display: inline-flex; align-items: center; gap: 7px; transition: color .15s ease; }
.dc-tab:hover { color: var(--text); }
.dc-tab.is-active { color: var(--text); }
.dc-tab.is-active::after { content: ""; position: absolute; left: 10px; right: 10px; bottom: -1px; height: 2px; border-radius: 2px; background: var(--primary); animation: dcGrow .3s var(--ease) both; }
.dc-textarea { min-height: 96px; padding: 10px 12px; height: auto; resize: vertical; line-height: 1.5; }
.dc-card-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 16px; }
.dc-card-link { transition: border-color .2s ease, box-shadow .2s ease, transform .2s var(--ease); }
.dc-card-link:hover { border-color: var(--border-strong); box-shadow: var(--shadow); transform: translateY(-1px); }
.dc-card-link:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }

/* buttons */
.dc-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 7px;
  height: 36px; padding: 0 14px; border-radius: 9px; border: 1px solid transparent;
  font: inherit; font-size: 13px; font-weight: 500; white-space: nowrap; cursor: pointer;
  transition: background-color .15s ease, border-color .15s ease, color .15s ease, box-shadow .15s ease, transform .12s ease, opacity .15s ease;
}
.dc-btn:active:not(:disabled) { transform: scale(.975); }
.dc-btn:disabled { opacity: .5; cursor: not-allowed; }
.dc-btn-sm { height: 30px; padding: 0 10px; font-size: 12.5px; border-radius: 8px; }
.dc-btn-primary { background: var(--primary-solid); color: #fff; box-shadow: inset 0 1px 0 rgba(255,255,255,.14), 0 1px 2px rgba(0,0,0,.14); }
.dc-btn-primary:hover:not(:disabled) { background: color-mix(in srgb, var(--primary-solid) 88%, #000); }
.dc-btn-secondary { background: var(--card); color: var(--text); border-color: var(--border); box-shadow: var(--shadow-sm); }
.dc-btn-secondary:hover:not(:disabled) { background: color-mix(in srgb, var(--card) 94%, var(--text)); border-color: var(--border-strong); }
.dc-btn-danger { background: var(--destructive-solid); color: #fff; box-shadow: 0 1px 2px rgba(0,0,0,.14); }
.dc-btn-danger:hover:not(:disabled) { background: color-mix(in srgb, var(--destructive-solid) 88%, #000); }
.dc-btn-ghost { background: transparent; color: var(--text-secondary); }
.dc-btn-ghost:hover:not(:disabled) { background: var(--hover); color: var(--text); }

/* form controls */
.dc-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.dc-field-label { font-size: 12.5px; font-weight: 500; color: var(--text-secondary); }
.dc-input, .dc-select {
  height: 36px; width: 100%; padding: 0 12px; border-radius: 9px;
  border: 1px solid var(--border); background: var(--card); color: var(--text);
  font: inherit; font-size: 13.5px; outline: none;
  transition: border-color .15s ease, box-shadow .15s ease, background-color .3s ease;
}
.dc-select { cursor: pointer; padding-right: 30px; appearance: none; -webkit-appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2378716C' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
  background-repeat: no-repeat; background-position: right 11px center; }
.dc-input::placeholder { color: var(--text-muted); }
.dc-input:hover, .dc-select:hover { border-color: var(--border-strong); }
.dc-input:focus, .dc-select:focus { border-color: var(--primary); box-shadow: 0 0 0 3px var(--ring); }
.dc-app .dc-input:focus-visible, .dc-app .dc-select:focus-visible { outline: none; }
.dc-input-wrap { position: relative; flex: 1; min-width: 0; }
.dc-input-wrap > svg { position: absolute; left: 11px; top: 50%; transform: translateY(-50%); color: var(--text-muted); pointer-events: none; }
.dc-input-wrap > .dc-input { padding-left: 34px; }
.dc-field > .dc-input-wrap { flex: none; }

/* badges */
.dc-badge {
  display: inline-flex; align-items: center; gap: 5px; height: 22px; padding: 0 8px;
  border-radius: 999px; font-size: 12px; font-weight: 500; white-space: nowrap;
  background: var(--track); color: var(--text-secondary);
}
.dc-badge[data-tone='primary'] { background: var(--primary-tint); color: var(--primary); }
.dc-badge[data-tone='success'] { background: var(--success-tint); color: var(--success); }
.dc-badge[data-tone='warning'] { background: var(--warning-tint); color: var(--warning); }
.dc-badge[data-tone='danger']  { background: var(--destructive-tint); color: var(--destructive); }
.dc-badge[data-tone='info']    { background: var(--info-tint); color: var(--info); }

/* progress bars */
.dc-bar { position: relative; height: 6px; border-radius: 999px; background: var(--track); overflow: hidden; }
.dc-bar-fill {
  position: absolute; inset: 0 auto 0 0; border-radius: inherit; background: var(--primary);
  transform-origin: left center; animation: dcGrow 1s var(--ease) both;
  animation-delay: calc(var(--d, 0) * 60ms + 150ms);
  transition: width .6s var(--ease);
}
.dc-bar-fill[data-tone='success'] { background: var(--success); }
.dc-bar-fill[data-tone='warning'] { background: var(--warning); }
.dc-bar-fill[data-tone='danger']  { background: var(--destructive); }
.dc-bar-fill[data-tone='info']    { background: var(--info); }
.dc-bar-fill[data-tone='muted']   { background: var(--text-muted); }

/* live dot */
.dc-live { position: relative; width: 7px; height: 7px; border-radius: 50%; background: var(--success); flex-shrink: 0; }
.dc-live::after { content: ""; position: absolute; inset: 0; border-radius: inherit; background: inherit; animation: dcPing 1.8s cubic-bezier(0, 0, .2, 1) infinite; }
.dc-live[data-tone='primary'] { background: var(--primary); }
.dc-live[data-tone='muted'] { background: var(--text-muted); }
.dc-live[data-tone='muted']::after { display: none; }

/* lists */
.dc-list { display: flex; flex-direction: column; }
.dc-list-row { display: flex; align-items: center; gap: 12px; padding: 12px 0; border-top: 1px solid var(--border); min-width: 0; }
.dc-list-row:first-child { border-top: 0; padding-top: 2px; }
.dc-list-row:last-child { padding-bottom: 0; }
.dc-list-title { font-size: 13.5px; font-weight: 500; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dc-list-sub { font-size: 12.5px; color: var(--text-muted); margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* table */
.dc-table-wrap { overflow: auto; max-height: 420px; border: 1px solid var(--border); border-radius: var(--radius-sm); }
.dc-table { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 13px; }
.dc-table th {
  position: sticky; top: 0; z-index: 1; text-align: left; white-space: nowrap;
  padding: 10px 14px; font-size: 12px; font-weight: 500; color: var(--text-muted);
  background: color-mix(in srgb, var(--card) 96%, var(--text)); border-bottom: 1px solid var(--border);
}
.dc-table td { padding: 11px 14px; color: var(--text); border-bottom: 1px solid var(--border); vertical-align: middle; white-space: nowrap; }
.dc-table tbody tr:last-child td { border-bottom: 0; }
.dc-table tbody tr { transition: background-color .12s ease; }
.dc-table tbody tr:hover { background: var(--hover); }
.dc-table tbody tr.is-clickable { cursor: pointer; }
.dc-table tbody tr.is-selected { background: var(--primary-tint); }
.dc-table tbody tr.is-checked { background: color-mix(in srgb, var(--primary-tint) 70%, transparent); }
.dc-table input[type='checkbox'] { accent-color: var(--primary-solid); width: 15px; height: 15px; cursor: pointer; }
.dc-cell-input { height: 30px; padding: 0 8px; border-radius: 7px; border: 1px solid var(--primary); background: var(--card); color: var(--text); font: inherit; font-size: 13px; width: 100%; min-width: 90px; outline: none; transition: box-shadow .15s ease; }
.dc-cell-input:focus { box-shadow: 0 0 0 3px var(--ring); }

.dc-role-table th { position: static; background: transparent; padding: 0 0 8px; }
.dc-role-table th + th, .dc-role-table td + td { padding-left: 16px; }
.dc-role-table td { padding: 12px 0; }
.dc-role-table tbody tr:hover { background: transparent; }

/* inline bars (selection / confirm) */
.dc-inline {
  display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
  margin-top: 14px; padding: 10px 12px 10px 14px; border-radius: var(--radius-sm);
  background: color-mix(in srgb, var(--card) 96%, var(--text)); border: 1px solid var(--border);
  font-size: 13px; line-height: 1.5; color: var(--text);
  animation: dcSlideDown .3s var(--ease) both;
}
.dc-inline[data-tone='info'] { background: var(--info-tint); border-color: color-mix(in srgb, var(--info) 35%, transparent); }
.dc-inline[data-tone='success'] { background: var(--success-tint); border-color: color-mix(in srgb, var(--success) 35%, transparent); }
.dc-inline[data-tone='danger'] { background: var(--destructive-tint); border-color: color-mix(in srgb, var(--destructive) 35%, transparent); }
.dc-inline[data-tone='warning'] { background: var(--warning-tint); border-color: color-mix(in srgb, var(--warning) 35%, transparent); }
.dc-inline-text { flex: 1; min-width: 200px; font-size: 13px; font-weight: 500; color: var(--text); }

.dc-alert { display: flex; align-items: center; gap: 10px; padding: 11px 14px; margin-bottom: 20px; border-radius: var(--radius-sm); font-size: 13.5px; color: var(--text);
  background: var(--destructive-tint); border: 1px solid color-mix(in srgb, var(--destructive) 30%, transparent); animation: dcSlideDown .3s var(--ease) both; }
.dc-alert > svg { color: var(--destructive); flex-shrink: 0; }

/* empty + skeleton */
.dc-empty { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 36px 16px; }
.dc-empty-icon { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; background: var(--track); color: var(--text-muted); margin-bottom: 12px; }
.dc-empty-title { font-size: 14px; font-weight: 500; color: var(--text); }
.dc-empty-hint { font-size: 13px; color: var(--text-muted); margin-top: 4px; max-width: 320px; }

.dc-skel {
  border-radius: 6px;
  background: linear-gradient(90deg, var(--track) 0%, color-mix(in srgb, var(--track) 55%, var(--card)) 50%, var(--track) 100%);
  background-size: 200% 100%;
  animation: dcShimmer 1.6s ease-in-out infinite;
}

/* toast */
.dc-toast {
  position: fixed; top: calc(var(--navbar-h, 0px) + 16px); right: 16px; z-index: 9999; max-width: 380px;
  display: flex; align-items: center; gap: 10px; padding: 12px 14px;
  background: var(--card-elevated); color: var(--text); font-size: 13.5px; font-weight: 500;
  border: 1px solid var(--border); border-radius: 12px; box-shadow: var(--shadow-lg);
  animation: dcToast .35s var(--ease) both;
}

.dc-toast-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; background: var(--success); box-shadow: 0 0 0 4px var(--success-tint); }
.dc-toast-dot[data-tone='danger'] { background: var(--destructive); box-shadow: 0 0 0 4px var(--destructive-tint); }
@media (max-width: 600px) { .dc-topbar-crumb { display: none; } }

.dc-divider { height: 1px; background: var(--border); margin: 16px 0; border: 0; }
.dc-muted { color: var(--text-muted); }
.dc-num { font-variant-numeric: tabular-nums; }

@media (prefers-reduced-motion: reduce) {
  .dc-app *, .dc-app *::before, .dc-app *::after {
    animation-duration: .01ms !important; animation-iteration-count: 1 !important;
    animation-delay: 0ms !important; transition-duration: .01ms !important;
  }
}
/* Full-page view that replaces a modal: opaque, sits under the global NavBar (§2/§3). */
.dc-overlay-page { position: fixed; top: var(--navbar-h, 0px); left: 0; right: 0; bottom: 0; z-index: 900; overflow-y: auto; background: var(--bg); color: var(--text); animation: dcRise .3s var(--ease) backwards; }
.dc-overlay-page > .dc-screen, .dc-content .dc-overlay-page > .dc-screen { min-height: 100%; padding: 28px 32px 64px; background: var(--bg); }
@media (max-width: 960px) { .dc-overlay-page > .dc-screen, .dc-content .dc-overlay-page > .dc-screen { padding: 20px 16px 48px; } }
/* Non-blocking confirm: toast-positioned, no backdrop. */
.dc-confirm { position: fixed; top: calc(var(--navbar-h, 0px) + 16px); right: 16px; z-index: 10000; width: min(420px, calc(100vw - 32px));
  padding: 16px; background: var(--card-elevated); color: var(--text); border: 1px solid var(--border); border-radius: 12px; box-shadow: var(--shadow-lg);
  animation: dcToast .3s var(--ease) both; }
.dc-confirm-msg { display: flex; gap: 10px; font-size: 13.5px; line-height: 1.5; white-space: pre-line; }
.dc-confirm-msg > svg { flex-shrink: 0; margin-top: 2px; color: var(--warning); }
.dc-confirm[data-danger='true'] .dc-confirm-msg > svg { color: var(--destructive); }
.dc-confirm-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; }

/* Centered single-card screen (public link pages, loading/error states). */
.dc-center { min-height: calc(100vh - var(--navbar-h, 0px)); display: flex; align-items: center; justify-content: center; padding: 24px; background: var(--bg); color: var(--text); }
.dc-center-card { width: min(440px, 100%); text-align: center; background: var(--card); border: 1px solid var(--border); border-radius: var(--radius); padding: 32px 28px; box-shadow: var(--shadow-sm); animation: dcRise .4s var(--ease) both; }
.dc-center-icon { width: 44px; height: 44px; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; background: var(--hover); color: var(--text-secondary); margin-bottom: 14px; }
.dc-center-icon[data-tone='danger'] { background: var(--destructive-tint); color: var(--destructive); }
.dc-center-title { margin: 0 0 6px; font-size: 17px; font-weight: 600; letter-spacing: -0.01em; }
.dc-center-msg { margin: 0; color: var(--text-secondary); font-size: 14px; line-height: 1.55; }

/* Toggle switch */
.dc-switch { position: relative; width: 36px; height: 20px; flex-shrink: 0; border-radius: 999px; border: 0; padding: 0; cursor: pointer;
  background: var(--track, var(--border-strong)); transition: background .18s var(--ease); }
.dc-switch[aria-checked='true'] { background: var(--primary); }
.dc-switch::after { content: ""; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff;
  box-shadow: 0 1px 2px rgb(0 0 0 / .25); transition: transform .18s var(--ease); }
.dc-switch[aria-checked='true']::after { transform: translateX(16px); }
.dc-switch:disabled { opacity: .5; cursor: not-allowed; }
.dc-switch:focus-visible { outline: 2px solid var(--ring, var(--primary)); outline-offset: 2px; }

`;

export function useDashboardStyles() {
  if (typeof document === "undefined") return;
  if (!document.getElementById("dc-kit-font")) {
    const link = document.createElement("link");
    link.id = "dc-kit-font";
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap";
    document.head.appendChild(link);
  }
  if (!document.getElementById("dc-kit")) {
    const el = document.createElement("style");
    el.id = "dc-kit";
    el.textContent = CSS;
    document.head.appendChild(el);
  }
}

/* ── helpers ── */
export const initials = (name = "") =>
  String(name).trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "U";

export const greeting = (date = new Date()) => {
  const h = date.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
};

export const longDate = (date = new Date()) =>
  date.toLocaleDateString("en-KE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/* Counts from the previous value to the new one, so polling doesn't reset it to 0. */
export function AnimatedNumber({ value = 0, duration = 800, format = (n) => n.toLocaleString() }) {
  const target = Number(value) || 0;
  const [display, setDisplay] = useState(prefersReducedMotion() ? target : 0);
  const fromRef = useRef(prefersReducedMotion() ? target : 0);

  useEffect(() => {
    if (prefersReducedMotion()) { setDisplay(target); fromRef.current = target; return; }
    const from = fromRef.current;
    if (from === target) return;
    let raf;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const v = Math.round(from + (target - from) * eased);
      setDisplay(v);
      fromRef.current = v;
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return <>{format(display)}</>;
}

/* ── small components ── */
export function Button({ variant = "secondary", size, Icon, children, className = "", loading, ...rest }) {
  return (
    <button
      type="button"
      className={`dc-btn dc-btn-${variant}${size === "sm" ? " dc-btn-sm" : ""} ${className}`}
      {...rest}
    >
      {loading ? <span className="dc-spin" style={{ display: "inline-flex" }}><Spinner /></span> : Icon && <Icon size={size === "sm" ? 14 : 15} strokeWidth={2} />}
      {children}
    </button>
  );
}

function Spinner() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <path d="M21 12a9 9 0 1 1-6.2-8.55" />
    </svg>
  );
}

export const Badge = ({ tone, children, style }) => (
  <span className="dc-badge" data-tone={tone} style={style}>{children}</span>
);

export const ProgressBar = ({ value = 0, max = 100, tone, delay = 0, height }) => {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="dc-bar" style={height ? { height } : undefined}>
      <div className="dc-bar-fill" data-tone={tone} style={{ width: `${pct}%`, "--d": delay }} />
    </div>
  );
};

export const Skeleton = ({ w = "100%", h = 14, r, style }) => (
  <div className="dc-skel" style={{ width: w, height: h, borderRadius: r, ...style }} />
);

export const EmptyState = ({ Icon = Inbox, title, hint, children }) => (
  <div className="dc-empty">
    <div className="dc-empty-icon"><Icon size={18} strokeWidth={2} /></div>
    <div className="dc-empty-title">{title}</div>
    {hint && <div className="dc-empty-hint">{hint}</div>}
    {children && <div style={{ marginTop: 14 }}>{children}</div>}
  </div>
);

export function Panel({ title, Icon, desc, actions, children, className = "", style, bodyStyle, delay, ...rest }) {
  return (
    <section
      className={`dc-panel${delay !== undefined ? " dc-rise" : ""} ${className}`}
      style={{ ...(delay !== undefined ? { "--d": delay } : null), ...style }}
      {...rest}
    >
      {(title || actions) && (
        <div className="dc-panel-head">
          <div style={{ minWidth: 0 }}>
            {title && <h3 className="dc-panel-title">{Icon && <Icon size={16} strokeWidth={2} color="var(--text-muted)" />}{title}</h3>}
            {desc && <p className="dc-panel-desc">{desc}</p>}
          </div>
          {actions && <div className="dc-panel-actions">{actions}</div>}
        </div>
      )}
      <div className="dc-panel-body" style={bodyStyle}>{children}</div>
    </section>
  );
}

export function MetricStrip({ items, loading, delay = 0 }) {
  return (
    <section className="dc-metrics dc-rise" style={{ "--d": delay }} aria-label="Summary">
      <div className="dc-metrics-grid">
      {loading
        ? items.map((_, i) => (
            <div key={i} className="dc-metric">
              <Skeleton w="55%" h={12} />
              <Skeleton w="45%" h={26} style={{ marginTop: 14 }} />
              <Skeleton w="35%" h={10} style={{ marginTop: 10 }} />
            </div>
          ))
        : items.map(({ label, value, suffix, Icon, foot }) => (
            <div key={label} className="dc-metric">
              <div className="dc-metric-label">{Icon && <Icon size={14} strokeWidth={2} />}{label}</div>
              <div className="dc-metric-value">
                {typeof value === "number" ? <AnimatedNumber value={value} /> : value}
                {suffix && <small>{suffix}</small>}
              </div>
              <div className="dc-metric-foot">{foot}</div>
            </div>
          ))}
      </div>
    </section>
  );
}

export function ThemeToggle({ theme, onToggle }) {
  const dark = theme === "dark";
  return (
    <button
      type="button"
      className="dc-icon-btn"
      onClick={onToggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      aria-pressed={dark}
      title={dark ? "Light mode" : "Dark mode"}
    >
      <span className="dc-theme-icon" data-on={String(!dark)}><Moon size={16} strokeWidth={2} /></span>
      <span className="dc-theme-icon" data-on={String(dark)}><Sun size={16} strokeWidth={2} /></span>
    </button>
  );
}

export function Toast({ toast }) {
  if (!toast) return null;
  const err = toast.type === "error";
  return (
    <div className="dc-toast" role="status" aria-live="polite" key={toast.id}>
      <span className="dc-toast-dot" data-tone={err ? "danger" : "success"} />
      <span>{toast.msg}</span>
    </div>
  );
}

/* Standalone page wrapper — gives a route the dashboard's look outside the shells. */
export function Screen({ children, className = "", style, ...rest }) {
  useDashboardStyles();
  return <div className={`dc-screen ${className}`} style={style} {...rest}>{children}</div>;
}

export function PageHeader({ title, desc, Icon, actions, children }) {
  return (
    <header className="dc-head">
      <div style={{ minWidth: 0 }}>
        <h1 className="dc-head-title">
          {Icon && <span className="dc-head-icon"><Icon size={18} strokeWidth={2} /></span>}
          {title}
        </h1>
        {desc && <p className="dc-head-desc">{desc}</p>}
        {children}
      </div>
      {actions && <div className="dc-head-actions">{actions}</div>}
    </header>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="dc-tabs" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={value === t.key}
          className={`dc-tab${value === t.key ? " is-active" : ""}`}
          onClick={() => onChange(t.key)}
        >
          {t.Icon && <t.Icon size={15} strokeWidth={2} />}{t.label}
          {t.count != null && <span className="dc-badge" style={{ height: 19, fontSize: 11 }}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}


/* Full-viewport sign-in style layout. `side` overrides the brand panel content. */
export function AuthScreen({ brand = "DORAVO CORE", tagline = "Moving Education Forward", logoSrc, photoSrc, statement, top, wide, children }) {
  useDashboardStyles();
  const [photoOk, setPhotoOk] = useState(true);
  const [logoOk, setLogoOk] = useState(true);
  return (
    <div className="dc-auth">
      <aside className="dc-auth-side">
        {photoSrc && photoOk && <img className="dc-auth-photo" src={photoSrc} alt="" aria-hidden="true" onError={() => setPhotoOk(false)} />}
        <div className="dc-auth-brand">
          <div className="dc-auth-logo">
            {logoSrc && logoOk ? <img src={logoSrc} alt="" onError={() => setLogoOk(false)} style={{ width: 26, height: 26, objectFit: "contain" }} /> : <GraduationCap size={20} color="#8B1E2D" />}
          </div>
          <div>
            <div className="dc-auth-brand-name">{brand}</div>
            {tagline && <div className="dc-auth-brand-sub">{tagline}</div>}
          </div>
        </div>
        {statement && <p className="dc-auth-quote">{statement}</p>}
        <div className="dc-auth-meta">© {new Date().getFullYear()} Doravocore. All rights reserved.</div>
      </aside>
      <main className="dc-auth-main">
        <div className="dc-auth-top">{top}</div>
        <div className="dc-auth-body">
          <div className={`dc-auth-form${wide ? " is-wide" : ""}`}>{children}</div>
        </div>
      </main>
    </div>
  );
}

export function PasswordField({ id, label, value, onChange, autoComplete = "current-password", hint, ...rest }) {
  const [show, setShow] = useState(false);
  return (
    <label className="dc-field" htmlFor={id}>
      <span className="dc-field-label">{label}</span>
      <div className="dc-pw">
        <input id={id} className="dc-input" type={show ? "text" : "password"} value={value} onChange={onChange} autoComplete={autoComplete} {...rest} />
        <button type="button" className="dc-pw-toggle" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}>
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
      {hint && <span className="dc-field-hint">{hint}</span>}
    </label>
  );
}

/* ══════════════════════════════════════════════
   AppShell — sidebar + top bar shared by all portals
   groups:   [{ label, items: [{ key, label, Icon, badge }] }]
   isActive: (item) => boolean
══════════════════════════════════════════════ */
export function AppShell({
  theme, onToggleTheme,
  brand = { title: "Doravocore", subtitle: "" },
  groups = [], isActive, onNavigate, onIntent,
  user = {}, onLogout,
  title, headerRight, routeKey, children,
}) {
  useDashboardStyles();

  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("dc-sidebar-collapsed") === "1");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const navRef = useRef(null);
  const itemRefs = useRef({});
  const [indicator, setIndicator] = useState({ top: 0, height: 0, visible: false });

  const activeItem = groups.flatMap((g) => g.items).find((i) => isActive?.(i));
  const activeKey = activeItem?.key;

  useEffect(() => { localStorage.setItem("dc-sidebar-collapsed", collapsed ? "1" : "0"); }, [collapsed]);
  useEffect(() => { setMobileOpen(false); }, [routeKey]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e) => { if (e.key === "Escape") setMobileOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const groupSig = groups.map((g) => g.items.map((i) => i.key).join(",")).join("|");
  useLayoutEffect(() => {
    const measure = () => {
      const el = activeKey ? itemRefs.current[activeKey] : null;
      if (!el) { setIndicator((p) => ({ ...p, visible: false })); return; }
      setIndicator({ top: el.offsetTop, height: el.offsetHeight, visible: true });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [activeKey, groupSig, collapsed]);

  return (
    <div className="dc-app" data-theme={theme}>
      <div className={`dc-backdrop${mobileOpen ? " is-open" : ""}`} onClick={() => setMobileOpen(false)} aria-hidden="true" />

      <aside
        className={`dc-sidebar${mobileOpen ? " is-open" : ""}`}
        data-collapsed={String(collapsed)}
        aria-label="Sidebar"
      >
        <button
          type="button"
          className="dc-collapse"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <ChevronLeft size={14} strokeWidth={2.2} />
        </button>

        <div className="dc-sidebar-inner">
          <div className="dc-brand">
            <div className="dc-logo"><GraduationCap size={18} strokeWidth={2} /></div>
            <div className="dc-brand-text dc-fade-label">
              <div className="dc-brand-title">{brand.title}</div>
              {brand.subtitle && <div className="dc-brand-sub">{brand.subtitle}</div>}
            </div>
            <button
              type="button"
              className="dc-icon-btn dc-menu-btn"
              style={{ marginLeft: "auto" }}
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
            >
              <X size={18} />
            </button>
          </div>

          <nav ref={navRef} className="dc-nav" aria-label="Main navigation">
            <div
              className="dc-nav-indicator"
              style={{
                transform: `translateY(${indicator.top}px)`,
                height: indicator.height,
                opacity: indicator.visible ? 1 : 0,
              }}
            />
            {groups.map((group) => (
              <div key={group.label} className="dc-group">
                <div className="dc-group-label"><span className="dc-fade-label">{group.label}</span></div>
                {group.items.map((item) => {
                  const active = item.key === activeKey;
                  const { Icon } = item;
                  return (
                    <button
                      key={item.key}
                      ref={(el) => { itemRefs.current[item.key] = el; }}
                      type="button"
                      className={`dc-nav-item${active ? " is-active" : ""}`}
                      onClick={() => { onNavigate?.(item); setMobileOpen(false); }}
                      onPointerEnter={() => onIntent?.(item)}
                      onFocus={() => onIntent?.(item)}
                      onTouchStart={() => onIntent?.(item)}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? item.label : undefined}
                    >
                      <span className="dc-nav-icon">
                        <Icon size={17} strokeWidth={active ? 2.2 : 1.9} />
                        {item.badge > 0 && <span className="dc-nav-dot" />}
                      </span>
                      <span className="dc-nav-text dc-fade-label">{item.label}</span>
                      {item.badge > 0 && (
                        <span className="dc-nav-count dc-fade-label">{item.badge > 99 ? "99+" : item.badge}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="dc-sidebar-foot">
            <button
              type="button"
              className="dc-user"
              onClick={user.onClick}
              title={collapsed ? `${user.name || ""} · ${user.meta || ""}` : undefined}
              aria-label={`Signed in as ${user.name || "user"}. Open profile.`}
            >
              <span className="dc-avatar">{initials(user.name)}</span>
              <span className="dc-fade-label" style={{ minWidth: 0, flex: 1 }}>
                <div className="dc-user-name">{user.name || "User"}</div>
                {user.meta && <div className="dc-user-meta">{user.meta}</div>}
              </span>
            </button>
            <button
              type="button"
              className="dc-icon-btn is-danger"
              onClick={onLogout}
              aria-label="Log out"
              title="Log out"
            >
              <LogOut size={16} strokeWidth={2} />
            </button>
          </div>
        </div>
      </aside>

      <div className="dc-main">
        <header className={`dc-topbar${scrolled ? " is-scrolled" : ""}`}>
          <button
            type="button"
            className="dc-icon-btn dc-menu-btn"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={18} />
          </button>
          <span className="dc-topbar-crumb">{brand.subtitle || brand.title}</span>
          <span className="dc-topbar-crumb" aria-hidden="true">/</span>
          <span className="dc-topbar-title">{title || activeItem?.label || "Dashboard"}</span>
          <div className="dc-topbar-right">
            {headerRight}
            <span className="dc-date">
              {new Date().toLocaleDateString("en-KE", { weekday: "short", day: "numeric", month: "short" })}
            </span>
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          </div>
        </header>

        <main className="dc-content">
          <div key={routeKey} className="dc-route">{children}</div>
        </main>
      </div>
    </div>
  );
}

/* ── Modal replacement ──────────────────────────────────────────────
   Renders `children` as an opaque full-screen page under the NavBar.
   Drop-in for `<Modal title onClose>`; any `maxWidth` prop is ignored on purpose (§2). */
export function PageOverlay({ title, desc, Icon, onClose, backLabel = "Back", actions, children, maxWidth: _ignored, ...rest }) {
  useDashboardStyles();
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape" && onClose) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="dc-overlay-page" role="region" aria-label={typeof title === "string" ? title : undefined} {...rest}>
      <div className="dc-screen">
        <PageHeader
          title={title}
          desc={desc}
          Icon={Icon}
          actions={<>{actions}{onClose && <Button Icon={ArrowLeft} onClick={onClose}>{backLabel}</Button>}</>}
        />
        <Panel>{children}</Panel>
      </div>
    </div>
  );
}

/* ── Native confirm() replacement ──────────────────────────────────────
   const askConfirm = useConfirm();  if (!(await askConfirm("Delete?", { confirmLabel: "Delete", danger: true }))) return;
   Wrap the page in <ConfirmProvider>. Without a provider the action is refused (resolves false). */
const ConfirmCtx = createContext(null);

export function ConfirmProvider({ children }) {
  const [req, setReq] = useState(null);
  const ask = useCallback((message, opts = {}) => new Promise((resolve) => {
    setReq((prev) => { if (prev) prev.resolve(false); return { message, ...opts, resolve }; });
  }), []);
  const close = (v) => { if (req) req.resolve(v); setReq(null); };
  useEffect(() => {
    if (!req) return undefined;
    const onKey = (e) => { if (e.key === "Escape") close(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <ConfirmCtx.Provider value={ask}>
      {children}
      {req && (
        <div className="dc-confirm" role="alertdialog" aria-live="assertive" data-danger={String(!!req.danger)}>
          <div className="dc-confirm-msg"><AlertTriangle size={16} /><span>{req.message}</span></div>
          <div className="dc-confirm-actions">
            <Button size="sm" onClick={() => close(false)}>{req.cancelLabel || "Cancel"}</Button>
            <Button size="sm" variant={req.danger ? "danger" : "primary"} autoFocus onClick={() => close(true)}>{req.confirmLabel || "Confirm"}</Button>
          </div>
        </div>
      )}
    </ConfirmCtx.Provider>
  );
}

export function useConfirm() {
  const ask = useContext(ConfirmCtx);
  return ask || (() => {
    console.error("useConfirm() needs a <ConfirmProvider> above it; action cancelled.");
    return Promise.resolve(false);
  });
}

/* Loading / error / message card centred on the page. */
export function StatusCard({ loading, error, Icon, title, message, children }) {
  useDashboardStyles();
  const Glyph = Icon || (error ? AlertTriangle : null);
  return (
    <div className="dc-center">
      <div className="dc-center-card" role={error ? "alert" : "status"} aria-live="polite">
        {loading ? (
          <span className="dc-center-icon"><span className="dc-spin" style={{ display: "inline-flex" }}><Spinner /></span></span>
        ) : Glyph ? (
          <span className="dc-center-icon" data-tone={error ? "danger" : undefined}><Glyph size={20} /></span>
        ) : null}
        {title && <h1 className="dc-center-title">{title}</h1>}
        {message && <p className="dc-center-msg">{message}</p>}
        {children && <div style={{ marginTop: 18 }}>{children}</div>}
      </div>
    </div>
  );
}

export function Switch({ checked, onChange, label, disabled, title, ...rest }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={!!checked}
      aria-label={label}
      title={title}
      disabled={disabled}
      className="dc-switch"
      onClick={() => !disabled && onChange?.(!checked)}
      {...rest}
    />
  );
}
