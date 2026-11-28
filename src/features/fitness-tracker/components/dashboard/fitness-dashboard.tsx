"use client";

import {
  Award,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Dumbbell,
  Flame,
  History,
  Play,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import { useMemo } from "react";
import { Badge, Button, EmptyState, MetricCard } from "@/components/ui";
import { formatLocalDate } from "@/lib/format";
import {
  DAY_OF_WEEK_LABELS,
  type FitnessNavSection,
  type FitnessStoreData,
} from "../../types/fitness";
import {
  computeWeeklyStats,
  formatDurationVerbose,
  formatVolume,
  getPlannedRoutineForToday,
  PR_KIND_LABELS,
  toLocalDateKey,
} from "../../utils/fitness";

interface FitnessDashboardProps {
  data: FitnessStoreData;
  todayIso: string;
  isHydrated: boolean;
  onStartRoutine: (routineId: string) => void;
  onStartEmpty: () => void;
  onRepeatWorkout: (workoutId: string) => void;
  onLoadSamples: () => void;
  onNavigate: (section: FitnessNavSection) => void;
}

export function FitnessDashboard({
  data,
  todayIso,
  isHydrated,
  onStartRoutine,
  onStartEmpty,
  onRepeatWorkout,
  onLoadSamples,
  onNavigate,
}: FitnessDashboardProps) {
  const { workouts, routines, weeklySplit, exercises, preferences } = data;

  const exerciseMap = useMemo(
    () => new Map(exercises.map((e) => [e.id, e])),
    [exercises]
  );

  const weeklyStats = useMemo(
    () =>
      computeWeeklyStats(
        workouts,
        todayIso,
        preferences.weekStartsOn,
        preferences.weeklyWorkoutGoal
      ),
    [workouts, todayIso, preferences.weekStartsOn, preferences.weeklyWorkoutGoal]
  );

  const todayPlan = useMemo(
    () => getPlannedRoutineForToday(routines, weeklySplit, todayIso),
    [routines, weeklySplit, todayIso]
  );

  const goalPct = Math.min(
    100,
    Math.round(
      (weeklyStats.workoutsThisWeek /
        Math.max(1, preferences.weeklyWorkoutGoal)) *
        100
    )
  );

  const recentWorkouts = useMemo(
    () =>
      [...workouts]
        .sort((a, b) =>
          (b.completedAt ?? b.startedAt).localeCompare(a.completedAt ?? a.startedAt)
        )
        .slice(0, 4),
    [workouts]
  );

  const recentPrs = useMemo(() => {
    const allPrs = workouts.flatMap((w) => w.prsAchieved ?? []);
    return allPrs
      .sort((a, b) => b.achievedAt.localeCompare(a.achievedAt))
      .slice(0, 5);
  }, [workouts]);

  return (
    <div className="flex flex-col gap-[var(--spacing-3xl)]">
      {/* Top KPI Cards */}
      <section
        aria-label="Weekly fitness summary"
        className="grid gap-[var(--spacing-2xl)] sm:grid-cols-2 xl:grid-cols-4"
      >
        <MetricCard
          label="Active Weekly Streak"
          value={
            isHydrated
              ? `${weeklyStats.weeklyStreak} wk${
                  weeklyStats.weeklyStreak === 1 ? "" : "s"
                }`
              : "—"
          }
          supportingText="Consecutive active weeks"
          icon={<Flame className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Weekly Workout Goal"
          value={
            isHydrated
              ? `${weeklyStats.workoutsThisWeek} / ${preferences.weeklyWorkoutGoal}`
              : "—"
          }
          supportingText={`${goalPct}% of this week's target completed`}
          icon={<Target className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Weekly Volume Lifted"
          value={
            isHydrated
              ? formatVolume(weeklyStats.weeklyVolume, preferences.weightUnit)
              : "—"
          }
          supportingText={`${weeklyStats.weeklySets} working/logged sets this week`}
          icon={<Dumbbell className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Personal Records"
          value={
            isHydrated
              ? String(
                  workouts.reduce(
                    (sum, w) => sum + (w.prsAchieved?.length ?? 0),
                    0
                  )
                )
              : "—"
          }
          supportingText={`${workouts.length} total session${
            workouts.length === 1 ? "" : "s"
          } logged`}
          icon={<Trophy className="h-5 w-5" aria-hidden="true" />}
        />
      </section>

      {/* Today's Planned Workout + Weekly Goal Card */}
      <div className="grid gap-[var(--spacing-2xl)] lg:grid-cols-12">
        {/* Today's Planned Workout Spotlight */}
        <section className="flex flex-col justify-between gap-[var(--spacing-2xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)] lg:col-span-7">
          <div className="flex flex-col gap-[var(--spacing-lg)]">
            <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)]">
              <div className="flex items-center gap-[var(--spacing-md)]">
                <Badge size="md" color="brand" dot>
                  {DAY_OF_WEEK_LABELS[todayPlan.dayOfWeek].full} Plan
                </Badge>
                {todayPlan.routine && (
                  <Badge size="sm" color="gray">
                    {todayPlan.routine.folder}
                  </Badge>
                )}
              </div>
              <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                {formatLocalDate(todayIso)}
              </span>
            </div>

            {todayPlan.routine ? (
              <>
                <div className="flex flex-col gap-[var(--spacing-xs)]">
                  <h2 className="type-display-xs-semibold text-[var(--text-primary)]">
                    {todayPlan.routine.name}
                  </h2>
                  {todayPlan.routine.notes && (
                    <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                      {todayPlan.routine.notes}
                    </p>
                  )}
                </div>

                {/* Exercise Preview Pills */}
                <div className="flex flex-wrap gap-[var(--spacing-md)]">
                  {todayPlan.routine.exercises.map((re) => {
                    const ex = exerciseMap.get(re.exerciseId);
                    return (
                      <div
                        key={re.id}
                        className="inline-flex items-center gap-[var(--spacing-sm)] rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-lg)] py-[var(--spacing-xs)]"
                      >
                        <span className="type-text-xs-semibold text-[var(--text-primary)]">
                          {ex?.name ?? "Exercise"}
                        </span>
                        <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                          {re.sets.length} sets
                        </span>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="flex flex-col gap-[var(--spacing-xs)]">
                <h2 className="type-display-xs-semibold text-[var(--text-primary)]">
                  {todayPlan.splitLabel ?? "Scheduled Rest Day"}
                </h2>
                <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                  No routine scheduled for today in your split. Take recovery seriously or pick any routine below for a bonus session.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-[var(--spacing-lg)] border-t border-[var(--border-secondary)] pt-[var(--spacing-xl)]">
            {todayPlan.routine ? (
              <Button
                size="lg"
                hierarchy="primary"
                onClick={() => onStartRoutine(todayPlan.routine!.id)}
                iconLeading={<Play className="h-4 w-4" aria-hidden="true" />}
              >
                Start Today&apos;s Workout
              </Button>
            ) : (
              <Button
                size="lg"
                hierarchy="primary"
                onClick={onStartEmpty}
                iconLeading={<Play className="h-4 w-4" aria-hidden="true" />}
              >
                Start Quick Session
              </Button>
            )}
            <Button
              size="lg"
              hierarchy="secondary-gray"
              onClick={onStartEmpty}
              iconLeading={<Zap className="h-4 w-4" aria-hidden="true" />}
            >
              Empty Workout
            </Button>
          </div>
        </section>

        {/* Weekly Split & Goal Progress */}
        <section className="flex flex-col justify-between gap-[var(--spacing-2xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)] lg:col-span-5">
          <div className="flex flex-col gap-[var(--spacing-lg)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-[var(--spacing-md)]">
                <CalendarCheck
                  className="h-5 w-5 text-[var(--fg-brand-primary)]"
                  aria-hidden="true"
                />
                <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
                  Weekly Goal & Split
                </h2>
              </div>
              <Badge
                size="sm"
                color={
                  weeklyStats.workoutsThisWeek >= preferences.weeklyWorkoutGoal
                    ? "success"
                    : "brand"
                }
              >
                {weeklyStats.workoutsThisWeek} / {preferences.weeklyWorkoutGoal}{" "}
                done
              </Badge>
            </div>

            {/* Goal Progress Bar */}
            <div className="flex flex-col gap-[var(--spacing-sm)]">
              <div className="h-3 w-full overflow-hidden rounded-[var(--radius-full)] bg-[var(--bg-tertiary)]">
                <div
                  className="h-full rounded-[var(--radius-full)] bg-[var(--bg-brand-solid)] transition-all duration-300"
                  style={{ width: `${goalPct}%` }}
                />
              </div>
              <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                {weeklyStats.workoutsThisWeek >= preferences.weeklyWorkoutGoal
                  ? "Weekly target hit! Keep the momentum going."
                  : `${Math.max(
                      0,
                      preferences.weeklyWorkoutGoal - weeklyStats.workoutsThisWeek
                    )} more session(s) to hit your weekly target.`}
              </p>
            </div>

            {/* 7-Day Split Overview */}
            <div className="grid grid-cols-7 gap-[var(--spacing-xs)] pt-[var(--spacing-xs)]">
              {[1, 2, 3, 4, 5, 6, 0].map((dow) => {
                const slot = weeklySplit.find((s) => s.day === dow);
                const r = slot?.routineId
                  ? routines.find((rt) => rt.id === slot.routineId)
                  : null;
                const isToday = dow === todayPlan.dayOfWeek;
                return (
                  <div
                    key={dow}
                    className={`flex flex-col items-center gap-[var(--spacing-xxs)] rounded-[var(--radius-md)] border px-[var(--spacing-xs)] py-[var(--spacing-md)] text-center ${
                      isToday
                        ? "border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)]"
                        : "border-[var(--border-secondary)] bg-[var(--bg-secondary)]"
                    }`}
                  >
                    <span
                      className={`type-text-xs-semibold ${
                        isToday
                          ? "text-[var(--utility-brand-700)]"
                          : "text-[var(--text-secondary)]"
                      }`}
                    >
                      {DAY_OF_WEEK_LABELS[dow as 0 | 1 | 2 | 3 | 4 | 5 | 6].short}
                    </span>
                    <span className="line-clamp-1 type-text-xs-regular text-[var(--text-tertiary)]">
                      {r ? r.name.split(" ")[0] : "Rest"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[var(--border-secondary)] pt-[var(--spacing-xl)]">
            <span className="type-text-xs-regular text-[var(--text-tertiary)]">
              Seeded with Push / Pull / Legs
            </span>
            <Button
              size="sm"
              hierarchy="link-color"
              onClick={() => onNavigate("routines")}
            >
              Edit Split
            </Button>
          </div>
        </section>
      </div>

      {/* Quick Start Routines Grid */}
      <section className="flex flex-col gap-[var(--spacing-xl)]">
        <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-lg)]">
          <div>
            <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
              Quick Start Routines
            </h2>
            <p className="type-text-sm-regular text-[var(--text-tertiary)]">
              Launch any saved template directly into the Live Active Workout Logger.
            </p>
          </div>
          {workouts.length === 0 && (
            <Button
              size="md"
              hierarchy="secondary-gray"
              onClick={onLoadSamples}
              iconLeading={<Sparkles className="h-4 w-4" aria-hidden="true" />}
            >
              Load Sample Workout History
            </Button>
          )}
        </div>

        <div className="grid gap-[var(--spacing-2xl)] md:grid-cols-2 xl:grid-cols-3">
          {routines.map((routine) => {
            const totalSets = routine.exercises.reduce(
              (sum, e) => sum + e.sets.length,
              0
            );
            return (
              <div
                key={routine.id}
                className="flex flex-col justify-between gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)] transition-shadow hover:shadow-[var(--shadow-md)]"
              >
                <div className="flex flex-col gap-[var(--spacing-md)]">
                  <div className="flex items-start justify-between gap-[var(--spacing-md)]">
                    <div className="flex flex-col gap-[var(--spacing-xxs)]">
                      <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                        {routine.folder}
                      </span>
                      <h3 className="type-text-md-semibold text-[var(--text-primary)]">
                        {routine.name}
                      </h3>
                    </div>
                    <Badge size="sm" color={routine.color}>
                      {routine.exercises.length} ex · {totalSets} sets
                    </Badge>
                  </div>

                  <p className="line-clamp-2 type-text-sm-regular text-[var(--text-tertiary)]">
                    {routine.exercises
                      .map((e) => exerciseMap.get(e.exerciseId)?.name ?? "Exercise")
                      .join(" · ")}
                  </p>
                </div>

                <Button
                  size="md"
                  hierarchy="secondary-color"
                  onClick={() => onStartRoutine(routine.id)}
                  iconLeading={<Play className="h-4 w-4" aria-hidden="true" />}
                >
                  Start Routine
                </Button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Workouts & Recent PRs */}
      <div className="grid gap-[var(--spacing-2xl)] lg:grid-cols-12">
        {/* Recent Workouts */}
        <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)] lg:col-span-7">
          <div className="flex items-center justify-between gap-[var(--spacing-lg)]">
            <div className="flex items-center gap-[var(--spacing-md)]">
              <History
                className="h-5 w-5 text-[var(--fg-brand-primary)]"
                aria-hidden="true"
              />
              <div>
                <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
                  Recent Workouts
                </h2>
                <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                  Your latest completed training sessions.
                </p>
              </div>
            </div>
          </div>

          {recentWorkouts.length === 0 ? (
            <EmptyState
              icon={<Dumbbell className="h-6 w-6" aria-hidden="true" />}
              title="No completed workouts yet"
              description="Start a routine above or load 3 sample Push/Pull/Legs sessions to see Progressive Overload references immediately."
              actions={
                <div className="flex flex-wrap items-center justify-center gap-[var(--spacing-lg)]">
                  <Button
                    size="md"
                    hierarchy="secondary-gray"
                    onClick={onLoadSamples}
                    iconLeading={<Sparkles className="h-4 w-4" aria-hidden="true" />}
                  >
                    Load Sample History
                  </Button>
                  <Button
                    size="md"
                    hierarchy="primary"
                    onClick={() =>
                      todayPlan.routine
                        ? onStartRoutine(todayPlan.routine.id)
                        : onStartEmpty()
                    }
                    iconLeading={<Play className="h-4 w-4" aria-hidden="true" />}
                  >
                    Start Workout
                  </Button>
                </div>
              }
            />
          ) : (
            <div className="flex flex-col divide-y divide-[var(--border-secondary)]">
              {recentWorkouts.map((wo) => {
                const dateKey = toLocalDateKey(wo.completedAt ?? wo.startedAt);
                return (
                  <div
                    key={wo.id}
                    className="flex flex-col justify-between gap-[var(--spacing-lg)] py-[var(--spacing-xl)] first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                  >
                    <div className="flex flex-col gap-[var(--spacing-xs)]">
                      <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
                        <span className="type-text-md-semibold text-[var(--text-primary)]">
                          {wo.name}
                        </span>
                        {wo.prsAchieved.length > 0 && (
                          <Badge size="sm" color="warning">
                            {wo.prsAchieved.length} PR
                            {wo.prsAchieved.length === 1 ? "" : "s"}
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-[var(--spacing-xl)] type-text-xs-regular text-[var(--text-tertiary)]">
                        <span>{formatLocalDate(dateKey)}</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatDurationVerbose(wo.durationSec)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {wo.completedSetsCount} sets
                        </span>
                        <span>
                          {formatVolume(wo.totalVolume, preferences.weightUnit)}
                        </span>
                      </div>
                    </div>

                    <Button
                      size="sm"
                      hierarchy="secondary-gray"
                      onClick={() => onRepeatWorkout(wo.id)}
                    >
                      Repeat
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Personal Records */}
        <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)] lg:col-span-5">
          <div className="flex items-center justify-between gap-[var(--spacing-md)]">
            <div className="flex items-center gap-[var(--spacing-md)]">
              <Award
                className="h-5 w-5 text-[var(--fg-brand-primary)]"
                aria-hidden="true"
              />
              <div>
                <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
                  Recent PRs
                </h2>
                <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                  Automatically detected milestones.
                </p>
              </div>
            </div>
          </div>

          {recentPrs.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-[var(--radius-lg)] border border-dashed border-[var(--border-secondary)] p-[var(--spacing-3xl)] text-center">
              <Trophy
                className="mb-[var(--spacing-md)] h-7 w-7 text-[var(--fg-quarterary)]"
                aria-hidden="true"
              />
              <p className="type-text-sm-semibold text-[var(--text-secondary)]">
                No PRs recorded yet
              </p>
              <p className="mt-[var(--spacing-xxs)] type-text-xs-regular text-[var(--text-tertiary)]">
                Log your first strength or cardio workout to unlock PR badges.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-[var(--spacing-lg)]">
              {recentPrs.map((pr) => (
                <div
                  key={pr.id}
                  className="flex items-center justify-between gap-[var(--spacing-md)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-xl)] py-[var(--spacing-lg)]"
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate type-text-sm-semibold text-[var(--text-primary)]">
                      {pr.exerciseName}
                    </span>
                    <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                      {PR_KIND_LABELS[pr.kind]} ·{" "}
                      {formatLocalDate(toLocalDateKey(pr.achievedAt))}
                    </span>
                  </div>
                  <Badge size="md" color="warning">
                    {pr.value} {pr.unitLabel}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
