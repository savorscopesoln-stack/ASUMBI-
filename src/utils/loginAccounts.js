export const LOGIN_ACCOUNTS = [
  { id: "student", label: "Student", hint: "Classes, results & assessments", icon: "student", tone: "blue" },
  { id: "teacher", label: "Teacher", hint: "Your classes & teaching tools", icon: "teacher", tone: "green" },
  { id: "parent", label: "Parent / guardian", hint: "Follow your child's progress", icon: "parent", tone: "rose" },
  { id: "admin", label: "Administrator", hint: "Manage your school", icon: "admin", tone: "purple" },
  { id: "staff", label: "School staff", hint: "Finance & other school accounts", icon: "staff", tone: "amber" },
  { id: "professional", label: "Professional Documents", hint: "School documents & teaching files", icon: "professional", tone: "teal" },
];

const IDS = new Set(LOGIN_ACCOUNTS.map((a) => a.id));
export const accountFromSearch = (search = "") => {
  const params = new URLSearchParams(search);
  const account = params.get("account");
  if (IDS.has(account)) return account;
  if (params.get("staff") === "1") return "staff"; // shared exam-device shortcut
  return null;
};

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
