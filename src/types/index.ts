export interface Task {
  id: string;
  title: string;
  description?: string;
  category: TaskCategory;
  priority: "high" | "medium" | "low";
  startTime?: string;
  endTime?: string;
  dueDate?: string;
  completed: boolean;
  completedAt?: string;
  recurring?: "daily" | "weekly" | "none";
  createdAt: string;
  order: number;
}

export type TaskCategory =
  | "routine"
  | "dsa"
  | "aws"
  | "project"
  | "college"
  | "exercise"
  | "social"
  | "personal"
  | "other";

export const CATEGORY_COLORS: Record<TaskCategory, string> = {
  routine: "#60a5fa",
  dsa: "#7c5cfc",
  aws: "#f59e0b",
  project: "#34d399",
  college: "#f87171",
  exercise: "#fb923c",
  social: "#ec4899",
  personal: "#8b5cf6",
  other: "#6b7280",
};

export const CATEGORY_LABELS: Record<TaskCategory, string> = {
  routine: "Routine",
  dsa: "DSA",
  aws: "AWS / Cloud",
  project: "Project",
  college: "College",
  exercise: "Exercise",
  social: "Social",
  personal: "Personal",
  other: "Other",
};

export interface DSAProblem {
  id: string;
  name: string;
  url?: string;
  topic: string;
  difficulty: "easy" | "medium" | "hard";
  platform: "leetcode" | "gfg" | "other";
  dateSolved: string;
  notes?: string;
  approach?: string;
  timeComplexity?: string;
  spaceComplexity?: string;
  completed: boolean;
}

export interface DSATopic {
  id: string;
  name: string;
  totalProblems: number;
  solvedProblems: number;
  weekday?: string;
}

export interface CloudModule {
  id: string;
  week: number;
  title: string;
  completed: boolean;
  notes?: string;
  resourceLinks: string[];
  labCompleted: boolean;
  timeSpent: number;
  difficulty: "beginner" | "intermediate" | "advanced";
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  techStack: string[];
  milestones: ProjectMilestone[];
  createdAt: string;
}

export interface ProjectMilestone {
  id: string;
  title: string;
  completed: boolean;
  deadline?: string;
  notes?: string;
  progress: number;
}

export interface StickyNote {
  id: string;
  title: string;
  content: string;
  color: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Habit {
  id: string;
  name: string;
  completions: Record<string, boolean>; // date string -> completed
  createdAt: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  startTime?: string;
  endTime?: string;
  category: TaskCategory;
  description?: string;
  color?: string;
}

export interface ScreenTimeEntry {
  date: string;
  minutes: number;
}

export interface CollegeSubject {
  id: string;
  name: string;
  semester: number;
  internalMarks?: number;
  externalMarks?: number;
  totalMarks?: number;
  attendance?: number;
  assignments: CollegeAssignment[];
}

export interface CollegeAssignment {
  id: string;
  title: string;
  dueDate: string;
  completed: boolean;
  marks?: number;
  totalMarks?: number;
}

export interface SemesterRecord {
  semester: number;
  sgpa: number;
  subjects: string[];
}

export interface AppSettings {
  theme: "dark" | "light";
  wakeUpTime: string;
  sleepTime: string;
  instagramDailyLimit: number;
  notificationsEnabled: boolean;
}

export interface DailyLog {
  date: string;
  tasksCompleted: number;
  totalTasks: number;
  dsaSolved: number;
  awsHours: number;
  projectHours: number;
  exerciseDone: boolean;
  instagramMinutes: number;
  habitsCompleted: number;
  totalHabits: number;
}
