import type { Metadata } from "next";
import { Suspense } from "react";
import { FitnessTrackerView } from "@/features/fitness-tracker/components/fitness-tracker-view";

export const metadata: Metadata = {
  title: "Fitness & Workout Tracker",
  description:
    "Offline-first strength and cardio workout tracker with 60+ exercises, routines, live workout logging, rest timer, barbell plate calculator, and PR detection.",
};

export default function FitnessTrackerPage() {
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
      <FitnessTrackerView />
    </Suspense>
  );
}
