import React, { useEffect, useMemo, useState } from "react";
import API from "../api";
import { useTheme } from "../context/ThemeContext";
import { Users as UsersIcon, Search, AlertTriangle, ShieldCheck, Presentation, GraduationCap, UserCog, Pencil, X, Save } from "lucide-react";
import { PAGES, ACCOUNT_TEMPLATES, templateByKey } from "../permissions";
import {
  Screen, PageHeader, Panel, Badge, Button, Skeleton, EmptyState, Tabs, MetricStrip, ThemeToggle, initials,
} from "../components/dashboard/DashboardKit";

const PAGE_SCOPED = new Set(["sub_admin", "sub_admin_2", "module_admin"]);
const ROLE_LABEL = {
  admin: "Admin", module_admin: "Module admin", sub_admin: "Sub admin", sub_admin_2: "Sub admin 2",
  teacher: "Teacher", student: "Student",
};
const ROLE_TONE = {
  admin: "danger", module_admin: "danger", sub_admin: "warning", sub_admin_2: "warning", teacher: "info", student: "success",
};

const FILTERS = [
  { key: "all", label: "All" },
  { key: "staff", label: "Admins & sub-admins", Icon: ShieldCheck },
  { key: "teacher", label: "Teachers", Icon: Presentation },
  { key: "student", label: "Students", Icon: GraduationCap },
];

