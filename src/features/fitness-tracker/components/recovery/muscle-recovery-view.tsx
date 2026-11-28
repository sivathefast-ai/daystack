"use client";

import {
  Activity,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  Flame,
  Sparkles,
  Timer,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Badge,
  Button,
  EmptyState,
  MetricCard,
  Modal,
  Tabs,
} from "@/components/ui";
import type { BadgeColor } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { formatLocalDate } from "@/lib/format";
import type {
  Exercise,
  FitnessPreferences,
  MuscleGroup,
  WorkoutSession,
} from "../../types/fitness";
import { formatDurationVerbose, formatVolume } from "../../utils/fitness";
import {
  ANATOMICAL_MUSCLES,
  BASE_RECOVERY_HOURS,
  buildRecoveryTimelineEvents,
  computeAllMuscleRecoveryStates,
  formatExactTimestamp,
  formatHoursMinutes,
  type MuscleRecoveryState,
  type RecoveryStatus,
  type RecoveryTimelineEvent,
} from "../../utils/recovery";
import { MiniMusclePreview, MuscleBodyDiagram } from "./muscle-body-diagram";

interface MuscleRecoveryViewProps {
  workouts: WorkoutSession[];
  exercises: Exercise[];
  preferences: FitnessPreferences;
  todayIso: string;
  onStartQuickWorkout: () => void;
  onLoadSampleWorkouts: () => void;
}

const STATUS_META: Record<
  RecoveryStatus,
  {
    label: string;
    badgeColor: BadgeColor;
    barClass: string;
    dotClass: string;
  }
> = {
  fatigued: {
    label: "Fatigued",
    badgeColor: "error",
    barClass: "bg-[var(--utility-error-500)]",
    dotClass: "bg-[var(--utility-error-500)]",
  },
  recovering: {
    label: "Recovering",
    badgeColor: "warning",
    barClass: "bg-[var(--utility-warning-500)]",
    dotClass: "bg-[var(--utility-warning-500)]",
  },
  ready_soon: {
    label: "Nearly Ready",
    badgeColor: "blue",
    barClass: "bg-[var(--utility-blue-500)]",
    dotClass: "bg-[var(--utility-blue-500)]",
  },
  ready: {
    label: "Fully Recovered",
    badgeColor: "success",
    barClass: "bg-[var(--utility-success-500)]",
    dotClass: "bg-[var(--utility-success-500)]",
  },
  fresh: {
    label: "Fresh / Ready",
    badgeColor: "gray",
    barClass: "bg-[var(--utility-success-500)]",
    dotClass: "bg-[var(--bg-tertiary)] border border-[var(--border-primary)]",
  },
};

