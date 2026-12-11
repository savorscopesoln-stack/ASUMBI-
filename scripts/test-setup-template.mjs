/* Run: node scripts/test-setup-template.mjs   (no framework — plain node:assert)
   Update 64: the Excel template in the school setup (src/utils/setupTemplate.js) and the welcome screen after
   sign-in (src/utils/welcome.js). */
import assert from "node:assert/strict";
import fs from "node:fs";
import * as XLSX from "xlsx";
import {
  TEMPLATE_FILE, SIGNIN_FILE, SHEETS, COLUMNS, BATCH_SIZE, cleanPhone, phoneOk, cleanGender,
  buildTemplate, parseWorkbook, summarize, makeBatches, buildSignInList,
} from "../src/utils/setupTemplate.js";
// setupSuggestions.js imports a .json file plain Node cannot load, so its yearFromClass is read from the source itself
const SUGG = fs.readFileSync(new URL("../src/config/setupSuggestions.js", import.meta.url), "utf8");
const yearFromClass = new Function(`${SUGG.match(/export function yearFromClass[\s\S]*?\n}/)[0].replace("export ", "")}; return yearFromClass;`)();
import { welcomeName, welcomeInitials, welcomeTitle, welcomeWait, WELCOME_MIN_MS, WELCOME_MAX_MS } from "../src/utils/welcome.js";

let n = 0, failed = 0;
const pending = [];
const test = (name, fn) => {
  const run = async () => { try { await fn(); n++; console.log("  ok  ", name); } catch (e) { failed++; console.log("  FAIL", name, "\n      ", e.stack || e.message); } };
  pending.push(run);
};
/* Round trip through real .xlsx bytes, as when the school saves the file in Excel and uploads it. */
const roundTrip = (wb) => XLSX.read(XLSX.write(wb, { type: "array", bookType: "xlsx" }), { type: "array" });
const fill = (wb, sheet, rows) => XLSX.utils.sheet_add_aoa(wb.Sheets[sheet], rows, { origin: -1 });
const opts = { yearFromClass };

test("the template has Read me, Subjects, Classes, Teachers and Learners, with the school's own classes and subjects", () => {
  const wb = roundTrip(buildTemplate(XLSX, { schoolName: "Hill School", classes: ["Grade 7", "Grade 8"], subjects: ["English", "Mathematics"] }));
  assert.deepEqual(wb.SheetNames, [SHEETS.readme, SHEETS.subjects, SHEETS.classes, SHEETS.teachers, SHEETS.learners]);
  const rows = (s) => XLSX.utils.sheet_to_json(wb.Sheets[s], { header: 1, defval: "" });
  assert.deepEqual(rows(SHEETS.teachers)[0], COLUMNS.teachers);
  assert.deepEqual(rows(SHEETS.learners)[0], COLUMNS.learners);
  assert.deepEqual(rows(SHEETS.classes).slice(1).map((r) => r[0]), ["Grade 7", "Grade 8"]);
  assert.deepEqual(rows(SHEETS.subjects).slice(1).map((r) => r[0]), ["English", "Mathematics"]);
  assert.ok(JSON.stringify(rows(SHEETS.readme)).includes("Hill School"));
  assert.match(TEMPLATE_FILE, /\.xlsx$/); assert.match(SIGNIN_FILE, /\.xlsx$/);
  const p = parseWorkbook(XLSX, wb, opts);
  assert.equal(p.teachers.length, 0, "an empty template adds no people");
  assert.equal(p.learners.length, 0);
  assert.deepEqual(p.problems, [], "an empty template is not a mistake");
});

test("a filled template comes back with every teacher and learner; the year follows the class", () => {
  const wb = buildTemplate(XLSX, { classes: ["Grade 7"], subjects: ["English"] });
  fill(wb, SHEETS.teachers, [["Dominic Otieno", "TSC/1001", "0712 345 678", "", "Mathematics", "Grade 7, Grade 8"]]);
  fill(wb, SHEETS.learners, [["Achieng Mary", "ADM/1", "Grade 8", "F", ""], ["Brian Kiprop", 1002, "Form 2", "male", 10]]);
  const p = parseWorkbook(XLSX, roundTrip(wb), opts);
  assert.deepEqual(p.problems, []);
  assert.deepEqual(p.teachers[0], { row: 2, name: "Dominic Otieno", staffId: "TSC/1001", phone: "0712345678", email: "", subject: "Mathematics", classes: ["Grade 7", "Grade 8"] });
  assert.equal(p.learners[0].gender, "Female");
  assert.equal(p.learners[0].yearOfStudy, yearFromClass("Grade 8"));
  assert.equal(p.learners[1].admissionNo, "1002", "a number typed as an admission number is kept as text");
  assert.equal(p.learners[1].yearOfStudy, 10, "a typed year wins");
  assert.deepEqual([p.learners[0].row, p.learners[1].row], [2, 3], "row numbers match what the school sees in Excel");
  const s = summarize(p, { classes: ["grade 7"], subjects: ["English"] });
  assert.deepEqual(s.newClasses, ["Grade 8", "Form 2"], "Grade 7 is already there (any spelling)");
  assert.deepEqual(s.newSubjects, ["Mathematics"]);
  assert.equal(s.teachers, 1); assert.equal(s.learners, 2);
});

