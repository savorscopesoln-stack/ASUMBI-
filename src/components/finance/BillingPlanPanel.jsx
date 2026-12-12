import React, { useEffect, useState, useCallback } from "react";

/* Finance -> "Billing plan" tab (update 68): automatic billing for one school, plus the price list for every school.
   The school sees its invoices, the reminders and the lock, and pays with M-Pesa in Settings > Subscription & payments.
   Talks to /api/finance/institutions/:tenantKey/billing and /api/finance/billing/* (financeOnly). Inline styles like TrialPanel. */

const card = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 14, padding: 20, marginBottom: 16 };
const field = { width: "100%", padding: "9px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", fontSize: 14, marginBottom: 10 };
const lab = { fontSize: 13, color: "var(--text-secondary)", display: "block" };
const grid = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 };
const btn = (kind) => ({
  padding: "9px 16px", borderRadius: 10, border: kind === "ghost" ? "1px solid var(--border)" : "none", fontWeight: 700, cursor: "pointer", fontSize: 14,
  background: kind === "danger" ? "var(--destructive)" : kind === "ghost" ? "var(--card-elevated)" : "var(--primary)",
  color: kind === "ghost" ? "var(--text-secondary)" : "#fff",
});
const ksh = (n) => `KSh ${Number(n || 0).toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;
const day = (d) => (d ? new Date(`${String(d).slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "—");
const STAGE_TEXT = {
  none: ["Automatic billing off", "var(--text-muted)"], ok: ["Paid up", "var(--success)"], due_soon: ["Due soon", "var(--warning)"],
  grace: ["Overdue: grace days", "var(--warning)"], readonly: ["Read-only", "var(--destructive)"], blocked: ["Paused (only the admin signs in)", "var(--destructive)"],
  held: ["Overdue, kept open by Finance", "var(--warning)"],
};

const Msg = ({ msg }) => (msg ? (
  <div style={{ padding: "10px 14px", borderRadius: 10, marginBottom: 14, fontSize: 13,
    background: msg.tone === "error" ? "var(--destructive-tint)" : "var(--success-tint)",
    color: msg.tone === "error" ? "var(--destructive)" : "var(--success)" }}>{msg.text}</div>
) : null);

function toForm(s = {}) {
  return {
    planType: s.planType || "per_learner_year", rate: String(s.rate ?? ""), minAmount: String(s.minAmount ?? "0"), nextDue: s.nextDue || "",
    auto: !!s.auto, graceDays: String(s.graceDays ?? 3), readonlyDays: String(s.readonlyDays ?? 2), leadDays: String(s.leadDays ?? 14),
    holdUntil: s.holdUntil || "", notifyPhone: s.notifyPhone || "", note: s.note || "",
  };
}

