/* Offline papers: normal browsers launch SEB; Doravo Kiosk and SEB open the offline page directly. */
import API, { BASE_URL } from "../api";
export const IN_SEB = typeof navigator !== "undefined" && /\bSEB\/\d/i.test(navigator.userAgent || "");
export const IN_KIOSK = typeof window !== "undefined" && (!!window.DoravoKiosk?.available || /\bDoravoExamKiosk\/\d/i.test(navigator.userAgent || ""));
export const IN_LOCKED_BROWSER = IN_SEB || IN_KIOSK;
const apiBase = () => new URL(BASE_URL, window.location.origin).href.replace(/\/+$/, "");
export const offlineSebFileUrl = (assessmentId, code) => `${apiBase()}/e-assessments/public/${assessmentId}/seb-config?origin=${encodeURIComponent(window.location.origin)}${code ? `&k=${encodeURIComponent(code)}` : ""}`;
export const offlineSebLaunchUrl = (assessmentId, code) => offlineSebFileUrl(assessmentId, code).replace(/^https:/i, "sebs:").replace(/^http:/i, "seb:");
export const offlinePageUrl = (code) => `/offline-exams/index.html?api=${encodeURIComponent(apiBase())}${code ? `&k=${encodeURIComponent(code)}` : ""}`;
export async function startOfflinePaper({ assessmentId, username }) {
  let data;
  try { const res = await API.post("/e-assessments/public/offline-launch", { assessmentId: Number(assessmentId), username: String(username || "").trim() }); data = res.data || {}; }
  catch (err) { const d = err?.response?.data; if (d && d.code === "NOT_OFFLINE") return { online: true }; throw new Error(d?.message || "Could not reach the school. Check your connection and try again."); }
  if (data.offline && data.launch_code) { const code = data.launch_code; if (IN_LOCKED_BROWSER) window.location.href = offlinePageUrl(code); else window.location.href = offlineSebLaunchUrl(assessmentId, code); return { launched: true, code, inSeb: IN_LOCKED_BROWSER }; }
  throw new Error(data.message || "Could not start this paper. Try again.");
}
