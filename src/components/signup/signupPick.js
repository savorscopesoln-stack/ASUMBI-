/* update 58: the default package of schools opened online, back and forth between the saved setup
   ({ modules, pagesOff }, backend utils/tenancy/sharedSetup.js) and the shared-school picker's ticks. */
import { ALWAYS_ON, setupFromPicked } from "../../config/componentAccess";
import { PICKER_ITEMS, emptyPick } from "../schools/sharedPickerItems";

export function pickFromSetup(setup) {
  if (!setup || !setup.modules) return emptyPick();
  const on = new Set(ALWAYS_ON);
  for (const i of PICKER_ITEMS) {
    const moduleOn = i.module === "core" || i.module === "other" || (setup.modules[i.module] && setup.modules[i.module].on);
    const off = ((setup.pagesOff || {})[i.portal] || []).includes(i.key);
    if (moduleOn && !off) on.add(i.id);
  }
  const ai = !!(setup.modules.exams && (setup.modules.exams.addons || []).includes("exams_ai"));
  return { on, ai };
}

export const setupFromPick = (pick) => setupFromPicked(pick.on, PICKER_ITEMS, { aiMarking: pick.ai });

export const STATUS_TONE = { pending: "warning", paid: "primary", creating: "primary", ready: "success", failed: "danger", cancelled: "neutral", approval: "warning", declined: "neutral", removed: "neutral" };
export const STATUS_LABEL = { pending: "Waiting for payment", paid: "Paid, waiting for room", creating: "Being made", ready: "Ready", failed: "Not paid", cancelled: "Cancelled",
  approval: "Waiting for approval", declined: "Declined", removed: "Deleted" }; // update 62
