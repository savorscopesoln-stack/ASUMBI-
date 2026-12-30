export const LOGIN_ACCOUNTS = [
  { id: "student", label: "Student", hint: "Classes, results & assessments", icon: "student", tone: "blue" },
  { id: "teacher", label: "Teacher", hint: "Your classes & teaching tools", icon: "teacher", tone: "green" },
  { id: "parent", label: "Parent / guardian", hint: "Follow your child's progress", icon: "parent", tone: "rose" },
  { id: "admin", label: "Administrator", hint: "Manage your school", icon: "admin", tone: "purple" },
  { id: "staff", label: "School staff", hint: "Finance & other school accounts", icon: "staff", tone: "amber" },
  { id: "professional", label: "Professional Documents", hint: "School documents & teaching files", icon: "professional", tone: "teal" },
];

/* Each account type's own colour — the same tones the picker cards use for
   their icons — carried into that type's sign-in form so the username and
   password fields are coloured per account type: blue Student, green
   Teacher, rose Parent / guardian, purple Administrator, amber School
   staff, teal Professional Documents. A wrong form is obvious at a glance. */
export const LOGIN_ACCOUNT_TONES = {
  blue: { accent: "#2457a6" },
  green: { accent: "#23734a" },
  rose: { accent: "#a33b58" },
  purple: { accent: "#6545a3" },
  amber: { accent: "#8b5a12" },
  teal: { accent: "#14746e" },
};

export function loginAccountTheme(id) {
  const account = LOGIN_ACCOUNTS.find((a) => a.id === id) || null;
  const tone = (account && account.tone) || "blue";
  const accent = (LOGIN_ACCOUNT_TONES[tone] || LOGIN_ACCOUNT_TONES.blue).accent;
  return { account: account ? account.id : null, tone, accent };
}

const IDS = new Set(LOGIN_ACCOUNTS.map((a) => a.id));
export const LOGIN_ACCOUNT_KEY = "dv:login-account";
const loginStorage = () => { try { return typeof window !== "undefined" ? window.localStorage : typeof localStorage !== "undefined" ? localStorage : null; } catch { return null; } };

export const accountFromSearch = (search = "") => {
  const params = new URLSearchParams(search);
  const account = params.get("account");
  if (IDS.has(account)) return account;
  if (params.get("staff") === "1") return "staff"; // shared exam-device shortcut
  return null;
};

export const pickerRequested = (search = "") => new URLSearchParams(search).get("choose") === "1";

export function readLoginAccount(storage = loginStorage()) {
  try { const id = storage?.getItem(LOGIN_ACCOUNT_KEY); return IDS.has(id) ? id : null; } catch { return null; }
}

export function rememberLoginAccount(id, storage = loginStorage()) {
  if (!IDS.has(id)) return false;
  try { if (!storage) return false; storage.setItem(LOGIN_ACCOUNT_KEY, id); return true; } catch { return false; }
}

export function forgetLoginAccount(storage = loginStorage()) {
  try { if (storage) { storage.removeItem(LOGIN_ACCOUNT_KEY); return true; } } catch { /* blocked */ }
  return false;
}

// A direct link wins for this visit, as does the staff shortcut on a shared exam device.
// Only a picker selection writes the device preference; opening a link never changes it.
export function resolveLoginAccount(search = "", { storage = loginStorage(), examMode = false } = {}) {
  if (pickerRequested(search)) return null;
  const direct = accountFromSearch(search);
  if (direct) return direct;
  if (examMode) return "staff";
  return readLoginAccount(storage);
}

export function accountLoginPath(search, id) {
  const params = new URLSearchParams(search);
  for (const key of ["account", "staff", "choose", "expired"]) params.delete(key);
  if (IDS.has(id)) params.set("account", id); else params.set("choose", "1");
  return `/login?${params.toString()}`;
}

export const accountLabel = (id) => LOGIN_ACCOUNTS.find((a) => a.id === id)?.label || "School account";
const adminRoles = new Set(["admin", "module_admin", "sub_admin", "sub_admin_2"]);
const staffRoles = new Set(["teacher", "finance", "user", "staff", ...adminRoles]);

export function accountMatches(account, role) {
  const r = String(role || "").toLowerCase();
  if (!account) return true;
  if (account === "staff") return staffRoles.has(r);
  if (account === "student") return r === "student";
  if (account === "teacher") return r === "teacher";
  if (account === "parent") return r === "parent";
  if (account === "admin") return adminRoles.has(r);
  if (account === "professional") return r === "teacher" || adminRoles.has(r);
  return true;
}

export function explicitAccountMismatch(search, role) {
  const direct = accountFromSearch(search);
  return !!direct && !accountMatches(direct, role);
}

export function accountForRole(role) {
  const r = String(role || "").toLowerCase();
  if (r === "student" || r === "teacher" || r === "parent") return r;
  if (adminRoles.has(r)) return "admin";
  if (staffRoles.has(r)) return "staff";
  return "staff";
}

export function rememberedUsername(account, remembered) {
  if (account === "parent" || !remembered?.username) return "";
  return !remembered.role || accountMatches(account, remembered.role) ? remembered.username : "";
}

export function destinationForAccount(user, account, fallback = "/dashboard") {
  const role = String(user?.role || "").toLowerCase();
  if (account === "professional") {
    if (role === "teacher") return "/teacher/professional-documents";
    if (role === "admin" || (adminRoles.has(role) && (user.permissions || []).includes("Professional Documents"))) return "/professional-documents";
  }
  if (role === "student") return "/student";
  if (role === "teacher") return "/teacher";
  if (role === "admin") return "/dashboard";
  if (role === "finance") return "/finance";
  return fallback;
}
