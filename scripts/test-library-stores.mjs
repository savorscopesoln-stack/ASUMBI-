// Update 93: the library (QR stickers + ISBN, lend/return, lost books to fees, clearance) and stores & assets
// (deliveries, issues, stock counts, meal cost, student issues as a record only, the asset register).
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";

let n = 0;
const t = async (name, fn) => { await fn(); n += 1; console.log("  ✓", name); };
const read = (p) => fs.readFileSync(p, "utf8");
const require = createRequire(import.meta.url);
Object.assign(process.env, { DB_USER: "x", DB_PASSWORD: "x", DB_SERVER: "localhost", DB_NAME: "x", JWT_SECRET: "abcdefghijklmnopqrstuvwxyz0123456789" });

await t("pages: keys, routes, menu hub, page-access switches, guides", () => {
  const perms = read("src/permissions.js");
  const app = read("src/App.jsx");
  const hubs = read("src/moduleHubs.js");
  const access = read("src/config/componentAccess.js");
  const guides = read("src/guides/guidesMore.js");
  const { PAGE_KEYS } = require("../../backend/utils/pages.js");
  for (const [k, r] of [["Library", "/library"], ["Stores", "/stores"]]) {
    assert.ok(PAGE_KEYS.includes(k), k);
    assert.ok(perms.includes(`key: "${k}"`) && perms.includes(`route: "${r}"`), k);
    assert.ok(access.includes(`["admin", "${k}",`), k);
    assert.ok(hubs.includes(`page: "${k}", route: "${r}"`), k);
    assert.ok(app.includes(`path="${r}"`) && app.includes(`page="${k}"`), k);
    assert.ok(guides.includes(`portal: "admin"`) && guides.includes(`route: "${r}"`), k);
  }
  assert.ok(app.includes('import("./pages/library/Library")') && app.includes('import("./pages/stores/Stores")'));
});

await t("library page: scan (QR + ISBN barcodes) with a typed fallback, the lending desk and the fees confirmation", () => {
  const s = read("src/pages/library/Library.jsx");
  assert.ok(s.includes("<QrScanner") && s.includes("barcodes"));
  assert.ok(s.includes('placeholder="LIB-00123, 123 or the ISBN"'));
  for (const call of ['API.post("/library/lend"', 'API.post("/library/return"', "/library/loans/${loan.id}/lost", 'API.get("/library/stickers.pdf"', 'API.post("/library/clearance"']) assert.ok(s.includes(call), call);
  assert.ok(s.includes("confirm: true") && s.includes("useConfirm") && s.includes("<ConfirmProvider>"));
  assert.ok(s.includes('endpoint="/library/students"'));
  assert.ok(!/fine per day|daily fine|late fee/i.test(s));
});

await t("scanner: book barcodes only when asked; the QR-only default is unchanged", () => {
  const q = read("src/components/attendance/QrScanner.jsx");
  assert.ok(q.includes('barcodes = false'));
  assert.ok(q.includes('barcodes ? ["qr_code", "ean_13", "ean_8"] : ["qr_code"]'));
  const picker = read("src/components/care/CareStudentPicker.jsx");
  assert.ok(picker.includes('endpoint = "/care/students"') && picker.includes("API.get(endpoint,"));
});

await t("stores page: every tab, meal cost, student issues are a record only", () => {
  const s = read("src/pages/stores/Stores.jsx");
  for (const k of ['key: "stock"', 'key: "delivery"', 'key: "issue"', 'key: "count"', 'key: "meal"', 'key: "students"', 'key: "assets"', 'key: "history"']) assert.ok(s.includes(k), k);
  for (const call of ['API.get("/stores/meal-cost"', 'API.post("/stores/student-issues"', 'API.post("/stores/assets"', "/stores/${kind === \"delivery\" ? \"deliveries\""]) assert.ok(s.includes(call), call);
  assert.ok(s.includes("Nothing is charged to fees") || s.includes("nothing is charged to fees"));
  assert.ok(!/student-fees|addCharges/.test(s));
});

await t("the backend options the pages hard-code match the services", () => {
  const L = require("../../backend/services/library/library.js");
  const lib = read("src/pages/library/Library.jsx");
  for (const [k, l] of L.CATEGORIES) assert.ok(lib.includes(`["${k}", "${l}"]`), k);
  for (const [k, l] of L.CONDITIONS) assert.ok(lib.includes(`["${k}", "${l}"]`), k);
});

await t("update 99: free resources for librarian, teachers and students; suggested books for the librarian", () => {
  const lib = read("src/pages/library/Library.jsx");
  const shelf = read("src/components/library/FreeShelf.jsx");
  const sug = read("src/components/library/SuggestedBooks.jsx");
  const page = read("src/pages/library/LibraryShelfPage.jsx");
  const app = read("src/App.jsx");
  const hubs = read("src/moduleHubs.js");
  const access = read("src/config/componentAccess.js");
  const guides = read("src/guides/guidesMore.js");
  assert.ok(lib.includes('{ key: "suggested", label: "Suggested books"') && lib.includes('{ key: "free", label: "Free resources"'));
  assert.ok(lib.includes("<SuggestedBooks notify={notify} onChanged={changed} />") && lib.includes('<FreeShelf audience="librarian" />'));
  assert.ok(shelf.includes('API.get("/library-shelf"') && shelf.includes('target="_blank" rel="noopener noreferrer"'));
  assert.ok(shelf.includes('audience !== "student"'), "only staff switch the school type");
  assert.ok(sug.includes('API.get("/library/suggested"') && sug.includes('API.post("/library/suggested"') && sug.includes("<ExportButtons"));
  assert.ok(page.includes("<FreeShelf audience={audience} />"));
  for (const p of ["teacher", "student"]) {
    assert.ok(app.includes(`<Route path="library" element={<LibraryShelfPage audience="${p}" />} />`), p);
    assert.ok(hubs.includes(`module: "library", tabs: [{ label: "Free resources", path: "/${p}/library" }]`), p);
    assert.ok(access.includes(`["${p}", "/${p}/library",`), p);
    assert.ok(guides.includes(`portal: "${p}", cat: "Library", icon: "Library", route: "/${p}/library"`), p);
    const layout = read(p === "teacher" ? "src/pages/teacher/TeacherLayout.jsx" : "src/pages/Student/StudentLayout.jsx");
    assert.ok(layout.includes(`path: "/${p}/library"`), p);
  }
  assert.ok(guides.includes('id: "a-library-suggested"') && guides.includes('id: "a-library-free"'));
  const R = require("../../backend/utils/moduleRegistry.js");
  assert.deepStrictEqual(R.findFeature("library", "shelf").pages, { student: ["/student/library"], teacher: ["/teacher/library"] });
  const SH = require("../../backend/services/library/shelf.js");
  const cats = new Set(SH.SUGGESTED.map((b) => b.category));
  for (const c of cats) assert.ok(sug.includes(`["${c}", `), `SuggestedBooks groups ${c}`);
  const kinds = SH.KINDS.map(([k]) => k);
  for (const k of kinds) assert.ok(shelf.includes(`${k}:`), `FreeShelf icon for ${k}`);
});

console.log(`\n${n} library & stores checks passed`);
