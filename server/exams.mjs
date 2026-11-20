import { randomUUID } from "node:crypto";
const dayMs = 86400000;
export function validDay(value) {
  return (
    typeof value === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}
export function examToday(now, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type) => parts.find((p) => p.type === type).value;
  return [part("year"), part("month"), part("day")].join("-");
}
export function validExam(e) {
  try {
    examToday(Date.now(), e.timeZone);
  } catch {
    return false;
  }
  return (
    typeof e.timeZone === "string" &&
    validDay(e.date) &&
    e.date >= "2000-01-01" &&
    e.date <= "2100-12-31" &&
    Number.isInteger(e.dailyMinutes) &&
    e.dailyMinutes >= 5 &&
    e.dailyMinutes <= 720 &&
    Number.isInteger(e.blockMinutes) &&
    e.blockMinutes >= 5 &&
    e.blockMinutes <= e.dailyMinutes &&
    Array.isArray(e.topics) &&
    e.topics.length <= 150 &&
    e.topics.every(
      (x) =>
        typeof x === "string" &&
        x.trim() === x &&
        x.length > 0 &&
        x.length <= 180,
    ) &&
    new Set(e.topics).size === e.topics.length
  );
}
// Reserve today's completed work first, then distribute pending topics across the remaining dates.
export function planExam(exam, previous, today, now) {
  const byTopic = new Map(previous.map((t) => [t.examTopic, t]));
  const pending = exam.topics.filter((topic) => !byTopic.get(topic)?.completed);
  const days = Math.max(
    0,
    Math.round((Date.parse(exam.date) - Date.parse(today)) / dayMs),
  );
  const used = previous
    .filter(
      (t) =>
        t.completed &&
        t.completedAt &&
        examToday(new Date(t.completedAt), exam.timeZone) === today,
    )
    .reduce((sum, t) => sum + (t.minutes || exam.blockMinutes), 0);
  const firstSlots = days
    ? Math.max(0, Math.floor((exam.dailyMinutes - used) / exam.blockMinutes))
    : 0;
  const perDay = Math.floor(exam.dailyMinutes / exam.blockMinutes),
    capacity = firstSlots + Math.max(0, days - 1) * perDay,
    count = Math.min(pending.length, capacity);
  const scheduled = [];
  for (let i = 0; i < count; i++) {
    const slot = Math.floor((i * capacity) / count);
    const offset =
      slot < firstSlots ? 0 : 1 + Math.floor((slot - firstSlots) / perDay);
    const topic = pending[i],
      old = byTopic.get(topic);
    scheduled.push({
      ...old,
      id: old?.id ?? randomUUID(),
      title: topic,
      category: "college",
      priority: old?.priority ?? "medium",
      recurring: "none",
      completed: false,
      createdAt: old?.createdAt ?? new Date(now).toISOString(),
      order: i,
      examId: exam.id,
      examTopic: topic,
      minutes: exam.blockMinutes,
      dueDate: new Date(Date.parse(today) + offset * dayMs)
        .toISOString()
        .slice(0, 10),
    });
  }
  return scheduled;
}
