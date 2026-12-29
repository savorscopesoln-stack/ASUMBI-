import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import API from "../api";
import { SiteHeader, SiteFooter, SignIn } from "../components/LandingChrome";
import { Icon } from "../components/LandingFx";
import { WA_URL, usePublicPage } from "../components/landingPage";
import { waLink } from "../config/site";
import { attributionPayload, readAttribution } from "../utils/linkAudit"; // referral code remembered from the shared link

/* =========================================================================
   START YOUR SCHOOL (update 58) — /start-school and /start-school/order/:token
   Anyone opens a Doravo school online: pick the type (the fee is per type, set by Doravo Finance), name the
   school, choose the admin password, pay with M-Pesa. When the payment arrives the school is made at once
   with the starter package; the owner signs in as admin@<key> and fills in the school setup.
   update 60: /start-school?demo=1 (the landing page's "Create a demo school"): a DEMO school, any school type,
   the demo fee Finance set (0 = free, no M-Pesa); it works for the days Finance set (default 7), then it is paused.
   update 62: a FREE demo waits for Doravo to approve it (order page status "approval", with a WhatsApp button);
   when its days are over, its admin signs in to make it a real school or delete it.
   API: /api/signup (routes/signup.js). Styles: the public pages' look (config/landingStyles.js) plus .ss-*.
========================================================================= */
const TOKEN_KEY = "doravo_signup_token";
const money = (n) => `KSh ${Number(n || 0).toLocaleString("en-KE")}`;
const errText = (e, fb = "Something went wrong. Try again.") => e?.response?.data?.message || fb;
const META = {
  title: "Start your school on Doravo Core | Open a school online",
  desc: "Open your school on Doravo Core in minutes: pick your school type, pay the setup fee with M-Pesa and sign in to set up classes, subjects, teachers and learners.",
  path: "/start-school",
  jsonld: { "@context": "https://schema.org", "@type": "WebPage", name: "Start your school on Doravo Core", url: "https://www.doravocore.co.ke/start-school" },
};
const DEMO_META = { ...META, title: "Create a demo school on Doravo Core | Try it with your own school", desc: "Create a demo school on Doravo Core: pick your school type, set it up with your own classes, teachers and learners, and try every step before you open your school for good." };
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Nairobi" }) : "");
const dayWord = (n) => `${n} day${Number(n) === 1 ? "" : "s"}`;

