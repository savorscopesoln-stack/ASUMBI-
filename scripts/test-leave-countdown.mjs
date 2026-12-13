// Update 89: leave-out countdown helpers (utils/leaveCountdown.js) and the Students outside wiring.
import assert from "node:assert/strict";
import fs from "node:fs";
import { dueAtOf, isOutside, countdown, usedFraction, clockOffset, waLink } from "../src/utils/leaveCountdown.js";

let n = 0;
const t = (name, fn) => { fn(); n += 1; console.log("  ✓", name); };
const MIN = 60000;
const EXIT = Date.UTC(2026, 10, 30, 8, 0);

t("dueAtOf: due_at wins, else exit_time + duration; none before exit", () => {
  assert.equal(dueAtOf({ due_at: "2026-11-30T10:00:00.000Z" }), Date.UTC(2026, 10, 30, 10, 0));
  assert.equal(dueAtOf({ exit_time: new Date(EXIT).toISOString(), duration: 90 }), EXIT + 90 * MIN);
  assert.equal(dueAtOf({ exit_time: null, duration: 90 }), null);
  assert.equal(dueAtOf({ exit_time: new Date(EXIT).toISOString(), duration: 0 }), null);
  assert.equal(dueAtOf(null), null);
});

t("isOutside: out through the gate and not back", () => {
  assert.equal(isOutside({ exit_time: "x" }), true);
  assert.equal(isOutside({ exit_time: "x", reentry_time: "y" }), false);
  assert.equal(isOutside({}), false);
});

t("countdown: green, amber in the last 30 minutes, red and counting up once overdue", () => {
  const due = EXIT + 120 * MIN;
  const a = countdown(due, due - (65 * MIN + 5000));
  assert.deepEqual([a.overdue, a.clock, a.text, a.tone], [false, "01:05:05", "1h 05m left", "success"]);
  const b = countdown(due, due - 10 * MIN);
  assert.deepEqual([b.clock, b.text, b.tone], ["00:10:00", "10m 00s left", "warning"]);
  const c = countdown(due, due + 3 * MIN + 7000);
  assert.deepEqual([c.overdue, c.clock, c.text, c.tone], [true, "00:03:07", "Overdue by 3m 07s", "danger"]);
  const d = countdown(due, due - (2 * 86400000 + 3600000));
  assert.equal(d.clock, "2d 01:00:00");
  assert.equal(countdown(null, 0), null);
});

t("usedFraction and clockOffset", () => {
  assert.equal(usedFraction(0, 100, 50), 0.5);
  assert.equal(usedFraction(0, 100, 500), 1);
  assert.equal(usedFraction(0, 100, -5), 0);
  assert.equal(clockOffset(new Date(10000).toUTCString(), 9500), 0, "under 1.5 s is ignored");
  assert.equal(clockOffset(new Date(600000).toISOString(), 0), 600000);
  assert.equal(clockOffset(undefined, 5), 0);
});

t("waLink: digits only, encoded text, nothing for short numbers", () => {
  assert.equal(waLink("254712345678", "Hi Achieng & co"), "https://wa.me/254712345678?text=Hi%20Achieng%20%26%20co");
  assert.equal(waLink("+254 712", ""), null);
  assert.equal(waLink(null), null);
});

t("panel wiring: Leave-out and Gate pages show it; links open outside; student pages show the timer", () => {
  const so = fs.readFileSync("src/components/leaveOut/StudentsOutside.jsx", "utf8");
  assert.ok(so.includes('API.get("/leave-outs/outside"'));
  assert.ok(so.includes("/remind`"));
  assert.ok(so.includes("/leave-outs/contacts/"));
  assert.ok((so.match(/target="_blank" rel="noreferrer"/g) || []).length >= 2);
  assert.ok(!/position:\s*["']?fixed/.test(so), "inline forms, no popups");
  assert.ok(fs.readFileSync("src/pages/LeaveOut.jsx", "utf8").includes("<StudentsOutside"));
  assert.ok(fs.readFileSync("src/pages/GatePage.jsx", "utf8").includes("<StudentsOutside"));
  assert.ok(fs.readFileSync("src/pages/Student/StudentLeaveOut.jsx", "utf8").includes("<StudentLeaveTimer"));
  assert.ok(fs.readFileSync("src/pages/Student/StudentDashboard.jsx", "utf8").includes("<StudentLeaveTimer"));
  assert.ok(fs.readFileSync("src/components/home/StudentToday.jsx", "utf8").includes("dueAtOf("));
});

console.log(`\nleave countdown: ${n} passed`);
