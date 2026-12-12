/* update 71: the Doravo wallet in every pay box — amount typed before any M-Pesa prompt (at least price − wallet,
   more goes to the wallet), "Pay from wallet", plain top up from the smallest top up, and the Finance desk. */
import fs from "node:fs";
import assert from "node:assert/strict";
import { quote, checkPay, checkTopup, readAmount, amountOk, payHint, kshText } from "../src/utils/walletPay.js";

let pass = 0, fail = 0;
const test = (name, fn) => { try { fn(); pass++; console.log("  ok   " + name); } catch (e) { fail++; console.log("  FAIL " + name + "\n       " + e.message); } };
const read = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("smallest amount = price minus wallet (whole shillings); more is allowed and shown as going to the wallet", () => {
  assert.deepEqual(quote(300, 120), { price: 300, balance: 120, shortfall: 180, least: 180, canPayFromWallet: false });
  assert.equal(quote(300, 500).canPayFromWallet, true);
  assert.equal(quote(99.5, 0).price, 100, "M-Pesa takes whole shillings");
  const ok = checkPay(300, 120, "1,000");
  assert.deepEqual([ok.ok, ok.amount, ok.extra], [true, 1000, 820]);
  assert.match(payHint(ok), /KSh 820 more than needed goes into your Doravo wallet/);
  const low = checkPay(300, 120, "100");
  assert.equal(low.ok, false); assert.match(low.error, /at least KSh 180/);
  assert.match(checkPay(300, 0, "50").error, /the price of this/);
  assert.match(checkPay(300, 0, "abc").error, /shillings/);
  assert.equal(checkPay(300, 0, "").ok, false, "nothing typed: the button waits");
  assert.equal(amountOk(300, { balance: 120 }, "180"), true);
  assert.equal(amountOk(300, { balance: 500, unavailable: true }, "100"), false, "a wallet that did not load counts as empty");
  assert.equal(readAmount("KSh 1,500"), 1500);
  assert.equal(kshText(1500), "KSh 1,500");
});

test("plain top up starts at the smallest top up Finance set", () => {
  assert.match(checkTopup("99", 100).error, /smallest top up is KSh 100/);
  assert.equal(checkTopup("100", 100).ok, true);
  assert.match(checkTopup("150", 200).error, /KSh 200/);
  assert.match(checkTopup("300000", 100).error, /at most/);
});

test("every M-Pesa pay box asks for the amount first and offers Pay from wallet", () => {
  const boxes = {
    "src/components/market/MarketShop.jsx": "/market/shop/wallet",
    "src/pages/Billing.jsx": "/billing/wallet",
    "src/pages/teacherDocs/TeacherDocsPortal.jsx": "/doc-shop/app/wallet",
    "src/components/live/LearnParts.jsx": "/live/my/wallet",
  };
  for (const [f, path] of Object.entries(boxes)) {
    const s = read(f);
    assert.ok(s.includes("<PayAmount"), `${f}: amount box`);
    assert.ok(s.includes("onPayFromWallet"), `${f}: Pay from wallet`);
    assert.ok(s.includes("amountOk("), `${f}: the M-Pesa button waits for a good amount`);
    assert.ok(s.includes(`"${path}"`), `${f}: ${path}`);
    assert.ok(/useWallet: true/.test(s), `${f}: sends useWallet`);
  }
  const b = read("src/pages/Billing.jsx");
  assert.ok(!/API\.post\("\/billing\/(pay|buy)"[^\n]*\bphone \}\)\)/.test(b), "Billing never sends a prompt straight from the Pay button");
  assert.ok(/payAmount: readAmount\(payAmount\)/.test(b), "Billing sends the typed amount");
});

test("wallet card: balance, top up, movements and the never-expires note; Finance desk with refund by M-Pesa code", () => {
  const w = read("src/components/wallet/WalletPay.jsx");
  assert.ok(w.includes("Top up wallet") && w.includes("/topup") && w.includes("/topups/"));
  assert.ok(read("src/utils/walletPay.js").includes("does not expire") && read("src/utils/walletPay.js").includes("Doravo Finance"));
  const d = read("src/components/finance/WalletsDesk.jsx");
  assert.ok(d.includes("/finance/wallets") && d.includes("/adjust") && d.includes("/settings") && d.includes("/confirm"));
  assert.ok(d.includes("M-Pesa code"));
  assert.ok(read("src/pages/finance/FinanceDashboard.jsx").includes("<WalletsDesk"));
  for (const f of ["src/pages/live/LearnPortal.jsx", "src/pages/live/StudentLive.jsx"]) assert.ok(read(f).includes("<MyWallet"), f);
  assert.ok(!/#[0-9a-f]{6}/i.test(w.replace(/var\(--[a-z0-9-]+,#[0-9A-F]{6}\)/gi, "")), "colours only from the theme (with fallbacks)");
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
