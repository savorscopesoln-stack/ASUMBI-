/* =========================================================================
   PARENT PORTAL (update 90) — /parent
   One screen for a parent on their phone: pick a child, then Overview · Fees · Results · Attendance · Exams ·
   Leave, plus Messages and Notices for the family. Sections the school does not use are hidden.
   Address: /parent?c=<student id>&t=<tab> so a refresh or a link from an SMS keeps the place.
   Backend: GET /parent/me (routes/parentPortal.js). Signed out / number removed -> /login?account=parent (update 92: parents
   sign in on the normal sign-in page). Still on the first password 1234 -> /parent/password.
========================================================================= */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Home, Wallet, BarChart3, CalendarCheck, CalendarClock, DoorOpen, MessageSquare, Megaphone, LogOut, School, RefreshCw, HeartPulse, KeyRound,
} from "lucide-react";
import API, { resolveFileUrl } from "../../api";
import { Screen, Tabs, Button, Avatar, StatusCard, Skeleton, ThemeToggle } from "../../components/dashboard/DashboardKit";
import { useTheme } from "../../context/ThemeContext";
import { readParent, activeParentSession, setActiveSchool, signOutParent } from "../../utils/parentSession";
import ParentOverview from "./ParentOverview";
import ParentFees from "./ParentFees";
import ParentResults from "./ParentResults";
import { ParentAttendance, ParentExams } from "./ParentSchoolwork";
import ParentLeave from "./ParentLeave";
import ParentMessages from "./ParentMessages";
import ParentNotices from "./ParentNotices";
import ParentCare from "./ParentCare";

const CSS = `
.pp-wrap { width: 100%; } /* update 93: the whole screen, no narrow column */
.pp-top { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 16px; }
.pp-school { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1 1 260px; } /* update 93: on a phone the buttons go to their own row */
.pp-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-left: auto; }
.pp-logo { width: 40px; height: 40px; border-radius: 10px; border: 1px solid var(--border); background: var(--card); display: grid; place-items: center; overflow: hidden; flex: none; }
.pp-logo img { width: 34px; height: 34px; object-fit: contain; }
.pp-school-name { font-size: 16px; font-weight: 700; color: var(--text); line-height: 1.2; }
.pp-sub { font-size: 12.5px; color: var(--text-muted); }
.pp-kids { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px; margin-bottom: 14px; }
.pp-kid { display: flex; align-items: center; gap: 10px; padding: 8px 14px 8px 8px; border-radius: 999px; border: 1px solid var(--border); background: var(--card);
  cursor: pointer; flex: none; color: var(--text); font: inherit; text-align: left; }
.pp-kid[aria-pressed='true'] { border-color: var(--primary); background: var(--primary-tint); }
.pp-kid-name { font-size: 13.5px; font-weight: 600; }
.pp-kid-class { font-size: 11.5px; color: var(--text-muted); }
.pp-tabs .dc-tabs { overflow-x: auto; flex-wrap: nowrap; }
.pp-body { margin-top: 16px; display: grid; gap: 16px; }
`;

const TAB_DEFS = [
  { key: "overview", label: "Overview", Icon: Home, section: null },
  { key: "fees", label: "Fees", Icon: Wallet, section: "fees" },
  { key: "results", label: "Results", Icon: BarChart3, section: "results" },
  { key: "attendance", label: "Attendance", Icon: CalendarCheck, section: "attendance" },
  { key: "exams", label: "Exams", Icon: CalendarClock, section: "exams" },
  { key: "leave", label: "Leave", Icon: DoorOpen, section: "leave" },
  { key: "care", label: "Conduct & health", Icon: HeartPulse, section: "care" }, // update 91
  { key: "messages", label: "Messages", Icon: MessageSquare, section: "messages" },
  { key: "notices", label: "Notices", Icon: Megaphone, section: "notices" },
];

