import type {
  Task,
  StickyNote,
  Habit,
  DSATopic,
  DSAProblem,
  CloudModule,
  Project,
  CalendarEvent,
} from "./types";
import { CATEGORY_LABELS } from "./types";
import {
  getDefaultCloudModules,
  getDefaultDSATopics,
  getDefaultProject,
} from "./store/seedData";

export type StudyTask = Task & {
  examId?: string;
  examTopic?: string;
  minutes?: number;
  completions?: Record<string, boolean>;
};
export type Theme =
  | "paper"
  | "forest"
  | "midnight"
  | "lagoon"
  | "iris"
  | "nebula"
  | "eclipse"
  | "crimson"
  | "arcade"
  | "sakura"
  | "custom";
import type { Session } from "./time";
import { dayKey, fromKey, shift } from "./time";
export * from "./time";
export type CustomPalette = {
  name: string;
  background: string;
  accent: string;
};
export type Settings = {
  theme: Theme;
  dailyGoal: number;
  wallpaper?: string;
  uploadedArt?: string;
  customPalette?: CustomPalette;
  savedPalettes?: CustomPalette[];
};
export type Account = { id: string; email: string };
export type Exam = {
  id: string;
  title: string;
  date: string;
  timeZone: string;
  topics: string[];
  dailyMinutes: number;
  blockMinutes: number;
};
export interface Desk {
  exams: Exam[];
  remote?: boolean; hosted?:boolean; deviceOnly?: boolean; accountsUnavailable?: boolean;
  account: Account | null;
  version: number;
  serverNow: number;
  settings: Settings;
  tasks: StudyTask[];
  stickyNotes: StickyNote[];
  habits: Habit[];
  sessions: Session[];
  dsaTopics: DSATopic[];
  dsaProblems: DSAProblem[];
  cloudModules: CloudModule[];
  projects: Project[];
  calendarEvents: CalendarEvent[];
}
export type Action = { type: string; [key: string]: unknown };
export type Change = (action: Action, message?: string) => Promise<boolean>;
export const categories = Object.entries(CATEGORY_LABELS);
export const uid = () => crypto.randomUUID();
export function occurs(t: StudyTask, day: string) {
  const start = t.dueDate || dayKey(new Date(t.createdAt));
  return (
    start === day ||
    (day >= start &&
      (t.recurring === "daily" ||
        (t.recurring === "weekly" &&
          fromKey(start).getDay() === fromKey(day).getDay())))
  );
}
export function checked(t: StudyTask, day: string) {
  return t.recurring && t.recurring !== "none"
    ? (t.completions?.[day] ?? (day === t.dueDate && t.completed))
    : t.completed;
}
export function taskMinutes(t: StudyTask) {
  if (t.minutes) return t.minutes;
  if (!t.startTime || !t.endTime) return 0;
  const minutes = (s: string) =>
    Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  return (minutes(t.endTime) - minutes(t.startTime) + 1440) % 1440;
}
export function timeLabel(time?: string) {
  if (!time) return "Any time";
  const [h, m] = time.split(":").map(Number);
  return (
    (h % 12 || 12) +
    ":" +
    String(m).padStart(2, "0") +
    " " +
    (h < 12 ? "AM" : "PM")
  );
}
export const labelFor = (category: string) =>
  CATEGORY_LABELS[category as keyof typeof CATEGORY_LABELS] || category;
export function beginnerData() {
  const today = dayKey(),
    createdAt = new Date().toISOString();
  const task = (
    title: string,
    category: string,
    startTime: string,
    minutes: number,
    days = 0,
  ) => ({
    id: uid(),
    title,
    category,
    startTime,
    minutes,
    dueDate: shift(today, days),
    priority: "medium",
    completed: false,
    recurring: "none",
    createdAt,
    order: 0,
  });
  return {
    tasks: [
      task("Practice arrays & strings", "dsa", "09:00", 45),
      task("Review cloud fundamentals", "aws", "11:00", 30),
      task("Sketch the project database", "project", "14:00", 50),
      task("Revise lecture notes", "college", "16:30", 25),
      task("Solve two binary search problems", "dsa", "10:00", 45, 1),
      task("Build the first project milestone", "project", "14:00", 60, 2),
    ],
    habits: [
      "Review yesterday’s notes",
      "Practice one problem",
      "Plan tomorrow",
    ].map((name) => ({ id: uid(), name, createdAt, completions: {} })),
    stickyNotes: [],
    dsaTopics: getDefaultDSATopics(),
    cloudModules: getDefaultCloudModules(),
    projects: [getDefaultProject()],
    settings: { theme: "paper", dailyGoal: 120 },
  };
}
const legacyKeys = {
  tasks: "tasks",
  dsaProblems: "dsa_problems",
  dsaTopics: "dsa_topics",
  cloudModules: "cloud_modules",
  projects: "projects",
  stickyNotes: "sticky_notes",
  habits: "habits",
  calendarEvents: "calendar_events",
  screenTime: "screen_time",
  collegeSubjects: "college_subjects",
  semesterRecords: "semester_records",
  settings: "settings",
  dailyLogs: "daily_logs",
};
export function legacyData() {
  const rows: Record<string, unknown> = {};
  for (const [key, name] of Object.entries(legacyKeys)) {
    const data = localStorage.getItem("dayzero_" + name);
    if (data !== null) rows[key] = JSON.parse(data);
  }
  return Object.keys(rows).length ? rows : null;
}
