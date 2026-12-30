/* =========================================================================
   GUIDES BUTTON + LIST FOR THE PORTALS OUTSIDE THE SCHOOL MENU (update 50)
   Teacher Docs, the contributors' studio, Live Classes for the public and Doravo Finance.
   <PortalGuides portal="docs" plain />  plain = a bare <button> that takes the look of the
   portal's own top bar (.td-nav / .lp-nav); otherwise a DashboardKit Button.
   The list opens beside the button: "For this page" first, then every guide by category,
   each with Show me (Doravo plays it) and Guide me (Doravo points, you do it).
   Opens by itself when the address has ?guides=1 (the player's "More guides").
========================================================================= */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import {
  LifeBuoy, X, Play, MousePointerClick, UserRound, ClipboardList, PenLine, NotebookPen, BookOpen, Download, Receipt,
  Settings, FileText, Wallet, Radio, Search, Coins, KeyRound, LineChart, Store, Compass, LogIn, PartyPopper, Image, Server, School, Send, Gift, HeartPulse,
} from "lucide-react";
import { Button } from "../components/dashboard/DashboardKit";
import { PORTAL_GUIDES, PORTAL_CATEGORY_ORDER, portalGuideMinutes } from "./guidesPortals";
import { STANDALONE_PORTALS } from "./standalonePortals";
import { guideState } from "./guideState";
import { guideCovers, startsOn } from "./guideEngine";

const ICONS = { UserRound, ClipboardList, PenLine, NotebookPen, BookOpen, Download, Receipt, Settings, FileText, Wallet, Radio, Search, Coins, KeyRound, LineChart, Store, LogIn, PartyPopper, Image, Server, School, Send, MousePointerClick, Gift, HeartPulse };

export default function PortalGuides({ portal, plain = false, className = "" }) {
  const [open, setOpen] = useState(false);
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const wrap = useRef(null);
  const panel = useRef(null);
  const info = STANDALONE_PORTALS[portal];

  // the player's "More guides" comes back with ?guides=1: open the list and tidy the address
  const asked = new URLSearchParams(search).get("guides") === "1";
  useEffect(() => {
    if (!asked) return;
    const q = new URLSearchParams(search); q.delete("guides");
    const rest = q.toString();
    navigate({ pathname, search: rest ? `?${rest}` : "" }, { replace: true });
    setTimeout(() => setOpen(true), 0);
  }, [asked, search, pathname, navigate]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    const onDown = (e) => { if (wrap.current?.contains(e.target) || panel.current?.contains(e.target)) return; setOpen(false); };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => { window.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onDown); };
  }, [open]);

  const all = useMemo(() => PORTAL_GUIDES.filter((g) => g.portal === portal), [portal]);
  const here = useMemo(() => all.filter((g) => guideCovers(g, pathname) && pathname.toLowerCase() !== String(info?.home || "").toLowerCase()), [all, pathname, info]);
  const groups = useMemo(() => {
    const order = PORTAL_CATEGORY_ORDER[portal] || [];
    const cats = [...new Set([...order, ...all.map((g) => g.cat)])];
    const shown = new Set(here.map((g) => g.id)); // "For this page" ones are not listed twice
    return cats.map((c) => ({ cat: c, items: all.filter((g) => g.cat === c && !shown.has(g.id)) })).filter((x) => x.items.length);
  }, [all, portal, here]);

  if (!info || !all.length) return null;
  const start = (g, mode) => { setOpen(false); guideState.start(g.id, mode, g.portal); };
  const toggle = () => setOpen((v) => !v);

  return (
    <span className="pg-wrap" ref={wrap}>
      <style>{CSS}</style>
      {plain ? (
        <button type="button" className={className} onClick={toggle} aria-expanded={open} data-guide="portal-guides" title="Guides: see how to do things">
          <LifeBuoy size={15} /> <span>Guides</span>
        </button>
      ) : (
        <Button Icon={LifeBuoy} onClick={toggle} aria-expanded={open} data-guide="portal-guides" title="Guides: see how to do things">Guides</Button>
      )}
      {/* in <body>: a blurred sticky header would otherwise hold the fixed panel inside it */}
      {open && createPortal(
        <div className="pg-panel" ref={panel} role="dialog" aria-label={`Guides for ${info.label}`}>
          <div className="pg-head">
            <span className="pg-head-icon"><Compass size={18} /></span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <b>Guides</b>
              <span className="pg-muted">{info.label}: Doravo shows you on the real screen.</span>
            </div>
            <button type="button" className="pg-x" onClick={() => setOpen(false)} aria-label="Close guides"><X size={16} /></button>
          </div>
          <p className="pg-muted pg-intro"><b>Show me</b> plays the guide by itself. <b>Guide me</b> points at each step and waits while you do it. Nothing is saved or paid for you.</p>
          {here.length > 0 && (
            <section>
              <h4 className="pg-cat">For this page</h4>
              {here.map((g) => <Item key={`h${g.id}`} g={g} onStart={start} on={startsOn(g, pathname)} />)}
            </section>
          )}
          {groups.map((x) => (
            <section key={x.cat}>
              <h4 className="pg-cat">{x.cat}</h4>
              {x.items.map((g) => <Item key={g.id} g={g} onStart={start} on={startsOn(g, pathname)} />)}
            </section>
          ))}
        </div>,
        document.body,
      )}
    </span>
  );
}

