import React, { useEffect, useMemo, useRef, useState } from "react";
import { EyeOff } from "lucide-react";

/* =========================================================================
   Teacher Docs preview protection (update 43)
   While a document is NOT paid for, its preview:
     • cannot be printed (Ctrl/Cmd+P and the browser menu print a notice instead of the page),
     • cannot be selected, copied, cut, dragged or opened with the right-click menu,
     • hides itself when the window loses focus, when the page is hidden, when the Windows / Cmd key or
       Print Screen is pressed (screenshot shortcuts) and while printing,
     • carries the teacher's name and phone number as a watermark, so any photo of the screen is traceable,
     • in the Doravo apps (1.5.1+), asks Android (FLAG_SECURE) and Windows (content protection) to block
       screenshots and screen recording completely.
   A web page cannot fully stop a phone screenshot or a photo of the screen; that is why the server sends only
   the first lessons in full (the real protection) and the watermark names the account.
========================================================================= */

const esc = (s) => String(s || "").replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" }[c]));
function watermarkUrl(text) {
  const t = esc(text).slice(0, 80);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="340" height="190"><text x="10" y="120" transform="rotate(-22 170 95)" font-family="Arial, sans-serif" font-size="15" font-weight="700" fill="rgba(31,111,67,0.13)">${t}</text></svg>`;
  return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
}
const native = (on) => {
  try { window.DoravoNative?.secure?.(!!on); } catch { /* older app */ }
  try { window.DoravoDesktop?.secure?.(!!on); } catch { /* older app */ }
};

export default function ProtectedPreview({ active, watermark, children }) {
  const [hidden, setHidden] = useState(false);
  const [why, setWhy] = useState("");
  const timer = useRef(null);
  const wrap = useRef(null);
  const bg = useMemo(() => watermarkUrl(watermark), [watermark]);

  useEffect(() => {
    if (!active) return undefined;
    native(true);
    const hide = (reason, ms) => {
      setHidden(true); setWhy(reason);
      if (timer.current) clearTimeout(timer.current);
      timer.current = ms ? setTimeout(() => { if (document.hasFocus() && document.visibilityState === "visible") setHidden(false); }, ms) : null;
    };
    const show = () => { if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setHidden(false), 250); };
    const scrub = () => { try { navigator.clipboard?.writeText?.("Doravo Teacher Docs previews cannot be copied or screenshotted.").catch(() => {}); } catch { /* not allowed */ } };
    const onKeyDown = (e) => {
      const k = String(e.key || "").toLowerCase();
      if ((e.ctrlKey || e.metaKey) && ["p", "s", "c", "x", "a", "u"].includes(k)) { e.preventDefault(); e.stopPropagation(); if (k === "p") hide("Printing is turned off for previews. Download the document to print it.", 2500); return; }
      if (k === "printscreen") { e.preventDefault(); scrub(); hide("Screenshots are turned off for previews.", 2500); return; }
      if (k === "meta" || k === "os" || (e.shiftKey && e.metaKey)) hide("The preview is hidden while a screenshot key is held.", 1500);
    };
    const onKeyUp = (e) => { if (String(e.key || "").toLowerCase() === "printscreen") { scrub(); hide("Screenshots are turned off for previews.", 2500); } };
    const onBlur = () => hide("The preview is hidden while this window is not in front. Click here to show it again.");
    const onFocus = () => show();
    const onVis = () => (document.visibilityState === "hidden" ? hide("The preview is hidden while this page is in the background.") : show());
    const onBeforePrint = () => hide("Printing is turned off for previews. Download the document to print it.");
    const onAfterPrint = () => show();
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("beforeprint", onBeforePrint);
    window.addEventListener("afterprint", onAfterPrint);
    const el = wrap.current;
    const stop = (e) => e.preventDefault();
    const evs = ["contextmenu", "copy", "cut", "dragstart", "selectstart"];
    if (el) for (const ev of evs) el.addEventListener(ev, stop);
    return () => {
      native(false);
      if (timer.current) clearTimeout(timer.current);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("beforeprint", onBeforePrint);
      window.removeEventListener("afterprint", onAfterPrint);
      if (el) for (const ev of evs) el.removeEventListener(ev, stop);
    };
  }, [active]);

  if (!active) return children;
  return (
    <div ref={wrap} className={`td-protect${hidden ? " is-hidden" : ""}`} data-protected="preview">
      <style>{PROTECT_CSS}</style>
      <div className="td-protect-body" aria-hidden={hidden ? "true" : undefined}>{children}</div>
      <div className="td-protect-mark" style={{ backgroundImage: bg }} aria-hidden="true" />
      {hidden && (
        <button type="button" className="td-protect-cover" onClick={() => setHidden(false)}>
          <EyeOff size={22} /><b>Preview hidden</b><span>{why}</span>
        </button>
      )}
      <div className="td-print-block" aria-hidden="true">Doravo Teacher Docs: printing is turned off for previews. Pay and download the document to print it.</div>
    </div>
  );
}

const PROTECT_CSS = `
.td-protect { position: relative; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
.td-protect .td-protect-body input, .td-protect .td-protect-body textarea { -webkit-user-select: text; user-select: text; }
.td-protect-mark { position: absolute; inset: 0; pointer-events: none; background-repeat: repeat; z-index: 3; }
.td-protect.is-hidden .td-protect-body { filter: blur(14px); opacity: .35; }
.td-protect-cover { position: absolute; inset: 0; z-index: 4; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 20px; text-align: center;
  background: rgba(255,255,255,.72); border: 0; border-radius: 12px; color: #14532d; font: inherit; cursor: pointer; }
[data-theme="dark"] .td-protect-cover { background: rgba(10,20,15,.78); color: #bbf7d0; }
.td-protect-cover span { max-width: 420px; font-size: 13.5px; opacity: .85; }
.td-print-block { display: none; }
@media print {
  body * { visibility: hidden !important; }
  .td-print-block, .td-print-block * { visibility: visible !important; }
  .td-print-block { display: block !important; position: fixed; top: 40px; left: 40px; right: 40px; font: 18px/1.5 Arial, sans-serif; color: #000; }
}
`;
