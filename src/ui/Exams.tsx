import { Link } from "react-router-dom";
import { useState } from "react";
import { CalendarClock, Plus, Pencil, Trash2 } from "lucide-react";
import {
  type Desk,
  type Exam,
  type Change,
  dayKey,
  shift,
  fmtDate,
  uid,
} from "../model";
import { Modal } from "./common";

export function Exams({ desk, change }: { desk: Desk; change: Change }) {
  const [editing, setEditing] = useState<Exam | null>(null),
    [confirm, setConfirm] = useState(false),
    [error, setError] = useState(""),
    [past, setPast] = useState(false);
  const today = dayKey(),
    exams = [...(desk.exams || [])].sort((a, b) =>
      a.date.localeCompare(b.date),
    );
  function open(exam?: Exam) {
    setConfirm(false);
    setError("");
    setEditing(
      exam || {
        id: uid(),
        title: "",
        date: shift(today, 14),
        topics: [],
        dailyMinutes: 45,
        blockMinutes: 15,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
    );
  }
  const existing = desk.exams?.some((e) => e.id === editing?.id);
  return (
    <section className="panel exams">
      <div className="panel-heading">
        <h2>
          <CalendarClock size={23} />
          Exam countdown
        </h2>
        <button className="btn subtle" onClick={() => open()}>
          <Plus size={15} />
          Add exam
        </button>
      </div>
      {!exams.length && (
        <p className="muted">
          Set an exam date and a daily prep budget to schedule your syllabus in
          the planner.
        </p>
      )}
      {exams
        .filter((e) => past || e.date >= today)
        .map((e) => {
          const remaining = Math.round(
              (Date.parse(e.date) - Date.parse(today)) / 86400000,
            ),
            linked = desk.tasks.filter(
              (t) => t.examId === e.id && e.topics.includes(t.examTopic || ""),
            ),
            done = linked.filter((t) => t.completed).length,
            backlog = Math.max(0, e.topics.length - linked.length);
          const todayCount = linked.filter(
            (t) => !t.completed && t.dueDate === today,
          ).length;
          return (
            <article key={e.id} className="exam-row">
              <div className="exam-count">
                <strong>{Math.abs(remaining)}</strong>
                <small>
                  {remaining === 0
                    ? "exam today"
                    : remaining < 0
                      ? "days ago"
                      : remaining === 1
                        ? "day left"
                        : "days left"}
                </small>
              </div>
              <div>
                <h3>{e.title}</h3>
                {todayCount > 0 && (
                  <Link className="exam-prep-link" to="/planner">
                    {todayCount} prep {todayCount === 1 ? "block" : "blocks"} in
                    today’s plan
                  </Link>
                )}
                <span>
                  {fmtDate(e.date, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}{" "}
                  · {e.dailyMinutes} min/day
                </span>
                {e.topics.length > 0 && (
                  <>
                    <progress
                      aria-label={e.title + " syllabus completed"}
                      value={done}
                      max={e.topics.length}
                    />
                    <small>
                      {done} / {e.topics.length} topics complete
                      {backlog > 0 ? " · " + backlog + " unscheduled" : ""}
                    </small>
                  </>
                )}
              </div>
              <button
                className="icon-btn"
                aria-label={"Edit " + e.title}
                onClick={() => open(e)}
              >
                <Pencil />
              </button>
            </article>
          );
        })}
      {exams.some((e) => e.date < today) && (
        <button className="text-btn" onClick={() => setPast(!past)}>
          {past ? "Hide past exams" : "Show past exams"}
        </button>
      )}
      {editing && (
        <Modal
          title={existing ? "Edit exam" : "Add exam"}
          close={() => setEditing(null)}
        >
          <form
            className="form"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget),
                topics = [
                  ...new Set(
                    String(f.get("topics"))
                      .split("\n")
                      .map((x) => x.trim())
                      .filter(Boolean),
                  ),
                ],
                item = {
                  ...editing,
                  title: String(f.get("title")).trim(),
                  date: String(f.get("date")),
                  dailyMinutes: Number(f.get("daily")),
                  blockMinutes: Number(f.get("block")),
                  topics,
                };
              if (!item.title || item.blockMinutes > item.dailyMinutes) {
                setError(
                  "Enter a name and a block length within your daily budget.",
                );
                return;
              }
              if (
                await change(
                  { type: "exam", item },
                  "Exam and prep schedule saved.",
                )
              )
                setEditing(null);
              else
                setError(
                  "Could not save the exam. Review the details and try again.",
                );
            }}
          >
            <label>
              Exam name
              <input
                autoFocus
                required
                maxLength={150}
                name="title"
                defaultValue={editing.title}
                placeholder="Data structures final"
              />
            </label>
            <label>
              Exam date
              <input
                name="date"
                type="date"
                required
                defaultValue={editing.date}
              />
            </label>
            <label>
              Syllabus · one topic per line
              <textarea
                rows={4}
                name="topics"
                defaultValue={editing.topics.join("\n")}
                placeholder={"Arrays\nBinary search\nGraphs"}
              />
            </label>
            <div className="fields">
              <label>
                Prep minutes per day
                <input
                  required
                  type="number"
                  name="daily"
                  min={5}
                  max={720}
                  defaultValue={editing.dailyMinutes}
                />
              </label>
              <label>
                Minutes per topic
                <input
                  required
                  type="number"
                  name="block"
                  min={5}
                  max={720}
                  defaultValue={editing.blockMinutes}
                />
              </label>
            </div>
            <p className="form-hint">
              Prep blocks appear in your planner before exam day. Missed blocks
              move to the remaining days within this exam’s budget.
            </p>
            {error && <p role="alert">{error}</p>}
            <div className="form-foot">
              {existing && (
                <button
                  className="danger"
                  type="button"
                  onClick={async () => {
                    if (!confirm) {
                      setConfirm(true);
                      return;
                    }
                    if (
                      await change(
                        { type: "delete", collection: "exams", id: editing.id },
                        "Exam and unfinished prep removed.",
                      )
                    )
                      setEditing(null);
                  }}
                >
                  <Trash2 size={14} />
                  {confirm ? "Confirm removal" : "Remove exam"}
                </button>
              )}
              <button className="btn primary">Save exam</button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
