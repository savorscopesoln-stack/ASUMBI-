import React, { useState } from "react";
import { Lock, ArrowLeft, Send } from "lucide-react";
import API from "../api";
import { ensureThemeTokens } from "../utils/themeTokens";
import { StatusCard, Button } from "./dashboard/DashboardKit";

/* =========================================================================
   Shown when the API answers 403 MODULE_NOT_LICENSED (see api.js, which lets
   that code pass through without logging the user out). Reusable by every
   LMS screen:
     <UpgradePrompt module="lms" flag="lms_quizzes" />
   Use isModuleNotLicensed(error) to decide when to render it.

   Was: a 520px-wide card centred with a margin.
   Now: the dashboard's centred status card (same as the other "not available"
   states), with a lock icon, plain wording and a kit "Go back" button. The
   feature flag is shown as a small code chip so support can read it off.

   Exports and props: default UpgradePrompt({ module, flag, onBack, portal, page }) (update 58: + Request this feature),
   named isModuleNotLicensed(err).
========================================================================= */
export const isModuleNotLicensed = (err) =>
  err?.response?.status === 403 && err?.response?.data?.code === "MODULE_NOT_LICENSED";

/* Names match backend utils/moduleRegistry.js (labels) and the add-ons sold separately. */
const MODULE_NAMES = {
  lms: "The Learning Management System", exams: "Examinations", attendance: "Attendance", fees: "Fees & Finance",
  boarding: "Boarding & Welfare", council: "Voting (student elections)", practicum: "Practicum", website: "The School Website",
  guides: "Interactive guides",
};
const FLAG_NAMES = { exams_ai: "AI Marking", exams_offline: "Secure Offline Exams and Invigilation" };

const readRole = () => { try { return String(JSON.parse(localStorage.getItem("user") || "{}").role || "").toLowerCase(); } catch { return ""; } };

/* update 58: the school admin asks Doravo Finance for the feature (POST /api/signup/requests); Finance switches it on. */
function RequestFeature({ module, flag, portal, page, what }) {
  const [state, setState] = useState({ busy: false, done: "", error: "" });
  const [note, setNote] = useState("");
  if (readRole() !== "admin") return <p style={{ margin: "0 0 16px", fontSize: 13, color: "var(--text-muted)" }}>Ask your school admin to request it.</p>;
  if (state.done) return <div className="dc-alert" data-tone="success" role="status" style={{ marginBottom: 16, textAlign: "left" }}><span>{state.done}</span></div>;
  const send = async () => {
    setState({ busy: true, done: "", error: "" });
    try {
      const r = await API.post("/signup/requests", { module: module && module !== "module" ? module : null, flag, portal, page, note: note || `Please add ${what}.` });
      setState({ busy: false, done: r.data?.message || "Request sent to Doravo.", error: "" });
    } catch (e) {
      setState({ busy: false, done: "", error: e?.response?.data?.message || "Could not send the request. Try again." });
    }
  };
  return (
    <div style={{ margin: "0 0 16px", textAlign: "left" }}>
      <label className="dc-field" style={{ marginBottom: 8 }}>
        <span className="dc-field-label">Note to Doravo (optional)</span>
        <input className="dc-input" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="e.g. We want to start in January" />
      </label>
      {state.error && <div className="dc-alert" data-tone="warning" role="alert" style={{ marginBottom: 8 }}><span>{state.error}</span></div>}
      <Button variant="primary" Icon={Send} loading={state.busy} onClick={send} data-testid="request-feature">Request this feature</Button>
    </div>
  );
}

export default function UpgradePrompt({ module = "lms", flag = null, onBack, portal = null, page = null }) {
  ensureThemeTokens();
  const what = FLAG_NAMES[flag] || MODULE_NAMES[module] || "This module";
  return (
    <div style={{ fontFamily: "'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" }}>
    <StatusCard
      Icon={Lock}
      title="Not included in your plan"
      message={`${what} is not part of your institution's plan. Request it below and Doravo switches it on.`}
    >
      <RequestFeature module={module} flag={flag} portal={portal} page={page} what={what} />
      {flag && (
        <p style={{ margin: "0 0 16px", fontSize: 12.5, color: "var(--text-muted)" }}>
          Feature:{" "}
          <code style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 12, padding: "2px 6px", borderRadius: 6, background: "var(--hover)", border: "1px solid var(--border)", color: "var(--text-secondary)" }}>
            {flag}
          </code>
        </p>
      )}
      {onBack && <Button Icon={ArrowLeft} onClick={onBack}>Go back</Button>}
    </StatusCard>
    </div>
  );
}
