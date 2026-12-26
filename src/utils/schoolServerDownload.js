import API from "../api";

// The generic PE is public and unconfigured. Browsers fetch it from the static
// website separately, then append the authenticated school's signed envelope.
// This keeps a 39 MB transfer out of the Render/Vercel API timeout path.
const TEMPLATE_URL = "/downloads/Doravo-School-Server-template-v1.exe";
const TEMPLATE_SIZE = 39382016;
const TEMPLATE_SHA256 = "d09d0356d6f82db6af649d028a282be20c24770964fea9a963f63e883777c8ae";
const MAGIC = "DORAVO-SCHOOL-LAN-CONFIG-V1\n";
let templateCache = null;

const notify = (onProgress, value) => { if (typeof onProgress === "function") onProgress(value); };
const percent = (loaded, total) => total > 0 ? Math.min(100, Math.round(loaded * 100 / total)) : null;
async function validateTemplate(blob) {
  if (blob.size < 1024) throw new Error("The offline server template was empty.");
  const head = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  if (head[0] !== 0x4d || head[1] !== 0x5a) throw new Error("The offline server template is not a Windows executable.");
  if (globalThis.crypto?.subtle) {
    const digest = await globalThis.crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
    const hash = Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, "0")).join("");
    if (hash !== TEMPLATE_SHA256) throw new Error("The offline server template did not match its published checksum.");
  }
  return blob;
}
async function fetchTemplate(onProgress) {
  if (templateCache) return templateCache;
  const controller = new AbortController(); let idle;
  const arm = () => { clearTimeout(idle); idle = setTimeout(() => controller.abort(), 120000); };
  arm();
  try {
    const res = await fetch(TEMPLATE_URL, { credentials: "omit", cache: "force-cache", signal: controller.signal });
    if (!res.ok) throw new Error(`The offline server template returned HTTP ${res.status}.`);
    const total = Number(res.headers?.get?.("content-length")) || TEMPLATE_SIZE;
    let blob;
    if (res.body?.getReader) {
      const reader = res.body.getReader(), chunks = []; let loaded = 0;
      while (true) { arm(); const { done, value } = await reader.read(); if (done) break; chunks.push(value); loaded += value.byteLength; notify(onProgress, { stage: "template", loaded, total, percent: percent(loaded, total) }); }
      blob = new Blob(chunks, { type: "application/octet-stream" });
    } else { blob = await res.blob(); notify(onProgress, { stage: "template", loaded: blob.size, total, percent: percent(blob.size, total) }); }
    templateCache = await validateTemplate(blob);
    return templateCache;
  } finally { clearTimeout(idle); }
}
function tail(envelope) {
  const text = typeof envelope === "string" ? envelope : JSON.stringify(envelope);
  const parsed = JSON.parse(text); if (parsed.v !== 1 || !parsed.payload || !parsed.signature) throw new Error("Invalid school server signature envelope.");
  const bytes = new TextEncoder().encode(text); if (!bytes.length || bytes.length > 65536) throw new Error("The school configuration is too large.");
  const length = new Uint8Array(8); let n = bytes.length; for (let i = 7; i >= 0; i--) { length[i] = n % 256; n = Math.floor(n / 256); }
  return [bytes, length, new TextEncoder().encode(MAGIC)];
}
function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function configurationError(err) {
  if (err?.code === "ECONNABORTED" || /timeout of \d+ms exceeded/i.test(String(err?.message || ""))) return new Error("The school configuration request timed out. Retry once; if it repeats, check the Doravo backend and database. The 39 MB template is downloaded separately from the website.");
  return err;
}
const native = () => {
  if (typeof window === "undefined") return null;
  if (window.DoravoDesktop?.saveSchoolServer) return window.DoravoDesktop;
  if (window.DoravoKiosk?.saveSchoolServer) return window.DoravoKiosk;
  if (window.DoravoSchoolServer?.saveSchoolServer) return window.DoravoSchoolServer;
  if (window.DoravoNative?.saveSchoolServer) return { saveSchoolServer: (envelope, name) => new Promise((resolve, reject) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const previous = window.__doravoSchoolServerResult;
    const timer = setTimeout(() => { if (window.__doravoSchoolServerResult === handler) window.__doravoSchoolServerResult = previous; reject(new Error("Saving timed out. Check Downloads/Doravo and try again.")); }, 120000);
    function handler(key, ok, message) { if (key !== id) { if (typeof previous === "function") previous(key, ok, message); return; } clearTimeout(timer); if (window.__doravoSchoolServerResult === handler) window.__doravoSchoolServerResult = previous; if (ok) resolve({ saved: true }); else reject(new Error(message || "Could not save the school server.")); }
    window.__doravoSchoolServerResult = handler;
    try { window.DoravoNative.saveSchoolServer(envelope, name, id); } catch (err) { clearTimeout(timer); if (window.__doravoSchoolServerResult === handler) window.__doravoSchoolServerResult = previous; reject(err); }
  }) };
  return null;
};
export const bundledSchoolServer = () => !!native();
export async function downloadSchoolServer(device = null, onProgress = null) {
  const body = device ? { device_id: device.id } : {};
  const app = native();
  async function configure() {
    notify(onProgress, { stage: "configuration" });
    try {
      const r = await API.post("/local-sync/school-server/configure", body, { timeout: 150000, longRunning: true });
      const d = r.data || {}; if (!d.envelope || !d.filename) throw new Error("The school configuration was empty. Try again.");
      return d;
    } catch (err) { throw configurationError(err); }
  }
  if (app) {
    const d = await configure();
    const result = await app.saveSchoolServer(typeof d.envelope === "string" ? d.envelope : JSON.stringify(d.envelope), d.filename);
    if (result?.canceled) return { canceled: true };
    if (result && result.saved === false) throw new Error(result.message || "Could not save the school server.");
    return { password: d.operator_password, school: d.school_key, device: d.device_id, name: d.filename, bundled: true };
  }
  // Fetch the generic template before registering a device. If this static path
  // is unavailable on an older deployment, fall back to the original API route
  // without registering twice. There is no four-minute total download timeout.
  let template = null;
  try { template = await fetchTemplate(onProgress); } catch { /* older deployment or interrupted static download: use API fallback */ }
  if (template) {
    const d = await configure();
    const blob = new Blob([template, ...tail(d.envelope)], { type: "application/octet-stream" });
    saveBlob(blob, d.filename);
    return { password: d.operator_password, school: d.school_key, device: d.device_id, name: d.filename, bundled: false };
  }
  notify(onProgress, { stage: "download" });
  const res = await API.post("/local-sync/school-server/download", body, { responseType: "blob", timeout: 0, longRunning: true, onDownloadProgress: (e) => notify(onProgress, { stage: "download", loaded: e.loaded, total: e.total, percent: percent(e.loaded, e.total) }) });
  const header = (name) => res.headers?.get?.(name) || res.headers?.[name] || res.headers?.[name.toLowerCase()] || "";
  const blob = res.data instanceof Blob ? res.data : new Blob([res.data], { type: "application/octet-stream" });
  if (blob.size < 1024) throw new Error("The Windows server download was empty. Try again.");
  const head = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  if (head[0] !== 0x4d || head[1] !== 0x5a) throw new Error("Doravo did not return a Windows executable. Try again.");
  const name = /filename="?([^";]+)"?/i.exec(header("content-disposition"))?.[1] || `Doravo-School-Server-${header("x-doravo-school-key") || "school"}.exe`;
  saveBlob(blob, name);
  return { password: header("x-doravo-operator-password"), school: header("x-doravo-school-key"), device: header("x-doravo-device-id"), name, bundled: false };
}
