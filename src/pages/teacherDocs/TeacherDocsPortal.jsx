import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  FileText, LogIn, LogOut, UserRound, Plus, NotebookPen, ClipboardList, Receipt, Lock, Unlock, Download, Save, Trash2, ArrowLeft,
  ListChecks, Smartphone, CheckCircle2, AlertTriangle, BookOpen, Sparkles, FileType2, FileSpreadsheet, GraduationCap, Wallet, Clock3,
  Store, Monitor, Layers, ShieldCheck, Repeat2, Target, Check, ChevronRight,
} from "lucide-react";
import { APP_DOWNLOADS } from "../../config/appReleases";
import { inDoravoApp, schemesMode, goToSchoolSignIn } from "../../utils/appMode";
import SchoolSignInLink from "../../components/SchoolSignInLink";
import { Screen, Button, Tabs, Panel, EmptyState, StatusCard, Badge, PasswordField, ConfirmProvider, PageOverlay, Skeleton, useConfirm, TopActions } from "../../components/dashboard/DashboardKit";
import { tokenApi, hasToken, saveToken, dropToken, errText, fmtDay, money } from "../../components/live/liveUtil";
import { saveBlob } from "../../utils/serverPdf";
import { PayAmount, WalletCard } from "../../components/wallet/WalletPay";
import { amountOk, readAmount } from "../../utils/walletPay";
import useDoravoWallet from "../../utils/useDoravoWallet";
import { SchemeTable, LessonPlanForm, SloOpenerSwitch, CoursebookPicker, CambridgeSource, PROF_DOCS_CSS } from "../../components/profDocs/ProfDocsWorkspace";
import { parseOutline, toOutline, termTally, outlineLessons, sloOpenerOn, sloOpenerText } from "../../components/profDocs/profDocsUtil";
import { SubStrandPicker, TermCapacity, TermTally, TallyChip, TERM_FIT_CSS } from "../../components/profDocs/TermFit";
import { designGroups, designOptionLabel, curriculumGradeLabel } from "../../utils/designGroups";
import ProtectedPreview from "./ProtectedPreview";
import { scheduleInfo } from "./scheduleUtil";
import { KEC_FORM4, form4KecUrl, form4KecOutline } from "./form4Kec";
import StructuredTopicEditor from "./StructuredTopicEditor";
import { outlineToTopicDraft, draftToOutline, removeTopicSelection, removeStrandSelection, hasInvalidLessonInput } from "./topicEditorUtil";
import { REFERENCE_RESOURCES, searchResources, schemePreflight, previewMatches } from "./curriculumTools";
import ForgotPassword, { ForgotLink } from "../../components/auth/ForgotPassword";
import { UsagePolicy, PrivacyPolicy, POLICY_CSS } from "./TeacherDocsPolicies";
import PortalGuides from "../../guides/PortalGuides";
import StickyUnder from "../../components/StickyUnder";
import ReferralCard from "../../components/referrals/ReferralCard"; // My account: refer a teacher, earn a wallet reward
import { attributionPayload } from "../../utils/linkAudit"; // joins link opens to sign-up/sign-in (Finance audit + referrals)

/* =========================================================================
   DORAVO TEACHER DOCS (update 40)  /schemes, /schemes/my, /schemes/doc/:id
   Any teacher (no Doravo school needed) creates an account, generates a scheme of work, record of work
   or lesson plan for their level, previews it free and pays per document with M-Pesa to unlock editing
   and the PDF / Word / Excel files. Backend: /api/doc-shop (public, app, desk).
   The login is separate from school logins (own token key), like the Live Classes learner portal.
========================================================================= */

export const DOCS_KEY = "teacher_docs_token";
const KIND_ICON = { scheme: ClipboardList, record: BookOpen, lesson_plan: NotebookPen };
const kindName = (meta, doc) => meta?.formats?.[doc.format]?.kinds?.[doc.kind] || { scheme: "Scheme of work", record: "Record of work", lesson_plan: "Lesson plan" }[doc.kind];
const localPhone = (p) => (p ? `0${String(p).slice(-9)}` : "");
const filenameFrom = (cd, fallback) => { const m = /filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i.exec(cd || ""); try { return m ? decodeURIComponent(m[1] || m[2]) : fallback; } catch { return fallback; } };

function Field({ label, hint, children, full }) {
  return <label className={`dc-field${full ? " is-full" : ""}`}><span className="dc-field-label">{label}</span>{children}{hint && <span className="td-muted td-small">{hint}</span>}</label>;
}
const Note = ({ tone, children }) => <div className="td-note" data-tone={tone}>{tone === "bad" ? <AlertTriangle size={16} /> : tone === "good" ? <CheckCircle2 size={16} /> : <Sparkles size={16} />}<span>{children}</span></div>;

export default function TeacherDocsPortal() {
  const topRef = useRef(null); // update 47: panels with buttons stick just under this bar
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const [signedIn, setSignedIn] = useState(() => hasToken(DOCS_KEY));
  const api = useMemo(() => tokenApi(DOCS_KEY, () => setSignedIn(false)), []);
  const [meta, setMeta] = useState(null);
  const [metaError, setMetaError] = useState("");
  const [meRaw, setMe] = useState(null);
  const me = signedIn ? meRaw : null;
  const [gate, setGate] = useState(false);
  const page = id ? "doc" : location.pathname.startsWith("/schemes/my") ? "my" : location.pathname.startsWith("/schemes/terms") ? "terms" : location.pathname.startsWith("/schemes/privacy") ? "privacy" : "home";

  const fetchMeta = useCallback(() => api.get("/doc-shop/public/meta").then((r) => { setMeta(r.data); setMetaError(""); }).catch((e) => setMetaError(errText(e))), [api]);
  useEffect(() => { fetchMeta(); }, [fetchMeta]);
  const loadMeta = () => { setMetaError(""); fetchMeta(); };
  const loadMe = useCallback(() => (signedIn ? api.get("/doc-shop/app/me").then((r) => setMe(r.data.customer)).catch(() => {}) : Promise.resolve()), [api, signedIn]);
  useEffect(() => { loadMe(); }, [loadMe]);
  useEffect(() => { document.title = "Schemes of work, records and lesson plans | Doravo Teacher Docs"; }, []);

  const onToken = (t, customer) => { saveToken(DOCS_KEY, t); setSignedIn(true); setMe(customer || null); setGate(false); navigate("/schemes/my"); };
  const signOut = () => { dropToken(DOCS_KEY); setSignedIn(false); setMe(null); navigate("/schemes"); };

  return (
    <ConfirmProvider>
      <style>{PROF_DOCS_CSS}</style>
      <style>{CSS}</style>
      <style>{POLICY_CSS}</style>
      <header className="td-top" ref={topRef}>
        <button type="button" className="td-brand" onClick={() => navigate("/schemes")}><span className="td-logo"><FileText size={18} /></span><span><b>Doravo</b> Teacher Docs</span></button>
        <nav className="td-nav">
          {/* update 50: guides for Teacher Docs (generating schemes, lesson plans, paying, downloading) */}
          <PortalGuides portal="docs" plain />
          {signedIn && <button type="button" data-guide="td-my" className={page === "my" || page === "doc" ? "on" : ""} onClick={() => navigate("/schemes/my")}><ClipboardList size={15} /> <span>My documents</span></button>}
          {/* update 44: the marketplace for teachers on their own (sell papers, live classes) */}
          <button type="button" onClick={() => navigate("/contribute")} title="Sell your papers and live classes"><Store size={15} /> <span>Marketplace</span></button>
          {/* update 75: the "School sign-in" button was removed from this bar on request; the way back stays under the
              log in / create account form (the "Signing in to your school?" note) and in Account → "Use the full Doravo app" */}
          {signedIn ? <button type="button" onClick={signOut}><LogOut size={15} /> <span>Sign out</span></button> : <button type="button" className="cta" data-guide="td-signin" onClick={() => setGate(true)}><LogIn size={15} /> <span>Log in</span></button>}
        </nav>
      </header>
      {/* after the bar, so its ref is set when this measures it (update 50) */}
      <StickyUnder target={topRef} />
      {gate && !signedIn ? (
        meta ? <Gate api={api} meta={meta} start={gate === "signup" ? "signup" : "login"} onToken={onToken} onClose={() => setGate(false)} /> : <Screen><StatusCard loading title="Loading…" /></Screen>
      ) : (
        <Screen>
          {metaError && !meta && <StatusCard error title="Could not reach Doravo" message={metaError}><Button onClick={loadMeta}>Try again</Button></StatusCard>}
          {!meta && !metaError && <Skeleton h={220} />}
          {meta && page === "home" && <Home meta={meta} signedIn={signedIn} onStart={() => (signedIn ? navigate("/schemes/my") : setGate("signup"))} />}
          {meta && page === "terms" && <UsagePolicy meta={meta} />}
          {meta && page === "privacy" && <PrivacyPolicy meta={meta} />}
          {meta && (page === "my" || page === "doc") && !signedIn && <EmptyState Icon={LogIn} title="Log in to see your documents"><Button variant="primary" onClick={() => setGate(true)}>Log in</Button></EmptyState>}
          {meta && page === "my" && signedIn && <Mine api={api} meta={meta} me={me} reloadMe={loadMe} onOpen={(docId) => navigate(`/schemes/doc/${docId}`)} />}
          {meta && page === "doc" && signedIn && <DocView key={id} api={api} meta={meta} me={me} id={id} onBack={() => navigate("/schemes/my")} onOpen={(docId) => navigate(`/schemes/doc/${docId}`)} />}
          {meta && <p className="td-muted td-small td-legal"><a href="/schemes/terms">Usage Policy</a> · <a href="/schemes/privacy">Data Collection and Protection Policy</a>{meta.supportPhone ? ` · Help: ${meta.supportPhone}` : ""}</p>}
        </Screen>
      )}
    </ConfirmProvider>
  );
}

/* Update 42: the rules Doravo Finance has switched on, in plain words (empty when none are on). */
function ruleLines(meta, fm) {
  const r = meta.rules || {};
  const k = fm ? { scheme: fm.kinds.scheme.toLowerCase(), record: fm.kinds.record.toLowerCase(), plan: fm.kinds.lesson_plan.toLowerCase(), lesson: fm.format.words.lesson.toLowerCase() }
    : { scheme: "scheme of work", record: "record of work", plan: "lesson plan", lesson: "lesson" };
  const out = [];
  if (r.recordNeedsPaidScheme) out.push(`A ${k.record} is made from a ${k.scheme} you have paid for: unlock the ${k.scheme} first.`);
  if (r.recordMinLessons > 0) out.push(`A ${k.record} needs at least ${r.recordMinLessons} ${k.lesson}s (breaks and revision / catch-up rows do not count).`);
  if (r.lessonPlanMinBuy > 1) out.push(`${k.plan.charAt(0).toUpperCase() + k.plan.slice(1)}s are paid for ${r.lessonPlanMinBuy} at a time (${money((meta.prices?.lesson_plan || 0) * r.lessonPlanMinBuy)}). Plans you have not made yet unlock as soon as you make them.`);
  return out;
}

const planPriceText = (meta, credits) => (credits > 0 ? `${credits} prepaid left`
  : meta.rules?.lessonPlanMinBuy > 1 && meta.prices.lesson_plan > 0 ? `${money(meta.prices.lesson_plan)} each, in sets of ${meta.rules.lessonPlanMinBuy}` : money(meta.prices.lesson_plan));

/* ---------------- landing ---------------- */
/* update 44: what every generated document carries (the selling points), shown on the landing page */
const QUALITY = [
  [Target, "Curriculum-based starting points", "KICD designs for CBE Grades 1–12 and DTE; historical Cambridge IGCSE and AS/A Level syllabus topic maps and clearly marked teacher planning prompts for International: Cambridge."],
  [Layers, "Rich learning experiences", "At least four activities in every lesson: understanding, practice and values, in that order, written the KICD way and fitted to your learning area."],
  [Repeat2, "No copy-paste lessons", "A library of activities for every learning area means no two lessons in a scheme read the same, even in long sub strands."],
  [BookOpen, "Resources and assessment per lesson", "Learning resources chosen for the learning area and assessment that moves from oral questions to observation, practical tasks and written work."],
  [NotebookPen, "Complete lesson plans", "Outcomes, inquiry question, experiences, resources, organisation of learning, core competencies, values, PCIs, links to other areas, the lesson steps timed to your lesson length and an extended activity."],
  [ShieldCheck, "Pay only for what you download", "Preview free. The M-Pesa prompt comes only when you press Download, and if a payment goes through but the document does not open, it unlocks on its own or you claim it with the M-Pesa code."],
];

function GetTheApp() {
  const navigate = useNavigate();
  const app = inDoravoApp();
  if (app && schemesMode()) return null;
  if (app) {
    return (
      <Panel title="Use this app for Teacher Docs only" Icon={Smartphone} style={{ marginTop: 14 }} desc="Open straight to your schemes and the marketplace every time, with nothing about a school.">
        <Button variant="primary" Icon={CheckCircle2} onClick={() => navigate("/schemes?app=schemes")}>Make this my Teacher Docs app</Button>
        <p className="td-muted td-small" style={{ marginTop: 8 }}>You can change back any time under Account.</p>
      </Panel>
    );
  }
  const list = APP_DOWNLOADS.filter((d) => d.id === "android" || d.id === "windows");
  return (
    <Panel title="Get the Teacher Docs app" Icon={Smartphone} style={{ marginTop: 14 }} desc="The Doravo app on your phone or computer, set up for schemes of work and the marketplace only. No school menus.">
      <div className="td-apps">
        {list.map((d) => (
          <div key={d.id} className="td-app">
            {d.id === "android" ? <Smartphone size={22} /> : <Monitor size={22} />}
            <div><b>{d.platform}</b><span className="td-muted td-small">{d.needs} · {d.size}</span></div>
            <a className="dc-btn dc-btn-primary" href={d.href} rel="noopener" download>{d.id === "android" ? "Download for Android" : "Download for Windows"}</a>
          </div>
        ))}
      </div>
      <ol className="td-steps" style={{ marginTop: 12 }}>
        <li>Download and install the app (Android: open the file and tap Install; Windows: open the installer and click Install).</li>
        <li>Open the app. On the first screen tap <b>Not at a Doravo school? Use this app for Teacher Docs</b>.</li>
        <li>That's it: from then on the app opens straight to Teacher Docs and the marketplace. Already installed on Android? <a href="https://www.doravocore.co.ke/schemes?app=schemes">Open Teacher Docs in the app</a>.</li>
      </ol>
    </Panel>
  );
}

