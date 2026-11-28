import type { Metadata } from "next";
import { Suspense } from "react";
import { ExpenseTrackerView } from "@/features/expense-tracker/components/expense-tracker-view";

export const metadata: Metadata = {
  title: "Personal Finance Tracker",
  description:
    "Offline-first personal finance tracker with multi-profile support, accounts, assets, transfers, and local IndexedDB storage.",
};

export default function ExpenseTrackerPage() {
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
      <ExpenseTrackerView />
    </Suspense>
  );
}
