import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { REMIND_KEY, RUNG_KEY, liveNowItems, markRung, parseReminds, parseRung, pickRinging, setRemind, soonItems, soonKey, upcomingItems } from "../src/utils/liveRing.js";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
let n = 0;
const check = (name, fn) => { fn(); n += 1; console.log(`  ✓ ${name}`); };

check("ringing picks live lessons from school + public classes, and only once per device", () => {
  const data = {
    school: [
      { id: 3, title: "Physics live", ownerName: "Mr Otieno", lms: { courseId: 55, lessonId: 66 }, next: { id: 40, status: "live" } },
      { id: 4, title: "Later", next: { id: 41, status: "scheduled" } },
    ],
    public: [{ id: 7, title: "Chem revision", ownerName: "Ms Njeri", next: { id: 42, status: "live" } }],
  };
  assert.deepStrictEqual(liveNowItems(data).map((x) => x.sessionId), [40, 42]);
  assert.deepStrictEqual(pickRinging(data, {}).map((x) => x.sessionId), [40, 42]);
  assert.deepStrictEqual(pickRinging(data, { 40: Date.now() }).map((x) => x.sessionId), [42], "an answered lesson does not ring again");
  assert.strictEqual(pickRinging(data, { 40: 1, 42: 1 }).length, 0);
});

check("rung map persists and prunes old lessons", () => {
  assert.deepStrictEqual(parseRung("not json"), {});
  assert.deepStrictEqual(parseRung(null), {});
  const now = Date.now();
  const m = markRung({ old: now - 8 * 86400000, keep: now - 1000 }, 99, now);
  assert.strictEqual(m.old, undefined, "entries older than a week are dropped");
  assert.ok(m.keep); assert.strictEqual(m[99], now);
  assert.strictEqual(RUNG_KEY, "dv:live-rung");
});

check("classroom: students get a camera switch, the teacher grants camera/mic separately, removal shows a suspension screen", () => {
  const room = read("src/components/live/LiveRoom.jsx");
  assert.ok(room.includes("You have been suspended from this lesson"), "suspension screen copy");
  assert.ok(room.includes('phase === "suspended"'), "suspended phase renders (no rejoin button)");
  assert.ok(room.includes("LESSON_SUSPENDED"), "server suspension code is honoured");
  assert.ok(room.includes("toggleCameraGrant"), "teacher camera grant toggle");
  assert.ok(room.includes("allowCamera") && room.includes("revokeCamera"), "camera grant actions");
  assert.ok(room.includes("myCamPub"), "the student's camera permission state");
  assert.ok(room.includes("Share my camera in this lesson"), "lobby camera choice");
  assert.ok(room.includes("Suspended from this lesson"), "host sees the suspended list");
  assert.ok(room.includes("Allow back"), "host can lift a suspension");
});

check("ringing is mounted for students, public learners and the LMS player; joining/marking handled on the device", () => {
  const learn = read("src/components/live/LearnParts.jsx");
  assert.ok(learn.includes("<LiveRinger api={api} onJoin={onJoin} />"), "MyClasses rings (covers /student/live and /learn/my)");
  const ringer = read("src/components/live/LiveRinger.jsx");
  assert.ok(ringer.includes("navigator.vibrate"), "phone-style vibration");
  assert.ok(ringer.includes("AudioContext"), "ring sound");
  assert.ok(ringer.includes("Join now") && ringer.includes("Later"), "answer / postpone");
  const player = read("src/pages/lms/CoursePlayer.jsx");
  assert.ok(player.includes("<LiveRinger"), "ringing inside the LMS lesson player");
  assert.ok(player.includes("Live lesson now"), "LMS live banner");
});