const CSS = `
.doravo-landing .ss-wrap{ width:100%; margin:0 auto; padding:clamp(28px,5vw,56px) max(8px,2.4vw) 72px; }
.doravo-landing .ss-grid{ display:grid; grid-template-columns:1.3fr 1fr; gap:28px; align-items:start; }
@media (max-width:880px){ .doravo-landing .ss-grid{ grid-template-columns:1fr; } }
.doravo-landing .ss-card{ background:#fff; border:1px solid var(--line); border-radius:20px; padding:clamp(18px,3vw,28px); box-shadow:0 18px 40px -28px rgba(22,26,38,.35); }
.doravo-landing .ss-card h2{ font:800 20px var(--head); margin:0 0 4px; color:var(--ink); }
.doravo-landing .ss-card p.ss-sub{ margin:0 0 18px; color:var(--muted); font-size:14.5px; }
.doravo-landing .ss-types{ display:grid; grid-template-columns:repeat(auto-fill,minmax(150px,1fr)); gap:10px; margin-bottom:18px; }
.doravo-landing .ss-type{ text-align:left; border:1.5px solid var(--line); border-radius:14px; padding:12px; background:var(--cream); cursor:pointer; transition:border-color .2s, box-shadow .2s; font:inherit; color:var(--ink); }
.doravo-landing .ss-type[aria-pressed="true"]{ border-color:var(--maroon); box-shadow:0 0 0 3px rgba(139,30,45,.12); background:#fff; }
.doravo-landing .ss-type b{ display:block; font-size:14.5px; }
.doravo-landing .ss-type span{ display:block; margin-top:4px; font-weight:800; color:var(--maroon); }
.doravo-landing .ss-fields{ display:grid; grid-template-columns:1fr 1fr; gap:12px 14px; }
@media (max-width:560px){ .doravo-landing .ss-fields{ grid-template-columns:1fr; } }
.doravo-landing .ss-field{ display:flex; flex-direction:column; gap:6px; font-size:13.5px; font-weight:700; color:var(--body); }
.doravo-landing .ss-field.wide{ grid-column:1/-1; }
.doravo-landing .ss-field small{ font-weight:500; color:var(--muted); }
.doravo-landing .ss-field input{ font:inherit; font-weight:500; padding:11px 12px; border-radius:12px; border:1.5px solid var(--line); background:#fff; color:var(--ink); }
.doravo-landing .ss-field input:focus{ border-color:var(--maroon); outline:none; box-shadow:0 0 0 3px rgba(139,30,45,.12); }
.doravo-landing .ss-key{ display:flex; align-items:center; gap:0; border:1.5px solid var(--line); border-radius:12px; overflow:hidden; background:#fff; }
.doravo-landing .ss-key input{ border:0; flex:1; min-width:0; box-shadow:none !important; }
.doravo-landing .ss-key em{ font-style:normal; padding:0 12px; color:var(--muted); font-weight:600; white-space:nowrap; }
.doravo-landing .ss-note{ padding:12px 14px; border-radius:12px; font-size:14px; margin:14px 0 0; }
.doravo-landing .ss-note.warn{ background:#FFF4E5; color:#7A4B00; border:1px solid #F5D3A0; }
.doravo-landing .ss-note.ok{ background:#ECFDF3; color:#05603A; border:1px solid #A6F4C5; }
.doravo-landing .ss-note.info{ background:var(--cream); color:var(--body); border:1px solid var(--line); }
.doravo-landing .ss-total{ display:flex; justify-content:space-between; align-items:center; margin:18px 0 12px; padding-top:14px; border-top:1px dashed var(--line); font-weight:800; }
.doravo-landing .ss-total b{ white-space:nowrap; font-size:22px; color:var(--maroon); }
.doravo-landing .ss-list{ list-style:none; padding:0; margin:0; display:grid; gap:10px; }
.doravo-landing .ss-list li{ display:flex; gap:10px; align-items:flex-start; font-size:14.5px; color:var(--body); }
.doravo-landing .ss-list li svg{ flex:none; margin-top:3px; color:var(--maroon); }
.doravo-landing .ss-steps{ list-style:none; padding:0; margin:18px 0; display:grid; gap:12px; }
.doravo-landing .ss-steps li{ display:flex; gap:12px; align-items:center; font-weight:600; color:var(--muted); }
.doravo-landing .ss-steps li i{ width:26px; height:26px; border-radius:50%; border:2px solid var(--line); display:inline-flex; align-items:center; justify-content:center; font-style:normal; font-size:13px; }
.doravo-landing .ss-steps li.done{ color:var(--ink); } .doravo-landing .ss-steps li.done i{ background:var(--maroon); border-color:var(--maroon); color:#fff; }
.doravo-landing .ss-steps li.now{ color:var(--ink); } .doravo-landing .ss-steps li.now i{ border-color:var(--maroon); animation:ssPulse 1.4s ease-in-out infinite; }
@keyframes ssPulse{ 50%{ box-shadow:0 0 0 6px rgba(139,30,45,.15); } }
.doravo-landing .ss-login{ font:700 20px ui-monospace,SFMono-Regular,Menlo,monospace; padding:12px 14px; border-radius:12px; background:var(--cream); border:1px solid var(--line); display:inline-block; margin:6px 0 12px; }
`;

