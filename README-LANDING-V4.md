# Doravo Core: landing page v4 (SEO + AEO)

Unzip over your `frontend/` folder (paths are preserved), then `npm run build`.
The build now prerenders 11 public pages and writes sitemap.xml, llms.txt and llms-full.txt.

New pages: 9 module pages under `/features/...` and `/plans`.
Full details: `LANDING-NOTES.md`.

Note: `src/App.jsx`, `src/components/NavBar.jsx` and `src/components/AutoTableExport.jsx` are the full current files
(they also contain the earlier rounds' changes). The landing edits are: two new routes, and `/features/` + `/plans`
added to the NavBar and table-export skip lists.

Checks run: check:ui passed, build passed (11/11 pages rendered), ESLint clean on the new files
(LandingFx.jsx keeps 2 react-refresh warnings-as-errors that were there before), no console errors on
desktop (1440) or phone (390).
