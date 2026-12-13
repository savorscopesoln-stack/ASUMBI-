import React, { useEffect, useState } from "react";
import { KeyRound, X } from "lucide-react";
import API from "../../api";
import useNow from "../../hooks/useNow";

/* Update 90: the parent portal sign-in code is NOT sent by SMS. When a parent types their phone number on the
   parent sign-in page, the code appears HERE, at the top of every page of their child's student account (web
   portal and the Doravo app, which shows the same pages), plus a notification. The child reads it to the parent.
   Approving / declining leave needs a second code that only goes to the parent's phone by SMS, so knowing this
   code is not enough to approve your own leave.

   Checks every 15 s while the page is open, and straight away when the student comes back to the app/tab. */
const POLL_MS = 15000;

const left = (iso, now) => {
  const s = Math.max(0, Math.round((new Date(iso).getTime() - now) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
const spaced = (c) => `${String(c).slice(0, 3)} ${String(c).slice(3)}`;

export default function ParentCodeCard() {
  const [codes, setCodes] = useState([]);
  const [tick, setTick] = useState(0);
  const now = useNow(1000, codes.length > 0);

  useEffect(() => {
    let alive = true;
    API.get("/parent/student-codes", { noCache: true, background: true })
      .then((r) => { if (alive) setCodes(Array.isArray(r.data?.codes) ? r.data.codes : []); })
      .catch(() => { /* the portal may be off or the module not in the plan: show nothing */ });
    return () => { alive = false; };
  }, [tick]);

  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) setTick((n) => n + 1); }, POLL_MS);
    const back = () => { if (!document.hidden) setTick((n) => n + 1); };
    document.addEventListener("visibilitychange", back);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", back); };
  }, []);

  const live = codes.filter((c) => new Date(c.expires_at).getTime() > now);
  if (!live.length) return null;

  const hide = (id) => {
    setCodes((list) => list.filter((c) => c.id !== id));
    API.post(`/parent/student-codes/${id}/hide`, {}, { background: true }).catch(() => {});
  };

  return (
    <div className="pcc-wrap" role="status" aria-live="polite">
      {live.map((c) => (
        <div key={c.id} className="pcc-card">
          <KeyRound size={20} className="pcc-icon" aria-hidden="true" />
          <div className="pcc-body">
            <div className="pcc-title">Parent portal sign-in code</div>
            <div className="pcc-who">{c.parent} is signing in to see your school details.</div>
            <div className="pcc-code" aria-label={`Code ${String(c.code).split("").join(" ")}`}>{spaced(c.code)}</div>
            <div className="pcc-note">
              Read this code to your parent or guardian only. It works once and expires in <strong>{left(c.expires_at, now)}</strong>.
              Not your parent? Tap Hide and tell the school office.
            </div>
          </div>
          <button type="button" className="pcc-hide" onClick={() => hide(c.id)} aria-label="Hide this code">
            <X size={16} /> Hide
          </button>
        </div>
      ))}
      <style>{PCC_CSS}</style>
    </div>
  );
}

const PCC_CSS = `
.pcc-wrap { display: grid; gap: 10px; margin: 0 0 16px; }
.pcc-card { display: flex; gap: 12px; align-items: flex-start; padding: 14px 16px; border: 1px solid var(--border);
  border-radius: var(--radius-sm, 10px); background: var(--primary-tint); }
.pcc-icon { color: var(--primary); flex: 0 0 auto; margin-top: 2px; }
.pcc-body { flex: 1 1 auto; min-width: 0; }
.pcc-title { font-weight: 700; color: var(--text); }
.pcc-who { color: var(--text-secondary); font-size: 14px; margin-top: 2px; }
.pcc-code { font-size: 32px; font-weight: 800; letter-spacing: 6px; color: var(--text); margin: 6px 0 4px;
  font-variant-numeric: tabular-nums; }
.pcc-note { color: var(--text-muted); font-size: 13px; line-height: 1.45; }
.pcc-hide { display: inline-flex; align-items: center; gap: 4px; border: 1px solid var(--border); background: var(--card);
  color: var(--text-secondary); border-radius: 8px; padding: 6px 10px; cursor: pointer; font-size: 13px; flex: 0 0 auto; }
.pcc-hide:hover { background: var(--hover); }
@media (max-width: 520px) { .pcc-card { flex-wrap: wrap; } .pcc-code { font-size: 28px; letter-spacing: 4px; } }
`;
