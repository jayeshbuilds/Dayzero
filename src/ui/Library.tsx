import { useState } from "react";
import {
  Plus,
  Pin,
  NotebookPen,
  Check,
  Trash2,
  Code2,
  Cloud,
  Layers3,
  Leaf,
  ChevronDown,
  BookOpen,
  FlaskConical,
  Search,
} from "lucide-react";
import { type Desk, type Change, uid, dayKey, week, fmtDate } from "../model";
import type { StickyNote, Habit, Project, DSATopic } from "../types";
import { PageTitle, Modal, Empty, Tick } from "./common";

export function Notebook({ desk, change }: { desk: Desk; change: Change }) {
  const [edit, setEdit] = useState<StickyNote | null>(null),
    [search, setSearch] = useState(""),
    [remove, setRemove] = useState(false),
    [failed, setFailed] = useState(false);
  const notes = [...desk.stickyNotes]
    .filter((n) =>
      (n.title + " " + n.content).toLowerCase().includes(search.toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        b.updatedAt.localeCompare(a.updatedAt),
    );
  function open(n?: StickyNote) {
    const now = new Date().toISOString();
    setEdit(
      n || {
        id: uid(),
        title: "",
        content: "",
        color: "#b9a5d0",
        pinned: false,
        createdAt: now,
        updatedAt: now,
      },
    );
    setRemove(false);
    setFailed(false);
  }
  return (
    <>
      <PageTitle eyebrow="Library" title="Notebook">
        <button className="btn primary" onClick={() => open()}>
          <Plus size={17} />
          New note
        </button>
      </PageTitle>
      <label className="search">
        <Search size={16} />
        <input
          placeholder="Search your notes"
          aria-label="Search notes"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      {notes.length ? (
        <div className="note-grid">
          {notes.map((n) => (
            <article
              className="panel note"
              key={n.id}
              style={{ borderTopColor: n.color }}
            >
              <div className="note-top">
                <span>
                  {new Date(n.updatedAt).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                  })}
                </span>
                <button
                  className={"icon-btn" + (n.pinned ? " accent" : "")}
                  title={
                    n.pinned ? "Remove from study desk" : "Pin to study desk"
                  }
                  aria-pressed={n.pinned}
                  aria-label={
                    (n.pinned ? "Unpin from desk: " : "Pin to desk: ") + n.title
                  }
                  onClick={() =>
                    void change({
                      type: "put",
                      collection: "stickyNotes",
                      item: { ...n, pinned: !n.pinned },
                    })
                  }
                >
                  <Pin size={17} fill={n.pinned ? "currentColor" : "none"} />
                </button>
              </div>
              <button className="note-open" onClick={() => open(n)}>
                <h2>{n.title}</h2>
                <p>{n.content || "Open note"}</p>
              </button>
            </article>
          ))}
        </div>
      ) : (
        <section className="panel">
          <Empty
            icon={NotebookPen}
            title={search ? "No matching notes" : "A fresh notebook"}
          >
            {search
              ? "Try a different word."
              : "Keep a revision summary, a question, or an idea for your next session."}
          </Empty>
        </section>
      )}
      {edit && (
        <Modal
          title={
            desk.stickyNotes.some((n) => n.id === edit.id)
              ? "Edit note"
              : "New note"
          }
          close={() => setEdit(null)}
        >
          <form
            className="form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!edit.title.trim()) return;
              if (
                await change(
                  {
                    type: "put",
                    collection: "stickyNotes",
                    item: {
                      ...edit,
                      title: edit.title.trim(),
                      updatedAt: new Date().toISOString(),
                    },
                  },
                  "Note saved.",
                )
              )
                setEdit(null);
              else setFailed(true);
            }}
          >
            <label>
              Title
              <input
                autoFocus
                required
                value={edit.title}
                onChange={(e) => setEdit({ ...edit, title: e.target.value })}
              />
            </label>
            <label>
              Note
              <textarea
                rows={8}
                value={edit.content}
                onChange={(e) => setEdit({ ...edit, content: e.target.value })}
              />
            </label>
            <label>
              Notebook color
              <input
                type="color"
                value={edit.color}
                onChange={(e) => setEdit({ ...edit, color: e.target.value })}
              />
            </label>
            {failed && <p role="alert">Could not save. Try again.</p>}
            <div className="form-foot">
              {desk.stickyNotes.some((n) => n.id === edit.id) && (
                <button
                  type="button"
                  className="danger"
                  onClick={async () => {
                    if (!remove) {
                      setRemove(true);
                      return;
                    }
                    if (
                      await change(
                        {
                          type: "delete",
                          collection: "stickyNotes",
                          id: edit.id,
                        },
                        "Note deleted.",
                      )
                    )
                      setEdit(null);
                  }}
                >
                  <Trash2 size={15} />
                  {remove ? "Confirm delete" : "Delete"}
                </button>
              )}
              <button className="btn primary">Save note</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
export function Habits({ desk, change }: { desk: Desk; change: Change }) {
  const today = dayKey(),
    days = week(today),
    [open, setOpen] = useState(false),
    [fail, setFail] = useState(false);
  return (
    <>
      <PageTitle eyebrow="Library" title="Habits">
        <button className="btn primary" onClick={() => setOpen(true)}>
          <Plus size={17} />
          New habit
        </button>
      </PageTitle>
      <section className="panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">
              <Leaf size={14} />
              Weekly check-in
            </div>
            <h2>Habit tracker</h2>
          </div>
          <span className="small-tag">
            {fmtDate(days[0], { month: "short", day: "numeric" })} –{" "}
            {fmtDate(days[6], { day: "numeric" })}
          </span>
        </div>
        <div className="habit-table">
          <div className="habit-head">
            <span>Habit</span>
            {days.map((d) => (
              <small key={d}>{fmtDate(d, { weekday: "narrow" })}</small>
            ))}
          </div>
          {desk.habits.map((h) => (
            <div className="habit-row" key={h.id}>
              <strong>{h.name}</strong>
              {days.map((d) => (
                <button
                  key={d}
                  disabled={d > today}
                  aria-pressed={!!h.completions[d]}
                  aria-label={h.name + " on " + d}
                  className={"habit-cell " + (h.completions[d] ? "done" : "")}
                  onClick={() =>
                    void change({
                      type: "put",
                      collection: "habits",
                      item: {
                        ...h,
                        completions: {
                          ...h.completions,
                          [d]: !h.completions[d],
                        },
                      },
                    })
                  }
                >
                  {h.completions[d] ? <Check size={15} /> : <span>·</span>}
                </button>
              ))}
            </div>
          ))}
        </div>
      </section>
      {open && (
        <Modal title="New habit" close={() => setOpen(false)}>
          <form
            className="form"
            onSubmit={async (e) => {
              e.preventDefault();
              const name = String(
                new FormData(e.currentTarget).get("name"),
              ).trim();
              if (
                name &&
                (await change(
                  {
                    type: "put",
                    collection: "habits",
                    item: {
                      id: uid(),
                      name,
                      createdAt: new Date().toISOString(),
                      completions: {},
                    },
                  },
                  "Habit added.",
                ))
              )
                setOpen(false);
              else setFail(true);
            }}
          >
            <label>
              Habit name
              <input autoFocus required name="name" maxLength={120} />
            </label>
            {fail && <p role="alert">Enter a name and try again.</p>}
            <div className="form-foot">
              <button className="btn primary">Add habit</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
const tracks = [
  { name: "DSA", icon: Code2 },
  { name: "Cloud & AWS", icon: Cloud },
  { name: "Projects", icon: Layers3 },
];
export function Learning({
  desk,
  change,
  initial = "DSA",
}: {
  desk: Desk;
  change: Change;
  initial?: string;
}) {
  const [track, setTrack] = useState(initial),
    [topic, setTopic] = useState<DSATopic | null>(null),
    [projectForm, setProjectForm] = useState(false),
    [milestone, setMilestone] = useState<Project | null>(null),
    [failed, setFailed] = useState(false);
  const close = () => {
    setTopic(null);
    setProjectForm(false);
    setMilestone(null);
    setFailed(false);
  };
  return (
    <>
      <PageTitle eyebrow="Library" title="Learning tracks" />
      <div className="track-tabs">
        {tracks.map(({ name, icon: Icon }) => (
          <button
            className={name === track ? "selected" : ""}
            key={name}
            onClick={() => setTrack(name)}
          >
            <Icon size={18} />
            {name}
          </button>
        ))}
      </div>
      {track === "DSA" && (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">
                <Code2 size={14} />
                Problem practice
              </div>
              <h2>Data structures & algorithms</h2>
            </div>
          </div>
          {desk.dsaTopics.map((t) => {
            const problems = desk.dsaProblems.filter(
              (p) => p.topic === t.name || p.topic === t.id,
            );
            const solved = Math.max(
              t.solvedProblems,
              problems.filter((p) => p.completed).length,
            );
            return (
              <details className="track-row" key={t.id}>
                <summary>
                  <span>{t.name}</span>
                  <small>
                    {solved} / {t.totalProblems} solved
                  </small>
                  <ChevronDown size={15} />
                </summary>
                <div className="track-detail">
                  {problems.map((p) => (
                    <div className="check-row" key={p.id}>
                      <Tick
                        done={p.completed}
                        label={"Toggle " + p.name}
                        onClick={() =>
                          void change({
                            type: "put",
                            collection: "dsaProblems",
                            item: {
                              ...p,
                              completed: !p.completed,
                              dateSolved: !p.completed ? dayKey() : "",
                            },
                          })
                        }
                      />
                      <div>
                        <b>{p.name}</b>
                        <small>
                          {p.difficulty}
                          {p.notes ? " · " + p.notes : ""}
                        </small>
                      </div>
                    </div>
                  ))}
                  <button className="btn subtle" onClick={() => setTopic(t)}>
                    <Plus size={15} />
                    Log problem
                  </button>
                </div>
              </details>
            );
          })}
        </section>
      )}
      {track === "Cloud & AWS" && (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">
                <Cloud size={14} />
                Course modules
              </div>
              <h2>Cloud & AWS</h2>
            </div>
            <span className="small-tag">
              {desk.cloudModules.filter((m) => m.completed).length} /{" "}
              {desk.cloudModules.length} complete
            </span>
          </div>
          {desk.cloudModules.map((m) => (
            <div className="module-row" key={m.id}>
              <Tick
                done={m.completed}
                label={"Complete " + m.title}
                onClick={() =>
                  void change({
                    type: "put",
                    collection: "cloudModules",
                    item: { ...m, completed: !m.completed },
                  })
                }
              />
              <div>
                <strong>{m.title}</strong>
                <small>
                  Week {m.week} · {m.difficulty}
                </small>
              </div>
              <button
                className={
                  "btn subtle lab-btn " + (m.labCompleted ? "accent" : "")
                }
                aria-pressed={m.labCompleted}
                onClick={() =>
                  void change({
                    type: "put",
                    collection: "cloudModules",
                    item: { ...m, labCompleted: !m.labCompleted },
                  })
                }
              >
                <FlaskConical size={15} />
                {m.labCompleted ? "Lab done" : "Mark lab"}
              </button>
            </div>
          ))}
        </section>
      )}
      {track === "Projects" && (
        <>
          <div className="section-action">
            <button
              className="btn primary"
              onClick={() => setProjectForm(true)}
            >
              <Plus size={16} />
              New project
            </button>
          </div>
          {desk.projects.map((p) => (
            <section className="panel" key={p.id}>
              <div className="panel-heading">
                <div>
                  <div className="eyebrow">
                    <Layers3 size={14} />
                    Project
                  </div>
                  <h2>{p.name}</h2>
                </div>
              </div>
              {p.description && <p className="muted">{p.description}</p>}
              <div className="techs">
                {p.techStack.map((t) => (
                  <span className="small-tag" key={t}>
                    {t}
                  </span>
                ))}
              </div>
              {p.milestones.map((m) => (
                <div className="check-row" key={m.id}>
                  <Tick
                    done={m.completed}
                    label={"Toggle " + m.title}
                    onClick={() =>
                      void change({
                        type: "put",
                        collection: "projects",
                        item: {
                          ...p,
                          milestones: p.milestones.map((x) =>
                            x.id === m.id
                              ? {
                                  ...x,
                                  completed: !x.completed,
                                  progress: x.completed ? 0 : 100,
                                }
                              : x,
                          ),
                        },
                      })
                    }
                  />
                  <span>{m.title}</span>
                </div>
              ))}
              <button className="btn subtle" onClick={() => setMilestone(p)}>
                <Plus size={15} />
                Milestone
              </button>
            </section>
          ))}
        </>
      )}
      {(topic || projectForm || milestone) && (
        <Modal
          title={
            topic
              ? "Log a problem"
              : milestone
                ? "Add milestone"
                : "New project"
          }
          close={close}
        >
          <form
            className="form"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget),
                name = String(f.get("name")).trim();
              if (!name) return;
              const current =
                milestone && desk.projects.find((p) => p.id === milestone.id);
              const item = topic
                ? {
                    id: uid(),
                    name,
                    topic: topic.name,
                    difficulty: f.get("difficulty"),
                    platform: "other",
                    dateSolved: dayKey(),
                    completed: true,
                    notes: f.get("notes"),
                  }
                : current
                  ? {
                      ...current,
                      milestones: [
                        ...current.milestones,
                        {
                          id: uid(),
                          title: name,
                          progress: 0,
                          completed: false,
                        },
                      ],
                    }
                  : {
                      id: uid(),
                      name,
                      description: f.get("notes"),
                      techStack: [],
                      milestones: [],
                      createdAt: new Date().toISOString(),
                    };
              if (
                await change(
                  {
                    type: "put",
                    collection: topic ? "dsaProblems" : "projects",
                    item,
                  },
                  "Saved to your learning track.",
                )
              )
                close();
              else setFailed(true);
            }}
          >
            <label>
              {topic ? "Problem name" : "Name"}
              <input autoFocus name="name" required maxLength={180} />
            </label>
            {topic && (
              <label>
                Difficulty
                <select name="difficulty">
                  <option>easy</option>
                  <option>medium</option>
                  <option>hard</option>
                </select>
              </label>
            )}
            {!milestone && (
              <label>
                {topic ? "Solution notes" : "Description"}
                <textarea rows={3} name="notes" />
              </label>
            )}
            {failed && <p role="alert">Could not save. Please try again.</p>}
            <div className="form-foot">
              <button className="btn primary">
                {topic ? "Log solved problem" : "Save"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
