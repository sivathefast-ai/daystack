import type { BadgeColor } from "@/components/ui/badge";

export type TaskPriority = "p1" | "p2" | "p3" | "p4";
export type TaskStatus = "todo" | "in_progress" | "done";
export type TaskLayoutMode = "list" | "board" | "calendar";

export type RecurrenceKind =
  | "none"
  | "daily"
  | "weekdays"
  | "weekly"
  | "monthly"
  | "yearly"
  | "custom";

export interface RecurrenceRule {
  kind: RecurrenceKind;
  intervalDays?: number; // for custom
  daysOfWeek?: number[]; // 0-6 for weekly
}

export interface TaskSubtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface TaskProjectSection {
  id: string;
  title: string;
  order: number;
  collapsed?: boolean;
}

export type TrackerIconName =
  | "inbox"
  | "user"
  | "briefcase"
  | "folder"
  | "book"
  | "music"
  | "palette"
  | "camera"
  | "sprout"
  | "gamepad"
  | "code"
  | "sparkles"
  | "target"
  | "compass";

export interface TaskProject {
  id: string;
  name: string;
  color: BadgeColor;
  icon: TrackerIconName;
  isSystem?: boolean; // e.g., inbox
  sections: TaskProjectSection[];
  createdAt: string;
}

export interface TodoTask {
  id: string;
  title: string;
  notes?: string;
  projectId: string;
  sectionId?: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate?: string; // YYYY-MM-DD
  dueTime?: string; // HH:mm
  estimatedMinutes?: number;
  timeSpentMinutes: number;
  tags: string[];
  subtasks: TaskSubtask[];
  recurrence: RecurrenceRule;
  isMyDay: boolean;
  isTopPriority: boolean; // Top 3 MITs
  isUrgent?: boolean;
  isImportant?: boolean;
  createdAt: string;
  completedAt?: string;
}

export type HobbyCategory =
  | "Reading"
  | "Music"
  | "Creative"
  | "Learning"
  | "Crafts"
  | "Sports"
  | "Tech"
  | "Lifestyle";

export type HobbyTrackingMode = "time" | "quantity" | "habit";

export interface HobbyMilestoneCheckItem {
  id: string;
  title: string;
  completed: boolean;
}

export interface HobbyProjectMilestone {
  id: string;
  title: string;
  currentValue: number;
  targetValue: number;
  unitLabel: string;
  checklist: HobbyMilestoneCheckItem[];
  completed: boolean;
  createdAt: string;
}

export interface HobbyProfile {
  id: string;
  name: string;
  category: HobbyCategory;
  icon: TrackerIconName;
  color: BadgeColor;
  trackingMode: HobbyTrackingMode;
  unitLabel: string; // e.g., "mins", "pages", "sketches", "check-in"
  targetPerSession: number; // e.g., 30 mins or 20 pages
  weeklyFrequencyTarget: number; // e.g., 3x per week for flexible streak
  description?: string;
  milestones: HobbyProjectMilestone[];
  streakFreezesRemaining: number;
  skippedDates: string[]; // YYYY-MM-DD dates marked as Rest/Freeze
  createdAt: string;
}

export interface HobbySessionLog {
  id: string;
  hobbyId: string;
  milestoneId?: string;
  date: string; // YYYY-MM-DD
  durationMinutes: number;
  quantity?: number;
  moodRating: 1 | 2 | 3 | 4 | 5;
  reflection?: string;
  photoDataUrl?: string;
  source: "manual" | "timer";
  createdAt: string;
}

export interface FocusSessionRecord {
  id: string;
  mode: "pomodoro" | "stopwatch";
  targetType: "task" | "hobby" | "none";
  targetId?: string;
  durationMinutes: number;
  completedAt: string;
}

export interface TodoHobbyPreferences {
  defaultTaskLayout: TaskLayoutMode;
  pomodoroFocusMin: number;
  pomodoroShortBreakMin: number;
  pomodoroLongBreakMin: number;
  dailyFocusGoalMin: number;
  weekStartsOn: 0 | 1 | 6;
  soundEffects: boolean;
  showCompletedTasks: boolean;
  privacyMode: boolean;
}

export interface TodoHobbyStoreData {
  version: number;
  projects: TaskProject[];
  tasks: TodoTask[];
  hobbies: HobbyProfile[];
  hobbySessions: HobbySessionLog[];
  focusHistory: FocusSessionRecord[];
  preferences: TodoHobbyPreferences;
}

export type TodoHobbyNavSection =
  | "dashboard"
  | "tasks"
  | "hobbies"
  | "timer"
  | "calendar"
  | "analytics"
  | "settings";

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; shortLabel: string; badgeColor: BadgeColor; order: number }
> = {
  p1: { label: "P1 Urgent", shortLabel: "P1", badgeColor: "error", order: 1 },
  p2: { label: "P2 High", shortLabel: "P2", badgeColor: "warning", order: 2 },
  p3: { label: "P3 Medium", shortLabel: "P3", badgeColor: "blue", order: 3 },
  p4: { label: "P4 Low", shortLabel: "P4", badgeColor: "gray", order: 4 },
};

export const HOBBY_CATEGORIES: HobbyCategory[] = [
  "Reading",
  "Music",
  "Creative",
  "Learning",
  "Crafts",
  "Sports",
  "Tech",
  "Lifestyle",
];

export const TRACKING_MODE_META: Record<
  HobbyTrackingMode,
  { label: string; description: string }
> = {
  time: {
    label: "Time-Based",
    description: "Track minutes/hours practiced (e.g., 30 mins/session).",
  },
  quantity: {
    label: "Quantity / Count",
    description: "Track units completed (e.g., 20 pages, 2 sketches).",
  },
  habit: {
    label: "Habit Check-In",
    description: "Simple daily or weekly completion check-in.",
  },
};

export const DEFAULT_TODO_HOBBY_PREFERENCES: TodoHobbyPreferences = {
  defaultTaskLayout: "list",
  pomodoroFocusMin: 25,
  pomodoroShortBreakMin: 5,
  pomodoroLongBreakMin: 15,
  dailyFocusGoalMin: 60,
  weekStartsOn: 1,
  soundEffects: true,
  showCompletedTasks: false,
  privacyMode: false,
};

export interface MasteryLevelInfo {
  level: number;
  title: "Beginner" | "Novice" | "Intermediate" | "Skilled" | "Master";
  xp: number;
  nextLevelXp: number;
  progressPct: number;
}
