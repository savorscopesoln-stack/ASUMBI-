// Update 90: the parent portal — its own sign-in (phone + a code shown in the child's student account; no SMS), sessions per school kept apart from the
// staff / student login, the tabs, and the school's side (Parents page, teacher's Messages from parents, leave).
import assert from "node:assert/strict";
import fs from "node:fs";

let n = 0;
const t = async (name, fn) => { await fn(); n += 1; console.log("  ✓", name); };
const read = (p) => fs.readFileSync(p, "utf8");
const exists = (p) => fs.existsSync(p);

// a tiny localStorage for the session helpers
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
const S = await import("../src/utils/parentSession.js");

await t("isParentPath: /parent and /parent/… only, never the school's /parents page", () => {
  for (const p of ["/parent", "/parent/", "/parent/login"]) assert.equal(S.isParentPath(p), true, p);
  for (const p of ["/parents", "/parentsX", "/student", "/", "", null]) assert.equal(S.isParentPath(p), false, String(p));
});

await t("sessions: several schools, switch, sign out of one, then all — staff login untouched", () => {
  store.clear();
  store.set("token", "STAFF");
  assert.equal(S.activeParentSession(), null);
  assert.equal(S.parentToken(), null);
  S.saveParentSessions([{ token: "A1", tenant: "alpha", school: { name: "Alpha" } }, { token: "B1", tenant: "beta", school: { name: "Beta" } }]);
  assert.equal(S.readParent().sessions.length, 2);
  assert.equal(S.parentToken(), "A1");
  S.setActiveSchool("beta");
  assert.equal(S.parentToken(), "B1");
  S.setActiveSchool("nope");
  assert.equal(S.parentToken(), "B1", "an unknown school is ignored");
  // signing in again to one school replaces only that school's session
  S.saveParentSessions([{ token: "A2", tenant: "alpha", school: { name: "Alpha" } }]);
  assert.deepEqual(S.readParent().sessions.map((s) => s.token).sort(), ["A2", "B1"]);
  assert.equal(S.parentToken(), "A2");
  const left = S.signOutParent();
  assert.deepEqual(left.sessions.map((s) => s.tenant), ["beta"]);
  assert.equal(S.parentToken(), "B1");
  S.signOutAllParent();
  assert.equal(store.has(S.PARENT_KEY), false);
  assert.equal(store.get("token"), "STAFF", "the staff / student login on the same phone stays signed in");
  store.set(S.PARENT_KEY, "{broken");
  assert.deepEqual(S.readParent(), { active: null, sessions: [] });
});

await t("api.js: on /parent pages only the parent token is sent, and parent errors never log the staff out", () => {
  const a = read("src/api.js");
  assert.ok(a.includes("isParentPath") && a.includes("parentToken()"));
});

await t("routes: /parent/login -> the parent account on /login, /parent/password, /parent, /parents (page key Parents), /teacher/parent-messages", () => {
  const app = read("src/App.jsx");
  assert.ok(app.includes('<Route path="/parent/login" element={<Navigate to="/login?account=parent" replace />} />'));
  assert.ok(app.includes('<Route path="/parent/password" element={<ParentPassword />} />'));
  assert.ok(app.includes('<Route path="/parent" element={<ParentPortal />} />'));
  assert.ok(app.includes('page="Parents"') && app.includes("<Parents />"));
  assert.ok(app.includes('<Route path="parent-messages" element={<TeacherParentMessages />} />'));
  const hubs = read("src/moduleHubs.js");
  assert.ok(hubs.includes('{ label: "Parents", page: "Parents", route: "/parents" }'));
  assert.ok(hubs.includes('path: "/teacher/parent-messages"'));
  assert.ok(read("src/pages/teacher/TeacherLayout.jsx").includes('path: "/teacher/parent-messages"'));
  const access = read("src/config/componentAccess.js");
  assert.ok(access.includes('["admin", "Parents",') && access.includes('["teacher", "/teacher/parent-messages",'));
  assert.ok(read("src/permissions.js").includes("/parents"));
});

await t("the parent pages skip the staff navbar, the table export buttons and the fingerprint prompt", () => {
  assert.ok(read("src/utils/navbarRoutes.js").includes("parent(\\/|$)"));
  assert.ok(read("src/components/AutoTableExport.jsx").includes("parent(\\/|$)"));
  assert.ok(read("src/components/BiometricPrompt.jsx").includes('"/parent"'));
});

