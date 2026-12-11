import React, { useEffect, useRef, useState } from "react";
import API, { resolvePhotoUrl } from "../../api";
import { welcomeTitle, welcomeInitials, welcomeRole, welcomeWait, prefersLessMotion, WELCOME_MIN_MS } from "../../utils/welcome";

/* =========================================================
   WELCOME BACK (update 64) — shown by pages/Login.jsx right after a correct sign-in.

   The person's photo (or their initials) and "Welcome back, Dominic", the school's name when it
   arrives, and a thin bar while the dashboard downloads. It stays about two seconds — longer only
   while the dashboard is still loading, never more than utils/welcome.js WELCOME_MAX_MS — then
   onDone() opens the dashboard. Pressing Continue goes on at once.

   An opaque full-screen page (no popup over the form), so UI_RULES.md is kept.
========================================================= */
export default function WelcomeBack({ user, ready, onDone }) {
  const [photoOk, setPhotoOk] = useState(true);
  const [school, setSchool] = useState("");
  const doneRef = useRef(false);
  const calm = prefersLessMotion();
  const photo = user && user.photoUrl ? resolvePhotoUrl(user.photoUrl) : null;
  const role = welcomeRole(user);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    if (onDone) onDone();
  };

  useEffect(() => {
    let alive = true;
    welcomeWait(ready).then(() => { if (alive) finish(); });
    // the same request the prefetch made, so it usually comes from the cache at once
    API.get("/school-settings").then((r) => { if (alive) setSchool((r && r.data && (r.data.schoolName || r.data.shortName)) || ""); }).catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sub = [role, user && user.role !== "finance" ? school : ""].filter(Boolean).join(" · ");

  return (
    <div className={`wb-page${calm ? " is-calm" : ""}`} role="status" aria-live="polite" data-testid="welcome-back">
      <style>{CSS}</style>
      <div className="wb-card">
        <div className="wb-avatar-wrap">
          <span className="wb-ring" aria-hidden="true" />
          {photo && photoOk
            ? <img className="wb-avatar" src={photo} alt="" onError={() => setPhotoOk(false)} data-testid="welcome-photo" />
            : <span className="wb-avatar wb-initials" aria-hidden="true" data-testid="welcome-initials">{welcomeInitials(user)}</span>}
        </div>
        <h1 className="wb-title" data-testid="welcome-title">{welcomeTitle(user)}</h1>
        {sub && <p className="wb-sub">{sub}</p>}
        <div className="wb-bar" aria-hidden="true"><span style={{ animationDuration: `${WELCOME_MIN_MS}ms` }} /></div>
        <p className="wb-note">{user && user.mustChangePassword ? "Next, choose your own password." : "Getting your dashboard ready…"}</p>
        <button type="button" className="wb-skip" onClick={finish}>Continue</button>
      </div>
    </div>
  );
}

const CSS = `
.wb-page { position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; padding: 24px;
  background: var(--bg, #f6f7f9); color: var(--text, #111827); }
.wb-card { width: min(420px, 100%); display: flex; flex-direction: column; align-items: center; text-align: center; gap: 10px;
  animation: wb-rise .45s cubic-bezier(.2,.8,.2,1) both; }
.wb-avatar-wrap { position: relative; width: 132px; height: 132px; margin-bottom: 10px; }
.wb-avatar { position: absolute; inset: 10px; width: 112px; height: 112px; border-radius: 50%; object-fit: cover; object-position: center 25%;
  background: var(--surface, #fff); box-shadow: 0 10px 30px rgba(17,24,39,.16); animation: wb-pop .55s cubic-bezier(.2,.9,.25,1.2) both .05s; }
.wb-initials { display: flex; align-items: center; justify-content: center; font-size: 40px; font-weight: 700; letter-spacing: .02em;
  color: #fff; background: linear-gradient(135deg, var(--primary, #8B1E2D), #c2410c); }
.wb-ring { position: absolute; inset: 0; border-radius: 50%; border: 3px solid transparent;
  border-top-color: var(--primary, #8B1E2D); border-right-color: var(--primary, #8B1E2D); animation: wb-spin 1.1s linear infinite; opacity: .85; }
.wb-title { margin: 0; font-size: clamp(22px, 5vw, 28px); line-height: 1.2; font-weight: 700; }
.wb-sub { margin: 0; font-size: 15px; color: var(--text-muted, #6b7280); }
.wb-bar { width: 180px; height: 4px; border-radius: 99px; background: var(--border, #e5e7eb); overflow: hidden; margin-top: 12px; }
.wb-bar span { display: block; height: 100%; width: 100%; border-radius: 99px; background: var(--primary, #8B1E2D);
  transform-origin: left center; animation: wb-fill linear both; }
.wb-note { margin: 2px 0 0; font-size: 13px; color: var(--text-muted, #6b7280); }
.wb-skip { margin-top: 10px; border: 0; background: transparent; color: var(--text-muted, #6b7280); font: inherit; font-size: 13px;
  text-decoration: underline; text-underline-offset: 3px; cursor: pointer; padding: 6px 10px; border-radius: 8px; }
.wb-skip:focus-visible { outline: 2px solid var(--primary, #8B1E2D); outline-offset: 2px; }
.wb-page.is-calm .wb-card, .wb-page.is-calm .wb-avatar { animation: none; }
.wb-page.is-calm .wb-ring { animation: none; border-color: var(--primary, #8B1E2D); opacity: .35; }
@keyframes wb-rise { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
@keyframes wb-pop { from { opacity: 0; transform: scale(.82); } to { opacity: 1; transform: none; } }
@keyframes wb-spin { to { transform: rotate(360deg); } }
@keyframes wb-fill { from { transform: scaleX(.04); } to { transform: scaleX(1); } }
@media (prefers-reduced-motion: reduce) { .wb-card, .wb-avatar, .wb-ring, .wb-bar span { animation: none !important; } }
`;
