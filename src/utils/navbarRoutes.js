/* Pages that show no NavBar (public / signed-out pages, shared report and transcript links, the
   exam-taking page, sign-in steps). Used by components/NavBar.jsx and components/GuideHost.jsx. */
const HIDDEN_EXACT = new Set(["/", "/login", "/contribute", "/learn", "/schemes", "/register", "/unauthorized", "/report-download", "/force-password-change", "/complete-profile"]);
const HIDDEN_PREFIX = ["/learn/", "/schemes/", "/features/", "/plans", "/take-assessment", "/r/", "/t/", "/g/", "/verify/", "/f/"];

// update 90: the parent portal (/parent, /parent/…) has its own header; /parents is the school's own page
export const isHiddenRoute = (path) => HIDDEN_EXACT.has(path) || HIDDEN_PREFIX.some((p) => path.startsWith(p)) || /^\/parent(\/|$)/.test(path);
