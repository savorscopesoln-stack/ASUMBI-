/* =========================================================================
   PARENTS (update 90) — /parents, page key "Parents".
   The school's side of the parent portal:
     Messages  conversations with parents (office + class-teacher ones)
     Notices   post a notice to all parents or one class, optionally by SMS to parents not using the portal
     Settings  portal on/off, parent messages on/off, parents approve long-stay leave first, app first (SMS only
               to parents who have not opened the portal for 3 days) — admins only
     Parent sign-in  (update 92) look up a phone number: whose parent, still on 1234 / own password / locked;
               reset the password to 1234 (the parent must choose a new one again)
   Parents sign in on the normal sign-in page (or the Doravo app) with the phone number on the admission record
   and a password: 1234 the first time, then their own (no accounts to create).
   Backend: /parent-office/* (routes/parentOffice.js).
========================================================================= */
import React, { useCallback, useEffect, useState } from "react";
import { Users, MessageSquare, Megaphone, Settings2, Smartphone, Trash2, Send, Link2, Copy, UserCheck, Inbox, KeyRound, Search, RotateCcw } from "lucide-react";
import API from "../api";
import { getStoredUser } from "../permissions";
import {
  Screen, PageHeader, Panel, Tabs, Button, Badge, EmptyState, Skeleton, Toast, MetricStrip, Switch, ConfirmProvider, useConfirm,
} from "../components/dashboard/DashboardKit";
import ParentInbox from "../components/parents/ParentInbox";