function getIsoDateOffset(baseIso: string, offsetDays: number): string {
  const [y, m, d] = baseIso.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + offsetDays);
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function getMondayStart(baseIso: string): string {
  const [y, m, d] = baseIso.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const diff = (dt.getDay() - 1 + 7) % 7;
  dt.setDate(dt.getDate() - diff);
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function MuscleRecoveryView({
  workouts,
  exercises,
  preferences,
  todayIso,
  onStartQuickWorkout,
  onLoadSampleWorkouts,
}: MuscleRecoveryViewProps) {
  const [subTab, setSubTab] = useState<"diagram" | "timeline">("diagram");
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | null>(
    null
  );
  const [modalMuscle, setModalMuscle] = useState<MuscleGroup | null>(null);
  const [selectedEvent, setSelectedEvent] =
    useState<RecoveryTimelineEvent | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);

  // Live clock ticking asynchronously inside timers (safe for SSR & React 19 lint)
  const [nowMs, setNowMs] = useState<number | null>(null);
  useEffect(() => {
    const immediate = window.setTimeout(() => setNowMs(Date.now()), 0);
    const interval = window.setInterval(() => setNowMs(Date.now()), 15000);
    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(interval);
    };
  }, []);

  const effectiveNowMs = useMemo(() => {
    if (nowMs !== null) return nowMs;
    const [y, m, d] = todayIso.split("-").map(Number);
    return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0).getTime();
  }, [nowMs, todayIso]);

  const exerciseMap = useMemo(
    () => new Map(exercises.map((e) => [e.id, e])),
    [exercises]
  );

  const recoveryMap = useMemo(
    () => computeAllMuscleRecoveryStates(workouts, exerciseMap, effectiveNowMs),
    [workouts, exerciseMap, effectiveNowMs]
  );

  const timelineEvents = useMemo(
    () => buildRecoveryTimelineEvents(workouts, exerciseMap, effectiveNowMs),
    [workouts, exerciseMap, effectiveNowMs]
  );

  // Summary KPIs
  const summaryStats = useMemo(() => {
    const states = ANATOMICAL_MUSCLES.map((m) => recoveryMap[m]);
    const fatiguedCount = states.filter((s) => s.status === "fatigued").length;
    const recoveringCount = states.filter(
      (s) => s.status === "recovering" || s.status === "ready_soon"
    ).length;
    const readyCount = states.filter(
      (s) => s.status === "ready" || s.status === "fresh"
    ).length;
    const avgPct = Math.round(
      states.reduce((sum, s) => sum + s.recoveryPct, 0) / states.length
    );
    return { fatiguedCount, recoveringCount, readyCount, avgPct };
  }, [recoveryMap]);

  // Sorted list: active/fatigued/recovering muscles first, then recently recovered, then fresh
  const sortedMuscles = useMemo(() => {
    return ANATOMICAL_MUSCLES.map((m) => recoveryMap[m]).sort((a, b) => {
      if (a.recoveryPct !== b.recoveryPct) return a.recoveryPct - b.recoveryPct;
      if (a.lastTrainedAt && !b.lastTrainedAt) return -1;
      if (!a.lastTrainedAt && b.lastTrainedAt) return 1;
      return a.muscle.localeCompare(b.muscle);
    });
  }, [recoveryMap]);

  // 7-day calendar timeline window
  const windowDays = useMemo(() => {
    const mondayIso = getMondayStart(todayIso);
    const startIso = getIsoDateOffset(mondayIso, weekOffset * 7);
    return Array.from({ length: 7 }).map((_, idx) => {
      const iso = getIsoDateOffset(startIso, idx);
      const [y, m, d] = iso.split("-").map(Number);
      const startMs = new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0).getTime();
      const endMs = startMs + 24 * 60 * 60 * 1000;
      const dt = new Date(startMs);
      return {
        iso,
        shortDay: dt.toLocaleDateString("en-US", { weekday: "short" }),
        dateNum: dt.getDate(),
        monthShort: dt.toLocaleDateString("en-US", { month: "short" }),
        startMs,
        endMs,
      };
    });
  }, [todayIso, weekOffset]);

  const windowStartMs = windowDays[0].startMs;
  const windowEndMs = windowDays[6].endMs;

  const visibleTimelineEvents = useMemo(
    () =>
      timelineEvents.filter(
        (ev) => ev.maxReadyAtMs >= windowStartMs && ev.completedAtMs <= windowEndMs
      ),
    [timelineEvents, windowStartMs, windowEndMs]
  );

  const inspectedMuscleState: MuscleRecoveryState | null = modalMuscle
    ? recoveryMap[modalMuscle]
    : selectedMuscle
    ? recoveryMap[selectedMuscle]
    : sortedMuscles.find((m) => m.lastTrainedAt !== null) ?? sortedMuscles[0];

  const handleDiagramMuscleClick = (muscle: MuscleGroup) => {
    setSelectedMuscle(muscle);
    setModalMuscle(muscle);
  };

  return (
    <div className="flex flex-col gap-[var(--spacing-2xl)]">
      {/* Header */}
      <div className="flex flex-col justify-between gap-[var(--spacing-lg)] sm:flex-row sm:items-center">
        <div>
          <h2 className="type-display-xs-semibold text-[var(--text-primary)]">
            Visual Muscle Recovery Tracker
          </h2>
          <p className="type-text-sm-regular text-[var(--text-tertiary)]">
            Real-time anatomical readiness calculated from workout completion timestamps, sets, and intensity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
          {workouts.length === 0 && (
            <Button
              size="md"
              hierarchy="secondary-gray"
              onClick={onLoadSampleWorkouts}
              iconLeading={<Sparkles className="h-4 w-4" aria-hidden="true" />}
            >
              Load Sample Workouts
            </Button>
          )}
          <Button
            size="md"
            hierarchy="primary"
            onClick={onStartQuickWorkout}
            iconLeading={<Dumbbell className="h-4 w-4" aria-hidden="true" />}
          >
            Start Workout
          </Button>
        </div>
      </div>

      {/* Live Summary KPI Strip */}
      <section
        aria-label="Live muscle readiness metrics"
        className="grid gap-[var(--spacing-xl)] sm:grid-cols-2 xl:grid-cols-4"
      >
        <MetricCard
          label="Overall Readiness"
          value={`${summaryStats.avgPct}%`}
          supportingText="Across all 12 anatomical groups"
          icon={<Activity className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Ready to Train"
          value={String(summaryStats.readyCount)}
          supportingText="100% recovered or fresh muscles"
          icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Recovering"
          value={String(summaryStats.recoveringCount)}
          supportingText="45–99% recovered right now"
          icon={<Timer className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Fatigued / Sore"
          value={String(summaryStats.fatiguedCount)}
          supportingText="Under 45% recovered — prioritize rest"
          icon={<Flame className="h-5 w-5" aria-hidden="true" />}
        />
      </section>

      {/* Sub-Tabs */}
      <Tabs
        value={subTab}
        onChange={setSubTab}
        items={[
          {
            id: "diagram",
            label: "Interactive Body Map & Readiness",
            icon: <Activity className="h-4 w-4" aria-hidden="true" />,
          },
          {
            id: "timeline",
            label: `Calendar & Recovery Timeline (${timelineEvents.length})`,
            icon: <CalendarRange className="h-4 w-4" aria-hidden="true" />,
          },
        ]}
      />

      {subTab === "diagram" ? (
        <div className="flex flex-col gap-[var(--spacing-2xl)]">
          <div className="grid gap-[var(--spacing-2xl)] lg:grid-cols-12">
            {/* Interactive Front & Back Body Map Card */}
            <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)] lg:col-span-7">
              <div className="flex flex-col justify-between gap-[var(--spacing-md)] sm:flex-row sm:items-center">
                <div>
                  <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
                    Front &amp; Back Muscle Map
                  </h3>
                  <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                    Click any muscle region to inspect recovery progress, exercises logged, and ready time.
                  </p>
                </div>
              </div>

              {/* Status Legend */}
              <div className="flex flex-wrap items-center gap-[var(--spacing-lg)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-xl)] py-[var(--spacing-md)]">
                {(
                  ["fatigued", "recovering", "ready_soon", "ready", "fresh"] as RecoveryStatus[]
                ).map((st) => (
                  <span
                    key={st}
                    className="inline-flex items-center gap-[var(--spacing-xs)] type-text-xs-medium text-[var(--text-secondary)]"
                  >
                    <span
                      className={cn("h-3 w-3 rounded-full", STATUS_META[st].dotClass)}
                    />
                    {STATUS_META[st].label}
                  </span>
                ))}
              </div>

              {/* Front + Back SVG Side-by-Side */}
              <div className="grid gap-[var(--spacing-2xl)] sm:grid-cols-2">
                <div className="flex flex-col items-center gap-[var(--spacing-md)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-xl)]">
                  <Badge size="sm" color="gray">
                    Anterior (Front)
                  </Badge>
                  <MuscleBodyDiagram
                    view="front"
                    recoveryMap={recoveryMap}
                    selectedMuscle={selectedMuscle ?? inspectedMuscleState?.muscle}
                    onSelectMuscle={handleDiagramMuscleClick}
                  />
                </div>
                <div className="flex flex-col items-center gap-[var(--spacing-md)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-xl)]">
                  <Badge size="sm" color="gray">
                    Posterior (Back)
                  </Badge>
                  <MuscleBodyDiagram
                    view="back"
                    recoveryMap={recoveryMap}
                    selectedMuscle={selectedMuscle ?? inspectedMuscleState?.muscle}
                    onSelectMuscle={handleDiagramMuscleClick}
                  />
                </div>
              </div>
            </section>

            {/* Right Panel: Selected Muscle Inspector + Live Muscle Breakdown */}
            <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)] lg:col-span-5">
              {inspectedMuscleState && (
                <div className="flex flex-col gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-xl)]">
                  <div className="flex items-start justify-between gap-[var(--spacing-md)]">
                    <div>
                      <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                        Selected Muscle Inspector
                      </span>
                      <h3 className="type-display-xs-semibold text-[var(--text-primary)]">
                        {inspectedMuscleState.muscle}
                      </h3>
                    </div>
                    <Badge
                      size="md"
                      color={STATUS_META[inspectedMuscleState.status].badgeColor}
                    >
                      {inspectedMuscleState.recoveryPct}% ·{" "}
                      {STATUS_META[inspectedMuscleState.status].label}
                    </Badge>
                  </div>

                  {/* Progress Bar */}
                  <div className="h-3 w-full overflow-hidden rounded-[var(--radius-full)] bg-[var(--bg-tertiary)]">
                    <div
                      className={cn(
                        "h-full rounded-[var(--radius-full)] transition-all duration-500",
                        STATUS_META[inspectedMuscleState.status].barClass
                      )}
                      style={{ width: `${inspectedMuscleState.recoveryPct}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-[var(--spacing-sm)]">
                    <div className="rounded-[var(--radius-md)] bg-[var(--bg-primary)] p-[var(--spacing-md)]">
                      <span className="block type-text-xs-regular text-[var(--text-tertiary)]">
                        Est. Recovery
                      </span>
                      <span className="type-text-sm-semibold text-[var(--text-primary)]">
                        ~{inspectedMuscleState.totalWindowHours}h
                      </span>
                      <span className="block type-text-xs-regular text-[var(--text-quarterary)]">
                        {formatHoursMinutes(
                          inspectedMuscleState.totalWindowHours * 3600000
                        )}
                      </span>
                    </div>
                    <div className="rounded-[var(--radius-md)] bg-[var(--bg-primary)] p-[var(--spacing-md)]">
                      <span className="block type-text-xs-regular text-[var(--text-tertiary)]">
                        Time Elapsed
                      </span>
                      <span className="type-text-sm-semibold text-[var(--text-primary)]">
                        {inspectedMuscleState.lastTrainedAt
                          ? formatHoursMinutes(inspectedMuscleState.elapsedMs)
                          : "Fresh"}
                      </span>
                    </div>
                    <div className="rounded-[var(--radius-md)] bg-[var(--bg-primary)] p-[var(--spacing-md)]">
                      <span className="block type-text-xs-regular text-[var(--text-tertiary)]">
                        Remaining
                      </span>
                      <span className="type-text-sm-semibold text-[var(--text-primary)]">
                        {inspectedMuscleState.remainingMs > 0
                          ? formatHoursMinutes(inspectedMuscleState.remainingMs)
                          : "Ready now"}
                      </span>
                    </div>
                  </div>

                  {inspectedMuscleState.readyAt && (
                    <div className="flex items-center justify-between gap-[var(--spacing-md)] type-text-xs-medium text-[var(--text-secondary)]">
                      <span>Ready to train again:</span>
                      <span className="font-semibold text-[var(--text-primary)]">
                        {inspectedMuscleState.remainingMs > 0
                          ? formatExactTimestamp(inspectedMuscleState.readyAt)
                          : `Recovered (${formatExactTimestamp(
                              inspectedMuscleState.readyAt
                            )})`}
                      </span>
                    </div>
                  )}

                  {inspectedMuscleState.contributions.length > 0 && (
                    <Button
                      size="sm"
                      hierarchy="secondary-color"
                      onClick={() => setModalMuscle(inspectedMuscleState.muscle)}
                    >
                      View Exercises &amp; Volume Breakdown (
                      {inspectedMuscleState.contributions.length})
                    </Button>
                  )}
                </div>
              )}

              {/* All 12 Muscle Readiness List */}
              <div className="flex flex-col gap-[var(--spacing-md)]">
                <h4 className="type-text-sm-semibold text-[var(--text-secondary)]">
                  Live Muscle Group Breakdown
                </h4>
                <div className="flex max-h-[380px] flex-col gap-[var(--spacing-sm)] overflow-y-auto pr-[var(--spacing-xs)]">
                  {sortedMuscles.map((item) => {
                    const meta = STATUS_META[item.status];
                    const isFocused =
                      (selectedMuscle ?? inspectedMuscleState?.muscle) ===
                      item.muscle;
                    return (
                      <button
                        key={item.muscle}
                        type="button"
                        onClick={() => handleDiagramMuscleClick(item.muscle)}
                        className={cn(
                          "flex flex-col gap-[var(--spacing-xs)] rounded-[var(--radius-lg)] border p-[var(--spacing-lg)] text-left transition-colors cursor-pointer",
                          isFocused
                            ? "border-[var(--border-brand)] bg-[var(--utility-brand-50)]/40"
                            : "border-[var(--border-secondary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-primary_hover)]"
                        )}
                      >
                        <div className="flex items-center justify-between gap-[var(--spacing-md)]">
                          <div className="flex flex-wrap items-center gap-[var(--spacing-sm)]">
                            <span className="type-text-sm-semibold text-[var(--text-primary)]">
                              {item.muscle}
                            </span>
                            <Badge size="sm" color={meta.badgeColor}>
                              {item.recoveryPct}%
                            </Badge>
                            <span className="type-text-xs-regular text-[var(--text-quarterary)]">
                              ~{item.totalWindowHours}h full
                            </span>
                          </div>
                          <span className="shrink-0 type-text-xs-medium text-[var(--text-tertiary)]">
                            {item.remainingMs > 0
                              ? `${formatHoursMinutes(item.remainingMs)} left`
                              : item.lastTrainedAt
                              ? `Elapsed ${formatHoursMinutes(item.elapsedMs)}`
                              : `Base ${BASE_RECOVERY_HOURS[item.muscle]}h · Ready`}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-[var(--radius-full)] bg-[var(--bg-tertiary)]">
                          <div
                            className={cn(
                              "h-full rounded-[var(--radius-full)] transition-all duration-300",
                              meta.barClass
                            )}
                            style={{ width: `${item.recoveryPct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        </div>
      ) : (
        /* SUB-TAB 2: CALENDAR & RECOVERY EVENT TIMELINE VIEW */
        <div className="flex flex-col gap-[var(--spacing-2xl)]">
          {/* Week Navigation Bar */}
          <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]">
            <div className="flex flex-col justify-between gap-[var(--spacing-md)] sm:flex-row sm:items-center">
              <div>
                <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
                  Recovery Window Calendar Timeline
                </h3>
                <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                  Each bar spans from workout completion across days until 100% recovery. Click any event for details.
                </p>
              </div>
              <div className="flex items-center gap-[var(--spacing-sm)]">
                <Button
                  size="sm"
                  hierarchy="secondary-gray"
                  onClick={() => setWeekOffset((w) => w - 1)}
                  aria-label="Previous week"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button
                  size="sm"
                  hierarchy="secondary-gray"
                  onClick={() => setWeekOffset(0)}
                >
                  This Week
                </Button>
                <Button
                  size="sm"
                  hierarchy="secondary-gray"
                  onClick={() => setWeekOffset((w) => w + 1)}
                  aria-label="Next week"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>

            {/* 7-Day Calendar Grid Header */}
            <div className="grid grid-cols-7 gap-[var(--spacing-xs)] border-b border-[var(--border-secondary)] pb-[var(--spacing-md)]">
              {windowDays.map((day) => {
                const isToday = day.iso === todayIso;
                return (
                  <div
                    key={day.iso}
                    className={cn(
                      "flex flex-col items-center rounded-[var(--radius-md)] py-[var(--spacing-sm)] text-center",
                      isToday
                        ? "border border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)]"
                        : "bg-[var(--bg-secondary)]"
                    )}
                  >
                    <span
                      className={cn(
                        "type-text-xs-semibold",
                        isToday
                          ? "text-[var(--utility-brand-700)]"
                          : "text-[var(--text-tertiary)]"
                      )}
                    >
                      {day.shortDay}
                    </span>
                    <span className="type-text-sm-semibold text-[var(--text-primary)]">
                      {day.monthShort} {day.dateNum}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Spanning Recovery Event Rows */}
            {visibleTimelineEvents.length === 0 ? (
              <EmptyState
                icon={<CalendarRange className="h-6 w-6" aria-hidden="true" />}
                title="No workout recovery windows in this week"
                description={
                  workouts.length === 0
                    ? "Complete a workout or load sample sessions to see recovery spans across the calendar."
                    : "Use the arrows above to browse weeks with logged workouts."
                }
                actions={
                  workouts.length === 0 ? (
                    <Button
                      size="md"
                      hierarchy="secondary-color"
                      onClick={onLoadSampleWorkouts}
                    >
                      Load Sample Workouts
                    </Button>
                  ) : (
                    <Button
                      size="md"
                      hierarchy="secondary-gray"
                      onClick={() => setWeekOffset(0)}
                    >
                      Jump to This Week
                    </Button>
                  )
                }
              />
            ) : (
              <div className="flex flex-col gap-[var(--spacing-lg)]">
                {visibleTimelineEvents.map((ev) => {
                  const totalSpanMs = windowEndMs - windowStartMs;
                  const clampedStart = Math.max(ev.completedAtMs, windowStartMs);
                  const clampedEnd = Math.min(ev.maxReadyAtMs, windowEndMs);
                  const leftPct = Math.max(
                    0,
                    Math.min(
                      96,
                      ((clampedStart - windowStartMs) / totalSpanMs) * 100
                    )
                  );
                  const widthPct = Math.max(
                    8,
                    Math.min(
                      100 - leftPct,
                      ((clampedEnd - clampedStart) / totalSpanMs) * 100
                    )
                  );
                  const statusMeta = STATUS_META[ev.overallStatus];

                  return (
                    <button
                      key={ev.workout.id}
                      type="button"
                      onClick={() => setSelectedEvent(ev)}
                      className="flex flex-col gap-[var(--spacing-md)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-xl)] text-left transition-shadow hover:shadow-[var(--shadow-md)] cursor-pointer"
                    >
                      <div className="flex flex-col justify-between gap-[var(--spacing-lg)] sm:flex-row sm:items-center">
                        <div className="flex items-center gap-[var(--spacing-lg)]">
                          <MiniMusclePreview
                            trainedMuscles={ev.muscles.map((m) => ({
                              muscle: m.muscle,
                              status: m.status,
                            }))}
                          />

                          <div className="flex min-w-0 flex-col gap-[var(--spacing-xs)]">
                            <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
                              <span className="type-text-md-semibold text-[var(--text-primary)]">
                                {ev.workout.name}
                              </span>
                              <Badge size="sm" color={statusMeta.badgeColor}>
                                {ev.overallRecoveryPct}% recovered
                              </Badge>
                            </div>

                            <div className="flex flex-wrap items-center gap-[var(--spacing-lg)] type-text-xs-regular text-[var(--text-tertiary)]">
                              <span>
                                Trained:{" "}
                                {formatExactTimestamp(ev.completedAtMs)}
                              </span>
                              <span>
                                Ready:{" "}
                                {formatExactTimestamp(ev.maxReadyAtMs)}
                              </span>
                              <span>
                                {formatVolume(
                                  ev.workout.totalVolume,
                                  preferences.weightUnit
                                )}
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-[var(--spacing-xs)]">
                              {ev.muscles.slice(0, 6).map((m) => (
                                <Badge
                                  key={m.muscle}
                                  size="sm"
                                  color={STATUS_META[m.status].badgeColor}
                                >
                                  {m.muscle} ({m.recoveryPct}%)
                                </Badge>
                              ))}
                            </div>
                          </div>
                        </div>

                        <span className="shrink-0 type-text-xs-semibold text-[var(--text-brand-secondary)]">
                          Inspect →
                        </span>
                      </div>

                      {/* Spanning Calendar Recovery Bar */}
                      <div className="relative h-5 w-full overflow-hidden rounded-[var(--radius-full)] border border-[var(--border-secondary)] bg-[var(--bg-primary)]">
                        {/* Day divider ticks */}
                        <div className="pointer-events-none absolute inset-0 grid grid-cols-7">
                          {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                            <div
                              key={d}
                              className="border-r border-[var(--border-secondary)]/50 last:border-r-0"
                            />
                          ))}
                        </div>
                        <div
                          className={cn(
                            "absolute top-0.5 bottom-0.5 flex items-center rounded-[var(--radius-full)] px-2 text-[10px] font-semibold text-white transition-all",
                            statusMeta.barClass
                          )}
                          style={{
                            left: `${leftPct}%`,
                            width: `${widthPct}%`,
                          }}
                        >
                          <span className="truncate">
                            Recovery window (~{ev.maxWindowHours}h)
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Muscle Detail Breakdown Modal */}
      {modalMuscle && (
        <Modal
          open={Boolean(modalMuscle)}
          onClose={() => setModalMuscle(null)}
          title={`${modalMuscle} — Recovery Breakdown`}
          description={
            recoveryMap[modalMuscle].lastTrainedAt
              ? `Last trained ${formatExactTimestamp(
                  recoveryMap[modalMuscle].lastTrainedAt!
                )}`
              : "No workouts in the past 7 days targeted this muscle."
          }
          maxWidthClass="max-w-[var(--width-md)]"
          footer={
            <Button
              size="md"
              hierarchy="primary"
              onClick={() => setModalMuscle(null)}
            >
              Close
            </Button>
          }
        >
          {(() => {
            const st = recoveryMap[modalMuscle];
            const meta = STATUS_META[st.status];
            return (
              <div className="flex max-h-[65vh] flex-col gap-[var(--spacing-xl)] overflow-y-auto pr-[var(--spacing-xs)]">
                <div className="flex flex-col gap-[var(--spacing-md)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-xl)]">
                  <div className="flex items-center justify-between">
                    <span className="type-text-sm-semibold text-[var(--text-primary)]">
                      Current Readiness
                    </span>
                    <Badge size="md" color={meta.badgeColor}>
                      {st.recoveryPct}% · {meta.label}
                    </Badge>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-[var(--radius-full)] bg-[var(--bg-tertiary)]">
                    <div
                      className={cn(
                        "h-full rounded-[var(--radius-full)]",
                        meta.barClass
                      )}
                      style={{ width: `${st.recoveryPct}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-[var(--spacing-md)] pt-[var(--spacing-xs)]">
                    <div>
                      <span className="block type-text-xs-regular text-[var(--text-tertiary)]">
                        Est. Recovery Time
                      </span>
                      <span className="type-text-sm-semibold text-[var(--text-primary)]">
                        ~{st.totalWindowHours}h ({formatHoursMinutes(st.totalWindowHours * 3600000)})
                      </span>
                      <span className="block type-text-xs-regular text-[var(--text-quarterary)]">
                        Base {BASE_RECOVERY_HOURS[modalMuscle]}h
                      </span>
                    </div>
                    <div>
                      <span className="block type-text-xs-regular text-[var(--text-tertiary)]">
                        Time Spent Recovering
                      </span>
                      <span className="type-text-sm-semibold text-[var(--text-primary)]">
                        {st.lastTrainedAt
                          ? formatHoursMinutes(st.elapsedMs)
                          : "Fresh"}
                      </span>
                    </div>
                    <div>
                      <span className="block type-text-xs-regular text-[var(--text-tertiary)]">
                        Ready to Train Again
                      </span>
                      <span className="type-text-sm-semibold text-[var(--text-primary)]">
                        {st.readyAt && st.remainingMs > 0
                          ? `${formatExactTimestamp(
                              st.readyAt
                            )} (${formatHoursMinutes(st.remainingMs)})`
                          : "Ready now"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-[var(--spacing-md)]">
                  <div className="rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-md)]">
                    <span className="block type-text-xs-regular text-[var(--text-tertiary)]">
                      Direct Sets
                    </span>
                    <span className="type-text-md-semibold text-[var(--text-primary)]">
                      {st.directSets}
                    </span>
                  </div>
                  <div className="rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-md)]">
                    <span className="block type-text-xs-regular text-[var(--text-tertiary)]">
                      Secondary Sets
                    </span>
                    <span className="type-text-md-semibold text-[var(--text-primary)]">
                      {st.secondarySets}
                    </span>
                  </div>
                  <div className="rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-md)]">
                    <span className="block type-text-xs-regular text-[var(--text-tertiary)]">
                      Volume
                    </span>
                    <span className="type-text-md-semibold text-[var(--text-primary)]">
                      {formatVolume(st.totalVolume, preferences.weightUnit)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-[var(--spacing-sm)]">
                  <span className="type-text-sm-semibold text-[var(--text-primary)]">
                    Recent Exercises Performed (7d)
                  </span>
                  {st.contributions.length === 0 ? (
                    <p className="rounded-[var(--radius-md)] border border-dashed border-[var(--border-secondary)] p-[var(--spacing-xl)] text-center type-text-xs-regular text-[var(--text-tertiary)]">
                      No recent exercises hit {modalMuscle}. It is completely fresh and ready for training.
                    </p>
                  ) : (
                    st.contributions.map((c, idx) => (
                      <div
                        key={`${c.workoutId}-${c.exerciseId}-${idx}`}
                        className="flex items-center justify-between gap-[var(--spacing-md)] rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-lg)] py-[var(--spacing-md)]"
                      >
                        <div>
                          <div className="flex items-center gap-[var(--spacing-sm)]">
                            <span className="type-text-sm-semibold text-[var(--text-primary)]">
                              {c.exerciseName}
                            </span>
                            <Badge
                              size="sm"
                              color={c.role === "primary" ? "brand" : "gray"}
                            >
                              {c.role}
                            </Badge>
                          </div>
                          <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                            {c.workoutName} ·{" "}
                            {formatExactTimestamp(c.completedAt)}
                          </span>
                        </div>
                        <div className="text-right type-text-xs-semibold text-[var(--text-secondary)]">
                          <div>{c.workingSets} sets</div>
                          <div>
                            {formatVolume(c.volume, preferences.weightUnit)}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })()}
        </Modal>
      )}

      {/* Calendar Workout Event Detail Modal */}
      {selectedEvent && (
        <Modal
          open={Boolean(selectedEvent)}
          onClose={() => setSelectedEvent(null)}
          title={selectedEvent.workout.name}
          description={`Completed ${formatExactTimestamp(
            selectedEvent.completedAtMs
          )} (${formatLocalDate(
            selectedEvent.workout.completedAt?.slice(0, 10) ?? todayIso
          )})`}
          maxWidthClass="max-w-[var(--width-lg)]"
          footer={
            <Button
              size="md"
              hierarchy="primary"
              onClick={() => setSelectedEvent(null)}
            >
              Close
            </Button>
          }
        >
          <div className="flex max-h-[68vh] flex-col gap-[var(--spacing-xl)] overflow-y-auto pr-[var(--spacing-xs)]">
            <div className="flex flex-col items-center justify-between gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-xl)] sm:flex-row">
              <MiniMusclePreview
                trainedMuscles={selectedEvent.muscles.map((m) => ({
                  muscle: m.muscle,
                  status: m.status,
                }))}
              />
              <div className="grid flex-1 grid-cols-3 gap-[var(--spacing-md)]">
                <div>
                  <span className="block type-text-xs-regular text-[var(--text-tertiary)]">
                    Duration
                  </span>
                  <span className="type-text-md-semibold text-[var(--text-primary)]">
                    {formatDurationVerbose(selectedEvent.workout.durationSec)}
                  </span>
                </div>
                <div>
                  <span className="block type-text-xs-regular text-[var(--text-tertiary)]">
                    Total Volume
                  </span>
                  <span className="type-text-md-semibold text-[var(--text-primary)]">
                    {formatVolume(
                      selectedEvent.workout.totalVolume,
                      preferences.weightUnit
                    )}
                  </span>
                </div>
                <div>
                  <span className="block type-text-xs-regular text-[var(--text-tertiary)]">
                    Full Recovery
                  </span>
                  <span className="type-text-md-semibold text-[var(--text-primary)]">
                    {formatExactTimestamp(selectedEvent.maxReadyAtMs)}
                  </span>
                </div>
              </div>
            </div>

            {/* Per-Muscle Recovery Progress Bars */}
            <div className="flex flex-col gap-[var(--spacing-md)]">
              <h4 className="type-text-sm-semibold text-[var(--text-primary)]">
                Muscles Trained &amp; Ready Timestamps
              </h4>
              <div className="grid gap-[var(--spacing-md)] sm:grid-cols-2">
                {selectedEvent.muscles.map((m) => {
                  const meta = STATUS_META[m.status];
                  return (
                    <div
                      key={m.muscle}
                      className="flex flex-col gap-[var(--spacing-xs)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]"
                    >
                      <div className="flex items-center justify-between gap-[var(--spacing-sm)]">
                        <span className="type-text-sm-semibold text-[var(--text-primary)]">
                          {m.muscle}{" "}
                          <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                            ({m.role})
                          </span>
                        </span>
                        <Badge size="sm" color={meta.badgeColor}>
                          {m.recoveryPct}%
                        </Badge>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-[var(--radius-full)] bg-[var(--bg-tertiary)]">
                        <div
                          className={cn(
                            "h-full rounded-[var(--radius-full)]",
                            meta.barClass
                          )}
                          style={{ width: `${m.recoveryPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between type-text-xs-regular text-[var(--text-tertiary)]">
                        <span>
                          {m.workingSets} sets · {m.recoveryWindowHours}h window
                        </span>
                        <span className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)]">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {m.remainingMs > 0
                            ? formatExactTimestamp(m.readyAt)
                            : "Ready"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Exercises Performed */}
            <div className="flex flex-col gap-[var(--spacing-sm)]">
              <h4 className="type-text-sm-semibold text-[var(--text-primary)]">
                Exercises Performed ({selectedEvent.exerciseBreakdown.length})
              </h4>
              {selectedEvent.exerciseBreakdown.map((ex) => (
                <div
                  key={ex.exerciseId}
                  className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-lg)] py-[var(--spacing-md)]"
                >
                  <div>
                    <span className="type-text-sm-semibold text-[var(--text-primary)]">
                      {ex.exerciseName}
                    </span>
                    <span className="block type-text-xs-regular text-[var(--text-tertiary)]">
                      {ex.primaryMuscle}
                      {ex.secondaryMuscles.length > 0
                        ? ` (+ ${ex.secondaryMuscles.join(", ")})`
                        : ""}
                    </span>
                  </div>
                  <div className="text-right type-text-xs-semibold text-[var(--text-secondary)]">
                    <div>{ex.setsCount} sets</div>
                    {ex.volume > 0 && (
                      <div>
                        {formatVolume(ex.volume, preferences.weightUnit)}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
