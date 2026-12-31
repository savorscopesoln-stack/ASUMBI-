// More premade accounts + live event streaming — wiring checks.
// Rules: every template's pages stay inside its limit (server-enforced);
// broadcasting needs admin / Broadcaster role / nomination; watchers play
// the segment list via MediaSource; nav exists in admin, teacher, student.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const frontRoot = path.join(here, "..");
const backRoot = path.join(frontRoot, "..", "backend");
const readF = (rel) => fs.readFileSync(path.join(frontRoot, rel), "utf8");
const readB = (rel) => fs.readFileSync(path.join(backRoot, rel), "utf8");

let pass = 0;
const results = [];
const check = (label, cond) => { results.push([label, !!cond]); if (cond) pass++; };

const tpl = readB("utils/accountTemplates.js");
for (const key of ["accountant", "librarian", "storekeeper", "receptionist", "exam_officer", "timetabler", "boarding_master", "broadcaster"]) {
  check(`backend template: ${key}`, tpl.includes(`key: "${key}"`));
}
check("backend: Live Events page key", readB("utils/pages.js").includes('"Live Events"'));
check("backend: live tables in schema", ["live_broadcasts", "live_nominations"].every((s) => readB("utils/ensureSchema.js").includes(s)));
const svc = readB("services/live/service.js");
check("service: one eligibility decision (admin/role/nomination)", svc.includes("broadcastDecision") && svc.includes("broadcaster") && svc.includes("nominated"));
const routes = readB("routes/liveEvents.js");
check("routes: broadcast lifecycle + nominations + viewing", ["/nominations", "/broadcasts/:id/segments", "/broadcasts/:id/end", "/broadcasts/:id/view", "express.raw", "requireBroadcaster"].every((s) => routes.includes(s)));
check("server mounts /api/live-events", readB("server.js").includes('app.use("/api/live-events", protect'));

const perms = readF("src/permissions.js");
check("frontend templates mirror (new eight)", ["accountant", "librarian", "storekeeper", "receptionist", "exam_officer", "timetabler", "boarding_master", "broadcaster"].every((k) => perms.includes(`key: "${k}"`)));
check("frontend Live Events page key", perms.includes('key: "Live Events"'));
const studio = readF("src/pages/LiveBroadcast.jsx");
check("studio: MediaRecorder chunks + screen share", studio.includes("MediaRecorder") && studio.includes("getDisplayMedia") && studio.includes("rec.start(2000)"));
const watch = readF("src/pages/LiveWatch.jsx");
check("watch: MediaSource player + heartbeat", watch.includes("MediaSource") && watch.includes("appendBuffer") && watch.includes("/view"));
const list = readF("src/pages/LiveEvents.jsx");
check("list: watch + nominations + go live", list.includes("/live-events/nominations") && list.includes("Go live") && list.includes("Watch live"));
const app = readF("src/App.jsx");
check("routes in all three portals", (app.match(/live-events\/watch\/:id/g) || []).length >= 3 && app.includes('path="live-events/broadcast"') && app.includes('path="/live-events/broadcast"'));
const hubs = readF("src/moduleHubs.js");
check("nav tabs: student, teacher, staff", hubs.includes("s-live-events") && hubs.includes("t-live-events") && hubs.includes('page: "Live Events"'));
check("registration icons for new templates", readF("src/pages/RegistrationPage.jsx").includes("broadcaster: Video"));

for (const [label, ok] of results) console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
console.log(`\n${pass}/${results.length} passed`);
process.exit(pass === results.length ? 0 : 1);
