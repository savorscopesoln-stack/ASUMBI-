import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { CalendarClock, Lock, LogOut, Smartphone } from "lucide-react";
import API from "../api";
import { signOut as signOutEverywhere } from "../utils/signOut";
import { billingNotice } from "../utils/billingNotice";
import { startPoll } from "../utils/smartPoll";

/* =========================================================================
   DORAVO SUBSCRIPTION BANNER (update 68). Reads GET /api/billing/status (backend utils/billing).
     due soon (7 days or less)   a small pill: "Doravo subscription due on ..."; the admin gets a Pay button
     grace / kept open           an amber pill: overdue, read-only from ...
     read-only                   a red pill: you can look but not change anything
     paused                      the school admin is sent to /billing (pages/Billing.jsx) to pay;
                                 everyone else sees an opaque full-screen notice with Sign out
   Never shown to students or Finance. An exam in progress (/take-assessment/...) is never covered.
   The server enforces all of this (middleware/authMiddleware.js billingGate); this only explains it.
   Looks like the trial pill (components/TrialBanner.jsx) and sits just below it.
========================================================================= */
const REFRESH_MS = 5 * 60 * 1000;
const HIDDEN_ROLES = new Set(["student", "finance"]);
const PAYERS = new Set(["admin", "module_admin"]);
const readUser = () => { try { return JSON.parse(localStorage.getItem("user") || "{}"); } catch { return {}; } };

const LOCK_PAGE = {
  position: "fixed", inset: 0, zIndex: 3000, overflowY: "auto",
  display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
  background: "var(--bg, #F7F7F5)",
  fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif",
};
const CSS = `
.bil-wrap { position: fixed; top: calc(var(--navbar-h, 0px) + 44px); left: 0; right: 0; z-index: 1990; display: flex; justify-content: center; padding: 0 8px; pointer-events: none; }
.bil-pill { pointer-events: auto; display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: center; max-width: 760px;
  padding: 5px 6px 5px 12px; border-radius: 999px; font: 500 12.5px/1.4 Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
  color: var(--info, #1D4ED8); background: var(--card, #fff); box-shadow: 0 2px 8px #1018281a; border: 1px solid color-mix(in srgb, var(--info, #1D4ED8) 30%, transparent); }
.bil-pill[data-tone="warning"] { color: var(--warning, #92400E); border-color: color-mix(in srgb, var(--warning, #B45309) 35%, transparent); background: var(--warning-tint, #FFFBEB); }
.bil-pill[data-tone="danger"] { color: var(--destructive, #B91C1C); border-color: color-mix(in srgb, var(--destructive, #B91C1C) 35%, transparent); background: var(--destructive-tint, #FEF2F2); }
.bil-pill button { border: none; border-radius: 999px; padding: 3px 12px; font: 600 12px/1.6 inherit; cursor: pointer; background: var(--primary, #8B1E2D); color: #fff; }
.bil-card { width: min(460px, 100%); box-sizing: border-box; text-align: center; padding: 32px 28px; border-radius: var(--radius, 14px);
  background: var(--card, #fff); color: var(--text, #111827); border: 1px solid var(--border, #E5E7EB); box-shadow: var(--shadow-sm, 0 1px 2px #0000000f); }
.bil-icon { width: 44px; height: 44px; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 14px;
  background: var(--destructive-tint, #FEF2F2); color: var(--destructive, #B91C1C); }
.bil-title { margin: 0 0 6px; font-size: 17px; font-weight: 600; }
.bil-msg { margin: 0 0 20px; font-size: 14px; line-height: 1.55; color: var(--text-secondary, #4B5563); }
.bil-btn { display: inline-flex; align-items: center; gap: 7px; height: 38px; padding: 0 16px; border-radius: 10px; cursor: pointer;
  border: 1px solid var(--primary, #8B1E2D); background: var(--primary, #8B1E2D); color: #fff; font-family: inherit; font-size: 13.5px; font-weight: 600; }
`;

export default function BillingBanner() {
  const [loaded, setStatus] = useState(null);
  const [role, setRole] = useState(() => (localStorage.getItem("token") ? String(readUser().role || "").toLowerCase() : ""));
  const [isMaster, setIsMaster] = useState(() => !!readUser().isMaster);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const iv = setInterval(() => {
      setRole(localStorage.getItem("token") ? String(readUser().role || "").toLowerCase() : "");
      setIsMaster(!!readUser().isMaster);
    }, 3000);
    return () => clearInterval(iv);
  }, []);

  const signedIn = !!role && !HIDDEN_ROLES.has(role);
  const payer = PAYERS.has(role) || isMaster;

  useEffect(() => {
    if (!signedIn) return undefined;
    let alive = true;
    const load = async () => {
      try {
        const r = await API.get("/billing/status");
        if (alive) setStatus(r.data || null);
      } catch { /* a banner never gets in the way */ }
    };
    load();
    const stop = startPoll(load, REFRESH_MS);
    const now = () => load();
    window.addEventListener("doravo:billing", now);
    return () => { alive = false; stop(); window.removeEventListener("doravo:billing", now); };
  }, [signedIn, role]);

  const status = signedIn ? loaded : null; // signed out: nothing (no reset inside an effect)
  const inExam = pathname.startsWith("/take-assessment");
  const onPayPage = pathname === "/billing";
  const blocked = signedIn && status?.stage === "blocked" && !isMaster && !inExam;
  const lockOthers = blocked && !payer;

  // the admin of a paused school goes straight to the page where they pay
  useEffect(() => {
    if (blocked && payer && !onPayPage) navigate("/billing", { replace: true });
  }, [blocked, payer, onPayPage, navigate]);

  useEffect(() => {
    const root = document.getElementById("root");
    if (!root) return undefined;
    if (lockOthers) { root.setAttribute("inert", ""); root.style.filter = "grayscale(1)"; root.style.opacity = "0.55"; }
    return () => { root.removeAttribute("inert"); root.style.filter = ""; root.style.opacity = ""; };
  }, [lockOthers]);

  if (!signedIn || !status) return null;

  if (lockOthers) {
    return createPortal(
      <div role="alertdialog" aria-modal="true" aria-labelledby="bil-title" aria-describedby="bil-msg" style={LOCK_PAGE}>
        <style>{CSS}</style>
        <div className="bil-card">
          <span className="bil-icon" aria-hidden="true"><Lock size={20} /></span>
          <h2 id="bil-title" className="bil-title">This school is paused</h2>
          <p id="bil-msg" className="bil-msg">
            The Doravo subscription is not paid. Ask your school admin to pay it in Settings &gt; Subscription &amp; payments.
            Everything opens again as soon as it is paid. Your work is safe.
          </p>
          <button type="button" className="bil-btn" onClick={() => signOutEverywhere()} autoFocus><LogOut size={15} />Sign out</button>
        </div>
      </div>,
      document.body
    );
  }

  if (onPayPage || inExam) return null;
  const n = billingNotice(status, payer);
  if (!n) return null;
  return (
    <div className="bil-wrap" role="status" aria-live="polite">
      <style>{CSS}</style>
      <div className="bil-pill" data-tone={n.tone} data-testid="billing-pill">
        <CalendarClock size={14} strokeWidth={2.2} aria-hidden="true" />
        <span>{n.text}</span>
        {payer && <button type="button" onClick={() => navigate("/billing")}><Smartphone size={12} style={{ verticalAlign: "-2px", marginRight: 4 }} />Pay now</button>}
      </div>
    </div>
  );
}
