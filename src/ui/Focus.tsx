import { Personalize } from "./Personalize";
import { useEffect, useRef, useState } from "react";
import {
  Timer,
  Maximize,
  Minimize,
  Eye,
  EyeOff,
  SlidersHorizontal,
  Play,
  Pause,
  Square,
  BookOpen,
  ChevronDown,
  Clock3,
  History,
  AudioLines,
  Flag,
  CalendarDays,
  CheckCheck,
  ChartNoAxesColumnIncreasing,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  type Desk,
  type Change,
  type Session,
  dayKey,
  week,
  inRange,
  totalTime,
  duration,
  displayClock,
  categories,
  fmtDate,
  shift,
  checked,
  taskMinutes,
  spans,
} from "../model";
import { Empty, Modal, PageTitle } from "./common";
import { dayTasks } from "./Planner";

function choices(): {
  mode: "focus" | "stopwatch";
  minutes: number;
  subject: string;
} {
  const fallback = {
    mode: "focus" as const,
    minutes: 25,
    subject: "General study",
  };
  try {
    const p = JSON.parse(
      localStorage.getItem(
        "dz_timer_preset" +
          (document.documentElement.dataset.account === "guest"
            ? ""
            : document.documentElement.dataset.account),
      ) || "null",
    );
    return p &&
      ["focus", "stopwatch"].includes(p.mode) &&
      Number.isInteger(p.minutes) &&
      p.minutes > 0 &&
      p.minutes <= 240 &&
      typeof p.subject === "string"
      ? p
      : fallback;
  } catch {
    return fallback;
  }
}
export function FocusCard({
  desk,
  now,
  change,
  expanded = false,
}: {
  desk: Desk;
  now: number;
  change: Change;
  expanded?: boolean;
}) {
  const [preset, setPreset] = useState(choices),
    [settings, setSettings] = useState(false);
  const card = useRef<HTMLElement>(null),
    [immersive, setImmersive] = useState(false),
    [artOnly, setArtOnly] = useState(false),
    [wallOpen, setWallOpen] = useState(false);
  const closeImmersive = () => {
    setImmersive(false);
    setArtOnly(false);
    if (document.fullscreenElement === card.current)
      void document.exitFullscreen().catch(() => {});
  };
  useEffect(() => {
    if (!immersive) return;
    const changed = () => {
      if (!document.fullscreenElement) {
        setImmersive(false);
        setArtOnly(false);
      }
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]"))
        closeImmersive();
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("fullscreenchange", changed);
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("fullscreenchange", changed);
      window.removeEventListener("keydown", key);
    };
  }, [immersive]);
  const active = desk.sessions.find((s) => s.endedAt === null),
    mode = active?.mode ?? preset.mode,
    focus = mode === "focus";
  const target = active?.targetMs ?? preset.minutes * 60000,
    subject = active?.subject ?? preset.subject;
  const elapsed = active ? totalTime(active, now) : 0,
    running = active?.intervals.some((i) => i.end === null);
  function updatePreset(next: Preset) {
    setPreset(next);
    try {
      localStorage.setItem(
        "dz_timer_preset" +
          (document.documentElement.dataset.account === "guest"
            ? ""
            : document.documentElement.dataset.account),
        JSON.stringify(next),
      );
    } catch {}
  }
  const act = (action: string) =>
    void change(
      {
        type: "timer",
        action,
        mode,
        subject,
        minutes: preset.minutes,
        sessionId: active?.id,
      },
      action === "finish" ? "Session saved to your study history." : undefined,
    );
  return (
    <>
      <section
        ref={card}
        className={
          "focus-card" +
          (expanded ? " expanded" : "") +
          (immersive ? " immersive" : "") +
          (artOnly ? " art-only" : "")
        }
        aria-label="Focus timer"
      >
        <div className="focus-art" aria-hidden="true" />
        {desk.settings.theme === "eclipse" &&
          (!desk.settings.wallpaper ||
            desk.settings.wallpaper === "default") && (
            <div className="eclipse-scene" aria-hidden="true">
              <div className="eclipse-orbit">
                <i />
              </div>
              <div className="eclipse-disc" />
            </div>
          )}
        {wallOpen && (
          <Modal
            title="Customize your focus room"
            close={() => setWallOpen(false)}
          >
            <Personalize
              desk={desk}
              change={change}
              initialTab="Wallpapers"
              close={() => setWallOpen(false)}
            />
          </Modal>
        )}
        <div className="immersive-tools">
          {!artOnly && (
            <button
              className="timer-options tool-labelled"
              onClick={() => setWallOpen(true)}
            >
              Wallpaper
            </button>
          )}
          {immersive && (
            <button
              className="timer-options"
              aria-label={artOnly ? "Show timer" : "View artwork only"}
              onClick={() => setArtOnly(!artOnly)}
            >
              {artOnly ? <Eye size={16} /> : <EyeOff size={16} />}
            </button>
          )}
          <button
            className="timer-options tool-labelled"
            aria-label={immersive ? "Exit fullscreen" : "Enter fullscreen"}
            title={immersive ? "Exit fullscreen" : "Enter fullscreen"}
            onClick={() => {
              if (immersive) {
                closeImmersive();
                return;
              }
              setImmersive(true);
              card.current?.requestFullscreen?.().catch(() => {});
            }}
          >
            {immersive ? <Minimize size={16} /> : <Maximize size={16} />}
            <span>{immersive ? "Exit" : "Fullscreen"}</span>
          </button>
        </div>
        <div className="focus-inner">
          <div className="focus-top">
            <div className="timer-modes" role="group" aria-label="Timer mode">
              {(["focus", "stopwatch"] as const).map((option) => (
                <button
                  key={option}
                  disabled={!!active}
                  aria-pressed={mode === option}
                  onClick={() => updatePreset({ ...preset, mode: option })}
                >
                  {option === "focus" ? (
                    <Timer size={15} />
                  ) : (
                    <Clock3 size={15} />
                  )}
                  {option === "focus" ? "Pomodoro" : "Stopwatch"}
                </button>
              ))}
            </div>
            {active ? (
              <span className="mode-chip">
                {running ? "Running" : "Paused"}
              </span>
            ) : (
              <button
                className="timer-options"
                aria-label="Timer settings"
                title="Timer settings"
                onClick={() => setSettings(true)}
              >
                <SlidersHorizontal size={16} />
              </button>
            )}
          </div>
          <div
            className="clock"
            role="timer"
            aria-label="Timer"
            aria-live="off"
          >
            {displayClock(focus ? target - elapsed : elapsed, focus)}
          </div>
          <div className="timer-sub">
            {active ? (
              <span>
                <BookOpen size={15} />
                {active.taskTitle || subject}
              </span>
            ) : (
              <button onClick={() => setSettings(true)}>
                <BookOpen size={15} />
                {subject}
                <ChevronDown size={13} />
              </button>
            )}
          </div>
          <div className="focus-actions">
            {active ? (
              <>
                <button
                  className="focus-btn"
                  onClick={() => act(running ? "pause" : "resume")}
                >
                  {running ? (
                    <Pause size={15} fill="currentColor" />
                  ) : (
                    <Play size={15} fill="currentColor" />
                  )}
                  {running ? "Pause" : "Resume"}
                </button>
                <button className="finish-btn" onClick={() => act("finish")}>
                  <Square size={13} />
                  Finish
                </button>
              </>
            ) : (
              <button className="focus-btn" onClick={() => act("start")}>
                <Play size={15} fill="currentColor" />
                {focus ? "Start focus" : "Start stopwatch"}
              </button>
            )}
          </div>
        </div>
        {active && focus && (
          <progress
            className="focus-track"
            aria-label="Focus session progress"
            value={Math.min(target, elapsed)}
            max={target}
          />
        )}
      </section>
      {settings && (
        <TimerSettings
          initial={preset}
          close={() => setSettings(false)}
          save={(p) => {
            updatePreset(p);
            setSettings(false);
          }}
        />
      )}
    </>
  );
}
type Preset = ReturnType<typeof choices>;
function TimerSettings({
  initial,
  close,
  save,
}: {
  initial: Preset;
  close: () => void;
  save: (p: Preset) => void;
}) {
  const [mode, setMode] = useState(initial.mode),
    [minutes, setMinutes] = useState(String(initial.minutes)),
    [subject, setSubject] = useState(initial.subject);
  return (
    <Modal title="Set up your timer" close={close}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (subject.trim())
            save({
              mode,
              minutes: Number(minutes) || 25,
              subject: subject.trim(),
            });
        }}
      >
        <div className="segment wide">
          {(["focus", "stopwatch"] as const).map((m) => (
            <button
              type="button"
              className={m === mode ? "selected" : ""}
              key={m}
              onClick={() => setMode(m)}
            >
              {m === "focus" ? "Pomodoro" : "Stopwatch"}
            </button>
          ))}
        </div>
        {mode === "focus" && (
          <label>
            Focus length in minutes
            <input
              type="number"
              min="1"
              max="240"
              required
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
            />
          </label>
        )}
        <label>
          Study subject
          <input
            list="subjects"
            required
            maxLength={100}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          />
          <datalist id="subjects">
            <option>General study</option>
            {categories.map(([k, n]) => (
              <option key={k}>{n}</option>
            ))}
          </datalist>
        </label>
        <div className="form-foot">
          <button type="button" className="btn subtle" onClick={close}>
            Cancel
          </button>
          <button className="btn primary">Apply</button>
        </div>
      </form>
    </Modal>
  );
}
export function Glance({ desk, now }: { desk: Desk; now: number }) {
  const today = dayKey(new Date(now)),
    [period, setPeriod] = useState("Today"),
    dates = period === "Today" ? [today] : week(today);
  const spent = inRange(desk.sessions, dates[0], dates[dates.length - 1], now);
  const sessions = desk.sessions.filter(
    (s) =>
      s.endedAt !== null &&
      dayKey(new Date(s.endedAt)) >= dates[0] &&
      dayKey(new Date(s.endedAt)) <= dates[dates.length - 1],
  ).length;
  const planned = dates.flatMap((d) =>
      dayTasks(desk, d).map((t) => checked(t, d)),
    ),
    done = planned.filter(Boolean).length;
  return (
    <section className="panel glance">
      <div className="panel-heading">
        <h2>At a glance</h2>
        <select
          className="small-select"
          aria-label="Summary period"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
        >
          <option>Today</option>
          <option>This week</option>
        </select>
      </div>
      <div className="metric">
        <span className="metric-icon orange">
          <Clock3 />
        </span>
        <span>Study time</span>
        <strong>{duration(spent)}</strong>
      </div>
      <div className="metric">
        <span className="metric-icon lilac">
          <AudioLines />
        </span>
        <span>Sessions finished</span>
        <strong>{sessions}</strong>
      </div>
      <div className="metric">
        <span className="metric-icon sage">
          <CheckCheck />
        </span>
        <span>Tasks complete</span>
        <strong>
          {done}
          <small> / {planned.length}</small>
        </strong>
      </div>
    </section>
  );
}
export function Rhythm({
  desk,
  now,
  interactive = false,
}: {
  desk: Desk;
  now: number;
  interactive?: boolean;
}) {
  const today = dayKey(new Date(now)),
    [offset, setOffset] = useState(0),
    days = week(shift(today, offset * 7));
  const [selected, setSelected] = useState<string | null>(null);
  const bars = days.map((d) => ({
    day: d,
    tracked: inRange(desk.sessions, d, d, now),
    planned: dayTasks(desk, d).reduce(
      (sum, t) => sum + taskMinutes(t) * 60000,
      0,
    ),
  }));
  const max = Math.max(
      60 * 60000,
      ...bars.map((b) => Math.max(b.tracked, b.planned)),
    ),
    total = bars.reduce((sum, b) => sum + b.tracked, 0),
    detail = bars.find((b) => b.day === selected);
  return (
    <section className="panel rhythm">
      <div className="panel-heading">
        <div>
          <div className="eyebrow">
            <ChartNoAxesColumnIncreasing size={14} />
            Study activity
          </div>
          <h2>Weekly rhythm</h2>
        </div>
        {interactive ? (
          <div className="controls">
            <button
              className="icon-btn"
              aria-label="Previous week"
              onClick={() => {
                setOffset(offset - 1);
                setSelected(null);
              }}
            >
              <ChevronLeft />
            </button>
            <button
              disabled={offset >= 0}
              className="icon-btn"
              aria-label="Next week"
              onClick={() => {
                setOffset(offset + 1);
                setSelected(null);
              }}
            >
              <ChevronRight />
            </button>
          </div>
        ) : (
          <span className="small-tag">This week</span>
        )}
      </div>
      <div className="weekly-sum">
        <strong>{duration(total)}</strong>
        <span>studied</span>
      </div>
      <div className="bars" role="group" aria-label="Daily study activity">
        {bars.map((b) => (
          <button
            key={b.day}
            className={
              (b.day === today ? "is-today " : "") +
              (selected === b.day ? "bar-chosen" : "")
            }
            onClick={() => setSelected(selected === b.day ? null : b.day)}
            aria-label={
              fmtDate(b.day, { weekday: "long" }) +
              ", " +
              duration(b.tracked) +
              " studied, " +
              duration(b.planned) +
              " planned"
            }
          >
            <span className="bar-well">
              <i
                className="planned-bar"
                style={{ height: (b.planned / max) * 100 + "%" }}
              />
              <i
                className="tracked-bar"
                style={{ height: (b.tracked / max) * 100 + "%" }}
              />
            </span>
            <span>
              {fmtDate(b.day, { weekday: "short" }).slice(
                0,
                interactive ? 3 : 1,
              )}
            </span>
          </button>
        ))}
      </div>
      {detail ? (
        <div className="bar-detail">
          {fmtDate(detail.day, { month: "short", day: "numeric" })} ·{" "}
          {duration(detail.tracked)} studied · {duration(detail.planned)}{" "}
          planned
        </div>
      ) : (
        <div className="chart-legend">
          <span>
            <i />
            Studied
          </span>
          <span>
            <i />
            Planned
          </span>
          {interactive && (
            <small>
              {fmtDate(days[0], { month: "short", day: "numeric" })} –{" "}
              {fmtDate(days[6], { month: "short", day: "numeric" })}
            </small>
          )}
        </div>
      )}
    </section>
  );
}
export function HistoryList({
  sessions,
  now,
}: {
  sessions: Session[];
  now: number;
}) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <div className="eyebrow">
            <History size={14} />
            Session log
          </div>
          <h2>Study history</h2>
        </div>
        <span className="small-tag">{sessions.length} finished</span>
      </div>
      {sessions.length ? (
        <div>
          {sessions.map((s) => (
            <div className="history-row" key={s.id}>
              <span className="metric-icon lilac">
                <Timer />
              </span>
              <div>
                <strong>{s.taskTitle || s.subject}</strong>
                <small>
                  {s.taskTitle ? s.subject + " · " : ""}
                  {new Date(s.startedAt).toLocaleString(undefined, {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}{" "}
                  · {s.mode === "focus" ? "Pomodoro" : "Stopwatch"}
                </small>
              </div>
              <b>{duration(totalTime(s, now))}</b>
            </div>
          ))}
        </div>
      ) : (
        <Empty icon={History} title="Your first session goes here">
          Finish a focus session to see its subject and study time.
        </Empty>
      )}
    </section>
  );
}
export function FocusRoom({
  desk,
  now,
  change,
}: {
  desk: Desk;
  now: number;
  change: Change;
}) {
  return (
    <>
      <PageTitle eyebrow="Workspace" title="Focus room" />
      <div className="overview-grid">
        <FocusCard {...{ desk, now, change }} expanded />
        <Glance {...{ desk, now }} />
      </div>
      <HistoryList
        sessions={desk.sessions.filter((s) => s.endedAt !== null)}
        now={now}
      />
    </>
  );
}
export function Insights({ desk, now }: { desk: Desk; now: number }) {
  const today = dayKey(new Date(now)),
    [day, setDay] = useState(today),
    [period, setPeriod] = useState("Week"),
    days = period === "Week" ? week(day) : [day];
  const last = days[days.length - 1],
    first = days[0],
    bySubject = new Map<string, number>();
  desk.sessions.forEach((s) => {
    const amount = inRange([s], first, last, now);
    if (amount)
      bySubject.set(s.subject, (bySubject.get(s.subject) || 0) + amount);
  });
  const groups = [...bySubject].sort((a, b) => b[1] - a[1]),
    total = inRange(desk.sessions, first, last, now);
  const sessions = desk.sessions.filter(
    (s) =>
      s.endedAt !== null &&
      (inRange([s], first, last, now) > 0 ||
        (s.startedAt >= +new Date(first + "T00:00:00") &&
          s.startedAt < +new Date(shift(last, 1) + "T00:00:00"))),
  );
  return (
    <>
      <PageTitle eyebrow="Workspace" title="Study insights" />
      <Rhythm {...{ desk, now }} interactive />
      <section className="panel">
        <div className="panel-heading wrap">
          <div>
            <div className="eyebrow">
              <BookOpen size={14} />
              Subject breakdown
            </div>
            <h2>Where your time went</h2>
          </div>
          <div className="controls wrap">
            <div className="segment">
              {["Day", "Week"].map((p) => (
                <button
                  className={p === period ? "selected" : ""}
                  onClick={() => setPeriod(p)}
                  key={p}
                >
                  {p}
                </button>
              ))}
            </div>
            <input
              type="date"
              aria-label="Reporting date"
              value={day}
              onChange={(e) => e.target.value && setDay(e.target.value)}
            />
          </div>
        </div>
        <p className="muted">
          {fmtDate(first, { month: "long", day: "numeric", year: "numeric" })}
          {first !== last
            ? " – " + fmtDate(last, { month: "short", day: "numeric" })
            : ""}{" "}
          · <strong>{duration(total)} studied</strong>
        </p>
        {groups.length ? (
          groups.map(([name, ms]) => (
            <div className="subject-report" key={name}>
              <div>
                <b>{name}</b>
                <span>{duration(ms)}</span>
              </div>
              <progress value={ms} max={total} />
            </div>
          ))
        ) : (
          <Empty icon={Clock3} title="No study time in this period" />
        )}
      </section>
      <HistoryList sessions={sessions} now={now} />
    </>
  );
}
