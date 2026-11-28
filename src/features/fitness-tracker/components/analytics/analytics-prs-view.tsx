"use client";

import {
  Award,
  BarChart3,
  BookmarkPlus,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  History,
  Play,
  Search,
  Trash2,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Modal,
  Select,
  Tabs,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatLocalDate } from "@/lib/format";
import {
  MUSCLE_GROUPS,
  SET_TYPE_META,
  type CardioLog,
  type Exercise,
  type FitnessPreferences,
  type WorkoutRoutine,
  type WorkoutSession,
} from "../../types/fitness";
import {
  buildActivityHeatmap,
  computeMuscleGroupWeeklySets,
  computeWeeklyTrendSeries,
  formatDurationClock,
  formatDurationVerbose,
  formatVolume,
  getExerciseHistoricalBests,
  getExerciseProgressionHistory,
  isDateInAnalyticsRange,
  toLocalDateKey,
  type AnalyticsDateRange,
} from "../../utils/fitness";

interface AnalyticsPrsViewProps {
  workouts: WorkoutSession[];
  cardioLogs: CardioLog[];
  exercises: Exercise[];
  routines: WorkoutRoutine[];
  preferences: FitnessPreferences;
  todayIso: string;
  onRepeatWorkout: (workoutId: string) => void;
  onSaveAsRoutine: (workoutId: string) => WorkoutRoutine | null;
  onUpdateWorkoutSession: (
    workoutId: string,
    updater: (session: WorkoutSession) => WorkoutSession
  ) => void;
  onDeleteWorkoutSession: (workoutId: string) => void;
}

const DATE_RANGES: AnalyticsDateRange[] = ["1M", "3M", "6M", "1Y", "ALL"];

