/* Visitor/link tracker for the Finance link audit + referrals.
   - A random visitor id lives on this device (12 months) and a session id
     per browser session, so Finance can count unique people who opened the
     Doravo link and follow them to sign-in (the login posts send the same ids).
   - First-touch attribution: utm_* / ref params from the FIRST link the visitor
     opened are remembered for 30 days (a referral code therefore survives the
     trip round the site until sign-up). Nothing is sent to third parties.
   - Page views are sent on route change; link clicks on any anchor press
     (same-site paths only, query strings stripped). Best-effort always:
     failures are swallowed and it never delays the page. */

const VISITOR_KEY = "dv:visitor-id";
const SESSION_KEY = "dv:link-session";
const ATTR_KEY = "dv:link-attribution";
const ATTR_DAYS = 30;

const store = {
  get(k) { try { return window.localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { window.localStorage.setItem(k, v); } catch { /* private mode */ } },
  getSession(k) { try { return window.sessionStorage.getItem(k); } catch { return null; } },
  setSession(k, v) { try { window.sessionStorage.setItem(k, v); } catch { /* private mode */ } },
};

const newId = () => {
  try {
    if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
  } catch { /* fall through */ }
  return `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${Math.random().toString(36).slice(2, 10)}`;
};

export function visitorId() {
  let id = store.get(VISITOR_KEY);
  if (!id) { id = newId(); store.set(VISITOR_KEY, id); }
  return id;
}
export function sessionId() {
  let id = store.getSession(SESSION_KEY);
  if (!id) { id = newId(); store.setSession(SESSION_KEY, id); }
  return id;
}

const ATTR_FIELDS = ["utmSource", "utmMedium", "utmCampaign", "refCode"];
function paramsToAttr(params) {
  const g = (...names) => {
    for (const n of names) { const v = params.get(n); if (v) return String(v).slice(0, 120); }
    return "";
  };
  return {
    utmSource: g("utm_source", "utmSource"),
    utmMedium: g("utm_medium", "utmMedium"),
    utmCampaign: g("utm_campaign", "utmCampaign"),
    refCode: g("ref", "refCode", "ref_code", "referral"),
  };
}

/* Remember attribution from a URL (first touch wins for 30 days; a fresh ref
   always takes over so the newest sharer gets the credit). */
export function captureAttribution(search = "") {
  try {
    const attr = paramsToAttr(new URLSearchParams(search || ""));
    if (!ATTR_FIELDS.some((f) => attr[f])) return readAttribution();
    const prev = readAttribution();
    const merged = { ...prev, ...attr };
    if (!attr.refCode && prev.refCode) {
      // keep an existing referral code unless a new one arrives
    }
    if (!attr.refCode) merged.refCode = prev.refCode || "";
    store.set(ATTR_KEY, JSON.stringify({ ...merged, at: Date.now() }));
    return merged;
  } catch { return readAttribution(); }
}

export function readAttribution() {
  try {
    const raw = store.get(ATTR_KEY);
    if (!raw) return { utmSource: "", utmMedium: "", utmCampaign: "", refCode: "" };
    const saved = JSON.parse(raw);
    if (!saved.at || Date.now() - saved.at > ATTR_DAYS * 86400000) return { utmSource: "", utmMedium: "", utmCampaign: "", refCode: "" };
    return {
      utmSource: saved.utmSource || "", utmMedium: saved.utmMedium || "",
      utmCampaign: saved.utmCampaign || "", refCode: saved.refCode || "",
    };
  } catch { return { utmSource: "", utmMedium: "", utmCampaign: "", refCode: "" }; }
}

export function referralCodeFromUrl(search = "") {
  try { return paramsToAttr(new URLSearchParams(search || "")).refCode || readAttribution().refCode || ""; }
  catch { return readAttribution().refCode; }
}

/* Payload to attach to a sign-in / sign-up request so the server can join
   "opened the link" to "logged in" (and credit a referral). */
export function attributionPayload(pathname) {
  const attr = readAttribution();
  return {
    visitorId: visitorId(),
    sessionId: sessionId(),
    path: pathname || (typeof window !== "undefined" ? window.location.pathname : "/"),
    attribution: {
      ...attr,
      referrer: typeof document !== "undefined" ? document.referrer || undefined : undefined,
    },
  };
}

const queue = [];
let flushing = false;
function flush() {
  if (flushing || !queue.length) return;
  flushing = true;
  const events = queue.splice(0, 5);
  const body = JSON.stringify(events.length === 1 ? events[0] : { events });
  const done = () => { flushing = false; if (queue.length) flush(); };
  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon("/api/link-audit", blob)) { done(); return; }
    }
    fetch("/api/link-audit", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).then(done, done);
  } catch { flushing = false; }
}

export function trackEvent(eventType, extra = {}) {
  try {
    queue.push({
      eventType,
      visitorId: visitorId(),
      sessionId: sessionId(),
      path: extra.path || window.location.pathname,
      label: extra.label || undefined,
      targetPath: extra.targetPath || undefined,
      attribution: readAttribution(),
      referrer: document.referrer || undefined,
      userAgent: navigator.userAgent,
      platform: navigator.platform || undefined,
    });
    flush();
  } catch { /* audit is best-effort */ }
}

export function trackPageView(pathname, search = "") {
  captureAttribution(search);
  trackEvent("page.view", { path: pathname });
}

/* Delegated link-click tracking: any anchor press on a public/landing surface.
   Only same-origin targets are recorded (path only); external links record
   their host. Buttons with data-track also count. */
export function trackLinkClick(event) {
  try {
    const el = event.target && event.target.closest ? event.target.closest("a,button[data-track]") : null;
    if (!el) return;
    const label = (el.getAttribute && (el.getAttribute("data-track") || el.textContent)) || "";
    let targetPath = "";
    let targetHost = "";
    if (el.tagName === "A" && el.href) {
      try {
        const u = new URL(el.href, window.location.href);
        if (u.origin === window.location.origin) targetPath = u.pathname;
        else targetHost = u.host;
      } catch { /* ignore */ }
    }
    trackEvent("link.click", { label: String(label).trim().slice(0, 80), targetPath, targetHost });
  } catch { /* audit is best-effort */ }
}

/* React host: <LinkAuditTracker/> inside the Router. Sends a page.view per
   route and listens for clicks. Public marketing pages matter most, but the
   trail covers the whole app so Finance sees the full funnel. */
import { useEffect } from "react";
import { useLocation } from "react-router-dom";
export function useLinkAudit() {
  const location = useLocation();
  useEffect(() => {
    trackPageView(location.pathname, location.search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.search]);
  useEffect(() => {
    document.addEventListener("click", trackLinkClick, true);
    return () => document.removeEventListener("click", trackLinkClick, true);
  }, []);
}
