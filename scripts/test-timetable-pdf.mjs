// Master timetable PDF: a contents page, then one full page per class / teacher / room (never squeezed).
// Run: npm run -s test:timetable-pdf
import { createServer } from "vite";
import { fileURLToPath } from "url";
import path from "path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const server = await createServer({ configFile: false, root, logLevel: "error", server: { middlewareMode: true, hmr: false },
  plugins: [{ name: "no-api", enforce: "pre", resolveId(id) { if (/schoolInfo$/.test(id)) return "\0school"; }, load(id) { if (id === "\0school") return "export const getSchoolInfo = async () => ({});"; } }] });
const M = await server.ssrLoadModule("/src/utils/timetablePdf.js");

let pass = 0, fail = 0;
const t = async (name, fn) => { try { await fn(); pass++; console.log("  ✓", name); } catch (e) { fail++; console.log("  ✗", name, "-", e.message); } };
const ok = (c, m) => { if (!c) throw new Error(m || "assertion failed"); };

const periods = ["1", "2", "B", "3", "4", "L", "5", "6"].map((l, i) => ({ label: l === "B" ? "Break" : l === "L" ? "Lunch" : l, start: `0${8 + Math.floor(i / 2)}:00`.slice(-5), end: `0${8 + Math.floor(i / 2)}:40`.slice(-5), kind: l === "B" ? "break" : l === "L" ? "lunch" : "lesson" }));
function school(nClasses) {
  const classes = Array.from({ length: nClasses }, (_, i) => ({ id: `C${i}`, name: `Form ${1 + (i % 4)} Stream ${i}` }));
  const teachers = Array.from({ length: 6 }, (_, i) => ({ id: `T${i}`, name: `Teacher ${i}`, code: `T${i}` }));
  const subjects = ["ENG", "MAT", "BIO", "CHE", "IRE", "CRE"].map((s) => ({ id: s, name: s, short: s }));
  const lessons = [], placements = [];
  classes.forEach((c, ci) => ["ENG", "MAT", "BIO", "CHE"].forEach((s, si) => {
    const id = `L${ci}-${s}`; lessons.push({ id, subjectId: s, classIds: [c.id], teacherIds: [`T${(ci + si) % 6}`], roomId: "", perWeek: 2, doubles: 0 });
    for (let k = 0; k < 2; k++) placements.push({ cardId: `${id}-${k + 1}`, lessonId: id, day: k * 2 + (si % 2), slot: si + (ci % 2), len: 1, locked: false });
  }));
  // a shared period in the first class: CRE and IRE side by side
  ["CRE", "IRE"].forEach((s, k) => { const id = `LS${k}`; lessons.push({ id, subjectId: s, classIds: ["C0"], teacherIds: [`T${k + 4}`], roomId: "", perWeek: 1, doubles: 0 }); placements.push({ cardId: `${id}-1`, lessonId: id, day: 4, slot: 5, len: 1, locked: false }); });
  return { project: { days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], periods, rooms: [], classes, teachers, subjects, lessons, departments: [{ id: "SCI", name: "Sciences", subjectIds: ["BIO", "CHE"] }] }, placements };
}
const info = { name: "Test School" };
const pageText = (doc, p) => (doc.internal.pages[p] || []).join("\n"); // raw page content, before compression

await t("16 classes: 1 contents page + 16 class pages", async () => {
  const { project, placements } = school(16);
  const { doc, model } = await M.buildMasterDoc({ project, placements, rows: "class", school: info });
  ok(model.contentsPages === 1, `contents ${model.contentsPages}`);
  ok(doc.getNumberOfPages() === 17, `pages ${doc.getNumberOfPages()}`);
  ok(model.sheets.length === 16 && model.entries.every((e, i) => e.page === i + 2), "page numbers in the contents");
});
await t("every class has its own page with its full-size title", async () => {
  const { project, placements } = school(5);
  const { doc } = await M.buildMasterDoc({ project, placements, rows: "class", school: info });
  for (let p = 2; p <= doc.getNumberOfPages(); p++) {
    const name = project.classes[p - 2].name;
    ok(pageText(doc, p).includes(`(${name})`), `${name} missing on page ${p}`);
  }
});
await t("teachers master: one page per teacher", async () => {
  const { project, placements } = school(8);
  const { doc, model } = await M.buildMasterDoc({ project, placements, rows: "teacher", school: info });
  ok(doc.getNumberOfPages() === model.contentsPages + project.teachers.length, `pages ${doc.getNumberOfPages()}`);
});
await t("rooms master (the All: Rooms button): contents page + one page per room, each room's lessons on its page", async () => {
  const { project, placements } = school(6);
  const rooms = [{ id: "R0", name: "Lab A" }, { id: "R1", name: "Room 12" }, { id: "R2", name: "Hall" }];
  project.lessons.forEach((l, i) => { l.roomId = rooms[i % 3].id; });
  const { doc, model } = await M.buildMasterDoc({ project: { ...project, rooms }, placements, rows: "room", school: info });
  ok(doc.getNumberOfPages() === model.contentsPages + 3, `pages ${doc.getNumberOfPages()}`);
  rooms.forEach((r, i) => ok(pageText(doc, model.contentsPages + i + 1).includes(`(${r.name})`), `${r.name} missing on its page`));
  ok(model.sheets.every((m) => m.periodsPerWeek > 0), "every room sheet has lessons");
});
await t("70 classes: contents run over more than one page, numbers still match", async () => {
  const { project, placements } = school(70);
  const { doc, model } = await M.buildMasterDoc({ project, placements, rows: "class", school: info });
  ok(model.contentsPages >= 2, `contents ${model.contentsPages}`);
  ok(doc.getNumberOfPages() === model.contentsPages + 70, `pages ${doc.getNumberOfPages()}`);
  ok(model.entries[0].page === model.contentsPages + 1 && model.entries[69].page === doc.getNumberOfPages(), "first/last page numbers");
});
await t("contentsLayout: the colour key never overlaps the list", async () => {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const H = doc.internal.pageSize.getHeight();
  for (const n of [1, 3, 16, 40, 75, 76, 150]) {
    const L = M.contentsLayout(doc, Array.from({ length: n }), Array.from({ length: 12 }));
    ok(L.listPages === Math.ceil(n / L.perPage), `listPages for ${n}`);
    ok(L.legendOwnPage || L.lastY + 26 + 3 * 15 <= H - 40, `legend fits for ${n}`);
  }
});
await t("nothing to print gives a clear message", async () => {
  let msg = "";
  try { await M.buildMasterDoc({ project: { ...school(1).project, classes: [] }, placements: [], rows: "class", school: info }); } catch (e) { msg = e.message; }
  ok(msg === "Nothing to print.", msg || "no error");
});
await t("department sheet is unchanged: one overview page", async () => {
  const { project, placements } = school(6);
  const { doc, model } = await M.buildMasterDoc({ project, placements, school: info, department: { id: "d:SCI", name: "Sciences department" } });
  ok(doc.getNumberOfPages() === 1, `pages ${doc.getNumberOfPages()}`);
  ok(model.rows.length > 0, "no teacher rows");
});
await t("shared period: each part shows its own subject", async () => {
  const { project, placements } = school(2);
  const { doc } = await M.buildMasterDoc({ project, placements, rows: "class", school: info });
  const s = pageText(doc, 2);
  ok(/\(CRE/.test(s) && /\(IRE/.test(s), "CRE / IRE parts missing");
});

await server.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
