import { useRef, useState, type CSSProperties, type FormEvent } from "react";
import {
  Check,
  ListChecks,
  StickyNote as Paper,
  Pin,
  PinOff,
  Pencil,
  Plus,
} from "lucide-react";
import { uid, type Change } from "../model";
import type { StickyNote } from "../types";

const colors = [
  { name: "Honey", hex: "#e6bf64" },
  { name: "Lilac", hex: "#b9a5d0" },
  { name: "Sage", hex: "#97bb99" },
  { name: "Sky", hex: "#96bad7" },
  { name: "Peach", hex: "#e8a990" },
];
const checklist = /^- \[([ xX])\] (.*)$/;
const tint = (color: string) =>
  ({
    "--paper-tint": /^#[a-f\d]{6}$/i.test(color) ? color : colors[0].hex,
  }) as CSSProperties;
const draftKey = "dayzero_quick_note_draft";
type Draft = { title: string; text: string; color: string; list: boolean };
const blank: Draft = { title: "", text: "", color: colors[0].hex, list: false };
function initialDraft(note?: StickyNote): Draft {
  if (note) {
    const lines = note.content.split("\n");
    const list = !!note.content && lines.every((line) => checklist.test(line));
    return {
      title: note.title,
      text: list
        ? lines.map((line) => line.replace(checklist, "$2")).join("\n")
        : note.content,
      color: note.color,
      list,
    };
  }
  try {
    const d = JSON.parse(
      sessionStorage.getItem(
        draftKey +
          (document.documentElement.dataset.account === "guest"
            ? ""
            : document.documentElement.dataset.account),
      ) || "null",
    );
    if (
      d &&
      typeof d.text === "string" &&
      typeof d.title === "string" &&
      typeof d.color === "string" &&
      typeof d.list === "boolean"
    )
      return d;
  } catch {}
  return { ...blank };
}
function Editor({
  note,
  change,
  close,
}: {
  note?: StickyNote;
  change: Change;
  close?: () => void;
}) {
  const [draft, setDraft] = useState(() => initialDraft(note)),
    [expanded, setExpanded] = useState(!!note || !!draft.text || !!draft.title),
    [saving, setSaving] = useState(false),
    [error, setError] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  function update(next: Draft) {
    setDraft(next);
    setError("");
    if (!note)
      try {
        sessionStorage.setItem(
          draftKey +
            (document.documentElement.dataset.account === "guest"
              ? ""
              : document.documentElement.dataset.account),
          JSON.stringify(next),
        );
      } catch {}
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving || (!draft.title.trim() && !draft.text.trim())) return;
    setSaving(true);
    const now = new Date().toISOString(),
      lines = draft.text.trim().split("\n");
    const title = draft.title.trim() || lines[0].trim().slice(0, 90);
    let content = draft.text.trim();
    if (draft.list) {
      // Keep check marks when existing list items move or gain a neighbour.
      const checked = new Map<string, number>();
      for (const line of note?.content.split("\n") || []) {
        const match = line.match(checklist);
        if (match && match[1].toLowerCase() === "x")
          checked.set(match[2], (checked.get(match[2]) || 0) + 1);
      }
      content = lines
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const remaining = checked.get(line) || 0;
          if (remaining) checked.set(line, remaining - 1);
          return "- [" + (remaining ? "x" : " ") + "] " + line;
        })
        .join("\n");
    } else if (!draft.title.trim() && title === lines[0].trim())
      content = lines.slice(1).join("\n");
    const item: StickyNote = {
      id: note?.id || uid(),
      createdAt: note?.createdAt || now,
      updatedAt: now,
      pinned: true,
      title,
      content,
      color: draft.color,
    };
    const ok = await change(
      { type: "put", collection: "stickyNotes", item },
      note ? "Note updated." : "Pinned to your desk.",
    );
    setSaving(false);
    if (!ok) {
      setError("Could not save. Your draft is still here.");
      return;
    }
    if (close) close();
    else {
      update({ ...blank });
      setExpanded(false);
    }
  }
  return (
    <form
      className="desk-compose"
      style={tint(draft.color)}
      onSubmit={save}
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
          e.preventDefault();
          e.currentTarget.requestSubmit();
        }
      }}
    >
      <fieldset disabled={saving}>
        {expanded && (
          <input
            className="desk-title-input"
            aria-label="Note title"
            placeholder="Title (optional)"
            value={draft.title}
            onChange={(e) => update({ ...draft, title: e.target.value })}
          />
        )}
        <div className="desk-entry">
          <Paper size={18} />
          <textarea
            ref={input}
            aria-label={draft.list ? "Checklist items" : "Sticky note text"}
            placeholder={
              draft.list
                ? "One checklist item per line…"
                : "Jot down a reminder, question, or idea…"
            }
            rows={expanded ? 3 : 1}
            value={draft.text}
            onFocus={() => setExpanded(true)}
            onChange={(e) => update({ ...draft, text: e.target.value })}
          />
        </div>
        {expanded && (
          <div className="desk-tools">
            <div className="paper-colors" role="group" aria-label="Note color">
              {colors.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  style={{ background: c.hex }}
                  aria-pressed={draft.color === c.hex}
                  aria-label={c.name}
                  title={c.name}
                  onClick={() => update({ ...draft, color: c.hex })}
                >
                  {draft.color === c.hex && <Check size={12} />}
                </button>
              ))}
            </div>
            <button
              className="desk-list-toggle"
              type="button"
              aria-pressed={draft.list}
              onClick={() => {
                update({ ...draft, list: !draft.list });
                input.current?.focus();
              }}
            >
              <ListChecks size={16} />
              Checklist
            </button>
            <div className="desk-save">
              {close && (
                <button type="button" className="text-btn" onClick={close}>
                  Cancel
                </button>
              )}
              <button
                className="btn primary"
                disabled={!draft.title.trim() && !draft.text.trim()}
              >
                <Pin size={14} />
                {saving ? "Saving…" : note ? "Save changes" : "Pin note"}
              </button>
            </div>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </fieldset>
    </form>
  );
}
function Card({ note, change }: { note: StickyNote; change: Change }) {
  const [editing, setEditing] = useState(false);
  const lines = note.content.split("\n");
  function toggle(index: number) {
    const content = lines
      .map((line, i) =>
        i !== index
          ? line
          : line.replace(
              checklist,
              (_, state, text) =>
                "- [" + (state === " " ? "x" : " ") + "] " + text,
            ),
      )
      .join("\n");
    void change({
      type: "put",
      collection: "stickyNotes",
      item: { ...note, content, updatedAt: new Date().toISOString() },
    });
  }
  if (editing)
    return (
      <Editor note={note} change={change} close={() => setEditing(false)} />
    );
  return (
    <article className="desk-paper" style={tint(note.color)}>
      <div className="paper-head">
        <h3>{note.title}</h3>
        <button
          className="icon-btn"
          aria-label={"Edit " + note.title}
          title="Edit note"
          onClick={() => setEditing(true)}
        >
          <Pencil size={15} />
        </button>
        <button
          className="icon-btn"
          aria-label={"Unpin " + note.title}
          title="Remove from desk and keep in Notebook"
          onClick={() =>
            void change(
              {
                type: "put",
                collection: "stickyNotes",
                item: { ...note, pinned: false },
              },
              "Unpinned. Your note is in Notebook.",
            )
          }
        >
          <PinOff size={15} />
        </button>
      </div>
      {note.content && (
        <div className="paper-body">
          {lines.map((line, index) => {
            const match = line.match(checklist);
            return match ? (
              <label key={index} className="paper-check">
                <input
                  type="checkbox"
                  checked={match[1] !== " "}
                  onChange={() => toggle(index)}
                />
                <span>{match[2]}</span>
              </label>
            ) : (
              <div key={index}>{line || "\u00a0"}</div>
            );
          })}
        </div>
      )}
    </article>
  );
}
export function DeskNotes({
  notes,
  change,
}: {
  notes: StickyNote[];
  change: Change;
}) {
  const pinned = notes
      .filter((n) => n.pinned)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    others = notes.filter((n) => !n.pinned);
  return (
    <section className="panel desk-board" aria-labelledby="sticky-heading">
      <div className="panel-heading">
        <h2 id="sticky-heading">
          <Paper size={22} />
          Sticky notes
        </h2>
        {!!others.length && (
          <select
            aria-label="Pin an existing notebook note"
            value=""
            onChange={(e) => {
              const note = others.find((n) => n.id === e.target.value);
              if (note)
                void change(
                  {
                    type: "put",
                    collection: "stickyNotes",
                    item: { ...note, pinned: true },
                  },
                  "Pinned to your desk.",
                );
            }}
          >
            <option value="" disabled>
              Pin from Notebook
            </option>
            {others.map((n) => (
              <option key={n.id} value={n.id}>
                {n.title}
              </option>
            ))}
          </select>
        )}
      </div>
      <Editor change={change} />
      {!!pinned.length && (
        <div className="desk-papers">
          {pinned.map((note) => (
            <Card key={note.id} note={note} change={change} />
          ))}
        </div>
      )}
    </section>
  );
}
