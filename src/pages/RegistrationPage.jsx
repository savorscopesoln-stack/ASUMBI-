import React, { useState, useEffect } from "react";
import API from "../api";
import { PAGES, ACCOUNT_TEMPLATES, templateByKey } from "../permissions";
import {
  UserPlus, GraduationCap, Presentation, ShieldCheck, PenLine, Upload, Camera, FileSpreadsheet,
  Utensils, DoorOpen, CalendarClock, HeartPulse, MessagesSquare, Siren, Calculator, Package, BellRing, ClipboardList, BedDouble, Video, BookOpen,
  CheckCircle2, AlertTriangle, Copy, X, Info,
} from "lucide-react";
import { Screen, PageHeader, Panel, Tabs, Button, Badge } from "../components/dashboard/DashboardKit";
import StudentAdmissionPanel from "../components/admissions/StudentAdmissionPanel";

const TYPE_TABS = [
  { key: "student", label: "Student", Icon: GraduationCap },
  { key: "teacher", label: "Teacher", Icon: Presentation },
  { key: "account", label: "Admin / sub-admin", Icon: ShieldCheck },
];

const ROLE_HELP = {
  sub_admin: "Can open only the pages ticked below.",
  sub_admin_2: "Can open only the pages ticked below.",
  module_admin: "Has every admin privilege (user management, records, approvals) but can only navigate to the pages ticked below.",
  admin: "Full access to every page.",
};

const isPageScopedRole = (r) => r === "sub_admin" || r === "sub_admin_2" || r === "module_admin";

const TEMPLATE_ICONS = {
  full_admin: ShieldCheck, custom: UserPlus, kitchen: Utensils, gate: DoorOpen,
  tod_office: CalendarClock, tod: Siren, nurse: HeartPulse, counselling: MessagesSquare,
  accountant: Calculator, librarian: BookOpen, storekeeper: Package, receptionist: BellRing,
  exam_officer: ClipboardList, timetabler: CalendarClock, boarding_master: BedDouble, broadcaster: Video,
};