export default function Users() {
  const { theme, toggleTheme } = useTheme();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [editUser, setEditUser] = useState(null);
  const [editTemplateKey, setEditTemplateKey] = useState("custom");
  const [editPages, setEditPages] = useState([]);
  const [saving, setSaving] = useState(false);
  const [actionMsg, setActionMsg] = useState(null);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await API.get("/users");
        setUsers(Array.isArray(res.data) ? res.data : []);
      } catch (err) {
        console.log(err);
        setError("Failed to load users");
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
  }, []);

  const inFilter = (u, f) =>
    f === "all" ? true : f === "staff" ? u.role !== "teacher" && u.role !== "student" : u.role === f;

  // FILTER USERS
  const filteredUsers = useMemo(() => {
    const q = search.toLowerCase();
    return users.filter((u) =>
      inFilter(u, filter) &&
      ((u.username || "").toLowerCase().includes(q) || (u.email || "").toLowerCase().includes(q))
    );
  }, [users, search, filter]);

  const counts = useMemo(() => {
    const c = {};
    FILTERS.forEach((f) => { c[f.key] = users.filter((u) => inFilter(u, f.key)).length; });
    return c;
  }, [users]);

  const editTemplate = templateByKey(editTemplateKey) || templateByKey("custom");
  const openEdit = (u) => {
    const tk = u.account_template && templateByKey(u.account_template) ? u.account_template : "custom";
    const t = templateByKey(tk);
    setEditUser(u);
    setEditTemplateKey(tk);
    const base = Array.isArray(u.permissions) && u.permissions.length ? u.permissions : t.suggestedPages;
    setEditPages(base.filter((pg) => t.allowedPages.includes(pg)));
    setActionMsg(null);
  };
  const applyEditTemplate = (key) => {
    const t = templateByKey(key);
    if (!t) return;
    setEditTemplateKey(key);
    setEditPages(t.suggestedPages.filter((pg) => t.allowedPages.includes(pg)));
  };
  const saveEdit = async () => {
    if (!editUser || saving) return;
    setSaving(true);
    try {
      const r = await API.put(`/staff-roles/users/${editUser.id}/access`, { template_key: editTemplateKey, pages: editPages });
      const updated = r.data?.user;
      setUsers((cur) => cur.map((x) => (x.id === editUser.id && updated ? { ...x, ...updated } : x)));
      setActionMsg({ tone: "success", text: `Page access updated for ${editUser.username}.` });
      setEditUser(null);
    } catch (e) {
      setActionMsg({ tone: "danger", text: e?.response?.data?.message || "Could not update page access." });
    } finally { setSaving(false); }
  };

  return (
    <Screen>
      <PageHeader
        title="Users"
        Icon={UsersIcon}
        desc="Every login account, its role and the pages it can open."
        actions={<ThemeToggle theme={theme} onToggle={toggleTheme} />}
      />

      {error && (
        <div className="dc-alert" role="alert"><AlertTriangle size={16} /><span>{error}</span></div>
      )}

      <MetricStrip
        loading={loading}
        items={[
          { label: "Accounts", value: counts.all || 0, Icon: UsersIcon, foot: "All roles" },
          { label: "Admins & sub-admins", value: counts.staff || 0, Icon: ShieldCheck, foot: `${users.filter((u) => PAGE_SCOPED.has(u.role)).length} page-scoped` },
          { label: "Teachers", value: counts.teacher || 0, Icon: Presentation, foot: "Teacher portal" },
          { label: "Students", value: counts.student || 0, Icon: GraduationCap, foot: "Student portal" },
        ]}
      />

      <Tabs value={filter} onChange={setFilter} tabs={FILTERS.map((f) => ({ ...f, count: loading ? undefined : counts[f.key] }))} />

      {actionMsg && (
        <div className="dc-alert" role="status" style={{ marginBottom: 16, color: actionMsg.tone === "success" ? "var(--success)" : "var(--destructive)" }}>
          <span>{actionMsg.text}</span>
        </div>
      )}

      {editUser && (
        <Panel title={`Page access — ${editUser.username}`} Icon={Pencil}
          desc="Pick a premade type (or Custom), then tick pages inside its limit. The server enforces the same limit."
          style={{ marginBottom: 20 }}
          actions={<Button size="sm" variant="ghost" Icon={X} onClick={() => setEditUser(null)} aria-label="Close">Close</Button>}>
          <div style={{ display: "grid", gap: 14 }}>
            <label className="dc-field" style={{ maxWidth: 360 }}>
              <span className="dc-field-label">Account type</span>
              <select className="dc-select" value={editTemplateKey} onChange={(e) => applyEditTemplate(e.target.value)}>
                {ACCOUNT_TEMPLATES.filter((t) => t.standalone && t.key !== "full_admin").map((t) => (
                  <option key={t.key} value={t.key}>{t.label}</option>
                ))}
              </select>
              <span className="dc-muted" style={{ fontSize: 12.5 }}>{editTemplate.desc}</span>
            </label>
            <fieldset style={{ border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", padding: 14, margin: 0 }}>
              <legend className="dc-field-label" style={{ padding: "0 6px" }}>Pages ({editPages.length} selected)</legend>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 8 }}>
                {PAGES.map((pg) => {
                  const allowed = editTemplate.key === "custom" ? true : editTemplate.allowedPages.includes(pg.key);
                  return (
                    <label key={pg.key} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, cursor: allowed ? "pointer" : "not-allowed", opacity: allowed ? 1 : 0.45 }}>
                      <input type="checkbox" checked={editPages.includes(pg.key)} disabled={!allowed}
                        onChange={() => setEditPages((cur) => (cur.includes(pg.key) ? cur.filter((x) => x !== pg.key) : [...cur, pg.key]))}
                        style={{ accentColor: "var(--primary)" }} />
                      {pg.label}
                      {editTemplate.suggestedPages.includes(pg.key) && <Badge>preset</Badge>}
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <Button variant="ghost" onClick={() => setEditUser(null)} disabled={saving}>Cancel</Button>
              <Button variant="primary" Icon={Save} onClick={saveEdit} loading={saving} disabled={saving || editPages.length === 0}>Save page access</Button>
            </div>
          </div>
        </Panel>
      )}

      <Panel
        title="Accounts"
        desc={loading ? "Loading…" : `${filteredUsers.length} of ${users.length} shown`}
        actions={
          <div className="dc-input-wrap" style={{ width: 280 }}>
            <Search size={15} />
            <input className="dc-input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search username or email" aria-label="Search users" />
          </div>
        }
      >
        {loading ? (
          <div style={{ display: "grid", gap: 10 }}>
            {[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} h={44} />)}
          </div>
        ) : filteredUsers.length === 0 ? (
          <EmptyState Icon={UserCog} title="No users found" hint={search ? "Try a different search." : undefined} />
        ) : (
          <div className="dc-table-wrap">
            <table className="dc-table" aria-label="User accounts">
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Role</th>
                  <th>Email</th>
                  <th>Page access</th>
                  <th style={{ textAlign: "right" }}>ID</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((user) => {
                  const perms = Array.isArray(user.permissions) ? user.permissions : [];
                  return (
                    <tr key={user.id}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <span aria-hidden="true" style={{ width: 30, height: 30, borderRadius: "50%", background: "var(--hover)", color: "var(--text-secondary)", display: "grid", placeItems: "center", fontSize: 11.5, fontWeight: 600, flexShrink: 0 }}>
                            {initials(user.username || "?")}
                          </span>
                          <span style={{ fontWeight: 500 }}>{user.username}</span>
                        </div>
                      </td>
                      <td><Badge tone={ROLE_TONE[user.role] || "success"}>{ROLE_LABEL[user.role] || user.role || "User"}</Badge></td>
                      <td className="dc-muted">{user.email || "—"}</td>
                      <td>
                        {/* Page-scoped tiers only — plain admins have full access */}
                        {PAGE_SCOPED.has(user.role) ? (
                          <div>
                            {user.account_template && templateByKey(user.account_template) && (
                              <div style={{ marginBottom: 4 }}><Badge tone="warning">{templateByKey(user.account_template).label}</Badge></div>
                            )}
                            {perms.length > 0 ? (
                              <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                                {perms.map((p) => <Badge key={p}>{p}</Badge>)}
                              </div>
                            ) : (
                              <Badge tone="danger">No pages granted</Badge>
                            )}
                            <div style={{ marginTop: 6 }}>
                              <Button size="sm" variant="ghost" Icon={Pencil} onClick={() => openEdit(user)}>Edit pages</Button>
                            </div>
                          </div>
                        ) : (
                          <span className="dc-muted">{user.role === "admin" ? "All pages" : "Own portal"}</span>
                        )}
                      </td>
                      <td className="dc-num dc-muted" style={{ textAlign: "right" }}>{user.id}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </Screen>
  );
}
