import React, { useEffect, useRef, useState } from "react";
import { Wallet, Smartphone, Plus, Clock3, CheckCircle2, AlertTriangle } from "lucide-react";
import { Button } from "../dashboard/DashboardKit";
import { checkPay, checkTopup, payHint, kshText, WALLET_NOTE, MOVE_LABEL } from "../../utils/walletPay";

/* =========================================================================
   Doravo wallet (update 71) — shared by Marketplace, Subscription & payments, Teacher Docs and Live Classes.
     <PayAmount>   before every M-Pesa prompt: the amount to pay (at least price − wallet, more is fine)
                   and "Pay from wallet" when the wallet covers the price.
     <WalletCard>  the balance, "Top up wallet" (plain, from the smallest top up), recent movements and
                   the note that wallet money never expires (refunds only through Doravo Finance).
   `api` is any axios-like client (get/post returning { data }).
========================================================================= */

const CSS = `
.dw-box{display:grid;gap:10px}
.dw-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:999px;background:var(--accent-2-tint,#E7F2F0);color:var(--accent-2,#2F7A72);font-size:13px;font-weight:600;width:fit-content}
.dw-row{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end}
.dw-row .dc-field{flex:1 1 160px;margin:0}
.dw-hint{font-size:12.5px;color:var(--text-muted);margin:0}
.dw-err{font-size:12.5px;color:var(--destructive,#DC2626);margin:0}
.dw-or{font-size:12px;color:var(--text-muted);text-transform:uppercase;letter-spacing:.06em}
.dw-big{font-size:26px;font-weight:800;letter-spacing:-.01em;margin:2px 0 6px}
.dw-list{list-style:none;margin:8px 0 0;padding:0}
.dw-list li{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid var(--border);font-size:13.5px}
.dw-list small{display:block;color:var(--text-muted);font-size:12px}
.dw-plus{color:var(--accent-2,#2F7A72);font-weight:700;white-space:nowrap}
.dw-minus{font-weight:700;white-space:nowrap}
`;
function Styles() { return <style>{CSS}</style>; }

/** The amount box. Controlled: the parent keeps `amount` (a string) and sends it with the M-Pesa request. */
export function PayAmount({ price, wallet, amount, setAmount, onPayFromWallet, walletBusy = false, disabled = false, label = "Amount to pay with M-Pesa" }) {
  const balance = wallet && !wallet.unavailable ? Number(wallet.balance || 0) : 0;
  const c = checkPay(price, balance, amount);
  const first = useRef(true);
  // start with the smallest amount (the price minus the wallet) typed in
  useEffect(() => {
    if (!first.current) return;
    if (wallet === null || wallet === undefined) return;
    first.current = false;
    if (amount === "" || amount === null || amount === undefined) setAmount(String(c.shortfall || c.least));
  }, [wallet]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="dw-box" data-testid="pay-amount">
      <Styles />
      {balance > 0 && <span className="dw-chip" data-testid="wallet-balance"><Wallet size={14} /> Your Doravo wallet: {kshText(balance)}</span>}
      {c.canPayFromWallet && onPayFromWallet && (
        <>
          <Button variant="primary" Icon={Wallet} loading={walletBusy} disabled={disabled || walletBusy} onClick={onPayFromWallet} data-testid="pay-from-wallet">
            Pay {kshText(c.price)} from my wallet
          </Button>
          <span className="dw-or">or pay with M-Pesa</span>
        </>
      )}
      <label className="dc-field" style={{ margin: 0 }}>
        <span className="dc-field-label">{label}</span>
        <input className="dc-input" inputMode="numeric" value={amount} placeholder={String(c.least)} onChange={(e) => setAmount(e.target.value)} aria-describedby="dw-amount-hint" data-testid="pay-amount-input" disabled={disabled} />
      </label>
      {c.error ? <p className="dw-err" role="alert">{c.error}</p> : <p className="dw-hint" id="dw-amount-hint">At least {kshText(c.least)}. {payHint(c)}</p>}
    </div>
  );
}

