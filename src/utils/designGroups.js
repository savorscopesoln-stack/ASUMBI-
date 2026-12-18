/* Groups curriculum designs for pickers (update 41).
   Senior School has 39 KICD designs a grade, so lists are grouped "Grade 11 · STEM", "Grade 11 · Core"...;
   other grades group by grade, DTE by category, school designs last. Order inside a group is kept. */
const PATHWAY_ORDER = ["Core", "STEM", "Social Sciences", "Arts & Sports Science", "All learners"];

// Internal IDs -1 and 0 stand for the two pre-primary levels, never Grade -1/0.
export function curriculumGradeLabel(g) {
  if (g == null || g === "") return "";
  if (Number(g) === -1) return "PP1";
  if (Number(g) === 0) return "PP2";
  return `Grade ${g}`;
}
export function designGroupLabel(d) {
  if (!d) return "";
  if (d.grade != null && d.grade !== "") {
    const senior = Number(d.grade) >= 10 && d.category;
    return `${curriculumGradeLabel(d.grade)}${senior ? ` · ${d.category}` : ""}`;
  }
  if (d.system === "dte") return `DTE · ${d.category || "Courses"}`;
  return d.level || (d.origin === "school" ? "School designs" : "Other");
}

function rank(d) {
  const g = d.grade != null && d.grade !== "" ? Number(d.grade) : 99;
  const p = PATHWAY_ORDER.indexOf(d.category);
  return [g, p < 0 ? PATHWAY_ORDER.length : p];
}

/** [{ label, items }] in grade order, Senior School pathways in KICD order (Core, STEM, Social Sciences, Arts & Sports Science). */
export function designGroups(list) {
  const map = new Map();
  for (const d of list || []) {
    const label = designGroupLabel(d);
    if (!map.has(label)) map.set(label, { label, items: [], rank: rank(d) });
    map.get(label).items.push(d);
  }
  return [...map.values()]
    .sort((a, b) => a.rank[0] - b.rank[0] || a.rank[1] - b.rank[1])
    .map(({ label, items }) => ({ label, items }));
}

/** Distinct grades in a list (for a grade filter), ascending; null when the list has fewer than two. */
export function designGrades(list) {
  const set = [...new Set((list || []).map((d) => d.grade).filter((g) => g != null && g !== ""))].map(Number).sort((a, b) => a - b);
  return set.length > 1 ? set : null;
}

/** A shorter option label inside a group (the group already says the grade and pathway). */
export function designOptionLabel(d, unit = "lessons") {
  return `${d.subject} (${d.origin === "school" ? "school" : "KICD"}, ${d.lessons} ${d.system === "dte" ? "hours" : unit})`;
}