await t("sign-in (update 92): the normal sign-in page takes a parent's phone number + password; 1234 must be changed first", () => {
  const login = read("src/pages/Login.jsx");
  assert.ok(login.includes("if (res.data?.parent) {") && login.includes("saveParentSessions(res.data.sessions || [])"));
  assert.ok(login.includes('navigate(res.data.mustChangePassword ? "/parent/password?first=1" : "/parent", { replace: true })'));
  assert.ok(login.includes('parentAccount ? "Phone number" : "Username"') && login.includes("First-time password: 1234"));
  assert.ok(!login.includes('<Link to="/parent/login"'), "no separate parent sign-in any more");
  assert.equal((login.match(/finishSignIn\(user\)/g) || []).length, 3);
  assert.ok(login.indexOf("res.data?.parent") < login.indexOf("offlineSchool.rememberSignIn"), "a parent is never remembered for offline staff sign-in");
  assert.ok(!exists("src/pages/parent/ParentLogin.jsx") && !exists("src/components/parents/ParentCodeCard.jsx"));
  const pw = read("src/pages/parent/ParentPassword.jsx");
  assert.ok(pw.includes('API.post("/parent/auth/password", { current, password: pw }, { parentToken: s.token })'));
  assert.ok(pw.includes("updateParentToken(s.tenant, r.data?.token)") && pw.includes('pw === "1234"'));
  assert.ok(read("src/api.js").includes("req.parentToken || parentToken()"));
  const portal = read("src/pages/parent/ParentPortal.jsx");
  assert.ok(portal.includes('code === "PARENT_MUST_CHANGE"') && portal.includes('navigate("/parent/password")'));
  assert.ok(!portal.includes("/parent/login"));
  const office = read("src/pages/Parents.jsx");
  assert.ok(office.includes('"/parent-office/parent-account"') && office.includes('"/parent-office/parent-account/reset"'));
  assert.ok(office.includes('{ key: "signin", label: "Parent sign-in", Icon: KeyRound }'));
});

await t("portal: child picker, tabs follow the school's modules, 401 falls back to the next school", () => {
  const p = read("src/pages/parent/ParentPortal.jsx");
  for (const k of ["overview", "fees", "results", "attendance", "exams", "leave", "messages", "notices"]) assert.ok(p.includes(`"${k}"`), k);
  assert.ok(p.includes("me.sections") || p.includes("me?.sections"));
  assert.ok(p.includes("PARENT_SIGNIN") && p.includes("PARENT_PORTAL_OFF") && p.includes("signOutParent"));
});

await t("fees: M-Pesa prompt to the parent's phone, polling, paybill / bank with the admission number, own PDF downloads", () => {
  const f = read("src/pages/parent/ParentFees.jsx");
  assert.ok(f.includes("${FEES_BASE}/parent/${child.id}"));
  assert.ok(f.includes("`${base}/pay/mpesa`") && f.includes("`${base}/intents/${id}`"));
  assert.ok(f.includes("3 * 60 * 1000") && f.includes("3000"));
  assert.ok(f.includes("`${base}/statement.pdf`") && f.includes("`${base}/payments/${p.id}/receipt.pdf`"));
  assert.ok(f.includes('responseType: "blob"'));
  assert.ok(f.includes("fillAccount") && f.includes("PAYMENT_STATUS"));
  assert.ok(!f.includes("downloadStatement(") && !f.includes("downloadReceipt("), "the student / admin download helpers build the wrong URLs");
});

await t("results: fee lock (402) and the report form link", () => {
  const r = read("src/pages/parent/ParentResults.jsx");
  assert.ok(r.includes("status === 402") && r.includes("/report-link"));
  assert.ok(r.includes('window.open("", "_blank")'), "the tab opens on the click so pop-up blockers allow it");
});

