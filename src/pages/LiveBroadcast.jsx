import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import API from "../api";
import { Video, MonitorUp, Mic, Square, Radio, Eye, AlertTriangle, ArrowLeft } from "lucide-react";
import { Screen, PageHeader, Panel, Button, Badge, Skeleton, EmptyState, Toast } from "../components/dashboard/DashboardKit";

/* The broadcaster's studio. The browser records the camera/screen in ~2s
   chunks (MediaRecorder) and uploads them as they are made; the server
   stores them per broadcast and viewers play the growing list. Keep this
   tab open while streaming — closing it ends nothing by itself, use Stop. */

const MIME_CANDIDATES = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
const pickMime = () =>
  (typeof MediaRecorder !== "undefined" ? MIME_CANDIDATES.find((m) => MediaRecorder.isTypeSupported(m)) : "") || "";

export default function LiveBroadcast() {
  const navigate = useNavigate();
  const loc = useLocation();
  const base = loc.pathname.startsWith("/teacher") ? "/teacher/live-events"
    : loc.pathname.startsWith("/student") ? "/student/live-events" : "/live-events";

  const [toast, setToast] = useState(null);
  const notify = (msg, type = "success") => setToast({ msg, type, id: Date.now() });
  const [eligible, setEligible] = useState(null); // null = checking
  const [title, setTitle] = useState("");
  const [mode, setMode] = useState("camera"); // camera | screen | audio
  const [hasStream, setHasStream] = useState(false);
  const [liveId, setLiveId] = useState(null);
  const [viewers, setViewers] = useState(0);
  const [busy, setBusy] = useState(false);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chainRef = useRef(Promise.resolve());
  const liveIdRef = useRef(null);

  useEffect(() => {
    API.get("/live-events/me", { noCache: true })
      .then((r) => setEligible(!!r.data?.canBroadcast))
      .catch(() => setEligible(false));
  }, []);

  const stopTracks = () => {
    try { streamRef.current?.getTracks().forEach((t) => t.stop()); } catch { /* already stopped */ }
    streamRef.current = null;
    setHasStream(false);
  };

  /* Leaving the page mid-broadcast: stop the recorder gracefully. */
  useEffect(() => {
    return () => {
      try {
        const rec = recorderRef.current;
        if (rec && rec.state !== "inactive") rec.stop();
        const id = liveIdRef.current;
        if (id) API.post(`/live-events/broadcasts/${id}/end`).catch(() => {});
      } catch { /* page is going away */ }
      stopTracks();
    };
  }, []);

  useEffect(() => {
    if (!liveId) return undefined;
    const tick = () => {
      API.get(`/live-events/broadcasts/${liveId}`, { noCache: true })
        .then((r) => setViewers(r.data?.broadcast?.viewers || 0))
        .catch(() => {});
    };
    tick();
    const t = setInterval(tick, 5000);
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => { clearInterval(t); window.removeEventListener("beforeunload", warn); };
  }, [liveId]);

  const startPreview = async (nextMode) => {
    setMode(nextMode);
    stopTracks();
    try {
      let stream;
      if (nextMode === "screen") {
        try { stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true }); }
        catch { stream = await navigator.mediaDevices.getDisplayMedia({ video: true }); }
      } else if (nextMode === "audio") {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true }, video: false });
      } else {
        try { stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: { echoCancellation: true } }); }
        catch { stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false }); }
      }
      streamRef.current = stream;
      setHasStream(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
    } catch (e) {
      notify(e?.name === "NotAllowedError"
        ? "Camera/microphone access was blocked. Allow it in the browser address bar, then try again."
        : "Could not start your camera or screen. Check the device and try again.", "error");
    }
  };

  const goLive = async () => {
    if (busy || liveId) return;
    const mime = pickMime();
    if (!mime) { notify("This browser cannot record live video. Please use a recent Chrome, Edge or Firefox.", "error"); return; }
    if (!streamRef.current) { notify("Start your camera or screen first.", "error"); return; }
    setBusy(true);
    try {
      const r = await API.post("/live-events/broadcasts", { title: title.trim(), mime });
      const id = r.data?.id;
      if (!id) throw new Error("No broadcast id returned.");
      liveIdRef.current = id;
      chainRef.current = Promise.resolve();
      const rec = new MediaRecorder(streamRef.current, {
        mimeType: mime,
        videoBitsPerSecond: 2500000,
        audioBitsPerSecond: 128000,
      });
      recorderRef.current = rec;
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          const blob = e.data;
          chainRef.current = chainRef.current
            .then(() => API.post(`/live-events/broadcasts/${id}/segments`, blob, { headers: { "Content-Type": blob.type || mime } }))
            .catch(() => { /* a missed chunk only costs a couple of seconds */ });
        }
      };
      rec.start(2000);
      setLiveId(id);
      notify("You are live — viewers can watch from Live Events.");
    } catch (e) {
      notify(e?.response?.data?.message || "Could not start the broadcast.", "error");
    } finally { setBusy(false); }
  };

  const stopBroadcast = async (goBack = true) => {
    const id = liveIdRef.current;
    try {
      const rec = recorderRef.current;
      if (rec && rec.state !== "inactive") rec.stop();
      await chainRef.current;
      if (id) await API.post(`/live-events/broadcasts/${id}/end`);
    } catch { /* still stop locally */ }
    liveIdRef.current = null;
    setLiveId(null);
    stopTracks();
    notify("Broadcast ended. The recording is saved under Live Events as a replay.");
    if (goBack) navigate(base);
  };

  if (eligible === null) {
    return <Screen><Panel title="Go live" Icon={Radio}><Skeleton h={180} /></Panel></Screen>;
  }
  if (!eligible) {
    return (
      <Screen>
        <Panel title="Go live" Icon={Radio}>
          <EmptyState Icon={AlertTriangle} title="You have not been nominated to broadcast"
            hint="Ask the school administrator to nominate you (or give you the Broadcaster role). Once nominated, this studio opens for you.">
            <Button Icon={ArrowLeft} onClick={() => navigate(base)}>Back to Live Events</Button>
          </EmptyState>
        </Panel>
      </Screen>
    );
  }

  return (
    <Screen>
      <Toast toast={toast} />
      <PageHeader title="Go live" Icon={Radio}
        desc="Stream an event to the whole school. Viewers watch from Live Events, live or as a replay."
        actions={<Button variant="ghost" Icon={ArrowLeft} onClick={() => (liveId ? stopBroadcast() : navigate(base))}>Back to Live Events</Button>} />

      <div style={{ display: "grid", gap: 20, maxWidth: 860 }}>
        <Panel title="Broadcast studio" Icon={Video}
          desc={liveId ? "You are on air. Keep this tab open; stopping here ends the stream and saves the replay."
            : "Give the event a title, start your camera or screen share, then go live."}>
          <div style={{ display: "grid", gap: 14 }}>
            <label className="dc-field">
              <span className="dc-field-label">Event title</span>
              <input className="dc-input" value={title} disabled={!!liveId}
                placeholder="e.g. Inter-house football final, Speech day, Morning assembly"
                onChange={(e) => setTitle(e.target.value)} />
            </label>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Button variant={mode === "camera" && hasStream ? "primary" : "secondary"} Icon={Video}
                disabled={!!liveId} onClick={() => startPreview("camera")}>Camera</Button>
              <Button variant={mode === "screen" && hasStream ? "primary" : "secondary"} Icon={MonitorUp}
                disabled={!!liveId} onClick={() => startPreview("screen")}>Share screen</Button>
              <Button variant={mode === "audio" && hasStream ? "primary" : "secondary"} Icon={Mic}
                disabled={!!liveId} onClick={() => startPreview("audio")}>Audio only</Button>
            </div>

            <div style={{ position: "relative", background: "#000", borderRadius: "var(--radius-sm)", overflow: "hidden", aspectRatio: "16 / 9" }}>
              {mode !== "audio" && (
                <video ref={videoRef} muted playsInline
                  style={{ width: "100%", height: "100%", objectFit: "contain", display: hasStream ? "block" : "none" }} />
              )}
              {!hasStream && (
                <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#fff", fontSize: 14, padding: 16, textAlign: "center" }}>
                  No preview yet — start your camera, share your screen, or go audio-only.
                </div>
              )}
              {hasStream && mode === "audio" && (
                <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#fff", fontSize: 14 }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><Mic size={18} /> Audio only — listeners hear you, no picture.</span>
                </div>
              )}
              {liveId && (
                <span style={{ position: "absolute", top: 12, left: 12, display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <Badge tone="danger">LIVE</Badge>
                  <Badge><Eye size={12} style={{ verticalAlign: "-1px" }} /> {viewers} watching</Badge>
                </span>
              )}
            </div>

            {!liveId ? (
              <div><Button variant="primary" Icon={Radio} loading={busy} disabled={busy || !hasStream} onClick={goLive}>
                Go live
              </Button>
              {!hasStream && <span className="dc-muted" style={{ marginLeft: 10, fontSize: 12.5 }}>Start the camera or screen above first.</span>}
              </div>
            ) : (
              <div><Button variant="danger" Icon={Square} onClick={() => stopBroadcast()}>Stop broadcast</Button></div>
            )}
          </div>
        </Panel>
      </div>
    </Screen>
  );
}
