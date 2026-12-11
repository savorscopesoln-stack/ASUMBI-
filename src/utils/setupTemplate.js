/* =========================================================
   SCHOOL SETUP EXCEL TEMPLATE (update 64) — pages/SchoolSetup.jsx, components/setup/SetupExcelImport.jsx

   A new school's admin can fill in the setup in Excel instead of one form at a time:
     1. Download the template: one workbook with "Read me", Subjects, Classes, Teachers, Learners.
        Subjects and Classes start with the school's own list (or the suggestions for its type).
     2. Fill it in and upload it. parseWorkbook() reads it here in the browser and checks every row
        with the same rules as the server (utils/schoolSetup.js addTeacher / addLearner).
     3. The good rows go to POST /api/school-setup/import in batches (makeBatches()).
     4. buildSignInList() makes the Excel list of usernames and one-time passwords.

   Every function takes the SheetJS module (XLSX) as its first argument, so the page loads xlsx only
   when it is needed and the tests can pass their own copy.
========================================================= */

export const TEMPLATE_FILE = "Doravo-school-setup-template.xlsx";
export const SIGNIN_FILE = "Doravo-sign-in-list.xlsx";
export const BATCH_SIZE = 40; // the server takes at most 50 people per call
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_ROWS = 5000;

export const SHEETS = { readme: "Read me", subjects: "Subjects", classes: "Classes", teachers: "Teachers", learners: "Learners" };

export const COLUMNS = {
  subjects: ["Subject"],
  classes: ["Class"],
  teachers: ["Full name", "Staff number", "Phone", "Email (optional)", "Main subject", "Classes taught (optional, separate with commas)"],
  learners: ["Full name", "Admission number", "Class", "Gender (Male or Female)", "Year of study (optional)"],
};
const WIDTHS = { subjects: [34], classes: [28], teachers: [28, 16, 16, 28, 24, 40], learners: [28, 18, 18, 22, 22] };

/* Header words we accept (lower case, letters only). The template's own headers come first. */
const FIELDS = {
  teachers: {
    name: ["fullname", "name", "teachername", "names"],
    staffId: ["staffnumber", "staffno", "staffid", "tscnumber", "tscno", "tsc", "employeenumber", "payrollnumber"],
    phone: ["phone", "phonenumber", "mobile", "mobilenumber", "telephone", "tel"],
    email: ["emailoptional", "email", "emailaddress"],
    subject: ["mainsubject", "subject", "subjects"],
    classes: ["classestaughtoptionalseparatewithcommas", "classestaught", "classes", "teachesin"],
  },
  learners: {
    name: ["fullname", "name", "learnername", "studentname", "pupilname", "names"],
    admissionNo: ["admissionnumber", "admissionno", "admno", "adm", "admission", "regno", "registrationnumber"],
    className: ["class", "stream", "grade", "form", "level"],
    gender: ["gendermaleorfemale", "gender", "sex"],
    yearOfStudy: ["yearofstudyoptional", "yearofstudy", "year"],
  },
  subjects: { name: ["subject", "subjects", "subjectname", "name"] },
  classes: { name: ["class", "classes", "classname", "stream", "streams", "name"] },
};
const SHEET_NAMES = {
  teachers: ["teachers", "teacher", "staff", "teachingstaff"],
  learners: ["learners", "learner", "students", "student", "pupils", "trainees"],
  subjects: ["subjects", "subject", "learningareas"],
  classes: ["classes", "class", "streams", "levels"],
};

const norm = (s) => String(s == null ? "" : s).toLowerCase().replace(/[^a-z]/g, "");
const text = (v, max = 200) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, max);
const uniq = (list) => {
  const seen = new Set();
  return list.filter((x) => { const k = x.toLowerCase(); if (!x || seen.has(k)) return false; seen.add(k); return true; });
};

/* "0712 345 678", "712345678" (Excel dropped the 0), "254712345678", "+254 712 345 678" -> 0712345678 / +254712345678 */
export function cleanPhone(v) {
  let p = String(v == null ? "" : v).trim().replace(/^(\d+)\.0+$/, "$1"); // Excel's "712345678.0"
  p = p.replace(/[\s\-().]/g, "");
  if (/^254[17]\d{8}$/.test(p)) p = `0${p.slice(3)}`;
  if (/^[17]\d{8}$/.test(p)) p = `0${p}`;
  return p;
}
export const phoneOk = (p) => /^(\+254|0)[17]\d{8}$/.test(p);

