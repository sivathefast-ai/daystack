import type { BadgeColor } from "@/components/ui/badge";

export type ToolCategory =
  | "Finance"
  | "Health & Fitness"
  | "Productivity"
  | "Developer"
  | "Everyday";
export type ToolIconName =
  | "wallet"
  | "dumbbell"
  | "check-square"
  | "clock"
  | "calculator"
  | "note"
  | "sliders";

export interface UtilityTool {
  id: string;
  name: string;
  shortDescription: string;
  description: string;
  href: string;
  category: ToolCategory;
  status: "active" | "coming-soon";
  badgeColor: BadgeColor;
  iconName: ToolIconName;
  highlights: string[];
}

/**
 * Central registry of utility sub-apps hosted by the hub.
 * To add a new sub-app:
 *   1. Register its metadata here.
 *   2. Add its route under `src/app/tools/<slug>/page.tsx`.
 */
export const TOOLS_REGISTRY: UtilityTool[] = [
  {
    id: "expense-tracker",
    name: "Money Expense Tracker",
    shortDescription: "Log daily spending, track categories, and monitor monthly budgets.",
    description:
      "Track everyday expenses with category breakdowns, daily spending trends, budget tracking, CSV export, and persistent browser storage.",
    href: "/tools/expense-tracker",
    category: "Finance",
    status: "active",
    badgeColor: "success",
    iconName: "wallet",
    highlights: ["Add, edit & delete", "8 spending categories", "Monthly budget bar", "Local persistence"],
  },
  {
    id: "fitness-tracker",
    name: "Fitness & Workout Tracker",
    shortDescription: "Log workouts, track progressive overload, PRs, routines, and rest timers.",
    description:
      "Offline-first strength & cardio workout logger inspired by Hevy and Strong, with 60+ seeded exercises, live active sets, rest timer, plate calculator, and PR detection.",
    href: "/tools/fitness-tracker",
    category: "Health & Fitness",
    status: "active",
    badgeColor: "brand",
    iconName: "dumbbell",
    highlights: ["60+ exercises", "Live set logger", "Auto rest timer & PRs", "Plate & warm-up tools"],
  },
  {
    id: "todo-hobby-tracker",
    name: "To-Do & Hobby Tracker",
    shortDescription: "Manage daily tasks, subtasks & priorities alongside hobby streaks & mastery.",
    description:
      "Offline-first daily task manager and hobby skill tracker with Projects, My Day Top-3 MITs, subtasks, flexible streaks, XP mastery levels, and focus logging.",
    href: "/tools/todo-hobby-tracker",
    category: "Productivity",
    status: "active",
    badgeColor: "indigo",
    iconName: "check-square",
    highlights: ["Projects & subtasks", "My Day MITs", "Hobby streaks & XP", "Offline IndexedDB"],
  },
  {
    id: "notes-knowledge-base",
    name: "Notes & Knowledge Base",
    shortDescription: "Offline-first Markdown notes with folders, tags, keep-style cards & live preview.",
    description:
      "Fast everyday notes combined with Markdown editing, split live preview, folders, tags, auto-save, trash recovery, and offline IndexedDB storage.",
    href: "/tools/notes-knowledge-base",
    category: "Productivity",
    status: "active",
    badgeColor: "blue",
    iconName: "note",
    highlights: ["3-Pane & Card Grid", "Markdown split preview", "Folders, tags & trash", "Instant auto-save"],
  },
];

export const ACTIVE_TOOLS = TOOLS_REGISTRY.filter((tool) => tool.status === "active");
export const TOOL_CATEGORIES: ToolCategory[] = [
  "Finance",
  "Health & Fitness",
  "Productivity",
  "Developer",
  "Everyday",
];