const when = (t) => (t ? new Date(t).toLocaleString([], { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");

function Notices({ say }) {
  const askConfirm = useConfirm();
  const [rows, setRows] = useState(null);
  const [classes, setClasses] = useState([]);
  const [form, setForm] = useState({ title: "", body: "", audience: "all", class_name: "", sms: false });
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try { const r = await API.get("/parent-office/notices", { noCache: true }); setRows(r.data?.rows || []); }
    catch { setRows([]); }
  }, []);
  useEffect(() => {
    load();
    API.get("/parent-office/classes").then((r) => setClasses(r.data?.classes || [])).catch(() => {});
  }, [load]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const post = async (e) => {
    e.preventDefault();
    if (form.sms && !(await askConfirm(`Also send this by SMS to ${form.audience === "class" ? `the parents of ${form.class_name || "the class"}` : "every parent"} who has not opened the portal in the last 3 days? SMS costs apply.`, { confirmLabel: "Post and send SMS" }))) return;
    setBusy(true);
    try {
      const r = await API.post("/parent-office/notices", form);
      say(r.data?.message || "Notice posted.");
      setForm({ title: "", body: "", audience: "all", class_name: "", sms: false });
      load();
    } catch (err) {
      say(err?.response?.data?.message || "The notice could not be posted.", "error");
    } finally {
      setBusy(false);
    }
  };
  const remove = async (n) => {
    if (!(await askConfirm(`Remove "${n.title}" from the parent portal?`, { confirmLabel: "Remove", danger: true }))) return;
    try { const r = await API.delete(`/parent-office/notices/${n.id}`); say(r.data?.message || "Removed."); load(); }
    catch (err) { say(err?.response?.data?.message || "Could not remove the notice.", "error"); }
  };

  return (
    <>
      <Panel title="New notice" Icon={Megaphone} desc="Parents see it in the portal. Tick SMS to also text parents who are not using the portal.">
        <form onSubmit={post} style={{ display: "grid", gap: 12 }}>
          <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
            <label className="dc-field"><span className="dc-field-label">Title</span><input className="dc-input" maxLength={150} value={form.title} onChange={set("title")} placeholder="e.g. Closing day" /></label>
            <label className="dc-field"><span className="dc-field-label">For</span>
              <select className="dc-input" value={form.audience} onChange={set("audience")}><option value="all">All parents</option><option value="class">Parents of one class</option></select></label>
            {form.audience === "class" && (
              <label className="dc-field"><span className="dc-field-label">Class</span>
                <select className="dc-input" value={form.class_name} onChange={set("class_name")}><option value="">Choose…</option>{classes.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
            )}
          </div>
          <label className="dc-field"><span className="dc-field-label">Notice</span><textarea className="dc-input" rows={4} maxLength={3000} value={form.body} onChange={set("body")} placeholder="School closes on Friday 4 December at noon. Collect your child by 4 pm." /></label>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13.5 }}><input type="checkbox" checked={form.sms} onChange={set("sms")} />Also send by SMS to parents who have not opened the portal in 3 days</label>
          <div><Button type="submit" variant="primary" Icon={Send} loading={busy} disabled={busy}>Post notice</Button></div>
        </form>
      </Panel>
      <Panel title="Posted notices" Icon={Megaphone}>
        {!rows ? <Skeleton h={120} /> : !rows.length ? <EmptyState Icon={Megaphone} title="No notices yet" /> : (
          <div style={{ display: "grid", gap: 10 }}>
            {rows.map((n) => (
              <div key={n.id} style={{ display: "grid", gap: 4, paddingBottom: 10, borderBottom: "1px solid var(--border)" }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <b>{n.title}</b>
                  <Badge>{n.audience === "class" ? n.class_name : "All parents"}</Badge>
                  {n.sms_sent > 0 && <Badge tone="info">{n.sms_sent} SMS</Badge>}
                  <Button size="sm" variant="ghost" Icon={Trash2} onClick={() => remove(n)} style={{ marginLeft: "auto" }} aria-label={`Remove ${n.title}`}>Remove</Button>
                </div>
                <div style={{ fontSize: 13.5, whiteSpace: "pre-wrap", color: "var(--text-secondary)" }}>{n.body}</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{when(n.created_at)}{n.by ? ` · ${n.by}` : ""}</div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </>
  );
}

const SETTINGS = [
  ["portal_on", "Parent portal", "Parents can sign in at /parent with the phone number on the admission form. The code shows in their child's Doravo app and student portal (no SMS cost)."],
  ["messages_on", "Parent messages", "Parents can write to the class teacher or the office from the portal."],
  ["leave_approval", "Parents approve long-stay leave first", "A long-stay request waits for the parent (SMS + portal) before it reaches the principal. You can still move it on without the parent."],
  ["app_first", "App first, SMS only when needed", "Replies and SMS notices go by SMS only to parents who have not opened the portal for 3 days. Off: always by SMS too (costs more)."],
];

function SettingsTab({ say, canEdit }) {
  const [s, setS] = useState(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { API.get("/parent-office/settings", { noCache: true }).then((r) => setS(r.data)).catch(() => setS({})); }, []);
  const save = async (next) => {
    setSaving(true);
    try {
      const r = await API.put("/parent-office/settings", next);
      setS(r.data?.settings || next);
      say(r.data?.message || "Saved.");
    } catch (e) {
      say(e?.response?.data?.message || "Could not save.", "error");
    } finally {
      setSaving(false);
    }
  };
  if (!s) return <Skeleton h={200} />;
  return (
    <Panel title="Parent portal settings" Icon={Settings2} desc={canEdit ? undefined : "Only an administrator can change these."}>
      <div style={{ display: "grid", gap: 4 }}>
        {SETTINGS.map(([k, label, hint]) => (
          <div key={k} style={{ display: "flex", gap: 14, alignItems: "flex-start", padding: "12px 0", borderBottom: "1px solid var(--border)" }}>
            <div style={{ flex: 1 }}><div style={{ fontWeight: 600 }}>{label}</div><div style={{ fontSize: 13, color: "var(--text-secondary)" }}>{hint}</div></div>
            <Switch checked={!!s[k]} disabled={!canEdit || saving} label={label} onChange={(v) => save({ ...s, [k]: typeof v === "boolean" ? v : !s[k] })} />
          </div>
        ))}
      </div>
      {s.updated_by_name && <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 10 }}>Last changed by {s.updated_by_name}{s.updated_at ? `, ${when(s.updated_at)}` : ""}</div>}
    </Panel>
  );
}

/* update 92: Parent sign-in — look a parent up by phone number and reset their password to 1234. */
const SIGNIN_STATE = {
  default: ["Still on 1234", "warning", "Signs in with 1234 and must choose their own password straight away."],
  own: ["Own password", "success", "Chose their own password."],
  locked: ["Locked for 30 minutes", "danger", "Too many wrong passwords. Resetting to 1234 unlocks it now."],
};
function ParentSignIn({ say }) {
  const confirm = useConfirm();
  const [phone, setPhone] = useState("");
  const [row, setRow] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lookUp = async (e, num = phone) => {
    if (e) e.preventDefault();
    if (!num.trim()) return;
    setBusy(true); setError("");
    try {
      const r = await API.get("/parent-office/parent-account", { params: { phone: num }, noCache: true });
      setRow(r.data);
    } catch (err) {
      setRow(null);
      setError(err?.response?.data?.message || "Could not look up the number.");
    } finally {
      setBusy(false);
    }
  };
  const reset = async () => {
    if (!row) return;
    if (!(await confirm(`Reset the password of ${row.name || row.phone} to 1234? They are signed out everywhere and must choose a new password at their next sign-in.`, { confirmLabel: "Reset to 1234" }))) return;
    setBusy(true);
    try {
      const r = await API.post("/parent-office/parent-account/reset", { phone: row.phone });
      say(r.data?.message || "Password reset to 1234.");
      await lookUp(null, row.phone);
    } catch (err) {
      say(err?.response?.data?.message || "Could not reset the password.", "error");
      setBusy(false);
    }
  };
  const st = row ? SIGNIN_STATE[row.state] || SIGNIN_STATE.default : null;
  return (
    <Panel title="Parent sign-in" Icon={KeyRound}
      desc="Parents sign in on the normal sign-in page or the Doravo app with the phone number on the admission form. The first password is 1234 and they must choose their own straight away. Forgotten password? Reset it to 1234 here.">
      <form onSubmit={lookUp} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end" }}>
        <label className="dc-field" htmlFor="ps-phone" style={{ flex: "1 1 220px" }}>
          <span className="dc-field-label">Parent's phone number</span>
          <input id="ps-phone" className="dc-input" inputMode="tel" placeholder="0712 345 678" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </label>
        <Button type="submit" Icon={Search} loading={busy && !row} disabled={busy}>Look up</Button>
      </form>
      {error && <div className="dc-alert" role="alert" style={{ marginTop: 12 }}><span>{error}</span></div>}
      {row && (
        <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <div style={{ fontWeight: 700 }}>{row.name || "Parent"} · {row.phone}</div>
            <Badge tone={st[1]}>{st[0]}</Badge>
          </div>
          <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            {st[2]} {row.last_seen_at ? `Last in the portal: ${when(row.last_seen_at)}.` : "Has not opened the portal yet."}
          </div>
          <div style={{ fontSize: 13 }}>
            <b>Children:</b> {row.children.map((c) => `${c.name}${c.studentClass ? ` (${c.studentClass})` : ""}${c.relation ? `, ${c.relation.toLowerCase()}` : ""}`).join("; ")}
          </div>
          <div><Button variant="danger" Icon={RotateCcw} onClick={reset} loading={busy} disabled={busy}>Reset password to 1234</Button></div>
        </div>
      )}
    </Panel>
  );
}

function ParentsPage() {
  const user = getStoredUser();
  const canEdit = ["admin", "module_admin"].includes(String(user?.role || "").toLowerCase());
  const [tab, setTab] = useState("messages");
  const [stats, setStats] = useState(null);
  const [toast, setToast] = useState(null);
  const say = (msg, type = "success") => setToast({ msg, type, id: Date.now() });
  const link = `${window.location.origin}/parent`;
  useEffect(() => { API.get("/parent-office/stats", { noCache: true }).then((r) => setStats(r.data)).catch(() => setStats(null)); }, []);
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); say("Link copied. Share it with parents (SMS, WhatsApp group, newsletter)."); }
    catch { say(link); }
  };
  return (
    <Screen>
      <PageHeader title="Parents" Icon={Users} desc="The parent portal: fees, results, attendance, leave and messages for parents, on their phones." />
      <Toast toast={toast} />
      <MetricStrip loading={!stats} items={[
        { label: "Parents signed in", value: String(stats?.parents ?? 0), Icon: UserCheck, foot: `${stats?.active_30d ?? 0} in the last 30 days` },
        { label: "Students with a parent phone", value: `${stats?.students_with_phone ?? 0} / ${stats?.students ?? 0}`, Icon: Smartphone, foot: "From the admission records" },
        { label: "Open messages", value: String(stats?.open_threads ?? 0), Icon: Inbox, foot: `${stats?.unread_threads ?? 0} not read yet` },
      ]} />
      <Panel title="Share the parent portal" Icon={Link2} desc="Parents open this link, the normal sign-in page or the Doravo app, and sign in with the phone number on their child's admission form. The first password is 1234; they choose their own straight away.">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <code style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--hover)", fontSize: 13.5 }}>{link}</code>
          <Button size="sm" Icon={Copy} onClick={copy}>Copy link</Button>
        </div>
      </Panel>
      <div style={{ margin: "16px 0" }}>
        <Tabs tabs={[{ key: "messages", label: "Messages", Icon: MessageSquare, count: stats?.unread_threads || undefined }, { key: "notices", label: "Notices", Icon: Megaphone }, { key: "signin", label: "Parent sign-in", Icon: KeyRound }, { key: "settings", label: "Settings", Icon: Settings2 }]} value={tab} onChange={setTab} />
      </div>
      <div style={{ display: "grid", gap: 16 }}>
        {tab === "messages" && <ParentInbox />}
        {tab === "notices" && <Notices say={say} />}
        {tab === "signin" && <ParentSignIn say={say} />}
        {tab === "settings" && <SettingsTab say={say} canEdit={canEdit} />}
      </div>
    </Screen>
  );
}

export default function Parents() {
  return <ConfirmProvider><ParentsPage /></ConfirmProvider>;
}
