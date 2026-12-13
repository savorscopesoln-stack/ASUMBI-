/* One conversation between a parent and the school (update 90): messages as bubbles (own side on the right)
   and a reply box. Used by the parent portal (side="parent") and by the school's Parents page and the
   teacher's Messages from parents (side="staff"). The caller sends the reply and reloads. */
import React, { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { Button } from "../dashboard/DashboardKit";

const fmt = (t) => (t ? new Date(t).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");

export default function ThreadView({ thread, side, onReply, closedNote, disabled }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  const msgs = thread?.messages || [];

  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [msgs.length]);

  const send = async (e) => {
    e.preventDefault();
    const body = text.trim();
    if (body.length < 2 || busy) return;
    setBusy(true);
    try {
      const ok = await onReply(body);
      if (ok !== false) setText("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "grid", gap: 8, maxHeight: 460, overflowY: "auto", padding: "4px 2px" }} aria-label="Messages" role="log">
        {msgs.map((m) => {
          const mine = m.sender === side;
          return (
            <div key={m.id} style={{ display: "flex", justifyContent: mine ? "flex-end" : "flex-start" }}>
              <div style={{
                maxWidth: "82%", padding: "9px 12px", borderRadius: 14, whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 14, lineHeight: 1.45,
                background: mine ? "var(--primary-tint)" : "var(--hover)", border: "1px solid var(--border)", color: "var(--text)",
              }}>
                <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginBottom: 3 }}>{m.sender_name || (m.sender === "parent" ? "Parent" : "School")} · {fmt(m.created_at)}</div>
                {m.body}
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>
      {closedNote && <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>{closedNote}</div>}
      <form onSubmit={send} style={{ display: "grid", gap: 8 }}>
        <label className="dc-field"><span className="dc-field-label">Your reply</span>
          <textarea className="dc-input" rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} disabled={disabled} placeholder="Write your reply…" /></label>
        <div><Button type="submit" variant="primary" Icon={Send} loading={busy} disabled={disabled || busy || text.trim().length < 2}>Send reply</Button></div>
      </form>
    </div>
  );
}