/* "M", "boy", "male" -> Male; "F", "girl", "female" -> Female; anything else -> "" */
export function cleanGender(v) {
  const g = norm(v);
  if (["m", "male", "boy", "b"].includes(g)) return "Male";
  if (["f", "female", "girl", "g"].includes(g)) return "Female";
  return "";
}

const splitList = (v) => uniq(String(v == null ? "" : v).split(/[,;\n]/).map((x) => text(x, 100)).filter(Boolean));

/* ---------------- the template ---------------- */
function sheetOf(XLSX, header, rows, widths) {
  const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
  ws["!cols"] = widths.map((wch) => ({ wch }));
  return ws;
}

export function readmeRows(schoolName) {
  return [
    [`School setup template${schoolName ? ` for ${schoolName}` : ""}`],
    [""],
    ["How to use it"],
    ["1. Fill in the Subjects, Classes, Teachers and Learners sheets. One row for each subject, class or person."],
    ["2. Keep the first row of every sheet (the column names) as it is."],
    ["3. Save the file, go back to the school setup in Doravo and press Upload filled template."],
    ["4. Doravo checks every row first and shows anything to fix before adding them."],
    ["5. When they are added, download the sign-in list: it has every username and one-time password. It shows only once."],
    [""],
    ["Subjects and Classes"],
    ["They start with your school's list (or the usual ones for your school type). Delete the rows you do not have and add your own."],
    ["A class or subject typed on the Teachers or Learners sheet is added for you, even if it is not on these sheets."],
    [""],
    ["Teachers"],
    ["Full name: at least 3 letters.  Staff number: their username (letters, numbers, / . _ -), for example TSC/12345 or T001."],
    ["Phone: a Kenyan mobile number, for example 0712 345 678.  Main subject: the subject they teach most."],
    ["Classes taught: optional, separate with commas, for example Grade 7, Grade 8."],
    [""],
    ["Learners"],
    ["Full name: at least 3 letters.  Admission number: their username.  Class: for example Grade 4 East."],
    ["Gender: Male or Female (M and F work too).  Year of study: optional; Doravo takes it from the class (Grade 4 is year 4)."],
    [""],
    ["Example"],
    ["Teachers sheet:", "Dominic Otieno", "TSC/12345", "0712 345 678", "", "Mathematics", "Grade 7, Grade 8"],
    ["Learners sheet:", "Achieng Mary", "ADM/2026/001", "Grade 7", "Female", ""],
    [""],
    ["Everyone signs in with the one-time password from the sign-in list and then chooses their own password."],
  ];
}