/* ================= REGISTRATION PAGE ================= */
export default function RegistrationPage() {
  const [type, setType] = useState("student");
  const [mode, setMode] = useState("manual"); // manual | upload
  const [loading, setLoading] = useState(false);
  // { tone: "success" | "danger" | "warning", title, rows?: [label, value][], note? }
  const [message, setMessage] = useState(null);
  const [file, setFile] = useState(null);
  const [copied, setCopied] = useState(false);
  // Staff-account builder: premade template + either a new login or a role held on a teacher login.
  const [accountMode, setAccountMode] = useState("login"); // login | teacher-role
  const [templateKey, setTemplateKey] = useState("nurse");
  const [teachers, setTeachers] = useState([]);
  const [teacherId, setTeacherId] = useState("");
  const [roleStart, setRoleStart] = useState("");
  const [roleEnd, setRoleEnd] = useState("");
  const [assignedRoles, setAssignedRoles] = useState([]);

  // Profile photo — required for manual student/teacher registration
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);

  const handlePhotoChange = (e) => {
    const f = e.target.files[0] || null;
    setPhoto(f);
    setPhotoPreview(f ? URL.createObjectURL(f) : null);
  };

  useEffect(() => {
    // Revoke the object URL when it's replaced/unmounted to avoid leaks
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  useEffect(() => {
    if (type !== "account") return undefined;
    let alive = true;
    API.get("/staff-roles/teachers").then((r) => { if (alive) setTeachers(r.data?.teachers || []); }).catch(() => { if (alive) setTeachers([]); });
    API.get("/staff-roles/teacher-roles").then((r) => { if (alive) setAssignedRoles(r.data?.roles || []); }).catch(() => { if (alive) setAssignedRoles([]); });
    return () => { alive = false; };
  }, [type]);

  const [form, setForm] = useState({
    name: "",
    admissionNo: "",
    studentClass: "",
    gender: "",
    yearOfStudy: "",
    subject: "",
    phone: "",
    staffId: "",
    username: "",
    role: "sub_admin",
    permissions: [],
    email: "",
  });

  /* ================= HANDLERS ================= */
  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const togglePermission = (key) => {
    setForm((f) => ({
      ...f,
      permissions: f.permissions.includes(key)
        ? f.permissions.filter((p) => p !== key)
        : [...f.permissions, key],
    }));
  };

  const template = templateByKey(templateKey) || templateByKey("custom");
  const applyTemplate = (key) => {
    const t = templateByKey(key);
    if (!t) return;
    setTemplateKey(key);
    setForm((f) => ({ ...f, role: t.defaultRole, permissions: [...t.suggestedPages] }));
  };
  const loadAssignedRoles = async () => {
    try { const r = await API.get("/staff-roles/teacher-roles"); setAssignedRoles(r.data?.roles || []); } catch { /* list stays as-is */ }
  };
  const removeTeacherRole = async (id) => {
    try {
      await API.delete(`/staff-roles/teacher-roles/${id}`);
      setMessage({ tone: "success", title: "Teacher role removed." });
      loadAssignedRoles();
    } catch (e) {
      setMessage({ tone: "danger", title: e?.response?.data?.message || "Could not remove the role." });
    }
  };

  const handleFileChange = (e) => {
    setFile(e.target.files[0] || null);
  };

  const resetForm = () => {
    setForm({
      name: "",
      admissionNo: "",
      studentClass: "",
      gender: "",
      yearOfStudy: "",
      subject: "",
      phone: "",
      staffId: "",
      username: "",
      role: "sub_admin",
      permissions: [],
      email: "",
    });
    setPhoto(null);
    setPhotoPreview(null);
  };

  const switchType = (t) => {
    setType(t);
    if (t === "account") setMode("manual");
  };

  /* ================= VALIDATION ================= */
  const isValid = () => {
    if (type === "account") {
      if (accountMode === "teacher-role") {
        return !!teacherId && form.permissions.length > 0;
      }
      if (!form.username || !form.role) return false;
      // Admins get full access automatically; any page-scoped tier
      // (either sub-admin, or module_admin) needs at least one page.
      if (template.key !== "full_admin" && isPageScopedRole(form.role) && form.permissions.length === 0) return false;
      return true;
    }

    if (!form.name) return false;

    // A profile photo is required for both student and teacher
    // registration — the account can't be created without one.
    if (!photo) return false;

    if (type === "student") {
      return (
        form.admissionNo &&
        form.studentClass &&
        form.gender &&
        form.yearOfStudy
      );
    }

    if (type === "teacher") {
      return form.subject && form.phone && form.staffId;
    }

    return false;
  };

  /* ================= SUBMIT ================= */
  const submit = async (e) => {
    e?.preventDefault();
    if (!isValid()) {
      setMessage({ tone: "warning", title: "Fill in all required fields." });
      return;
    }

    try {
      setLoading(true);
      setMessage(null);
      setCopied(false);

      if (type === "student") {
        const fd = new FormData();
        fd.append("name", form.name);
        fd.append("admissionNo", form.admissionNo);
        fd.append("studentClass", form.studentClass);
        fd.append("gender", form.gender);
        fd.append("yearOfStudy", form.yearOfStudy);
        fd.append("photo", photo);

        const res = await API.post("/register/student", fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });

        const { username, password } = res.data.credentials;
        setMessage({
          tone: "success",
          title: `${form.name} registered as a student`,
          rows: [["Username", username], ["Temporary password", password]],
          note: "They must change the password on first login.",
        });
      }

      if (type === "teacher") {
        const fd = new FormData();
        fd.append("name", form.name);
        fd.append("subject", form.subject);
        fd.append("phone", form.phone);
        fd.append("staffId", form.staffId);
        fd.append("photo", photo);

        const res = await API.post("/register/teacher", fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });

        const { username, password } = res.data.credentials;
        setMessage({
          tone: "success",
          title: `${form.name} registered as a teacher`,
          rows: [["Username", username], ["Temporary password", password]],
          note: "They must change the password on first login.",
        });
      }

      if (type === "account" && accountMode === "teacher-role") {
        const teacher = teachers.find((t) => String(t.id) === String(teacherId));
        const res = await API.post("/staff-roles/teacher-roles", {
          teacher_id: Number(teacherId),
          template_key: template.key,
          pages: form.permissions,
          starts_on: roleStart || null,
          ends_on: roleEnd || null,
        });
        setMessage({
          tone: "success",
          title: `${template.label} added to ${teacher?.name || "the teacher"}`,
          rows: [
            ["Teacher", teacher?.name || String(teacherId)],
            ["Added role", template.label],
            ["Pages", ((res.data?.role?.pages || form.permissions).join(", ")) || "none"],
          ],
          note: "No new login: they keep signing in as a teacher and the new section appears in their teacher portal when it refreshes (a fresh sign-in also picks it up).",
        });
        loadAssignedRoles();
      } else if (type === "account") {
        const isPageScoped = isPageScopedRole(form.role);

        const res = await API.post("/register/user", {
          username: form.username,
          role: form.role,
          email: form.email,
          permissions: isPageScoped ? form.permissions : [],
          account_template: template.key,
        });

        const { username, password, role, permissions } = res.data.credentials;
        const rows = [["Account type", template.label], ["Role", role], ["Username", username], ["Temporary password", password]];
        if (isPageScopedRole(role)) rows.push(["Pages granted", (permissions || []).join(", ") || "none"]);
        setMessage({
          tone: "success",
          title: "Account created",
          rows,
          note: "Share the password with them directly. They must change it on first login. Page access can be changed later in Users.",
        });
      }

      resetForm();

    } catch (err) {
      console.error(err);
      setMessage({ tone: "danger", title: err.response?.data?.message || "Registration failed" });
    } finally {
      setLoading(false);
    }
  };

  /* ================= UPLOAD ================= */
  const uploadFile = async () => {
    if (!file) {
      setMessage({ tone: "warning", title: "Choose a file first." });
      return;
    }

    try {
      setLoading(true);
      setMessage(null);

      const formData = new FormData();
      formData.append("file", file);
      formData.append("type", type + "s"); // students / teachers

      const res = await API.post("/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setMessage({ tone: "success", title: `Uploaded ${res.data.inserted} ${type}s` });
      setFile(null);

    } catch (err) {
      console.error(err);
      setMessage({ tone: "danger", title: "Upload failed" });
    } finally {
      setLoading(false);
    }
  };

  const copyCredentials = async () => {
    if (!message?.rows) return;
    try {
      await navigator.clipboard.writeText(message.rows.map(([k, v]) => `${k}: ${v}`).join("\n"));
      setCopied(true);
    } catch { /* clipboard blocked */ }
  };

  const field = (name, label, props = {}) => (
    <label className="dc-field">
      <span className="dc-field-label">{label}</span>
      <input className="dc-input" name={name} value={form[name]} onChange={handleChange} {...props} />
    </label>
  );

  const ToneIcon = message?.tone === "success" ? CheckCircle2 : AlertTriangle;
  const toneColor = message?.tone === "success" ? "var(--success)" : message?.tone === "danger" ? "var(--destructive)" : "var(--warning)";

  return (
    <Screen>
      <PageHeader
        title="Registration"
        Icon={UserPlus}
        desc="Create student, teacher and staff accounts, one at a time or from a spreadsheet."
      />

      <Tabs value={type} onChange={switchType} tabs={TYPE_TABS} />

      {message && (
        <div className="dc-panel dc-rise" role={message.tone === "success" ? "status" : "alert"} style={{ padding: 16, marginBottom: 20, background: `var(--${message.tone === "danger" ? "destructive" : message.tone}-tint)`, borderColor: "transparent" }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
            <ToneIcon size={18} color={toneColor} style={{ flexShrink: 0, marginTop: 1 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600 }}>{message.title}</div>
              {message.rows && (
                <dl style={{ display: "grid", gridTemplateColumns: "max-content 1fr", gap: "4px 16px", margin: "10px 0 0", fontSize: 13.5 }}>
                  {message.rows.map(([k, v]) => (
                    <React.Fragment key={k}>
                      <dt className="dc-muted">{k}</dt>
                      <dd className="dc-num" style={{ margin: 0, fontWeight: 500, wordBreak: "break-all" }}>{v}</dd>
                    </React.Fragment>
                  ))}
                </dl>
              )}
              {message.note && <div className="dc-muted" style={{ fontSize: 12.5, marginTop: 8 }}>{message.note}</div>}
            </div>
            <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
              {message.rows && <Button size="sm" Icon={copied ? CheckCircle2 : Copy} onClick={copyCredentials}>{copied ? "Copied" : "Copy"}</Button>}
              <Button size="sm" variant="ghost" Icon={X} aria-label="Dismiss" onClick={() => setMessage(null)} />
            </div>
          </div>
        </div>
      )}

      <div className="dc-grid dc-grid-main" style={{ alignItems: "start" }}>
        <div style={{ minWidth: 0 }}>
          {type !== "account" && (
            <div className="dc-seg" role="tablist" aria-label="Entry mode" style={{ display: "inline-flex", gap: 4, padding: 4, background: "var(--hover)", borderRadius: "var(--radius-sm)", marginBottom: 16 }}>
              {[["manual", "Manual entry", PenLine], ["upload", "Bulk upload", Upload]].map(([k, l, I]) => (
                <Button key={k} size="sm" variant={mode === k ? "secondary" : "ghost"} Icon={I} role="tab" aria-selected={mode === k} onClick={() => setMode(k)}>{l}</Button>
              ))}
            </div>
          )}

          {/* ================= MANUAL ================= */}
          {mode === "manual" && type === "student" && <StudentAdmissionPanel />}

          {mode === "manual" && type !== "student" && (
            <Panel
              title={type === "account" ? "New staff account" : `New ${type}`}
              desc={type === "account" ? "Login credentials are generated for you." : "All fields are required, including the photo."}
              delay={0}
            >
              <form onSubmit={submit} style={{ display: "grid", gap: 16 }}>
                {type !== "account" && (
                  <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    {photoPreview ? (
                      <img src={photoPreview} alt="Preview" style={{ width: 64, height: 64, borderRadius: "50%", objectFit: "cover", border: "1px solid var(--border)", flexShrink: 0 }} />
                    ) : (
                      <div style={{ width: 64, height: 64, borderRadius: "50%", border: "1px dashed var(--border-strong)", display: "grid", placeItems: "center", color: "var(--text-muted)", flexShrink: 0 }}>
                        <Camera size={20} />
                      </div>
                    )}
                    <div style={{ minWidth: 0 }}>
                      <label className="dc-btn dc-btn-secondary dc-btn-sm" style={{ cursor: "pointer" }}>
                        <Camera size={14} /> {photo ? "Change photo" : "Choose photo"}
                        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoChange} style={{ display: "none" }} />
                      </label>
                      <div className="dc-muted" style={{ fontSize: 12, marginTop: 6 }}>{photo ? photo.name : "JPG, PNG or WEBP. Required."}</div>
                    </div>
                  </div>
                )}

                {type !== "account" && field("name", "Full name", { autoComplete: "off" })}

                {type === "student" && (
                  <div className="dc-form-2">
                    {field("admissionNo", "Admission number")}
                    {field("studentClass", "Class")}
                    <label className="dc-field">
                      <span className="dc-field-label">Gender</span>
                      <select className="dc-select" name="gender" value={form.gender} onChange={handleChange}>
                        <option value="">Select</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                      </select>
                    </label>
                    {field("yearOfStudy", "Year of study", { inputMode: "numeric" })}
                  </div>
                )}

                {type === "teacher" && (
                  <div className="dc-form-2">
                    {field("subject", "Subject")}
                    {field("phone", "Phone", { type: "tel" })}
                    {field("staffId", "Staff ID")}
                  </div>
                )}

                {type === "account" && (
                  <>
                    <div className="dc-seg" role="tablist" aria-label="Account kind" style={{ display: "inline-flex", gap: 4, padding: 4, background: "var(--hover)", borderRadius: "var(--radius-sm)" }}>
                      <Button type="button" variant={accountMode === "login" ? "secondary" : "ghost"} role="tab" aria-selected={accountMode === "login"}
                        onClick={() => { setAccountMode("login"); if (template.key === "tod") applyTemplate("custom"); }}>New login account</Button>
                      <Button type="button" variant={accountMode === "teacher-role" ? "secondary" : "ghost"} role="tab" aria-selected={accountMode === "teacher-role"}
                        onClick={() => { setAccountMode("teacher-role"); if (!templateByKey(templateKey)?.assignableOverlay) applyTemplate("nurse"); }}>Add role to a teacher</Button>
                    </div>

                    <fieldset style={{ border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", padding: 14, margin: 0 }}>
                      <legend className="dc-field-label" style={{ padding: "0 6px" }}>Premade account type</legend>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))", gap: 10 }}>
                        {ACCOUNT_TEMPLATES.filter((t) => (accountMode === "login" ? t.standalone : t.assignableOverlay)).map((t) => {
                          const Icon = TEMPLATE_ICONS[t.key] || UserPlus;
                          const on = template.key === t.key;
                          return (
                            <button type="button" key={t.key} onClick={() => applyTemplate(t.key)} aria-pressed={on}
                              style={{ textAlign: "left", font: "inherit", color: "var(--text)", background: on ? "var(--primary-tint)" : "var(--card)", border: `1px solid ${on ? "var(--primary)" : "var(--border)"}`, borderRadius: "var(--radius-sm)", padding: "10px 12px", cursor: "pointer" }}>
                              <span style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}><Icon size={15} />{t.label}</span>
                              <span className="dc-muted" style={{ display: "block", fontSize: 12.5, marginTop: 4 }}>{t.desc}</span>
                              {t.suggestedPages.length > 0 && <span style={{ display: "block", fontSize: 12, marginTop: 6 }}>Preset: {t.suggestedPages.join(", ")}</span>}
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>

                    {accountMode === "login" ? (
                      <>
                        <div className="dc-form-2">
                          {field("username", "Username", { autoComplete: "off" })}
                          {field("email", "Email (optional)", { type: "email" })}
                        </div>
                        <label className="dc-field">
                          <span className="dc-field-label">Role</span>
                          <select className="dc-select" name="role" value={form.role} onChange={handleChange} disabled={template.key === "full_admin"}>
                            <option value="sub_admin">Sub admin</option>
                            <option value="sub_admin_2">Sub admin 2</option>
                            <option value="module_admin">Module admin</option>
                            <option value="admin">Admin</option>
                          </select>
                          <span className="dc-muted" style={{ fontSize: 12.5 }}>{ROLE_HELP[form.role]}</span>
                        </label>
                      </>
                    ) : (
                      <>
                        <label className="dc-field">
                          <span className="dc-field-label">Teacher who will hold this role</span>
                          <select className="dc-select" value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
                            <option value="">Select a teacher</option>
                            {teachers.map((t) => (
                              <option key={t.id} value={t.id}>{t.name} — {t.staffId}{t.subject ? ` · ${t.subject}` : ""}</option>
                            ))}
                          </select>
                          <span className="dc-muted" style={{ fontSize: 12.5 }}>No new login is created: the role becomes a section in this teacher’s own account.</span>
                        </label>
                        <div className="dc-form-2">
                          <label className="dc-field">
                            <span className="dc-field-label">Starts (optional)</span>
                            <input className="dc-input" type="date" value={roleStart} onChange={(e) => setRoleStart(e.target.value)} />
                          </label>
                          <label className="dc-field">
                            <span className="dc-field-label">Ends (optional)</span>
                            <input className="dc-input" type="date" value={roleEnd} onChange={(e) => setRoleEnd(e.target.value)} />
                          </label>
                        </div>
                      </>
                    )}

                    {(accountMode === "teacher-role" || isPageScopedRole(form.role)) && (
                      <fieldset style={{ border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", padding: 14, margin: 0 }}>
                        <legend className="dc-field-label" style={{ padding: "0 6px" }}>
                          Pages this {accountMode === "teacher-role" ? "teacher role" : "account"} can open <span className="dc-muted">({form.permissions.length} selected — {template.label} preset, inside its limit)</span>
                        </legend>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 8 }}>
                          {PAGES.map((p) => {
                            const allowed = template.key === "custom" || template.key === "full_admin" ? true : template.allowedPages.includes(p.key);
                            const suggested = template.suggestedPages.includes(p.key);
                            return (
                              <label key={p.key} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, cursor: allowed ? "pointer" : "not-allowed", opacity: allowed ? 1 : 0.45 }}>
                                <input type="checkbox" checked={form.permissions.includes(p.key)} disabled={!allowed} onChange={() => togglePermission(p.key)} style={{ accentColor: "var(--primary)" }} />
                                {p.label}
                                {suggested && <Badge>preset</Badge>}
                              </label>
                            );
                          })}
                        </div>
                        {form.permissions.length === 0 && (
                          <div className="dc-inline" data-tone="warning" style={{ marginTop: 12, fontSize: 12.5 }}>
                            <AlertTriangle size={14} color="var(--warning)" />
                            <span>Pick at least one page{accountMode === "login" ? ". You can edit page access later in Users." : "."}</span>
                          </div>
                        )}
                      </fieldset>
                    )}

                    {accountMode === "teacher-role" && assignedRoles.length > 0 && (
                      <div style={{ display: "grid", gap: 8 }}>
                        <span className="dc-field-label">Roles teachers already hold</span>
                        {assignedRoles.map((r) => (
                          <div key={r.id} style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", padding: "8px 12px" }}>
                            <span style={{ fontWeight: 600 }}>{r.teacher_name}</span>
                            <Badge>{r.label}</Badge>
                            <span className="dc-muted" style={{ fontSize: 12.5 }}>{(r.pages || []).join(", ")}</span>
                            <span style={{ flex: 1 }} />
                            <Button type="button" size="sm" variant="ghost" onClick={() => removeTeacherRole(r.id)}>Remove</Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                  <Button type="button" variant="ghost" onClick={resetForm} disabled={loading}>Clear</Button>
                  <Button type="submit" variant="primary" Icon={UserPlus} loading={loading} disabled={loading || !isValid()}>
                    {loading ? "Saving…" : type === "account" && accountMode === "teacher-role" ? "Add role to teacher" : "Register"}
                  </Button>
                </div>
              </form>
            </Panel>
          )}

          {/* ================= UPLOAD ================= */}
          {mode === "upload" && type !== "account" && (
            <Panel title={`Upload ${type}s`} desc="Excel (.xlsx, .xls) or CSV, one row per person." delay={0}>
              <label
                style={{
                  display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8,
                  padding: "36px 16px", border: "1px dashed var(--border-strong)", borderRadius: "var(--radius)",
                  background: file ? "var(--primary-tint)" : "var(--hover)", cursor: "pointer", textAlign: "center",
                }}
              >
                <FileSpreadsheet size={26} color={file ? "var(--primary)" : "var(--text-muted)"} />
                <span style={{ fontWeight: 500 }}>{file ? file.name : "Choose a spreadsheet"}</span>
                <span className="dc-muted" style={{ fontSize: 12.5 }}>{file ? `${(file.size / 1024).toFixed(1)} KB` : "Click to browse"}</span>
                <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileChange} style={{ display: "none" }} />
              </label>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
                {file && <Button variant="ghost" onClick={() => setFile(null)} disabled={loading}>Clear</Button>}
                <Button variant="primary" Icon={Upload} loading={loading} disabled={loading || !file} onClick={uploadFile}>
                  {loading ? "Uploading…" : "Upload file"}
                </Button>
              </div>
            </Panel>
          )}
        </div>

        <Panel title="Before you start" Icon={Info} delay={1}>
          <ul className="dc-list" style={{ margin: 0, padding: 0, listStyle: "none" }}>
            {(type === "account"
              ? [
                  ["Premade accounts", "Kitchen, Gate, TOD Office, School Nurse and Guidance & Counselling come with a suggested page list inside a hard limit."],
                  ["Teacher-held roles", "Pick a teacher instead of a new login — the role becomes a section in their own teacher account."],
                  ["Limits", "Tick or untick pages within the template limit; the server enforces the same limit."],
                  ["Passwords", "A temporary password is shown once after creation."],
                ]
              : type === "student"
              ? [
                  ["Full admission", "Class, hostel bed, IDs, parents and health in one form."],
                  ["Admission number", "Auto-generated, typed in, or assigned later from Admissions."],
                  ["Photo", "A passport photo is required."],
                  ["Credentials", "Username and temporary password appear here after saving."],
                  ["Bulk upload", "Excel or CSV, one row per student."],
                ]
              : [
                  ["Photo", "Every student and teacher needs a profile photo."],
                  ["Credentials", "Username and temporary password appear here after saving."],
                  ["First login", "The new user is asked to set their own password."],
                  ["Bulk upload", "Excel or CSV, one row per person."],
                ]
            ).map(([t, d]) => (
              <li key={t} className="dc-list-row" style={{ alignItems: "flex-start" }}>
                <div>
                  <div className="dc-list-title">{t}</div>
                  <div className="dc-list-sub">{d}</div>
                </div>
              </li>
            ))}
          </ul>
          {type === "account" && <div style={{ marginTop: 12 }}><Badge tone="warning">Page access can be edited later in Users</Badge></div>}
        </Panel>
      </div>
    </Screen>
  );
}