test("a school's own sheet works too: other sheet names, other column names and a title row above the headers", () => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["HILL SCHOOL STUDENTS 2026"], [], ["Adm No", "Student Name", "Stream", "Sex"], ["55", "Wanjiru Njeri", "Grade 4", "Girl"]]), "Students");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Name", "TSC No", "Mobile", "Subject"], ["Ruth Akinyi", "88001", "712345678", "English"]]), "Staff");
  const p = parseWorkbook(XLSX, roundTrip(wb), opts);
  assert.deepEqual(p.problems, []);
  assert.equal(p.sheetsFound.learners, true); assert.equal(p.sheetsFound.teachers, true);
  assert.equal(p.learners[0].name, "Wanjiru Njeri"); assert.equal(p.learners[0].className, "Grade 4"); assert.equal(p.learners[0].gender, "Female");
  assert.equal(p.learners[0].row, 4);
  assert.equal(p.teachers[0].phone, "0712345678", "Excel dropped the leading 0");
});

test("phone numbers and gender are cleaned the way Kenyan schools type them", () => {
  assert.equal(cleanPhone("0712 345 678"), "0712345678");
  assert.equal(cleanPhone(712345678), "0712345678");
  assert.equal(cleanPhone("254712345678"), "0712345678");
  assert.equal(cleanPhone("712345678.0"), "0712345678", "a number Excel saved with .0");
  assert.equal(cleanPhone("+254 712-345-678"), "+254712345678");
  assert.equal(cleanPhone("0112345678"), "0112345678");
  assert.ok(phoneOk(cleanPhone("0112 345 678")));
  assert.ok(!phoneOk(cleanPhone("12345")));
  for (const v of ["M", "male", "Boy", " MALE "]) assert.equal(cleanGender(v), "Male", v);
  for (const v of ["F", "female", "girl", "Female"]) assert.equal(cleanGender(v), "Female", v);
  assert.equal(cleanGender("x"), "");
});

test("mistakes are listed by sheet and row and those rows are left out; the others still go", () => {
  const wb = buildTemplate(XLSX, {});
  fill(wb, SHEETS.teachers, [["Jo", "T 1", "12", "bad@", "", ""], ["Peter Mwangi", "T2", "0722000000", "", "English", ""], ["Peter Again", "t2", "0722000001", "", "English", ""]]);
  fill(wb, SHEETS.learners, [["Ann Wambui", "A1", "Grade 3", "Female", ""], ["Ann Two", "a1", "Grade 3", "Female", ""], ["No Class", "A3", "", "", ""], ["Too Old", "A4", "Grade 3", "M", 20]]);
  const p = parseWorkbook(XLSX, roundTrip(wb), opts);
  assert.deepEqual(p.teachers.map((t) => t.name), ["Peter Mwangi"]);
  assert.deepEqual(p.learners.map((l) => l.name), ["Ann Wambui"]);
  const where = p.problems.map((x) => `${x.sheet}:${x.row}`);
  assert.deepEqual(where, ["Teachers:2", "Teachers:4", "Learners:3", "Learners:4", "Learners:5"]);
  const msg = (sheet, row) => p.problems.find((x) => x.sheet === sheet && x.row === row).message;
  assert.match(msg("Teachers", 2), /full name/); assert.match(msg("Teachers", 2), /staff number/); assert.match(msg("Teachers", 2), /phone/);
  assert.match(msg("Teachers", 2), /email/); assert.match(msg("Teachers", 2), /main subject/);
  assert.match(msg("Teachers", 4), /also on row 3/, "duplicate staff numbers are caught, any case");
  assert.match(msg("Learners", 3), /also on row 2/);
  assert.match(msg("Learners", 4), /class/); assert.match(msg("Learners", 4), /Male or Female/);
  assert.match(msg("Learners", 5), /1 to 13/);
});

test("a sheet with no column names says so", () => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Dominic", "x", "y"]]), "Teachers");
  const p = parseWorkbook(XLSX, roundTrip(wb), opts);
  assert.equal(p.problems.length, 1);
  assert.match(p.problems[0].message, /column names/);
});

test("batches: at most BATCH_SIZE people each, under the server's 50; classes and subjects go first", () => {
  assert.ok(BATCH_SIZE <= 50);
  const parsed = { classes: ["Grade 1"], subjects: ["English"], teachers: Array.from({ length: 5 }, (_, i) => ({ row: i + 2 })), learners: Array.from({ length: 90 }, (_, i) => ({ row: i + 2 })) };
  const b = makeBatches(parsed);
  assert.equal(b.length, 3);
  assert.deepEqual(b.map((x) => x.teachers.length + x.learners.length), [40, 40, 15]);
  assert.deepEqual(b[0].classes, ["Grade 1"]); assert.deepEqual(b[0].subjects, ["English"]);
  assert.equal(b[1].classes, undefined);
  assert.equal(b.flatMap((x) => x.learners).length, 90);
  const only = makeBatches({ classes: ["Grade 1"], subjects: [], teachers: [], learners: [] });
  assert.equal(only.length, 1, "a file with only classes still sends one batch");
});

