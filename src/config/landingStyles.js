// Landing page CSS. § is replaced by the page's root class.
export const LANDING_CSS = `
    @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Manrope:wght@400;500;600;700;800&display=swap');
    §{ --maroon:#7A1B36; --maroon-deep:#4A0E22; --ink:#161A26; --body:#2B3144; --muted:#4A5266; --paper:#F4F6F9; --line:rgba(22,26,38,.12); --brass:#8C6B2A; --ease:cubic-bezier(.16,1,.3,1);
      margin:0; background:#fff; color:var(--body); font:17px/1.65 'Manrope',sans-serif; -webkit-font-smoothing:antialiased; scroll-behavior:smooth; overflow-x:clip; }
    § *{ box-sizing:border-box; }
    § h1,§ h2,§ h3,§ h4{ font-family:'Fraunces',serif; font-weight:500; letter-spacing:-.01em; margin:0; color:var(--ink); }
    § p{ margin:0; } § ul,§ ol,§ dl,§ dd{ margin:0; padding:0; list-style:none; }
    § a{ color:inherit; } § img{ display:block; max-width:100%; }
    § :focus-visible{ outline:3px solid var(--maroon); outline-offset:3px; }
    § .wrap{ width:100%; max-width:1280px; margin:0 auto; padding:0 clamp(20px,4vw,64px); }
    § .skip{ position:absolute; left:-999px; top:8px; background:#fff; color:var(--ink); padding:10px 16px; border-radius:6px; z-index:100; }
    § .skip:focus{ left:8px; }

    /* header */
    § header.top{ position:sticky; top:0; z-index:50; background:rgba(255,255,255,.97); border-bottom:1px solid var(--line); }
    § .nav{ display:flex; align-items:center; justify-content:space-between; gap:16px; padding:14px 0; }
    § .brand{ display:flex; align-items:center; gap:10px; text-decoration:none; }
    § .brand img{ height:38px; width:auto; }
    § .brand span{ font:500 22px 'Fraunces',serif; color:var(--ink); }
    § .navlinks{ display:flex; gap:28px; }
    § .navlinks a{ text-decoration:none; font-size:15.5px; font-weight:600; padding:6px 0; border-bottom:2px solid transparent; }
    § .navlinks a:hover{ color:var(--maroon); border-color:var(--maroon); }
    § .nav-right{ display:flex; gap:10px; align-items:center; }
    § .btn{ display:inline-flex; align-items:center; justify-content:center; gap:9px; min-height:46px; padding:12px 22px; border-radius:8px; font-weight:700; font-size:16px; text-decoration:none; border:2px solid transparent; cursor:pointer; white-space:nowrap; transition:background .2s,transform .2s,border-color .2s; }
    § .btn:hover{ transform:translateY(-1px); }
    § .btn-maroon{ background:var(--maroon); color:#fff; border-color:var(--maroon); } § .btn-maroon:hover{ background:var(--maroon-deep); border-color:var(--maroon-deep); }
    § .btn-wa{ background:#25D366; color:#06260F; border-color:#25D366; } § .btn-wa:hover{ background:#1fbd5a; border-color:#1fbd5a; }
    § .btn-line{ color:#fff; border-color:rgba(255,255,255,.8); } § .btn-line:hover{ background:#fff; color:var(--maroon-deep); }
    § .btn svg{ width:19px; height:19px; flex:none; }
    @media (max-width:980px){ § .navlinks{ display:none; } }
    @media (max-width:560px){ § .nav-right .btn-wa{ display:none; } § .brand span{ font-size:19px; } }

    /* hero: photo bleeds in from the right and fades into maroon */
    § .hero{ position:relative; isolation:isolate; overflow:hidden; background:#4A0E22; color:#fff; min-height:clamp(560px,82vh,780px); display:flex; align-items:center; padding:clamp(56px,6vw,96px) 0; }
    § .hero-photo{ position:absolute; z-index:-1; top:0; right:0; bottom:0; width:min(58%,860px); }
    § .hero-photo img{ width:100%; height:100%; object-fit:cover; object-position:42% 18%; }
    § .hero-photo::after{ content:""; position:absolute; inset:0; background:linear-gradient(90deg,#4A0E22 0%,rgba(74,14,34,.88) 14%,rgba(74,14,34,.35) 42%,rgba(74,14,34,0) 70%), linear-gradient(0deg,rgba(74,14,34,.55),rgba(74,14,34,0) 28%); }
    § .hero-text{ position:relative; max-width:600px; }
    § .hero h1{ color:#fff; font-size:clamp(38px,4.3vw,64px); line-height:1.08; max-width:16ch; }
    § .hero .lede{ margin-top:20px; max-width:50ch; font-size:clamp(18px,1.3vw,21px); line-height:1.7; color:rgba(255,255,255,.93); }
    § .hero-ctas{ display:flex; gap:12px; flex-wrap:wrap; margin-top:30px; }
    § .hero-meta{ margin-top:20px; font-size:15.5px; line-height:1.6; color:rgba(255,255,255,.88); }
    § .hero-meta + .hero-meta{ margin-top:8px; }
    § .hero-meta a{ color:#fff; font-weight:700; }
    § .hero :focus-visible{ outline-color:#fff; }
    § .hero-text > *{ animation:dvRise .8s var(--ease) both; } § .hero-text > :nth-child(2){ animation-delay:.1s; } § .hero-text > :nth-child(3){ animation-delay:.2s; } § .hero-text > :nth-child(4){ animation-delay:.3s; }
    @keyframes dvRise{ from{ opacity:0; transform:translate3d(0,18px,0); } to{ opacity:1; transform:none; } }
    @media (max-width:900px){
      § .hero{ display:block; min-height:0; padding:0 0 44px; }
      § .hero-photo{ position:relative; z-index:0; width:100%; height:clamp(260px,68vw,400px); }
      § .hero-photo img{ object-position:50% 14%; }
      § .hero-photo::after{ background:linear-gradient(0deg,#4A0E22 0%,rgba(74,14,34,.75) 22%,rgba(74,14,34,0) 62%); }
      § .hero-text{ margin-top:-56px; max-width:none; }
      § .btn{ width:100%; } § .nav .btn{ width:auto; }
    }

    /* sections */
    § section{ padding:clamp(64px,6vw,96px) 0; }
    § .alt{ background:var(--paper); }
    § .sec-head{ max-width:780px; margin-bottom:clamp(32px,4vw,52px); }
    § .sec-head h2{ font-size:clamp(30px,3.2vw,46px); line-height:1.15; }
    § .sec-head h2::before{ content:""; display:block; width:34px; height:3px; background:var(--maroon); margin-bottom:16px; }
    § .sec-head p{ margin-top:14px; font-size:clamp(17px,1.2vw,19px); color:var(--muted); line-height:1.75; }

    /* answer block (AEO) */
    § .answer{ display:grid; grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr); gap:clamp(28px,4vw,64px); align-items:start; }
    § .answer h2{ font-size:clamp(28px,2.8vw,40px); line-height:1.2; }
    § .answer .def{ margin-top:16px; font-size:19px; line-height:1.75; color:var(--ink); }
    § .answer .def + p{ margin-top:12px; color:var(--muted); }
    § .facts{ border:1px solid var(--line); border-radius:10px; overflow:hidden; background:#fff; }
    § .facts div{ display:grid; grid-template-columns:140px 1fr; gap:14px; padding:14px 20px; border-top:1px solid var(--line); font-size:15.5px; }
    § .facts div:first-child{ border-top:none; }
    § .facts dt{ font-weight:700; color:var(--ink); } § .facts dd{ color:var(--muted); }
    @media (max-width:860px){ § .answer{ grid-template-columns:minmax(0,1fr); } § .facts div{ grid-template-columns:1fr; gap:2px; } }

    /* modules */
    § .mod-grid{ display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:22px; }
    § .mod{ background:#fff; border:1px solid var(--line); border-radius:10px; padding:clamp(24px,2.4vw,34px); }
    § .mod h3{ font-size:24px; margin-bottom:6px; }
    § .mod > p{ color:var(--muted); font-size:16px; margin-bottom:18px; }
    § .mod ul{ display:flex; flex-wrap:wrap; gap:8px; }
    § .mod li{ padding:6px 12px; border:1px solid var(--line); border-radius:999px; font-size:14.5px; font-weight:600; color:var(--ink); background:var(--paper); }
    @media (max-width:760px){ § .mod-grid{ grid-template-columns:minmax(0,1fr); } }

    /* e-assessment */
    § .spot{ display:grid; grid-template-columns:minmax(0,.95fr) minmax(0,1.05fr); gap:clamp(32px,4.5vw,72px); align-items:start; }
    § .steps li{ display:flex; gap:16px; padding:20px 0; border-top:1px solid var(--line); } § .steps li:first-child{ border-top:none; padding-top:0; }
    § .steps .n{ flex:none; width:36px; height:36px; border-radius:50%; border:1.5px solid var(--brass); color:var(--brass); font-weight:800; display:flex; align-items:center; justify-content:center; }
    § .steps h3{ font-size:19px; margin-bottom:2px; } § .steps p{ color:var(--muted); font-size:16px; }
    § .switch{ display:inline-flex; border:1px solid var(--line); border-radius:999px; padding:3px; margin-bottom:16px; background:var(--paper); }
    § .switch button{ border:0; background:none; padding:8px 18px; border-radius:999px; font:700 13.5px 'Manrope',sans-serif; cursor:pointer; color:var(--ink); }
    § .switch button[aria-selected="true"]{ background:var(--maroon); color:#fff; }
    @media (max-width:860px){ § .spot{ grid-template-columns:minmax(0,1fr); } }

    /* roles + trust */
    § .cards{ display:grid; grid-template-columns:repeat(auto-fit,minmax(230px,1fr)); gap:20px; }
    § .card{ background:#fff; border:1px solid var(--line); border-radius:10px; padding:26px; }
    § .card h3{ font-size:20px; margin-bottom:6px; } § .card p{ color:var(--muted); font-size:16px; line-height:1.7; }
    § .note{ margin-top:22px; font-size:15px; color:var(--muted); max-width:70ch; }

    /* proof */
    § .proof{ display:grid; grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr); gap:clamp(28px,4vw,64px); align-items:center; }
    § .proof h2{ font-size:clamp(28px,3vw,42px); line-height:1.2; } § .proof p{ margin-top:14px; color:var(--muted); font-size:17.5px; line-height:1.8; }
    § .proof ul{ display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:14px; }
    § .proof li{ background:#fff; border:1px solid var(--line); border-radius:10px; padding:22px 18px; text-align:center; font:500 20px/1.3 'Fraunces',serif; color:var(--ink); }
    § .proof li small{ display:block; margin-top:6px; font:600 13.5px 'Manrope',sans-serif; color:var(--brass); }
    @media (max-width:860px){ § .proof{ grid-template-columns:minmax(0,1fr); } § .proof ul{ grid-template-columns:minmax(0,1fr); } }

    /* identity */
    § .ident{ display:grid; grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr); gap:clamp(32px,5vw,80px); align-items:center; }
    § .ident h2{ font-size:clamp(30px,3.2vw,46px); line-height:1.15; } § .ident p{ margin-top:14px; color:var(--muted); font-size:17.5px; line-height:1.8; }
    § .mock{ background:#fff; border:1px solid var(--line); border-radius:10px; padding:clamp(22px,2.5vw,36px); box-shadow:0 30px 60px -38px rgba(22,26,38,.45); }
    § .mock .row{ display:flex; align-items:center; gap:10px; margin-bottom:18px; font-size:13px; color:var(--muted); }
    § .mock .slot{ height:64px; border:1px dashed var(--line); border-radius:6px; background:repeating-linear-gradient(135deg,#EEF1F5,#EEF1F5 8px,#F8F9FB 8px,#F8F9FB 16px); display:flex; align-items:center; justify-content:center; font-size:13px; color:var(--muted); margin-bottom:16px; }
    § .mock i{ display:block; height:9px; border-radius:2px; background:#E4E8EF; margin-bottom:9px; }
    @media (max-width:860px){ § .ident{ grid-template-columns:minmax(0,1fr); } }

    /* how + faq */
    § .how{ counter-reset:s; display:grid; grid-template-columns:repeat(3,1fr); gap:20px; }
    § .how li{ background:#fff; border:1px solid var(--line); border-radius:10px; padding:28px; counter-increment:s; }
    § .how li::before{ content:counter(s); display:flex; align-items:center; justify-content:center; width:36px; height:36px; border-radius:50%; border:1.5px solid var(--brass); color:var(--brass); font-weight:800; margin-bottom:14px; }
    § .how h3{ font-size:20px; margin-bottom:6px; } § .how p{ color:var(--muted); font-size:16px; }
    @media (max-width:800px){ § .how{ grid-template-columns:1fr; } }
    § .faq{ max-width:860px; margin:0 auto; }
    § .faq details{ border-bottom:1px solid var(--line); }
    § .faq summary{ list-style:none; cursor:pointer; display:flex; justify-content:space-between; align-items:center; gap:16px; padding:20px 0; font:500 21px/1.45 'Fraunces',serif; color:var(--ink); }
    § .faq summary::-webkit-details-marker{ display:none; }
    § .faq summary::after{ content:"+"; font:400 26px 'Manrope',sans-serif; color:var(--maroon); transition:transform .25s; }
    § .faq details[open] summary::after{ transform:rotate(45deg); }
    § .faq details p{ padding:0 0 20px; font-size:17px; line-height:1.8; color:var(--muted); max-width:70ch; }

    /* cta + footer */
    § .cta{ background:linear-gradient(120deg,#7A1B36,#4A0E22); color:#fff; border-radius:12px; padding:clamp(32px,4.5vw,64px); display:flex; justify-content:space-between; align-items:center; gap:28px; flex-wrap:wrap; }
    § .cta h2{ color:#fff; font-size:clamp(28px,3vw,42px); max-width:22ch; } § .cta p{ margin-top:10px; color:#F3EAEE; max-width:44ch; }
    § .cta a:not(.btn){ color:#fff; font-weight:700; }
    § footer{ background:var(--paper); border-top:1px solid var(--line); padding:48px 0 32px; }
    § .foot{ display:flex; justify-content:space-between; gap:40px; flex-wrap:wrap; }
    § .foot img{ height:44px; margin-bottom:14px; } § .foot p{ font-size:15px; color:var(--muted); max-width:34ch; }
    § .foot-cols{ display:flex; gap:56px; flex-wrap:wrap; }
    § .foot h2{ font:700 13px 'Manrope',sans-serif; letter-spacing:.06em; text-transform:uppercase; color:var(--muted); margin-bottom:12px; }
    § .foot-cols a{ display:block; text-decoration:none; font-size:15px; color:var(--muted); margin-bottom:9px; } § .foot-cols a:hover{ color:var(--maroon); text-decoration:underline; }
    § .legal{ margin-top:36px; padding-top:20px; border-top:1px solid var(--line); display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; font-size:14px; color:var(--muted); }
    § .wa-float{ position:fixed; left:16px; bottom:16px; z-index:60; width:54px; height:54px; border-radius:50%; background:#25D366; color:#06260F; display:flex; align-items:center; justify-content:center; box-shadow:0 10px 26px rgba(37,211,102,.5); }
    § .wa-float svg{ width:28px; height:28px; }
    /* chat assistant (existing component classes) */
    § .dv-chat-fab{ position:fixed; right:16px; bottom:16px; z-index:60; width:54px; height:54px; border-radius:50%; border:0; cursor:pointer; background:var(--maroon); color:#fff; font-size:26px; box-shadow:0 10px 26px rgba(122,27,54,.45); }
    § .dv-chat{ position:fixed; right:16px; bottom:82px; z-index:61; width:min(370px,calc(100vw - 32px)); height:min(520px,calc(100vh - 120px)); display:flex; flex-direction:column; background:#fff; border:1px solid var(--line); border-radius:12px; overflow:hidden; box-shadow:0 26px 60px -20px rgba(42,10,21,.45); }
    § .dv-chat-head{ display:flex; justify-content:space-between; align-items:center; padding:14px 16px; background:var(--maroon); color:#fff; font-family:'Fraunces',serif; }
    § .dv-chat-head button{ background:none; border:0; color:#fff; font-size:24px; cursor:pointer; }
    § .dv-chat-body{ flex:1; overflow-y:auto; padding:14px; display:flex; flex-direction:column; gap:10px; background:var(--paper); }
    § .dv-msg{ max-width:86%; padding:10px 13px; border-radius:10px; font-size:14px; line-height:1.5; }
    § .dv-msg.bot{ background:#fff; border:1px solid var(--line); align-self:flex-start; } § .dv-msg.me{ background:var(--maroon); color:#fff; align-self:flex-end; }
    § .dv-chips{ display:flex; flex-wrap:wrap; gap:8px; } § .dv-chips button{ background:#fff; border:1px solid var(--maroon); color:var(--maroon); border-radius:999px; padding:6px 12px; font-size:12.5px; font-weight:600; cursor:pointer; }
    § .dv-chat-wa{ display:flex; align-items:center; justify-content:center; gap:8px; padding:11px; background:#25D366; color:#06260F; font-weight:700; font-size:13.5px; text-decoration:none; }
    § .dv-chat-input{ display:flex; gap:8px; padding:10px; border-top:1px solid var(--line); } § .dv-chat-input input{ flex:1; padding:10px 12px; border:1px solid var(--line); border-radius:6px; font:inherit; font-size:14px; }
    § .dv-chat-input button{ padding:0 16px; border:0; border-radius:6px; background:var(--maroon); color:#fff; font-weight:600; cursor:pointer; }

    /* hamburger + full-screen menu (opaque page with Close, per UI_RULES) */
    § .burger{ display:none; align-items:center; justify-content:center; gap:8px; width:46px; height:46px; padding:0; background:#fff; color:var(--ink); border:1.5px solid rgba(22,26,38,.3); border-radius:8px; cursor:pointer; }
    § .burger:hover{ border-color:var(--maroon); color:var(--maroon); }
    § .burger svg{ width:22px; height:22px; }
    @media (max-width:980px){ § .burger{ display:inline-flex; } }
    § .mnav{ position:fixed; inset:0; z-index:80; background:#fff; display:flex; flex-direction:column; opacity:0; visibility:hidden; transform:translateY(-10px); transition:opacity .22s var(--ease), transform .22s var(--ease), visibility 0s .22s; padding-top:env(safe-area-inset-top); }
    § .mnav.open{ opacity:1; visibility:visible; transform:none; transition:opacity .22s var(--ease), transform .22s var(--ease); }
    § .mnav-head{ display:flex; align-items:center; justify-content:space-between; padding:12px clamp(18px,4vw,28px); border-bottom:1px solid var(--line); }
    § .mnav-close{ display:inline-flex; align-items:center; gap:8px; min-height:46px; padding:0 16px; background:#fff; color:var(--ink); border:1.5px solid rgba(22,26,38,.3); border-radius:8px; font:700 15px 'Manrope',sans-serif; cursor:pointer; }
    § .mnav-close svg{ width:20px; height:20px; }
    § .mnav-body{ flex:1; overflow-y:auto; overscroll-behavior:contain; padding:6px clamp(18px,4vw,28px) 24px; }
    § .mnav-body h2{ font:700 12.5px 'Manrope',sans-serif; letter-spacing:.1em; text-transform:uppercase; color:var(--muted); margin:22px 0 4px; }
    § .mnav-body a{ display:flex; align-items:center; justify-content:space-between; min-height:54px; padding:12px 2px; font:500 21px 'Fraunces',serif; color:var(--ink); text-decoration:none; border-bottom:1px solid var(--line); }
    § .mnav-body a::after{ content:"\\203A"; color:var(--maroon); font:400 26px 'Manrope',sans-serif; }
    § .mnav-foot{ display:flex; flex-direction:column; gap:10px; padding:16px clamp(18px,4vw,28px) calc(18px + env(safe-area-inset-bottom)); border-top:1px solid var(--line); background:var(--paper); }
    § .mnav-foot .btn{ width:100%; }
    § .mnav-foot small{ text-align:center; color:var(--muted); font-size:14px; }

    /* mobile polish */
    § .hero-grid > *, § .answer > *, § .spot > *, § .ident > *, § .proof > *{ min-width:0; }
    § .hero-visual, § .spot > div{ max-width:100%; overflow-x:clip; }
    @media (max-width:980px){ § .nav-right .btn-wa{ display:none; } }
    @media (max-width:560px){
      § { font-size:16px; }
      § .wrap{ padding:0 18px; }
      § .nav{ padding:10px 0; gap:10px; } § .brand img{ height:34px; } § .brand span{ font-size:19px; }
      § .nav-right .btn-maroon{ min-height:46px; padding:10px 16px; font-size:15px; }
      § .hero h1{ font-size:clamp(32px,9.4vw,40px); }
      § .hero .lede{ font-size:17px; } § .hero-ctas{ flex-direction:column; }
      § section{ padding:52px 0; } § .sec-head{ margin-bottom:28px; } § .sec-head p{ font-size:16.5px; }
      § .answer .def{ font-size:17.5px; } § .facts div{ padding:12px 16px; }
      § .mod, § .card, § .how li{ padding:22px 18px; } § .mod h3{ font-size:22px; } § .mod li{ font-size:14px; padding:7px 12px; }
      § .steps li{ gap:12px; } § .steps h3{ font-size:18px; }
      § .switch{ display:flex; width:100%; } § .switch button{ flex:1; min-height:44px; }
      § .faq summary{ font-size:18px; padding:16px 0; min-height:56px; } § .faq details p{ font-size:16.5px; }
      § .cta{ padding:28px 20px; } § .cta .btn{ width:100%; }
      § .foot-cols{ flex-direction:column; gap:26px; } § .foot-cols a{ padding:4px 0; }
      § .legal{ flex-direction:column; }
      § footer{ padding-bottom:96px; }
      § .wa-float{ left:12px; bottom:calc(12px + env(safe-area-inset-bottom)); width:50px; height:50px; }
      § .dv-chat-fab{ right:12px; bottom:calc(12px + env(safe-area-inset-bottom)); width:50px; height:50px; }
      § .dv-chat{ right:10px; bottom:calc(74px + env(safe-area-inset-bottom)); width:calc(100vw - 20px); height:min(520px,calc(100dvh - 110px)); }
    }
    @media (hover:none){ § .btn:hover{ transform:none; } }
    @media (min-width:1700px){ § { font-size:19px; } § .wrap{ max-width:1560px; } }
    @media (prefers-reduced-motion:reduce){ § *{ animation:none !important; transition:none !important; } }
  `.replace(/§/g, ".doravo-landing");