function Shell({ children, crumb, demo = false }) {
  const rootRef = useRef(null);
  usePublicPage(rootRef, demo ? DEMO_META : META);
  return (
    <div className="doravo-landing" ref={rootRef}>
      <style>{CSS}</style>
      <SiteHeader />
      <main id="main">
        <section className="phero" aria-labelledby="page-title">
          <div className="phero-bg" aria-hidden="true"><i className="glow glow-a" /><i className="grid-lines" /></div>
          <div className="wrap">
            <nav className="crumbs" aria-label="Breadcrumb"><ol><li><Link to="/">Home</Link></li><li aria-current="page">{crumb}</li></ol></nav>
            <div className="phero-grid solo">
              <div className="phero-text">
                {demo ? (
                  <>
                    <p className="kicker">Demo school</p>
                    <h1 id="page-title">Create a demo school and try Doravo Core.</h1>
                    <p className="lede">Pick your school type and name it. Your demo school is ready a minute later: sign in, add your own classes, subjects, teachers and learners, and try everything before you open your school for good.</p>
                  </>
                ) : (
                  <>
                    <p className="kicker">Start your school</p>
                    <h1 id="page-title">Open your school on Doravo Core today.</h1>
                    <p className="lede">Pick your school type, pay the setup fee with M-Pesa and sign in a minute later. You set up classes, subjects, teachers and learners yourself, and add more features whenever you need them.</p>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
        <div className="ss-wrap">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}

export function StartSchoolForm() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const demo = params.get("demo") === "1"; // update 60
  const [plans, setPlans] = useState(null);
  const [err, setErr] = useState("");
  const [f, setF] = useState(() => ({ type: "", schoolName: "", key: "", motto: "", contactName: "", phone: "", email: "", password: "", confirm: "", refCode: readAttribution().refCode || "" }));
  const [keyState, setKeyState] = useState(null);
  const [keyTouched, setKeyTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = typeof localStorage !== "undefined" ? localStorage.getItem(TOKEN_KEY) : null;

  useEffect(() => {
    API.get("/signup/plans", { params: { t: Date.now() } }).then((r) => {
      setPlans(r.data);
      const list = demo ? r.data.demo?.types : r.data.types;
      setF((x) => ({ ...x, type: list?.length === 1 ? list[0].type : (list || []).some((t) => t.type === x.type) ? x.type : "" }));
    }).catch((e) => setErr(errText(e, "Could not load the school types. Refresh the page.")));
  }, [demo]);

  // a free key for the school name (or the key typed)
  useEffect(() => {
    const q = keyTouched ? { key: f.key } : { name: f.schoolName };
    if ((keyTouched && f.key.length < 3) || (!keyTouched && f.schoolName.trim().length < 3)) { setKeyState(null); return undefined; }
    const t = setTimeout(() => {
      API.get("/signup/key", { params: q }).then((r) => {
        setKeyState(r.data);
        if (!keyTouched) setF((x) => ({ ...x, key: r.data.key }));
      }).catch(() => setKeyState(null));
    }, 450);
    return () => clearTimeout(t);
  }, [f.schoolName, f.key, keyTouched]);

  // update 60: the demo offer has its own types, fee, days and open/closed state
  const offer = useMemo(() => {
    if (!plans) return null;
    if (!demo) return { open: plans.open, types: plans.types || [], reason: plans.reason };
    const d = plans.demo || {};
    return { open: !!d.open, types: d.types || [], reason: d.reason || "Demo schools are not open right now.", fee: Number(d.fee || 0), days: d.days || 7 };
  }, [plans, demo]);
  const free = demo && offer && !(offer.fee > 0);
  const plan = useMemo(() => (offer?.types || []).find((t) => t.type === f.type), [offer, f.type]);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    if (!plan) { setErr("Pick the type of school."); return; }
    if (f.password !== f.confirm) { setErr("The two passwords are not the same."); return; }
    if (keyState && !keyState.free) { setErr(keyState.message || "Pick another school key."); return; }
    setBusy(true);
    try {
      const r = await API.post("/signup/start", { type: f.type, schoolName: f.schoolName, key: f.key, motto: f.motto, contactName: f.contactName, phone: f.phone, email: f.email, password: f.password, ...(demo ? { demo: true } : {}), refCode: f.refCode || undefined, ...attributionPayload("/start-school"), ...(f.refCode ? { refCode: f.refCode } : {}) });
      try { localStorage.setItem(TOKEN_KEY, r.data.token); } catch { /* private mode */ }
      navigate(`/start-school/order/${r.data.token}`, { state: { first: r.data } });
    } catch (e2) { setErr(errText(e2)); } finally { setBusy(false); }
  };

  const crumb = demo ? "Demo school" : "Start your school";
  if (!plans && !err) return <Shell crumb={crumb} demo={demo}><div className="ss-card"><p className="ss-sub">Loading…</p></div></Shell>;
  return (
    <Shell crumb={crumb} demo={demo}>
      {pending && <p className="ss-note info" style={{ marginTop: 0, marginBottom: 18 }}>You started a sign-up on this device. <Link to={`/start-school/order/${pending}`}>See its progress</Link>.</p>}
      <div className="ss-grid">
        <form className="ss-card" onSubmit={submit} aria-labelledby="ss-form-title">
          <h2 id="ss-form-title">1. Your school</h2>
          {offer && !offer.open ? (
            <>
              <p className="ss-note warn" data-testid="offer-closed">{offer.reason || "Online sign-up is not open right now."}</p>
              <p className="ss-sub" style={{ marginTop: 14 }}>You can still get your school on Doravo: <a href={WA_URL} target="_blank" rel="noopener noreferrer">message us on WhatsApp</a>{plans.supportPhone ? ` or call ${plans.supportPhone}` : ""}.</p>
            </>
          ) : (
            <>
              <p className="ss-sub">{demo ? `Pick the type of school. Your demo school works for ${dayWord(offer.days)}.` : "Pick the type of school. The fee is paid once to open the school."}</p>
              <div className="ss-types" role="group" aria-label="School type">
                {/* update 65: the offer's own list. A demo offers EVERY school type (plans.demo.types), even ones with no
                    school fee set yet; plans.types (priced types only) left the demo page with few or no types to pick. */}
                {(offer?.types || []).map((t) => (
                  <button key={t.type} type="button" className="ss-type" aria-pressed={f.type === t.type} onClick={() => set({ type: t.type })} data-testid={`type-${t.type}`}>
                    <b>{t.label}</b>{demo ? (free ? <span>Free</span> : <span>{money(offer.fee)}</span>) : <span>{money(t.price)}</span>}
                  </button>
                ))}
              </div>
              <div className="ss-fields">
                <label className="ss-field wide">School name<input required value={f.schoolName} maxLength={160} onChange={(e) => set({ schoolName: e.target.value })} placeholder="e.g. Hillside Academy" /></label>
                <label className="ss-field wide">School key <small>Short name for the school in Doravo. Small letters, numbers and _ only.</small>
                  <span className="ss-key"><input value={f.key} maxLength={40} onChange={(e) => { setKeyTouched(true); set({ key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "") }); }} aria-label="School key" /><em>admin@{f.key || "key"}</em></span>
                  {keyState && <small style={{ color: keyState.free ? "#05603A" : "#B42318" }}>{keyState.free ? `“${keyState.key}” is free.` : keyState.message}</small>}
                </label>
                <label className="ss-field wide">Motto (optional)<input value={f.motto} maxLength={200} onChange={(e) => set({ motto: e.target.value })} /></label>
              </div>
              <h2 style={{ marginTop: 22 }}>2. You</h2>
              <p className="ss-sub">You become the school admin.</p>
              <div className="ss-fields">
                <label className="ss-field">Your full name<input required value={f.contactName} maxLength={120} onChange={(e) => set({ contactName: e.target.value })} /></label>
                <label className="ss-field">{free ? "Phone number" : "M-Pesa phone"} <small>{free ? "One demo school per phone number." : "The prompt comes to this phone."}</small><input required inputMode="tel" placeholder="0712 345 678" value={f.phone} onChange={(e) => set({ phone: e.target.value })} /></label>
                <label className="ss-field wide">Email (optional)<input type="email" value={f.email} onChange={(e) => set({ email: e.target.value })} /></label>
                <label className="ss-field">Admin password <small>At least 8 characters, letters and numbers.</small><input required type="password" autoComplete="new-password" value={f.password} onChange={(e) => set({ password: e.target.value })} /></label>
                <label className="ss-field">Type it again<input required type="password" autoComplete="new-password" value={f.confirm} onChange={(e) => set({ confirm: e.target.value })} /></label>
                <label className="ss-field wide">Referral code (optional) <small>If a school or teacher shared their Doravo link with you, their code is already filled in from that link. Type it here only if you opened Doravo another way.</small><input value={f.refCode || ""} maxLength={60} onChange={(e) => set({ refCode: e.target.value })} placeholder="e.g. REF-EREGI" /></label>
              </div>
              {demo ? (
                <div className="ss-total"><span>{`Demo school, ${dayWord(offer.days)}`}</span><b>{free ? "Free" : money(offer.fee)}</b></div>
              ) : (
                <div className="ss-total"><span>{plan ? `${plan.label} setup fee` : "Setup fee"}</span><b>{plan ? money(plan.price) : "—"}</b></div>
              )}
              {err && <p className="ss-note warn" role="alert">{err}</p>}
              <button className="btn btn-maroon btn-xl" type="submit" disabled={busy} style={{ width: "100%", justifyContent: "center", marginTop: 12 }} data-testid="pay">
                {free ? (busy ? "Sending your request…" : "Request my demo school")
                  : busy ? "Sending the M-Pesa prompt…" : plan ? `Pay ${money(plan.price)} with M-Pesa` : "Pay with M-Pesa"}
              </button>
              <p style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 10 }}>By opening a school you agree to use Doravo Core for your school's own records. Your password is stored only as a secure hash.</p>
            </>
          )}
          {err && offer && !offer.open && <p className="ss-note warn" role="alert">{err}</p>}
          {demo ? (
            <p className="ss-note info" data-testid="to-start">Ready to open your school for good? <Link to="/start-school">Start your school</Link>.</p>
          ) : plans?.demo?.open ? (
            <p className="ss-note info" data-testid="to-demo">Want to try it first? <Link to="/start-school?demo=1">Create a demo school</Link>{plans.demo.fee > 0 ? "" : " (free)"}.</p>
          ) : null}
        </form>
        <aside className="ss-card" aria-labelledby="ss-what">
          <h2 id="ss-what">What you get</h2>
          <p className="ss-sub">{plans?.welcome || "A live school in minutes, with no installation."}</p>
          <ul className="ss-list">
            <li><Icon name="check" size={16} stroke={2.6} /><span>{demo ? "Your own demo school" : "Your own school on Doravo Core"}, signed in to as <b>admin@{f.key || "yourkey"}</b></span></li>
            {demo && offer && free && <li><Icon name="check" size={16} stroke={2.6} /><span>Doravo approves your request, then you get an SMS and can sign in.</span></li>}
            {demo && offer && <li><Icon name="check" size={16} stroke={2.6} /><span>It works for {dayWord(offer.days)}. Then you choose: make it a real school (what you paid for the demo counts toward the price) or delete it.</span></li>}
            <li><Icon name="check" size={16} stroke={2.6} /><span>A guided setup: school details, classes, subjects, your first teacher and learner</span></li>
            {(plans?.included || []).map((m) => <li key={m}><Icon name="check" size={16} stroke={2.6} /><span>{m}</span></li>)}
            <li><Icon name="check" size={16} stroke={2.6} /><span>Need more later (LMS, fees, boarding)? Press <b>Request this feature</b> inside your school</span></li>
          </ul>
          <p className="ss-note info">Already have a school on Doravo? <SignIn>Sign in</SignIn>.</p>
        </aside>
      </div>
    </Shell>
  );
}