test("the sign-in list has only the people who were added, with their usernames and one-time passwords", () => {
  const wb = roundTrip(buildSignInList(XLSX, {
    schoolName: "Hill School",
    teachers: [{ ok: true, name: "Dominic Otieno", username: "TSC/1001", password: "Pw1" }, { ok: false, name: "X", error: "no" }],
    learners: [{ ok: true, name: "Achieng Mary", className: "Grade 8", username: "ADM/1", password: "Pw2" }],
  }));
  const rows = (s) => XLSX.utils.sheet_to_json(wb.Sheets[s], { header: 1, defval: "" }).filter((r) => r.some(Boolean));
  assert.deepEqual(rows("Teachers").slice(2), [["Dominic Otieno", "TSC/1001", "Pw1"]]);
  assert.deepEqual(rows("Learners").slice(2), [["Achieng Mary", "Grade 8", "ADM/1", "Pw2"]]);
  assert.match(rows("Teachers")[0][0], /Hill School/);
});

test("the setup screen offers the template and sends the batches to the import", () => {
  const ui = fs.readFileSync(new URL("../src/components/setup/SetupExcelImport.jsx", import.meta.url), "utf8");
  const page = fs.readFileSync(new URL("../src/pages/SchoolSetup.jsx", import.meta.url), "utf8");
  assert.ok(ui.includes('API.post("/school-setup/import"'));
  assert.ok(ui.includes('import("xlsx")'), "xlsx loads only when needed");
  assert.ok(page.includes("<SetupExcelImport"));
});

/* ---- welcome screen ---- */
test("welcome: the first name, without titles; capitals tidied; the username when there is no name", () => {
  assert.equal(welcomeName({ name: "Dominic Otieno" }), "Dominic");
  assert.equal(welcomeName({ name: "Mr. Dominic Otieno" }), "Dominic");
  assert.equal(welcomeName({ name: "DR. ACHIENG MARY" }), "Achieng");
  assert.equal(welcomeName({ name: "  wanjiru  " }), "Wanjiru");
  assert.equal(welcomeName({ name: "", username: "admin@hill" }), "Admin");
  assert.equal(welcomeName({ name: "", username: "ADM/1002" }), "Adm");
  assert.equal(welcomeName({ username: "1002" }), "", "a number is not a name");
  assert.equal(welcomeInitials({ name: "Mr Dominic Otieno" }), "DO");
  assert.equal(welcomeInitials({ name: "Brian" }), "B");
  assert.equal(welcomeTitle({ name: "Dominic Otieno" }), "Welcome back, Dominic");
  assert.equal(welcomeTitle({ name: "Dominic Otieno", mustChangePassword: true }), "Welcome, Dominic");
  assert.equal(welcomeTitle({ username: "1002" }), "Welcome back");
});

test("welcome: stays at least the minimum, waits for the dashboard, never past the maximum", async () => {
  assert.ok(WELCOME_MIN_MS >= 1500 && WELCOME_MIN_MS <= 2500, "about two seconds");
  assert.ok(WELCOME_MAX_MS > WELCOME_MIN_MS && WELCOME_MAX_MS <= 6000);
  const t0 = Date.now();
  await welcomeWait(Promise.resolve(), { min: 60, max: 400 });
  assert.ok(Date.now() - t0 >= 55, "a fast dashboard still shows the welcome for the minimum");
  const t1 = Date.now();
  await welcomeWait(new Promise((r) => setTimeout(r, 150)), { min: 60, max: 400 });
  const d1 = Date.now() - t1;
  assert.ok(d1 >= 140 && d1 < 380, `waits for a slower dashboard (${d1} ms)`);
  const t2 = Date.now();
  await welcomeWait(new Promise(() => {}), { min: 60, max: 200 });
  const d2 = Date.now() - t2;
  assert.ok(d2 >= 190 && d2 < 380, `a dashboard that never answers does not keep them waiting (${d2} ms)`);
  await welcomeWait(Promise.reject(new Error("offline")), { min: 10, max: 50 }); // a failed prefetch never breaks sign-in
});

test("welcome: Login shows it after a correct sign-in, but not before the first-sign-in password change", () => {
  const login = fs.readFileSync(new URL("../src/pages/Login.jsx", import.meta.url), "utf8");
  assert.ok(login.includes("<WelcomeBack"));
  assert.equal((login.match(/finishSignIn\(user\)/g) || []).length, 3, "password, two-step code and fingerprint");
  const i = login.indexOf("if (user.mustChangePassword)");
  assert.ok(i > 0 && i < login.indexOf("finishSignIn(user);", login.indexOf("const login = async")), "the password change comes first");
  const rp = fs.readFileSync(new URL("../src/utils/routePrefetch.js", import.meta.url), "utf8");
  assert.match(rp, /return ready;\s*\}/, "prefetchAfterLogin returns something to wait on");
});

for (const run of pending) await run();
console.log(`\n${n} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
