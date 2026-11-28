import type { Metadata } from "next";
import { Suspense } from "react";
import { TodoHobbyTrackerView } from "@/features/todo-hobby-tracker/components/todo-hobby-tracker-view";

export const metadata: Metadata = {
  title: "To-Do & Hobby Tracker",
  description:
    "Offline-first daily task manager with projects, subtasks, My Day MITs, hobby profiles, streaks, XP mastery, and focus tracking.",
};

export default function TodoHobbyTrackerPage() {
  return (
    <Suspense
      fallback={
        <div className="grid gap-[var(--spacing-2xl)] sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((slot) => (
            <div
              key={slot}
              className="h-32 animate-pulse rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)]"
            />
          ))}
        </div>
      }
    >
      <TodoHobbyTrackerView />
    </Suspense>
  );
}
