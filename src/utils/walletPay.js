/* =========================================================================
   Doravo wallet (update 71) — the sums the pay boxes show before any M-Pesa prompt.
   The same rules as the server (backend utils/wallet/rules.js):
     smallest M-Pesa amount = price − wallet balance (whole shillings), more is allowed and the rest
     stays in the wallet; "Pay from wallet" when the wallet covers the price;
     a plain top up starts at the smallest top up Doravo Finance set (KSh 100 at first).
   No React here (components live in components/wallet/WalletPay.jsx).
========================================================================= */
export const MAX_PAY = 250000;
export const WALLET_NOTE = "Money in your Doravo wallet does not expire. To get it back, ask Doravo Finance: they send it by M-Pesa.";

const num = (v) => Math.round(Number(v || 0) * 100) / 100;
export const kshText = (n) => `KSh ${Number(n || 0).toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;

/** Read what was typed: "1,000" -> 1000; "" -> null; letters -> NaN. */
export function readAmount(v) {
  const s = String(v == null ? "" : v).replace(/[,\s]/g, "").replace(/^ksh/i, "");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

/** price and balance -> what the pay box shows. */
export function quote(price, balance) {
  const p = Math.ceil(num(price) - 0.001);
  const b = num(balance);
  const shortfall = Math.max(0, Math.ceil(p - b - 0.001));
  return { price: p, balance: b, shortfall, least: Math.max(1, shortfall), canPayFromWallet: b + 0.001 >= p && p > 0 };
}

/** Check the typed amount for a purchase. Returns { ok, amount, extra, error }. */
export function checkPay(price, balance, typed) {
  const q = quote(price, balance);
  const a = readAmount(typed);
  if (a === null) return { ...q, ok: false, amount: null, extra: 0, error: "" };
  if (Number.isNaN(a)) return { ...q, ok: false, amount: null, extra: 0, error: "Type the amount in shillings, for example 500." };
  const amount = Math.ceil(a);
  if (amount < q.least) {
    return { ...q, ok: false, amount, extra: 0, error: q.balance > 0
      ? `Pay at least ${kshText(q.least)}: this costs ${kshText(q.price)} and your Doravo wallet has ${kshText(q.balance)}.`
      : `Pay at least ${kshText(q.least)}, the price of this.` };
  }
  if (amount > MAX_PAY) return { ...q, ok: false, amount, extra: 0, error: `One M-Pesa payment can be at most ${kshText(MAX_PAY)}.` };
  return { ...q, ok: true, amount, extra: amount - q.shortfall, error: "" };
}

/** Can the M-Pesa button be pressed with this amount? wallet = the loaded wallet summary (or null). */
export function amountOk(price, wallet, amount) {
  const balance = wallet && !wallet.unavailable ? Number(wallet.balance || 0) : 0;
  return checkPay(price, balance, amount).ok;
}

/** Check a plain top up. */
export function checkTopup(typed, minTopup = 100) {
  const a = readAmount(typed);
  if (a === null) return { ok: false, amount: null, error: "" };
  if (Number.isNaN(a)) return { ok: false, amount: null, error: "Type the amount in shillings, for example 500." };
  const amount = Math.ceil(a);
  if (amount < minTopup) return { ok: false, amount, error: `The smallest top up is ${kshText(minTopup)}.` };
  if (amount > MAX_PAY) return { ok: false, amount, error: `One M-Pesa payment can be at most ${kshText(MAX_PAY)}.` };
  return { ok: true, amount, error: "" };
}

/** One line under the amount box. */
export function payHint(c) {
  if (!c) return "";
  if (c.ok && c.extra > 0) return `${kshText(c.extra)} more than needed goes into your Doravo wallet for next time.`;
  if (c.balance > 0 && c.shortfall < c.price) return `${kshText(c.price - c.shortfall)} comes from your Doravo wallet. Pay more and the rest stays in the wallet.`;
  return "Pay more if you like: the rest stays in your Doravo wallet for next time.";
}

/** Words for a wallet movement. */
export const MOVE_LABEL = { topup: "Added", spend: "Paid", refund: "Put back", adjust: "Added by Doravo", withdraw: "Sent back by Doravo" };
