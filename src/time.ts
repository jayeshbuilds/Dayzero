export type Session = {
  id: string;
  subject: string;
  taskTitle?: string | null;
  taskId?: string | null;
  mode: "focus" | "stopwatch";
  targetMs: number;
  startedAt: number;
  endedAt: number | null;
  intervals: { start: number; end: number | null }[];
};
export function dayKey(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
export function fromKey(key: string) {
  return new Date(key + "T00:00:00");
}
export function shift(day: string, n: number) {
  const d = fromKey(day);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}
export function week(day: string) {
  const start = shift(day, -((fromKey(day).getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => shift(start, i));
}
export function fmtDate(day: string, options: Intl.DateTimeFormatOptions) {
  return fromKey(day).toLocaleDateString("en-US", options);
}
export function dateCaption(day: string) {
  return fmtDate(day, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}
export function duration(ms: number) {
  if (ms > 0 && ms < 60000) return Math.max(1, Math.floor(ms / 1000)) + "s";
  const m = Math.floor(ms / 60000),
    h = Math.floor(m / 60);
  return h ? h + "h" + (m % 60 ? " " + (m % 60) + "m" : "") : m + "m";
}
export function displayClock(ms: number, countdown: boolean) {
  const seconds = Math.max(0, (countdown ? Math.ceil : Math.floor)(ms / 1000));
  const h = Math.floor(seconds / 3600),
    m = Math.floor(seconds / 60) % 60,
    s = seconds % 60;
  return (
    (h ? h + ":" : "") +
    String(m).padStart(2, "0") +
    ":" +
    String(s).padStart(2, "0")
  );
}
export function spans(s: Session, now: number) {
  let remaining = s.mode === "focus" ? s.targetMs : Infinity;
  return s.intervals.map(({ start, end }) => {
    const spent = Math.max(0, Math.min(remaining, (end ?? now) - start));
    remaining -= spent;
    return { start, end: start + spent };
  });
}
export function totalTime(s: Session, now: number) {
  return spans(s, now).reduce((sum, p) => sum + p.end - p.start, 0);
}
export function inRange(
  sessions: Session[],
  first: string,
  last: string,
  now: number,
) {
  const start = +fromKey(first),
    end = +fromKey(shift(last, 1));
  return sessions.reduce(
    (sum, s) =>
      sum +
      spans(s, now).reduce(
        (n, p) =>
          n + Math.max(0, Math.min(p.end, end) - Math.max(p.start, start)),
        0,
      ),
    0,
  );
}

// Split elapsed study intervals at local midnight, including short and long DST days.
export function dailyStudyTotals(
  sessions: Session[],
  first: string,
  last: string,
  now: number,
) {
  const totals = new Map<string, number>();
  const lower = +fromKey(first),
    upper = Math.min(now, +fromKey(shift(last, 1)));
  for (const session of sessions) {
    if (
      session.startedAt >= upper ||
      (session.endedAt !== null && session.endedAt <= lower)
    )
      continue;
    for (const span of spans(session, now)) {
      let start = Math.max(lower, span.start);
      const finish = Math.min(upper, span.end);
      while (start < finish) {
        const day = dayKey(new Date(start));
        const end = Math.min(finish, +fromKey(shift(day, 1)));
        totals.set(day, (totals.get(day) ?? 0) + end - start);
        start = end;
      }
    }
  }
  return totals;
}
