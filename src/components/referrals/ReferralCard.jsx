import React, { useEffect, useState } from "react";
import { Gift, Copy, Check, MessageCircle } from "lucide-react";
import { Panel, Button, Badge } from "../dashboard/DashboardKit";

/* "Refer a school / teacher" card: the owner's own code, share link, counts
   and rewards. Used on the school Billing page (/referrals/mine/school) and
   in Teacher Docs My account (/doc-shop/app/me/referral). The reward amounts
   come from the server (Finance desk settings), never hard-coded numbers. */
const ksh = (n) => `KES ${Number(n || 0).toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;
const when = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = document.createElement("textarea");
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch { /* ignore */ }
    ta.remove();
  }
}

export default function ReferralCard({ load, title = "Refer a school", desc, shareText }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let live = true;
    load().then((d) => { if (live) setData(d); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const code = data?.code?.code || "";
  const target = (data?.code?.targetPath || "/start-school");
  const link = code ? `${window.location.origin}${target.startsWith("/") ? target : `/${target}`}${target.includes("?") ? "&" : "?"}ref=${encodeURIComponent(code)}` : "";
  const waText = shareText || `I use Doravo for my school. Open a Doravo school from my link and we both win: ${link}`;
  const schoolReward = data?.amounts?.school;
  const teacherReward = data?.amounts?.teacher;

  return (
    <Panel title={title} Icon={Gift}
      desc={desc || `Share your link. When a school you referred pays (or a teacher you referred pays for their first document), Doravo Finance approves a reward for you${schoolReward ? `: ${ksh(schoolReward)} per school` : ""}${teacherReward ? ` · ${ksh(teacherReward)} per teacher` : ""}.`}>
      {failed && <p className="dc-muted">Your referral code could not be loaded right now.</p>}
      {!data && !failed && <p className="dc-muted">Loading your referral code…</p>}
      {data && (
        <>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <code className="dc-num" style={{ fontSize: 18, fontWeight: 700, background: "var(--bg-elevated, rgba(127,127,127,.12))", padding: "6px 12px", borderRadius: 10 }}>{code}</code>
            <Button size="sm" Icon={copied ? Check : Copy} onClick={async () => { await copyText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
              {copied ? "Copied" : "Copy my link"}
            </Button>
            <a className="dc-btn" href={`https://wa.me/?text=${encodeURIComponent(waText)}`} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none" }}>
              <MessageCircle size={15} /> Share on WhatsApp
            </a>
          </div>
          <p className="dc-muted dc-num" style={{ wordBreak: "break-all", marginTop: 8 }}>{link}</p>
          <div style={{ display: "flex", gap: 18, flexWrap: "wrap", marginTop: 6, fontSize: 13 }}>
            <span><b>{Number(data.code.clicks || 0)}</b> opened your link</span>
            <span><b>{Number(data.code.signups || 0)}</b> signed up</span>
            <span><b>{Number(data.code.conversions || 0)}</b> paid</span>
            <span><b>{ksh(data.pendingKes || 0)}</b> reward to come</span>
            <span><b>{ksh(data.paidKes || 0)}</b> paid to you</span>
          </div>
          {(data.rewards || []).length > 0 && (
            <div style={{ marginTop: 10, display: "grid", gap: 6 }}>
              {data.rewards.slice(0, 8).map((r) => (
                <div key={r.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13, borderTop: "1px solid var(--border)", paddingTop: 6 }}>
                  <span>{r.referredLabel || r.referredKey || "Referral"} <span className="dc-muted">· {when(r.createdAt)}</span></span>
                  <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
                    <b>{ksh(r.amount)}</b>
                    <Badge tone={r.status === "paid" ? "success" : r.status === "rejected" ? "danger" : r.status === "approved" ? "info" : "warning"}>{r.status}</Badge>
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </Panel>
  );
}
