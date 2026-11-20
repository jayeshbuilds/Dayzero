import { useState, type FormEvent } from "react";
import {
  Plus,
  Clock3,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  NotebookPen,
  Pencil,
  Trash2,
  Search,
  CalendarCheck2,
  Repeat2,
  Play,
} from "lucide-react";
import {
  type StudyTask,
  type Desk,
  type Change,
  dayKey,
  fromKey,
  shift,
  week,
  fmtDate,
  occurs,
  checked,
  taskMinutes,
  categories,
  timeLabel,
  uid,
} from "../model";
import { Empty, Modal, PageTitle, Subject, Tick } from "./common";

export function TaskEditor({
  task,
  day,
  change,
  close,
}: {
  task?: StudyTask;
  day: string;
  change: Change;
  close: () => void;
}) {
  const [removing, setRemoving] = useState(false),
    [error, setError] = useState("");
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      title = String(f.get("title")).trim();
    if (!title) {
      setError("Enter a task name.");
      return;
    }
    const item = {
      ...task,
      id: task?.id ?? uid(),
      createdAt: task?.createdAt ?? new Date().toISOString(),
      order: task?.order ?? 0,
      completed: task?.completed ?? false,
      title,
      category: f.get("category"),
      priority: f.get("priority"),
      dueDate: f.get("date"),
      startTime: f.get("time") || undefined,
      endTime: undefined,
      minutes: Number(f.get("minutes")) || undefined,
      recurring: f.get("repeat"),
      description: String(f.get("notes")).trim(),
    };
    if (
      await change(
        { type: "put", collection: "tasks", item },
        task ? "Task updated." : "Task added to your plan.",
      )
    )
      close();
    else setError("Could not save. Review your changes and try again.");
  }
  return (
    <Modal title={task ? "Edit task" : "Add a task"} close={close}>
      <form onSubmit={save} className="form">
        <label>
          Task name
          <input
            name="title"
            autoFocus
            required
            maxLength={180}
            placeholder="What will you study?"
            defaultValue={task?.title}
          />
        </label>
        <div className="fields">
          <label>
            Subject
            <select name="category" defaultValue={task?.category ?? "dsa"}>
              {categories.map(([v, n]) => (
                <option key={v} value={v}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label>
            Priority
            <select name="priority" defaultValue={task?.priority ?? "medium"}>
              {["low", "medium", "high"].map((x) => (
                <option key={x} value={x}>
                  {x[0].toUpperCase() + x.slice(1)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="fields">
          <label>
            Date
            <input
              type="date"
              required
              name="date"
              defaultValue={task?.dueDate ?? day}
            />
          </label>
          <label>
            Start time
            <input type="time" name="time" defaultValue={task?.startTime} />
          </label>
        </div>
        <div className="fields">
          <label>
            Planned minutes
            <input
              type="number"
              name="minutes"
              min="1"
              max="1440"
              defaultValue={task ? taskMinutes(task) || "" : 25}
            />
          </label>
          <label>
            Repeat
            <select name="repeat" defaultValue={task?.recurring ?? "none"}>
              <option value="none">Once</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
            </select>
          </label>
        </div>
        <label>
          Notes
          <textarea
            name="notes"
            rows={2}
            defaultValue={task?.description}
            placeholder="Optional details"
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="form-foot">
          {task && (
            <button
              type="button"
              className="danger"
              onClick={async () => {
                if (!removing) {
                  setRemoving(true);
                  return;
                }
                if (
                  await change(
                    { type: "delete", collection: "tasks", id: task.id },
                    "Task deleted.",
                  )
                )
                  close();
              }}
            >
              <Trash2 size={15} />
              {removing ? "Confirm delete" : "Delete"}
            </button>
          )}
          <button type="button" className="btn subtle" onClick={close}>
            Cancel
          </button>
          <button className="btn primary">
            {task ? "Save task" : "Add task"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
export function TaskRows({
  tasks,
  day,
  change,
  edit,
  start,
}: {
  tasks: StudyTask[];
  day: string;
  change: Change;
  edit: (t: StudyTask) => void;
  start?: (t: StudyTask) => void;
}) {
  return (
    <div className="task-list">
      {tasks.map((t) => {
        const done = checked(t, day),
          minutes = taskMinutes(t);
        function toggle() {
          const recurring = t.recurring && t.recurring !== "none";
          void change({
            type: "put",
            collection: "tasks",
            item: recurring
              ? { ...t, completions: { ...t.completions, [day]: !done } }
              : {
                  ...t,
                  completed: !done,
                  completedAt: !done ? new Date().toISOString() : undefined,
                },
          });
        }
        return (
          <div className={"task-row" + (done ? " is-done" : "")} key={t.id}>
            <Tick
              done={done}
              label={(done ? "Reopen " : "Complete ") + t.title}
              onClick={toggle}
            />
            <button className="task-main" onClick={() => edit(t)}>
              <strong>{t.title}</strong>
              <span className="task-detail">
                <Subject category={t.category} />
                {minutes > 0 && (
                  <span>
                    <Clock3 size={13} />
                    {minutes} min
                  </span>
                )}
                {t.recurring && t.recurring !== "none" && <Repeat2 size={13} />}
              </span>
            </button>
            <button
              className="task-time"
              onClick={() => edit(t)}
              aria-label={"Edit " + t.title}
            >
              {timeLabel(t.startTime)}
              <Pencil size={13} />
            </button>
            {start && !done && (
              <button
                className="task-start"
                aria-label={"Start focus on " + t.title}
                title="Start focus on this task"
                onClick={() => start(t)}
              >
                <Play size={13} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
export const dayTasks = (desk: Desk, day: string) =>
  desk.tasks
    .filter((t) => occurs(t, day))
    .sort(
      (a, b) =>
        (a.startTime || "99").localeCompare(b.startTime || "99") ||
        a.order - b.order,
    );
export function Planner({
  desk,
  change,
  edit,
  add,
  start,
}: {
  start?: (t: StudyTask) => void;
  desk: Desk;
  change: Change;
  edit: (t: StudyTask) => void;
  add: (d: string) => void;
}) {
  const today = dayKey(),
    [day, setDay] = useState(today),
    [filter, setFilter] = useState("Day"),
    [search, setSearch] = useState("");
  const dates = week(day),
    tasks = (
      filter === "Day"
        ? dayTasks(desk, day)
        : desk.tasks.filter(
            (t) =>
              filter === "All" ||
              (!checked(t, today) &&
                !!t.dueDate &&
                t.dueDate < today &&
                (!t.recurring || t.recurring === "none")),
          )
    ).filter((t) => t.title.toLowerCase().includes(search.toLowerCase()));
  const events = desk.calendarEvents.filter((e) => e.date === day);
  return (
    <>
      <PageTitle eyebrow="Workspace" title="Study planner">
        <button className="btn primary" onClick={() => add(day)}>
          <Plus size={17} />
          Add task
        </button>
      </PageTitle>
      <section className="panel calendar-panel">
        <div className="panel-heading">
          <h2>{fmtDate(day, { month: "long", year: "numeric" })}</h2>
          <div className="controls">
            <button className="text-btn" onClick={() => setDay(today)}>
              Today
            </button>
            <button
              className="icon-btn"
              aria-label="Previous week"
              onClick={() => setDay(shift(day, -7))}
            >
              <ChevronLeft />
            </button>
            <button
              className="icon-btn"
              aria-label="Next week"
              onClick={() => setDay(shift(day, 7))}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
        <div className="week-picker">
          {dates.map((d) => (
            <button
              key={d}
              className={d === day ? "selected" : ""}
              onClick={() => {
                setDay(d);
                setFilter("Day");
              }}
              aria-pressed={d === day}
            >
              <small>{fmtDate(d, { weekday: "short" })}</small>
              <strong>{fromKey(d).getDate()}</strong>
              <i className={dayTasks(desk, d).length ? "scheduled" : ""} />
            </button>
          ))}
        </div>
      </section>
      <section className="panel">
        <div className="panel-heading wrap">
          <div>
            <div className="eyebrow">
              <CalendarDays size={14} />
              {fmtDate(day, {
                weekday: "long",
                month: "short",
                day: "numeric",
              })}
            </div>
            <h2>Study plan</h2>
          </div>
          <div className="segment">
            {["Day", "Overdue", "All"].map((f) => (
              <button
                key={f}
                className={f === filter ? "selected" : ""}
                onClick={() => setFilter(f)}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
        <label className="search">
          <Search size={16} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find a task"
            aria-label="Find a task"
          />
        </label>
        {tasks.length ? (
          filter === "Day" ? (
            <TaskRows {...{ tasks, day, change, edit, start }} />
          ) : (
            tasks.map((t) => (
              <div key={t.id} className="dated-task">
                <small>{t.dueDate || "Unscheduled"}</small>
                <TaskRows
                  tasks={[t]}
                  day={t.dueDate || today}
                  {...{ change, edit, start }}
                />
              </div>
            ))
          )
        ) : (
          <Empty
            icon={NotebookPen}
            title={search ? "No matching tasks" : "No tasks here yet"}
          >
            {search
              ? "Try a different title."
              : "Add a task to schedule your next study block."}
          </Empty>
        )}
        {events.length > 0 && (
          <div className="legacy-events">
            <h3>Calendar events</h3>
            {events.map((e) => (
              <p key={e.id}>
                <CalendarCheck2 size={16} />
                {timeLabel(e.startTime)} · {e.title}
              </p>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
