import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import API from "../api";
import TranscriptSheet from "../components/TranscriptSheet";

/* =========================================================================
   TRANSCRIPT LINK PAGE  —  /t/:token   (public, no login)

   Opened from the link a school sends a student. The token is sent as a Bearer
   token to GET /auth/transcript-link/view, which returns that one student's
   transcript as data; the page draws the full transcript on screen the way a
   report card is drawn (components/TranscriptSheet.jsx).

   The Download button is on top. Only when it is pressed does the page ask for
   the PDF (GET /auth/transcript-link) — that request is what the school's
   download history records. Nothing is stored in the browser, and no one is
   signed in or out.
========================================================================= */
const errorMessage = (err, fallback) => err?.response?.data?.message || fallback;

export default function TranscriptLink() {
  const { token } = useParams();
  const [state, setState] = useState({ status: "loading", message: "" });
  const [data, setData] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await API.get("/auth/transcript-link/view", { headers: { Authorization: `Bearer ${token}` } });
        if (cancelled) return;
        setData(res.data);
        setState({ status: "ready", message: "" });
      } catch (err) {
        if (!cancelled) setState({ status: "error", message: errorMessage(err, "This link could not be opened. Kindly check your connection and try again.") });
      }
    })();
    return () => { cancelled = true; };
  }, [token]);

  const download = useCallback(async () => {
    setDownloadError("");
    setDownloading(true);
    try {
      const res = await API.get("/auth/transcript-link", { headers: { Authorization: `Bearer ${token}` }, responseType: "blob" });
      const disposition = res.headers?.["content-disposition"] || "";
      const name = /filename="?([^"]+)"?/i.exec(disposition)?.[1] || data?.filename || "transcript.pdf";
      const url = window.URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    } catch (err) {
      // the error body arrives as a Blob because the request asked for a PDF
      let message = "Could not download your transcript. Kindly check your connection and try again.";
      try {
        const text = await err?.response?.data?.text?.();
        if (text) message = JSON.parse(text).message || message;
      } catch { /* keep the generic message */ }
      setDownloadError(message);
    } finally {
      setDownloading(false);
    }
  }, [token, data]);

  if (state.status === "ready") {
    return <TranscriptSheet data={data} onDownload={download} downloading={downloading} error={downloadError} />;
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, background: "var(--bg, #f8fafc)", color: "var(--text, #0f172a)" }}>
      <div style={{ maxWidth: 420, textAlign: "center", background: "var(--card, #fff)", border: "1px solid var(--border, #e2e8f0)", borderRadius: 14, padding: "28px 24px" }}>
        {state.status === "loading" && <p style={{ margin: 0, fontWeight: 600 }}>Preparing your transcript…</p>}
        {state.status === "error" && (
          <>
            <p style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 800 }}>Can't open this transcript</p>
            <p style={{ margin: 0, color: "var(--text-muted, #64748b)", lineHeight: 1.5 }}>{state.message}</p>
          </>
        )}
      </div>
    </div>
  );
}
