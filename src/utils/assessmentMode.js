/* =========================================================================
   ASSESSMENT MODE — how a school runs its exams: Online, Pen and paper,
   or Blend (a mix). Mirrors backend/utils/assessmentMode.js.

   Picked during the school setup and changeable in School Settings
   (settings.assessmentMode). It is a starting choice, not a lock: a new
   main examination begins in the school's mode, but the office can
   still choose the other way for that examination (the form warns).
   A school that has not picked yet (null/undefined) behaves as Blend,
   exactly as before this setting existed. Analytics and reports are
   the same for every mode — the same figures come from online sittings
   and from typed-in pen-and-paper marks.
========================================================================= */

export const ASSESSMENT_MODES = ["online", "paper", "blend"];
export const DEFAULT_ASSESSMENT_MODE = "blend";

const ALIASES = {
  online: ["online", "on-line", "online-only", "electronic", "digital", "e-assessment"],
  paper: ["paper", "pen", "paper-and-pen", "paper and pen", "pen-and-paper", "pen and paper", "offline", "paper-only", "pen-only"],
  blend: ["blend", "blended", "mix", "mixed", "mixed-mode", "hybrid", "both", "combination", "mix-of-both"],
};

export const ASSESSMENT_MODE_INFO = {
  online: {
    mode: "online",
    label: "Online",
    description: "Students sit exams and assessments on devices in Doravo. New examinations start as Online.",
    defaultDelivery: "online",
  },
  paper: {
    mode: "paper",
    label: "Pen and paper",
    description: "Students write on paper and subject teachers type the marks in. New examinations start as Paper and pen.",
    defaultDelivery: "paper",
  },
  blend: {
    mode: "blend",
    label: "Blend (mix)",
    description: "A mix: each examination can be Online or Paper and pen, chosen when it is created. New examinations start as Online until you pick otherwise.",
    defaultDelivery: "online",
  },
};

/** "online" | "paper" | "blend" for a stored/sent value, or null when nothing usable. */
export function normalizeAssessmentMode(v) {
  if (v === undefined || v === null || v === "") return null;
  const s = String(v).trim().toLowerCase().replace(/\s+/g, " ");
  for (const mode of ASSESSMENT_MODES) if (ALIASES[mode].includes(s)) return mode;
  return null;
}

/** The picked mode, or blend when the school has not picked yet. */
export function effectiveAssessmentMode(stored) {
  return normalizeAssessmentMode(stored) || DEFAULT_ASSESSMENT_MODE;
}

export function isExplicitAssessmentMode(stored) {
  return normalizeAssessmentMode(stored) !== null;
}

/** Works on a settings object ({ assessmentMode }) or a raw stored value. */
export function assessmentModeOf(settingsOrValue) {
  const stored = settingsOrValue && typeof settingsOrValue === "object"
    ? settingsOrValue.assessmentMode : settingsOrValue;
  return { stored: normalizeAssessmentMode(stored), mode: effectiveAssessmentMode(stored), explicit: isExplicitAssessmentMode(stored) };
}

/** The delivery ("online" | "paper") a new main examination starts with. */
export function defaultDeliveryForMode(stored) {
  return ASSESSMENT_MODE_INFO[effectiveAssessmentMode(stored)].defaultDelivery;
}

/**
 * Warning text when an examination's delivery differs from an explicitly
 * picked school mode, or null. The choice is allowed — never blocked.
 */
export function assessmentDeliveryWarning(stored, delivery) {
  const mode = normalizeAssessmentMode(stored);
  if (!mode || mode === "blend") return null;
  const d = String(delivery || "").trim().toLowerCase() === "paper" ? "paper" : "online";
  if (mode === "online" && d === "paper") {
    return "Your school chose Online, so new examinations start as Online. You can still run this one on paper and pen.";
  }
  if (mode === "paper" && d === "online") {
    return "Your school chose Pen and paper, so new examinations start as Paper and pen. You can still run this one online.";
  }
  return null;
}

export const ASSESSMENT_MODE_OPTIONS = ASSESSMENT_MODES.map((mode) => ASSESSMENT_MODE_INFO[mode]);