function Home({ meta, signedIn, onStart }) {
  const p = meta.prices || {};
  const rules = ruleLines(meta);
  const setSize = meta.rules?.lessonPlanMinBuy > 1 ? meta.rules.lessonPlanMinBuy : 1;
  return (
    <>
      <section className="td-hero">
        <h1>Schemes of work, records of work and lesson plans in minutes.</h1>
        <p>Pick your learning area and class. Doravo fills the scheme from the selected curriculum design: units or strands, topics, outcomes, inquiry questions, varied learning experiences, resources and assessment, week by week. Preview it free, pay with M-Pesa only when you download, then edit and print.</p>
        <div className="td-points">
          <span><GraduationCap size={15} /> CBE and DTE (KICD); Cambridge IGCSE and AS/A (historical archive)</span>
          <span><FileType2 size={15} /> PDF, Word and Excel</span>
          <span><Wallet size={15} /> Pay per document with M-Pesa</span>
        </div>
        <div style={{ marginTop: 16, display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Button variant="primary" Icon={signedIn ? ClipboardList : Sparkles} onClick={onStart}>{signedIn ? "Open my documents" : "Create a free account"}</Button>
        </div>
      </section>
      {!meta.enabled && <Note tone="bad">Payments are paused for a moment. You can still prepare and preview documents.</Note>}
      <div className="td-prices">
        {[["scheme", "Scheme of work", "A whole term, week by week", ClipboardList], ["record", "Record of work", "Made from your scheme in one click", BookOpen], ["lesson_plan", "Lesson plan", "From any lesson of your scheme, or any topic", NotebookPen]].map(([k, t, d, icon]) => (
          <div key={k} className="td-price">{React.createElement(icon, { size: 20 })}<b>{t}</b><span className="td-amount">{money(p[k])}{k === "lesson_plan" && setSize > 1 && p[k] > 0 ? " each" : ""}</span><span className="td-muted">{k === "lesson_plan" && setSize > 1 && p[k] > 0 ? `Sold in sets of ${setSize} (${money(p[k] * setSize)})` : d}</span></div>
        ))}
      </div>
      {rules.length > 0 && <Note><b>Good to know:</b><ul className="td-rules">{rules.map((x) => <li key={x}>{x}</li>)}</ul></Note>}
      <h2 className="td-h2">What you get in every document</h2>
      <div className="td-quality">
        {QUALITY.map(([icon, t, d]) => <div key={t}>{React.createElement(icon, { size: 20 })}<b>{t}</b><span className="td-muted td-small">{d}</span></div>)}
      </div>
      <Panel title="How it works" Icon={ListChecks} style={{ marginTop: 14 }}>
        <ol className="td-steps">
          <li><b>Create your account</b> with your phone number and your school's name (printed on every document).</li>
          <li><b>Generate.</b> Choose the curriculum design and the sub strands for the term; Doravo spreads them over the weeks and leaves out half-term.</li>
          <li><b>Preview free.</b> See the first {meta.previewRows} lessons in full and the outline of the rest.</li>
          <li><b>Pay only when you download.</b> Press Download and approve the M-Pesa prompt on your phone; the whole document unlocks: edit any cell and download the PDF, Word or Excel file as many times as you need.</li>
        </ol>
      </Panel>
      <GetTheApp />
      <Panel title="Levels and formats" Icon={GraduationCap} style={{ marginTop: 14 }}>
        <div className="td-levels">
          {meta.types.map((t) => <div key={t.key}><b>{t.label}</b><span className="td-muted td-small">{t.formatLabel} · {t.library ? t.system === "cambridge" ? "archived Cambridge syllabus library (historical editions)" : "filled from the KICD design" : "from your own topics, or blank"}</span></div>)}
        </div>
      </Panel>
      <Panel title="Sell your own papers" Icon={Store} style={{ marginTop: 14 }} desc="Write exams, assignments and question sets with marking schemes, or run live classes, and earn from schools across Kenya.">
        <Button Icon={Store} onClick={() => { window.location.assign("/contribute"); }}>Open the marketplace</Button>
      </Panel>
      <p className="td-muted td-small" style={{ marginTop: 16 }}>At a Doravo school? Your school portal already has Professional Documents for free; this shop is for teachers on their own.{meta.supportPhone ? ` Help: ${meta.supportPhone}.` : ""}</p>
    </>
  );
}

/* ---------------- sign up / sign in ---------------- */
/* update 51: a light log-in screen in the style of the app's sign-in (dc-auth), log in first;
   "Create an account" only for teachers with no account yet. */
function Gate({ api, meta, start = "login", onToken, onClose }) {
  const [mode, setMode] = useState(start);
  const [f, setF] = useState({ name: "", phone: "", email: "", password: "", schoolName: "", schoolType: "junior", tscNo: "", terms: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const swap = (m) => { setMode(m); setError(""); window.scrollTo({ top: 0, behavior: "smooth" }); };
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const r = mode === "signup"
        ? await api.post("/doc-shop/public/signup", { ...f, refCode: f.refCode || undefined, ...attributionPayload("/schemes"), ...(f.refCode ? { refCode: f.refCode } : {}) })
        : await api.post("/doc-shop/public/login", { phone: f.phone, password: f.password, ...attributionPayload("/schemes") });
      onToken(r.data.token, r.data.customer);
    } catch (err) { setError(errText(err)); } finally { setBusy(false); }
  }
  const signup = mode === "signup";
  const forgot = mode === "forgot"; // update 96: reset with a code sent to the account's phone (Doravo pays)
  return (
    <div className="td-auth">
      <aside className="td-auth-side">
        <div className="td-auth-brand"><span className="td-logo"><FileText size={18} /></span><span><b>Doravo</b> Teacher Docs</span></div>
        <p className="td-auth-quote">Schemes of work, records of work and lesson plans from curriculum-based starting points, ready in minutes.</p>
        <ul className="td-auth-points">
          <li><Check size={15} /> Preview free, pay by M-Pesa only when you download</li>
          <li><Check size={15} /> Your school name printed on every document</li>
          <li><Check size={15} /> CBE, DTE and more formats</li>
        </ul>
      </aside>
      <div className="td-auth-main">
        <div className="td-auth-top"><button type="button" className="td-auth-back" onClick={onClose}><ArrowLeft size={15} /> Back</button></div>
        <div className={`td-auth-card${signup ? " is-wide" : ""}`}>
          <div>
            <h1 className="td-auth-title">{signup ? "Create your account" : forgot ? "Reset your password" : "Log in"}</h1>
            {!forgot && <p className="td-auth-desc">{signup ? "For any teacher in Kenya. It takes a minute." : "Use the phone number and password of your Teacher Docs account."}</p>}
          </div>
          {forgot && (
            <ForgotPassword api={api} portal="tdocs" nameLabel="Phone number of your account" nameType="tel" minLength={8}
              passwordHint="At least 8 characters with letters and numbers." initialName={f.phone}
              onBack={(name) => { if (name) set("phone", name); set("password", ""); swap("login"); }} />
          )}
          {!forgot && error && <Note tone="bad">{error}</Note>}
          {!forgot && <form onSubmit={submit} className={signup ? "dc-form-2" : "td-auth-form"}>
            {signup && <Field label="Your full name"><input className="dc-input" value={f.name} onChange={(e) => set("name", e.target.value)} maxLength={120} required autoComplete="name" /></Field>}
            <Field label="Phone number" hint={signup ? "You log in with it. M-Pesa prompts go to it." : undefined}><input className="dc-input" inputMode="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="0712 345 678" required autoComplete="tel" /></Field>
            <PasswordField id="td-pw" label="Password" value={f.password} onChange={(e) => set("password", e.target.value)} autoComplete={signup ? "new-password" : "current-password"} hint={signup ? "At least 8 characters with letters and numbers" : undefined} />
            {signup && (
              <>
                <Field label="School name" hint="Printed at the top of your documents. You can change it later."><input className="dc-input" value={f.schoolName} onChange={(e) => set("schoolName", e.target.value)} maxLength={160} /></Field>
                <Field label="I teach in"><select className="dc-select" value={f.schoolType} onChange={(e) => set("schoolType", e.target.value)}>{meta.types.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select></Field>
                <Field label="Email (optional)"><input className="dc-input" type="email" value={f.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" /></Field>
                <Field label="TSC number (optional)"><input className="dc-input" value={f.tscNo} onChange={(e) => set("tscNo", e.target.value)} maxLength={20} /></Field>
                <Field label="Referral code (optional)" hint="If a teacher shared their Doravo link with you, theirs is already remembered from that link. Type it here only if you opened Doravo another way."><input className="dc-input" value={f.refCode || ""} onChange={(e) => set("refCode", e.target.value)} maxLength={60} placeholder="e.g. REF-T42" /></Field>
                <label className="td-check is-full"><input type="checkbox" checked={f.terms} onChange={(e) => set("terms", e.target.checked)} /> <span>I accept the <a href="/schemes/terms" target="_blank" rel="noopener noreferrer">Usage Policy</a> and the <a href="/schemes/privacy" target="_blank" rel="noopener noreferrer">Data Collection and Protection Policy</a>. I check documents and their curriculum sources before use; I pay Doravo by M-Pesa only when I download.</span></label>
              </>
            )}
            <div className="is-full"><Button type="submit" variant="primary" size="lg" className="td-auth-submit" loading={busy} Icon={signup ? UserRound : LogIn}>{signup ? "Create account" : "Log in"}</Button></div>
          </form>}
          {!signup && !forgot && <p className="td-muted td-small" style={{ margin: 0 }}><ForgotLink data-guide="td-forgot" onClick={() => swap("forgot")} /> We send a code to your phone.{meta.supportPhone ? ` Help: ${meta.supportPhone}.` : ""}</p>}
          {!forgot && <div className="td-auth-or"><span>{signup ? "Already have an account?" : "No account yet?"}</span></div>}
          {!forgot && (signup
            ? <Button size="lg" className="td-auth-submit" data-guide="td-have-account" onClick={() => swap("login")}>Log in instead</Button>
            : <Button size="lg" className="td-auth-submit" data-guide="td-new-account" onClick={() => swap("signup")}>Create an account</Button>)}
          <SchoolSignInLink />
        </div>
      </div>
    </div>
  );
}

/* ---------------- signed in ---------------- */
function Mine({ api, meta, me, reloadMe, onOpen }) {
  const [tab, setTab] = useState("docs");
  const [schemeDirty, setSchemeDirty] = useState(false);
  const switchTab = (next) => { if (tab === "scheme" && next !== tab && schemeDirty && !window.confirm("Your scheme inputs have not been saved. Leave this screen? Copy your outline first if you need a backup.")) return; setTab(next); };
  return (
    <>
      <h1 className="td-h1">Hello{me?.name ? `, ${me.name.split(" ")[0]}` : ""} 👋</h1>
      <div style={{ marginBottom: 14 }}>
        <Tabs value={tab} onChange={switchTab} tabs={[
          { key: "docs", label: "My documents", Icon: FileText },
          { key: "scheme", label: "New scheme of work", Icon: Plus },
          { key: "plan", label: "New lesson plan", Icon: NotebookPen },
          { key: "record", label: "Record of work covered", Icon: BookOpen },
          { key: "orders", label: "Payments & wallet", Icon: Receipt },
          { key: "account", label: "Account", Icon: UserRound },
        ]} />
      </div>
      {tab === "docs" && <DocList api={api} meta={meta} onOpen={onOpen} onNew={() => setTab("scheme")} />}
      {tab === "scheme" && me && <NewScheme api={api} meta={meta} me={me} onSaved={onOpen} onDirty={setSchemeDirty} />}
       {tab === "plan" && me && <NewPlan api={api} meta={meta} me={me} onSaved={onOpen} />}
       {tab === "record" && <NewRecord api={api} meta={meta} onOpen={onOpen} onNew={() => setTab("scheme")} />}
       {(tab === "scheme" || tab === "plan") && !me && <Skeleton h={160} />}
      {tab === "orders" && <><MyWallet api={api} me={me} /><Orders api={api} /></>}
      {tab === "account" && me && <Account key={JSON.stringify(me)} api={api} meta={meta} me={me} onSaved={reloadMe} />}
    </>
  );
}

function DocList({ api, meta, onOpen, onNew }) {
  const ask = useConfirm();
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(() => api.get("/doc-shop/app/docs").then((r) => setList(r.data.docs || [])).catch((e) => setError(errText(e))), [api]);
  useEffect(() => { load(); }, [load]);
  const remove = async (d) => {
    if (!(await ask(`Delete "${d.title}"?${d.paid ? " You paid for it; deleting cannot be undone." : ""}`, { danger: true, confirmLabel: "Delete" }))) return;
    try { await api.delete(`/doc-shop/app/docs/${d.id}`); load(); } catch (e) { setError(errText(e)); }
  };
  if (error && !list) return <StatusCard error title="Could not load your documents" message={error} />;
  if (!list) return <Skeleton h={140} />;
  if (!list.length) return <EmptyState Icon={FileText} title="No documents yet" hint="Start with a scheme of work: records of work and lesson plans are made from it in one click."><Button variant="primary" Icon={Plus} onClick={onNew}>New scheme of work</Button></EmptyState>;
  return (
    <div className="td-docs">
      {error && <Note tone="bad">{error}</Note>}
      {list.map((d) => {
        return (
          <div key={d.id} className="td-doc">
            <button type="button" className="td-doc-main" onClick={() => onOpen(d.id)}>
              {React.createElement(KIND_ICON[d.kind] || FileText, { size: 20 })}
              <span><b>{d.title}</b><span className="td-muted td-small">{kindName(meta, d)} · {d.className} · Term {d.term}, {d.year} · {fmtDay(d.updated || d.created)}</span></span>
            </button>
            <span className="td-doc-side">
              {d.paid ? <Badge tone="success"><Unlock size={12} /> Unlocked</Badge> : <Badge tone="warning"><Lock size={12} /> {money(d.price)}</Badge>}
              <Button size="sm" variant="ghost" Icon={Trash2} onClick={() => remove(d)} aria-label={`Delete ${d.title}`} />
            </span>
          </div>
        );
      })}
    </div>
  );
}

/* Level + subject + class + term: shared by both generators */
/* Remembered defaults: the last school / level / subject / class / term a
   teacher generated with becomes the starting point next time, so the
   wizard is mostly taps. Stored on the device only. */
const LAST_BASICS_KEY = "td:last-basics";
function rememberedBasics(meta, me) {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(LAST_BASICS_KEY) || "null"); } catch { saved = null; }
  const typeOk = !!(saved && meta.types.some((t) => t.key === saved.type));
  const typeKey = typeOk ? saved.type : (me.schoolType || "junior");
  const t = meta.types.find((x) => x.key === typeKey);
  const terms = (t && t.terms && t.terms.length ? t.terms : meta.terms) || [];
  return {
    type: typeKey,
    schoolName: String((saved && saved.schoolName) || me.schoolName || ""),
    subject: String((saved && saved.subject) || ""),
    className: String((saved && saved.className) || ""),
    term: typeOk && terms.includes(Number(saved.term)) ? Number(saved.term) : meta.defaultTerm.term,
    year: saved && Number(saved.year) > 2000 ? Number(saved.year) : meta.defaultTerm.year,
  };
}
function rememberBasics(b) {
  try { localStorage.setItem(LAST_BASICS_KEY, JSON.stringify({ type: b.type, schoolName: b.schoolName, subject: b.subject, className: b.className, term: b.term, year: b.year })); } catch { /* private mode */ }
}

/* Draft autosave for the creation wizards: an unfinished scheme/plan is kept
   on the device (debounced) and offered back on the next visit, instead of
   being lost on a refresh. */
const SCHEME_DRAFT_KEY = "td:draft:scheme";
const PLAN_DRAFT_KEY = "td:draft:plan";
function readDraft(key) {
  try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; }
}
function writeDraft(key, data) {
  try { localStorage.setItem(key, JSON.stringify({ ...data, savedAt: Date.now() })); } catch { /* storage full/blocked: the wizard still works */ }
}
function clearDraft(key) {
  try { localStorage.removeItem(key); } catch { /* ignore */ }
}
function DraftBanner({ draft, onResume, onDiscard }) {
  if (!draft) return null;
  return (
    <div className="dc-inline" data-tone="info" style={{ marginBottom: 14 }}>
      <span className="dc-inline-text">You have an unfinished draft from {new Date(draft.savedAt || Date.now()).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}. Resume it, or discard it and start fresh.</span>
      <Button size="sm" variant="primary" onClick={onResume}>Resume draft</Button>
      <Button size="sm" variant="ghost" onClick={onDiscard}>Discard</Button>
    </div>
  );
}

function useBasics(meta, me, onType) {
  const [initial] = useState(() => rememberedBasics(meta, me));
  const [type, setTypeRaw] = useState(initial.type);
  const [subject, setSubject] = useState(initial.subject);
  const [className, setClassName] = useState(initial.className);
  // The school name printed on this document. Starts from the last used name
  // (or the account's school name); the creation wizard asks for it first,
  // one screen at a time.
  const [schoolName, setSchoolName] = useState(initial.schoolName);
  const [term, setTerm] = useState(initial.term);
  const [year, setYear] = useState(initial.year);
  // update 84: each level has its own terms (a teacher training college has Term 1 to Term 9)
  const termsOf = (x) => (x && x.terms && x.terms.length ? x.terms : meta.terms);
  const weeksOf = (x) => (x && x.termWeeks) || meta.termWeeks;
  const setType = (v) => {
    setTypeRaw(v);
    const nt = meta.types.find((x) => x.key === v);
    const nextTerm = termsOf(nt).includes(term) ? term : termsOf(nt)[0];
    if (nextTerm !== term) setTerm(nextTerm);
    if (onType) onType(v, nextTerm, weeksOf(nt));
  };
  const t = meta.types.find((x) => x.key === type) || meta.types[0];
  const fm = meta.formats[t.format];
  return { type, setType, subject, setSubject, className, setClassName, schoolName, setSchoolName, term, setTerm, year, setYear, t, fm, terms: termsOf(t), termWeeks: weeksOf(t) };
}
function BasicsFields({ b, meta, onTerm, confirmTypeChange }) {
  const w = b.fm.format.words;
  const y0 = new Date().getFullYear();
  return (
    <div className="dc-form-2">
      <Field label="Curriculum / level"><select className="dc-select" value={b.type} onChange={(e) => { if (!confirmTypeChange || confirmTypeChange()) b.setType(e.target.value); }}>{meta.types.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select></Field>
      <Field label={w.subject}><input className="dc-input" value={b.subject} onChange={(e) => b.setSubject(e.target.value)} maxLength={160} placeholder="e.g. Mathematics" /></Field>
      <Field label={w.className} hint="As it should appear on the document"><input className="dc-input" value={b.className} onChange={(e) => b.setClassName(e.target.value)} maxLength={120} placeholder="e.g. Grade 7 East" /></Field>
      <Field label="Term"><select className="dc-select" value={b.term} onChange={(e) => { b.setTerm(Number(e.target.value)); if (onTerm) onTerm(Number(e.target.value)); }}>{b.terms.map((n) => <option key={n} value={n}>Term {n}</option>)}</select></Field>
      <Field label="Year"><select className="dc-select" value={b.year} onChange={(e) => b.setYear(Number(e.target.value))}>{[y0 - 1, y0, y0 + 1].map((y) => <option key={y} value={y}>{y}</option>)}</select></Field>
    </div>
  );
}
/* Step-by-step creation wizard (one thing at a time, at most 3 fields on a
   screen): the header shows where you are, and Back/Continue move between
   screens. A screen that needs an answer cannot be skipped — Continue stays
   disabled with a hint until it is filled. All state lives in the builders,
   so going Back never loses anything typed. */
function WizardHead({ group, title, step, total }) {
  return (
    <>
      <h3 className="pd-strand">{group}</h3>
      <div className="td-wiz-head" role="status">
        <b>{title}</b>
        <span className="td-muted td-small">Step {step + 1} of {total} · one thing at a time</span>
      </div>
      <div className="td-wiz-track" aria-hidden="true"><div style={{ width: `${Math.round(((step + 1) / Math.max(1, total)) * 100)}%` }} /></div>
    </>
  );
}
function WizardNav({ onBack, onNext, nextOk, nextLabel = "Continue", hint, isFirst, isLast }) {
  return (
    <div className="td-wiz-nav">
      {!isFirst ? <Button type="button" onClick={onBack}><ArrowLeft size={15} /> Back</Button> : <span />}
      <span className="td-wiz-hint td-muted td-small">{!nextOk && hint}</span>
      {!isLast && (
        <Button type="button" variant="primary" disabled={!nextOk} onClick={onNext}>{nextLabel} <ChevronRight size={15} /></Button>
      )}
    </div>
  );
}
const chunk3 = (arr) => { const out = []; for (let i = 0; i < (arr || []).length; i += 3) out.push(arr.slice(i, i + 3)); return out; };
/* One basic at a time: level, subject, class, or term+year (2 fields). */
function BasicsStepFields({ b, meta, stepKey, onTerm, confirmTypeChange }) {
  const w = b.fm.format.words;
  const y0 = new Date().getFullYear();
  if (stepKey === "level") return (
    <div className="dc-form-2"><Field label="Curriculum / level" hint="Changing level later clears a selected built-in design."><select className="dc-select" value={b.type} onChange={(e) => { if (!confirmTypeChange || confirmTypeChange()) b.setType(e.target.value); }}>{meta.types.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select></Field></div>
  );
  if (stepKey === "subject") return (
    <div className="dc-form-2"><Field label={w.subject}><input className="dc-input" value={b.subject} onChange={(e) => b.setSubject(e.target.value)} maxLength={160} placeholder="e.g. Mathematics" autoFocus /></Field></div>
  );
  if (stepKey === "class") return (
    <div className="dc-form-2"><Field label={w.className} hint="As it should appear on the document"><input className="dc-input" value={b.className} onChange={(e) => b.setClassName(e.target.value)} maxLength={120} placeholder="e.g. Grade 7 East" autoFocus /></Field></div>
  );
  if (stepKey === "term") return (
    <div className="dc-form-2">
      <Field label="Term"><select className="dc-select" value={b.term} onChange={(e) => { b.setTerm(Number(e.target.value)); if (onTerm) onTerm(Number(e.target.value)); }}>{b.terms.map((n) => <option key={n} value={n}>Term {n}</option>)}</select></Field>
      <Field label="Year"><select className="dc-select" value={b.year} onChange={(e) => b.setYear(Number(e.target.value))}>{[y0 - 1, y0, y0 + 1].map((y) => <option key={y} value={y}>{y}</option>)}</select></Field>
    </div>
  );
  return null;
}
function useLibrary(api, type, enabled) {
  const [got, setGot] = useState({ type: null, list: [] });
  useEffect(() => {
    if (!enabled) return undefined;
    let live = true;
    api.get("/doc-shop/app/library", { params: { type } }).then((r) => { if (live) setGot({ type, list: r.data.designs || [] }); }).catch(() => { if (live) setGot({ type, list: [] }); });
    return () => { live = false; };
  }, [api, type, enabled]);
  if (!enabled) return [];
  return got.type === type ? got.list : null;
}
/** Recommended designs, grouped "Grade 11 · STEM" when the list spans grades or Senior School pathways (update 41). */
function DesignOptions({ list }) {
  const groups = designGroups(list);
  if (groups.length < 2) return list.map((d) => <option key={d.key} value={d.key}>{designLabel(d)}</option>);
  return groups.map((g) => <optgroup key={g.label} label={g.label}>{g.items.map((d) => <option key={d.key} value={d.key}>{designLabel(d)}</option>)}</optgroup>);
}
const designLabel = (d) => d.system === "cambridge" ? designOptionLabel(d) : `${d.grade != null ? `${curriculumGradeLabel(d.grade)} · ` : d.category ? `${d.category} · ` : ""}${d.subject} (${d.lessons} ${d.system === "dte" ? "hours" : "lessons"})`;
const OUTLINE_HELP = "## Strand name\n- Sub strand / topic name (4)\n* Specific learning outcome\n+ Learning experience\n? Key inquiry question\n@ Teaching resources\n% Assessment";

// Teacher-saved presets, scoped to the current design / typed outline, not official term allocations.
function TopicPresets({ identity, terms, currentTerm, selected, onLoad }) {
  const [saved, setSaved] = useState({});
  const [message, setMessage] = useState("");
  let hash = 2166136261;
  for (let i = 0; i < identity.length; i++) hash = Math.imul(hash ^ identity.charCodeAt(i), 16777619);
  const key = `doravo.docs.topicPresets.${hash >>> 0}`;
  useEffect(() => {
    try { const data = JSON.parse(localStorage.getItem(key) || "null"); setSaved(data?.identity === identity ? data.terms || {} : {}); }
    catch { setSaved({}); }
    setMessage("");
  }, [key, identity]);
  const save = () => {
    const next = { ...saved, [currentTerm]: Array.from(selected) };
    try { localStorage.setItem(key, JSON.stringify({ identity, terms: next })); setSaved(next); setMessage(`Saved for Term ${currentTerm} in this browser.`); }
    catch { setMessage("Could not save in this browser. Check storage settings."); }
  };
  return <div style={{margin: "10px 0"}}><b>Quick select by term</b><p className="td-muted td-small">Save your own selections, then load them here on this device. These are not official term allocations.</p>
    <div style={{display:"flex",flexWrap:"wrap",gap:6}}>{terms.map(t => <Button key={t} size="sm" disabled={!saved[t]} onClick={() => { onLoad(new Set(saved[t])); setMessage(`Loaded your Term ${t} selection.`); }}>Term {t}</Button>)}</div>
    <Button size="sm" onClick={save}>Save selection for Term {currentTerm}</Button>{message && <p role="status" className="td-muted td-small">{message}</p>}
  </div>;
}

function NewScheme({ api, meta, me, onSaved, onDirty }) {
  const b = useBasics(meta, me, resetForType);
  const lib = useLibrary(api, b.type, b.t.library);
  const [source, setSource] = useState(b.t.library ? "library" : "own");
  const [designKey, setDesignKey] = useState("");
  const [design, setDesign] = useState(null);
  const [chosen, setChosen] = useState(() => new Set());
  const [override, setOverride] = useState({});
  const [outline, setOutline] = useState("");
  const [editorMode, setEditorMode] = useState("structured");
  const [topicDraft, setTopicDraft] = useState([]);
  const [textBackup, setTextBackup] = useState(null);
  const [editorError, setEditorError] = useState("");
  const [kecSubject, setKecSubject] = useState("");
  const [starterSubject, setStarterSubject] = useState("");
  const [resourceQuery, setResourceQuery] = useState("");
  const [previewKey, setPreviewKey] = useState("");
  const requestId = useRef(0);
  const [weeks, setWeeks] = useState(() => b.termWeeks[b.term] || meta.termWeeks[meta.defaultTerm.term] || 13);
  const [perWeek, setPerWeekRaw] = useState(5);
  const perWeekTyped = useRef(false); // update 84: the design's lessons a week are used only until the teacher types their own
  const setPerWeek = (v) => { perWeekTyped.current = true; setPerWeekRaw(v); };
  const [designNote, setDesignNote] = useState("");
  const [revision, setRevision] = useState(false);
  const [startWeek, setStartWeek] = useState(1);
  const [breaks, setBreaks] = useState([]);
  const [startLesson, setStartLesson] = useState(1);
  const [endWeek, setEndWeek] = useState("");
  const [endLesson, setEndLesson] = useState("");
  const [doubleLessons, setDoubleLessons] = useState([]);
  const [weekOneMonday, setWeekOneMonday] = useState("");
  const [lessonDays, setLessonDays] = useState([]);
  const [ownChosen, setOwnChosen] = useState(null);
  const [firstLastWeekDate, setFirstLastWeekDate] = useState("");
  const [lastLastWeekDate, setLastLastWeekDate] = useState("");
  const [extra, setExtra] = useState({});
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [step, setStep] = useState(0); // creation wizard: one screen at a time (max 3 fields per screen)
  const [breakPage, setBreakPage] = useState({}); // break index -> editor page (max 3 fields per screen)
  const [ttPage, setTtPage] = useState(0); // weekly-timetable page
  const [doublePageState, setDoublePageState] = useState(0); // double-lesson pairs page (3 per screen)
  const w = b.fm.format.words;
  const lessonWord = w.lesson.toLowerCase();

  function resetForType(type, nextTerm, termWeeks) {
    const t = meta.types.find((x) => x.key === type);
    requestId.current++;
    setSource(t && t.library ? "library" : "own"); setDesignKey(""); setDesign(null); setPreview(null); setExtra({}); setChosen(new Set()); setOverride({}); setRevision(false);
    if (termWeeks && termWeeks[nextTerm]) setWeeks(termWeeks[nextTerm]);
  }
  const loadDesign = (key) => {
    const request = ++requestId.current;
    setDesignKey(key); setDesign(null); setPreview(null); setChosen(new Set()); setOverride({});
    if (b.type === "cambridge") setExtra((x) => ({ ...x, syllabusCode: "" }));
    if (!key) return;
    setRevision(false);
    api.get(`/doc-shop/app/library/${encodeURIComponent(key)}`, { params: { type: b.type } }).then((r) => {
      if (request !== requestId.current) return;
      const d = r.data.design; setDesign(d);
      if (d.system === "cambridge" && d.syllabusCode) setExtra((x) => ({ ...x, syllabusCode: d.syllabusCode }));
      if (d.lessonsPerWeek && !perWeekTyped.current) {
        setPerWeekRaw(d.lessonsPerWeek);
        setDesignNote(`${d.lessonsPerWeek} ${d.system === "dte" ? "hours" : "lessons"} a week is taken from the design. Change it in step 1 if your timetable differs.`);
      } else setDesignNote("");
      if (!b.subject) b.setSubject(d.subject);
    }).catch((e) => { if (request === requestId.current) setError(errText(e)); });
  };
  const allSubs = useMemo(() => (design ? design.strands.flatMap((s) => s.subs.map((sb) => String(sb.no))) : []), [design]);
  const parsed = useMemo(() => (source === "own" && outline.trim() ? parseOutline(outline) : null), [source, outline]);
  // update 84: the term's capacity is set first; the ticked (or typed) lessons must fill it exactly
  const hours = b.fm.format.key === "dte";
  const finalWeek = endWeek === "" ? weeks : Number(endWeek);
  const finalLesson = endLesson === "" ? perWeek : Number(endLesson);
  const cal = scheduleInfo({ weeks, perWeek, startWeek, startLesson, endWeek: finalWeek, endLesson: finalLesson, breaks, doubleLessons, weekOneMonday, lessonDays: Array.from({length: perWeek}, (_, i) => lessonDays[i] ?? ""), firstLastWeekDate, lastLastWeekDate });
  const have = cal.capacity;
  const ownStrands = parsed ? parsed.strands.map(st => ({ ...st, subs: st.subs.filter(sb => ownChosen === null || ownChosen.has(String(sb.no))) })).filter(st => st.subs.length) : [];
  const need = source === "library" ? termTally({ design, chosen, override, weeks: 1, perWeek: 1 }).need : parsed && !parsed.errors.length ? outlineLessons(ownStrands) : 0;
  const tally = { need, have, full: have > 0 && need === have, over: need > have, under: need < have };
  const fitOk = source === "blank" || tally.full || (tally.under && tally.need > 0 && revision);
  const calendarError = cal.error;
  const detailsOk = !!(b.subject.trim() && b.className.trim() && have > 0 && !calendarError);
  const termLabel = `Term ${b.term}`;
  const ready = detailsOk && fitOk && (source === "blank" || (source === "library" && chosen.size > 0) || (source === "own" && parsed && !parsed.errors.length));

  /* Creation wizard screens: school name → level → subject → class → term → weeks →
     first/last lesson → optional header fields (3 per screen) → optional extras →
     resources → what to teach → review. Preview appears once generated. */
  const headerFields = b.fm.format.scheme.header || [];
  const headerChunks = chunk3(headerFields);
  const stepKeys = ["school", "level", "subject", "class", "term", "weeks", "first", "last",
    ...headerChunks.map((_, i) => `header-${i}`), "double", "breaks", "lastdates", "resources", "teach", "review"];
  const stepIdx = Math.min(step, stepKeys.length - 1);
  const stepKey = stepKeys[stepIdx];
  const DETAIL_KEYS = ["school", "level", "subject", "class", "term", "weeks", "first", "last", "double", "breaks", "lastdates"];
  const wizGroup = DETAIL_KEYS.includes(stepKey) || stepKey.startsWith("header-") ? "1. Document details"
    : stepKey === "resources" ? "2. Curriculum resources"
    : stepKey === "teach" ? "3. What to teach" : "4. Preflight checks";
  const wizTitle = {
    school: "School name", level: "Curriculum / level", subject: w.subject, class: w.className,
    term: "Term and year", weeks: `Weeks in term ${b.term}`, first: "First lesson", last: "Last lesson",
    double: "Double lessons (optional)", breaks: "Breaks and interruptions (optional)",
    lastdates: "Last week's lesson dates (optional)", resources: "Find your curriculum design",
    teach: "What to teach this term", review: "Check everything, then preview",
  }[stepKey] || (stepKey.startsWith("header-") ? `Document details (${Number(stepKey.slice(7)) + 1} of ${headerChunks.length})` : "Document details");
  const wizCanNext = stepKey === "school" ? !!b.schoolName.trim()
    : stepKey === "subject" ? !!b.subject.trim()
    : stepKey === "class" ? !!b.className.trim()
    : stepKey === "weeks" ? have > 0 && !calendarError
    : stepKey === "teach" ? ready
    : true;
  const wizHint = stepKey === "school" ? "Type the school name exactly as it should appear on the document."
    : stepKey === "subject" ? `Type the ${w.subject.toLowerCase()}.`
    : stepKey === "class" ? `Type the ${w.className.toLowerCase()}.`
    : stepKey === "weeks" ? "The weeks and lessons a week must make a valid term (no schedule error)."
    : stepKey === "teach" ? (detailsOk ? "Your topics must fill the term exactly (or use the rest for revision) before preview opens." : "Finish the earlier screens first.")
    : "";
  const wizNext = () => { setStep((s) => Math.min(stepKeys.length - 1, s + 1)); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const wizBack = () => { setStep((s) => Math.max(0, s - 1)); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const ttPages = 1 + Math.ceil(Math.max(0, perWeek - 2) / 3); // weekly timetable: Monday + 2 lessons, then 3 lessons per screen
  const doublePairs = Array.from({ length: Math.max(0, perWeek - 1) }, (_, i) => i + 1);
  const doublePages = Math.max(1, Math.ceil(doublePairs.length / 3));
  const doublePage = Math.min(doublePageState, doublePages - 1);

  const [sloOn, setSloOn] = useState(true);
  const [coursebook, setCoursebook] = useState("");
  const body = (save) => ({
    type: b.type, subject: b.subject, className: b.className, schoolName: b.schoolName, term: b.term, year: b.year, weeks, lessonsPerWeek: perWeek, startWeek, startLesson, endWeek: finalWeek, endLesson: finalLesson, breaks, doubleLessons, weekOneMonday, lessonDays: Array.from({length: perWeek}, (_, i) => lessonDays[i] ?? ""), firstLastWeekDate, lastLastWeekDate, header: { ...extra, sloOpener: sloOn ? "on" : "off", ...(source === "library" && coursebook ? { coursebook } : {}) }, save,
    ...(source === "library" ? { designKey, subNos: allSubs.filter((n) => chosen.has(n)), lessonsOverride: override } : {}),
    ...(source === "own" && parsed ? { design: { subject: b.subject, strands: ownStrands, lessonsPerWeek: perWeek } } : {}),
    ...(source === "blank" ? { blank: true } : {}),
  });
  const currentKey = JSON.stringify(body(false));
  const currentPreview = previewMatches(preview, previewKey, currentKey) ? preview : null;
  useEffect(() => { if (currentPreview) setStep(stepKeys.length - 1); }, [currentPreview]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirtyScheme = !!(outline.trim() || designKey || b.subject.trim() || b.className.trim() || b.schoolName !== (me.schoolName || "") || breaks.length || doubleLessons.length || weekOneMonday || firstLastWeekDate || lastLastWeekDate || startWeek !== 1 || startLesson !== 1 || endWeek !== "" || endLesson !== "" || perWeekTyped.current || Object.values(extra).some(Boolean));
  useEffect(() => { onDirty(dirtyScheme); }, [dirtyScheme, onDirty]);
  useEffect(() => { if (!dirtyScheme) return undefined; const warn = e => { e.preventDefault(); e.returnValue = ""; }; window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [dirtyScheme]);
  // Draft autosave: keep an unfinished scheme on this device and offer it back.
  const [draftOffer, setDraftOffer] = useState(() => readDraft(SCHEME_DRAFT_KEY));
  const schemeDraftData = () => ({
    basics: { type: b.type, schoolName: b.schoolName, subject: b.subject, className: b.className, term: b.term, year: b.year },
    source, designKey, chosen: [...chosen], override, outline, editorMode, topicDraft, kecSubject, starterSubject,
    weeks, perWeek, revision, startWeek, breaks, startLesson, endWeek, endLesson, doubleLessons, weekOneMonday,
    lessonDays, ownChosen: ownChosen ? [...ownChosen] : null, firstLastWeekDate, lastLastWeekDate, extra, sloOn, coursebook, step,
  });
  useEffect(() => {
    if (!dirtyScheme) return undefined;
    const t = setTimeout(() => writeDraft(SCHEME_DRAFT_KEY, schemeDraftData()), 600);
    return () => clearTimeout(t);
  });
  const applySchemeDraft = (d) => {
    if (!d) return;
    const bs = d.basics || {};
    if (bs.type && bs.type !== b.type) b.setType(bs.type);
    if (bs.schoolName != null) b.setSchoolName(bs.schoolName);
    if (bs.subject != null) b.setSubject(bs.subject);
    if (bs.className != null) b.setClassName(bs.className);
    if (bs.term != null) b.setTerm(Number(bs.term));
    if (bs.year != null) b.setYear(Number(bs.year));
    setSource(d.source || "own");
    if (d.outline != null) setOutline(d.outline);
    if (d.editorMode) setEditorMode(d.editorMode);
    if (Array.isArray(d.topicDraft)) setTopicDraft(d.topicDraft);
    if (d.kecSubject != null) setKecSubject(d.kecSubject);
    if (d.starterSubject != null) setStarterSubject(d.starterSubject);
    if (d.weeks != null) setWeeks(Number(d.weeks) || 1);
    if (d.perWeek != null) setPerWeek(Number(d.perWeek) || 5);
    if (d.revision != null) setRevision(!!d.revision);
    if (d.startWeek != null) setStartWeek(Number(d.startWeek) || 1);
    if (Array.isArray(d.breaks)) setBreaks(d.breaks);
    if (d.startLesson != null) setStartLesson(Number(d.startLesson) || 1);
    if (d.endWeek != null) setEndWeek(d.endWeek);
    if (d.endLesson != null) setEndLesson(d.endLesson);
    if (Array.isArray(d.doubleLessons)) setDoubleLessons(d.doubleLessons);
    if (d.weekOneMonday != null) setWeekOneMonday(d.weekOneMonday);
    if (Array.isArray(d.lessonDays)) setLessonDays(d.lessonDays);
    setOwnChosen(Array.isArray(d.ownChosen) ? new Set(d.ownChosen) : null);
    if (d.firstLastWeekDate != null) setFirstLastWeekDate(d.firstLastWeekDate);
    if (d.lastLastWeekDate != null) setLastLastWeekDate(d.lastLastWeekDate);
    if (d.extra) setExtra(d.extra);
    if (d.sloOn != null) setSloOn(!!d.sloOn);
    if (d.coursebook != null) setCoursebook(d.coursebook);
    if (d.designKey) loadDesign(d.designKey);
    if (Array.isArray(d.chosen)) setChosen(new Set(d.chosen));
    if (d.override) setOverride(d.override);
    setStep(Math.max(0, Math.min(Number(d.step) || 0, stepKeys.length - 1)));
    setDraftOffer(null);
  };
  const selectedStrands = source === "own" ? ownStrands : source === "library" && design ? design.strands.map(st => ({ ...st, subs: st.subs.filter(sb => chosen.has(String(sb.no))) })) : [];
  const check = schemePreflight({ source, strands:selectedStrands, need, have, revision, calendarError, subject:b.subject, className:b.className, design:source === "library" ? design : null, starterSubject:source === "own" ? starterSubject : "" });
  const placeholders = source === "own" && starterSubject && outline.includes("teacher review required") ? ownStrands.flatMap(st => st.subs).filter(sb => sb.lessons === 1).length : 0;
  const resources = searchResources([...(lib || []).map(d => ({subject:d.subject, level:d.grade != null ? curriculumGradeLabel(d.grade) : d.level || d.category || d.system, source:`Doravo built-in; recorded source: ${d.source || "not specified"}`, status:d.system === "cambridge" ? `Historical archive; not certified current${d.edition ? `; ${d.edition}` : ""}` : `Not independently verified complete or current${d.edition ? `; recorded edition: ${d.edition}` : ""}`, key:d.key})), ...REFERENCE_RESOURCES], resourceQuery);
  const run = async (save) => {
    if (save && (!currentPreview || !ready)) { setError("Inputs changed since preview. Preview again before saving."); return; }
    const requestBody = body(false); const key = JSON.stringify(requestBody);
    setBusy(save ? "save" : "preview"); setError("");
    try {
      const r = await api.post("/doc-shop/app/generate/scheme", { ...requestBody, save });
      if (save) { clearDraft(SCHEME_DRAFT_KEY); rememberBasics(b); onSaved(r.data.id); return; }
      rememberBasics(b);
      setPreviewKey(key); setPreview(r.data);
    } catch (e) { setError(errText(e)); }
    setBusy(false);
  };
  const changeTerm = (n) => { setWeeks(b.termWeeks[n] || 13); setPreview(null); };
  const loadBooks = useCallback((k) => api.get("/doc-shop/app/coursebooks", { params: { designKey: k } }).then((r) => r.data), [api]);
  useEffect(() => { setPreview(null); }, [b.type, b.subject, b.className, b.term, b.year, sloOn, coursebook]);

  return (
    <Panel title={`New ${b.fm.kinds.scheme.toLowerCase()}`} Icon={Plus} desc={`${b.fm.format.label} · ${money(meta.prices.scheme)} to unlock after the free preview`}
      actions={<>
        {/* update 47: the next step is always in the sticky top bar */}
        {!currentPreview && detailsOk && ((source === "library" && design) || (source === "own" && parsed && !parsed.errors.length)) && <TallyChip need={tally.need} have={have} hours={hours} lessonWord={lessonWord} />}
        {!currentPreview && <Button size="sm" variant="primary" Icon={ListChecks} loading={busy === "preview"} disabled={!ready || !!busy} onClick={() => run(false)}>Preview free</Button>}
        {currentPreview && <Button size="sm" variant="primary" Icon={Save} loading={busy === "save"} disabled={!!busy} onClick={() => run(true)}>Save to my documents</Button>}
      </>}>
      {error && <Note tone="bad">{error}</Note>}
      <DraftBanner draft={draftOffer} onResume={() => applySchemeDraft(draftOffer)} onDiscard={() => { clearDraft(SCHEME_DRAFT_KEY); setDraftOffer(null); }} />
      <style>{TERM_FIT_CSS}</style>
      {/* update 84: the document details (term, weeks, lessons a week) come first, so the term's capacity is known.
          Wizard: one screen at a time (school name, level, subject, class, term…), at most 3 fields per screen,
          so nothing can be skipped by accident. Back/Continue are at the bottom of the screen. */}
      <WizardHead group={wizGroup} title={wizTitle} step={stepIdx} total={stepKeys.length} />
      <fieldset disabled={!!busy} style={{border:0,padding:0,margin:0,minWidth:0}}>
      {stepKey === "school" && (
        <div className="dc-form-2">
          <Field label="School name" hint="Printed at the top of your document. Type it exactly as it should appear; you can change it later in My account."><input className="dc-input" value={b.schoolName} onChange={(e) => b.setSchoolName(e.target.value)} maxLength={160} placeholder="e.g. Hillside Academy" autoFocus /></Field>
        </div>
      )}
      {(stepKey === "level" || stepKey === "subject" || stepKey === "class" || stepKey === "term") && (
        <BasicsStepFields b={b} meta={meta} stepKey={stepKey} onTerm={changeTerm} confirmTypeChange={() => !designKey || window.confirm("Changing level clears the selected built-in design and topic selection. Continue?")} />
      )}
      {stepKey.startsWith("header-") && (
        <div className="dc-form-2" style={{ marginTop: 8 }}>
          {(headerChunks[Number(stepKey.slice(7)) || 0] || []).map((h) => <Field key={h.key} label={`${h.label} (optional)`}><input className="dc-input" value={extra[h.key] || ""} onChange={(e) => setExtra((x) => ({ ...x, [h.key]: e.target.value }))} maxLength={600} /></Field>)}
        </div>
      )}
      {stepKey === "weeks" && (
        <div className="dc-form-2" style={{ marginTop: 8 }}>
          <Field label={`Weeks in term ${b.term}`}><input className="dc-input" type="number" min={1} max={20} value={weeks} onChange={(e) => { setWeeks(Math.min(20, Number(e.target.value) || 1)); setPreview(null); }} /></Field>
          <Field label={hours ? "Hours per week" : `${w.lesson}s per week`}><input className="dc-input" type="number" min={1} max={15} value={perWeek} onChange={(e) => { setPerWeek(Math.min(15, Number(e.target.value) || 1)); setDesignNote(""); setPreview(null); }} /></Field>
        </div>
      )}
      {stepKey === "first" && (
        <div className="dc-form-2" style={{ marginTop: 8 }}>
          <Field label="First lesson: week"><input className="dc-input" type="number" min={1} max={weeks} value={startWeek} onChange={(e) => { setStartWeek(Number(e.target.value) || 1); setPreview(null); }} /></Field>
          <Field label="First lesson: lesson number"><input className="dc-input" type="number" min={1} max={perWeek} value={startLesson} onChange={(e) => { setStartLesson(Number(e.target.value) || 1); setPreview(null); }} /></Field>
        </div>
      )}
      {stepKey === "last" && (
        <div className="dc-form-2" style={{ marginTop: 8 }}>
          <Field label="Last lesson: week"><input className="dc-input" type="number" min={1} max={weeks} value={finalWeek} onChange={(e) => { setEndWeek(e.target.value === "" ? "" : Number(e.target.value)); setPreview(null); }} /></Field>
          <Field label="Last lesson: lesson number"><input className="dc-input" type="number" min={1} max={perWeek} value={finalLesson} onChange={(e) => { setEndLesson(e.target.value === "" ? "" : Number(e.target.value)); setPreview(null); }} /></Field>
        </div>
      )}
      {stepKey === "double" && (<>
      <h4>Double lessons (optional)</h4>
      <p className="td-muted td-small">Choose non-overlapping consecutive pairs (at most 3 on a screen — page through them). Both periods count; they appear as one row wherever both periods are taught in a week.</p>
      <div style={{display: "flex", flexWrap: "wrap", gap: 8}}>{doublePairs.slice(doublePage * 3, doublePage * 3 + 3).map(n => <label key={n}><input type="checkbox" checked={doubleLessons.includes(n)} onChange={(e) => { setPreview(null); setDoubleLessons(xs => e.target.checked ? [...xs,n] : xs.filter(x => x !== n)); }} /> {n}–{n+1}</label>)}</div>
      {doublePages > 1 && (
        <div className="td-wiz-pages">
          <Button size="sm" type="button" disabled={doublePage === 0} onClick={() => setDoublePageState((v) => Math.max(0, v - 1))}>Back</Button>
          <span className="td-muted td-small">Pairs part {doublePage + 1} of {doublePages}</span>
          <Button size="sm" type="button" disabled={doublePage >= doublePages - 1} onClick={() => setDoublePageState((v) => Math.min(doublePages - 1, v + 1))}>More pairs</Button>
        </div>
      )}
      </>)}
      {stepKey === "breaks" && (<>
      <h4>Breaks and interruptions (optional)</h4>
      <p className="td-muted td-small">Mark a break using dates, lesson numbers, or both. For dates, set the weekly timetable so Doravo can find the affected lessons.</p>
      {breaks.some(x => x.basis === "date" || x.basis === "both") && <div style={{border: "1px solid var(--border)", borderRadius: 12, padding: 14, marginBottom: 12}}>
        <b>Weekly lesson timetable</b><p className="td-muted td-small">Choose the Monday of week 1, then the weekday of each lesson in chronological order. Multiple lessons can be on the same day. At most 3 on a screen — page through the lessons.</p>
        <div className="dc-form-2">
          {ttPage === 0 && <Field label="Monday of week 1"><input className="dc-input" type="date" value={weekOneMonday} onChange={e => { setWeekOneMonday(e.target.value); setPreview(null); }} /></Field>}
          {Array.from({ length: perWeek }, (_, i) => i).filter(i => ttPage === 0 ? i < 2 : (i >= 2 + (ttPage - 1) * 3 && i < 2 + ttPage * 3)).map(i => <Field key={i} label={`Lesson ${i + 1} weekday`}><select className="dc-select" value={lessonDays[i] ?? ""} onChange={e => { const v = e.target.value; setLessonDays(xs => { const n = [...xs]; n[i] = v; return n; }); setPreview(null); }}><option value="">Choose…</option>{["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"].map((d, dj) => <option key={d} value={dj}>{d}</option>)}</select></Field>)}
        </div>
        {ttPages > 1 && (
          <div className="td-wiz-pages">
            <Button size="sm" type="button" disabled={ttPage === 0} onClick={() => setTtPage((v) => Math.max(0, v - 1))}>Back</Button>
            <span className="td-muted td-small">Timetable part {ttPage + 1} of {ttPages}</span>
            <Button size="sm" type="button" disabled={ttPage >= ttPages - 1} onClick={() => setTtPage((v) => Math.min(ttPages - 1, v + 1))}>More lessons</Button>
          </div>
        )}
      </div>}
      {breaks.map((item, i) => {
        const change = (k, v) => { setPreview(null); setBreaks(xs => xs.map((x, j) => j === i ? { ...x, [k]: v } : x)); };
        const byLessons = item.basis !== "date";
        const byDates = item.basis === "date" || item.basis === "both";
        const page = Math.min(breakPage[i] || 0, (byLessons ? 2 : 0) + (byDates ? 1 : 0));
        const pageCount = 1 + (byLessons ? 2 : 0) + (byDates ? 1 : 0);
        const datesPage = byLessons ? 3 : 1;
        const setPage = (v) => setBreakPage((m) => ({ ...m, [i]: Math.max(0, Math.min(pageCount - 1, v)) }));
        return <div key={i} style={{border: "1px solid var(--border)", borderRadius: 12, padding: 14, marginBottom: 12}}>
          <b>Break {i + 1}</b><div className="dc-form-2">
          {page === 0 && <>
            <Field label="Break title"><input className="dc-input" maxLength={60} value={item.label} onChange={e=>change("label",e.target.value)} /></Field>
            <Field label="Mark this break using"><select className="dc-select" value={item.basis || "lesson"} onChange={e=>change("basis",e.target.value)}><option value="lesson">Lesson numbers</option><option value="date">Dates</option><option value="both">Dates and lesson numbers</option></select></Field>
          </>}
          {byLessons && page === 1 && <>
            <Field label="First interrupted lesson: week"><input className="dc-input" type="number" min={1} max={weeks} value={item.week} onChange={e=>change("week",e.target.value)} /></Field>
            <Field label="First interrupted lesson: number"><input className="dc-input" type="number" min={1} max={perWeek} value={item.fromLesson || ""} onChange={e=>change("fromLesson",e.target.value)} /></Field>
          </>}
          {byLessons && page === 2 && <>
            <Field label="Last interrupted lesson: week"><input className="dc-input" type="number" min={1} max={weeks} value={item.toWeek || ""} onChange={e=>change("toWeek",e.target.value)} /></Field>
            <Field label="Last interrupted lesson: number"><input className="dc-input" type="number" min={1} max={perWeek} value={item.toLesson || ""} onChange={e=>change("toLesson",e.target.value)} /></Field>
          </>}
          {byDates && page === datesPage && <>
            <Field label="Break start date"><input className="dc-input" type="date" value={item.startDate} onChange={e=>change("startDate",e.target.value)} /></Field>
            <Field label="Break end date"><input className="dc-input" type="date" value={item.endDate} onChange={e=>change("endDate",e.target.value)} /></Field>
          </>}
          </div>
          <div className="td-wiz-pages">
            <Button size="sm" type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Back</Button>
            <span className="td-muted td-small">Break {i + 1}, part {page + 1} of {pageCount}</span>
            <Button size="sm" type="button" disabled={page >= pageCount - 1} onClick={() => setPage(page + 1)}>Continue</Button>
          </div>
          {item.basis === "both" && <p className="td-muted td-small">The dates and lesson numbers must identify the same interrupted lessons.</p>}
          <Button size="sm" onClick={() => { setPreview(null); setBreaks(xs => xs.filter((_,j)=>j!==i)); }}>Remove break {i + 1}</Button>
        </div>;
      })}
      <Button size="sm" Icon={Plus} disabled={breaks.length >= 20} onClick={() => { setPreview(null); setBreaks(xs => [...xs, { week: "", fromLesson: "", toWeek: "", toLesson: "", label: "Break", basis: "lesson", startDate: "", endDate: "" }]); }}>Add another break</Button>
      </>)}
      {stepKey === "lastdates" && (<>
      <h4>Last week’s lesson dates (optional)</h4>
      <p className="td-muted td-small">These dates label the first and last teaching lessons in week {finalWeek}; they do not change the number of lessons.</p>
      <div className="dc-form-2">
        <Field label="First lesson of last week"><input className="dc-input" type="date" value={firstLastWeekDate} onChange={(e) => { setFirstLastWeekDate(e.target.value); setPreview(null); }} /></Field>
        <Field label="Last lesson of last week"><input className="dc-input" type="date" value={lastLastWeekDate} onChange={(e) => { setLastLastWeekDate(e.target.value); setPreview(null); }} /></Field>
      </div>
      </>)}
      {(stepKey === "weeks" || stepKey === "first" || stepKey === "last" || stepKey === "breaks" || stepKey === "review") && (<>
        {calendarError && <Note tone="bad">{calendarError}</Note>}
        <TermCapacity have={have} hours={hours} lessonWord={lessonWord} termLabel={termLabel} perWeek={0} />
        {designNote && <p className="td-muted td-small">{designNote}</p>}
      </>)}

      {stepKey === "resources" && (<>
      <p className="td-muted td-small">Search this level’s built-in designs and reference links. Built-in content is not independently verified complete or current; check source and edition. References are links, not imported syllabus text.</p>
      <p className="td-muted td-small">Search this level’s built-in designs and reference links. Built-in content is not independently verified complete or current; check source and edition. References are links, not imported syllabus text.</p>
      <Field label="Search subject, level, source or status"><input className="dc-input" value={resourceQuery} onChange={e=>setResourceQuery(e.target.value)} placeholder="e.g. Geography Form 4" /></Field>
      <details><summary>Browse {resources.length} matching resources {lib === null ? "(built-in list loading…)" : ""}</summary>
        <div style={{maxHeight:300,overflowY:"auto"}}>{resources.length ? resources.map((x,i)=><div key={`${x.key || x.url}-${i}`} style={{padding:"8px 0",borderBottom:"1px solid var(--border)"}}><b>{x.subject}</b> · {x.level}<br/><span className="td-muted td-small">{x.source} · {x.status}</span><br/>{x.url ? <a href={x.url} target="_blank" rel="noopener noreferrer">Open reference</a> : <Button size="sm" onClick={()=>{setSource("library"); loadDesign(x.key);}}>Choose built-in design</Button>}</div>) : <p>No matching resources. Try a broader search.</p>}</div>
      </details>
      </>)}
      {stepKey === "teach" && (!detailsOk ? <p className="td-muted">Fill in the {w.subject.toLowerCase()}, the {w.className.toLowerCase()} and the weeks in step 1 first — press Back to return to those screens.</p> : (
      <>
      <Tabs value={source} onChange={(s) => { setSource(s); setPreview(null); setRevision(false); }} tabs={[
        ...(b.t.library ? [{ key: "library", label: b.t.system === "cambridge" ? "Cambridge curriculum library" : "KICD curriculum design" }] : []),
        { key: "own", label: "Type my topics" },
        { key: "blank", label: "Blank (I fill it)" },
      ]} />
      {source === "library" && (
        <div style={{ marginTop: 10 }}>
          {lib === null ? <Skeleton h={40} /> : (
            <><p className="td-muted td-small">Built-in designs may be incomplete or outdated; compare with the authoritative edition. The app does not certify syllabus coverage.</p><Field label="Curriculum design">
              <select className="dc-select" value={designKey} onChange={(e) => loadDesign(e.target.value)}>
                <option value="">Choose…</option>
                <DesignOptions list={lib.filter((d) => d.recommended)} />
                {lib.some((d) => !d.recommended) && <optgroup label="Other grades">{lib.filter((d) => !d.recommended).map((d) => <option key={d.key} value={d.key}>{designLabel(d)}</option>)}</optgroup>}
              </select>
            </Field></>
          )}
          {b.fm.format.key === "cbe" && <CoursebookPicker load={loadBooks} designKey={designKey} value={coursebook} onChange={(v) => { setCoursebook(v); setPreview(null); }} />}
          {design && (
            <>
              <p className="td-muted" style={{ marginTop: 8 }}>{design.edition}. Tick the {w.subStrand.toLowerCase()}s for {termLabel.toLowerCase()} in teaching order; change the number of {hours ? "hours" : `${lessonWord}s`} if yours differs. The total must fill the term exactly.</p>
              {design.system === "cambridge" && <CambridgeSource source={design} />}
              <TopicPresets identity={JSON.stringify([b.type, b.subject, b.className, designKey])} terms={b.terms} currentTerm={b.term} selected={chosen} onLoad={(v) => { setChosen(v); setPreview(null); }} />
              <SubStrandPicker design={design} chosen={chosen} setChosen={setChosen} override={override} setOverride={setOverride} have={have}
                hours={hours} lessonWord={lessonWord} subWord={w.subStrand} termWord="Term"
                revision={revision} setRevision={setRevision} onChange={() => setPreview(null)} />
              <p className="td-muted td-small">To edit the selected topics themselves, copy them into your own structured editor. The copy is independent: design provenance, competencies, values and other curriculum metadata are not carried over.</p>
              <Button size="sm" disabled={!chosen.size} onClick={() => {
                const message = `Copy the selected topics into the structured editor? This creates an independent copy with topic names, allocations, outcomes, activities, questions and any topic resources or assessments only. Other curriculum metadata is not copied.${outline.trim() ? " It will replace your current typed outline; a restore option will be offered." : ""}`;
                if (!window.confirm(message)) return;
                const strands = design.strands.map(st => ({ ...st, subs:st.subs.filter(sb => chosen.has(String(sb.no))).map(sb => ({...sb, lessons:override[sb.no] ?? sb.lessons})) })).filter(st => st.subs.length);
                const nextOutline = toOutline({strands}); const p = parseOutline(nextOutline);
                if (p.errors.length) { setError(`Cannot copy this design without exceeding outline limits: ${p.errors.slice(0,2).join(" ")}`); return; }
                setTextBackup(outline.trim() ? outline : null); setOutline(nextOutline); setTopicDraft(outlineToTopicDraft(p.strands)); setOwnChosen(null); setEditorMode("structured"); setEditorError(""); setStarterSubject(""); setSource("own"); setRevision(false); setPreview(null); setError("");
              }}>Copy selected topics to structured editor</Button>
            </>
          )}
        </div>
      )}
      {source === "own" && (
        <div style={{ marginTop: 10 }}>
          {b.type === "eight44" && <div style={{border:"1px solid var(--border)",borderRadius:12,padding:12,marginBottom:12}}>
            <b>Form 4: KICD Kenya Education Cloud starting points</b>
            <p className="td-muted td-small">These are partial, teacher-editable topic prompts based on selected KICD online lessons—not a complete syllabus or an official term plan. Check and add missing topics. Each (1) is a placeholder, not an official lesson allocation. Use only for Form 4.</p>
            <Field label="Subject for a partial starting point"><select className="dc-select" value={kecSubject} onChange={e=>setKecSubject(e.target.value)}><option value="">Choose a Form 4 subject…</option>{KEC_FORM4.map(x=><option key={x.subject} value={x.subject}>{x.subject}</option>)}</select></Field>
            {kecSubject && <><p className="td-muted td-small"><a href={form4KecUrl(KEC_FORM4.find(x=>x.subject===kecSubject).category)} target="_blank" rel="noreferrer">Open this subject’s KICD lesson index</a> · <a href="https://lms.kec.ac.ke/course/index.php?categoryid=144" target="_blank" rel="noreferrer">More KICD Form 4 resources</a></p><Button size="sm" onClick={() => { if(outline.trim() && !window.confirm("Replace the topics you have typed with this partial starting point?")) return; const item=KEC_FORM4.find(x=>x.subject===kecSubject); if(b.subject.trim().toLowerCase() !== item.subject.toLowerCase() && !window.confirm(`Your document subject is ${b.subject}. The starting point is for ${item.subject}. Continue and review the subject?`)) return; const nextOutline=form4KecOutline(item); setOutline(nextOutline); setTopicDraft(outlineToTopicDraft(parseOutline(nextOutline).strands)); setTextBackup(null); setEditorError(""); setStarterSubject(item.subject); setOwnChosen(null); setPreview(null); }}>Use partial starting point</Button></>}
            <p className="td-muted td-small">Subjects without an available starting point: enter topics yourself or consult <a href="https://lms.kec.ac.ke/course/index.php?categoryid=144" target="_blank" rel="noreferrer">KICD Form 4 resources</a>. Verify the syllabus and its edition before use.</p>
          </div>}
          <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:10}}>
            <Button size="sm" variant={editorMode === "structured" ? "primary" : undefined} onClick={() => {
              if (editorMode === "structured") return;
              if (!outline.trim()) { setTopicDraft([]); setTextBackup(null); setEditorError(""); setEditorMode("structured"); return; }
              const p = parseOutline(outline);
              if (p.errors.length) { setEditorError("Fix the text-outline errors below before opening the structured editor. Your text has not changed."); return; }
              setTextBackup(outline); setTopicDraft(outlineToTopicDraft(p.strands)); setEditorError(""); setEditorMode("structured");
            }}>Structured editor</Button>
            <Button size="sm" variant={editorMode === "text" ? "primary" : undefined} onClick={() => {
              if (editorMode === "text") return;
              if (hasInvalidLessonInput(topicDraft)) { setEditorError("Enter a whole number of lessons or hours before switching to text, so that value is not lost."); return; }
              setEditorError(""); setEditorMode("text");
            }}>Text outline</Button>
          </div>
          {editorError && <Note tone="bad">{editorError}</Note>}
          {editorMode === "structured" ? <>
            <StructuredTopicEditor draft={topicDraft} lessonWord={lessonWord} hours={hours} onChange={(next, change = {}) => {
              if (change.removeStrand !== undefined) setOwnChosen(old => removeStrandSelection(old, change.removeStrand));
              if (change.removeTopic) setOwnChosen(old => removeTopicSelection(old, ...change.removeTopic));
              setTopicDraft(next); setOutline(draftToOutline(next)); setPreview(null); setEditorError("");
            }} />
            <p className="td-muted td-small">Structured edits keep the same topics as the text outline, but normalise its formatting. New topics are included automatically when “Select all” is active; otherwise select them below.</p>
            {textBackup !== null && <Button size="sm" onClick={() => { if (!window.confirm("Restore the text from before you opened the structured editor? This will replace subsequent edits.")) return; setOutline(textBackup); setTopicDraft(outlineToTopicDraft(parseOutline(textBackup).strands)); setOwnChosen(null); setPreview(null); setEditorMode("text"); setTextBackup(null); }}>Restore text from before structured editing</Button>}
          </> : <Field label="Your topics (one line each)" full hint={`Start lines with: ## strand · - ${w.subStrand.toLowerCase()} (${hours ? "hours" : "lessons"}) · * outcome · + experience · ? question · @ resources · % assessment`}>
            <textarea className="dc-input dc-textarea" rows={10} value={outline} onChange={(e) => { setOutline(e.target.value); setOwnChosen(null); setPreview(null); setEditorError(""); }} placeholder={OUTLINE_HELP} />
          </Field>}
          <p className="td-muted td-small">This wizard does not autosave. To make a backup, switch to Text outline and copy it. Preview and saving are free; after saving, individual row editing requires the document to be unlocked.</p>
          {parsed && parsed.errors.length > 0 && <Note tone="bad">{parsed.errors.slice(0, 3).join(" ")}</Note>}
          {parsed && !parsed.errors.length && <TopicPresets identity={JSON.stringify([b.type, b.subject, b.className, outline])} terms={b.terms} currentTerm={b.term} selected={ownChosen === null ? new Set(parsed.strands.flatMap(st => st.subs.map(sb => String(sb.no)))) : ownChosen} onLoad={(v) => { setOwnChosen(v); setPreview(null); }} />}
          {parsed && !parsed.errors.length && <div style={{marginTop: 12}}><b>Select topics for this term</b><div><Button size="sm" onClick={() => { setOwnChosen(null); setPreview(null); }}>Select all</Button> <Button size="sm" onClick={() => { setOwnChosen(new Set()); setPreview(null); }}>Clear</Button></div>{parsed.strands.map(st => <div key={st.no}><b>{st.name}</b>{st.subs.map(sb => <label key={sb.no} style={{display:"block"}}><input type="checkbox" checked={ownChosen === null || ownChosen.has(String(sb.no))} onChange={e => { const all = parsed.strands.flatMap(x => x.subs.map(y => String(y.no))); const next = new Set(ownChosen === null ? all : ownChosen); if(e.target.checked) next.add(String(sb.no)); else next.delete(String(sb.no)); setOwnChosen(next); setPreview(null); }} /> {sb.name} ({sb.lessons} {lessonWord}s)</label>)}</div>)}</div>}
          {parsed && !parsed.errors.length && (
            <TermTally need={tally.need} have={have} hours={hours} lessonWord={lessonWord} termWord="Term" revision={revision} onRevision={(v) => { setRevision(v); setPreview(null); }}
              notice={tally.over ? { text: `Your topics take ${tally.need} but the term holds ${have}. Lower the numbers in brackets or move topics to the next term.` } : null} />
          )}
        </div>
      )}
      {source === "blank" && <p className="td-muted" style={{ marginTop: 10 }}>You get the {b.fm.format.label} table with the weeks and {lessonWord}s numbered; you type the rest after unlocking.</p>}
      </>
      ))}
      {stepKey === "review" && (<>
      <div className="td-wiz-review td-muted td-small">
        <span><b>School:</b> {b.schoolName || "—"} · <b>Level:</b> {b.t.label}</span>
        <span><b>{w.subject}:</b> {b.subject || "—"} · <b>{w.className}:</b> {b.className || "—"} · <b>Term {b.term}, {b.year}</b></span>
        <span><b>Teaching time:</b> week {startWeek} lesson {startLesson} to week {finalWeek} lesson {finalLesson} · {weeks} weeks · {perWeek} {hours ? "hours" : `${lessonWord}s`} a week · capacity {have}</span>
      </div>
      <div role="status" className="td-muted td-small">
        <p>Capacity: {have} periods · selected: {need} · {check.over ? `${check.over} periods will not fit` : check.remaining ? `${check.remaining} periods ${revision ? "for revision / catch-up" : "unallocated"}` : "no unused periods"}. {check.calendarError && `Schedule: ${check.calendarError}`}</p>
        {source !== "blank" && <p>Selected topics: {check.topics} · missing outcomes: {check.missingOutcomes} · missing activities: {check.missingActivities} · without topic-specific resources: {check.missingResources} · without topic-specific assessment: {check.missingAssessment} · explicit placeholder topics: {check.placeholderNames}{placeholders ? ` · ${placeholders} one-period starter allocations may still be placeholders` : ""}. Generated defaults may appear where resources or assessments are absent; review them.</p>}
        {(check.mismatchSubject || check.mismatchStarter || check.mismatchClass) && <p><b>Check fit:</b> {check.mismatchSubject && "The selected design subject differs from the document subject. "}{check.mismatchStarter && "The starter subject differs from the document subject. "}{check.mismatchClass && "The design or Form 4 starter level differs from the class label. "}</p>}
        <p>These checks do not establish syllabus coverage, accuracy, edition or teaching quality. Check against the authoritative syllabus.</p>
      </div>
      <p className="td-muted td-small">{ready ? <>Press <b>Preview free</b> at the top.</> : source !== "blank" && detailsOk ? <><b>Preview free</b> opens when the {hours ? "hours" : `${lessonWord}s`} fill the term exactly (or you use the rest for revision).</> : <>Press <b>Preview free</b> at the top when you are ready.</>}</p>

      </>)}
      {currentPreview && (
        <>
          <h3 className="pd-strand">5. Preview</h3>
          <p className="td-muted">{currentPreview.summary.rows} rows{currentPreview.summary.totalLessons ? ` · ${currentPreview.summary.placedLessons} of ${currentPreview.summary.totalLessons} ${lessonWord}s placed` : ""}{currentPreview.summary.unplaced.length ? ` · not placed (next term): ${currentPreview.summary.unplaced.map((u) => u.name).join(", ")}` : ""}. The first {meta.previewRows} {lessonWord}s are shown in full; 🔒 cells open after payment.</p>
          {(firstLastWeekDate || lastLastWeekDate) && <p className="td-muted td-small"><b>Last week:</b> {firstLastWeekDate ? `First lesson: ${firstLastWeekDate}` : ""}{firstLastWeekDate && lastLastWeekDate ? " · " : ""}{lastLastWeekDate ? `Last lesson: ${lastLastWeekDate}` : ""}</p>}
          <SloOpenerSwitch format={b.fm.format} on={sloOn} onChange={setSloOn} />
          <SchemeTable meta={b.fm} kind="scheme" rows={currentPreview.rows.slice(0, Math.max(12, meta.previewRows + 4))} editable={false} opener={sloOn ? sloOpenerText(b.fm.format) : ""} />
          {currentPreview.rows.length > 12 && <p className="td-muted">…and {currentPreview.rows.length - Math.max(12, meta.previewRows + 4)} more rows.</p>}
          <p className="td-muted td-small">Press <b>Save to my documents</b> at the top. Saving is free. Unlock it for {money(currentPreview.price)} when you are ready.</p>
        </>
      )}
      {!currentPreview && (
        <WizardNav onBack={wizBack} onNext={wizNext} nextOk={wizCanNext} hint={wizHint}
          nextLabel={stepKey === "teach" ? "Review & preview" : "Continue"}
          isFirst={stepIdx === 0} isLast={stepIdx >= stepKeys.length - 1} />
      )}
      </fieldset>
    </Panel>
  );
}

function NewPlan({ api, meta, me, onSaved }) {
  const b = useBasics(meta, me, resetForType);
  const lib = useLibrary(api, b.type, b.t.library);
  const [designKey, setDesignKey] = useState("");
  const [design, setDesign] = useState(null);
  const [subNo, setSubNo] = useState("");
  const [topic, setTopic] = useState("");
  const [coursebook, setCoursebook] = useState(""); // update 47
  const loadBooks = useCallback((k) => api.get("/doc-shop/app/coursebooks", { params: { designKey: k } }).then((r) => r.data), [api]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [step, setStep] = useState(0); // creation wizard: one screen at a time (max 3 fields per screen)
  function resetForType() { setDesignKey(""); setDesign(null); setSubNo(""); }
  const loadDesign = (key) => {
    setDesignKey(key); setDesign(null); setSubNo("");
    if (!key) return;
    api.get(`/doc-shop/app/library/${encodeURIComponent(key)}`, { params: { type: b.type } }).then((r) => { setDesign(r.data.design); if (!b.subject) b.setSubject(r.data.design.subject); }).catch((e) => setError(errText(e)));
  };
  // Draft autosave for the lesson-plan wizard (same pattern as the scheme).
  const [draftOffer, setDraftOffer] = useState(() => readDraft(PLAN_DRAFT_KEY));
  const planDirty = !!(designKey || subNo || topic.trim() || coursebook || b.subject.trim() || b.className.trim());
  useEffect(() => {
    if (!planDirty) return undefined;
    const t = setTimeout(() => writeDraft(PLAN_DRAFT_KEY, {
      basics: { type: b.type, schoolName: b.schoolName, subject: b.subject, className: b.className, term: b.term, year: b.year },
      designKey, subNo, topic, coursebook, step,
    }), 600);
    return () => clearTimeout(t);
  }, [planDirty, designKey, subNo, topic, coursebook, step, b.type, b.schoolName, b.subject, b.className, b.term, b.year]);
  const applyPlanDraft = (d) => {
    if (!d) return;
    const bs = d.basics || {};
    if (bs.type && bs.type !== b.type) b.setType(bs.type);
    if (bs.schoolName != null) b.setSchoolName(bs.schoolName);
    if (bs.subject != null) b.setSubject(bs.subject);
    if (bs.className != null) b.setClassName(bs.className);
    if (bs.term != null) b.setTerm(Number(bs.term));
    if (bs.year != null) b.setYear(Number(bs.year));
    if (d.topic != null) setTopic(d.topic);
    if (d.coursebook != null) setCoursebook(d.coursebook);
    if (d.designKey) loadDesign(d.designKey);
    if (d.subNo != null) setSubNo(d.subNo);
    setStep(Math.max(0, Number(d.step) || 0));
    setDraftOffer(null);
  };
  const create = async () => {
    setBusy(true); setError("");
    try {
      const r = await api.post("/doc-shop/app/lesson-plans", { type: b.type, subject: b.subject, className: b.className, schoolName: b.schoolName, term: b.term, year: b.year, ...(design && subNo ? { designKey, subNo, ...(coursebook ? { coursebook } : {}) } : { topic }) });
      clearDraft(PLAN_DRAFT_KEY); rememberBasics(b);
      onSaved(r.data.id);
    } catch (e) { setError(errText(e)); setBusy(false); }
  };
  const w = b.fm.format.words;
  /* Wizard screens: school name → level → subject → class → term → design (if the
     level has one) → sub-strand or topic → review. Continue cannot skip a screen
     that still needs an answer. */
  const stepKeys = ["school", "level", "subject", "class", "term", ...(b.t.library ? ["source"] : []), design ? "sub" : "topic", "review"];
  const stepIdx = Math.min(step, stepKeys.length - 1);
  const stepKey = stepKeys[stepIdx];
  const wizTitle = {
    school: "School name", level: "Curriculum / level", subject: w.subject, class: w.className,
    term: "Term and year", source: "Curriculum design (optional)",
    sub: w.subStrand, topic: `Topic / ${w.subStrand.toLowerCase()}`, review: "Check everything, then generate",
  }[stepKey] || "Lesson plan";
  const wizCanNext = stepKey === "school" ? !!b.schoolName.trim()
    : stepKey === "subject" ? !!b.subject.trim()
    : stepKey === "class" ? !!b.className.trim()
    : stepKey === "sub" ? !!subNo
    : stepKey === "topic" ? !!topic.trim()
    : true;
  const wizHint = stepKey === "school" ? "Type the school name exactly as it should appear on the plan."
    : stepKey === "subject" ? `Type the ${w.subject.toLowerCase()}.`
    : stepKey === "class" ? `Type the ${w.className.toLowerCase()}.`
    : stepKey === "sub" ? `Choose the ${w.subStrand.toLowerCase()} this plan is for.`
    : stepKey === "topic" ? "Type the topic for this lesson plan."
    : "";
  const wizNext = () => { setStep((v) => Math.min(stepKeys.length - 1, v + 1)); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const wizBack = () => { setStep((v) => Math.max(0, v - 1)); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const subName = design && subNo ? (design.strands.flatMap((x) => x.subs).find((x) => String(x.no) === String(subNo)) || {}).name : "";
  return (
    <Panel title={`New ${b.fm.kinds.lesson_plan.toLowerCase()}`} Icon={NotebookPen} desc={`${b.fm.format.label} · ${money(meta.prices.lesson_plan)} to unlock`}
      actions={<Button size="sm" variant="primary" Icon={Sparkles} loading={busy} disabled={!b.schoolName.trim() || !b.subject.trim() || !b.className.trim() || (design ? !subNo : !topic.trim())} onClick={create}>Generate the lesson plan</Button>}>
      {error && <Note tone="bad">{error}</Note>}
      <DraftBanner draft={draftOffer} onResume={() => applyPlanDraft(draftOffer)} onDiscard={() => { clearDraft(PLAN_DRAFT_KEY); setDraftOffer(null); }} />
      <Note>Have a scheme of work here? Open it and press <b>Plan</b> on any {w.lesson.toLowerCase()}: the plan is filled from that row.</Note>
      <WizardHead group="1. Document details" title={wizTitle} step={stepIdx} total={stepKeys.length} />
      <fieldset disabled={!!busy} style={{border:0,padding:0,margin:0,minWidth:0}}>
      {stepKey === "school" && (
        <div className="dc-form-2">
          <Field label="School name" hint="Printed at the top of your lesson plan. Type it exactly as it should appear; you can change it later in My account."><input className="dc-input" value={b.schoolName} onChange={(e) => b.setSchoolName(e.target.value)} maxLength={160} placeholder="e.g. Hillside Academy" autoFocus /></Field>
        </div>
      )}
      {(stepKey === "level" || stepKey === "subject" || stepKey === "class" || stepKey === "term") && (
        <BasicsStepFields b={b} meta={meta} stepKey={stepKey} />
      )}
      {stepKey === "source" && (
        <div className="dc-form-2" style={{ marginTop: 8 }}>
          <Field label="Curriculum design (optional)" hint="Choose “None” to type your own topic on the next screen.">
            <select className="dc-select" value={designKey} onChange={(e) => loadDesign(e.target.value)} disabled={lib === null}>
              <option value="">{lib === null ? "Loading…" : "None: I type the topic"}</option>
              <DesignOptions list={(lib || []).filter((d) => d.recommended)} />
            </select>
          </Field>
        </div>
      )}
      {stepKey === "sub" && design && (
        <div className="dc-form-2" style={{ marginTop: 8 }}>
          <Field label={w.subStrand}>
            <select className="dc-select" value={subNo} onChange={(e) => setSubNo(e.target.value)}>
              <option value="">Choose…</option>
              {design.strands.map((s) => <optgroup key={s.no} label={`${s.no} ${s.name}`}>{s.subs.map((sb) => <option key={sb.no} value={sb.no}>{sb.no} {sb.name}</option>)}</optgroup>)}
            </select>
          </Field>
          {b.fm.format.key === "cbe" && <CoursebookPicker load={loadBooks} designKey={designKey} value={coursebook} onChange={setCoursebook} />}
        </div>
      )}
      {stepKey === "topic" && (
        <div className="dc-form-2" style={{ marginTop: 8 }}>
          <Field label={`Topic / ${w.subStrand.toLowerCase()}`}><input className="dc-input" value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={200} placeholder="e.g. Fractions: adding unlike fractions" autoFocus /></Field>
          {b.fm.format.key === "cbe" && <CoursebookPicker load={loadBooks} designKey={design ? designKey : ""} value={coursebook} onChange={setCoursebook} />}
        </div>
      )}
      {stepKey === "review" && (
        <>
          <div className="td-wiz-review td-muted td-small">
            <span><b>School:</b> {b.schoolName || "—"} · <b>Level:</b> {b.t.label}</span>
            <span><b>{w.subject}:</b> {b.subject || "—"} · <b>{w.className}:</b> {b.className || "—"} · <b>Term {b.term}, {b.year}</b></span>
            <span><b>This plan is for:</b> {design ? `${subNo} ${subName}` : topic || "—"}</span>
          </div>
          {design?.system === "cambridge" && <CambridgeSource source={design} />}
          <p className="td-muted td-small" style={{ marginTop: 10 }}>Press <b>Generate the lesson plan</b> at the top.</p>
        </>
      )}
      <WizardNav onBack={wizBack} onNext={wizNext} nextOk={wizCanNext} hint={wizHint}
        nextLabel={stepKey === "sub" || stepKey === "topic" ? "Review" : "Continue"}
        isFirst={stepIdx === 0} isLast={stepIdx >= stepKeys.length - 1} />
      </fieldset>
    </Panel>
  );
}

function NewRecord({ api, meta, onOpen, onNew }) {
  const [list, setList] = useState(null);
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { let live = true; api.get("/doc-shop/app/docs").then((r) => { if (live) setList(r.data.docs || []); }).catch((e) => { if (live) setError(errText(e)); }); return () => { live = false; }; }, [api]);
  const schemes = (list || []).filter((d) => d.kind === "scheme").sort((a, b) => Number(b.format === "cambridge") - Number(a.format === "cambridge"));
  const scheme = schemes.find((d) => String(d.id) === selected);
  const existing = scheme && (list || []).find((d) => d.kind === "record" && d.sourceId === scheme.id);
  const blocked = !!(scheme && !existing && meta.rules?.recordNeedsPaidScheme && !scheme.paid);
  const make = async () => {
    if (!scheme) return;
    if (existing) { onOpen(existing.id); return; }
    setBusy(true); setError("");
    try { const r = await api.post(`/doc-shop/app/docs/${scheme.id}/record`); onOpen(r.data.id); } catch (e) { setError(errText(e)); setBusy(false); }
  };
  return <Panel title="Record of work covered" Icon={BookOpen} desc="Make it from a saved scheme; it copies the lesson rows and keeps a separate place for actual work, dates and notes."
    actions={scheme && <Button size="sm" variant="primary" Icon={BookOpen} loading={busy} disabled={blocked} onClick={make}>{existing ? "Open existing record" : "Make the record"}</Button>}>
    {error && <Note tone="bad">{error}</Note>}
    {!list && !error && <Skeleton h={80} />}
    {list && !schemes.length && <EmptyState Icon={ClipboardList} title="Start with a scheme of work" hint="Save a scheme first. Then come back here to make its record of work covered."><Button variant="primary" Icon={Plus} onClick={onNew}>New scheme of work</Button></EmptyState>}
    {!!schemes.length && <>
      <Field label="Choose a saved scheme"><select className="dc-select" value={selected} onChange={(e) => setSelected(e.target.value)}><option value="">Choose…</option>{schemes.map((d) => <option key={d.id} value={d.id}>{d.subject} · {d.className} · Term {d.term}, {d.year} · {meta.formats?.[d.format]?.format?.label || d.format}{d.paid ? " · unlocked" : ""}</option>)}</select></Field>
      {scheme && <p className="td-muted td-small">{existing ? "A record already exists for this scheme; opening it will not create a duplicate." : "The record starts with the planned objectives for reference; enter what was actually taught and mark covered only after teaching."}</p>}
      {blocked && <Note>Unlock this scheme first: a record can only be made from a scheme you have paid for.</Note>}
      {meta.rules?.recordMinLessons > 0 && <p className="td-muted td-small">A record needs at least {meta.rules.recordMinLessons} lessons; breaks and revision / catch-up rows do not count.</p>}
    </>}
  </Panel>;
}

/* ---------------- one document ---------------- */
function DocView({ api, meta, me, id, onBack, onOpen }) {
  const ask = useConfirm();
  const [data, setData] = useState(null);
  const [body, setBody] = useState(null);
  const [header, setHeader] = useState({});
  const [title, setTitle] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [payFor, setPayFor] = useState(null); // the format the teacher wants to download (opens the payment)
  const [claim, setClaim] = useState(null);
  const load = useCallback(() => api.get(`/doc-shop/app/docs/${id}`).then((r) => {
    setData(r.data); setBody(r.data.doc.rows); setHeader(r.data.doc.header || {}); setTitle(r.data.doc.title); setDirty(false);
  }).catch((e) => setError(errText(e))), [api, id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!dirty) return undefined; const warn = e => { e.preventDefault(); e.returnValue = ""; }; window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [dirty]);
  if (error && !data) return <StatusCard error title="Could not open the document" message={error}><Button Icon={ArrowLeft} onClick={onBack}>My documents</Button></StatusCard>;
  if (!data) return <Skeleton h={260} />;
  const d = data.doc;
  const fm = meta.formats[d.format] || meta.formats.cbe;
  const paid = d.paid;
  const save = async () => {
    setBusy("save"); setError(""); setMsg("");
    try {
      await api.put(`/doc-shop/app/docs/${d.id}`, { title, header, ...(paid ? { rows: body } : {}) });
      setDirty(false); setMsg("Saved."); load();
    } catch (e) { setError(errText(e)); }
    setBusy("");
  };
  const make = async (path, payload, label) => {
    if (dirty && !(await ask("Save your changes before continuing?", { confirmLabel: "Save and continue" }))) return;
    setBusy(label); setError("");
    try { if (dirty) { await api.put(`/doc-shop/app/docs/${d.id}`, { title, header, ...(paid ? { rows: body } : {}) }); setDirty(false); } const r = await api.post(`/doc-shop/app/docs/${d.id}/${path}`, payload); onOpen(r.data.id); } catch (e) { setError(errText(e)); setBusy(""); }
  };
  const download = async (fmt) => {
    setBusy(fmt); setError("");
    try {
      const r = await api.get(`/doc-shop/app/docs/${d.id}/export/${fmt}`, { responseType: "blob", timeout: 120000 });
      saveBlob(r.data, filenameFrom(r.headers?.["content-disposition"], `${d.title}.${fmt === "excel" ? "xlsx" : fmt}`));
    } catch (e) {
      let m = errText(e, "Could not create the file.");
      try { if (e?.response?.data instanceof Blob) m = JSON.parse(await e.response.data.text()).message || m; } catch { /* keep */ }
      setError(m);
    }
    setBusy("");
  };
  const lessonWord = fm.format.words.lesson.toLowerCase();
  // update 43: payment starts only when the teacher asks to download a locked document
  const unlockFree = async (fmt) => {
    setBusy(fmt || "unlock"); setError(""); setMsg("");
    try { const r = await api.post(`/doc-shop/app/docs/${d.id}/pay`, {}); if (r.data.status === "paid") { if (fmt) await afterPay(r.data, fmt); else { await load(); setMsg("Unlocked. This document is free."); } } }
    catch (e) { setError(errText(e)); }
    setBusy("");
  };
  const free = (data.bundle ? data.bundle.amount : d.price) === 0;
  const wantDownload = (fmt) => { setError(""); setMsg(""); if (paid) download(fmt); else if (free) unlockFree(fmt); else setPayFor(fmt); };
  const afterPay = async (o, fmt) => {
    setPayFor(null);
    setMsg(o?.prepaid ? "Unlocked with a lesson plan you already paid for. Your download is starting." : o?.amount === 0 ? "Unlocked for free. Your download is starting." : data.bundle ? `Payment received. ${data.bundle.docs.length} lesson plan${data.bundle.docs.length === 1 ? " is" : "s are"} unlocked${data.bundle.credits ? ` and the next ${data.bundle.credits} you make unlock by themselves` : ""}. Your download is starting.` : "Payment received. Your document is unlocked and the download is starting. You can download it again at any time.");
    await load();
    download(fmt);
  };
  const sendClaim = async () => {
    setBusy("claim"); setError("");
    try { const r = await api.post(`/doc-shop/app/docs/${d.id}/claim`, { receipt: claim }); setClaim(null); setMsg(r.data.message); load(); } catch (e) { setError(errText(e)); }
    setBusy("");
  };
  const FMT_LABEL = { pdf: "PDF", docx: "Word", excel: "Excel" };
  return (
    <>
      <div className="pd-actions" style={{ marginBottom: 10 }}>
        <Button size="sm" Icon={ArrowLeft} onClick={async () => { if (!dirty || (await ask("Leave without saving your changes?", { confirmLabel: "Leave" }))) onBack(); }}>My documents</Button>
        <Badge>{kindName(meta, d)}</Badge>
        {paid ? <Badge tone="success"><Unlock size={12} /> Unlocked</Badge> : <Badge tone="warning"><Lock size={12} /> Preview</Badge>}
      </div>
      {error && <Note tone="bad">{error}</Note>}
      {msg && <Note tone="good">{msg}</Note>}
      {!paid && data.blocked && <Note tone="bad">🔒 {data.blocked}</Note>}
      {!paid && !data.blocked && (
        <div className="td-preview-bar">
          <Lock size={16} />
          <span><b>Free preview.</b> {free ? <>This document is free: press <b>Unlock free to edit</b> or download it as <b>PDF</b>, <b>Word</b> or <b>Excel</b>.</> : <>Pay {money(data.bundle ? data.bundle.amount : d.price)} only when you download{data.bundle ? ` (a set of ${data.bundle.size})` : ""}: press <b>PDF</b>, <b>Word</b> or <b>Excel</b>. The preview cannot be printed, copied or screenshotted.</>}</span>
          {claim === null
            ? <button type="button" className="td-link" onClick={() => setClaim("")}>I paid, it is still locked</button>
            : (
              <span className="td-claim">
                <input className="dc-input" value={claim} onChange={(e) => setClaim(e.target.value.toUpperCase())} placeholder="M-Pesa code, e.g. TKA1B2C3D4" maxLength={14} aria-label="M-Pesa code from the SMS" />
                <Button size="sm" variant="primary" loading={busy === "claim"} disabled={claim.trim().length < 8} onClick={sendClaim}>Send to Doravo</Button>
                <Button size="sm" variant="ghost" onClick={() => setClaim(null)}>Cancel</Button>
              </span>
            )}
        </div>
      )}
      {payFor && !paid && (
        <PageOverlay title={`Download as ${FMT_LABEL[payFor]}`} Icon={Download} onClose={() => setPayFor(null)} desc="Approve the M-Pesa prompt on your phone. The download starts as soon as M-Pesa confirms.">
          <PayBox key={me?.phone || "no-phone"} api={api} meta={meta} me={me} doc={d} lockedCount={data.lockedCount} bundle={data.bundle} onPaid={(o) => afterPay(o, payFor)} />
        </PageOverlay>
      )}
      <Panel title={d.title} Icon={KIND_ICON[d.kind] || FileText} desc={`${fm.format.label} · ${d.className} · Term ${d.term}, ${d.year}`}
        actions={(
          <div className="pd-actions">
            {/* update 47: Save sits with the downloads in the sticky top bar */}
            <Button variant="primary" size="sm" Icon={Save} loading={busy === "save"} disabled={!dirty} onClick={save}>Save</Button>
            {!paid && free && <Button size="sm" Icon={Unlock} loading={busy === "unlock"} disabled={!!data.blocked} onClick={() => unlockFree()}>Unlock free to edit</Button>}
            {!paid && <span className="td-muted td-small" style={{ alignSelf: "center" }}>Download ({money(data.bundle ? data.bundle.amount : d.price)}):</span>}
            <Button size="sm" Icon={paid ? Download : Lock} loading={busy === "pdf"} disabled={!paid && !!data.blocked} onClick={() => wantDownload("pdf")}>PDF</Button>
            <Button size="sm" Icon={paid ? FileType2 : Lock} loading={busy === "docx"} disabled={!paid && !!data.blocked} onClick={() => wantDownload("docx")}>Word</Button>
            <Button size="sm" Icon={paid ? FileSpreadsheet : Lock} loading={busy === "excel"} disabled={!paid && !!data.blocked} onClick={() => wantDownload("excel")}>Excel</Button>
          </div>
        )}>
        <div className="dc-form-2" style={{ marginBottom: 10 }}>
          <Field label="Title"><input className="dc-input" value={title} onChange={(e) => { setTitle(e.target.value); setDirty(true); }} maxLength={200} /></Field>
          <Field label="School name on the document"><input className="dc-input" value={header.school || ""} onChange={(e) => { setHeader((h) => ({ ...h, school: e.target.value })); setDirty(true); }} maxLength={160} /></Field>
          <Field label={fm.format.words.teacher}><input className="dc-input" value={header.teacher || ""} onChange={(e) => { setHeader((h) => ({ ...h, teacher: e.target.value })); setDirty(true); }} maxLength={120} /></Field>
        </div>
        {fm.format.key === "cambridge" && <CambridgeSource source={header} kind={d.kind} />}
        {d.kind === "scheme" && (
          <div className="pd-actions" style={{ marginBottom: 10 }}>
            <Button size="sm" Icon={BookOpen} loading={busy === "record"} disabled={!!(meta.rules?.recordNeedsPaidScheme && !paid)} onClick={() => make("record", {}, "record")}>Make the {fm.kinds.record.toLowerCase()} ({money(meta.prices.record)})</Button>
            <span className="td-muted td-small">Press <b>Plan</b> on a {lessonWord} for its {fm.kinds.lesson_plan.toLowerCase()} ({planPriceText(meta, data.planCredits)}).</span>
          </div>
        )}
        {d.kind === "scheme" && meta.rules?.recordNeedsPaidScheme && !paid && <Note>🔒 Unlock this {fm.kinds.scheme.toLowerCase()} first: a {fm.kinds.record.toLowerCase()} is made from a {fm.kinds.scheme.toLowerCase()} you have paid for.</Note>}
        {d.kind === "scheme" && meta.rules?.recordMinLessons > 0 && <p className="td-muted td-small">A {fm.kinds.record.toLowerCase()} needs at least {meta.rules.recordMinLessons} {lessonWord}s (breaks and revision / catch-up rows do not count).</p>}
        {!paid && data.lockedCount > 0 && <p className="td-muted td-small">🔒 {data.lockedCount} {lessonWord}s open in full after payment. Editing the {lessonWord}s is available once unlocked.</p>}
        <SloOpenerSwitch format={fm.format} on={sloOpenerOn(header)} onChange={(on) => { setHeader((h) => ({ ...h, sloOpener: on ? "on" : "off" })); setDirty(true); }} />
        <ProtectedPreview active={!paid} watermark={`PREVIEW · ${me?.name || "Doravo Teacher Docs"} · ${localPhone(me?.phone)} · doravocore.co.ke`}>
          {d.kind === "lesson_plan"
            ? <LessonPlanForm meta={fm} plan={body} editable={paid} onChange={(v) => { setBody(v); setDirty(true); }} opener={sloOpenerOn(header) ? sloOpenerText(fm.format) : ""} />
            : <SchemeTable meta={fm} kind={d.kind} rows={Array.isArray(body) ? body : []} editable={paid} onChange={(v) => { setBody(v); setDirty(true); }} opener={sloOpenerOn(header) ? sloOpenerText(fm.format) : ""}
                onLessonPlan={d.kind === "scheme" ? (i) => make("lesson-plan", { rowIndex: i }, "plan") : undefined} />}
        </ProtectedPreview>
        {!paid && <p className="td-muted td-small">You can change the title and names now; the {lessonWord}s unlock after payment.</p>}
      </Panel>
    </>
  );
}

/* M-Pesa: STK prompt, then poll the order every 4 s for up to 3 minutes (the callback marks it paid). */
/* update 71: the teacher's Doravo wallet: pay more once, download the next documents with no M-Pesa prompt */
function MyWallet({ api, me }) {
  const [wallet, reload] = useDoravoWallet(api, "/doc-shop/app/wallet");
  return (
    <Panel title="My Doravo wallet" Icon={Wallet} style={{ marginBottom: 14 }} desc="Add money once and download your next documents straight from the wallet, with no M-Pesa prompt each time.">
      <WalletCard api={api} path="/doc-shop/app/wallet" wallet={wallet} reload={reload} defaultPhone={localPhone(me?.phone)} />
    </Panel>
  );
}

function PayBox({ api, meta, me, doc, lockedCount, bundle, onPaid }) {
  const [phone, setPhone] = useState(localPhone(me?.phone));
  const [wallet, reloadWallet] = useDoravoWallet(api, "/doc-shop/app/wallet"); // update 71
  const [payAmount, setPayAmount] = useState("");
  const [order, setOrder] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const timer = useRef(null);
  const stop = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; };
  useEffect(() => () => stop(), []);
  const poll = (oid, started) => {
    timer.current = setTimeout(async () => {
      try {
        const r = await api.get(`/doc-shop/app/orders/${oid}`);
        setOrder((o) => ({ ...o, ...r.data }));
        if (r.data.status === "paid") { stop(); onPaid(); return; }
        if (r.data.status !== "pending") { stop(); return; }
      } catch { /* weak network: keep trying */ }
      if (Date.now() - started < 180000) poll(oid, started);
      else setOrder((o) => ({ ...o, slow: true }));
    }, 4000);
  };
  const pay = async (fromWallet = false) => {
    stop(); setBusy(fromWallet ? "wallet" : "mpesa"); setError("");
    try {
      const r = await api.post(`/doc-shop/app/docs/${doc.id}/pay`, fromWallet ? { useWallet: true } : { phone, amount: readAmount(payAmount) });
      setOrder({ ...r.data, id: r.data.orderId });
      if (r.data.status === "paid") onPaid(r.data);
      else if (!r.data.manual) poll(r.data.orderId, Date.now());
    } catch (e) { setError(errText(e)); reloadWallet(); }
    setBusy(false);
  };
  const recheck = () => { if (order?.id) { setOrder((o) => ({ ...o, slow: false })); poll(order.id, Date.now()); } };
  const waiting = order && order.status === "pending" && !order.manual;
  const amount = bundle ? bundle.amount : doc.price;
  const planWord = (meta.formats[doc.format]?.kinds.lesson_plan || "Lesson plan").toLowerCase();
  return (
    <div className="td-pay">
      <div className="td-pay-head">
        <Lock size={18} />
        {bundle ? (
          <div><b>Pay {money(bundle.amount)} for {bundle.size} {planWord}s and download</b><span className="td-muted td-small">{planWord.charAt(0).toUpperCase() + planWord.slice(1)}s are paid for {bundle.size} at a time ({money(bundle.unitPrice)} each). Full content, editing, and PDF / Word / Excel downloads.</span></div>
        ) : (
          <div><b>Pay {money(doc.price)} to download this {kindName(meta, doc).toLowerCase()}</b><span className="td-muted td-small">You get the full document{lockedCount ? ` (${lockedCount} more ${meta.formats[doc.format]?.format.words.lesson.toLowerCase() || "lesson"}s)` : ""}, editing, and PDF / Word / Excel downloads, as many times as you need. Nothing is charged until you enter your M-Pesa PIN.</span></div>
        )}
      </div>
      {bundle && (
        <div className="td-small" style={{ margin: "0 0 10px" }}>
          This payment covers:
          <ul className="td-rules">
            {bundle.docs.map((x) => <li key={x.id}>{x.id === doc.id ? <b>{x.title} (this one)</b> : x.title}</li>)}
            {bundle.credits > 0 && <li>{bundle.credits} more {planWord}{bundle.credits === 1 ? "" : "s"} you make later: {bundle.credits === 1 ? "it unlocks" : "they unlock"} as soon as you make {bundle.credits === 1 ? "it" : "them"}.</li>}
          </ul>
        </div>
      )}
      {error && <Note tone="bad">{error}</Note>}
      {!waiting && !(order && order.manual) && (
        <>
          <PayAmount price={amount} wallet={wallet} amount={payAmount} setAmount={setPayAmount} onPayFromWallet={() => pay(true)} walletBusy={busy === "wallet"} disabled={!!busy || !meta.enabled} />
          <div className="td-pay-row" style={{ marginTop: 10 }}>
            <Field label="M-Pesa number"><input className="dc-input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0712 345 678" /></Field>
            <Button variant="primary" Icon={Smartphone} loading={busy === "mpesa"} disabled={!!busy || !phone.trim() || !meta.enabled || !amountOk(amount, wallet, payAmount)} onClick={() => pay(false)}>Pay {money(readAmount(payAmount) || amount)} with M-Pesa</Button>
          </div>
        </>
      )}
      {order && order.status === "failed" && <Note tone="bad">{order.failureReason || "The payment did not go through."} You can try again.</Note>}
      {order && order.status === "cancelled" && <Note tone="bad">The M-Pesa request was cancelled. You can try again.</Note>}
      {waiting && !order.slow && <Note><Clock3 size={14} style={{ verticalAlign: "-2px" }} /> {order.message || "Check your phone and enter your M-Pesa PIN."} Waiting for M-Pesa… (order {order.accountRef || `DTD${order.id}`})</Note>}
      {waiting && order.slow && <Note tone="bad">No answer from M-Pesa yet. If you paid, it will unlock as soon as M-Pesa confirms. <Button size="sm" onClick={recheck}>Check again</Button></Note>}
      {order && order.manual && <Note>{order.message} When Doravo confirms your receipt the document unlocks here.</Note>}
    </div>
  );
}

function Orders({ api }) {
  const [list, setList] = useState(null);
  useEffect(() => { api.get("/doc-shop/app/orders").then((r) => setList(r.data.orders || [])).catch(() => setList([])); }, [api]);
  if (!list) return <Skeleton h={120} />;
  if (!list.length) return <EmptyState Icon={Receipt} title="No payments yet" />;
  const TONE = { paid: "success", pending: "warning", failed: "danger", cancelled: "neutral", refunded: "info" };
  return (
    <div className="dc-table-wrap">
      <table className="dc-table" aria-label="My payments">
        <thead><tr><th>Date</th><th>Document</th><th>Amount</th><th>Status</th><th>M-Pesa receipt</th><th>Ref</th></tr></thead>
        <tbody>{list.map((o) => <tr key={o.id}><td>{fmtDay(o.paidAt || o.at)}</td><td>{o.title}</td><td>{money(o.amount)}</td><td><Badge tone={TONE[o.status]}>{o.status}</Badge></td><td>{o.receipt || "—"}</td><td>{o.ref}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

function Account({ api, meta, me, onSaved }) {
  const [f, setF] = useState({ name: me.name || "", email: me.email || "", schoolName: me.schoolName || "", schoolType: me.schoolType || "junior", tscNo: me.tscNo || "" });
  const [pw, setPw] = useState({ current: "", next: "" });
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState(null);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const save = async (e) => {
    e.preventDefault(); setBusy("p"); setNote(null);
    try { await api.put("/doc-shop/app/me", f); setNote(["good", "Saved. New documents use these details."]); onSaved(); } catch (er) { setNote(["bad", errText(er)]); }
    setBusy("");
  };
  const change = async (e) => {
    e.preventDefault(); setBusy("w"); setNote(null);
    try { await api.post("/doc-shop/app/me/password", pw); setPw({ current: "", next: "" }); setNote(["good", "Password changed."]); } catch (er) { setNote(["bad", errText(er)]); }
    setBusy("");
  };
  // update 43: Data Protection Act rights: a copy of your data, and deleting the account
  const [delPw, setDelPw] = useState("");
  const [delOpen, setDelOpen] = useState(false);
  const exportData = async () => {
    setBusy("x"); setNote(null);
    try {
      const r = await api.get("/doc-shop/app/me/data");
      saveBlob(new Blob([JSON.stringify(r.data, null, 2)], { type: "application/json" }), `doravo-teacher-docs-my-data-${new Date().toISOString().slice(0, 10)}.json`);
    } catch (er) { setNote(["bad", errText(er)]); }
    setBusy("");
  };
  const deleteAccount = async (e) => {
    e.preventDefault(); setBusy("d"); setNote(null);
    try {
      await api.post("/doc-shop/app/me/delete", { password: delPw });
      dropToken(DOCS_KEY);
      window.location.assign("/schemes");
    } catch (er) { setNote(["bad", errText(er)]); setBusy(""); }
  };
  return (
    <>
      {note && <Note tone={note[0]}>{note[1]}</Note>}
      {inDoravoApp() && (
        <Panel title="This app" Icon={Smartphone} style={{ marginBottom: 14 }} desc={schemesMode() ? "This app shows Teacher Docs and the marketplace only." : "This app shows everything Doravo has, including the school sign-in."}>
          {schemesMode()
            ? <Button onClick={() => goToSchoolSignIn()}>Use the full Doravo app (school sign-in)</Button>
            : <Button variant="primary" onClick={() => window.location.assign("/schemes?app=schemes")}>Make this my Teacher Docs app</Button>}
        </Panel>
      )}
      <Panel title="My details" Icon={UserRound} desc={`Phone ${localPhone(me.phone)} (your sign-in; call Doravo to change it)`}>
        <form onSubmit={save} className="dc-form-2">
          <Field label="Full name"><input className="dc-input" value={f.name} onChange={(e) => set("name", e.target.value)} maxLength={120} /></Field>
          <Field label="School name (printed on documents)"><input className="dc-input" value={f.schoolName} onChange={(e) => set("schoolName", e.target.value)} maxLength={160} /></Field>
          <Field label="I teach in"><select className="dc-select" value={f.schoolType} onChange={(e) => set("schoolType", e.target.value)}>{meta.types.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select></Field>
          <Field label="Email"><input className="dc-input" type="email" value={f.email} onChange={(e) => set("email", e.target.value)} /></Field>
          <Field label="TSC number"><input className="dc-input" value={f.tscNo} onChange={(e) => set("tscNo", e.target.value)} maxLength={20} /></Field>
          <div className="is-full"><TopActions><Button type="submit" variant="primary" Icon={Save} loading={busy === "p"}>Save</Button></TopActions></div>
        </form>
      </Panel>
      <div style={{ marginTop: 14 }}>
        <ReferralCard
          load={() => api.get("/doc-shop/app/me/referral").then((r) => r.data)}
          title="Refer a teacher"
          desc="Share your link with another teacher. When they pay for their first document, Doravo Finance approves a reward for you — paid into your Doravo wallet or by M-Pesa."
          shareText="Hello fellow teacher! I make my schemes of work, records and lesson plans with Doravo Teacher Docs. Try it free from my link:"
        />
      </div>
      <Panel title="Change password" Icon={Lock} style={{ marginTop: 14 }}>
        <form onSubmit={change} className="dc-form-2">
          <PasswordField id="td-pw-cur" label="Current password" value={pw.current} onChange={(e) => setPw((p) => ({ ...p, current: e.target.value }))} />
          <PasswordField id="td-pw-new" label="New password" value={pw.next} onChange={(e) => setPw((p) => ({ ...p, next: e.target.value }))} autoComplete="new-password" hint="At least 8 characters with letters and numbers" />
          <div className="is-full"><Button type="submit" Icon={Lock} loading={busy === "w"} disabled={!pw.current || !pw.next}>Change password</Button></div>
        </form>
      </Panel>
      <Panel title="Your data" Icon={FileText} style={{ marginTop: 14 }} desc="Your rights under the Kenya Data Protection Act, 2019. See the Data Collection and Protection Policy.">
        <div className="pd-actions" style={{ marginBottom: 10 }}>
          <Button Icon={Download} loading={busy === "x"} onClick={exportData}>Download my data</Button>
          <a className="td-link" href="/schemes/privacy">Data Collection and Protection Policy</a>
          <a className="td-link" href="/schemes/terms">Usage Policy</a>
        </div>
        {!delOpen ? (
          <Button variant="ghost" Icon={Trash2} onClick={() => setDelOpen(true)}>Delete my account</Button>
        ) : (
          <form onSubmit={deleteAccount} className="dc-form-2">
            <div className="is-full"><Note tone="bad">This deletes all your documents and your personal details and cannot be undone. Paid documents will no longer be available to download. Payment records are kept (with your phone number hidden) because Kenyan tax law requires it.</Note></div>
            <PasswordField id="td-del-pw" label="Type your password to confirm" value={delPw} onChange={(e) => setDelPw(e.target.value)} />
            <div className="is-full pd-actions">
              <Button type="submit" variant="danger" Icon={Trash2} loading={busy === "d"} disabled={!delPw}>Delete my account for good</Button>
              <Button type="button" variant="ghost" onClick={() => { setDelOpen(false); setDelPw(""); }}>Cancel</Button>
            </div>
          </form>
        )}
      </Panel>
    </>
  );
}

const CSS = `
.td-top { position: sticky; top: var(--guide-dock-h, 0px); z-index: 30; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 18px; background: var(--surface, #fff); border-bottom: 1px solid var(--border); }
.td-brand { display: inline-flex; align-items: center; gap: 10px; background: none; border: 0; cursor: pointer; color: var(--text); font: inherit; font-size: 16px; }
.td-logo { width: 32px; height: 32px; border-radius: 9px; background: #1f6f43; color: #fff; display: inline-flex; align-items: center; justify-content: center; }
.td-nav { display: flex; gap: 6px; } .td-nav button { display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 12px; border-radius: 9px; border: 1px solid transparent; background: transparent; color: var(--text); font: inherit; cursor: pointer; }
.td-nav button.on { background: rgba(31,111,67,.1); color: #1f6f43; } .td-nav button.cta { background: #1f6f43; color: #fff; }
.td-nav button.td-school { border-color: rgba(139,30,45,.35); color: #8B1E2D; font-weight: 600; }
.td-nav button { white-space: nowrap; flex-shrink: 0; } .td-nav button.td-school .td-school-short { display: none; }
@media (max-width: 960px) { .td-nav button.td-school, .td-nav button.cta { padding: 0 8px; font-size: 13px; } .td-top { gap: 6px; padding: 8px 8px; } .td-brand { min-width: 0; flex-shrink: 1; } .td-nav button { padding: 0 7px; } }
@media (max-width: 520px) { .td-nav button.td-school .td-school-long { display: none; } .td-nav button.td-school .td-school-short { display: inline; } }
@media (max-width: 340px) { .td-brand > span:last-child { display: none; } }
@media (max-width: 960px) { .td-nav span { display: none; } .td-nav button.cta span { display: inline; } .td-nav button.td-school span { display: inline; } .td-nav button { padding: 0 10px; } .td-top { padding: 8px 10px; } }
@media (max-width: 480px) { .td-brand > span:last-child { font-size: 14px; } .td-brand > span:last-child b { display: block; font-size: 12px; font-weight: 600; } .td-logo { width: 28px; height: 28px; } .td-nav { gap: 2px; } }
.td-auth { display: grid; grid-template-columns: minmax(0, 4fr) minmax(0, 7fr); min-height: calc(100vh - 57px); background: var(--card, #fff); }
.td-auth-side { display: flex; flex-direction: column; gap: 22px; padding: 40px 40px; background: linear-gradient(160deg, #f1f8f3, #e3f1e8 60%, #d6ebdd); color: #173b28; border-right: 1px solid var(--border); }
.td-auth-brand { display: flex; align-items: center; gap: 10px; font-size: 16px; }
.td-auth-quote { margin: 0; font-size: 24px; line-height: 1.32; font-weight: 600; letter-spacing: -0.02em; max-width: 24ch; }
.td-auth-points { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; font-size: 14px; color: #2b5a40; }
.td-auth-points li { display: flex; gap: 8px; align-items: flex-start; } .td-auth-points svg { flex: none; margin-top: 2px; color: #1f6f43; }
.td-auth-main { display: flex; flex-direction: column; padding: 20px 32px 36px; }
.td-auth-top { display: flex; justify-content: flex-start; min-height: 36px; }
.td-auth-back { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 10px; border: 0; border-radius: 8px; background: transparent; color: var(--text-secondary); font: inherit; font-size: 13.5px; cursor: pointer; }
.td-auth-back:hover { background: var(--hover, rgba(0,0,0,.05)); color: var(--text); }
.td-auth-card { width: 100%; max-width: 400px; margin: auto; display: flex; flex-direction: column; gap: 16px; padding: 12px 0; }
.td-auth-card.is-wide { max-width: 600px; }
.td-auth-title { margin: 0; font-size: 26px; line-height: 1.2; font-weight: 600; letter-spacing: -0.022em; }
.td-auth-desc { margin: 6px 0 0; font-size: 14px; line-height: 1.55; color: var(--text-secondary); }
.td-auth-form { display: flex; flex-direction: column; gap: 14px; }
.td-auth .dc-input, .td-auth .dc-select { height: 44px; font-size: 16px; }
.td-auth .td-auth-submit { width: 100%; justify-content: center; height: 46px; font-size: 14.5px; }
.td-auth .dc-btn-primary { background: #1f6f43; border-color: #1f6f43; } .td-auth .dc-btn-primary:hover:not(:disabled) { background: #185a36; }
.td-auth-or { display: flex; align-items: center; gap: 10px; color: var(--text-muted); font-size: 13px; } .td-auth-or::before, .td-auth-or::after { content: ""; flex: 1; height: 1px; background: var(--border); }
@media (max-width: 860px) {
  .td-auth { grid-template-columns: 1fr; min-height: 0; }
  .td-auth-side { padding: 14px 18px; gap: 6px; border-right: 0; border-bottom: 1px solid var(--border); }
  .td-auth-brand, .td-auth-points { display: none; }
  .td-auth-quote { font-size: 15px; max-width: none; font-weight: 500; }
  .td-auth-main { padding: 8px 18px 28px; }
}
.td-hero { padding: 26px 22px; border-radius: 16px; margin-bottom: 16px; color: #fff; background: radial-gradient(circle at 85% 20%, rgba(255,255,255,.12), transparent 40%), linear-gradient(135deg, #1f6f43, #0f3b24 70%, #111827); }
.td-hero h1 { margin: 0 0 8px; font-size: clamp(22px, 4vw, 32px); line-height: 1.15; } .td-hero p { margin: 0; max-width: 720px; opacity: .92; line-height: 1.55; }
.td-hero .dc-btn-primary { background: #fff; color: #1f6f43; border-color: #fff; } .td-hero .dc-btn-primary:hover:not(:disabled) { background: #eef7f1; }
.td-points { display: flex; flex-wrap: wrap; gap: 8px 16px; margin-top: 14px; font-size: 13.5px; } .td-points span { display: inline-flex; align-items: center; gap: 6px; }
.td-prices { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); margin-bottom: 14px; }
.td-price { display: grid; gap: 4px; padding: 16px; border-radius: 14px; border: 1px solid var(--border); background: var(--card); } .td-price svg { color: #1f6f43; }
.td-amount { font-size: 22px; font-weight: 700; color: #1f6f43; }
.td-wiz-head { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; flex-wrap: wrap; margin: 2px 0 6px; }
.td-wiz-track { height: 6px; border-radius: 3px; background: rgba(31,111,67,.15); overflow: hidden; margin-bottom: 14px; }
.td-wiz-track > div { height: 100%; background: #1f6f43; border-radius: 3px; transition: width .25s; }
.td-wiz-nav { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--border); }
.td-wiz-nav .td-wiz-hint { flex: 1; text-align: center; }
.td-wiz-pages { display: flex; align-items: center; gap: 8px; margin-top: 8px; }
.td-wiz-review { display: grid; gap: 2px; margin: 10px 0; }
.td-steps { margin: 0; padding-left: 20px; display: grid; gap: 8px; line-height: 1.5; }
.td-levels { display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); } .td-levels div { display: grid; gap: 2px; }
.td-muted { color: var(--text-muted); } .td-small { font-size: 12.5px; }
.td-h1 { margin: 4px 0 12px; font-size: 22px; }
.td-note { display: flex; gap: 8px; align-items: flex-start; padding: 10px 12px; border-radius: 10px; margin-bottom: 10px; font-size: 13.5px; background: var(--info-tint, rgba(37,99,235,.08)); border: 1px solid var(--border); }
.td-note[data-tone=bad] { background: var(--danger-tint, rgba(220,38,38,.08)); } .td-note[data-tone=good] { background: var(--success-tint, rgba(22,163,74,.1)); }
.td-note svg { flex: 0 0 auto; margin-top: 2px; }
.td-check { display: flex; gap: 8px; align-items: flex-start; font-size: 13px; } .is-full { grid-column: 1 / -1; }
.td-docs { display: grid; gap: 8px; }
.td-doc { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--border); background: var(--card); }
.td-doc-main { display: flex; gap: 12px; align-items: center; background: none; border: 0; text-align: left; cursor: pointer; color: var(--text); font: inherit; flex: 1; min-width: 0; }
.td-doc-main > span { display: grid; gap: 2px; min-width: 0; } .td-doc-main b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.td-doc-main svg { color: #1f6f43; flex: 0 0 auto; } .td-doc-side { display: inline-flex; align-items: center; gap: 6px; }
.td-pay { padding: 14px; border-radius: 14px; border: 2px solid #1f6f43; background: rgba(31,111,67,.05); margin-bottom: 14px; }
.td-preview-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 10px 14px; margin-bottom: 12px; border-radius: 12px; border: 1px solid rgba(31,111,67,.25); background: rgba(31,111,67,.06); font-size: 13.5px; }
.td-preview-bar > svg { color: #1f6f43; flex: none; } .td-preview-bar > span:first-of-type { flex: 1 1 320px; }
.td-link { border: 0; background: none; padding: 0; color: #1f6f43; font: inherit; font-weight: 600; text-decoration: underline; cursor: pointer; }
.td-claim { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; } .td-claim .dc-input { width: 220px; }
.td-legal { margin-top: 18px; text-align: center; } .td-legal a, .td-check a { color: #1f6f43; font-weight: 600; }
.td-rules { margin: 6px 0 0; padding-left: 18px; display: grid; gap: 3px; }
.td-pay-head { display: flex; gap: 10px; align-items: flex-start; margin-bottom: 10px; } .td-pay-head > div { display: grid; gap: 2px; } .td-pay-head svg { color: #1f6f43; margin-top: 2px; }
.td-pay-row { display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end; } .td-pay-row .dc-field { min-width: 220px; }
.td-h2 { margin: 22px 0 10px; font-size: 19px; }
.td-quality { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
.td-quality > div { display: grid; gap: 6px; align-content: start; padding: 16px; border-radius: 14px; border: 1px solid var(--border); background: var(--card); }
.td-quality svg { color: #1f6f43; } .td-quality b { font-size: 15px; }
.td-apps { display: grid; gap: 10px; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); }
.td-app { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 12px; border: 1px solid var(--border); background: var(--card); }
.td-app > svg { color: #1f6f43; flex: none; } .td-app > div { display: grid; gap: 2px; flex: 1; min-width: 0; }
.td-app a.dc-btn { text-decoration: none; white-space: nowrap; }
@media (max-width: 520px) { .td-app { flex-wrap: wrap; } .td-app a.dc-btn { width: 100%; text-align: center; justify-content: center; } }
`;
