import { useEffect, useRef, type ReactNode } from "react";
import {
  X,
  BookOpen,
  Code2,
  Cloud,
  Layers3,
  GraduationCap,
  Pin,
  Check,
  CircleDashed,
  type LucideIcon,
} from "lucide-react";
import type { StudyTask } from "../model";
import { labelFor } from "../model";

export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => {
      d?.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const box = ref.current.getBoundingClientRect();
          if (
            e.clientX < box.left ||
            e.clientX > box.right ||
            e.clientY < box.top ||
            e.clientY > box.bottom
          )
            close();
        }
      }}
      aria-labelledby="dialog-title"
    >
      <div className="modal-head">
        <h2 id="dialog-title">{title}</h2>
        <button className="icon-btn" aria-label="Close dialog" onClick={close}>
          <X size={19} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function PageTitle({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-title">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
      </div>
      {children}
    </div>
  );
}
export function Empty({
  icon: Icon = CircleDashed,
  title,
  children,
}: {
  icon?: LucideIcon;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <Icon size={24} />
      <strong>{title}</strong>
      {children && <span>{children}</span>}
    </div>
  );
}
export function Subject({ category }: { category: StudyTask["category"] }) {
  const icons: Record<string, LucideIcon> = {
    dsa: Code2,
    aws: Cloud,
    project: Layers3,
    college: GraduationCap,
    personal: Pin,
  };
  const Icon = icons[category] || BookOpen;
  return (
    <span className={"subject subject-" + category}>
      <Icon size={13} />
      {labelFor(category)}
    </span>
  );
}
export function Tick({
  done,
  onClick,
  label,
}: {
  done: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      className={"tick" + (done ? " done" : "")}
      aria-label={label}
      aria-pressed={done}
      onClick={onClick}
    >
      {done && <Check size={14} />}
    </button>
  );
}
