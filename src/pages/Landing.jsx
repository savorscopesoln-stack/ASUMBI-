import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import ChatAssistant, { WaIcon } from "../components/ChatAssistant";
import { SITE, waLink } from "../config/site";
import Preview from "../components/LandingPreviews";
import { LANDING_CSS } from "../config/landingStyles";
import { Icon, HeroBackdrop, HeroVisual, Particles, Swoosh, useLandingFx, useScrolled } from "../components/LandingFx";
import {
  SITE_URL, LOGO, OG_IMAGE, PROOF, PROOF_LINE, DEFINITION, FACTS, MODULES, SPOT_STEPS,
  ROLES, TRUST, HOW, FAQS, TITLE, DESC, buildJsonLd,
} from "../config/landingContent";

/* =========================================================
   LANDING (v3, animated)
   v2 goals kept: every claim maps to a real module; answer-first copy and
   complete structured data for SEO + AEO (Google AI Overviews, ChatGPT,
   Perplexity, Claude).
   v3 adds the Doravo poster look: cream + maroon wave, gold swooshes, the
   student cut-out with floating product cards, and scroll reveals.
   All motion is CSS-first, SSR-safe and switched off for
   prefers-reduced-motion. Styles are injected once; § becomes .doravo-landing.
========================================================= */

const injectStyles = () => {
  if (document.getElementById("landing-tokens")) return; // already inlined by the prerender
  const el = document.createElement("style");
  el.id = "landing-tokens";
  el.textContent = LANDING_CSS;
  document.head.appendChild(el);
};
/* ---------------- site + sign-in ---------------- */
const WA_URL = waLink();
const APP_LOGIN_URL = `${SITE_URL}/login`;
const onAppDomain = () => {
  if (typeof window === "undefined") return true;
  return ["doravocore.co.ke", "www.doravocore.co.ke", "localhost", "127.0.0.1"].includes(window.location.hostname.toLowerCase());
};
const SignIn = ({ className, children }) =>
  onAppDomain() ? <Link className={className} to="/login">{children}</Link> : <a className={className} href={APP_LOGIN_URL}>{children}</a>;

const setMeta = (attr, key, content) => {
  let t = document.querySelector(`meta[${attr}="${key}"]`);
  if (!t) { t = document.createElement("meta"); t.setAttribute(attr, key); document.head.appendChild(t); }
  t.setAttribute("content", content);
};

const injectSEO = () => {
  document.title = TITLE;
  document.documentElement.lang = "en";
  setMeta("name", "description", DESC);
  setMeta("name", "robots", "index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1");
  setMeta("property", "og:title", TITLE);
  setMeta("property", "og:description", DESC);
  setMeta("property", "og:type", "website");
  setMeta("property", "og:site_name", "Doravo Core");
  setMeta("property", "og:locale", "en_KE");
  setMeta("property", "og:url", `${SITE_URL}/`);
  setMeta("property", "og:image", OG_IMAGE);
  setMeta("property", "og:image:width", "1200");
  setMeta("property", "og:image:height", "630");
  setMeta("property", "og:image:alt", "Doravo Core: school management and online exams");
  setMeta("name", "twitter:card", "summary_large_image");
  setMeta("name", "twitter:title", TITLE);
  setMeta("name", "twitter:description", DESC);
  setMeta("name", "twitter:image", OG_IMAGE);
  let c = document.querySelector('link[rel="canonical"]');
  if (!c) { c = document.createElement("link"); c.rel = "canonical"; document.head.appendChild(c); }
  c.href = `${SITE_URL}/`;
  // One JSON-LD block, replaced in place so it can never be duplicated.
  let s = document.getElementById("landing-jsonld");
  if (!s) { s = document.createElement("script"); s.id = "landing-jsonld"; s.type = "application/ld+json"; document.head.appendChild(s); }
  s.textContent = JSON.stringify(buildJsonLd());
};

