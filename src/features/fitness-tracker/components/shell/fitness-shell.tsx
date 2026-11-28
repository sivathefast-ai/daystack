"use client";

import {
  Activity,
  BarChart3,
  CalendarDays,
  Dumbbell,
  Flame,
  LayoutDashboard,
  Play,
  Scale,
  Settings,
  Timer,
  Wrench,
} from "lucide-react";
import type { ReactNode } from "react";
import { Badge, Button, PageHeader } from "@/components/ui";
import { cn } from "@/lib/cn";
import type {
  ActiveWorkoutState,
  FitnessNavSection,
  WeightUnit,
} from "../../types/fitness";
import { computeWorkoutMetrics, formatVolume } from "../../utils/fitness";

interface FitnessShellProps {
  activeSection: FitnessNavSection;
  onSectionChange: (section: FitnessNavSection) => void;
  activeWorkout: ActiveWorkoutState | null;
  isWorkoutMinimized: boolean;
  elapsedSeconds: number;
  weightUnit: WeightUnit;
  completedSetsCount: number;
  totalVolume: number;
  exercisesCount: number;
  routinesCount: number;
  onResumeActiveWorkout: () => void;
  onQuickStartEmpty: () => void;
  children: ReactNode;
}

interface NavItemConfig {
  id: FitnessNavSection;
  label: string;
  icon: typeof LayoutDashboard;
  phaseBadge?: string;
}

const NAV_ITEMS: NavItemConfig[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "routines", label: "Routines & Split", icon: CalendarDays },
  { id: "exercises", label: "Exercises", icon: Dumbbell },
  { id: "recovery", label: "Muscle Recovery", icon: Activity },
  { id: "analytics", label: "Analytics & PRs", icon: BarChart3 },
  { id: "body", label: "Body & Recovery", icon: Scale },
  { id: "tools", label: "Timer & Cardio", icon: Wrench },
  { id: "settings", label: "Settings", icon: Settings },
];

function formatMiniClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function FitnessShell({
  activeSection,
  onSectionChange,
  activeWorkout,
  isWorkoutMinimized,
  elapsedSeconds,
  weightUnit,
  completedSetsCount,
  totalVolume,
  exercisesCount,
  routinesCount,
  onResumeActiveWorkout,
  onQuickStartEmpty,
  children,
}: FitnessShellProps) {
  return (
    <div className="flex flex-col gap-[var(--spacing-3xl)]">
      <PageHeader
        title="Fitness & Workout Tracker"
        description="Offline-first strength & conditioning logger with progressive overload history, PR tracking, and built-in gym tools."
        breadcrumbs={[
          { label: "Home Dashboard", href: "/" },
          { label: "Fitness & Workout Tracker" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-[var(--spacing-lg)]">
            <Badge size="sm" color="brand" dot>
              {exercisesCount} Exercises · {routinesCount} Routines
            </Badge>
            {activeWorkout ? (
              <Button
                size="md"
                hierarchy="primary"
                onClick={onResumeActiveWorkout}
                iconLeading={<Flame className="h-4 w-4" aria-hidden="true" />}
              >
                Resume Active Workout ({formatMiniClock(elapsedSeconds)})
              </Button>
            ) : (
              <Button
                size="md"
                hierarchy="primary"
                onClick={onQuickStartEmpty}
                iconLeading={<Play className="h-4 w-4" aria-hidden="true" />}
              >
                Start Empty Workout
              </Button>
            )}
          </div>
        }
      />

      {/* Sticky Resume Bar when an active workout is minimized */}
      {activeWorkout && isWorkoutMinimized && (
        <div className="flex flex-col justify-between gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)] px-[var(--spacing-2xl)] py-[var(--spacing-xl)] shadow-[var(--shadow-sm)] sm:flex-row sm:items-center">
          <div className="flex items-center gap-[var(--spacing-lg)]">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--bg-brand-solid)] text-[var(--text-white)]">
              <Timer className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
                <span className="type-text-sm-semibold text-[var(--utility-brand-700)]">
                  Workout In Progress: {activeWorkout.name}
                </span>
                <Badge size="sm" color="brand">
                  {formatMiniClock(elapsedSeconds)}
                </Badge>
              </div>
              <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                {completedSetsCount} set{completedSetsCount === 1 ? "" : "s"} completed ·{" "}
                {formatVolume(totalVolume, weightUnit)} total volume
              </span>
            </div>
          </div>
          <Button size="md" hierarchy="primary" onClick={onResumeActiveWorkout}>
            Return to Logger
          </Button>
        </div>
      )}

      {/* Sub-App Internal Navigation Tabs */}
      <nav
        aria-label="Fitness Tracker sections"
        className="flex flex-nowrap items-center gap-[var(--spacing-md)] overflow-x-auto no-scrollbar border-b border-[var(--border-secondary)] pb-[var(--spacing-lg)] sm:flex-wrap"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSectionChange(item.id)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center gap-[var(--spacing-md)] rounded-[var(--radius-md)] border px-[var(--spacing-lg)] py-[var(--spacing-md)] type-text-sm-semibold transition-colors cursor-pointer",
                active
                  ? "border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)] text-[var(--utility-brand-700)]"
                  : "border-transparent text-[var(--text-tertiary)] hover:bg-[var(--bg-primary_hover)] hover:text-[var(--text-secondary)]"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
              {item.phaseBadge && (
                <span
                  className={cn(
                    "rounded-[var(--radius-full)] border px-[var(--spacing-xs)] py-[1px] type-text-xs-regular",
                    active
                      ? "border-[var(--utility-brand-200)] text-[var(--utility-brand-700)]"
                      : "border-[var(--border-secondary)] text-[var(--text-quarterary)]"
                  )}
                >
                  {item.phaseBadge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div>{children}</div>
    </div>
  );
}

export { computeWorkoutMetrics };
