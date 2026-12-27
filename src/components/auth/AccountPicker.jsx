import React from "react";
import { ArrowRight, BookOpen, BriefcaseBusiness, ChevronRight, FileText, GraduationCap, HeartHandshake, ShieldCheck, Sparkles } from "lucide-react";
import { LOGIN_ACCOUNTS, accountLabel } from "../../utils/loginAccounts";

const ICONS = { student: GraduationCap, teacher: BookOpen, parent: HeartHandshake, admin: ShieldCheck, staff: BriefcaseBusiness, professional: FileText };
const CSS = `
.ap-picker { display:grid; gap:20px; }
.ap-kicker { display:inline-flex; align-items:center; gap:6px; color:var(--primary); font-size:12px; font-weight:700; letter-spacing:.07em; text-transform:uppercase; }
.ap-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; }
.ap-card { position:relative; display:flex; align-items:center; gap:10px; width:100%; min-height:82px; padding:12px; border:1px solid var(--border); border-radius:13px; background:var(--card); color:var(--text); text-align:left; cursor:pointer; transition:transform .18s ease,border-color .18s ease,box-shadow .18s ease; }
.ap-card:hover { transform:translateY(-2px); border-color:var(--primary); box-shadow:var(--shadow); }
.ap-card:active { transform:translateY(0); }
.ap-card:focus-visible { outline:2px solid var(--primary); outline-offset:3px; }
.ap-icon { width:36px; height:36px; flex:0 0 36px; display:grid; place-items:center; border-radius:10px; background:var(--primary-tint); color:var(--primary); }
.ap-icon[data-tone='blue'] { background:#eaf2ff; color:#2457a6; }
.ap-icon[data-tone='green'] { background:#e8f4ed; color:#23734a; }
.ap-icon[data-tone='rose'] { background:#fcecef; color:#a33b58; }
.ap-icon[data-tone='purple'] { background:#eeeafd; color:#6545a3; }
.ap-icon[data-tone='amber'] { background:#fff2d9; color:#8b5a12; }
.ap-icon[data-tone='teal'] { background:#e3f4f3; color:#14746e; }
[data-theme='dark'] .ap-icon { filter:brightness(.9); }
.ap-card-copy { flex:1; min-width:0; }
.ap-card strong { display:block; font-size:13px; font-weight:700; line-height:1.25; }
.ap-card small { display:block; margin-top:4px; font-size:11.5px; line-height:1.25; color:var(--text-secondary); }
.ap-arrow { color:var(--text-muted); flex:0 0 auto; }
.ap-footer { display:flex; flex-wrap:wrap; justify-content:space-between; gap:8px 14px; padding-top:2px; }
.ap-link { display:inline-flex; align-items:center; gap:6px; padding:0; border:0; background:none; color:var(--primary); font:inherit; font-size:12.5px; font-weight:600; cursor:pointer; text-align:left; }
.ap-link:hover { text-decoration:underline; }
.ap-link:focus-visible { outline:2px solid var(--primary); outline-offset:3px; }
.ap-note { margin:0; color:var(--text-muted); font-size:12px; line-height:1.5; }
.ap-remembered { display:flex; flex-wrap:wrap; align-items:center; gap:6px 12px; }
.ap-back { justify-self:start; margin-bottom:-4px; }
@media (max-width:420px) { .ap-grid { grid-template-columns:1fr; } .ap-card { min-height:72px; } }
@media (prefers-reduced-motion:reduce) { .ap-card { transition:none; } .ap-card:hover { transform:none; } }
`;

export default function AccountPicker({ onSelect, onExam, rememberedAccount, onForget }) {
  return (
    <section className="ap-picker" aria-label="Choose your account type">
      <style>{CSS}</style>
      <div>
        <div className="ap-kicker"><Sparkles size={15} /> A good place to start</div>
        <h1 className="dc-auth-title" style={{ marginTop: 8 }}>Where are we heading?</h1>
        <p className="dc-auth-desc">Pick your account type. We’ll remember your choice on this device.</p>
      </div>
      <div className="ap-grid">
        {LOGIN_ACCOUNTS.map((a) => { const Icon = ICONS[a.icon]; return (
          <button type="button" className="ap-card" key={a.id} onClick={() => onSelect(a.id)} aria-label={a.label}>
            <span className="ap-icon" data-tone={a.tone}><Icon size={20} strokeWidth={1.8} /></span>
            <span className="ap-card-copy"><strong>{a.label}</strong><small>{a.hint}</small></span>
            <ChevronRight className="ap-arrow" size={17} aria-hidden="true" />
          </button>
        ); })}
      </div>
      <div className="ap-footer">
        <button type="button" className="ap-link" onClick={onExam}>Just taking an assessment? <ArrowRight size={15} /></button>
        <button type="button" className="ap-link" onClick={() => onSelect("docs")}>Independent teacher? Open Teacher Docs <ArrowRight size={15} /></button>
      </div>
      <p className="ap-note">Not sure? Choose School staff if your account was issued by the school office.</p>
      {rememberedAccount && <div className="ap-remembered"><span className="ap-note">Last choice on this device: {accountLabel(rememberedAccount)}.</span><button type="button" className="ap-link" onClick={onForget}>Forget this device</button></div>}
    </section>
  );
}