export default function BillingPlanPanel({ api, tenantKey }) {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(toForm());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [skipReason, setSkipReason] = useState("");
  const [askSkip, setAskSkip] = useState(false);

  const take = (d) => { setData(d); setForm(toForm(d.settings)); };
  const load = useCallback(async () => {
    try { take((await api.get(`/finance/institutions/${tenantKey}/billing`)).data); }
    catch (err) { setMsg({ tone: "error", text: err.response?.data?.message || "Could not load the billing plan" }); }
  }, [api, tenantKey]);
  useEffect(() => { setMsg(null); setAskSkip(false); load(); }, [load]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const run = async (fn, ok) => {
    setBusy(true); setMsg(null);
    try { take((await fn()).data); setMsg({ tone: "ok", text: ok }); }
    catch (err) { setMsg({ tone: "error", text: err.response?.data?.message || "That did not work. Try again." }); }
    finally { setBusy(false); }
  };
  const save = () => run(() => api.put(`/finance/institutions/${tenantKey}/billing`, {
    ...form, rate: Number(form.rate || 0), minAmount: Number(form.minAmount || 0), graceDays: Number(form.graceDays), readonlyDays: Number(form.readonlyDays),
    leadDays: Number(form.leadDays), nextDue: form.nextDue || null, holdUntil: form.holdUntil || null,
  }), form.auto ? "Saved. Doravo now bills this school by itself." : "Saved. Automatic billing is off for this school.");

  const plans = data?.planTypes || [];
  const plan = plans.find((p) => p.key === form.planType) || {};
  const st = data?.state || { stage: "none" };
  const [stageText, stageColour] = STAGE_TEXT[st.stage] || STAGE_TEXT.none;
  const estimate = plan.perLearner ? Math.max(Number(form.rate || 0) * (data?.learners || 0), Number(form.minAmount || 0)) : Number(form.rate || 0);

  return (
    <div>
      <div style={card}>
        <h3 style={{ marginTop: 0, fontSize: 14 }}>Billing plan (automatic)</h3>
        <p style={{ color: "var(--text-muted)", fontSize: 13, marginTop: 0 }}>
          With automatic billing on, Doravo makes the renewal invoice before the due date, reminds the school by SMS and in the app,
          and when it is not paid: grace days (everything works), then read-only, then paused (only the school admin signs in, to pay).
          Students sitting an exam are never cut off. The school pays with M-Pesa in the app and opens again at once.
        </p>
        <Msg msg={msg} />
        <div style={{ ...grid, marginBottom: 16 }}>
          {[["Now", <span style={{ color: stageColour }}>{stageText}</span>], ["Due date", day(st.due || data?.settings?.nextDue)],
            ["Open invoice", st.invoiceNumber ? `${st.invoiceNumber} (${ksh(st.amount)})` : "—"], ["Active learners", data ? String(data.learners) : "…"],
            ["Read-only from", day(st.readonlyFrom)], ["Paused from", day(st.blockFrom)]].map(([k, v]) => (
            <div key={k} style={{ background: "var(--card-elevated)", border: "1px solid var(--border)", borderRadius: 10, padding: 14 }}>
              <div style={{ color: "var(--text-muted)", fontSize: 13 }}>{k}</div>
              <div style={{ fontWeight: 700, fontSize: 14, marginTop: 2 }}>{v}</div>
            </div>
          ))}
        </div>

        <label style={lab}>Plan</label>
        <select style={field} value={form.planType} onChange={set("planType")}>
          {plans.map((p) => <option key={p.key} value={p.key}>{p.label}{p.key === "per_learner_year" ? " (recommended)" : ""}</option>)}
        </select>
        <div style={grid}>
          <div><label style={lab}>{plan.perLearner ? "Price per learner (KSh)" : plan.period === "once" ? "Amount (KSh, once)" : "Amount per period (KSh)"}</label>
            <input style={field} type="number" min="0" step="1" value={form.rate} onChange={set("rate")} /></div>
          {plan.perLearner && <div><label style={lab}>Minimum charge (KSh, optional)</label>
            <input style={field} type="number" min="0" step="1" value={form.minAmount} onChange={set("minAmount")} /></div>}
          <div><label style={lab}>Next due date</label><input style={field} type="date" value={form.nextDue} onChange={set("nextDue")} /></div>
        </div>
        <div style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 12 }}>
          Next invoice: <b>{ksh(estimate)}</b>{plan.perLearner ? ` (${data?.learners ?? 0} active learners today; counted again when the invoice is made)` : ""}.
        </div>
        <div style={grid}>
          <div><label style={lab}>Grace days after the due date</label><input style={field} type="number" min="0" max="60" value={form.graceDays} onChange={set("graceDays")} /></div>
          <div><label style={lab}>Then read-only days</label><input style={field} type="number" min="0" max="60" value={form.readonlyDays} onChange={set("readonlyDays")} /></div>
          <div><label style={lab}>Make the invoice this many days before</label><input style={field} type="number" min="0" max="90" value={form.leadDays} onChange={set("leadDays")} /></div>
          <div><label style={lab}>Keep open until (optional)</label><input style={field} type="date" value={form.holdUntil} onChange={set("holdUntil")} /></div>
          <div><label style={lab}>Phone for reminders (optional, else the school phone)</label><input style={field} type="tel" value={form.notifyPhone} onChange={set("notifyPhone")} placeholder="0712 345 678" /></div>
        </div>
        <div style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 10 }}>
          Defaults: 3 grace days, then 2 read-only days, then paused. After that the school stays paused until it pays.
        </div>
        <label style={lab}>Note (only Finance sees it)</label>
        <input style={field} type="text" maxLength={300} value={form.note} onChange={set("note")} />
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, margin: "6px 0 14px" }}>
          <input type="checkbox" checked={form.auto} onChange={set("auto")} /> Automatic billing on for this school
        </label>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button style={btn()} disabled={busy} onClick={save}>Save plan</button>
          <button style={btn("ghost")} disabled={busy || !data?.settings?.nextDue} onClick={() => run(() => api.post(`/finance/institutions/${tenantKey}/billing/invoice-now`), "Invoice made. The school sees it now.")}>Make the invoice now</button>
          {!askSkip && <button style={btn("ghost")} disabled={busy || !data?.settings?.nextDue} onClick={() => setAskSkip(true)}>Do not charge this period</button>}
        </div>
        {askSkip && (
          <div style={{ marginTop: 14 }}>
            <label style={lab}>Why is this period not charged? (kept in the audit log)</label>
            <input style={field} type="text" maxLength={250} value={skipReason} onChange={(e) => setSkipReason(e.target.value)} />
            <div style={{ display: "flex", gap: 10 }}>
              <button style={btn("danger")} disabled={busy || !skipReason.trim()} onClick={() => run(() => api.post(`/finance/institutions/${tenantKey}/billing/skip`, { reason: skipReason }), "Done. The due date moved to the next period.").then(() => { setAskSkip(false); setSkipReason(""); })}>Yes, do not charge it</button>
              <button style={btn("ghost")} disabled={busy} onClick={() => setAskSkip(false)}>Cancel</button>
            </div>
          </div>
        )}
      </div>

      {data && (data.events || []).length > 0 && (
        <div style={card}>
          <h3 style={{ marginTop: 0, fontSize: 14 }}>What happened</h3>
          <table style={{ width: "100%", fontSize: 13, borderCollapse: "collapse" }}>
            <tbody>
              {data.events.map((e, i) => (
                <tr key={i} style={{ borderBottom: "1px solid var(--border)" }}>
                  <td style={{ padding: "6px 4px", whiteSpace: "nowrap", color: "var(--text-muted)" }}>{e.createdAt ? new Date(e.createdAt).toLocaleString("en-GB") : ""}</td>
                  <td style={{ padding: "6px 4px" }}>{e.kind}</td>
                  <td style={{ padding: "6px 4px" }}>{e.detail || e.ref}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <BillingPricesCard api={api} />
    </div>
  );
}

/* the price list: one for every school */
function BillingPricesCard({ api }) {
  const [p, setP] = useState(null);
  const [overview, setOverview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const load = useCallback(async () => {
    try {
      const r = await api.get("/finance/billing/prices");
      const v = r.data.prices;
      setP({ ...v, terms: v.terms.join(", "), reminderDays: v.reminderDays.join(", "), smsBundles: v.smsBundles.map((b) => ({ sms: String(b.sms), price: String(b.price) })) });
    } catch (err) { setMsg({ tone: "error", text: err.response?.data?.message || "Could not load the price list" }); }
  }, [api]);
  useEffect(() => { load(); }, [load]);
  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      await api.put("/finance/billing/prices", {
        ...p, creditUnitPrice: Number(p.creditUnitPrice || 0), aiTopupMin: Number(p.aiTopupMin || 0),
        terms: String(p.terms).split(/[,\s]+/).filter(Boolean), reminderDays: String(p.reminderDays).split(/[,\s]+/).filter(Boolean).map(Number),
        smsBundles: p.smsBundles.filter((b) => b.sms && b.price).map((b) => ({ sms: Number(b.sms), price: Number(b.price) })),
      });
      setMsg({ tone: "ok", text: "Price list saved for every school." });
      load();
    } catch (err) { setMsg({ tone: "error", text: err.response?.data?.message || "Could not save the price list" }); }
    finally { setBusy(false); }
  };
  const loadOverview = async () => {
    try { setOverview((await api.get("/finance/billing/overview")).data.schools || []); }
    catch (err) { setMsg({ tone: "error", text: err.response?.data?.message || "Could not load the overview" }); }
  };
  if (!p) return <div style={card}><Msg msg={msg} />Loading the price list…</div>;
  const set = (k) => (e) => setP((x) => ({ ...x, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const setBundle = (i, k) => (e) => setP((x) => ({ ...x, smsBundles: x.smsBundles.map((b, j) => (j === i ? { ...b, [k]: e.target.value } : b)) }));
  return (
    <div style={card}>
      <h3 style={{ marginTop: 0, fontSize: 14 }}>Price list for every school (paid in the app with M-Pesa)</h3>
      <Msg msg={msg} />
      <div style={grid}>
        <div><label style={lab}>Exam credit price (KSh each, 0 = not sold in the app)</label><input style={field} type="number" min="0" value={p.creditUnitPrice} onChange={set("creditUnitPrice")} /></div>
        <div><label style={lab}>Smallest AI-marking top-up (KSh)</label><input style={field} type="number" min="10" value={p.aiTopupMin} onChange={set("aiTopupMin")} /></div>
        <div><label style={lab}>Term start days (month-day, e.g. 01-06, 05-02, 08-26)</label><input style={field} type="text" value={p.terms} onChange={set("terms")} /></div>
        <div><label style={lab}>Reminders, days before the due date</label><input style={field} type="text" value={p.reminderDays} onChange={set("reminderDays")} /></div>
      </div>
      <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, margin: "0 0 12px" }}>
        <input type="checkbox" checked={!!p.aiTopupEnabled} onChange={set("aiTopupEnabled")} /> Schools can top up their AI-marking wallet in the app
      </label>
      <div style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 6 }}>SMS bundles (used after the month's SMS allowance; never expire)</div>
      {p.smsBundles.map((b, i) => (
        <div key={i} style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input style={{ ...field, maxWidth: 160 }} type="number" min="1" placeholder="Messages" value={b.sms} onChange={setBundle(i, "sms")} />
          <input style={{ ...field, maxWidth: 160 }} type="number" min="1" placeholder="Price KSh" value={b.price} onChange={setBundle(i, "price")} />
          <button style={{ ...btn("ghost"), marginBottom: 10 }} onClick={() => setP((x) => ({ ...x, smsBundles: x.smsBundles.filter((_, j) => j !== i) }))}>Remove</button>
        </div>
      ))}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
        {p.smsBundles.length < 8 && <button style={btn("ghost")} onClick={() => setP((x) => ({ ...x, smsBundles: [...x.smsBundles, { sms: "", price: "" }] }))}>Add an SMS bundle</button>}
        <button style={btn()} disabled={busy} onClick={save}>Save price list</button>
        <button style={btn("ghost")} onClick={loadOverview}>Show every school's billing</button>
      </div>
      {overview && (
        <table style={{ width: "100%", fontSize: 13, borderCollapse: "collapse", marginTop: 16 }}>
          <thead><tr style={{ textAlign: "left", color: "var(--text-muted)" }}><th style={{ padding: 6 }}>School</th><th style={{ padding: 6 }}>Now</th><th style={{ padding: 6 }}>Due</th><th style={{ padding: 6 }}>Amount</th><th style={{ padding: 6 }}>Automatic</th></tr></thead>
          <tbody>
            {overview.length === 0 && <tr><td colSpan={5} style={{ padding: 12, color: "var(--text-muted)" }}>No school has a billing plan yet.</td></tr>}
            {overview.map((s) => (
              <tr key={s.tenantKey} style={{ borderTop: "1px solid var(--border)" }}>
                <td style={{ padding: 6 }}>{s.tenantKey}</td>
                <td style={{ padding: 6, color: (STAGE_TEXT[s.stage] || STAGE_TEXT.none)[1] }}>{s.error ? "Could not read" : (STAGE_TEXT[s.stage] || STAGE_TEXT.none)[0]}</td>
                <td style={{ padding: 6 }}>{day(s.due || s.nextDue)}</td>
                <td style={{ padding: 6 }}>{s.amount != null ? ksh(s.amount) : "—"}</td>
                <td style={{ padding: 6 }}>{s.auto ? "On" : "Off"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
