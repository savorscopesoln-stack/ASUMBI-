/* update 57: every page the shared-school picker shows (SharedSchoolPicker.jsx), grouped like Finance > Page access. */
import { PAGES as ADMIN_PAGES } from "../../permissions";
import { NAV_GROUPS as STUDENT_NAV_GROUPS } from "../../pages/Student/StudentLayout";
import { NAV_GROUPS as TEACHER_NAV_GROUPS } from "../../pages/teacher/TeacherLayout";
import { COMPONENT_GROUPS, ALWAYS_ON, ref } from "../../config/componentAccess";

const PORTAL_LABEL = { admin: "Admin", student: "Student", teacher: "Teacher" };
const flat = (groups) => groups.flatMap((g) => g.items.map((i) => ({ key: i.path, label: i.name })));
const PORTAL_PAGES = {
  admin: ADMIN_PAGES.map((p) => ({ key: p.key, label: p.label })),
  student: flat(STUDENT_NAV_GROUPS),
  teacher: flat(TEACHER_NAV_GROUPS),
};
const MAPPED = new Set(COMPONENT_GROUPS.flatMap((g) => g.items.map((i) => i.id)));
const OTHER = Object.entries(PORTAL_PAGES).flatMap(([portal, pages]) => pages
  .filter((p) => !MAPPED.has(ref(portal, p.key)))
  .map((p) => ({ portal, key: p.key, label: `${portal === "admin" ? "" : `${PORTAL_LABEL[portal]}: `}${p.label}`, id: ref(portal, p.key) })));
export const PICKER_GROUPS = [
  ...COMPONENT_GROUPS.map((g) => ({ ...g, items: g.items.map((i) => ({ ...i, module: g.module })) })),
  ...(OTHER.length ? [{ module: "other", title: "Other pages", items: OTHER.map((i) => ({ ...i, module: "other" })) }] : []),
];
export const PICKER_ITEMS = PICKER_GROUPS.flatMap((g) => g.items);

export const emptyPick = () => ({ on: new Set(ALWAYS_ON), ai: false });

