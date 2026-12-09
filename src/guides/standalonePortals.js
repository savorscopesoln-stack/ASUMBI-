/* =========================================================================
   PORTALS OUTSIDE THE SCHOOL MENU (update 50)
   Teacher Docs, the contributors' studio, Live Classes for the public and Doravo Finance have
   their own sign-in and no school sidebar. Their guides (guides/guidesPortals.js) run only on
   their own pages. Tiny on purpose: GuideHost (main bundle) uses it on every page.
========================================================================= */
export const STANDALONE_PORTALS = {
  docs: { label: "Teacher Docs", home: "/schemes", prefixes: ["/schemes"] },
  contribute: { label: "Doravo contributors", home: "/contribute", prefixes: ["/contribute"] },
  learn: { label: "Doravo Live Classes", home: "/learn", prefixes: ["/learn"] },
  finance: { label: "Doravo Finance", home: "/finance", prefixes: ["/finance"] },
};

export const isStandalonePortal = (portal) => !!portal && Object.prototype.hasOwnProperty.call(STANDALONE_PORTALS, portal);

/* which of these portals the page at `pathname` belongs to, or null */
export function standalonePortalFor(pathname) {
  const p = String(pathname || "").split(/[?#]/)[0].toLowerCase().replace(/\/+$/, "") || "/";
  for (const [key, v] of Object.entries(STANDALONE_PORTALS)) {
    if (v.prefixes.some((x) => p === x || p.startsWith(`${x}/`))) return key;
  }
  return null;
}
