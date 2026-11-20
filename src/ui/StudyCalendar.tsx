import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Clock3, CalendarDays } from "lucide-react";
import {
  type Session,
  dailyStudyTotals,
  dateCaption,
  dayKey,
  duration,
  fmtDate,
  fromKey,
  shift,
  week,
} from "../time";

const clockFormat = new Intl.DateTimeFormat(undefined, {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});
export function LocalClock() {
  const [date, setDate] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setDate(new Date());
    const timer = setInterval(tick, 1000);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", tick);
    };
  }, []);
  return (
    <time
      className="local-clock"
      aria-label={"Local time " + clockFormat.format(date)}
      title={Intl.DateTimeFormat().resolvedOptions().timeZone}
      dateTime={date.toISOString()}
    >
      <Clock3 size={15} />
      {clockFormat.format(date)}
    </time>
  );
}
const levels = [
  "No study",
  "Under 30 minutes",
  "30–59 minutes",
  "1–2 hours",
  "2 hours or more",
];
function intensity(ms: number) {
  if (!ms) return 0;
  if (ms < 1800000) return 1;
  if (ms < 3600000) return 2;
  if (ms < 7200000) return 3;
  return 4;
}
export const StudyCalendar = memo(function StudyCalendar({
  sessions,
  now,
}: {
  sessions: Session[];
  now: number;
}) {
  const today = dayKey(new Date(now)),
    currentYear = Number(today.slice(0, 4));
  const [chosen, setChosen] = useState(today),
    year = Number(chosen.slice(0, 4)),
    first = year + "-01-01",
    last = year + "-12-31",
    limit = last < today ? last : today;
  const years = Array.from(
    new Set([
      currentYear,
      currentYear - 1,
      year,
      ...sessions.flatMap((s) => {
        const a = new Date(s.startedAt).getFullYear(),
          b = new Date(s.endedAt ?? now).getFullYear();
        return Array.from(
          { length: Math.max(0, Math.min(b, currentYear) - a + 1) },
          (_, i) => a + i,
        );
      }),
    ]),
  ).sort((a, b) => b - a);
  const cells = useMemo(() => {
    const start = week(first)[0],
      end = week(last)[6],
      result: string[] = [];
    for (let d = start; d <= end; d = shift(d, 1)) result.push(d);
    return result;
  }, [first, last]);
  const totals = useMemo(
    () => dailyStudyTotals(sessions, first, last, now),
    [sessions, first, last, now],
  );
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scroll.current,
      cell = el?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (el && cell) {
      const r = cell.getBoundingClientRect(),
        p = el.getBoundingClientRect();
      if (r.right > p.right) el.scrollLeft += r.right - p.right + 10;
      if (r.left < p.left) el.scrollLeft -= p.left - r.left + 10;
    }
  }, [chosen]);
  const total = [...totals.values()].reduce((a, b) => a + b, 0);
  return (
    <section
      className="panel study-calendar"
      aria-label="Study activity calendar"
    >
      <div className="panel-heading">
        <div>
          <div className="eyebrow">
            <CalendarDays size={14} />
            Study activity
          </div>
          <h2>Contribution calendar</h2>
        </div>
        <select
          aria-label="Activity year"
          value={year}
          onChange={(e) => {
            const y = Number(e.target.value);
            setChosen(y === currentYear ? today : y + "-12-31");
          }}
        >
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      </div>
      <p className="activity-summary">
        <strong>{duration(total)}</strong> studied across {totals.size} active{" "}
        {totals.size === 1 ? "day" : "days"}
      </p>
      <div className="activity-layout">
        <div className="weekday-labels">
          {["Mon", "", "Wed", "", "Fri", "", ""].map((label, i) => (
            <span key={i}>{label}</span>
          ))}
        </div>
        <div className="activity-scroll" ref={scroll}>
          <div className="activity-months">
            {cells
              .filter((_, i) => i % 7 === 0)
              .map((d) => {
                const next = shift(d, 6);
                const label =
                  d <= first && next >= first
                    ? "Jan"
                    : d.slice(5, 7) !== next.slice(5, 7) && next <= last
                      ? fmtDate(next, { month: "short" })
                      : d.endsWith("-01")
                        ? fmtDate(d, { month: "short" })
                        : "";
                return <span key={d}>{label}</span>;
              })}
          </div>
          <div
            className="activity-grid"
            role="group"
            aria-label="Daily study time"
          >
            {cells.map((d) => {
              if (d < first || d > limit)
                return <i className="activity-blank" key={d} />;
              const ms = totals.get(d) || 0,
                label = dateCaption(d) + " · " + duration(ms) + " studied";
              return (
                <button
                  key={d}
                  type="button"
                  className={"activity-cell level-" + intensity(ms)}
                  data-date={d}
                  aria-label={label}
                  title={label}
                  aria-pressed={d === chosen}
                  tabIndex={d === chosen ? 0 : -1}
                  onClick={() => setChosen(d)}
                  onKeyDown={(e) => {
                    const delta: Record<string, number> = {
                      ArrowRight: 7,
                      ArrowLeft: -7,
                      ArrowDown: 1,
                      ArrowUp: -1,
                    };
                    if (!(e.key in delta)) return;
                    e.preventDefault();
                    const next = shift(d, delta[e.key]);
                    if (next >= first && next <= limit) {
                      setChosen(next);
                      scroll.current
                        ?.querySelector<HTMLButtonElement>(
                          '[data-date="' + next + '"]',
                        )
                        ?.focus();
                    }
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>
      <div className="activity-footer">
        <span aria-live="polite">
          {fmtDate(chosen, { month: "short", day: "numeric", year: "numeric" })}{" "}
          · <b>{duration(totals.get(chosen) || 0)} studied</b>
        </span>
        <div className="activity-key" aria-label="Study time intensity">
          Less{" "}
          {levels.map((s, i) => (
            <i key={s} className={"activity-cell level-" + i} title={s} />
          ))}{" "}
          More
        </div>
      </div>
    </section>
  );
});