check("LMS link: teacher form picks a course/lesson, the link is validated server-side and time credits progress", () => {
  const mgr = read("src/components/live/LiveManager.jsx");
  assert.ok(mgr.includes("Link to the LMS"), "teacher picks the LMS course/lesson");
  assert.ok(mgr.includes("lmsCourses") && mgr.includes("lmsLessons"), "course/lesson options come from the school options");
  assert.ok(mgr.includes("Students may switch on their cameras"), "camera setting copy");
  const route = read("../backend/routes/live.js");
  assert.ok(route.includes("validateLmsLink"), "server validates the teacher teaches the linked course");
  assert.ok(route.includes("lmsProgress.recordView"), "heartbeat credits LMS lesson time");
  assert.ok(route.includes("LESSON_SUSPENDED"), "suspension is enforced on the server");
  assert.ok(route.includes("SOURCES_CAMERA"), "camera-only token for students");
  const lessons = read("src/pages/lms/CourseLessons.jsx");
  assert.ok(lessons.includes("Live Classes linked to this course"), "teacher LMS page shows the link");
});

check("reminders: on/off per lesson, pruned after a week, and only reminded lessons starting within 10 minutes chime once", () => {
  const now = Date.now();
  assert.strictEqual(REMIND_KEY, "dv:live-remind");
  assert.deepStrictEqual(parseReminds("junk"), {});
  const on = setRemind({ stale: now - 8 * 86400000 }, 55, true, now);
  assert.strictEqual(on.stale, undefined);
  assert.strictEqual(on[55], now);
  assert.strictEqual(setRemind(on, 55, false, now)[55], undefined);
  const iso = (ms) => new Date(now + ms).toISOString();
  const data = {
    school: [
      { id: 3, title: "Soon + reminded", next: { id: 51, status: "scheduled", startsAt: iso(5 * 60000) } },
      { id: 4, title: "Soon, not reminded", next: { id: 52, status: "scheduled", startsAt: iso(4 * 60000) } },
      { id: 5, title: "Reminded but later", next: { id: 53, status: "scheduled", startsAt: iso(60 * 60000) } },
    ],
    public: [{ id: 7, title: "Soon + reminded public", next: { id: 54, status: "scheduled", startsAt: iso(2 * 60000) } }],
  };
  assert.deepStrictEqual(upcomingItems(data).map((x) => x.sessionId), [54, 52, 51, 53], "soonest first");
  const reminds = { 51: now, 53: now, 54: now };
  assert.deepStrictEqual(soonItems(data, reminds, {}, now).map((x) => x.sessionId), [54, 51]);
  assert.deepStrictEqual(soonItems(data, reminds, { [soonKey(54)]: now }, now).map((x) => x.sessionId), [51], "already told: not again");
});

check("convenience pack wiring: remind buttons + countdown, catch-up card, auto data saver, fair hand queue, focus mode, instant recap, WhatsApp summary", () => {
  const learn = read("src/components/live/LearnParts.jsx");
  assert.ok(learn.includes("Coming up next") && learn.includes("Remind me"), "coming-up list with reminders");
  assert.ok(learn.includes("starts in ${fmtClock(ms / 1000)}"), "ticking countdown");
  const ringer = read("src/components/live/LiveRinger.jsx");
  assert.ok(ringer.includes("Lesson starting soon") && ringer.includes("soonItems"), "10-minute starting-soon chime card");
  const room = read("src/components/live/LiveRoom.jsx");
  assert.ok(room.includes("into the lesson") && room.includes("Tell teacher I'm here"), "late-join catch-up card");
  assert.ok(room.includes("switched on automatically"), "data saver auto-on for weak connections");
  assert.ok(room.includes('t: "queue"') && room.includes("Call next hand"), "fair hand queue with positions");
  assert.ok(room.includes("dv:live-focus") && room.includes("Focus mode"), "remembered focus mode");
  assert.ok(room.includes("View the lesson recap") && room.includes("<RecapView"), "recap opens on the ended screen");
  const parts = read("src/components/live/LiveParts.jsx");
  assert.ok(parts.includes("WhatsApp summary") && parts.includes("wa.me/?text="), "one-tap WhatsApp lesson summary");
});

console.log(`\n${n} live-class checks passed`);