export default function ParentPortal() {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const [params, setParams] = useSearchParams();
  const [me, setMe] = useState(null);
  const [state, setState] = useState("loading"); // loading | ready | off | error
  const [error, setError] = useState("");
  const [, bump] = useState(0);
  const sessions = readParent().sessions;
  const session = activeParentSession();

  const [tick, setTick] = useState(0);
  const load = useCallback(() => setTick((n) => n + 1), []);
  useEffect(() => {
    if (!activeParentSession()) { navigate("/login?account=parent", { replace: true }); return undefined; }
    let alive = true;
    API.get("/parent/me", { noCache: true }).then((r) => {
      if (!alive) return;
      setMe(r.data);
      setState("ready");
    }).catch((e) => {
      if (!alive) return;
      const code = e?.response?.data?.code;
      if (e?.response?.status === 401 || code === "PARENT_SIGNIN") {
        const left = signOutParent();
        if (left.sessions.length) { setMe(null); setState("loading"); bump((n) => n + 1); return; }
        navigate("/login?account=parent", { replace: true });
        return;
      }
      if (code === "PARENT_MUST_CHANGE") { navigate("/parent/password?first=1", { replace: true }); return; }
      if (code === "PARENT_PORTAL_OFF") { setError(e.response.data.message); setState("off"); return; }
      setError(e?.response?.data?.message || "Could not open the parent portal. Check your connection and try again.");
      setState("error");
    });
    return () => { alive = false; };
  }, [navigate, tick, session?.tenant]);

  const children = useMemo(() => me?.children || [], [me]);
  const sid = Number(params.get("c")) || children[0]?.id || null;
  const child = children.find((c) => c.id === sid) || children[0] || null;
  const tabs = useMemo(() => TAB_DEFS.filter((t) => !t.section || me?.sections?.[t.section]).map((t) => ({
    ...t, count: t.key === "messages" && me?.unread?.messages ? me.unread.messages : t.key === "notices" && me?.unread?.notices ? me.unread.notices : undefined,
  })), [me]);
  const tab = tabs.some((t) => t.key === params.get("t")) ? params.get("t") : "overview";

  const go = (next) => {
    const p = new URLSearchParams(params);
    if (next.c !== undefined) p.set("c", String(next.c));
    if (next.t !== undefined) p.set("t", next.t);
    setParams(p, { replace: false });
  };

  const switchSchool = (tenant) => { setActiveSchool(tenant); setMe(null); setState("loading"); setParams(new URLSearchParams(), { replace: true }); bump((n) => n + 1); };
  const signOut = () => {
    const left = signOutParent();
    if (left.sessions.length) { setMe(null); setState("loading"); setParams(new URLSearchParams(), { replace: true }); bump((n) => n + 1); }
    else navigate("/login?account=parent", { replace: true });
  };
  const refreshCounts = useCallback(() => {
    API.get("/parent/me", { noCache: true }).then((r) => setMe(r.data)).catch(() => {});
  }, []);

  if (state === "loading") {
    return <Screen><div className="pp-wrap" style={{ display: "grid", gap: 12 }}><Skeleton h={44} /><Skeleton h={40} /><Skeleton h={160} /></div></Screen>;
  }
  if (state === "off" || state === "error") {
    return (
      <Screen>
        <div className="pp-wrap">
          <StatusCard Icon={School} title={state === "off" ? "Parent portal closed" : "Could not open the parent portal"} message={error}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
              {state === "error" && <Button variant="primary" Icon={RefreshCw} onClick={() => { setState("loading"); load(); }}>Try again</Button>}
              <Button Icon={LogOut} onClick={signOut}>Sign out</Button>
            </div>
          </StatusCard>
        </div>
      </Screen>
    );
  }

  const common = { me, child, onOpen: (t) => go({ t }), onChanged: refreshCounts };
  return (
    <Screen>
      <style>{CSS}</style>
      <div className="pp-wrap">
        <div className="pp-top">
          <div className="pp-school">
            <div className="pp-logo">{me?.school?.logoUrl ? <img src={resolveFileUrl(me.school.logoUrl)} alt="" /> : <School size={20} />}</div>
            <div style={{ minWidth: 0 }}>
              <div className="pp-school-name">{me?.school?.name || "School"}</div>
              <div className="pp-sub">Parent portal · {me?.parent?.name || me?.parent?.phone}</div>
            </div>
          </div>
          <div className="pp-actions">
          {sessions.length > 1 && (
            <select className="dc-input" aria-label="Choose the school" value={session?.tenant || ""} onChange={(e) => switchSchool(e.target.value)} style={{ width: "auto", maxWidth: 220 }}>
              {sessions.map((s) => <option key={s.tenant} value={s.tenant}>{s.school?.name || s.tenant}</option>)}
            </select>
          )}
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <Button size="sm" Icon={KeyRound} onClick={() => navigate("/parent/password")}>Password</Button>
          <Button size="sm" Icon={LogOut} onClick={signOut}>Sign out</Button>
          </div>
        </div>

        {children.length > 1 && (
          <div className="pp-kids" role="group" aria-label="Your children">
            {children.map((c) => (
              <button key={c.id} type="button" className="pp-kid" aria-pressed={child?.id === c.id} onClick={() => go({ c: c.id })}>
                <Avatar name={c.name} photo={c.photoUrl ? resolveFileUrl(c.photoUrl) : null} size={32} />
                <span><span className="pp-kid-name">{c.name}</span><br /><span className="pp-kid-class">{c.studentClass || "—"}</span></span>
              </button>
            ))}
          </div>
        )}

        <div className="pp-tabs"><Tabs tabs={tabs} value={tab} onChange={(t) => go({ t })} /></div>

        <div className="pp-body">
          {child && tab === "overview" && <ParentOverview key={`o${child.id}`} {...common} />}
          {child && tab === "fees" && <ParentFees key={`f${child.id}`} {...common} />}
          {child && tab === "results" && <ParentResults key={`r${child.id}`} {...common} />}
          {child && tab === "attendance" && <ParentAttendance key={`a${child.id}`} {...common} />}
          {child && tab === "exams" && <ParentExams key={`e${child.id}`} {...common} />}
          {child && tab === "leave" && <ParentLeave key={`l${child.id}`} {...common} />}
          {child && tab === "care" && <ParentCare key={`c${child.id}`} child={child} go={go} />}
          {tab === "messages" && <ParentMessages {...common} />}
          {tab === "notices" && <ParentNotices {...common} />}
        </div>
      </div>
    </Screen>
  );
}
