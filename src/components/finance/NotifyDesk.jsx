import React, { useCallback, useEffect, useState } from "react";
import { BellRing, Save, Send, RefreshCw, CheckCircle2, AlertTriangle, MessageSquare, Mail } from "lucide-react";
import { Panel, Button, Badge, StatusCard, EmptyState, MetricStrip, Switch } from "../dashboard/DashboardKit";

/* =========================================================================
   Doravo Finance → "Notification settings" (update 96)
   Doravo's own SMS gateway (Africa's Talking or Twilio) and email account, used for forgot-password codes:
     - on Doravo's own pages (Teacher Docs, Marketplace contributors, Live Classes learners): Doravo pays,
       and every code is logged below with the cost of one SMS;
     - for school accounts when the school has no SMS / email settings of its own (when "Use for schools"
       is on). Those SMS still come out of the school's SMS allowance, never Doravo's money.
   Secrets are never shown again after saving: leave the box blank to keep the saved one.
   Backend: /api/finance/notify-settings (routes/financeNotify.js).
========================================================================= */
const when = (d) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
const ksh = (n) => `KES ${Number(n || 0).toLocaleString("en-KE", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
const errOf = (e, fb) => e?.response?.data?.message || fb;
const PORTAL = { school: "School account", tdocs: "Teacher Docs", market: "Marketplace", live: "Live Classes", test: "Test message" };
const TEXT_FIELDS = ["smsProvider", "atUsername", "atSenderId", "twilioAccountSid", "twilioSmsFrom", "emailHost", "emailPort", "emailUser", "emailFrom", "brand", "smsCost"];
const SECRET_FIELDS = ["atApiKey", "twilioAuthToken", "emailPassword"];
const BLANK_SECRETS = Object.freeze({ atApiKey: "", twilioAuthToken: "", emailPassword: "" });

function Box({ label, hint, children }) {
  return (
    <label className="dc-field">
      <span className="dc-field-label">{label}</span>
      {children}
      {hint && <span className="dc-field-hint">{hint}</span>}
    </label>
  );
}

export default function NotifyDesk({ api }) {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [secrets, setSecrets] = useState(BLANK_SECRETS);
  const [error, setError] = useState("");
  const [note, setNote] = useState(null); // { tone, text }
  const [busy, setBusy] = useState("");
  const [testTo, setTestTo] = useState({ sms: "", email: "" });
  const [rows, setRows] = useState(null);
  const [payer, setPayer] = useState("");

  const load = useCallback(() => {
    api.get("/finance/notify-settings").then((r) => {
      setData(r.data);
      const f = {};
      for (const k of [...TEXT_FIELDS, "atSandbox", "emailSecure", "platformOn", "schoolFallback", "smsCredentialSource", "demoSmsOn", "billingSmsOn"]) f[k] = r.data.settings[k];
      setForm(f);
      setSecrets(BLANK_SECRETS);
      setError("");
    }).catch((e) => setError(errOf(e, "Could not load the notification settings.")));
  }, [api]);
  const loadRows = useCallback(() => {
    api.get("/finance/notify-settings/ledger", { params: { payer: payer || undefined, limit: 200 } })
      .then((r) => setRows(r.data.rows || [])).catch(() => setRows([]));
  }, [api, payer]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadRows(); }, [loadRows]);

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  async function save(e) {
    e.preventDefault();
    setBusy("save"); setNote(null);
    try {
      const body = { ...form };
      for (const k of SECRET_FIELDS) if (secrets[k]) body[k] = secrets[k];
      const r = await api.put("/finance/notify-settings", body);
      setNote({ tone: "success", text: r.data.message || "Saved." });
      load();
    } catch (err) {
      setNote({ tone: "bad", text: errOf(err, "Not saved.") });
    } finally { setBusy(""); }
  }
  async function clearSecret(k) {
    setBusy(k); setNote(null);
    try { await api.put("/finance/notify-settings", { [`clear_${k}`]: true }); load(); } catch (err) { setNote({ tone: "bad", text: errOf(err, "Not removed.") }); } finally { setBusy(""); }
  }
  async function test(channel) {
    setBusy(`test-${channel}`); setNote(null);
    try {
      const r = await api.post("/finance/notify-settings/test", { channel, to: testTo[channel] });
      setNote({ tone: "success", text: r.data.message });
      loadRows();
    } catch (err) {
      setNote({ tone: "bad", text: errOf(err, "Not sent.") });
    } finally { setBusy(""); }
  }

  if (error) return <StatusCard error title="Could not load" message={error} />;
  if (!data || !form) return <StatusCard loading title="Loading…" />;
  const s = data.settings;
  const totals = data.totals || [];
  const sumOf = (payerKey, field) => totals.filter((t) => t.payer === payerKey).reduce((a, t) => a + Number(t[field] || 0), 0);
  const secretBox = (k, label) => (
    <Box label={label} hint={s[`${k}Set`] ? "Saved. Leave blank to keep it." : "Not saved yet."}>
      <div style={{ display: "flex", gap: 8 }}>
        <input className="dc-input" type="password" autoComplete="new-password" value={secrets[k]} placeholder={s[`${k}Set`] ? "•••••••• (saved)" : ""}
          onChange={(e) => setSecrets((p) => ({ ...p, [k]: e.target.value }))} />
        {s[`${k}Set`] && <Button size="sm" variant="ghost" loading={busy === k} onClick={() => clearSecret(k)} title="Remove the saved value">Remove</Button>}
      </div>
    </Box>
  );

  return (
    <>
      <Panel title={s.smsReady ? "Password-reset codes can be sent" : "Add Doravo's SMS gateway"} Icon={s.smsReady ? CheckCircle2 : AlertTriangle}
        desc="Forgot-password codes on Teacher Docs, the Marketplace and Live Classes are sent with these settings, and Doravo pays for them. Schools without their own SMS settings use them too, but each of those SMS comes out of the school's own SMS allowance.">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Badge tone={s.smsReady ? "success" : "warning"}>SMS {s.smsReady ? "ready" : "not set up"}</Badge>
          <Badge tone={s.emailReady ? "success" : "warning"}>Email {s.emailReady ? "ready" : "not set up"}</Badge>
          <Badge tone="info">SMS source: {s.smsSource === "server" ? "server environment" : s.smsSource === "finance" ? "Finance" : "not configured"}{s.smsProviderEffective === "africastalking" ? (s.smsSandboxEffective ? " · sandbox" : " · live") : ""}</Badge>
          {data.updatedAt && <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>Last saved {when(data.updatedAt)}{data.updatedBy ? ` by ${data.updatedBy}` : ""}</span>}
        </div>
      </Panel>

      {note && <div className="dc-alert" data-tone={note.tone === "success" ? "success" : undefined} role="status" style={{ marginTop: 14 }}>
        {note.tone === "success" ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}<span>{note.text}</span></div>}

      <form onSubmit={save}>
        <Panel title="SMS gateway" Icon={MessageSquare} style={{ marginTop: 14 }} desc="Africa's Talking or Twilio. The code goes by SMS whenever the account has a phone number.">
          <div className="dc-form-2">
            <Box label="Where SMS credentials come from" hint="Server means DORAVO_SMS_USERNAME and DORAVO_SMS_API_KEY on the backend. A missing server key will not fall back to an old Finance key.">
              <select className="dc-input" value={form.smsCredentialSource || "auto"} onChange={(e) => set("smsCredentialSource", e.target.value)}>
                <option value="auto">Automatic (existing behaviour)</option><option value="server">Africa's Talking in server environment</option><option value="finance">Saved in Finance</option>
              </select>
            </Box>
            {(!form.smsCredentialSource || form.smsCredentialSource === "auto") && <p className="dc-field-hint">Automatic preserves existing behaviour: password resets prefer Finance credentials, while demo and billing SMS use the server account. Select a specific source to use it consistently.</p>}
            {form.smsCredentialSource === "server" && <p className="dc-field-hint">Server username and key: {s.serverAtReady ? "present" : "not both set"}. Select the matching sandbox/live environment on the server. Values are never displayed. Restart the backend after changing environment values.</p>}
            <Box label="Provider">
              <select className="dc-input" disabled={form.smsCredentialSource === "server"} value={form.smsCredentialSource === "server" ? "africastalking" : (form.smsProvider || "")} onChange={(e) => set("smsProvider", e.target.value)}>
                <option value="">Whichever is filled in</option><option value="africastalking">Africa's Talking</option><option value="twilio">Twilio</option>
              </select>
            </Box>
            <Box label="Name at the start of each message" hint={`e.g. "${form.brand || "Doravo"}: your password reset code is …" (Doravo's pages only; school codes start with the school's name)`}>
              <input className="dc-input" value={form.brand || ""} maxLength={30} onChange={(e) => set("brand", e.target.value)} />
            </Box>
            {form.smsCredentialSource !== "server" && <><Box label="Africa's Talking username"><input className="dc-input" value={form.atUsername || ""} onChange={(e) => set("atUsername", e.target.value)} autoComplete="off" /></Box>
            {secretBox("atApiKey", "Africa's Talking API key")}
            <Box label="Sender ID (optional)" hint="Approved by Africa's Talking, e.g. DORAVO"><input className="dc-input" value={form.atSenderId || ""} maxLength={20} onChange={(e) => set("atSenderId", e.target.value)} /></Box>
            <Box label="Africa's Talking sandbox"><Switch checked={!!form.atSandbox} onChange={(v) => set("atSandbox", v)} label="Use the sandbox (tests only)" /></Box>
            </>}
            <Box label="Twilio account SID"><input className="dc-input" value={form.twilioAccountSid || ""} onChange={(e) => set("twilioAccountSid", e.target.value)} autoComplete="off" /></Box>
            {secretBox("twilioAuthToken", "Twilio auth token")}
            <Box label="Twilio SMS number"><input className="dc-input" value={form.twilioSmsFrom || ""} onChange={(e) => set("twilioSmsFrom", e.target.value)} placeholder="+1…" /></Box>
            <Box label="Cost of one SMS (KES)" hint="Written against every code Doravo pays for, so the total cost shows below.">
              <input className="dc-input" type="number" min="0" max="100" step="0.01" value={form.smsCost ?? ""} onChange={(e) => set("smsCost", e.target.value)} />
            </Box>
          </div>
        </Panel>

        <Panel title="Email (SMTP)" Icon={Mail} style={{ marginTop: 14 }} desc="Used when an account has no phone number but has an email. Email costs nothing per message.">
          <div className="dc-form-2">
            <Box label="SMTP server"><input className="dc-input" value={form.emailHost || ""} onChange={(e) => set("emailHost", e.target.value)} placeholder="smtp.gmail.com" /></Box>
            <Box label="Port"><input className="dc-input" type="number" value={form.emailPort ?? ""} onChange={(e) => set("emailPort", e.target.value)} /></Box>
            <Box label="Username"><input className="dc-input" value={form.emailUser || ""} onChange={(e) => set("emailUser", e.target.value)} autoComplete="off" /></Box>
            {secretBox("emailPassword", "Password / app password")}
            <Box label="From (optional)"><input className="dc-input" value={form.emailFrom || ""} onChange={(e) => set("emailFrom", e.target.value)} placeholder="Doravo <no-reply@doravo.co.ke>" /></Box>
            <Box label="Secure connection (SSL)"><Switch checked={!!form.emailSecure} onChange={(v) => set("emailSecure", v)} label="SSL (port 465)" /></Box>
          </div>
        </Panel>

        <Panel title="Who may use these settings" Icon={BellRing} style={{ marginTop: 14 }}>
          <div style={{ display: "grid", gap: 12 }}>
            <label style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <Switch checked={form.platformOn !== false} onChange={(v) => set("platformOn", v)} label="Codes on Doravo's own pages" />
              <span><b>Codes on Doravo's own pages</b><span style={{ display: "block", fontSize: 12.5, color: "var(--text-muted)" }}>Teacher Docs, Marketplace contributors and Live Classes learners. Doravo pays.</span></span>
            </label>
            <label style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <Switch checked={form.schoolFallback !== false} onChange={(v) => set("schoolFallback", v)} label="Use for schools without their own settings" />
              <span><b>Use for schools without their own settings</b><span style={{ display: "block", fontSize: 12.5, color: "var(--text-muted)" }}>Students, teachers, office staff and parents. Each SMS still uses one SMS from the school's allowance; when it runs out, the person is told to ask the school admin.</span></span>
            </label>
          </div>
          <div style={{display:"grid",gap:12,marginTop:12}}>
            <label style={{display:"flex",gap:10,alignItems:"center"}}><Switch checked={form.demoSmsOn !== false} onChange={v=>set("demoSmsOn",v)} label="Demo and signup SMS" /><span><b>Demo and signup SMS</b><span style={{display:"block",fontSize:12.5,color:"var(--text-muted)"}}>Messages about demo requests and school signup.</span></span></label>
            <label style={{display:"flex",gap:10,alignItems:"center"}}><Switch checked={form.billingSmsOn !== false} onChange={v=>set("billingSmsOn",v)} label="Subscription billing SMS" /><span><b>Subscription billing SMS</b><span style={{display:"block",fontSize:12.5,color:"var(--text-muted)"}}>Billing notices and payment confirmations.</span></span></label>
          </div>
          <div style={{ marginTop: 14 }}><Button type="submit" variant="primary" Icon={Save} loading={busy === "save"} data-guide="notify-save">Save notification settings</Button></div>
        </Panel>
      </form>

      <Panel title="Send a test" Icon={Send} style={{ marginTop: 14 }} desc="Uses the saved settings. A test SMS is logged as a Doravo cost.">
        <div className="dc-form-2">
          <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
            <Box label="Phone number"><input className="dc-input" inputMode="tel" value={testTo.sms} onChange={(e) => setTestTo((p) => ({ ...p, sms: e.target.value }))} placeholder="0712 345 678" /></Box>
            <Button Icon={MessageSquare} loading={busy === "test-sms"} onClick={() => test("sms")} data-guide="notify-test-sms">Test SMS</Button>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
            <Box label="Email address"><input className="dc-input" type="email" value={testTo.email} onChange={(e) => setTestTo((p) => ({ ...p, email: e.target.value }))} /></Box>
            <Button Icon={Mail} loading={busy === "test-email"} onClick={() => test("email")}>Test email</Button>
          </div>
        </div>
      </Panel>

      <Panel title="Password-reset codes sent" Icon={BellRing} style={{ marginTop: 14 }} desc="Every code: who paid, how it went and what it cost Doravo. School codes cost the school one SMS from its allowance (shown here at KES 0)."
        actions={<Button size="sm" Icon={RefreshCw} onClick={() => { load(); loadRows(); }}>Refresh</Button>}>
        <MetricStrip items={[
          { label: "Doravo paid this month", value: ksh(sumOf("doravo", "month_cost")) },
          { label: "Doravo codes this month", value: String(sumOf("doravo", "month_count")) },
          { label: "School codes this month", value: String(sumOf("school", "month_count")) },
          { label: "Doravo paid in total", value: ksh(sumOf("doravo", "all_cost")) },
        ]} />
        <div style={{ margin: "12px 0" }}>
          <select className="dc-input" style={{ width: 220 }} aria-label="Who paid" value={payer} onChange={(e) => setPayer(e.target.value)}>
            <option value="">Everyone</option><option value="doravo">Paid by Doravo</option><option value="school">Paid by schools</option>
          </select>
        </div>
        {!rows ? <StatusCard loading title="Loading…" /> : !rows.length ? <EmptyState Icon={BellRing} title="No codes sent yet" hint="Codes appear here when someone presses Forgot your password on a sign-in page." /> : (
          <div className="dc-table-wrap">
            <table className="dc-table" aria-label="Password-reset codes">
              <thead><tr><th>Date</th><th>Page</th><th>School</th><th>Account</th><th>Sent by</th><th>To</th><th>Paid by</th><th>Cost</th><th>Result</th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.id}>
                  <td>{when(r.at)}</td><td>{PORTAL[r.portal] || r.portal}</td><td>{r.tenant || "—"}</td><td>{r.account || "—"}</td>
                  <td>{r.channel === "email" ? "Email" : "SMS"}</td><td>{r.to_masked || "—"}</td>
                  <td>{r.payer === "school" ? "School (SMS allowance)" : "Doravo"}</td><td>{ksh(r.cost)}</td>
                  <td><Badge tone={r.ok ? "success" : "danger"}>{r.ok ? "Sent" : "Not sent"}</Badge>{r.reason ? <div style={{ fontSize: 12, color: "var(--text-muted)", maxWidth: 240 }}>{r.reason}</div> : null}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