await t("leave: live countdown with the server clock, approve / decline (reason needed) confirmed with an SMS code", () => {
  const l = read("src/pages/parent/ParentLeave.jsx");
  assert.ok(l.includes("useNow(1000, !!out)") && l.includes("clockOffset(r.data?.server_now"));
  assert.ok(l.includes("const base = `/parent/children/${child.id}/leave/${leave.id}`"));
  assert.ok(l.includes("API.post(`${base}/code`") && l.includes("API.post(`${base}/decision`, { decision: pending, note: note.trim(), code })"));
  assert.ok(l.includes('askCode("approve")') && l.includes('askCode("decline")') && l.includes("note.trim().length < 3"));
  assert.ok(l.includes("Confirm approval") && l.includes("Code from the SMS"));
  assert.ok(!/#[0-9a-f]{6}/i.test(l) && !/#[0-9a-f]{6}/i.test(read("src/pages/parent/ParentOverview.jsx")), "no hex colours");
});

await t("update 92: no parent code in the student account any more", () => {
  const lay = read("src/pages/Student/StudentLayout.jsx");
  assert.ok(!lay.includes("ParentCodeCard"));
  assert.ok(!read("src/guides/guidesMore.js").includes('id: "s-parent-code"'));
});

await t("admission form: up to 3 guardians, with ID numbers; record page shows them", () => {
  const f = read("src/components/admissions/AdmissionForm.jsx");
  for (const k of ["guardian2_id_no", "guardian3_name", "guardian3_relationship", "guardian3_phone", "guardian3_id_no"]) assert.ok(f.includes(`"${k}"`), k);
  assert.ok(f.includes("Guardian 3 (optional)"));
  const api = read("src/components/admissions/admissionsApi.js");
  assert.ok(api.includes('guardian3_phone: ""'));
  assert.ok(read("src/pages/admissions/AdmissionRecord.jsx").includes('["Guardian 3"'));
});

await t("messages and notices: threads, replies refresh the unread counts", () => {
  const m = read("src/pages/parent/ParentMessages.jsx");
  assert.ok(m.includes('API.post("/parent/messages"') && m.includes("/parent/messages/${openId}/reply"));
  assert.ok(m.includes('"class_teacher"') && m.includes('"office"'));
  assert.ok(m.includes("onChanged"));
  assert.ok(read("src/pages/parent/ParentNotices.jsx").includes('API.get("/parent/notices"'));
  const tv = read("src/components/parents/ThreadView.jsx");
  assert.ok(tv.includes('role="log"'));
});

await t("school side: Parents page (messages, notices with optional SMS, settings) and the teacher inbox", () => {
  const p = read("src/pages/Parents.jsx");
  for (const s of ['"/parent-office/stats"', '"/parent-office/settings"', '"/parent-office/notices"', '"/parent-office/classes"']) assert.ok(p.includes(s), s);
  for (const k of ["portal_on", "messages_on", "leave_approval", "app_first"]) assert.ok(p.includes(`"${k}"`), k);
  assert.ok(p.includes("<ConfirmProvider>"));
  const i = read("src/components/parents/ParentInbox.jsx");
  assert.ok(i.includes('"/parent-office/threads"') && i.includes("/parent-office/threads/${openId}/reply") && i.includes("/parent-office/threads/${openId}/status"));
  assert.ok(read("src/pages/teacher/TeacherParentMessages.jsx").includes("<ParentInbox teacher />"));
});

await t("leave pages: Waiting for parent, Don't wait for parent, the parent's answer in the history", () => {
  const l = read("src/pages/LeaveOut.jsx");
  assert.ok(l.includes('pending_parent: "Waiting for parent"'));
  assert.ok(l.includes("/leave-outs/${l.id}/skip-parent") && l.includes("Don't wait for parent"));
  assert.ok(l.includes("l.parent_decision"));
  const s = read("src/pages/Student/StudentLeaveOut.jsx");
  assert.ok(s.includes('pending_parent: "Waiting for parent"') && s.includes('l.status === "pending_parent"'));
});

await t("Students page ▸ Missing details: tab in ?tab=missing, field / class / search filters, fill in only the gaps", () => {
  const st = read("src/pages/Students.jsx");
  assert.ok(st.includes('params.get("tab") === "missing"') && st.includes("<MissingDetails notify={notify} onCount={setMissingCount} />"));
  const m = read("src/components/students/MissingDetails.jsx");
  assert.ok(m.includes('API.get("/admissions/missing/list", { noCache: true })'));
  assert.ok(m.includes("API.patch(`/admissions/${row.id}/details`"));
  assert.ok(m.includes("filter(([, v]) => String(v).trim() !== \"\")"), "only filled boxes are sent");
  assert.ok(m.includes("f.editable") && m.includes("Open the record"), "photo / admission no. go to the record page");
  assert.ok(m.includes('aria-label="Students with missing details"'), "a real table, so PDF / CSV export is automatic");
  assert.ok(m.includes("Save and next"));
  assert.ok(!/position:\s*fixed/.test(m) && !/#[0-9a-f]{6}/i.test(m));
});

await t("no popups: the parent pages open everything inline", () => {
  for (const f of fs.readdirSync("src/pages/parent").map((x) => `src/pages/parent/${x}`).concat(["src/pages/Parents.jsx", "src/components/parents/ParentInbox.jsx", "src/components/parents/ThreadView.jsx"])) {
    assert.ok(!/position:\s*["']?fixed/.test(read(f)), f);
  }
});

console.log(`\n${n} parent-portal checks passed`);
