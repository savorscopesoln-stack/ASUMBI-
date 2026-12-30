/* Update 81: the per-assessment controls of the admin's E-assessments page, for the teacher who set it.
   Same server calls as pages/AdminEAssessments.jsx (the server lets a teacher do them only on their own assessment,
   backend utils/eaTeacherOwner.js). The one difference: Start does not approve. Approving stays with the admin. */
import { useState } from "react";
import API from "../../api";

export default function useAssessmentControls({ setList, reload, showToast, askConfirm }) {
  const [attendanceBusy, setAttendanceBusy] = useState(null);
  const [access, setAccess] = useState(null); // { a, loading, data }
  const [stats, setStats] = useState(null); // { a, loading, data }
  const patch = (id, fields) => setList((prev) => prev.map((x) => (x.id === id ? { ...x, ...fields } : x)));
  const msg = (err, fallback) => err?.response?.data?.message || fallback;

  const start = async (a) => {
    if (String(a.status || "").toLowerCase() !== "approved") { showToast("The admin has not approved this assessment yet. You can start it once it is approved.", "error"); return; }
    try {
      if (a.active_status !== "Active") await API.put(`/e-assessments/admin/${a.id}/toggle-active`);
      showToast(`"${a.title}" started`);
      reload();
    } catch (err) { showToast(msg(err, "The assessment did not start"), "error"); }
  };

  const stop = async (a) => {
    try {
      if (a.active_status === "Active") await API.put(`/e-assessments/admin/${a.id}/toggle-active`);
      showToast(`"${a.title}" stopped`);
      reload();
    } catch (err) { showToast(msg(err, "The assessment did not stop"), "error"); }
  };

  const downloadAttendance = async (a) => {
    if (attendanceBusy) return;
    try {
      setAttendanceBusy(a.id);
      const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return ""; } })();
      const r = await API.get(`/e-assessments/admin/${a.id}/attendance-pdf`, { params: tz ? { tz } : {}, responseType: "blob" });
      const url = URL.createObjectURL(r.data);
      const link = document.createElement("a");
      const safe = String(a.title || "assessment").replace(/[^A-Za-z0-9 _.-]+/g, "_").trim().slice(0, 60) || "assessment";
      link.href = url; link.download = `Attendance - ${safe}.pdf`;
      document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
      showToast("Attendance PDF downloaded");
    } catch {
      showToast("The attendance PDF could not be made", "error");
    } finally { setAttendanceBusy(null); }
  };

  const openAccess = async (a) => {
    setAccess({ a, loading: true, data: null });
    try {
      const res = await API.get(`/e-assessments/admin/${a.id}/access`);
      setAccess({ a, loading: false, data: res.data });
    } catch (err) {
      setAccess(null);
      showToast(msg(err, "Who can sit it did not load"), "error");
    }
  };
  const saveAccess = async (a, payload) => {
    try {
      const res = await API.put(`/e-assessments/admin/${a.id}/access`, payload);
      patch(a.id, {
        restrict_students: res.data.restrict_students,
        available_from: res.data.available_from,
        available_until: res.data.available_until,
        allowed_count: res.data.allowed_count,
      });
      showToast(res.data?.message || "Saved");
      setAccess(null);
    } catch (err) { showToast(msg(err, "Not saved"), "error"); }
  };

  const toggleDesktop = async (a) => {
    const next = !a.desktop_only;
    patch(a.id, { desktop_only: next });
    try {
      const res = await API.put(`/e-assessments/admin/${a.id}/desktop-only`, { enabled: next });
      showToast(res.data?.message || (next ? "Desktop only ON" : "Desktop only OFF"));
    } catch (err) {
      patch(a.id, { desktop_only: !next });
      showToast(msg(err, "The device rule did not change"), "error");
    }
  };

  const toggleSecurity = async (a, key) => {
    const cur = a[key] == null ? true : !!a[key];
    patch(a.id, { [key]: !cur });
    try {
      await API.put(`/e-assessments/admin/${a.id}/security`, { [key]: !cur });
      showToast(!cur ? "Security feature turned ON" : "Security feature turned OFF for this assessment");
    } catch (err) {
      patch(a.id, { [key]: cur });
      showToast(msg(err, "The security setting did not change"), "error");
    }
  };

  /* What happens at the integrity limit: submit the attempt, or lock the
     device for the invigilator. The two are alternatives, never both forced. */
  const setIntegrityAction = async (a, action) => {
    const prev = a.integrity_action === "lock" ? "lock" : "submit";
    patch(a.id, { integrity_action: action });
    try {
      await API.put(`/e-assessments/admin/${a.id}/security`, { integrity_action: action });
      showToast(action === "lock"
        ? "At the limit the exam now locks for you to unlock (Device locks)"
        : "At the limit the exam now submits itself and is flagged for review");
    } catch (err) {
      patch(a.id, { integrity_action: prev });
      showToast(msg(err, "The limit action did not change"), "error");
    }
  };

  /* Anti-cheat limit for this assessment (0 = record only). */
  const setIntegrityThreshold = async (a, n) => {
    const prev = a.integrity_max_serious == null ? 3 : Number(a.integrity_max_serious);
    patch(a.id, { integrity_max_serious: n });
    try {
      await API.put(`/e-assessments/admin/${a.id}/security`, { integrity_max_serious: n });
      showToast(n === 0
        ? "Violations will be recorded only — the exam never submits itself for this assessment"
        : `The exam submits itself after ${n} serious event${n === 1 ? "" : "s"} for this assessment`);
    } catch (err) {
      patch(a.id, { integrity_max_serious: prev });
      showToast(msg(err, "The submit limit did not change"), "error");
    }
  };

  const saveSeb = async (a, payload) => {
    const prev = { require_seb: a.require_seb, seb_keys: a.seb_keys, seb_quit_password: a.seb_quit_password };
    if ("enabled" in payload) patch(a.id, { require_seb: payload.enabled });
    try {
      const res = await API.put(`/e-assessments/admin/${a.id}/seb`, payload);
      patch(a.id, { require_seb: res.data.require_seb, seb_keys: res.data.seb_keys, seb_quit_password: res.data.seb_quit_password });
      showToast(res.data?.message || "Saved");
      return true;
    } catch (err) {
      patch(a.id, prev);
      showToast(msg(err, "The Safe Exam Browser setting was not saved"), "error");
      return false;
    }
  };

  const uploadSebConfig = async (a, file) => {
    if (!file) return false;
    if (file.size > 1024 * 1024) { showToast("That file is too large to be a SEB configuration.", "error"); return false; }
    try {
      const data_base64 = await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result).split(",")[1] || "");
        r.onerror = () => reject(new Error("The file could not be read"));
        r.readAsDataURL(file);
      });
      const res = await API.put(`/e-assessments/admin/${a.id}/seb-config`, { file_name: file.name, data_base64 });
      patch(a.id, { seb_config_name: res.data.seb_config_name });
      showToast(res.data?.warning || res.data?.message || "Configuration saved", res.data?.warning ? "error" : undefined);
      return true;
    } catch (err) {
      showToast(msg(err, err?.message || "The SEB configuration was not uploaded"), "error");
      return false;
    }
  };
  const removeSebConfig = async (a) => {
    try {
      const res = await API.delete(`/e-assessments/admin/${a.id}/seb-config`);
      patch(a.id, { seb_config_name: null });
      showToast(res.data?.message || "Removed");
    } catch (err) { showToast(msg(err, "The SEB configuration was not removed"), "error"); }
  };

  const toggleFlag = async (a, field, path, label) => {
    const next = !a[field];
    patch(a.id, { [field]: next });
    try {
      const res = await API.put(`/e-assessments/${a.id}/${path}`, { enabled: next });
      showToast(res.data?.message || `${label} ${next ? "ON" : "OFF"}`);
    } catch (err) {
      patch(a.id, { [field]: !next });
      showToast(msg(err, `${label} did not change`), "error");
    }
  };
  const toggleMusic = (a) => toggleFlag(a, "music_paper", "music-paper", "Music paper");
  const toggleArt = (a) => toggleFlag(a, "art_paper", "art-paper", "Art & Craft paper");

  const toggleWritingAid = async (a, field) => {
    const next = a[field] === false || a[field] === 0;
    const label = field === "auto_capitalize" ? "Auto capital letters" : "Auto full stop";
    patch(a.id, { [field]: next });
    try {
      await API.put(`/e-assessments/${a.id}/writing-aids`, { [field]: next });
      showToast(`${label} ${next ? "ON" : "OFF"}`);
    } catch (err) {
      patch(a.id, { [field]: !next });
      showToast(msg(err, `"${label}" did not change`), "error");
    }
  };

  const openStats = async (a) => {
    setStats({ a, loading: true, data: null });
    try {
      const res = await API.get(`/e-assessments/admin/${a.id}/quick-stats`);
      setStats({ a, loading: false, data: res.data || null });
    } catch (err) {
      setStats(null);
      showToast(msg(err, "The stats did not load"), "error");
    }
  };

  const remove = async (a) => {
    if (!(await askConfirm(`Delete "${a.title}"? This also removes its questions. It cannot be undone. Once students have handed it in, only the admin can delete it.`, { danger: true, confirmLabel: "Delete" }))) return;
    try {
      const res = await API.delete("/e-assessments/admin/delete-assessments", { data: { ids: [a.id] } });
      showToast(res.data?.message || "Assessment deleted", res.data?.failed?.length ? "error" : undefined);
      reload();
    } catch (err) { showToast(msg(err, "Not deleted"), "error"); }
  };

  return {
    attendanceBusy, access, setAccess, stats, setStats,
    start, stop, downloadAttendance, openAccess, saveAccess, toggleDesktop, toggleSecurity, setIntegrityThreshold, setIntegrityAction,
    saveSeb, uploadSebConfig, removeSebConfig, toggleMusic, toggleArt, toggleWritingAid, openStats, remove,
  };
}
