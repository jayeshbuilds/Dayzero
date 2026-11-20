import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openPlanner } from "./database.mjs";
import { inRange, totalTime, week } from "../src/time.ts";

function fixture(t) {
  let now = Date.parse("2026-11-16T09:00:00Z");
  const folder = mkdtempSync(join(tmpdir(), "dayzero-test-")),
    file = join(folder, "desk.sqlite");
  let planner = openPlanner(file, () => now);
  t.after(() => {
    planner.close();
    rmSync(folder, { recursive: true, force: true });
  });
  planner.bootstrap({ tasks: [] });
  return {
    get db() {
      return planner;
    },
    advance(ms) {
      now += ms;
    },
    reopen() {
      planner.close();
      planner = openPlanner(file, () => now);
    },
    command(value) {
      return planner.mutate({
        requestId: randomUUID(),
        version: planner.snapshot().version,
        ...value,
      });
    },
    start(mode = "focus") {
      return this.command({
        type: "timer",
        action: "start",
        mode,
        minutes: 25,
        subject: "Math",
      }).sessions[0];
    },
    step(action, id) {
      return this.command({ type: "timer", action, sessionId: id }).sessions[0];
    },
    now: () => now,
  };
}
test("a paused stopwatch survives a restart and excludes the pause", (t) => {
  const f = fixture(t),
    s = f.start("stopwatch");
  f.advance(9500);
  f.step("pause", s.id);
  f.advance(3600000);
  f.reopen();
  assert.equal(totalTime(f.db.snapshot().sessions[0], f.now()), 9500);
  f.step("resume", s.id);
  f.advance(15500);
  const done = f.step("finish", s.id);
  assert.equal(totalTime(done, f.now()), 25000);
  assert.equal(done.endedAt, f.now());
});
test("a countdown stops at its deadline while the app is closed, including prior pauses", (t) => {
  const f = fixture(t),
    s = f.start();
  f.advance(5 * 60000);
  f.step("pause", s.id);
  f.advance(60000);
  f.step("resume", s.id);
  f.advance(24 * 3600000);
  f.reopen();
  const snapshot = f.db.snapshot(),
    done = snapshot.sessions[0];
  assert.equal(done.endedAt, s.startedAt + 26 * 60000);
  assert.equal(totalTime(done, f.now()), 25 * 60000);
  assert.equal(f.db.snapshot().version, snapshot.version);
});
test("retries and stale tabs cannot create duplicate sessions", (t) => {
  const f = fixture(t),
    version = f.db.snapshot().version;
  const cmd = {
    type: "timer",
    action: "start",
    mode: "stopwatch",
    subject: "Study",
    minutes: 0,
    version,
    requestId: randomUUID(),
  };
  f.db.mutate(cmd);
  assert.equal(f.db.mutate(cmd).sessions.length, 1);
  assert.throws(
    () => f.db.mutate({ ...cmd, requestId: randomUUID() }),
    (e) => e.status === 409,
  );
  assert.throws(() => f.start(), /already open/);
});
test("legacy items migrate, and a second browser cannot overwrite the initialized workspace", (t) => {
  const f = fixture(t),
    data = {
      settings: { theme: "dark" },
      habits: [{ id: "h", name: "Study", completions: {} }],
    };
  f.command({ type: "import", data });
  f.db.bootstrap({ settings: { theme: "light" } });
  f.reopen();
  assert.equal(f.db.snapshot().settings.theme, "midnight");
  assert.equal(f.db.snapshot().habits.length, 1);
});
test("a backup restores interval history once and invalid imports roll back", (t) => {
  const f = fixture(t),
    s = f.start("stopwatch");
  f.advance(2500);
  const done = f.step("finish", s.id);
  const copy = { ...done, id: "imported-session" },
    data = { tasks: [], sessions: [copy] };
  f.command({ type: "import", data });
  f.command({ type: "import", data });
  assert.equal(f.db.snapshot().sessions.length, 2);
  assert.equal(
    totalTime(
      f.db.snapshot().sessions.find((s) => s.id === copy.id),
      f.now(),
    ),
    2500,
  );
  assert.throws(
    () =>
      f.command({
        type: "import",
        data: {
          habits: [{ id: "h", name: "Habit", completions: {} }],
          sessions: [
            { ...copy, id: "invalid", intervals: [{ start: 0, end: -1 }] },
          ],
        },
      }),
    /Invalid study interval/,
  );
  assert.equal(f.db.snapshot().habits.length, 0);
});
test("study across Sunday midnight belongs to the correct day and Monday-based week", () => {
  const start = +new Date(2026, 10, 15, 23, 50),
    end = +new Date(2026, 10, 16, 0, 20);
  const session = { mode: "stopwatch", intervals: [{ start, end }] };
  assert.equal(inRange([session], "2026-11-15", "2026-11-15", end), 10 * 60000);
  const dates = week("2026-11-17");
  assert.equal(dates[0], "2026-11-16");
  assert.equal(inRange([session], dates[0], dates[6], end), 20 * 60000);
});
test("local calendar days preserve daylight-saving transitions", () => {
  const previous = process.env.TZ;
  process.env.TZ = "America/New_York";
  try {
    const start = +new Date(2026, 10, 1),
      end = +new Date(2026, 10, 2);
    assert.equal(
      inRange(
        [{ mode: "stopwatch", intervals: [{ start, end }] }],
        "2026-11-01",
        "2026-11-01",
        end,
      ),
      25 * 3600000,
    );
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});
test("calendar splits a paused session across New Year's midnight", async () => {
  const { dailyStudyTotals } = await import("../src/time.ts");
  const midnight = +new Date(2026, 0, 1);
  const session = {
    mode: "stopwatch",
    startedAt: midnight - 60000,
    endedAt: null,
    intervals: [
      { start: midnight - 60000, end: midnight + 30000 },
      { start: midnight + 60000, end: null },
    ],
  };
  const now = midnight + 75000;
  assert.deepEqual(
    [...dailyStudyTotals([session], "2025-12-31", "2026-01-01", now)],
    [
      ["2025-12-31", 60000],
      ["2026-01-01", 45000],
    ],
  );
  assert.deepEqual(
    [...dailyStudyTotals([session], "2026-01-01", "2026-12-31", now)],
    [["2026-01-01", 45000]],
  );
});
test("exam prep respects capacity, replans missed days and preserves completed work", (t) => {
  const f = fixture(t),
    date = new Date(f.now()).toISOString().slice(0, 10),
    future = (d) =>
      new Date(Date.parse(date) + d * 86400000).toISOString().slice(0, 10);
  const exam = {
    id: "biology-final",
    title: "Biology final",
    date: future(3),
    timeZone: "UTC",
    dailyMinutes: 30,
    blockMinutes: 15,
    topics: [
      "Cells",
      "Genes",
      "Plants",
      "Ecology",
      "Animals",
      "Fungi",
      "Microbes",
    ],
  };
  let desk = f.command({ type: "exam", item: exam });
  assert.equal(desk.tasks.length, 6);
  assert.ok(desk.tasks.every((t) => t.dueDate < exam.date));
  const finished = desk.tasks.find((t) => t.dueDate === date);
  f.command({
    type: "put",
    collection: "tasks",
    item: {
      ...finished,
      completed: true,
      completedAt: new Date(f.now()).toISOString(),
    },
  });
  f.advance(86400000);
  desk = f.db.snapshot();
  assert.equal(desk.tasks.filter((t) => !t.completed).length, 4);
  assert.equal(desk.tasks.filter((t) => t.dueDate === future(1)).length, 2);
  assert.ok(
    desk.tasks.filter((t) => !t.completed).every((t) => t.dueDate > date),
  );
  f.reopen();
  assert.equal(f.db.snapshot().exams.length, 1);
  desk = f.command({ type: "delete", collection: "exams", id: exam.id });
  assert.equal(desk.tasks.length, 1);
  assert.equal(desk.tasks[0].id, finished.id);
});
