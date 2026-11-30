import { useState } from "react";
import API from "../api";
import { DoorOpen, Send } from "lucide-react";
import { Screen, PageHeader, Panel, Button, Toast } from "../components/dashboard/DashboardKit";

export default function Leave() {
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState(null);

  const notify = (msg, type = "success") => {
    setToast({ msg, type, id: Date.now() });
    setTimeout(() => setToast(null), 3200);
  };

  const submit = async () => {
    if (!reason.trim()) return;
    try {
      setSending(true);
      await API.post("/leave", { studentId: user.id, reason: reason.trim() });
      notify("Leave request sent");
      setReason("");
    } catch (err) {
      console.log(err);
      notify(err?.response?.data?.message || "Couldn't send the request", "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <Screen>
      <Toast toast={toast} />
      <PageHeader title="Leave request" Icon={DoorOpen} desc="Tell the school why you need to leave. You'll be notified once it's reviewed." />

      <Panel>
        <label className="dc-field">
          <span className="dc-field-label">Reason</span>
          <textarea
            className="dc-input dc-textarea"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Medical appointment on Friday afternoon"
            rows={4}
          />
        </label>
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 14 }}>
          <Button variant="primary" Icon={Send} onClick={submit} disabled={!reason.trim() || sending} loading={sending}>
            {sending ? "Sending…" : "Send request"}
          </Button>
        </div>
      </Panel>
    </Screen>
  );
}
