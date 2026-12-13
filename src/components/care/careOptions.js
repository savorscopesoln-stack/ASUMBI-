/* Update 91: student care option lists. Keep in step with backend services/care/{discipline,counselling,sickbay}.js
   (scripts/test-student-care.mjs compares them). */
export const CATEGORIES = [
  ["lateness", "Lateness"], ["out_of_bounds", "Out of bounds / missing lessons"], ["bullying", "Bullying"], ["fighting", "Fighting"],
  ["theft", "Theft"], ["exam_cheating", "Exam cheating"], ["disrespect", "Disrespect / rudeness"], ["drugs", "Drugs, alcohol or smoking"],
  ["forbidden_item", "Phone or forbidden item"], ["uniform", "Uniform / grooming"], ["damage", "Damage to property"], ["other", "Other"],
];
export const ACTIONS = [
  ["none", "No action (talked to)"], ["warning", "Warning"], ["punishment", "Punishment"], ["suspension", "Suspension"], ["expulsion", "Expulsion"],
];
export const TOPICS = [
  ["academic", "Academic"], ["behaviour", "Behaviour"], ["family", "Family / home"], ["health", "Health / wellbeing"],
  ["peers", "Friends / relationships"], ["career", "Career guidance"], ["grief", "Loss / grief"], ["other", "Other"],
];
export const OUTCOMES = [["back_to_class", "Back to class"], ["rest", "Resting in the sick bay"], ["sent_home", "Sent home"], ["hospital", "Taken to hospital"]];
export const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
export const MAX_SUSPENSION_DAYS = 60;

export const ACTION_TONE = { none: undefined, warning: "warning", punishment: "warning", suspension: "danger", expulsion: "danger" };
export const OUTCOME_TONE = { back_to_class: "success", rest: "info", sent_home: "warning", hospital: "danger" };

/* Today in Nairobi, 'YYYY-MM-DD'. */
export const todayKe = (now = Date.now()) => new Date(now + 3 * 3600 * 1000).toISOString().slice(0, 10);
export const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const W = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/* 'Mon 30 Nov 2026' */
export function fmtDay(day) {
  if (!day) return "—";
  const t = new Date(`${String(day).slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(t.getTime())) return "—";
  return `${W[t.getUTCDay()]} ${t.getUTCDate()} ${M[t.getUTCMonth()]} ${t.getUTCFullYear()}`;
}
export const fmtTime = (iso) => (iso ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—");

export const CARE_CSS = `
.care-grid { display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); }
.care-wide { grid-column: 1 / -1; }
.care-check { display: flex; gap: 8px; align-items: flex-start; font-size: 13.5px; color: var(--text); cursor: pointer; }
.care-check input { margin-top: 3px; }
.care-dl { display: grid; grid-template-columns: max-content 1fr; gap: 6px 14px; font-size: 13.5px; margin: 0; }
.care-dl dt { color: var(--text-muted); }
.care-dl dd { margin: 0; color: var(--text); white-space: pre-wrap; overflow-wrap: anywhere; }
.dc-table td.care-text { white-space: normal; min-width: 200px; max-width: 380px; line-height: 1.4; font-size: 13px; color: var(--text-secondary); }
.care-alert-health { display: flex; gap: 10px; align-items: flex-start; padding: 10px 12px; border-radius: var(--radius-sm, 10px);
  border: 1px solid var(--border); background: var(--hover); font-size: 13.5px; color: var(--text); }
.care-choices { display: flex; flex-wrap: wrap; gap: 8px; }
.care-choice { border: 1px solid var(--border); background: var(--card); color: var(--text); border-radius: 999px; padding: 6px 12px; font: inherit; font-size: 13px; cursor: pointer; }
.care-choice[aria-pressed='true'] { border-color: var(--primary); background: var(--primary-tint); font-weight: 600; }
.care-private { display: flex; gap: 8px; align-items: center; font-size: 13px; color: var(--text-secondary); }
`;
