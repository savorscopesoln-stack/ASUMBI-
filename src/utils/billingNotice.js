/* What the Doravo subscription pill says (components/BillingBanner.jsx). null = nothing to show.
   s = GET /api/billing/status; payer = the school admin (they get a Pay button). Plain words (update 68). */
const day = (d) => (d ? new Date(`${String(d).slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "");
const ksh = (n) => `KSh ${Number(n || 0).toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;

export function billingNotice(s, payer) {
  if (!s || !s.stage) return null;
  const amount = s.amount ? ` (${ksh(s.amount)})` : "";
  if (s.stage === "due_soon" && s.daysToDue != null && s.daysToDue <= 7) {
    const when = s.daysToDue === 0 ? "today" : s.daysToDue === 1 ? "tomorrow" : `on ${day(s.due)}`;
    return { tone: "info", text: `The Doravo subscription${amount} is due ${when}.${payer ? "" : " Your school admin pays it."}` };
  }
  if (s.stage === "grace") return { tone: "warning", text: `The Doravo subscription${amount} is overdue. From ${day(s.readonlyFrom)} the school becomes read-only.${payer ? "" : " Tell your school admin."}` };
  if (s.stage === "held") return { tone: "warning", text: `The Doravo subscription${amount} is overdue. Doravo is keeping the school open for now.` };
  if (s.stage === "readonly") return { tone: "danger", text: `Read-only: the Doravo subscription${amount} is not paid. You can look at everything but not change it.${s.blockFrom ? ` From ${day(s.blockFrom)} only the admin can sign in.` : ""}` };
  return null;
}