export function buildTemplate(XLSX, { schoolName = "", classes = [], subjects = [] } = {}) {
  const wb = XLSX.utils.book_new();
  const readme = XLSX.utils.aoa_to_sheet(readmeRows(schoolName));
  readme["!cols"] = [{ wch: 110 }, { wch: 18 }, { wch: 14 }, { wch: 14 }, { wch: 10 }, { wch: 14 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, readme, SHEETS.readme);
  XLSX.utils.book_append_sheet(wb, sheetOf(XLSX, COLUMNS.subjects, uniq(subjects.map((x) => text(x, 150))).map((n) => [n]), WIDTHS.subjects), SHEETS.subjects);
  XLSX.utils.book_append_sheet(wb, sheetOf(XLSX, COLUMNS.classes, uniq(classes.map((x) => text(x, 100))).map((n) => [n]), WIDTHS.classes), SHEETS.classes);
  XLSX.utils.book_append_sheet(wb, sheetOf(XLSX, COLUMNS.teachers, [], WIDTHS.teachers), SHEETS.teachers);
  XLSX.utils.book_append_sheet(wb, sheetOf(XLSX, COLUMNS.learners, [], WIDTHS.learners), SHEETS.learners);
  return wb;
}

/* ---------------- reading a filled template ---------------- */
function findSheet(wb, kind) {
  const names = wb.SheetNames || [];
  const hit = names.find((n) => SHEET_NAMES[kind].includes(norm(n)));
  return hit ? { name: hit, ws: wb.Sheets[hit] } : null;
}

/* Which column holds which field: exact header word first, then a header that starts with one (e.g. "Email address"). */
function mapHeader(cells, fields) {
  const keys = cells.map(norm);
  const map = {};
  for (const [field, words] of Object.entries(fields)) {
    let i = keys.findIndex((k) => k && words.includes(k));
    if (i === -1) i = keys.findIndex((k) => k && words.some((w) => w.length >= 4 && k.startsWith(w)));
    if (i !== -1 && !Object.values(map).includes(i)) map[field] = i;
  }
  return map;
}

/* Rows of one sheet as { row (the Excel row number), values by field }. Header = the first row (of the first 5)
   that names the first field. Fully empty rows are skipped. */
function readRows(XLSX, ws, fields) {
  if (!ws || !ws["!ref"]) return { rows: [], header: false };
  const start = XLSX.utils.decode_range(ws["!ref"]).s.r;
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "", raw: false, blankrows: true });
  const firstField = Object.keys(fields)[0];
  let h = -1, map = null;
  for (let i = 0; i < Math.min(5, aoa.length); i++) {
    const m = mapHeader(aoa[i] || [], fields);
    if (m[firstField] !== undefined) { h = i; map = m; break; }
  }
  if (h === -1) return { rows: [], header: false };
  const rows = [];
  for (let i = h + 1; i < aoa.length && rows.length < MAX_ROWS; i++) {
    const cells = aoa[i] || [];
    if (!cells.some((c) => text(c))) continue;
    const v = {};
    for (const [f, col] of Object.entries(map)) v[f] = cells[col];
    rows.push({ row: start + i + 1, v });
  }
  return { rows, header: true };
}

/* -> { subjects, classes, teachers, learners, problems: [{ sheet, row, message }], sheetsFound } */
export function parseWorkbook(XLSX, wb, { yearFromClass = () => 1 } = {}) {
  const problems = [];
  const sheetsFound = {};
  const read = (kind) => {
    const s = findSheet(wb, kind);
    sheetsFound[kind] = !!s;
    if (!s) return [];
    const r = readRows(XLSX, s.ws, FIELDS[kind]);
    if (!r.header && s.ws && s.ws["!ref"]) problems.push({ sheet: s.name, row: 1, message: `The first row must have the column names (${COLUMNS[kind].join(", ")}).` });
    return r.rows;
  };
  const subjects = uniq(read("subjects").map((r) => text(r.v.name, 150)).filter(Boolean));
  const classes = uniq(read("classes").map((r) => text(r.v.name, 100)).filter(Boolean));

  const teachers = [];
  const staffSeen = new Map();
  for (const { row, v } of read("teachers")) {
    const t = { row, name: text(v.name, 150), staffId: text(v.staffId, 50), phone: cleanPhone(v.phone), email: text(v.email, 160), subject: text(v.subject, 150), classes: splitList(v.classes) };
    const bad = [];
    if (t.name.length < 3) bad.push("type the full name");
    if (!/^[A-Za-z0-9/_.-]{2,50}$/.test(t.staffId)) bad.push("type the staff number (letters, numbers, / . _ -, no spaces)");
    else if (staffSeen.has(t.staffId.toLowerCase())) bad.push(`staff number ${t.staffId} is also on row ${staffSeen.get(t.staffId.toLowerCase())}`);
    if (!phoneOk(t.phone)) bad.push("type a phone number like 0712 345 678");
    if (t.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t.email)) bad.push("the email does not look right");
    if (!t.subject) bad.push("type the main subject");
    if (t.staffId && !staffSeen.has(t.staffId.toLowerCase())) staffSeen.set(t.staffId.toLowerCase(), row);
    if (bad.length) problems.push({ sheet: SHEETS.teachers, row, message: `${t.name || "This teacher"}: ${bad.join("; ")}.` });
    else teachers.push(t);
  }

  const learners = [];
  const admSeen = new Map();
  for (const { row, v } of read("learners")) {
    const className = text(v.className, 100);
    const yearTyped = text(v.yearOfStudy, 10);
    const year = yearTyped ? parseInt(yearTyped, 10) : (className ? yearFromClass(className) : NaN);
    const l = { row, name: text(v.name, 150), admissionNo: text(v.admissionNo, 50), className, gender: cleanGender(v.gender), yearOfStudy: year };
    const bad = [];
    if (l.name.length < 3) bad.push("type the full name");
    if (!/^[A-Za-z0-9/_.-]{1,50}$/.test(l.admissionNo)) bad.push("type the admission number (letters, numbers, / . _ -, no spaces)");
    else if (admSeen.has(l.admissionNo.toLowerCase())) bad.push(`admission number ${l.admissionNo} is also on row ${admSeen.get(l.admissionNo.toLowerCase())}`);
    if (!l.className) bad.push("type the class");
    if (!l.gender) bad.push("type Male or Female");
    if (!(year >= 1 && year <= 13)) bad.push("the year of study must be 1 to 13");
    if (l.admissionNo && !admSeen.has(l.admissionNo.toLowerCase())) admSeen.set(l.admissionNo.toLowerCase(), row);
    if (bad.length) problems.push({ sheet: SHEETS.learners, row, message: `${l.name || "This learner"}: ${bad.join("; ")}.` });
    else learners.push(l);
  }
  return { subjects, classes, teachers, learners, problems, sheetsFound };
}

