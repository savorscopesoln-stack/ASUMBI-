/* =========================================================================
   OFFLINE PAPER: one-click start
   The student enters the exam password once (POST /e-assessments/exam-login,
   the same check as an online exam). For an offline paper the server answers
   with a short-lived launch code instead of an exam session. We then:
     - in a normal browser: open Safe Exam Browser with this paper's .seb file
       (seb-config?k=...). Its start page is the offline exams page with the code.
     - already inside Safe Exam Browser: go straight to the offline exams page.
   The offline exams page swaps the code for the paper (download starts by
   itself), asks the student to turn the internet off, and opens the paper.
========================================================================= */
import API, { BASE_URL } from "../api";

export const IN_SEB = typeof navigator !== "undefined" && /\bSEB\/\d/i.test(navigator.userAgent || "");

const apiBase = () => new URL(BASE_URL, window.location.origin).href.replace(/\/+$/, "");

// .seb file for this paper (an offline paper's file opens the offline exams page).
export const offlineSebFileUrl = (assessmentId, code) =>
  `${apiBase()}/e-assessments/public/${assessmentId}/seb-config?origin=${encodeURIComponent(window.location.origin)}${code ? `&k=${encodeURIComponent(code)}` : ""}`;

// sebs:// form: makes the computer open the INSTALLED Safe Exam Browser with that file.
export const offlineSebLaunchUrl = (assessmentId, code) =>
  offlineSebFileUrl(assessmentId, code).replace(/^https:/i, "sebs:").replace(/^http:/i, "seb:");

// The offline exams page itself (used when we are already inside SEB).
export const offlinePageUrl = (code) =>
  `/offline-exams/index.html?api=${encodeURIComponent(apiBase())}${code ? `&k=${encodeURIComponent(code)}` : ""}`;

/* Returns { launched: true, code, inSeb } after starting SEB / the offline page,
   or { online: true } if the paper is no longer offline (take it online instead).
   Throws an Error with the server's message otherwise. */
export async function startOfflinePaper({ assessmentId, username, examPassword }) {
  let data;
  try {
    const res = await API.post("/e-assessments/exam-login", {
      assessmentId: Number(assessmentId),
      username: String(username || "").trim(),
      examPassword: String(examPassword || "").trim(),
    });
    data = res.data || {};
  } catch (err) {
    throw new Error(err?.response?.data?.message || "Could not reach the school. Check your connection and try again.");
  }
  if (data.offline && data.launch_code) {
    const code = data.launch_code;
    if (IN_SEB) window.location.href = offlinePageUrl(code);
    else window.location.href = offlineSebLaunchUrl(assessmentId, code);
    return { launched: true, code, inSeb: IN_SEB };
  }
  if (data.success && data.token) return { online: true };
  throw new Error(data.message || "Could not start this paper. Try again.");
}
