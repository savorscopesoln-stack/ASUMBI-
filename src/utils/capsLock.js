/* =========================================================================
   CAPS LOCK WARNING (update 49)
   ---------------------------------------------------------------------------
   Usernames and passwords are case-sensitive, so a password box warns
   "Caps Lock is on" while the user types with Caps Lock on.

     const caps = useCapsLock();                 // { on, bind(props) }
     <input type="password" {...caps.bind({ onKeyDown, onBlur })} />
     <CapsLockNote on={caps.on} />      // from components/CapsLock.jsx

   bind() merges the caller's own handlers, so nothing they pass is lost.
   The browser only tells us the Caps Lock state on keyboard and mouse events
   (not on focus), so the last state seen anywhere on the page is remembered
   and shown as soon as the box is focused.
========================================================================= */
import { useCallback, useEffect, useState } from "react";

let lastCaps = null; // last state seen on the page (null = unknown)
let listening = false;
const subscribers = new Set();

export function capsFromEvent(e) {
  if (!e || typeof e.getModifierState !== "function") return null;
  try { return !!e.getModifierState("CapsLock"); } catch { return null; }
}

function seen(e) {
  const v = capsFromEvent(e);
  if (v === null || v === lastCaps) return;
  lastCaps = v;
  subscribers.forEach((fn) => fn(v));
}

function listen() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("keydown", seen, true);
  window.addEventListener("keyup", seen, true);
  window.addEventListener("mousedown", seen, true);
}

export function useCapsLock() {
  const [focused, setFocused] = useState(false);
  const [caps, setCaps] = useState(lastCaps === true);

  useEffect(() => {
    listen();
    subscribers.add(setCaps);
    return () => { subscribers.delete(setCaps); };
  }, []);

  const bind = useCallback((own = {}) => {
    const wrap = (name, extra) => (e) => {
      extra(e);
      if (typeof own[name] === "function") own[name](e);
    };
    const read = (e) => { const v = capsFromEvent(e); if (v !== null) { lastCaps = v; setCaps(v); } };
    return {
      ...own,
      onKeyDown: wrap("onKeyDown", read),
      onKeyUp: wrap("onKeyUp", read),
      onMouseDown: wrap("onMouseDown", read),
      onFocus: wrap("onFocus", () => { setFocused(true); setCaps(lastCaps === true); }),
      onBlur: wrap("onBlur", () => setFocused(false)),
    };
  }, []);

  return { on: focused && caps, bind };
}
