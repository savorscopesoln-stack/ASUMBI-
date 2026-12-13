/* =========================================================================
   PARENT PORTAL SESSION (update 90)
   A parent signs in on the normal sign-in page with their phone number + password (update 92, pages/Login.jsx;
   1234 until they choose their own in pages/parent/ParentPassword.jsx). The server answers with one
   session per school that has their children; they are kept here, apart from the staff / student login:
     localStorage "parent_sessions" = { active: "<tenant>", sessions: [{ token, tenant, school, parent, children }] }
   On /parent pages api.js sends the ACTIVE session's token (and never the staff token); elsewhere it is never
   sent. Signing out of the parent portal never touches the staff / student login on the same phone.
========================================================================= */
export const PARENT_KEY = "parent_sessions";

/* /parent and /parent/… — not /parents (the school's own Parents page). */
export const isParentPath = (pathname) => /^\/parent(\/|$)/.test(String(pathname || ""));

export function readParent() {
  try {
    const v = JSON.parse(localStorage.getItem(PARENT_KEY) || "null");
    if (v && Array.isArray(v.sessions)) return { active: v.active || (v.sessions[0] && v.sessions[0].tenant) || null, sessions: v.sessions };
  } catch { /* broken */ }
  return { active: null, sessions: [] };
}

const write = (v) => {
  try {
    if (!v.sessions.length) localStorage.removeItem(PARENT_KEY);
    else localStorage.setItem(PARENT_KEY, JSON.stringify(v));
  } catch { /* storage full or blocked */ }
};

/* After a successful sign-in: keep these schools (replacing older sign-ins to the same schools). */
export function saveParentSessions(sessions) {
  const cur = readParent();
  const fresh = (sessions || []).filter((s) => s && s.token && s.tenant);
  const keep = cur.sessions.filter((s) => !fresh.some((f) => f.tenant === s.tenant));
  const all = [...fresh, ...keep];
  write({ active: fresh[0] ? fresh[0].tenant : cur.active, sessions: all });
  return readParent();
}

export function activeParentSession() {
  const v = readParent();
  return v.sessions.find((s) => s.tenant === v.active) || v.sessions[0] || null;
}

export const parentToken = () => (activeParentSession() || {}).token || null;

export function setActiveSchool(tenant) {
  const v = readParent();
  if (v.sessions.some((s) => s.tenant === tenant)) write({ ...v, active: tenant });
}

/* Sign out of one school (default: the active one); returns what is left. */
export function signOutParent(tenant) {
  const v = readParent();
  const t = tenant || v.active;
  const sessions = v.sessions.filter((s) => s.tenant !== t);
  write({ active: sessions[0] ? sessions[0].tenant : null, sessions });
  return readParent();
}

export const signOutAllParent = () => write({ active: null, sessions: [] });

/* update 92: after a password change the server signs every other device out and returns a fresh token. */
export function updateParentToken(tenant, token) {
  const v = readParent();
  if (!token || !v.sessions.some((s) => s.tenant === tenant)) return;
  write({ ...v, sessions: v.sessions.map((s) => (s.tenant === tenant ? { ...s, token, mustChangePassword: false } : s)) });
}
