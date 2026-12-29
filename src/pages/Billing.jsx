import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CreditCard, Smartphone, Receipt, FileDown, LogOut, MessageSquare, Coins, Bot, CheckCircle2, ArrowLeft, Wallet, X } from "lucide-react";
import API, { clearApiCache } from "../api";
import { Screen, Panel, Button, Badge, StatusCard } from "../components/dashboard/DashboardKit";
import { ensureThemeTokens } from "../utils/themeTokens";
import { signOut } from "../utils/signOut";
import { PayAmount, WalletCard } from "../components/wallet/WalletPay";
import { amountOk, readAmount } from "../utils/walletPay";
import useDoravoWallet from "../utils/useDoravoWallet";
import ReferralCard from "../components/referrals/ReferralCard"; // this school's referral code + rewards

/* =========================================================================
   SUBSCRIPTION & PAYMENTS (update 68) — /billing, the school admin only (Settings hub).
   The school's Doravo plan, its open invoices (renewals made by Doravo and invoices from Doravo Finance), and
   M-Pesa payment for each: the prompt goes to the admin's phone, the receipt is made by itself and a locked
   school opens again at once. The admin can also buy exam credits, AI-marking money and SMS bundles here (only
   what Doravo Finance has priced). Outside AdminLayout, so it still works when the school is paused.
   update 71: before every M-Pesa prompt the admin types the amount (at least the price minus the school's Doravo
   wallet; more goes into the wallet) or pays from the wallet. The wallet is shared with the Marketplace.
   API: /api/billing (backend routes/billing.js, utils/billing), /api/billing/wallet (routes/wallet.hooks.js).
========================================================================= */
const errText = (e, fb = "Something went wrong. Try again.") => e?.response?.data?.message || (e?.message && !/status code/i.test(e.message) ? e.message : fb);
const ksh = (n) => `KSh ${Number(n || 0).toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;
const day = (d) => (d ? new Date(`${String(d).slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "—");
const readUser = () => { try { return JSON.parse(localStorage.getItem("user") || "{}"); } catch { return {}; } };

const STAGE = {
  none: null,
  ok: { tone: "success", text: "Paid up. Thank you." },
  due_soon: { tone: "info", text: "Your next payment is due soon." },
  grace: { tone: "warning", text: "Your payment is overdue. Pay now to keep everything working." },
  held: { tone: "warning", text: "Your payment is overdue. Doravo is keeping the school open for now." },
  readonly: { tone: "danger", text: "The school is read-only until the payment arrives. Pay now and it opens at once." },
  blocked: { tone: "danger", text: "The school is paused. Only you can sign in. Pay now and everything opens again at once." },
};

async function download(url, name) {
  const r = await API.get(url, { responseType: "blob" });
  const href = window.URL.createObjectURL(r.data);
  const a = document.createElement("a");
  a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => window.URL.revokeObjectURL(href), 4000);
}

function Row({ label, value, strong }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "6px 0", borderBottom: "1px solid var(--border)", fontSize: 14 }}>
      <span style={{ color: "var(--text-muted)" }}>{label}</span>
      <span style={{ fontWeight: strong ? 700 : 500, textAlign: "right" }}>{value}</span>
    </div>
  );
}

