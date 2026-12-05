import React, { useEffect, useState } from "react";
import { Smartphone, Download, X, Check } from "lucide-react";
import { Panel, Button } from "./dashboard/DashboardKit";
import { canPromptInstall, promptInstall, onInstallChange, installPlatform, INSTALL_STEPS, wasInstalled } from "../utils/pwaInstall";
import { isStandalone, isLongSessionUser } from "../utils/appSession";

/* =========================================================
   INSTALL THE APP (update 8) — student and teacher dashboards only
   A normal dashboard panel (no popup). Hidden when Doravo is already
   opened from the home screen, after "Not now" (for 30 days), and for
   admin / finance accounts. Where the browser has its own install sheet
   the button opens it; otherwise (iPhone, some browsers) the two steps
   are shown.
========================================================= */
const HIDE_KEY = "doravo_install_hidden_until";
const HIDE_DAYS = 30;
const CSS = `
.iac { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 14px; align-items: start; }
.iac-icon { width: 40px; height: 40px; border-radius: 11px; display: grid; place-items: center; background: var(--primary-tint, color-mix(in srgb, var(--primary) 12%, transparent)); color: var(--primary); }
.iac-list { margin: 8px 0 0; padding: 0; list-style: none; display: grid; gap: 6px; font-size: 13px; color: var(--text-secondary); }
.iac-list li { display: flex; gap: 8px; align-items: flex-start; }
.iac-list svg { flex: none; margin-top: 2px; color: var(--success, #16a34a); }
.iac-steps { margin: 10px 0 0; padding-left: 18px; font-size: 13px; color: var(--text); display: grid; gap: 4px; }
.iac-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.iac-text { margin: 0; font-size: 13px; color: var(--text-muted); line-height: 1.5; }
`;

const hiddenNow = () => { try { return Number(localStorage.getItem(HIDE_KEY) || 0) > Date.now(); } catch { return false; } };

export default function InstallAppCard({ portal = "student", delay }) {
  const [, force] = useState(0);
  const [hidden, setHidden] = useState(hiddenNow());
  const [showSteps, setShowSteps] = useState(false);
  const [note, setNote] = useState("");
  useEffect(() => onInstallChange(() => force((n) => n + 1)), []);

  if (hidden || isStandalone() || !isLongSessionUser()) return null;
  const installedNow = wasInstalled();
  const platform = installPlatform();
  const canPrompt = canPromptInstall();

  const install = async () => {
    if (!canPrompt) { setShowSteps(true); return; }
    const r = await promptInstall();
    if (r === "accepted") setNote("Installed. Open Doravo from your home screen from now on.");
    else if (r === "unavailable") setShowSteps(true);
  };
  const notNow = () => {
    try { localStorage.setItem(HIDE_KEY, String(Date.now() + HIDE_DAYS * 864e5)); } catch { /* ignore */ }
    setHidden(true);
  };

  const what = portal === "teacher" ? "timetable, notifications and attendance" : "timetable, notifications, results, report card, fees, leave and attendance";
  return (
    <Panel delay={delay} aria-label="Install the Doravo app">
      <style>{CSS}</style>
      <div className="iac">
        <span className="iac-icon" aria-hidden="true"><Smartphone size={20} strokeWidth={2} /></span>
        <div style={{ minWidth: 0 }}>
          <h3 className="dc-panel-title" style={{ marginBottom: 4 }}>Install Doravo on this phone</h3>
          {installedNow || note ? (
            <p className="iac-text">{note || "Doravo is installed. Open it from your home screen."}</p>
          ) : (
            <>
              <p className="iac-text">Open Doravo from your home screen like any other app. No typing the link, no app store.</p>
              <ul className="iac-list">
                <li><Check size={14} aria-hidden="true" />Stays signed in for 30 days each time you use it.</li>
                <li><Check size={14} aria-hidden="true" />Your {what} open even with no internet.</li>
                <li><Check size={14} aria-hidden="true" />Updates by itself when the internet is back.</li>
              </ul>
              {showSteps && (
                <ol className="iac-steps" aria-label="How to install">
                  {INSTALL_STEPS[platform].map((s) => <li key={s}>{s}</li>)}
                </ol>
              )}
              <div className="iac-actions">
                {(canPrompt || !showSteps) && <Button variant="primary" Icon={Download} onClick={install}>{canPrompt ? "Install app" : "How to install"}</Button>}
                <Button variant="ghost" Icon={X} onClick={notNow}>Not now</Button>
              </div>
            </>
          )}
        </div>
      </div>
    </Panel>
  );
}