const STEP_ORDER = ["pending", "paid", "creating", "ready"];
export function StartSchoolOrder() {
  const { token } = useParams();
  const [o, setO] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let stop = false;
    let timer = null;
    const tick = async () => {
      try {
        const r = await API.get(`/signup/order/${encodeURIComponent(token)}`, { params: { t: Date.now() } });
        if (stop) return;
        setO(r.data); setErr("");
        if (r.data.status === "ready") { try { localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } }
        if (!["ready", "failed", "cancelled", "declined", "removed"].includes(r.data.status)) timer = setTimeout(tick, r.data.status === "approval" ? 15000 : 4000);
      } catch (e) {
        if (stop) return;
        setErr(errText(e, "Could not check the payment. Retrying…"));
        if (e?.response?.status !== 404) timer = setTimeout(tick, 8000);
      }
    };
    tick();
    return () => { stop = true; clearTimeout(timer); };
  }, [token]);

  const at = o ? (o.status === "approval" ? 0 : STEP_ORDER.indexOf(o.status)) : -1;
  const freeDemo = !!(o && o.demo && !(Number(o.amount) > 0)); // update 60: no payment steps
  const steps = freeDemo ? [["Waiting for Doravo to approve", 0], ["Making your school", 2], ["Ready to sign in", 3]] // update 62
    : [["Payment requested", 0], ["Payment received", 1], ["Making your school", 2], ["Ready to sign in", 3]];
  return (
    <Shell crumb="Your school" demo={!!(o && o.demo)}>
      <div className="ss-card" aria-live="polite">
        {!o && !err && <p className="ss-sub">Checking…</p>}
        {err && !o && <p className="ss-note warn">{err}</p>}
        {o && (
          <>
            <h2>{o.schoolName}</h2>
            <p className="ss-sub">{o.step}{o.status === "pending" && !o.manual ? ". Enter your M-Pesa PIN on your phone." : "."}</p>
            {o.status === "approval" && ( // update 62: a free demo waits for Doravo
              <div data-testid="demo-approval">
                <p className="ss-note info" style={{ marginTop: 0 }}>We got your request for a demo school. Doravo checks it and approves it, usually the same day. You get an SMS on {o.phone} when your school is ready; this page updates by itself too.</p>
                <a className="btn btn-maroon" target="_blank" rel="noopener noreferrer" data-testid="demo-whatsapp" style={{ marginTop: 12 }}
                  href={waLink(`Hello Doravo, I asked for a demo school: ${o.schoolName} (sign-up ${o.accountRef}). My name is ${o.contactName || ""}, phone ${o.phone || ""}. Please approve it.`)}>
                  Message Doravo on WhatsApp
                </a>
                {o.supportPhone && <p className="ss-sub" style={{ marginTop: 10 }}>Or call {o.supportPhone}.</p>}
              </div>
            )}
            {o.status === "declined" && (
              <>
                <p className="ss-note warn">{o.note || "Your request was not approved."}</p>
                <a className="btn btn-maroon" href={waLink(`Hello Doravo, about my demo school request ${o.accountRef} (${o.schoolName}).`)} target="_blank" rel="noopener noreferrer" style={{ marginTop: 14 }}>Ask Doravo on WhatsApp</a>
              </>
            )}
            {o.status === "removed" && <p className="ss-note info">This demo school was deleted.</p>}
            {["approval", "declined", "removed"].includes(o.status) ? null : ["failed", "cancelled"].includes(o.status) ? (
              <>
                <p className="ss-note warn">{o.note || "The payment did not go through. No school was made."}</p>
                <Link className="btn btn-maroon" to={o.demo ? "/start-school?demo=1" : "/start-school"} style={{ marginTop: 14 }}>Try again</Link>
              </>
            ) : (
              <ol className="ss-steps">
                {steps.map(([label, i]) => (
                  <li key={label} className={at > i || o.status === "ready" ? "done" : at === i ? "now" : ""}><i>{at > i || o.status === "ready" ? "✓" : i + 1}</i>{label}</li>
                ))}
              </ol>
            )}
            {o.manual && o.status === "pending" && <p className="ss-note info">Pay {money(o.amount)} to Doravo with account <b>{o.accountRef}</b>, then send the M-Pesa message to Doravo. This page updates when the payment is confirmed.</p>}
            {o.status !== "ready" && o.note && !["failed", "cancelled", "declined", "removed"].includes(o.status) && <p className="ss-note info">{o.note}</p>}
            {o.status === "ready" && o.ended && <p className="ss-note warn" data-testid="demo-ended">The free days of this demo school ended on {fmtDate(o.expiresAt)}. Nothing was deleted: sign in as <b>{o.login}</b> to make it a real school or delete it.</p>}
            {o.status === "ready" && !o.ended && (
              <>
                <p className="ss-note ok" style={{ marginTop: 0 }}>Your {o.demo ? "demo school" : "school"} is ready. Sign in with this username and the password you chose:</p>
                <div className="ss-login" data-testid="signup-login">{o.login}</div>
                <p className="ss-sub">After signing in you fill in the school setup: details, classes, subjects, your first teacher and learner.</p>
                {o.demo && o.expiresAt && <p className="ss-note info" data-testid="demo-ends">Your demo school works until {fmtDate(o.expiresAt)}. Then you choose: make it a real school or delete it.</p>}
                <Link className="btn btn-maroon btn-xl" to="/login">Sign in to {o.schoolName}</Link>
              </>
            )}
            {o.receipt && <p style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 14 }}>M-Pesa receipt {o.receipt} · Sign-up {o.accountRef}</p>}
          </>
        )}
      </div>
    </Shell>
  );
}

export default StartSchoolForm;