/** The wallet card: balance, plain top up, recent movements. */
export function WalletCard({ api, path, wallet, reload, canTopup = true, defaultPhone = "", compact = false }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [typedPhone, setPhone] = useState(null); // null = use the account's phone (defaultPhone, may load later)
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [topup, setTopup] = useState(null);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const phone = typedPhone ?? (defaultPhone || "");

  const min = Number((wallet && wallet.minTopup) || 100);
  const c = checkTopup(amount, min);
  const watch = (id, left) => { // looks every 4 s, 45 times (3 minutes)
    timer.current = setTimeout(async () => {
      try {
        const r = (await api.get(`${path}/topups/${id}`)).data;
        if (r.status === "paid") { setTopup(null); setOpen(false); setAmount(""); setMsg({ tone: "ok", text: `${kshText(r.amount)} added${r.receipt ? ` (M-Pesa ${r.receipt})` : ""}. Your wallet now has ${kshText(r.balance)}.` }); reload && reload(); return; }
        if (r.status !== "pending") { setTopup(null); setMsg({ tone: "bad", text: r.failureReason || "The top up did not go through. No money was taken." }); return; }
      } catch { /* weak network: keep looking */ }
      if (left > 1) watch(id, left - 1);
      else { setTopup(null); setMsg({ tone: "warn", text: "No answer from M-Pesa yet. If money left your phone it shows here as soon as M-Pesa confirms." }); }
    }, 4000);
  };
  const send = async () => {
    setBusy(true); setMsg(null);
    try {
      const r = (await api.post(`${path}/topup`, { amount: c.amount, phone })).data;
      setTopup(r); watch(r.topupId, 45);
    } catch (e) { setMsg({ tone: "bad", text: e?.response?.data?.message || "Could not send the M-Pesa prompt. Try again." }); }
    setBusy(false);
  };
  if (!wallet) return <p className="dw-hint">Loading your Doravo wallet…</p>;
  if (wallet.unavailable) return <p className="dw-hint">The Doravo wallet is not available right now. You can still pay with M-Pesa.</p>;
  const rows = (wallet.ledger || []).slice(0, compact ? 5 : 12);
  return (
    <div className="dw-box" data-testid="wallet-card">
      <Styles />
      <div>
        <div className="dw-hint">Balance</div>
        <div className="dw-big" data-testid="wallet-card-balance">{kshText(wallet.balance)}</div>
        <p className="dw-hint">{wallet.refundNote || WALLET_NOTE}</p>
      </div>
      {msg && <div className="dc-alert" data-tone={msg.tone === "ok" ? "success" : msg.tone === "bad" ? "danger" : "warning"} role="status"><span>{msg.tone === "ok" ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />} {msg.text}</span></div>}
      {topup && <div className="dc-alert" data-tone="info" role="status"><span><Clock3 size={14} /> {topup.message || "Check your phone and enter your M-Pesa PIN."} (top up DW{topup.topupId})</span></div>}
      {canTopup && !topup && !open && <Button Icon={Plus} onClick={() => setOpen(true)} data-testid="wallet-topup-open" disabled={wallet.enabled === false}>Top up wallet</Button>}
      {canTopup && !topup && open && (
        <div className="dw-box">
          <div className="dw-row">
            <label className="dc-field"><span className="dc-field-label">Amount (from {kshText(min)})</span>
              <input className="dc-input" inputMode="numeric" value={amount} placeholder={String(min)} onChange={(e) => setAmount(e.target.value)} data-testid="wallet-topup-amount" /></label>
            <label className="dc-field"><span className="dc-field-label">M-Pesa number</span>
              <input className="dc-input" inputMode="tel" value={phone} placeholder="0712 345 678" onChange={(e) => setPhone(e.target.value)} data-testid="wallet-topup-phone" /></label>
          </div>
          {c.error && <p className="dw-err" role="alert">{c.error}</p>}
          <div className="dw-row">
            <Button variant="primary" Icon={Smartphone} loading={busy} disabled={busy || !c.ok || !phone.trim()} onClick={send} data-testid="wallet-topup-send">{c.ok ? `Add ${kshText(c.amount)} with M-Pesa` : "Add with M-Pesa"}</Button>
            <Button variant="ghost" onClick={() => { setOpen(false); setAmount(""); }}>Cancel</Button>
          </div>
        </div>
      )}
      {!canTopup && <p className="dw-hint">Only the school office can add money to the school's wallet.</p>}
      {rows.length > 0 && (
        <ul className="dw-list" aria-label="Wallet movements">
          {rows.map((l) => (
            <li key={l.id}>
              <span>{MOVE_LABEL[l.kind] || l.kind}{l.areaLabel ? ` · ${l.areaLabel}` : ""}<small>{l.note || l.ref || ""}{l.receipt ? ` · M-Pesa ${l.receipt}` : ""}{l.at ? ` · ${new Date(l.at).toLocaleDateString("en-GB")}` : ""}</small></span>
              <span className={l.amount >= 0 ? "dw-plus" : "dw-minus"}>{l.amount >= 0 ? "+" : "−"}{kshText(Math.abs(l.amount))}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