function SvgTrendChart({
  title,
  unitLabel,
  points,
  colorVar = "var(--bg-brand-solid)",
}: {
  title: string;
  unitLabel: string;
  points: Array<{ label: string; value: number }>;
  colorVar?: string;
}) {
  if (points.length === 0) {
    return (
      <div className="flex h-52 flex-col items-center justify-center rounded-[var(--radius-xl)] border border-dashed border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] text-center">
        <TrendingUp
          className="mb-[var(--spacing-sm)] h-6 w-6 text-[var(--fg-quarterary)]"
          aria-hidden="true"
        />
        <p className="type-text-sm-semibold text-[var(--text-secondary)]">
          {title}
        </p>
        <p className="mt-[var(--spacing-xxs)] type-text-xs-regular text-[var(--text-tertiary)]">
          Log workouts in this date range to visualize progression.
        </p>
      </div>
    );
  }

  const width = 460;
  const height = 160;
  const padX = 28;
  const padY = 22;
  const values = points.map((p) => p.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const range = Math.max(1, maxVal - minVal);

  const coords = points.map((pt, idx) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((pt.value - minVal) / range) * (height - padY * 2);
    return { ...pt, x, y };
  });

  const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(" ");
  const latest = points[points.length - 1];

  return (
    <div className="flex flex-col gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)]">
      <div className="flex items-center justify-between gap-[var(--spacing-md)]">
        <span className="type-text-md-semibold text-[var(--text-primary)]">
          {title}
        </span>
        <Badge size="sm" color="brand">
          Latest: {latest.value.toLocaleString()} {unitLabel}
        </Badge>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-40 w-full overflow-visible"
        role="img"
        aria-label={title}
      >
        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke="var(--border-secondary)"
          strokeDasharray="4 4"
        />
        <line
          x1={padX}
          y1={padY}
          x2={width - padX}
          y2={padY}
          stroke="var(--border-secondary)"
          strokeDasharray="4 4"
        />

        {coords.length > 1 && (
          <polyline
            fill="none"
            stroke={colorVar}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylinePoints}
          />
        )}

        {coords.map((c, idx) => (
          <g key={`${c.label}-${idx}`}>
            <circle
              cx={c.x}
              cy={c.y}
              r="5"
              fill="var(--bg-primary)"
              stroke={colorVar}
              strokeWidth="2.5"
            />
            <text
              x={c.x}
              y={c.y - 10}
              textAnchor="middle"
              className="fill-[var(--text-secondary)] text-[10px] font-semibold"
            >
              {c.value}
            </text>
            <text
              x={c.x}
              y={height - 4}
              textAnchor="middle"
              className="fill-[var(--text-quarterary)] text-[9px]"
            >
              {c.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function AnalyticsPrsView({
  workouts,
  cardioLogs,
  exercises,
  routines,
  preferences,
  todayIso,
  onRepeatWorkout,
  onSaveAsRoutine,
  onUpdateWorkoutSession,
  onDeleteWorkoutSession,
}: AnalyticsPrsViewProps) {
  const [subTab, setSubTab] = useState<
    "overview" | "calendar" | "trophies" | "history"
  >("overview");
  const [dateRange, setDateRange] = useState<AnalyticsDateRange>("3M");

  const exerciseMap = useMemo(
    () => new Map(exercises.map((e) => [e.id, e])),
    [exercises]
  );

  // Pick a sensible default exercise with logs (or Barbell Bench Press) for 1RM trend
  const loggedStrengthExercises = useMemo(() => {
    const ids = new Set<string>();
    for (const w of workouts) {
      for (const ex of w.exercises) {
        ids.add(ex.exerciseId);
      }
    }
    const list = exercises.filter(
      (e) =>
        ids.has(e.id) &&
        (e.trackingType === "weight_reps" ||
          e.trackingType === "bodyweight_assisted")
    );
    return list.length > 0
      ? list
      : exercises.filter((e) => e.trackingType === "weight_reps").slice(0, 10);
  }, [workouts, exercises]);

  const [selected1RMExerciseId, setSelected1RMExerciseId] = useState<string>(
    () => loggedStrengthExercises[0]?.id ?? "ex-bench-press-bb"
  );

  const effective1RMExerciseId =
    exerciseMap.has(selected1RMExerciseId)
      ? selected1RMExerciseId
      : loggedStrengthExercises[0]?.id ?? "ex-bench-press-bb";

  const weeklySeries = useMemo(
    () =>
      computeWeeklyTrendSeries(
        workouts,
        todayIso,
        dateRange,
        preferences.weekStartsOn
      ),
    [workouts, todayIso, dateRange, preferences.weekStartsOn]
  );

  const selectedExercise1RMPoints = useMemo(() => {
    const ex = exerciseMap.get(effective1RMExerciseId);
    if (!ex) return [];
    return getExerciseProgressionHistory(
      workouts,
      ex.id,
      ex.trackingType
    )
      .filter(
        (p) =>
          p.best1RM > 0 && isDateInAnalyticsRange(p.dateKey, todayIso, dateRange)
      )
      .map((p) => ({
        label: formatLocalDate(p.dateKey),
        value: p.best1RM,
      }));
  }, [workouts, exerciseMap, effective1RMExerciseId, todayIso, dateRange]);

  const muscleBalance = useMemo(
    () =>
      computeMuscleGroupWeeklySets(
        workouts,
        exerciseMap,
        todayIso,
        preferences.weekStartsOn
      ),
    [workouts, exerciseMap, todayIso, preferences.weekStartsOn]
  );

  // Calendar & Heatmap state
  const [heatmapWeeks, setHeatmapWeeks] = useState<26 | 52>(26);
  const heatmap = useMemo(
    () => buildActivityHeatmap(workouts, cardioLogs, todayIso, heatmapWeeks),
    [workouts, cardioLogs, todayIso, heatmapWeeks]
  );

  const [calendarMonth, setCalendarMonth] = useState<{
    year: number;
    month: number;
  }>(() => {
    const [y, m] = todayIso.split("-").map(Number);
    return { year: y || 2026, month: (m || 1) - 1 };
  });
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayIso);

  const activityByDate = useMemo(() => {
    const map = new Map<
      string,
      { workouts: WorkoutSession[]; cardio: CardioLog[] }
    >();
    for (const w of workouts) {
      const k = toLocalDateKey(w.completedAt ?? w.startedAt);
      const cur = map.get(k) ?? { workouts: [], cardio: [] };
      cur.workouts.push(w);
      map.set(k, cur);
    }
    for (const c of cardioLogs) {
      const cur = map.get(c.date) ?? { workouts: [], cardio: [] };
      cur.cardio.push(c);
      map.set(c.date, cur);
    }
    return map;
  }, [workouts, cardioLogs]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(calendarMonth.year, calendarMonth.month, 1);
    const daysInMonth = new Date(
      calendarMonth.year,
      calendarMonth.month + 1,
      0
    ).getDate();
    const startOffset = (firstDay.getDay() - 1 + 7) % 7; // Mon-first calendar
    const cells: Array<{ dateKey: string; dayNum: number } | null> = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(calendarMonth.month + 1).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      cells.push({
        dateKey: `${calendarMonth.year}-${mm}-${dd}`,
        dayNum: d,
      });
    }
    return cells;
  }, [calendarMonth]);

  // Trophy Cabinet state
  const [trophySearch, setTrophySearch] = useState("");
  const [trophyMuscle, setTrophyMuscle] = useState("all");

  const trophyEntries = useMemo(() => {
    const q = trophySearch.trim().toLowerCase();
    return exercises
      .map((ex) => {
        const bests = getExerciseHistoricalBests(
          workouts,
          ex.id,
          ex.trackingType
        );
        const hasAny =
          bests.heaviestWeight > 0 ||
          bests.best1RM > 0 ||
          bests.longestDurationSec > 0 ||
          bests.longestDistance > 0;
        return { exercise: ex, bests, hasAny };
      })
      .filter((item) => {
        if (!item.hasAny) return false;
        if (
          trophyMuscle !== "all" &&
          item.exercise.primaryMuscle !== trophyMuscle
        ) {
          return false;
        }
        if (q && !item.exercise.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => a.exercise.name.localeCompare(b.exercise.name));
  }, [exercises, workouts, trophySearch, trophyMuscle]);

  // Workout History state
  const [historySearch, setHistorySearch] = useState("");
  const [historyRoutineFilter, setHistoryRoutineFilter] = useState("all");
  const [historyExerciseFilter, setHistoryExerciseFilter] = useState("all");
  const [inspectedWorkoutId, setInspectedWorkoutId] = useState<string | null>(
    null
  );
  const [routineSavedToast, setRoutineSavedToast] = useState<string | null>(
    null
  );

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return workouts
      .filter((w) => {
        if (
          historyRoutineFilter !== "all" &&
          w.routineId !== historyRoutineFilter
        ) {
          return false;
        }
        if (
          historyExerciseFilter !== "all" &&
          !w.exercises.some((e) => e.exerciseId === historyExerciseFilter)
        ) {
          return false;
        }
        if (!q) return true;
        const hasExMatch = w.exercises.some((e) =>
          (exerciseMap.get(e.exerciseId)?.name ?? "")
            .toLowerCase()
            .includes(q)
        );
        return (
          w.name.toLowerCase().includes(q) ||
          (w.notes ?? "").toLowerCase().includes(q) ||
          hasExMatch
        );
      })
      .sort((a, b) =>
        (b.completedAt ?? b.startedAt).localeCompare(a.completedAt ?? a.startedAt)
      );
  }, [
    workouts,
    historySearch,
    historyRoutineFilter,
    historyExerciseFilter,
    exerciseMap,
  ]);

  const inspectedWorkout = useMemo(
    () => workouts.find((w) => w.id === inspectedWorkoutId) ?? null,
    [workouts, inspectedWorkoutId]
  );

  const selectedDayActivity = activityByDate.get(selectedDateKey);

  return (
    <div className="flex flex-col gap-[var(--spacing-2xl)]">
      <div className="flex flex-col justify-between gap-[var(--spacing-lg)] sm:flex-row sm:items-center">
        <div>
          <h2 className="type-display-xs-semibold text-[var(--text-primary)]">
            Analytics, Calendar &amp; PR Trophy Cabinet
          </h2>
          <p className="type-text-sm-regular text-[var(--text-tertiary)]">
            Track consistency streaks, weekly muscle set balance, 1RM curves, and full workout logs.
          </p>
        </div>

        {subTab === "overview" && (
          <div className="flex flex-wrap items-center gap-[var(--spacing-xs)]">
            {DATE_RANGES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setDateRange(r)}
                className={cn(
                  "rounded-[var(--radius-md)] border px-[var(--spacing-md)] py-[var(--spacing-xs)] type-text-xs-semibold transition-colors cursor-pointer",
                  dateRange === r
                    ? "border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)] text-[var(--utility-brand-700)]"
                    : "border-[var(--border-secondary)] bg-[var(--bg-primary)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                )}
              >
                {r}
              </button>
            ))}
          </div>
        )}
      </div>

      <Tabs
        value={subTab}
        onChange={setSubTab}
        items={[
          {
            id: "overview",
            label: "Progress & Muscle Balance",
            icon: <BarChart3 className="h-4 w-4" aria-hidden="true" />,
          },
          {
            id: "calendar",
            label: "Calendar & Heatmap",
            icon: <CalendarDays className="h-4 w-4" aria-hidden="true" />,
          },
          {
            id: "trophies",
            label: `PR Trophy Cabinet (${trophyEntries.length})`,
            icon: <Trophy className="h-4 w-4" aria-hidden="true" />,
          },
          {
            id: "history",
            label: `Workout History (${workouts.length})`,
            icon: <History className="h-4 w-4" aria-hidden="true" />,
          },
        ]}
      />

      {/* SUB-TAB 1: PROGRESS & MUSCLE BALANCE */}
      {subTab === "overview" && (
        <div className="flex flex-col gap-[var(--spacing-2xl)]">
          <div className="grid gap-[var(--spacing-2xl)] lg:grid-cols-2">
            <SvgTrendChart
              title="Total Weekly Volume"
              unitLabel={preferences.weightUnit}
              points={weeklySeries.map((w) => ({
                label: w.label,
                value: w.volume,
              }))}
            />
            <SvgTrendChart
              title="Workouts Per Week"
              unitLabel="sessions"
              colorVar="var(--utility-success-500)"
              points={weeklySeries.map((w) => ({
                label: w.label,
                value: w.sessions,
              }))}
            />
          </div>

          {/* Estimated 1RM Trend Picker */}
          <div className="flex flex-col gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)]">
            <div className="flex flex-col justify-between gap-[var(--spacing-md)] sm:flex-row sm:items-center">
              <div>
                <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
                  Estimated 1RM Progression
                </h3>
                <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                  Calculated with the Epley formula across completed working sets.
                </p>
              </div>
              <div className="w-full sm:w-64">
                <Select
                  aria-label="Select exercise for 1RM trend"
                  value={effective1RMExerciseId}
                  onChange={(e) => setSelected1RMExerciseId(e.target.value)}
                >
                  {loggedStrengthExercises.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <SvgTrendChart
              title={`${
                exerciseMap.get(effective1RMExerciseId)?.name ?? "Exercise"
              } Est. 1RM`}
              unitLabel={preferences.weightUnit}
              colorVar="var(--utility-blue-500)"
              points={selectedExercise1RMPoints}
            />
          </div>

          {/* Muscle Group Weekly Set Balance */}
          <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]">
            <div className="flex flex-col justify-between gap-[var(--spacing-md)] sm:flex-row sm:items-center">
              <div>
                <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
                  Weekly Muscle Group Set Balance
                </h3>
                <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                  Effective weekly sets (1.0 per primary set + 0.5 per secondary) vs. 10–20 sets/week hypertrophy target.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-[var(--spacing-sm)]">
                <Badge size="sm" color="warning">
                  &lt;10 Undertrained
                </Badge>
                <Badge size="sm" color="success">
                  10–20 Optimal
                </Badge>
                <Badge size="sm" color="blue">
                  &gt;20 High Volume
                </Badge>
              </div>
            </div>

            <div className="grid gap-[var(--spacing-lg)] md:grid-cols-2">
              {muscleBalance.map((item) => {
                const pct = Math.min(
                  100,
                  Math.round((item.effectiveSets / 22) * 100)
                );
                return (
                  <div
                    key={item.muscle}
                    className="flex flex-col gap-[var(--spacing-xs)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-xl)] py-[var(--spacing-lg)]"
                  >
                    <div className="flex items-center justify-between gap-[var(--spacing-md)]">
                      <span className="type-text-sm-semibold text-[var(--text-primary)]">
                        {item.muscle}
                      </span>
                      <div className="flex items-center gap-[var(--spacing-sm)]">
                        <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                          {item.directSets} direct
                          {item.assistedSets > 0
                            ? ` + ${item.assistedSets} sec`
                            : ""}
                        </span>
                        <Badge
                          size="sm"
                          color={
                            item.status === "optimal"
                              ? "success"
                              : item.status === "under"
                              ? "warning"
                              : item.status === "high"
                              ? "blue"
                              : "gray"
                          }
                        >
                          {item.effectiveSets} sets
                        </Badge>
                      </div>
                    </div>

                    <div className="relative h-2.5 w-full overflow-hidden rounded-[var(--radius-full)] bg-[var(--bg-tertiary)]">
                      <div
                        className={cn(
                          "h-full rounded-[var(--radius-full)] transition-all duration-300",
                          item.status === "optimal"
                            ? "bg-[var(--utility-success-500)]"
                            : item.status === "under"
                            ? "bg-[var(--utility-warning-500)]"
                            : item.status === "high"
                            ? "bg-[var(--utility-blue-500)]"
                            : "bg-[var(--fg-quarterary)]"
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* SUB-TAB 2: CALENDAR & CONSISTENCY HEATMAP */}
      {subTab === "calendar" && (
        <div className="flex flex-col gap-[var(--spacing-2xl)]">
          {/* Consistency Heatmap */}
          <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]">
            <div className="flex flex-col justify-between gap-[var(--spacing-md)] sm:flex-row sm:items-center">
              <div>
                <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
                  Consistency Heatmap
                </h3>
                <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                  Daily strength &amp; cardio training frequency over the past{" "}
                  {heatmapWeeks === 26 ? "6 months" : "year"}.
                </p>
              </div>
              <div className="flex items-center gap-[var(--spacing-sm)]">
                <Button
                  size="sm"
                  hierarchy={heatmapWeeks === 26 ? "secondary-color" : "secondary-gray"}
                  onClick={() => setHeatmapWeeks(26)}
                >
                  6 Months
                </Button>
                <Button
                  size="sm"
                  hierarchy={heatmapWeeks === 52 ? "secondary-color" : "secondary-gray"}
                  onClick={() => setHeatmapWeeks(52)}
                >
                  1 Year
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto pb-[var(--spacing-xs)]">
              <div className="inline-flex gap-1.5">
                {heatmap.map((weekCol, wIdx) => (
                  <div key={wIdx} className="flex flex-col gap-1.5">
                    {weekCol.map((cell) => {
                      const intensityClass =
                        cell.count === 0
                          ? "bg-[var(--bg-tertiary)]"
                          : cell.count === 1
                          ? "bg-[var(--utility-brand-200)]"
                          : "bg-[var(--bg-brand-solid)]";
                      return (
                        <button
                          key={cell.dateKey}
                          type="button"
                          onClick={() => setSelectedDateKey(cell.dateKey)}
                          title={`${formatLocalDate(cell.dateKey)}: ${
                            cell.count
                          } session(s)${
                            cell.volume > 0
                              ? ` · ${formatVolume(
                                  cell.volume,
                                  preferences.weightUnit
                                )}`
                              : ""
                          }`}
                          className={cn(
                            "h-3.5 w-3.5 rounded-[3px] transition-transform hover:scale-125 cursor-pointer",
                            intensityClass,
                            selectedDateKey === cell.dateKey &&
                              "ring-2 ring-[var(--border-brand)]"
                          )}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-[var(--spacing-sm)] type-text-xs-regular text-[var(--text-tertiary)]">
              <span>Rest</span>
              <span className="h-3 w-3 rounded-[2px] bg-[var(--bg-tertiary)]" />
              <span className="h-3 w-3 rounded-[2px] bg-[var(--utility-brand-200)]" />
              <span className="h-3 w-3 rounded-[2px] bg-[var(--bg-brand-solid)]" />
              <span>Active</span>
            </div>
          </section>

          {/* Interactive Monthly Calendar + Day Breakdown */}
          <div className="grid gap-[var(--spacing-2xl)] lg:grid-cols-12">
            <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)] lg:col-span-7">
              <div className="flex items-center justify-between">
                <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
                  {new Date(
                    calendarMonth.year,
                    calendarMonth.month,
                    1
                  ).toLocaleDateString("en-US", {
                    month: "long",
                    year: "numeric",
                  })}
                </h3>
                <div className="flex items-center gap-[var(--spacing-xs)]">
                  <Button
                    size="sm"
                    hierarchy="secondary-gray"
                    aria-label="Previous month"
                    onClick={() =>
                      setCalendarMonth((prev) =>
                        prev.month === 0
                          ? { year: prev.year - 1, month: 11 }
                          : { year: prev.year, month: prev.month - 1 }
                      )
                    }
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    size="sm"
                    hierarchy="secondary-gray"
                    aria-label="Next month"
                    onClick={() =>
                      setCalendarMonth((prev) =>
                        prev.month === 11
                          ? { year: prev.year + 1, month: 0 }
                          : { year: prev.year, month: prev.month + 1 }
                      )
                    }
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-[var(--spacing-xs)] text-center">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                  <span
                    key={d}
                    className="py-[var(--spacing-xs)] type-text-xs-semibold text-[var(--text-quarterary)]"
                  >
                    {d}
                  </span>
                ))}
                {calendarCells.map((cell, idx) => {
                  if (!cell) return <div key={`blank-${idx}`} />;
                  const act = activityByDate.get(cell.dateKey);
                  const hasWo = (act?.workouts.length ?? 0) > 0;
                  const hasCardio = (act?.cardio.length ?? 0) > 0;
                  const isSelected = selectedDateKey === cell.dateKey;
                  const isToday = cell.dateKey === todayIso;

                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      onClick={() => setSelectedDateKey(cell.dateKey)}
                      className={cn(
                        "flex h-12 flex-col items-center justify-center gap-1 rounded-[var(--radius-md)] border transition-colors cursor-pointer",
                        isSelected
                          ? "border-[var(--border-brand)] bg-[var(--utility-brand-50)] text-[var(--utility-brand-700)]"
                          : isToday
                          ? "border-[var(--border-primary)] bg-[var(--bg-secondary)] text-[var(--text-primary)]"
                          : "border-transparent hover:bg-[var(--bg-primary_hover)] text-[var(--text-secondary)]"
                      )}
                    >
                      <span className="type-text-xs-semibold">
                        {cell.dayNum}
                      </span>
                      <div className="flex items-center gap-1">
                        {hasWo && (
                          <span className="h-1.5 w-1.5 rounded-full bg-[var(--bg-brand-solid)]" />
                        )}
                        {hasCardio && (
                          <span className="h-1.5 w-1.5 rounded-full bg-[var(--utility-success-500)]" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Selected Day Details */}
            <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)] lg:col-span-5">
              <div>
                <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
                  {formatLocalDate(selectedDateKey)}
                </h3>
                <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                  Training sessions logged on this day.
                </p>
              </div>

              {!selectedDayActivity ||
              (selectedDayActivity.workouts.length === 0 &&
                selectedDayActivity.cardio.length === 0) ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-[var(--radius-lg)] border border-dashed border-[var(--border-secondary)] p-[var(--spacing-3xl)] text-center">
                  <p className="type-text-sm-medium text-[var(--text-tertiary)]">
                    Rest day — no strength or cardio sessions recorded.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-[var(--spacing-md)]">
                  {selectedDayActivity.workouts.map((wo) => (
                    <div
                      key={wo.id}
                      className="flex flex-col gap-[var(--spacing-xs)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]"
                    >
                      <div className="flex items-center justify-between gap-[var(--spacing-md)]">
                        <span className="type-text-sm-semibold text-[var(--text-primary)]">
                          {wo.name}
                        </span>
                        <Badge size="sm" color="brand">
                          Strength
                        </Badge>
                      </div>
                      <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                        {formatDurationVerbose(wo.durationSec)} ·{" "}
                        {wo.completedSetsCount} sets ·{" "}
                        {formatVolume(wo.totalVolume, preferences.weightUnit)}
                      </span>
                      <div className="pt-[var(--spacing-xs)]">
                        <Button
                          size="sm"
                          hierarchy="link-color"
                          onClick={() => setInspectedWorkoutId(wo.id)}
                        >
                          Inspect / Edit Session
                        </Button>
                      </div>
                    </div>
                  ))}
                  {selectedDayActivity.cardio.map((c) => (
                    <div
                      key={c.id}
                      className="flex flex-col gap-[var(--spacing-xs)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]"
                    >
                      <div className="flex items-center justify-between gap-[var(--spacing-md)]">
                        <span className="type-text-sm-semibold text-[var(--text-primary)]">
                          {c.activity}
                        </span>
                        <Badge size="sm" color="success">
                          Cardio
                        </Badge>
                      </div>
                      <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                        {formatDurationVerbose(c.durationSec)} · Intensity:{" "}
                        {c.intensity}
                        {c.distance
                          ? ` · ${c.distance} ${preferences.distanceUnit}`
                          : ""}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: PR TROPHY CABINET */}
      {subTab === "trophies" && (
        <div className="flex flex-col gap-[var(--spacing-xl)]">
          <div className="grid gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)] md:grid-cols-12">
            <div className="md:col-span-7">
              <Input
                aria-label="Search trophy cabinet"
                placeholder="Search PRs by exercise name..."
                value={trophySearch}
                onChange={(e) => setTrophySearch(e.target.value)}
                iconLeading={<Search className="h-4 w-4" aria-hidden="true" />}
              />
            </div>
            <div className="md:col-span-5">
              <Select
                aria-label="Filter PRs by muscle group"
                value={trophyMuscle}
                onChange={(e) => setTrophyMuscle(e.target.value)}
              >
                <option value="all">All muscle groups</option>
                {MUSCLE_GROUPS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {trophyEntries.length === 0 ? (
            <EmptyState
              icon={<Trophy className="h-6 w-6" aria-hidden="true" />}
              title="Your Trophy Cabinet is waiting"
              description="Complete strength or cardio sets to unlock Heaviest Weight, Best Est. 1RM, Volume, and Duration PRs."
            />
          ) : (
            <div className="grid gap-[var(--spacing-xl)] md:grid-cols-2 xl:grid-cols-3">
              {trophyEntries.map(({ exercise, bests }) => (
                <div
                  key={exercise.id}
                  className="flex flex-col gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)]"
                >
                  <div className="flex items-start justify-between gap-[var(--spacing-md)]">
                    <div className="flex flex-col">
                      <span className="type-text-md-semibold text-[var(--text-primary)]">
                        {exercise.name}
                      </span>
                      <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                        {exercise.primaryMuscle} · {exercise.equipment}
                      </span>
                    </div>
                    <div className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--utility-warning-50)] text-[var(--utility-warning-600)]">
                      <Award className="h-5 w-5" aria-hidden="true" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-[var(--spacing-sm)]">
                    {exercise.trackingType === "weight_reps" ||
                    exercise.trackingType === "bodyweight_assisted" ? (
                      <>
                        <div className="rounded-[var(--radius-md)] bg-[var(--bg-secondary)] px-[var(--spacing-md)] py-[var(--spacing-sm)]">
                          <span className="block type-text-xs-regular text-[var(--text-tertiary)]">
                            Heaviest
                          </span>
                          <span className="type-text-sm-semibold text-[var(--text-primary)]">
                            {bests.heaviestWeight} {preferences.weightUnit}
                          </span>
                        </div>
                        <div className="rounded-[var(--radius-md)] bg-[var(--bg-secondary)] px-[var(--spacing-md)] py-[var(--spacing-sm)]">
                          <span className="block type-text-xs-regular text-[var(--text-tertiary)]">
                            Est. 1RM
                          </span>
                          <span className="type-text-sm-semibold text-[var(--text-primary)]">
                            {bests.best1RM} {preferences.weightUnit}
                          </span>
                        </div>
                        <div className="rounded-[var(--radius-md)] bg-[var(--bg-secondary)] px-[var(--spacing-md)] py-[var(--spacing-sm)]">
                          <span className="block type-text-xs-regular text-[var(--text-tertiary)]">
                            Best Set Vol
                          </span>
                          <span className="type-text-sm-semibold text-[var(--text-primary)]">
                            {formatVolume(
                              bests.bestSetVolume,
                              preferences.weightUnit
                            )}
                          </span>
                        </div>
                        <div className="rounded-[var(--radius-md)] bg-[var(--bg-secondary)] px-[var(--spacing-md)] py-[var(--spacing-sm)]">
                          <span className="block type-text-xs-regular text-[var(--text-tertiary)]">
                            Best Session
                          </span>
                          <span className="type-text-sm-semibold text-[var(--text-primary)]">
                            {formatVolume(
                              bests.bestSessionVolume,
                              preferences.weightUnit
                            )}
                          </span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="rounded-[var(--radius-md)] bg-[var(--bg-secondary)] px-[var(--spacing-md)] py-[var(--spacing-sm)]">
                          <span className="block type-text-xs-regular text-[var(--text-tertiary)]">
                            Longest Duration
                          </span>
                          <span className="type-text-sm-semibold text-[var(--text-primary)]">
                            {bests.longestDurationSec > 0
                              ? formatDurationClock(bests.longestDurationSec)
                              : "—"}
                          </span>
                        </div>
                        <div className="rounded-[var(--radius-md)] bg-[var(--bg-secondary)] px-[var(--spacing-md)] py-[var(--spacing-sm)]">
                          <span className="block type-text-xs-regular text-[var(--text-tertiary)]">
                            Longest Distance
                          </span>
                          <span className="type-text-sm-semibold text-[var(--text-primary)]">
                            {bests.longestDistance > 0
                              ? `${bests.longestDistance} ${preferences.distanceUnit}`
                              : "—"}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 4: WORKOUT HISTORY */}
      {subTab === "history" && (
        <div className="flex flex-col gap-[var(--spacing-xl)]">
          {routineSavedToast && (
            <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--utility-success-200)] bg-[var(--utility-success-50)] px-[var(--spacing-xl)] py-[var(--spacing-md)]">
              <span className="type-text-sm-medium text-[var(--utility-success-700)]">
                {routineSavedToast}
              </span>
              <Button
                size="sm"
                hierarchy="tertiary-gray"
                onClick={() => setRoutineSavedToast(null)}
              >
                Dismiss
              </Button>
            </div>
          )}

          <div className="grid gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)] md:grid-cols-12">
            <div className="md:col-span-5">
              <Input
                aria-label="Search workout history"
                placeholder="Search session name, exercise, or notes..."
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                iconLeading={<Search className="h-4 w-4" aria-hidden="true" />}
              />
            </div>
            <div className="md:col-span-4">
              <Select
                aria-label="Filter history by routine"
                value={historyRoutineFilter}
                onChange={(e) => setHistoryRoutineFilter(e.target.value)}
              >
                <option value="all">All routines</option>
                {routines.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="md:col-span-3">
              <Select
                aria-label="Filter history by exercise"
                value={historyExerciseFilter}
                onChange={(e) => setHistoryExerciseFilter(e.target.value)}
              >
                <option value="all">All exercises</option>
                {loggedStrengthExercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {filteredHistory.length === 0 ? (
            <EmptyState
              icon={<Dumbbell className="h-6 w-6" aria-hidden="true" />}
              title="No matching workouts found"
              description="Complete a workout or clear your search filters to view past sessions."
            />
          ) : (
            <div className="flex flex-col gap-[var(--spacing-lg)]">
              {filteredHistory.map((wo) => {
                const dKey = toLocalDateKey(wo.completedAt ?? wo.startedAt);
                return (
                  <div
                    key={wo.id}
                    className="flex flex-col justify-between gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)] sm:flex-row sm:items-center"
                  >
                    <div className="flex flex-col gap-[var(--spacing-xs)]">
                      <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
                        <span className="type-text-lg-semibold text-[var(--text-primary)]">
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
                        <span>{formatLocalDate(dKey)}</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatDurationVerbose(wo.durationSec)}
                        </span>
                        <span>{wo.completedSetsCount} sets</span>
                        <span>
                          {formatVolume(wo.totalVolume, preferences.weightUnit)}
                        </span>
                      </div>

                      <p className="type-text-xs-regular text-[var(--text-secondary)]">
                        {wo.exercises
                          .map((e) => exerciseMap.get(e.exerciseId)?.name ?? "Exercise")
                          .join(" · ")}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-[var(--spacing-sm)]">
                      <Button
                        size="sm"
                        hierarchy="secondary-gray"
                        onClick={() => setInspectedWorkoutId(wo.id)}
                      >
                        View / Edit
                      </Button>
                      <Button
                        size="sm"
                        hierarchy="secondary-gray"
                        onClick={() => {
                          const created = onSaveAsRoutine(wo.id);
                          if (created) {
                            setRoutineSavedToast(
                              `Saved "${created.name}" to your Routines.`
                            );
                          }
                        }}
                        iconLeading={
                          <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        }
                      >
                        Save Routine
                      </Button>
                      <Button
                        size="sm"
                        hierarchy="primary"
                        onClick={() => onRepeatWorkout(wo.id)}
                        iconLeading={<Play className="h-3.5 w-3.5" aria-hidden="true" />}
                      >
                        Repeat
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Inspect / Edit Past Workout Modal */}
      {inspectedWorkout && (
        <Modal
          open={Boolean(inspectedWorkout)}
          onClose={() => setInspectedWorkoutId(null)}
          title={inspectedWorkout.name}
          description={`${formatLocalDate(
            toLocalDateKey(
              inspectedWorkout.completedAt ?? inspectedWorkout.startedAt
            )
          )} · ${formatDurationVerbose(
            inspectedWorkout.durationSec
          )} · ${formatVolume(
            inspectedWorkout.totalVolume,
            preferences.weightUnit
          )}`}
          maxWidthClass="max-w-[var(--width-lg)]"
          footer={
            <div className="flex w-full flex-wrap items-center justify-between gap-[var(--spacing-md)]">
              <Button
                size="md"
                hierarchy="secondary-gray"
                destructive
                onClick={() => {
                  onDeleteWorkoutSession(inspectedWorkout.id);
                  setInspectedWorkoutId(null);
                }}
                iconLeading={<Trash2 className="h-4 w-4" aria-hidden="true" />}
              >
                Delete Session
              </Button>
              <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
                <Button
                  size="md"
                  hierarchy="secondary-gray"
                  onClick={() => onRepeatWorkout(inspectedWorkout.id)}
                  iconLeading={<Play className="h-4 w-4" aria-hidden="true" />}
                >
                  Repeat Workout
                </Button>
                <Button
                  size="md"
                  hierarchy="primary"
                  onClick={() => setInspectedWorkoutId(null)}
                >
                  Done
                </Button>
              </div>
            </div>
          }
        >
          <div className="flex max-h-[65vh] flex-col gap-[var(--spacing-xl)] overflow-y-auto pr-[var(--spacing-xs)]">
            <Input
              label="Session Title"
              value={inspectedWorkout.name}
              onChange={(e) =>
                onUpdateWorkoutSession(inspectedWorkout.id, (curr) => ({
                  ...curr,
                  name: e.target.value,
                }))
              }
            />

            <Input
              label="Session Notes"
              placeholder="Add workout notes..."
              value={inspectedWorkout.notes ?? ""}
              onChange={(e) =>
                onUpdateWorkoutSession(inspectedWorkout.id, (curr) => ({
                  ...curr,
                  notes: e.target.value,
                }))
              }
            />

            {inspectedWorkout.exercises.map((exLog) => {
              const ex = exerciseMap.get(exLog.exerciseId);
              const tracking = ex?.trackingType ?? "weight_reps";
              return (
                <div
                  key={exLog.id}
                  className="flex flex-col gap-[var(--spacing-md)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="type-text-sm-semibold text-[var(--text-primary)]">
                      {ex?.name ?? "Exercise"}
                    </span>
                    <Badge size="sm" color="gray">
                      {exLog.sets.length} sets
                    </Badge>
                  </div>

                  <div className="flex flex-col gap-[var(--spacing-xs)]">
                    {exLog.sets.map((s, idx) => (
                      <div
                        key={s.id}
                        className="grid grid-cols-12 items-center gap-[var(--spacing-sm)] rounded-[var(--radius-md)] bg-[var(--bg-primary)] px-[var(--spacing-md)] py-[var(--spacing-sm)]"
                      >
                        <div className="col-span-2">
                          <Badge
                            size="sm"
                            color={SET_TYPE_META[s.type].badgeColor}
                          >
                            {s.type === "normal"
                              ? `#${idx + 1}`
                              : SET_TYPE_META[s.type].code}
                          </Badge>
                        </div>

                        {tracking === "weight_reps" ||
                        tracking === "bodyweight_assisted" ? (
                          <>
                            <div className="col-span-5">
                              <input
                                type="number"
                                step="0.5"
                                aria-label={`Edit set ${idx + 1} weight`}
                                value={s.weight ?? ""}
                                onChange={(e) => {
                                  const val =
                                    e.target.value === ""
                                      ? undefined
                                      : Number(e.target.value);
                                  onUpdateWorkoutSession(
                                    inspectedWorkout.id,
                                    (curr) => ({
                                      ...curr,
                                      exercises: curr.exercises.map((item) =>
                                        item.id === exLog.id
                                          ? {
                                              ...item,
                                              sets: item.sets.map((st) =>
                                                st.id === s.id
                                                  ? { ...st, weight: val }
                                                  : st
                                              ),
                                            }
                                          : item
                                      ),
                                    })
                                  );
                                }}
                                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-primary)] px-[var(--spacing-sm)] text-center type-text-sm-medium text-[var(--text-primary)] outline-none"
                              />
                            </div>
                            <div className="col-span-5">
                              <input
                                type="number"
                                min={0}
                                aria-label={`Edit set ${idx + 1} reps`}
                                value={s.reps ?? ""}
                                onChange={(e) => {
                                  const val =
                                    e.target.value === ""
                                      ? undefined
                                      : Number(e.target.value);
                                  onUpdateWorkoutSession(
                                    inspectedWorkout.id,
                                    (curr) => ({
                                      ...curr,
                                      exercises: curr.exercises.map((item) =>
                                        item.id === exLog.id
                                          ? {
                                              ...item,
                                              sets: item.sets.map((st) =>
                                                st.id === s.id
                                                  ? { ...st, reps: val }
                                                  : st
                                              ),
                                            }
                                          : item
                                      ),
                                    })
                                  );
                                }}
                                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-primary)] px-[var(--spacing-sm)] text-center type-text-sm-medium text-[var(--text-primary)] outline-none"
                              />
                            </div>
                          </>
                        ) : (
                          <div className="col-span-10 type-text-xs-medium text-[var(--text-secondary)]">
                            {s.distance
                              ? `${s.distance} ${preferences.distanceUnit} · `
                              : ""}
                            {formatDurationClock(s.durationSec ?? 0)}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </Modal>
      )}
    </div>
  );
}
