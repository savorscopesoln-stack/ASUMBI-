/* =========================================================================
   STICKY UNDER A PORTAL'S OWN TOP BAR (update 47, fixed in update 50)
   Pages with their own top bar instead of the NavBar (Teacher Docs, Live Classes for the public):
   panels and page headers with buttons stick just under that bar, and under the guide step bar
   while a guide plays. Render it AFTER the bar (<header ref={topRef}> … </header><StickyUnder target={topRef} />):
   placed before it, the ref was still empty when this ran, so --sticky-top was never set and the
   sticky buttons (Preview free, Save, PDF / Word / Excel) slid under the top bar.
========================================================================= */
import { useLayoutEffect } from "react";

export default function StickyUnder({ target }) {
  useLayoutEffect(() => {
    const el = target.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const root = document.documentElement;
    const set = () => root.style.setProperty("--sticky-top", `calc(${Math.ceil(el.getBoundingClientRect().height)}px + var(--guide-dock-h, 0px))`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => { ro.disconnect(); root.style.removeProperty("--sticky-top"); };
  }, [target]);
  return null;
}