function Item({ g, onStart, on }) {
  const Icon = ICONS[g.icon] || LifeBuoy;
  return (
    <div className="pg-item">
      <span className="pg-icon"><Icon size={17} /></span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <b className="pg-title">{g.title}</b>
        <span className="pg-muted">{g.summary}</span>
        <span className="pg-meta">{g.steps.length} steps · about {portalGuideMinutes(g)} min{on ? " · starts on this page" : ""}</span>
        <span className="pg-btns">
          <button type="button" className="pg-btn is-primary" onClick={() => onStart(g, "auto")}><Play size={14} /> Show me</button>
          <button type="button" className="pg-btn" onClick={() => onStart(g, "guide")}><MousePointerClick size={14} /> Guide me</button>
        </span>
      </div>
    </div>
  );
}

const CSS = `
.pg-wrap { position: relative; display: inline-flex; }
.pg-panel { position: fixed; z-index: 1100; top: calc(var(--guide-dock-h, 0px) + 60px); right: 12px; width: min(440px, calc(100vw - 24px));
  max-height: calc(100vh - var(--guide-dock-h, 0px) - 76px); overflow-y: auto; background: var(--surface, #fff); color: var(--text, #1c1917);
  border: 1px solid var(--border, #e7e5e4); border-radius: 14px; box-shadow: 0 18px 50px rgba(0,0,0,.18); padding: 14px; text-align: left; font-size: 14px; }
.pg-head { display: flex; align-items: flex-start; gap: 10px; }
.pg-head b { display: block; font-size: 16px; }
.pg-head-icon, .pg-icon { flex: none; width: 34px; height: 34px; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center; background: var(--accent-soft, #f3e8eb); color: var(--accent, #791a34); }
.pg-icon { width: 30px; height: 30px; border-radius: 9px; }
.pg-x { border: 0; background: transparent; color: inherit; cursor: pointer; padding: 6px; border-radius: 8px; }
.pg-x:hover { background: var(--surface-2, #f5f5f4); }
.pg-muted { display: block; color: var(--text-muted, #78716c); font-size: 13px; line-height: 1.45; }
.pg-intro { margin: 10px 0 4px; }
.pg-cat { margin: 14px 0 6px; font-size: 12px; text-transform: uppercase; letter-spacing: .06em; color: var(--text-muted, #78716c); }
.pg-item { display: flex; gap: 10px; padding: 10px; border: 1px solid var(--border, #e7e5e4); border-radius: 12px; margin-bottom: 8px; }
.pg-title { display: block; font-size: 14px; margin-bottom: 2px; }
.pg-meta { display: block; font-size: 12px; color: var(--text-muted, #78716c); margin-top: 4px; }
.pg-btns { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; }
.pg-btn { display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 12px; border-radius: 9px; border: 1px solid var(--border, #d6d3d1); background: var(--surface, #fff); color: inherit; font: inherit; font-size: 13px; cursor: pointer; }
.pg-btn.is-primary { background: var(--accent, #791a34); border-color: var(--accent, #791a34); color: #fff; }
.pg-btn:hover { filter: brightness(.97); }
@media (max-width: 560px) { .pg-panel { top: calc(var(--guide-dock-h, 0px) + 56px); right: 8px; width: calc(100vw - 16px); } }
`;
