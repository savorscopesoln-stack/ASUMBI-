/* Update 80: pure helpers for Staff & Users → Who teaches what and Ranks → Class teachers. */

const num = (v) => Number(v);

/* Teacher ids set for one class + subject (each once, in the order they were set). */
export function cellTeacherIds(assignments, classId, subjectId) {
  const out = [];
  for (const a of assignments || []) {
    if (num(a.class_id) === num(classId) && num(a.subject_id) === num(subjectId) && !out.includes(num(a.teacher_id))) out.push(num(a.teacher_id));
  }
  return out;
}

/* One class: every subject with its teachers. onlySet keeps the subjects that have a teacher. */
export function classRows(data, classId, { onlySet = false } = {}) {
  const tName = new Map((data?.teachers || []).map((t) => [num(t.id), t.name]));
  const rows = (data?.subjects || []).map((s) => {
    const ids = cellTeacherIds(data?.assignments, classId, s.id);
    return { subject_id: num(s.id), subject: s.name, teacher_ids: ids, teachers: ids.map((id) => ({ id, name: tName.get(id) || `Teacher ${id}` })) };
  });
  return onlySet ? rows.filter((r) => r.teacher_ids.length) : rows;
}

/* One teacher: their classes, each with the subjects and the entry ids (for removing). Sorted by class, then subject. */
export function teacherRows(data, teacherId) {
  const cName = new Map((data?.classes || []).map((c) => [num(c.id), c.name]));
  const sName = new Map((data?.subjects || []).map((s) => [num(s.id), s.name]));
  const byClass = new Map();
  for (const a of data?.assignments || []) {
    if (num(a.teacher_id) !== num(teacherId)) continue;
    const c = num(a.class_id);
    if (!byClass.has(c)) byClass.set(c, { class_id: c, class_name: cName.get(c) || `Class ${c}`, subjects: [] });
    byClass.get(c).subjects.push({ id: num(a.id), subject_id: num(a.subject_id), subject: sName.get(num(a.subject_id)) || `Subject ${a.subject_id}` });
  }
  const list = [...byClass.values()];
  for (const g of list) g.subjects.sort((x, y) => x.subject.localeCompare(y.subject));
  return list.sort((x, y) => x.class_name.localeCompare(y.class_name, undefined, { numeric: true }));
}

/* The class a teacher is class teacher of (names), from class_teachers. */
export function classTeacherOf(data, teacherId) {
  return (data?.class_teachers || []).filter((c) => num(c.teacher_id) === num(teacherId)).map((c) => c.class_name);
}

/* Numbers for the top strip. */
export function teachingSummary(data) {
  const a = data?.assignments || [];
  const classes = data?.classes || [], teachers = data?.teachers || [];
  const classesSet = new Set(a.map((x) => num(x.class_id)));
  const teachersSet = new Set(a.map((x) => num(x.teacher_id)));
  const ct = (data?.class_teachers || []).filter((c) => c.teacher_id).length;
  return {
    entries: a.length,
    classesWith: classes.filter((c) => classesSet.has(num(c.id))).length, classes: classes.length,
    teachersWith: teachers.filter((t) => teachersSet.has(num(t.id))).length, teachers: teachers.length,
    classTeachers: ct,
    teachersWithout: teachers.filter((t) => !teachersSet.has(num(t.id))).map((t) => t.name),
  };
}
