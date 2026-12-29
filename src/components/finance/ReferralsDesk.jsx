import React, { useCallback, useEffect, useState } from "react";
import { Gift, Link2, Copy, Check, Plus, RefreshCw, Coins, Wallet, Ban } from "lucide-react";
import { Panel, Button, Badge, MetricStrip, StatusCard, Skeleton, useConfirm } from "../dashboard/DashboardKit";

/* =========================================================================
   Finance → "Referrals"
   Every school, Teacher Docs teacher and partner has a shareable Doravo
   link (…?ref=CODE). Clicks, sign-ups and conversions (a school paid, or
   a teacher paid for their first document) are recorded server-side.
   A conversion creates a PENDING reward: approve it here, then pay by
   M-Pesa (type the code), credit a teacher's Doravo wallet, or give a
   school exam credits (the existing credits/issue endpoint).
   Backend: /api/finance/referrals/* (controllers/referralsFinance.controller.js).
========================================================================= */

const when = (d) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
const ksh = (n) => `KES ${Number(n || 0).toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;
const num = (n) => Number(n || 0).toLocaleString("en-KE");
const errOf = (e, fb) => e?.response?.data?.message || fb;
const OWNER_LABEL = { school: "School", teacher: "Teacher Docs teacher", partner: "Partner" };
const STATUS_TONE = { pending: "warning", approved: "info", paid: "success", rejected: "danger" };

export const referralLink = (code, targetPath) => {
  const path = targetPath && String(targetPath).startsWith("/") ? targetPath : "/start-school";
  return `${window.location.origin}${path}${path.includes("?") ? "&" : "?"}ref=${encodeURIComponent(code)}`;
};
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    const ta = document.createElement("textarea");
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch { /* ignore */ }
    ta.remove(); return true;
  }
}

export default function ReferralsDesk({ api }) {
  const ask = useConfirm();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState(null); // { tone, text }
  const [form, setForm] = useState({ label: "", contact: "", targetPath: "/start-school" });
  const [copied, setCopied] = useState("");
  const [payFor, setPayFor] = useState(null); // reward id being paid
  const [payRef, setPayRef] = useState("");
  const [creditsFor, setCreditsFor] = useState(null);
  const [creditQty, setCreditQty] = useState("");

  const load = useCallback(() => {
    api.get("/finance/referrals/overview").then((r) => { setData(r.data); setError(""); })
      .catch((e) => setError(errOf(e, "Could not load referrals.")));
  }, [api]);
  useEffect(() => { load(); }, [load]);

  const act = async (key, fn, okText) => {
    setBusy(key); setNote(null);
    try { await fn(); setNote({ tone: "success", text: okText }); load(); }
    catch (e) { setNote({ tone: "bad", text: errOf(e, "That did not work.") }); }
    finally { setBusy(""); }
  };

  const createCode = (e) => {
    e.preventDefault();
    act("create", async () => {
      const r = await api.post("/finance/referrals/codes", form);
      setForm({ label: "", contact: "", targetPath: "/start-school" });
      if (r.data.code) await copyText(referralLink(r.data.code.code, r.data.code.targetPath));
    }, "Partner code created. Its link is on your clipboard.");
  };

  const giveCredits = (reward) => act(`credits-${reward.id}`, async () => {
    const qty = Math.floor(Number(creditQty));
    if (!(qty > 0)) throw new Error("Type how many exam credits to give.");
    await api.post(`/finance/institutions/${encodeURIComponent(reward.ownerId)}/credits/issue`, {
      creditQuantity: qty, confirm: true, notes: `Referral reward ${reward.code} (reward #${reward.id})`,
    });
    await api.post(`/finance/referrals/rewards/${reward.id}/pay`, { payoutRef: `credits:${qty}` });
    setCreditsFor(null); setCreditQty("");
  }, "Exam credits given and the reward marked paid.");

  if (error && !data) return <StatusCard error title="Could not load referrals" message={error} />;
  if (!data) return <Skeleton h={320} />;
  const { totals, amounts } = data;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {note && <div className="fin-doc" role="status"><span>{note.text}</span><Button size="sm" variant="ghost" onClick={() => setNote(null)}>Dismiss</Button></div>}
      <MetricStrip items={[
        { label: "Referral codes", value: num(totals.codes), Icon: Link2, foot: "schools, teachers & partners" },
        { label: "Rewards waiting", value: num(totals.pending + totals.approved), Icon: Gift, foot: `${ksh(totals.dueKes)} still to pay` },
        { label: "Paid out", value: ksh(totals.paidKes), Icon: Coins, foot: "approved referrals" },
        { label: "Reward per school", value: ksh(amounts.school), Icon: Gift, foot: "when a referred school pays" },
        { label: "Reward per teacher", value: ksh(amounts.teacher), Icon: Wallet, foot: "on their first paid document" },
      ]} />

      <Panel title="Partner / campaign code" Icon={Plus} desc="For agents, ambassadors or a WhatsApp/Facebook campaign. Schools and teachers get their own codes automatically on their account pages.">
        <form onSubmit={createCode} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end" }}>
          <label className="dc-field"><span className="dc-field-label">Name (the code is made from it)</span>
            <input className="dc-input" value={form.label} maxLength={80} placeholder="e.g. Maina — WhatsApp" required onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} /></label>
          <label className="dc-field"><span className="dc-field-label">Phone / contact for payout</span>
            <input className="dc-input" value={form.contact} maxLength={120} placeholder="0712 345 678" onChange={(e) => setForm((f) => ({ ...f, contact: e.target.value }))} /></label>
          <label className="dc-field"><span className="dc-field-label">Link opens</span>
            <select className="dc-select" value={form.targetPath} onChange={(e) => setForm((f) => ({ ...f, targetPath: e.target.value }))}>
              <option value="/start-school">Start a school (/start-school)</option>
              <option value="/">Home page (/)</option>
              <option value="/schemes">Teacher Docs (/schemes)</option>
            </select></label>
          <Button type="submit" variant="primary" Icon={Plus} loading={busy === "create"}>Create code & copy link</Button>
          <Button type="button" Icon={RefreshCw} onClick={load}>Refresh</Button>
        </form>
      </Panel>

      <Panel title="Rewards to approve and pay" Icon={Gift} desc="A reward is created when a referred school pays (or converts from a demo) or a referred teacher pays for their first document. Nothing is paid until you approve it here.">
        <div className="dc-table-wrap" style={{ maxHeight: 430 }}>
          <table className="dc-table" aria-label="Referral rewards">
            <thead><tr><th>When</th><th>Reward</th><th>Referrer earns</th><th>For</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {(data.rewards || []).map((r) => (
                <tr key={r.id}>
                  <td className="dc-num" style={{ whiteSpace: "nowrap" }}>{when(r.createdAt)}</td>
                  <td><b>{ksh(r.amount)}</b><div className="dc-muted" style={{ fontSize: 12 }}>{r.code}</div></td>
                  <td>{r.ownerLabel || r.ownerId || "—"}<div className="dc-muted" style={{ fontSize: 12 }}>{OWNER_LABEL[r.ownerType] || r.ownerType}{r.ownerContact ? ` · ${r.ownerContact}` : ""}</div></td>
                  <td>{r.referredLabel || r.referredKey}<div className="dc-muted" style={{ fontSize: 12 }}>{r.referredType === "school" ? "New school" : "New teacher"}</div></td>
                  <td><Badge tone={STATUS_TONE[r.status] || "info"}>{r.status}</Badge>{r.payoutRef && <div className="dc-muted dc-num" style={{ fontSize: 12 }}>{r.payoutRef}</div>}</td>
                  <td>
                    {r.status === "pending" && (
                      <span style={{ display: "inline-flex", gap: 6, flexWrap: "wrap" }}>
                        <Button size="sm" variant="primary" Icon={Check} loading={busy === `ap-${r.id}`}
                          onClick={() => act(`ap-${r.id}`, () => api.post(`/finance/referrals/rewards/${r.id}/approve`, {}), "Reward approved. Now pay it when ready.")}>Approve</Button>
                        <Button size="sm" variant="danger" Icon={Ban} loading={busy === `rj-${r.id}`}
                          onClick={async () => { if (await ask(`Reject the ${ksh(r.amount)} reward for ${r.ownerLabel || r.code}?`, { danger: true, confirmLabel: "Reject reward" })) act(`rj-${r.id}`, () => api.post(`/finance/referrals/rewards/${r.id}/reject`, {}), "Reward rejected."); }}>Reject</Button>
                      </span>
                    )}
                    {r.status === "approved" && payFor !== r.id && creditsFor !== r.id && (
                      <span style={{ display: "inline-flex", gap: 6, flexWrap: "wrap" }}>
                        <Button size="sm" variant="primary" onClick={() => { setPayFor(r.id); setPayRef(""); }}>Pay by M-Pesa…</Button>
                        {r.ownerType === "teacher" && (
                          <Button size="sm" Icon={Wallet} loading={busy === `wl-${r.id}`}
                            onClick={() => act(`wl-${r.id}`, async () => { const res = await api.post(`/finance/referrals/rewards/${r.id}/pay`, { creditWallet: true }); if (res.data.walletNote) setNote({ tone: "success", text: res.data.walletNote }); }, "Paid into the teacher's Doravo wallet.")}>Credit wallet</Button>
                        )}
                        {r.ownerType === "school" && r.ownerId && (
                          <Button size="sm" Icon={Coins} onClick={() => { setCreditsFor(r.id); setCreditQty(""); }}>Give exam credits…</Button>
                        )}
                      </span>
                    )}
                    {r.status === "approved" && payFor === r.id && (
                      <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                        <input className="dc-input" style={{ width: 160 }} placeholder="M-Pesa code" value={payRef} maxLength={40} onChange={(e) => setPayRef(e.target.value)} />
                        <Button size="sm" variant="primary" loading={busy === `pay-${r.id}`}
                          onClick={() => act(`pay-${r.id}`, () => api.post(`/finance/referrals/rewards/${r.id}/pay`, { payoutRef: payRef.trim() }).then(() => setPayFor(null)), "Reward marked paid.")}>Record payment</Button>
                        <Button size="sm" variant="ghost" onClick={() => setPayFor(null)}>Cancel</Button>
                      </span>
                    )}
                    {r.status === "approved" && creditsFor === r.id && (
                      <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                        <input className="dc-input" style={{ width: 110 }} inputMode="numeric" placeholder="Credits" value={creditQty} onChange={(e) => setCreditQty(e.target.value)} />
                        <Button size="sm" variant="primary" Icon={Coins} loading={busy === `credits-${r.id}`} onClick={() => giveCredits(r)}>Give credits</Button>
                        <Button size="sm" variant="ghost" onClick={() => setCreditsFor(null)}>Cancel</Button>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {!(data.rewards || []).length && <tr><td colSpan={6}>No rewards yet. The first one appears here when a referred school pays or a referred teacher pays for a document.</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="All codes" Icon={Link2} desc="Share a code's link anywhere — WhatsApp, SMS, a poster QR. Clicks, sign-ups and conversions are counted per code.">
        <div className="dc-table-wrap" style={{ maxHeight: 430 }}>
          <table className="dc-table" aria-label="Referral codes">
            <thead><tr><th>Code</th><th>Owner</th><th>Link</th><th>Clicks</th><th>Sign-ups</th><th>Converted</th><th>On</th></tr></thead>
            <tbody>
              {(data.codes || []).map((c) => (
                <tr key={c.id}>
                  <td className="dc-num"><b>{c.code}</b></td>
                  <td>{c.ownerLabel || c.ownerId || "—"}<div className="dc-muted" style={{ fontSize: 12 }}>{OWNER_LABEL[c.ownerType] || c.ownerType}{c.ownerContact ? ` · ${c.ownerContact}` : ""}</div></td>
                  <td>
                    <Button size="sm" variant="ghost" Icon={copied === c.code ? Check : Copy}
                      onClick={async () => { await copyText(referralLink(c.code, c.targetPath)); setCopied(c.code); setTimeout(() => setCopied(""), 2000); }}>
                      {copied === c.code ? "Copied" : "Copy link"}
                    </Button>
                  </td>
                  <td className="dc-num">{num(c.clicks)}</td>
                  <td className="dc-num">{num(c.signups)}</td>
                  <td className="dc-num">{num(c.conversions)}</td>
                  <td>
                    <Button size="sm" variant="ghost" loading={busy === `tg-${c.id}`}
                      onClick={() => act(`tg-${c.id}`, () => api.post(`/finance/referrals/codes/${c.id}/toggle`, { active: !c.active }), c.active ? "Code switched off." : "Code switched on.")}>
                      {c.active ? <Badge tone="success">active</Badge> : <Badge tone="danger">off</Badge>}
                    </Button>
                  </td>
                </tr>
              ))}
              {!(data.codes || []).length && <tr><td colSpan={7}>No codes yet — create a partner code above, or wait for a school/teacher to open their referral page.</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Latest referral activity" Icon={Gift}>
        <div className="dc-table-wrap" style={{ maxHeight: 340 }}>
          <table className="dc-table" aria-label="Referral events">
            <thead><tr><th>When</th><th>Event</th><th>Code</th><th>Who</th></tr></thead>
            <tbody>
              {(data.events || []).map((e) => (
                <tr key={e.id}>
                  <td className="dc-num" style={{ whiteSpace: "nowrap" }}>{when(e.createdAt)}</td>
                  <td>{e.eventType === "click" ? "Link opened" : e.eventType === "signup" ? "Signed up" : "Converted (paid)"}</td>
                  <td className="dc-num">{e.code}</td>
                  <td>{e.referredLabel || e.referredKey || (e.visitorId ? `visitor ${String(e.visitorId).slice(0, 8)}…` : "—")}</td>
                </tr>
              ))}
              {!(data.events || []).length && <tr><td colSpan={4}>Nothing yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
