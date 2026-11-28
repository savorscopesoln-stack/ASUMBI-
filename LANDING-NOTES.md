# Doravo Core landing v2.1: what is in this bundle

Unzip over your `frontend/` folder (paths are preserved). `npm run build` passes, including `check:ui`.

## Files
- `src/pages/Landing.jsx` (new design; now a thin page)
- `src/config/landingContent.js` (all copy, FAQ, proof, JSON-LD: single source of truth)
- `src/config/landingStyles.js` (landing CSS)
- `scripts/prerender-landing.mjs` + `package.json` (`postbuild`) : bakes the landing page, CSS, title and JSON-LD into `dist/index.html` so non-JS crawlers and AI engines see real content. It falls back safely and never fails a deploy.
- `index.html` (new title/description/OG/Twitter, `en_KE`, hand-written JSON-LD removed; the build injects the single block)
- `public/assets/og-image.png` (1200x630), `public/llms.txt`, `public/robots.txt`, `public/sitemap.xml` (lastmod 2026-11-28)

## Proof added
"Tried at Asumbi TTC, Eregi TTC and Kwale TTC, and it worked successfully": hero line, a Proof section, a FAQ answer, schema, llms.txt, OG image, meta description. I assumed all three are TTCs (teachers training colleges); correct names in `PROOF` in `landingContent.js` if not. Get each college's OK to be named publicly.

## robots.txt fix
The old file let GPTBot, ClaudeBot etc. crawl /admin, /login and the rest, because a named group overrides `*`. The private-path blocks are now repeated in the AI group, which also adds OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, Perplexity-User and Applebot-Extended.

## Still needs you (cannot be done in code)
1. **Google Business Profile**: create/claim "Doravo Core" (category: Software company), add the website, WhatsApp number and email, a service-area of Kenya, logo, 3+ photos. Verify it, then add its URL to `sameAs` in the Organization schema.
2. **Testimonials**: ask each college for a 1-2 sentence quote and permission to name them; then add them (with a person's name and role) to the proof section. Do not add figures like "X students" until you can back them.
3. **More pages** (one page ranks for limited terms): pricing, privacy policy, terms, and one per module (e-exams, fees, boarding). Privacy and terms need real legal text (Kenya Data Protection Act); have them reviewed before publishing, then add to sitemap.xml and llms.txt.
4. After deploy: submit the sitemap in Google Search Console and Bing Webmaster Tools, and test with the Rich Results Test and a social-card debugger.
5. `vercel.json` rewrites every route to index.html; the prerender guard script blanks the snapshot on non-"/" routes so /login never flashes the landing page.
