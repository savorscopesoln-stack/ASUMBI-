/* Shared LMS components (L2.6), now drawn with the dashboard design system.
   Kept as a thin re-export so any screen that still imports from "./lmsUi"
   gets the same look as the redesigned screens. New code can import from "./lmsKit". */
export { StatusBadge, Pager, Notice, Skeleton, Tabs, SavedCopy } from "./lmsKit";
