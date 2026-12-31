import React, { useEffect, useRef, useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import API from "../api";
import { Radio, Download, AlertTriangle, ArrowLeft, Eye } from "lucide-react";
import { Screen, PageHeader, Panel, Button, Badge, Skeleton, EmptyState, Toast } from "../components/dashboard/DashboardKit";

/* Watch page: plays the broadcast's growing segment list through
   MediaSource (live tail while on air; the whole recording for replays).
   Browsers without a matching MediaSource codec get a download instead. */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default function LiveWatch() {
  const { id } = useParams();
  const navigate = useNavigate();
  const loc = useLocation();
  const base = loc.pathname.startsWith("/teacher") ? "/teacher/live-events"
    : loc.pathname.startsWith("/student") ? "/student/live-events" : "/live-events";

  const videoRef = useRef(null);
  const [meta, setMeta] = useState(null);
  const [failed, setFailed] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [toast, setToast] = useState(null);
  const notify = (msg, type = "success") => setToast({ msg, type, id: Date.now() });

  /* Header info + viewer presence heartbeat. */
  useEffect(() => {
    let alive = true;
    const loadMeta = () => API.get(`/live-events/broadcasts/${id}`, { noCache: true })
      .then((r) => { if (alive) setMeta(r.data?.broadcast || null); })
      .catch(() => { if (alive) setFailed(true); });
    loadMeta();
    let key = "";
    try {
      key = sessionStorage.getItem("live_viewer_key") || "";
      if (!key) {
        key = `v${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
        sessionStorage.setItem("live_viewer_key", key);
      }
    } catch { key = `v${Date.now()}`; }
    const beat = () => API.post(`/live-events/broadcasts/${id}/view`, { viewerKey: key }).catch(() => {});
    beat();
    const t = setInterval(() => { beat(); loadMeta(); }, 10000);
    return () => { alive = false; clearInterval(t); };
  }, [id]);

  /* The player. */
  useEffect(() => {
    let alive = true;
    let ms = null;
    let sb = null;
    let objectUrl = "";
    let requested = 0;   // highest segment queued so far
    let appended = 0;    // segments the buffer finished appending
    let ended = false;
    let played = false;
    const queue = [];
    let pumping = false;
    const video = videoRef.current;

    const pump = async () => {
      if (!sb || sb.updating || pumping) return;
      const next = queue.shift();
      if (next === undefined) {
        if (ended && appended > 0 && ms && ms.readyState === "open") {
          try { ms.endOfStream(); } catch { /* already ended */ }
        }
        return;
      }
      pumping = true;
      try {
        const buf = await next;
        if (alive && buf && sb && !sb.updating) sb.appendBuffer(buf);
      } catch { /* a bad segment is skipped; the stream continues */ }
      pumping = false;
      pump();
    };

    const initBuffer = async (mime) => {
      if (typeof MediaSource === "undefined" || !MediaSource.isTypeSupported(mime)) {
        throw new Error("unsupported");
      }
      ms = new MediaSource();
      objectUrl = URL.createObjectURL(ms);
      if (video) video.src = objectUrl;
      await new Promise((resolve, reject) => {
        const to = setTimeout(() => reject(new Error("timeout")), 5000);
        ms.addEventListener("sourceopen", () => { clearTimeout(to); resolve(); }, { once: true });
      });
      sb = ms.addSourceBuffer(mime);
      sb.addEventListener("updateend", () => {
        appended += 1;
        if (!played && video) {
          played = true;
          video.play().catch(() => { /* user presses play on the controls */ });
        }
        pump();
      });
    };

    const run = async () => {
      try {
        for (;;) {
          if (!alive) return;
          const m = await API.get(`/live-events/broadcasts/${id}/segments`, { params: { after: requested }, noCache: true });
          const { status, mime, total, segments } = m.data || {};
          if (!sb) await initBuffer(mime || "video/webm");
          for (const n of segments || []) {
            requested = n;
            queue.push((async () => {
              const r = await API.get(`/live-events/broadcasts/${id}/segment/${n}`, { responseType: "arraybuffer", noCache: true });
              return r.data;
            })());
            pump();
          }
          if (status !== "live" && requested >= (total || 0)) { ended = true; pump(); break; }
          await sleep(status === "live" ? 2000 : 500);
        }
      } catch (e) {
        if (!alive) return;
        if (String(e?.message || "") === "unsupported") setUnsupported(true);
        else if (!sb) setFailed(true);
      }
    };
    run();

    return () => {
      alive = false;
      if (objectUrl) { try { URL.revokeObjectURL(objectUrl); } catch { /* noop */ } }
      if (video) { try { video.pause(); video.removeAttribute("src"); video.load(); } catch { /* noop */ } }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const downloadRecording = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const m = await API.get(`/live-events/broadcasts/${id}/segments`, { params: { after: 0 }, noCache: true });
      const segments = m.data?.segments || [];
      if (segments.length > 900) { notify("This recording is too long to download in one file — watching it above works fine.", "error"); return; }
      const parts = [];
      for (const n of segments) {
        const r = await API.get(`/live-events/broadcasts/${id}/segment/${n}`, { responseType: "arraybuffer", noCache: true });
        parts.push(r.data);
      }
      const mime = m.data?.mime || "video/webm";
      const blob = new Blob(parts, { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `live-event-${id}.${mime.includes("mp4") ? "mp4" : "webm"}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch {
      notify("Could not download the recording.", "error");
    } finally { setDownloading(false); }
  };

  const isLive = meta?.status === "live";

  return (
    <Screen>
      <Toast toast={toast} />
      <PageHeader title={meta?.title || "Live event"} Icon={Radio}
        desc={meta ? `${meta.host_name || ""} · started ${meta.created_at ? new Date(meta.created_at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : ""}` : "Loading the broadcast…"}
        actions={(
          <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
            {isLive && <Badge tone="danger">LIVE</Badge>}
            {meta && <Badge><Eye size={12} style={{ verticalAlign: "-1px" }} /> {meta.viewers || 0} here now</Badge>}
            <Button variant="ghost" Icon={ArrowLeft} onClick={() => navigate(base)}>All live events</Button>
          </span>
        )} />

      <div style={{ display: "grid", gap: 16, maxWidth: 960 }}>
        {!meta && !failed ? <Panel title="Player" Icon={Radio}><Skeleton h={320} /></Panel>
          : failed ? (
            <Panel title="Player" Icon={Radio}>
              <EmptyState Icon={AlertTriangle} title="Could not load this broadcast" hint="Check your connection and open it again from Live Events." />
            </Panel>
          ) : unsupported ? (
            <Panel title="Recording" Icon={Download} desc="This browser cannot play the live stream format. Download the recording instead — it plays in most video players.">
              <Button variant="primary" Icon={Download} loading={downloading} disabled={downloading} onClick={downloadRecording}>
                Download recording
              </Button>
            </Panel>
          ) : (
            <Panel title={isLive ? "Watching live" : "Replay"} Icon={Radio}
              desc={isLive ? "Live now — this page stays a few seconds behind the event so the stream stays smooth." : "Recorded earlier. Use Download if you want the file."}
              actions={!isLive ? <Button size="sm" Icon={Download} loading={downloading} disabled={downloading} onClick={downloadRecording}>Download recording</Button> : null}>
              <video ref={videoRef} controls playsInline
                onClick={() => { videoRef.current?.play().catch(() => {}); }}
                style={{ width: "100%", background: "#000", borderRadius: "var(--radius-sm)", aspectRatio: "16 / 9" }} />
            </Panel>
          )}
      </div>
    </Screen>
  );
}
