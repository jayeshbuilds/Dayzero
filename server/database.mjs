import { examToday, validExam, planExam } from "./exams.mjs";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";

export const collections = [
  "exams",
  "tasks",
  "stickyNotes",
  "habits",
  "dsaTopics",
  "dsaProblems",
  "cloudModules",
  "projects",
  "calendarEvents",
  "screenTime",
  "collegeSubjects",
  "semesterRecords",
  "dailyLogs",
];
const byDate = new Set(["screenTime", "dailyLogs"]);
const titles = {
  exams: "title",
  tasks: "title",
  stickyNotes: "title",
  habits: "name",
  dsaTopics: "name",
  dsaProblems: "name",
  cloudModules: "title",
  projects: "name",
  calendarEvents: "title",
  collegeSubjects: "name",
};
const themes = new Set([
  "paper",
  "forest",
  "midnight",
  "lagoon",
  "iris",
  "nebula",
  "eclipse",
  "crimson",
  "arcade",
  "sakura",
  "custom",
]);
const datePattern = /^\d{4}-\d\d-\d\d$/;
export class InputError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
function ensure(condition, message) {
  if (!condition) throw new InputError(message);
}
function cleanSettings(value = {}) {
  const theme =
    value.theme === "dark"
      ? "midnight"
      : value.theme === "light"
        ? "paper"
        : value.theme || "paper";
  ensure(themes.has(theme), "Choose an available theme.");
  const dailyGoal = Number(value.dailyGoal ?? 120);
  ensure(
    Number.isInteger(dailyGoal) && dailyGoal >= 1 && dailyGoal <= 1440,
    "Set a goal between 1 and 1440 minutes.",
  );
  const wallpaper = value.wallpaper ?? "default";
  ensure(
    [
      "default",
      "crimson",
      "rain",
      "wisteria",
      "coast",
      "thorn",
      "noir",
      "upload",
    ].includes(wallpaper),
    "Choose an available wallpaper.",
  );
  if (value.uploadedArt)
    ensure(
      typeof value.uploadedArt === "string" &&
        value.uploadedArt.length <= 1800000 &&
        /^data:image\/(?:webp|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(
          value.uploadedArt,
        ),
      "Use a supported wallpaper image.",
    );
  const validPalette = (p) =>
    p &&
    typeof p.name === "string" &&
    p.name.trim() &&
    p.name.length <= 40 &&
    [p.background, p.accent].every((c) => /^#[0-9a-f]{6}$/i.test(c));
  if (value.customPalette || theme === "custom")
    ensure(
      validPalette(value.customPalette),
      "Choose a palette name and two colors.",
    );
  if (value.savedPalettes)
    ensure(
      Array.isArray(value.savedPalettes) &&
        value.savedPalettes.every(validPalette),
      "Invalid custom theme library.",
    );
  return { ...value, theme, dailyGoal, wallpaper };
}
function entryId(kind, v) {
  return String(
    byDate.has(kind)
      ? (v.date ?? "")
      : kind === "semesterRecords"
        ? (v.semester ?? "")
        : (v.id ?? ""),
  );
}
function checkEntry(kind, v) {
  ensure(
    collections.includes(kind) &&
      v &&
      typeof v === "object" &&
      !Array.isArray(v),
    "Invalid planner item.",
  );
  const id = entryId(kind, v);
  ensure(id && id.length <= 160, "Missing item identifier.");
  if (titles[kind])
    ensure(
      typeof v[titles[kind]] === "string" && v[titles[kind]].trim().length > 0,
      "Enter a title.",
    );
  if (kind === "exams")
    ensure(validExam(v), "Check the exam date, topics and daily study budget.");
  if (kind === "tasks") {
    ensure(!v.dueDate || datePattern.test(v.dueDate), "Choose a valid date.");
    ensure(typeof v.completed === "boolean", "Invalid task status.");
    ensure(
      ["high", "medium", "low"].includes(v.priority),
      "Choose a priority.",
    );
    ensure(
      !v.minutes ||
        (Number.isInteger(v.minutes) && v.minutes >= 1 && v.minutes <= 1440),
      "Use a duration of 1–1440 minutes.",
    );
  }
  if (kind === "habits")
    ensure(
      v.completions && typeof v.completions === "object",
      "Invalid habit history.",
    );
  if (kind === "projects")
    ensure(
      Array.isArray(v.milestones) && Array.isArray(v.techStack),
      "Invalid project.",
    );
  return id;
}

export function openPlanner(file, clock = Date.now) {
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode=WAL;
    PRAGMA busy_timeout=5000;
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS workspace(id INTEGER PRIMARY KEY CHECK(id=1), version INTEGER NOT NULL, settings TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS items(collection TEXT NOT NULL, id TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(collection,id));
    CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, subject TEXT NOT NULL, mode TEXT NOT NULL, targetMs INTEGER NOT NULL, startedAt INTEGER NOT NULL, endedAt INTEGER);
    CREATE UNIQUE INDEX IF NOT EXISTS single_active_session ON sessions((1)) WHERE endedAt IS NULL;
    CREATE TABLE IF NOT EXISTS intervals(id INTEGER PRIMARY KEY, sessionId TEXT NOT NULL REFERENCES sessions(id), start INTEGER NOT NULL, end INTEGER);
    CREATE INDEX IF NOT EXISTS by_session ON intervals(sessionId);
    CREATE TABLE IF NOT EXISTS applied(id TEXT PRIMARY KEY);
  `);
  const one = (sql, ...args) => db.prepare(sql).get(...args);
  const all = (sql, ...args) => db.prepare(sql).all(...args);
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  // Keep early v2 databases readable when adding task-linked sessions.
  if (
    !all("PRAGMA table_info(sessions)").some(
      (column) => column.name === "taskId",
    )
  ) {
    db.exec(
      "ALTER TABLE sessions ADD COLUMN taskId TEXT; ALTER TABLE sessions ADD COLUMN taskTitle TEXT",
    );
  }
  function put(kind, value) {
    const id = checkEntry(kind, value);
    run(
      "INSERT INTO items VALUES(?,?,?) ON CONFLICT(collection,id) DO UPDATE SET payload=excluded.payload",
      kind,
      id,
      JSON.stringify(value),
    );
  }
  function importItems(data) {
    ensure(data && typeof data === "object", "Choose a Dayzero backup.");
    for (const key of collections) {
      const rows = data[key] ?? [];
      ensure(Array.isArray(rows), "Invalid collection in backup.");
      for (const item of rows) put(key, item);
    }
  }
  function importSessions(sessions = []) {
    ensure(Array.isArray(sessions), "Invalid session history.");
    for (const session of sessions) {
      ensure(
        session &&
          typeof session.id === "string" &&
          session.id.length > 0 &&
          session.id.length <= 160,
        "Invalid session identifier.",
      );
      if (one("SELECT 1 FROM sessions WHERE id=?", session.id)) continue;
      const { id, subject, mode, targetMs, startedAt, endedAt, intervals } =
        session;
      ensure(
        typeof subject === "string" &&
          subject.trim() &&
          ["focus", "stopwatch"].includes(mode),
        "Invalid session details.",
      );
      ensure(
        Number.isSafeInteger(startedAt) &&
          Number.isSafeInteger(endedAt) &&
          endedAt >= startedAt &&
          Array.isArray(intervals),
        "Only finished sessions can be imported.",
      );
      ensure(
        Number.isSafeInteger(targetMs) && targetMs >= 0,
        "Invalid timer length.",
      );
      run(
        "INSERT INTO sessions(id,subject,mode,targetMs,startedAt,endedAt,taskId,taskTitle) VALUES(?,?,?,?,?,?,?,?)",
        id,
        subject,
        mode,
        targetMs,
        startedAt,
        endedAt,
        session.taskId ?? null,
        session.taskTitle ?? null,
      );
      let previous = startedAt,
        total = 0;
      for (const interval of intervals) {
        ensure(
          interval &&
            Number.isSafeInteger(interval.start) &&
            Number.isSafeInteger(interval.end) &&
            interval.start >= previous &&
            interval.end >= interval.start &&
            interval.end <= endedAt,
          "Invalid study interval.",
        );
        run(
          "INSERT INTO intervals(sessionId,start,end) VALUES(?,?,?)",
          id,
          interval.start,
          interval.end,
        );
        total += interval.end - interval.start;
        previous = interval.end;
      }
      ensure(
        mode !== "focus" || total <= targetMs,
        "Focus duration exceeds the timer length.",
      );
    }
  }
  function transaction(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  function bootstrap(data) {
    transaction(() => {
      if (one("SELECT 1 FROM workspace")) return;
      importItems(data);
      run(
        "INSERT INTO workspace VALUES(1,0,?)",
        JSON.stringify(cleanSettings(data.settings)),
      );
    });
    return snapshot();
  }
  const active = () => one("SELECT * FROM sessions WHERE endedAt IS NULL");
  function settle(now) {
    const s = active();
    if (!s || s.mode !== "focus") return;
    const open = one(
      "SELECT * FROM intervals WHERE sessionId=? AND end IS NULL",
      s.id,
    );
    if (!open) return;
    const done = one(
      "SELECT COALESCE(SUM(end-start),0) AS ms FROM intervals WHERE sessionId=?",
      s.id,
    ).ms;
    const deadline = open.start + Math.max(0, s.targetMs - done);
    if (now < deadline) return;
    run("UPDATE intervals SET end=? WHERE id=?", deadline, open.id);
    run("UPDATE sessions SET endedAt=? WHERE id=?", deadline, s.id);
    run("UPDATE workspace SET version=version+1");
  }
  function prepTasks(id) {
    return all(
      "SELECT payload FROM items WHERE collection='tasks' AND json_extract(payload,'$.examId')=?",
      id,
    ).map((r) => JSON.parse(r.payload));
  }
  function schedule(exam, now, today, previous) {
    const next = planExam(exam, previous, today, now),
      ids = new Set(next.map((t) => t.id));
    for (const t of previous)
      if (!t.completed && !ids.has(t.id))
        run("DELETE FROM items WHERE collection='tasks' AND id=?", t.id);
    for (const t of next) put("tasks", t);
    put("exams", { ...exam, plannedOn: today });
  }
  function snapshot(knownVersion) {
    return transaction(() => {
      const now = clock();
      settle(now);
      const row = one("SELECT * FROM workspace");
      if (!row) return { initialized: false };
      for (const { payload } of all(
        "SELECT payload FROM items WHERE collection='exams'",
      )) {
        const e = JSON.parse(payload),
          today = examToday(now, e.timeZone);
        if (e.plannedOn === today || today >= e.date) continue;
        const previous = prepTasks(e.id);
        if (previous.some((t) => !t.completed && t.dueDate < today))
          schedule(e, now, today, previous);
        else put("exams", { ...e, plannedOn: today });
        run("UPDATE workspace SET version=version+1");
        row.version++;
      }
      if (knownVersion === String(row.version))
        return { unchanged: true, serverNow: now };
      const data = Object.fromEntries(collections.map((k) => [k, []]));
      for (const item of all(
        "SELECT collection,payload FROM items ORDER BY rowid",
      ))
        data[item.collection].push(JSON.parse(item.payload));
      const sessions = all(
        "SELECT * FROM sessions ORDER BY startedAt DESC,rowid DESC",
      );
      const index = new Map(sessions.map((s) => [s.id, (s.intervals = [])]));
      for (const { sessionId, start, end } of all(
        "SELECT sessionId,start,end FROM intervals ORDER BY id",
      ))
        index.get(sessionId).push({ start, end });
      return {
        ...data,
        initialized: true,
        version: row.version,
        settings: JSON.parse(row.settings),
        sessions,
        serverNow: now,
      };
    });
  }
  function timer(cmd, now) {
    const s = active();
    if (cmd.action === "start") {
      ensure(!s, "A session is already open.");
      ensure(["focus", "stopwatch"].includes(cmd.mode), "Choose a timer mode.");
      const minutes = Number(cmd.minutes);
      ensure(
        cmd.mode === "stopwatch" ||
          (Number.isInteger(minutes) && minutes >= 1 && minutes <= 240),
        "Choose 1–240 minutes.",
      );
      ensure(
        typeof cmd.subject === "string" &&
          cmd.subject.trim().length > 0 &&
          cmd.subject.length <= 240,
        "Choose a study subject.",
      );
      const id = randomUUID();
      const task = cmd.taskId
        ? one(
            "SELECT payload FROM items WHERE collection='tasks' AND id=?",
            cmd.taskId,
          )
        : null;
      ensure(!cmd.taskId || task, "This task is no longer in the planner.");
      run(
        "INSERT INTO sessions(id,subject,mode,targetMs,startedAt,taskId,taskTitle) VALUES(?,?,?,?,?,?,?)",
        id,
        cmd.subject.trim(),
        cmd.mode,
        cmd.mode === "focus" ? minutes * 60000 : 0,
        now,
        cmd.taskId ?? null,
        task ? JSON.parse(task.payload).title : null,
      );
      run("INSERT INTO intervals(sessionId,start) VALUES(?,?)", id, now);
      return;
    }
    ensure(s && s.id === cmd.sessionId, "This session has already ended.");
    const open = one(
      "SELECT * FROM intervals WHERE sessionId=? AND end IS NULL",
      s.id,
    );
    if (cmd.action === "resume") {
      ensure(!open, "This session is running.");
      run("INSERT INTO intervals(sessionId,start) VALUES(?,?)", s.id, now);
    } else {
      ensure(["pause", "finish"].includes(cmd.action), "Unknown timer action.");
      if (cmd.action === "pause") ensure(open, "This session is paused.");
      if (open)
        run("UPDATE intervals SET end=MAX(start,?) WHERE id=?", now, open.id);
      if (cmd.action === "finish")
        run("UPDATE sessions SET endedAt=? WHERE id=?", now, s.id);
    }
  }
  function mutate(cmd) {
    ensure(
      cmd && typeof cmd.requestId === "string" && cmd.requestId.length <= 100,
      "Missing request identifier.",
    );
    transaction(() => {
      if (one("SELECT 1 FROM applied WHERE id=?", cmd.requestId)) return;
      const now = clock();
      settle(now);
      const row = one("SELECT * FROM workspace");
      if (!row || cmd.version !== row.version)
        throw new InputError(
          "Your workspace changed on another device or tab. Review it and try again.",
          409,
        );
      switch (cmd.type) {
        case "exam": {
          const e = cmd.item;
          checkEntry("exams", e);
          schedule(e, now, examToday(now, e.timeZone), prepTasks(e.id));
          break;
        }
        case "put":
          put(cmd.collection, cmd.item);
          break;
        case "delete":
          ensure(collections.includes(cmd.collection), "Invalid collection.");
          if (cmd.collection === "exams")
            for (const t of prepTasks(cmd.id)) {
              if (t.completed) {
                delete t.examId;
                delete t.examTopic;
                put("tasks", t);
              } else
                run(
                  "DELETE FROM items WHERE collection='tasks' AND id=?",
                  t.id,
                );
            }
          run(
            "DELETE FROM items WHERE collection=? AND id=?",
            cmd.collection,
            cmd.id,
          );
          break;
        case "settings":
          run(
            "UPDATE workspace SET settings=?",
            JSON.stringify(
              cleanSettings({ ...JSON.parse(row.settings), ...cmd.settings }),
            ),
          );
          break;
        case "timer":
          timer(cmd, now);
          break;
        case "import":
          ensure(
            collections.some((key) => Array.isArray(cmd.data?.[key])),
            "Choose a Dayzero planner export.",
          );
          importItems(cmd.data);
          importSessions(cmd.data.sessions);
          if (cmd.data.settings)
            run(
              "UPDATE workspace SET settings=?",
              JSON.stringify(
                cleanSettings({
                  ...JSON.parse(row.settings),
                  ...cmd.data.settings,
                }),
              ),
            );
          break;
        default:
          throw new InputError("Unknown action.");
      }
      run("UPDATE workspace SET version=version+1");
      run("INSERT INTO applied VALUES(?)", cmd.requestId);
    });
    return snapshot();
  }
  return { bootstrap, snapshot, mutate, close: () => db.close() };
}