/* What the file adds, for the check screen: classes and subjects named on the people sheets count too. */
export function summarize(parsed, have = { classes: [], subjects: [] }) {
  const known = (list) => new Set(list.map((x) => String(x).toLowerCase()));
  const hc = known(have.classes || []), hs = known(have.subjects || []);
  const classes = uniq([...parsed.classes, ...parsed.learners.map((l) => l.className), ...parsed.teachers.flatMap((t) => t.classes)]);
  const subjects = uniq([...parsed.subjects, ...parsed.teachers.map((t) => t.subject)]);
  return {
    newClasses: classes.filter((c) => !hc.has(c.toLowerCase())),
    newSubjects: subjects.filter((s) => !hs.has(s.toLowerCase())),
    teachers: parsed.teachers.length,
    learners: parsed.learners.length,
    problems: parsed.problems.length,
  };
}

/* Batches for POST /school-setup/import: classes and subjects go with the first one; people BATCH_SIZE at a time. */
export function makeBatches(parsed, size = BATCH_SIZE) {
  const people = [...parsed.teachers.map((t) => ["teachers", t]), ...parsed.learners.map((l) => ["learners", l])];
  const out = [];
  for (let i = 0; i < Math.max(people.length, 1); i += size) {
    const part = people.slice(i, i + size);
    const b = { teachers: part.filter(([k]) => k === "teachers").map(([, x]) => x), learners: part.filter(([k]) => k === "learners").map(([, x]) => x) };
    if (i === 0) { b.classes = parsed.classes; b.subjects = parsed.subjects; }
    out.push(b);
  }
  return out;
}

/* The sign-in list: one sheet for teachers, one for learners, only the rows that were added. */
export function buildSignInList(XLSX, { schoolName = "", teachers = [], learners = [] } = {}) {
  const wb = XLSX.utils.book_new();
  const note = [`${schoolName ? `${schoolName}: ` : ""}one-time passwords. Give each person their own line; they choose a new password at the first sign-in.`];
  const t = XLSX.utils.aoa_to_sheet([note, [], ["Full name", "Username", "One-time password"], ...teachers.filter((x) => x.ok).map((x) => [x.name, x.username, x.password])]);
  t["!cols"] = [{ wch: 30 }, { wch: 18 }, { wch: 20 }];
  const l = XLSX.utils.aoa_to_sheet([note, [], ["Full name", "Class", "Username", "One-time password"], ...learners.filter((x) => x.ok).map((x) => [x.name, x.className, x.username, x.password])]);
  l["!cols"] = [{ wch: 30 }, { wch: 16 }, { wch: 18 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, t, "Teachers");
  XLSX.utils.book_append_sheet(wb, l, "Learners");
  return wb;
}

/* A workbook as an .xlsx Blob (saved with utils/serverPdf.js saveBlob, which also works in the apps). */
export function workbookBlob(XLSX, wb) {
  const data = XLSX.write(wb, { type: "array", bookType: "xlsx" });
  return new Blob([data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
