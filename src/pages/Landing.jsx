import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import ChatAssistant, { WaIcon } from "../components/ChatAssistant";
import { SITE, waLink } from "../config/site";
import Preview from "../components/LandingPreviews";
import { LANDING_CSS } from "../config/landingStyles";
import {
  SITE_URL, LOGO, OG_IMAGE, PROOF, PROOF_LINE, DEFINITION, FACTS, MODULES, SPOT_STEPS,
  ROLES, TRUST, HOW, FAQS, TITLE, DESC, buildJsonLd,
} from "../config/landingContent";

/* =========================================================
   LANDING (v2)
   Goals: a calmer, more corporate page; every claim maps to a real
   module; answer-first copy and complete structured data for SEO + AEO
   (search engines and AI answer engines such as Google AI Overviews,
   ChatGPT, Perplexity, Claude).
   Styles are injected once; § becomes .doravo-landing.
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

/* ---------------- page ---------------- */
export default function Landing() {
  const [view, setView] = useState("exam");
  useLayoutEffect(() => { injectStyles(); }, []);
  useEffect(() => { injectSEO(); }, []);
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
    <div className="doravo-landing">
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <div className="wrap nav">
          <a className="brand" href="#top" aria-label="Doravo Core home">
            <img src="/assets/doravo-icon.png" alt="" width="38" height="38" />
            <span>Doravo Core</span>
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
          <a className="brand" href="#top" onClick={closeMenu}><img src="/assets/doravo-icon.png" alt="" width="34" height="34" /><span>Doravo Core</span></a>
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
        <section className="hero" id="top" aria-labelledby="hero-title">
          <div className="hero-photo">
            <img
              src="/assets/hero-student.jpg" width="844" height="1256" fetchPriority="high" decoding="async"
              alt="A smiling student in a maroon school uniform working on a laptop in a classroom"
            />
          </div>
          <div className="wrap">
            <div className="hero-text">
              <h1 id="hero-title">School management software with online exams built in.</h1>
              <p className="lede">
                Smart, secure and scalable. Doravo Core connects students, teachers, attendance, fees,
                boarding operations and e-assessments in one platform, so your school stops juggling
                spreadsheets and paper.
              </p>
              <div className="hero-ctas">
                <a className="btn btn-wa" href={WA_URL} target="_blank" rel="noopener noreferrer"><WaIcon /> Request a demo on WhatsApp</a>
                <SignIn className="btn btn-line">Sign in to your school</SignIn>
              </div>
              <p className="hero-meta">Tried successfully at Asumbi, Eregi and Kwale TTC.</p>
              <p className="hero-meta">Prefer email? <a href={`mailto:${SITE.email}`}>{SITE.email}</a></p>
            </div>
          </div>
        </section>

        {/* Answer-first block: the passage AI answer engines and featured snippets lift. */}
        <section id="overview" aria-labelledby="answer-title">
          <div className="wrap answer">
            <div>
              <h2 id="answer-title">What is Doravo Core?</h2>
              <p className="def" id="answer-def">{DEFINITION}</p>
              <p>It replaces separate tools for records, exams, registers and fee books with one system that every role signs in to.</p>
            </div>
            <dl className="facts">
              {FACTS.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
            </dl>
          </div>
        </section>

        <section id="proof" aria-labelledby="proof-title">
          <div className="wrap proof">
            <div>
              <h2 id="proof-title">Tried in real colleges, and it worked.</h2>
              <p>{PROOF_LINE}</p>
            </div>
            <ul aria-label="Institutions where Doravo Core has been tried">
              {PROOF.map((n) => (<li key={n}>{n}<small>Tried successfully</small></li>))}
            </ul>
          </div>
        </section>

        <section className="alt" id="modules" aria-labelledby="mod-title">
          <div className="wrap">
            <div className="sec-head">
              <h2 id="mod-title">Every part of school life, in one system.</h2>
              <p>The modules your staff use each day, grouped by the work they do.</p>
            </div>
            <div className="mod-grid">
              {MODULES.map((m) => (
                <article className="mod" key={m.title}>
                  <h3>{m.title}</h3>
                  <p>{m.copy}</p>
                  <ul>{m.items.map((i) => <li key={i}>{i}</li>)}</ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="e-assessments" aria-labelledby="exam-title">
          <div className="wrap">
            <div className="sec-head">
              <h2 id="exam-title">Online exams, from setting to results.</h2>
              <p>Run timed e-exams without losing control of how they are sat or marked.</p>
            </div>
            <div className="spot">
              <ol className="steps" ref={stepsRef}>
                {SPOT_STEPS.map(([t, c], i) => (
                  <li key={t}><span className="n">{i + 1}</span><div><h3>{t}</h3><p>{c}</p></div></li>
                ))}
              </ol>
              <div>
                <div className="switch" role="tablist" aria-label="Assessment views">
                  <button type="button" role="tab" aria-selected={view === "exam"} onClick={() => setView("exam")}>Student view</button>
                  <button type="button" role="tab" aria-selected={view === "marking"} onClick={() => setView("marking")}>Marking view</button>
                </div>
                <Preview name={view} key={view} />
              </div>
            </div>
          </div>
        </section>

        <section className="alt" id="roles" aria-labelledby="roles-title">
          <div className="wrap">
            <div className="sec-head">
              <h2 id="roles-title">A portal for each person at your school.</h2>
              <p>The same platform, presented around what each role needs to do.</p>
            </div>
            <div className="cards">
              {ROLES.map(([t, c]) => (<article className="card" key={t}><h3>{t}</h3><p>{c}</p></article>))}
            </div>
          </div>
        </section>

        <section id="branding" aria-labelledby="brand-title">
          <div className="wrap ident">
            <div>
              <h2 id="brand-title">Your school, with your own identity.</h2>
              <p>Your logo, colours and report cards appear across your login screen, portals and printed documents, so Doravo Core looks and feels like your school.</p>
              <p>School groups get a dedicated workspace per campus, each with its own identity, running on one platform underneath.</p>
            </div>
            <div className="mock" role="img" aria-label="Illustration of a school-branded login screen">
              <div className="row"><img src="/assets/doravo-icon.png" alt="" style={{ height: 24 }} />Login · your school name</div>
              <div className="slot">Your logo and colours</div>
              <i style={{ width: "60%" }} /><i style={{ width: "80%" }} /><i style={{ width: "40%" }} />
            </div>
          </div>
        </section>

        <section className="alt" id="security" aria-labelledby="sec-title">
          <div className="wrap">
            <div className="sec-head">
              <h2 id="sec-title">Built with control in mind.</h2>
              <p>What the platform does today to keep school and exam data under your control.</p>
            </div>
            <div className="cards">
              {TRUST.map(([t, c]) => (<article className="card" key={t}><h3>{t}</h3><p>{c}</p></article>))}
            </div>
            <p className="note">We describe only capabilities the platform has today and do not list certifications we have not earned. Ask about hosting and data handling during your demo.</p>
          </div>
        </section>

        <section id="how-it-works" aria-labelledby="how-title">
          <div className="wrap">
            <div className="sec-head">
              <h2 id="how-title">From first message to live school.</h2>
              <p>Getting started takes three steps.</p>
            </div>
            <ol className="how">
              {HOW.map(([t, c]) => (<li key={t}><h3>{t}</h3><p>{c}</p></li>))}
            </ol>
          </div>
        </section>

        <section className="alt" id="faq" aria-labelledby="faq-title">
          <div className="wrap">
            <div className="sec-head">
              <h2 id="faq-title">Frequently asked questions.</h2>
              <p>Direct answers about Doravo Core.</p>
            </div>
            <div className="faq">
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
            <div className="cta">
              <div>
                <h2 id="cta-title">See Doravo Core running for your school.</h2>
                <p>Book a walkthrough and we will show you assessments, attendance, fees and the portals your team will use. Or email <a href={`mailto:${SITE.email}?subject=Doravo%20Core%20demo%20request`}>{SITE.email}</a>.</p>
              </div>
              <a className="btn btn-wa" href={WA_URL} target="_blank" rel="noopener noreferrer"><WaIcon /> Request a demo on WhatsApp</a>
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