const MENU = [
  ["Platform", [["Overview", "#overview"], ["Proven in colleges", "#proof"], ["Modules", "#modules"], ["E-assessments", "#e-assessments"]]],
  ["For your school", [["Who it is for", "#roles"], ["Your own branding", "#branding"], ["Security", "#security"]]],
  ["Get started", [["How it works", "#how-it-works"], ["FAQ", "#faq"], ["Contact", "#contact"]]],
];

/* presentation-only icon choices (content stays in landingContent.js) */
const MODULE_ICONS = { "Academics": "cap", "Administration": "clipboard", "Boarding & campus life": "home", "Money & communication": "wallet" };
const STEP_ICONS = ["pen", "phoneLock", "camera", "users", "chart"];
const ROLE_ICONS = ["building", "board", "fileCheck", "money", "user"];
const TRUST_ICONS = ["shield", "finger", "phoneLock", "lock"];
const HOW_ICONS = ["chat", "play", "rocket"];
const TICKER = MODULES.flatMap((m) => m.items);
const BRAND_SWATCHES = ["#7A1B36", "#1E3A8A", "#0F766E", "#6D28D9"];

/* ---------------- page ---------------- */
export default function Landing() {
  const [view, setView] = useState("exam");
  useLayoutEffect(() => { injectStyles(); }, []);
  useEffect(() => { injectSEO(); }, []);
  const rootRef = useRef(null);
  useLandingFx(rootRef);
  const scrolled = useScrolled();
  const stepsRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const burgerRef = useRef(null);
  const closeRef = useRef(null);
  const menuRef = useRef(null);
  const closeMenu = () => { setMenuOpen(false); burgerRef.current?.focus(); };

  // Menu: lock page scroll, focus the Close button, trap Tab, Escape closes,
  // and it shuts itself if the window grows past the mobile breakpoint.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => closeRef.current?.focus(), 50);
    const onKey = (e) => {
      if (e.key === "Escape") { setMenuOpen(false); burgerRef.current?.focus(); return; }
      if (e.key !== "Tab" || !menuRef.current) return;
      const f = menuRef.current.querySelectorAll("a[href], button:not([disabled])");
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    const mq = window.matchMedia("(min-width: 981px)");
    const onMq = () => mq.matches && setMenuOpen(false);
    document.addEventListener("keydown", onKey);
    mq.addEventListener("change", onMq);
    return () => { clearTimeout(t); document.body.style.overflow = prev; document.removeEventListener("keydown", onKey); mq.removeEventListener("change", onMq); };
  }, [menuOpen]);

  return (
    <div className="doravo-landing" ref={rootRef}>
      <a className="skip" href="#main">Skip to content</a>
      <header className={`top ${scrolled ? "is-scrolled" : ""}`}>
        <div className="wrap nav">
          <a className="brand" href="#top" aria-label="Doravo Core home">
            <img src="/assets/doravo-icon.png" alt="" width="38" height="38" />
            <span>Doravo <em>Core</em></span>
          </a>
          <nav className="navlinks" aria-label="Primary">
            <a href="#overview">Overview</a>
            <a href="#modules">Modules</a>
            <a href="#e-assessments">E-assessments</a>
            <a href="#security">Security</a>
            <a href="#faq">FAQ</a>
          </nav>
          <div className="nav-right">
            <SignIn className="btn btn-maroon">Sign In</SignIn>
            <a className="btn btn-wa" href={WA_URL} target="_blank" rel="noopener noreferrer"><WaIcon /> Request a demo</a>
            <button ref={burgerRef} type="button" className="burger" aria-label="Open menu" aria-expanded={menuOpen} aria-controls="site-menu" onClick={() => setMenuOpen(true)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
            </button>
          </div>
        </div>
      </header>

      {/* Full-screen opaque menu with a Close button (UI_RULES: no popups, no scrims). */}
      <div id="site-menu" ref={menuRef} className={`mnav ${menuOpen ? "open" : ""}`} role="dialog" aria-modal="true" aria-label="Site menu" aria-hidden={!menuOpen} inert={!menuOpen}>
        <div className="mnav-head">
          <a className="brand" href="#top" onClick={closeMenu}><img src="/assets/doravo-icon.png" alt="" width="34" height="34" /><span>Doravo <em>Core</em></span></a>
          <button ref={closeRef} type="button" className="mnav-close" onClick={closeMenu}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            Close
          </button>
        </div>
        <nav className="mnav-body" aria-label="Site menu">
          {MENU.map(([title, links]) => (
            <div key={title}>
              <h2>{title}</h2>
              {links.map(([label, href]) => (<a key={href} href={href} onClick={() => setMenuOpen(false)}>{label}</a>))}
            </div>
          ))}
        </nav>
        <div className="mnav-foot">
          <SignIn className="btn btn-maroon">Sign In</SignIn>
          <a className="btn btn-wa" href={WA_URL} target="_blank" rel="noopener noreferrer"><WaIcon /> Request a demo on WhatsApp</a>
          <small>{SITE.email}</small>
        </div>
      </div>

      <main id="main">
        {/* ============ HERO ============ */}
        <section className="hero" id="top" aria-labelledby="hero-title">
          <HeroBackdrop />
          <div className="wrap hero-grid">
            <div className="hero-text">
              <p className="eyebrow"><span className="dot" aria-hidden="true" />Smart. Secure. Scalable.</p>
              <h1 id="hero-title">School management software <span className="gold">with online exams built in.</span></h1>
              <span className="hero-rule" aria-hidden="true" />
              <p className="lede">
                Doravo Core connects students, teachers, attendance, fees, boarding operations and
                e-assessments in one platform, so your school stops juggling spreadsheets and paper.
              </p>
              <div className="hero-ctas">
                <a className="btn btn-gold" href={WA_URL} target="_blank" rel="noopener noreferrer">
                  <span className="btn-ico"><WaIcon /></span> Request a demo on WhatsApp
                </a>
                <SignIn className="btn btn-line">Sign in to your school</SignIn>
              </div>
              <div className="hero-proof">
                <span>Tried successfully at</span>
                <ul aria-label="Institutions where Doravo Core has been tried">
                  {PROOF.map((n) => (<li key={n}><Icon name="check" size={13} stroke={3} />{n}</li>))}
                </ul>
              </div>
              <p className="hero-meta">Prefer email? <a href={`mailto:${SITE.email}`}>{SITE.email}</a></p>
            </div>
            <HeroVisual proof={PROOF} />
          </div>
        </section>

        {/* Module ticker (decorative; the same list is in #modules and JSON-LD) */}
        <div className="ticker" aria-hidden="true">
          <div className="ticker-track">
            {[0, 1].map((k) => (
              <div className="ticker-set" key={k}>
                {TICKER.map((t) => (<span key={`${k}-${t}`}>{t}<i /></span>))}
              </div>
            ))}
          </div>
        </div>

        {/* Answer-first block: the passage AI answer engines and featured snippets lift. */}
        <section id="overview" aria-labelledby="answer-title">
          <div className="wrap answer">
            <div data-reveal="">
              <p className="kicker">Overview</p>
              <h2 id="answer-title">What is Doravo Core?</h2>
              <p className="def" id="answer-def">{DEFINITION}</p>
              <p>It replaces separate tools for records, exams, registers and fee books with one system that every role signs in to.</p>
            </div>
            <dl className="facts" data-reveal="" style={{ "--d": ".12s" }}>
              {FACTS.map(([k, v], i) => (<div key={k} style={{ "--i": i }}><dt>{k}</dt><dd>{v}</dd></div>))}
            </dl>
          </div>
        </section>

        <section className="dark" id="proof" aria-labelledby="proof-title">
          <Swoosh />
          <div className="wrap proof">
            <div data-reveal="">
              <p className="kicker">Proven</p>
              <h2 id="proof-title">Tried in real colleges, and it <span className="gold">worked.</span></h2>
              <p>{PROOF_LINE}</p>
            </div>
            <ul aria-label="Institutions where Doravo Core has been tried">
              {PROOF.map((n, i) => (
                <li key={n} data-reveal="" style={{ "--d": `${0.1 + i * 0.12}s` }}>
                  <span className="seal" aria-hidden="true"><Icon name="award" size={26} /></span>
                  {n}<small><Icon name="check" size={13} stroke={3} /> Tried successfully</small>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="alt" id="modules" aria-labelledby="mod-title">
          <div className="wrap">
            <div className="sec-head" data-reveal="">
              <h2 id="mod-title">Every part of school life, in one system.</h2>
              <p>The modules your staff use each day, grouped by the work they do.</p>
            </div>
            <div className="mod-grid">
              {MODULES.map((m, mi) => (
                <article className="mod" key={m.title} data-reveal="" style={{ "--d": `${(mi % 2) * 0.12}s` }}>
                  <span className="ico" aria-hidden="true"><Icon name={MODULE_ICONS[m.title] || "sparkle"} size={24} /></span>
                  <h3>{m.title}</h3>
                  <p>{m.copy}</p>
                  <ul>{m.items.map((i, ii) => <li key={i} style={{ "--i": ii }}>{i}</li>)}</ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="e-assessments" aria-labelledby="exam-title">
          <div className="wrap">
            <div className="sec-head" data-reveal="">
              <h2 id="exam-title">Online exams, from setting to results.</h2>
              <p>Run timed e-exams without losing control of how they are sat or marked.</p>
            </div>
            <div className="spot">
              <ol className="steps" ref={stepsRef} data-reveal="">
                {SPOT_STEPS.map(([t, c], i) => (
                  <li key={t} style={{ "--i": i }}>
                    <span className="n" aria-hidden="true"><Icon name={STEP_ICONS[i] || "check"} size={18} /></span>
                    <div><h3><span className="step-no">Step {i + 1}</span>{t}</h3><p>{c}</p></div>
                  </li>
                ))}
              </ol>
              <div className="spot-preview" data-reveal="" style={{ "--d": ".15s" }}>
                <div className="switch" role="tablist" aria-label="Assessment views">
                  <button type="button" role="tab" aria-selected={view === "exam"} onClick={() => setView("exam")}>Student view</button>
                  <button type="button" role="tab" aria-selected={view === "marking"} onClick={() => setView("marking")}>Marking view</button>
                </div>
                <div className="shell">
                  <div className="shell-bar" aria-hidden="true"><i /><i /><i /><span>doravocore.co.ke</span></div>
                  <Preview name={view} key={view} />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="alt" id="roles" aria-labelledby="roles-title">
          <div className="wrap">
            <div className="sec-head" data-reveal="">
              <h2 id="roles-title">A portal for each person at your school.</h2>
              <p>The same platform, presented around what each role needs to do.</p>
            </div>
            <div className="cards">
              {ROLES.map(([t, c], i) => (
                <article className="card" key={t} data-reveal="" style={{ "--d": `${i * 0.08}s` }}>
                  <span className="ico sm" aria-hidden="true"><Icon name={ROLE_ICONS[i] || "user"} size={20} /></span>
                  <h3>{t}</h3><p>{c}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="branding" aria-labelledby="brand-title">
          <div className="wrap ident">
            <div data-reveal="">
              <p className="kicker">Your identity</p>
              <h2 id="brand-title">Your school, with your own identity.</h2>
              <p>Your logo, colours and report cards appear across your login screen, portals and printed documents, so Doravo Core looks and feels like your school.</p>
              <p>School groups get a dedicated workspace per campus, each with its own identity, running on one platform underneath.</p>
            </div>
            <div className="mock-stage" data-reveal="" style={{ "--d": ".15s" }}>
              <div className="mock" role="img" aria-label="Illustration of a school-branded login screen">
                <div className="row"><span className="mlogo" />Login · your school name</div>
                <div className="slot">Your logo and colours</div>
                <i style={{ width: "60%" }} /><i style={{ width: "80%" }} /><i style={{ width: "40%" }} />
                <span className="mbtn" />
                <div className="swatches" aria-hidden="true">
                  {BRAND_SWATCHES.map((c, i) => (<b key={c} style={{ "--c": c, "--i": i }} />))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="dark" id="security" aria-labelledby="sec-title">
          <Swoosh />
          <div className="wrap">
            <div className="sec-head" data-reveal="">
              <h2 id="sec-title">Built with control in mind.</h2>
              <p>What the platform does today to keep school and exam data under your control.</p>
            </div>
            <div className="cards">
              {TRUST.map(([t, c], i) => (
                <article className="card" key={t} data-reveal="" style={{ "--d": `${i * 0.1}s` }}>
                  <span className="ico sm gold" aria-hidden="true"><Icon name={TRUST_ICONS[i] || "shield"} size={20} /></span>
                  <h3>{t}</h3><p>{c}</p>
                </article>
              ))}
            </div>
            <p className="note" data-reveal="">We describe only capabilities the platform has today and do not list certifications we have not earned. Ask about hosting and data handling during your demo.</p>
          </div>
        </section>

        <section id="how-it-works" aria-labelledby="how-title">
          <div className="wrap">
            <div className="sec-head" data-reveal="">
              <h2 id="how-title">From first message to live school.</h2>
              <p>Getting started takes three steps.</p>
            </div>
            <ol className="how" data-reveal="">
              {HOW.map(([t, c], i) => (
                <li key={t} style={{ "--i": i }}>
                  <span className="how-ico" aria-hidden="true"><Icon name={HOW_ICONS[i] || "check"} size={22} /></span>
                  <h3>{t}</h3><p>{c}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="alt" id="faq" aria-labelledby="faq-title">
          <div className="wrap">
            <div className="sec-head center" data-reveal="">
              <h2 id="faq-title">Frequently asked questions.</h2>
              <p>Direct answers about Doravo Core.</p>
            </div>
            <div className="faq" data-reveal="">
              {FAQS.map(([q, a], i) => (
                <details key={q} open={i === 0}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section id="contact" aria-labelledby="cta-title">
          <div className="wrap">
            <div className="cta" data-reveal="">
              <Swoosh className="swoosh cta-swoosh" />
              <Particles className="particles" count={14} />
              <i className="cta-orb" aria-hidden="true" />
              <div className="cta-copy">
                <h2 id="cta-title">See Doravo Core running for <span className="gold">your school.</span></h2>
                <p>Book a walkthrough and we will show you assessments, attendance, fees and the portals your team will use. Or email <a href={`mailto:${SITE.email}?subject=Doravo%20Core%20demo%20request`}>{SITE.email}</a>.</p>
              </div>
              <a className="btn btn-gold" href={WA_URL} target="_blank" rel="noopener noreferrer"><span className="btn-ico"><WaIcon /></span> Request a demo on WhatsApp</a>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <div className="wrap">
          <div className="foot">
            <div>
              <img src="/assets/doravo-core-lockup.png" alt="Doravo Core" />
              <p>School management and e-examination software, built so each school keeps its own identity.</p>
            </div>
            <div className="foot-cols">
              <nav aria-label="Platform"><h2>Platform</h2><a href="#overview">Overview</a><a href="#proof">Proven in colleges</a><a href="#modules">Modules</a></nav>
              <nav aria-label="Company"><h2>Company</h2><a href="#security">Security</a><a href="#faq">FAQ</a><a href="#contact">Contact</a></nav>
              <div><h2>Contact</h2>
                <a href={WA_URL} target="_blank" rel="noopener noreferrer">WhatsApp {SITE.whatsappDisplay}</a>
                <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
                <SignIn>Sign In</SignIn>
              </div>
            </div>
          </div>
          <div className="legal"><span>&copy; 2026 Doravo. All rights reserved.</span><span>Moving Education Forward</span></div>
        </div>
      </footer>

      <a className="wa-float" href={WA_URL} target="_blank" rel="noopener noreferrer" aria-label="Request a demo on WhatsApp"><WaIcon /></a>
      <ChatAssistant />
    </div>
  );
}