export default function Billing() {
  ensureThemeTokens();
  const navigate = useNavigate();
  const [info, setInfo] = useState(null);
  const [loadErr, setLoadErr] = useState("");
  const [phone, setPhone] = useState(() => readUser().phone || "");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  const [pending, setPending] = useState(null); // { paymentId, what }
  const [credits, setCredits] = useState("100");
  const [aiAmount, setAiAmount] = useState("");
  const [checkout, setCheckout] = useState(null); // update 71: { key, title, price, invoiceId? | body? }
  const [payAmount, setPayAmount] = useState("");
  const [wallet, reloadWallet] = useDoravoWallet(API, "/billing/wallet");
  const poll = useRef(null);

  const load = useCallback(async () => {
    try {
      const r = (await API.get("/billing", { params: { t: Date.now() } })).data;
      setInfo(r); setLoadErr("");
      return r;
    } catch (e) { setLoadErr(errText(e, "Could not load Subscription & payments.")); return null; }
  }, []);
  useEffect(() => { load(); return () => clearInterval(poll.current); }, [load]);

  // while an M-Pesa prompt is open, look every 5 seconds (3 minutes at most)
  const follow = (paymentId, what) => {
    setPending({ paymentId, what });
    clearInterval(poll.current);
    let n = 0;
    poll.current = setInterval(async () => {
      n += 1;
      let p = null;
      try { p = (await API.get(`/billing/payments/${paymentId}`)).data.payment; } catch { p = null; }
      if (p && p.status === "paid") {
        clearInterval(poll.current); setPending(null);
        try { clearApiCache && clearApiCache(); } catch { /* ignore */ }
        try { window.dispatchEvent(new CustomEvent("doravo:billing", { detail: { code: "PAID" } })); } catch { /* old browser */ }
        setMsg({ tone: "success", text: `Payment received${p.receipt ? ` (M-Pesa ${p.receipt})` : ""}. Thank you. Your receipt is below. Anything extra is in the school's Doravo wallet.` });
        load(); reloadWallet();
      } else if ((p && ["failed", "cancelled"].includes(p.status)) || n > 36) {
        clearInterval(poll.current); setPending(null);
        setMsg({ tone: "warning", text: p && p.status !== "pending" ? `The payment was not completed${p.note ? ` (${p.note})` : ""}. Try again.` : "No answer from M-Pesa yet. If you paid, the receipt shows here in a few minutes." });
        load(); reloadWallet();
      }
    }, 5000);
  };

  // update 71: Pay / Buy first opens the checkout (amount + wallet); the prompt goes only from there
  const open = (c) => { setCheckout(c); setPayAmount(""); setMsg(null); reloadWallet(); window.scrollTo?.({ top: 0, behavior: "smooth" }); };
  const pay = (invoice) => open({ key: `pay-${invoice.id}`, title: `Invoice ${invoice.number}`, price: invoice.amount, invoiceId: invoice.id, number: invoice.number });
  const buy = (body, key, title, price) => open({ key, title, price, body });
  const sendCheckout = async (fromWallet) => {
    const c = checkout;
    if (!c) return;
    setBusy(fromWallet ? "wallet" : "mpesa"); setMsg(null);
    const extra = fromWallet ? { useWallet: true } : { phone, payAmount: readAmount(payAmount) };
    try {
      const r = c.invoiceId
        ? (await API.post("/billing/pay", { invoiceId: c.invoiceId, ...extra })).data
        : (await API.post("/billing/buy", { ...c.body, ...extra })).data;
      setCheckout(null);
      setMsg({ tone: r.status === "manual" ? "info" : "success", text: r.message });
      if (r.status === "pending") follow(r.paymentId, c.number || r.invoiceNumber);
      if (r.status === "paid") {
        try { clearApiCache && clearApiCache(); } catch { /* ignore */ }
        try { window.dispatchEvent(new CustomEvent("doravo:billing", { detail: { code: "PAID" } })); } catch { /* old browser */ }
      }
      load(); reloadWallet();
    } catch (e) { setMsg({ tone: "warning", text: errText(e) }); reloadWallet(); } finally { setBusy(""); }
  };

  if (!info) {
    return <Screen><div style={{ padding: "24px 0" }}><StatusCard loading={!loadErr} error={loadErr || null} title={loadErr ? "Subscription & payments" : undefined} message={loadErr}>
      {loadErr && <Button onClick={load}>Try again</Button>}</StatusCard></div></Screen>;
  }

  const st = info.state || { stage: "none" };
  const banner = STAGE[st.stage];
  const paused = st.stage === "blocked";
  const shop = info.shop || {};
  const canBuy = shop.creditUnitPrice > 0 || shop.aiTopupEnabled || (shop.smsBundles || []).length > 0;
  const phoneField = (
    <label className="dc-field" style={{ marginBottom: 12 }}>
      <span className="dc-field-label">M-Pesa number that will pay</span>
      <input className="dc-input" inputMode="tel" placeholder="0712 345 678" value={phone} onChange={(e) => setPhone(e.target.value)} data-testid="billing-phone" />
    </label>
  );

  return (
    <Screen>
      <div style={{ width: "100%", padding: "20px 0 48px" }}>
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 22 }}>Subscription &amp; payments</h1>
            <p style={{ margin: "4px 0 0", color: "var(--text-muted)", fontSize: 14 }}>Pay Doravo with M-Pesa. The receipt is made by itself.</p>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {!paused && <Button Icon={ArrowLeft} onClick={() => navigate("/dashboard")}>Back to my school</Button>}
            <Button Icon={LogOut} onClick={() => signOut()}>Sign out</Button>
          </div>
        </header>

        {banner && <div className="dc-alert" data-tone={banner.tone} role="status" style={{ marginBottom: 12 }} data-testid="billing-stage"><span>{banner.text}</span></div>}
        {msg && <div className="dc-alert" data-tone={msg.tone} role="status" style={{ marginBottom: 12 }} data-testid="billing-msg"><span>{msg.text}</span></div>}
        {pending && <div className="dc-alert" data-tone="info" role="status" style={{ marginBottom: 12 }}><span><Smartphone size={15} /> Check your phone and enter your M-Pesa PIN. This page updates by itself.</span></div>}
        {!info.mpesa && <div className="dc-alert" data-tone="info" role="status" style={{ marginBottom: 12 }}><span>The M-Pesa prompt is not switched on yet. Pressing Pay shows how to pay Doravo directly.</span></div>}

        {checkout && (
          <div style={{ marginBottom: 16 }}>
            <Panel title={`Pay: ${checkout.title}`} Icon={Smartphone} desc={`Price ${ksh(checkout.price)}. Type how much to pay with M-Pesa: at least the price minus the school's Doravo wallet. Anything more stays in the wallet for next time.`}
              actions={<Button size="sm" variant="ghost" Icon={X} onClick={() => setCheckout(null)}>Cancel</Button>} data-testid="billing-checkout">
              <div style={{ display: "grid", gap: 12, maxWidth: 460 }}>
                <PayAmount key={checkout.key} price={checkout.price} wallet={wallet} amount={payAmount} setAmount={setPayAmount} onPayFromWallet={() => sendCheckout(true)} walletBusy={busy === "wallet"} disabled={!!busy} />
                {phoneField}
                <Button variant="primary" Icon={Smartphone} loading={busy === "mpesa"} disabled={!!busy || !!pending || !phone.trim() || !amountOk(checkout.price, wallet, payAmount)} onClick={() => sendCheckout(false)} data-testid="checkout-mpesa">
                  Send the M-Pesa prompt for {ksh(readAmount(payAmount) || checkout.price)}
                </Button>
              </div>
            </Panel>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
          <Panel title="To pay" Icon={CreditCard} desc={info.open.length ? "Pay each invoice with M-Pesa." : "Nothing to pay right now."}>
            {info.open.map((inv) => (
              <div key={inv.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--border)" }} data-testid="open-invoice">
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
                  <b>{inv.number}</b>
                  <span style={{ fontWeight: 700 }}>{ksh(inv.amount)}</span>
                </div>
                <div style={{ fontSize: 13, color: "var(--text-muted)", margin: "2px 0 8px" }}>{inv.label}{inv.due ? ` · due ${day(inv.due)}` : ""}</div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <Button variant="primary" size="sm" Icon={Smartphone} disabled={!!busy || !!pending} onClick={() => pay(inv)} data-testid="pay-btn">Pay {ksh(inv.amount)}</Button>
                  <Button size="sm" Icon={FileDown} onClick={() => download(`/billing/invoices/${inv.id}/pdf`, `${inv.number}.pdf`).catch(() => setMsg({ tone: "warning", text: "Could not download the invoice." }))}>Invoice PDF</Button>
                </div>
              </div>
            ))}
          </Panel>

          <Panel title="Your plan" Icon={Receipt}>
            {info.plan ? (
              <>
                <Row label="Plan" value={info.plan.label} />
                <Row label={info.plan.planType.startsWith("per_learner") ? "Price per learner" : "Price"} value={ksh(info.plan.rate)} />
                {info.plan.planType.startsWith("per_learner") && <Row label="Active learners now" value={info.plan.learners} />}
                <Row label="Next due date" value={day(info.plan.nextDue)} strong />
                {info.plan.auto && <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "10px 0 0" }}>
                  If a payment is late: {info.plan.graceDays} day(s) when everything still works, then {info.plan.readonlyDays} day(s) read-only, then the school is paused until it is paid. Exams in progress are never stopped.
                </p>}
              </>
            ) : <p style={{ margin: 0 }}>Doravo has not set a plan for your school yet. Invoices from Doravo Finance still show here.</p>}
            {info.sms && <div style={{ marginTop: 12 }}>
              <Row label="SMS this month" value={info.sms.quota ? `${info.sms.used} of ${info.sms.quota}` : `${info.sms.used} (no limit)`} />
              {info.sms.bundle > 0 && <Row label="SMS bundle left" value={info.sms.bundle} />}
            </div>}
          </Panel>

          <Panel title="Doravo wallet" Icon={Wallet} desc="The school's money with Doravo. Pay invoices, exam credits, AI marking, SMS and marketplace items from it, with no M-Pesa prompt." data-testid="billing-wallet">
            <WalletCard api={API} path="/billing/wallet" wallet={wallet} reload={reloadWallet} defaultPhone={phone} compact />
          </Panel>

          <div style={{ marginTop: 16 }}>
            <ReferralCard
              load={() => API.get("/referrals/mine/school").then((r) => r.data)}
              title="Refer another school"
              shareText={`Hello! We use Doravo at our school for exams, reports and fees. You can open your own Doravo school here:`}
            />
          </div>
        </div>

        {canBuy && !paused && (
          <div style={{ marginTop: 16 }}>
            <Panel title="Buy more" Icon={Coins} desc="Paid with M-Pesa or from the school's Doravo wallet. What you buy is added at once.">
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 16 }}>
                {shop.creditUnitPrice > 0 && (
                  <div>
                    <div style={{ fontWeight: 600, marginBottom: 6, display: "flex", gap: 6, alignItems: "center" }}><Coins size={15} /> Exam credits ({ksh(shop.creditUnitPrice)} each)</div>
                    <input className="dc-input" type="number" min="1" step="1" value={credits} onChange={(e) => setCredits(e.target.value)} aria-label="Number of exam credits" />
                    <div style={{ marginTop: 8 }}><Button variant="primary" size="sm" disabled={!!busy || !!pending || !(Number(credits) >= 1)} onClick={() => buy({ kind: "credits", quantity: Number(credits) }, "credits", `${Number(credits)} exam credits`, Number(credits || 0) * shop.creditUnitPrice)}>Pay {ksh(Number(credits || 0) * shop.creditUnitPrice)}</Button></div>
                  </div>
                )}
                {shop.aiTopupEnabled && (
                  <div>
                    <div style={{ fontWeight: 600, marginBottom: 6, display: "flex", gap: 6, alignItems: "center" }}><Bot size={15} /> AI marking wallet (from {ksh(shop.aiTopupMin)})</div>
                    <input className="dc-input" type="number" min={shop.aiTopupMin} step="1" value={aiAmount} placeholder={String(shop.aiTopupMin)} onChange={(e) => setAiAmount(e.target.value)} aria-label="Top-up amount" />
                    <div style={{ marginTop: 8 }}><Button variant="primary" size="sm" disabled={!!busy || !!pending || !(Number(aiAmount) >= shop.aiTopupMin)} onClick={() => buy({ kind: "ai_topup", amount: Number(aiAmount) }, "ai", "AI marking money", Number(aiAmount))}>Pay {ksh(aiAmount || 0)}</Button></div>
                  </div>
                )}
                {(shop.smsBundles || []).length > 0 && (
                  <div>
                    <div style={{ fontWeight: 600, marginBottom: 6, display: "flex", gap: 6, alignItems: "center" }}><MessageSquare size={15} /> SMS bundles (never expire)</div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {shop.smsBundles.map((b, i) => (
                        <Button key={i} size="sm" disabled={!!busy || !!pending} onClick={() => buy({ kind: "sms", bundle: i }, `sms-${i}`, `${b.sms.toLocaleString("en-KE")} SMS bundle`, b.price)}>{b.sms.toLocaleString("en-KE")} SMS · {ksh(b.price)}</Button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </Panel>
          </div>
        )}

        <div style={{ marginTop: 16 }}>
          <Panel title="Paid and receipts" Icon={CheckCircle2}>
            {info.history.length === 0 && <p style={{ margin: 0, color: "var(--text-muted)" }}>No payments yet.</p>}
            {info.history.map((h) => (
              <div key={h.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", padding: "8px 0", borderBottom: "1px solid var(--border)", flexWrap: "wrap" }}>
                <div>
                  <b>{h.number}</b> <span style={{ color: "var(--text-muted)", fontSize: 13 }}>{h.label}</span>
                  <div style={{ fontSize: 13, color: "var(--text-muted)" }}>{ksh(h.amount)}{h.paidAt ? ` · paid ${new Date(h.paidAt).toLocaleDateString("en-GB")}` : ""}</div>
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <Badge tone={h.status === "paid" ? "success" : "neutral"}>{h.status === "paid" ? "Paid" : "Cancelled"}</Badge>
                  {h.receiptId && <Button size="sm" Icon={FileDown} onClick={() => download(`/billing/receipts/${h.receiptId}/pdf`, `${h.receiptNumber || "receipt"}.pdf`).catch(() => setMsg({ tone: "warning", text: "Could not download the receipt." }))}>Receipt</Button>}
                </div>
              </div>
            ))}
          </Panel>
        </div>
      </div>
    </Screen>
  );
}
