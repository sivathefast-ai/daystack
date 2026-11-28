"use client";

import {
  ArrowDown,
  ArrowUp,
  ArrowLeftRight,
  BellRing,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Link2,
  Minimize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  StickyNote,
  Trash2,
  Trophy,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Badge, Button, EmptyState, Input, Modal, Select } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  SET_TYPE_META,
  type ActiveWorkoutState,
  type Exercise,
  type FitnessPreferences,
  type LoggedSet,
  type SetType,
  type WorkoutSession,
} from "../../types/fitness";
import {
  computeWorkoutMetrics,
  detectWorkoutPRs,
  formatDurationClock,
  formatDurationVerbose,
  formatPreviousSetSummary,
  formatVolume,
  getPreviousExerciseSets,
  playTimerAlert,
  PR_KIND_LABELS,
  type GeneratedWarmupSet,
} from "../../utils/fitness";
import { createFitnessId } from "../../storage/store";
import { ExercisePickerModal } from "./exercise-picker-modal";
import { GymUtilitiesModal } from "./gym-utilities-modal";

interface ActiveWorkoutViewProps {
  activeWorkout: ActiveWorkoutState;
  elapsedSeconds: number;
  exercises: Exercise[];
  previousWorkouts: WorkoutSession[];
  preferences: FitnessPreferences;
  onUpdateWorkout: (
    updater: (current: ActiveWorkoutState) => ActiveWorkoutState
  ) => void;
  onDiscard: () => void;
  onFinish: (options: { updateBaseRoutine: boolean }) => void;
  onMinimize: () => void;
  onCreateCustomExercise: (
    input: Omit<Exercise, "id" | "isCustom" | "createdAt">
  ) => Exercise;
}

const SUPERSET_OPTIONS = ["", "A", "B", "C", "D"];
const REST_PRESET_SECONDS = [30, 45, 60, 90, 120, 150, 180, 240];
const SET_TYPE_CYCLE: SetType[] = ["normal", "warmup", "drop", "failure"];

export function ActiveWorkoutView({
  activeWorkout,
  elapsedSeconds,
  exercises,
  previousWorkouts,
  preferences,
  onUpdateWorkout,
  onDiscard,
  onFinish,
  onMinimize,
  onCreateCustomExercise,
}: ActiveWorkoutViewProps) {
  const exerciseMap = useMemo(
    () => new Map(exercises.map((e) => [e.id, e])),
    [exercises]
  );

  const metrics = useMemo(
    () => computeWorkoutMetrics(activeWorkout.exercises, exerciseMap),
    [activeWorkout.exercises, exerciseMap]
  );

  // Picker modals
  const [pickerMode, setPickerMode] = useState<
    | { kind: "closed" }
    | { kind: "add" }
    | { kind: "swap"; workoutExerciseId: string }
  >({ kind: "closed" });

  // Gym utilities modal
  const [utilitiesState, setUtilitiesState] = useState<{
    open: boolean;
    tab: "plates" | "warmup";
    workoutExerciseId?: string;
    workingWeight?: number;
    exerciseName?: string;
  }>({ open: false, tab: "plates" });

  // UI toggles
  const [showSessionNotes, setShowSessionNotes] = useState(
    Boolean(activeWorkout.notes)
  );
  const [expandedExerciseNotes, setExpandedExerciseNotes] = useState<
    Record<string, boolean>
  >({});
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);
  const [finishModalOpen, setFinishModalOpen] = useState(false);
  const [updateRoutineOnSave, setUpdateRoutineOnSave] = useState(false);

  // Rest timer state
  const [restRemaining, setRestRemaining] = useState<number>(0);
  const [restTotal, setRestTotal] = useState<number>(
    preferences.defaultRestSeconds
  );
  const [restRunning, setRestRunning] = useState<boolean>(false);
  const [restMinimized, setRestMinimized] = useState<boolean>(false);
  const [restFinishedAlert, setRestFinishedAlert] = useState<boolean>(false);

  // Tick rest countdown
  useEffect(() => {
    if (!restRunning || restRemaining <= 0) return;
    const timer = window.setInterval(() => {
      setRestRemaining((prev) => {
        if (prev <= 1) {
          setRestRunning(false);
          setRestFinishedAlert(true);
          if (preferences.soundAlerts) {
            playTimerAlert();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [restRunning, restRemaining, preferences.soundAlerts]);

  const startRestCountdown = (seconds: number) => {
    const dur = Math.max(10, seconds);
    setRestTotal(dur);
    setRestRemaining(dur);
    setRestRunning(true);
    setRestMinimized(false);
    setRestFinishedAlert(false);
  };

  // Preview PRs dynamically when Finish modal is open
  const previewPrs = useMemo(() => {
    if (!finishModalOpen) return [];
    const completedOnly = activeWorkout.exercises
      .map((ex, idx) => ({
        ...ex,
        order: idx,
        sets: ex.sets.filter((s) => s.completed),
      }))
      .filter((ex) => ex.sets.length > 0);
    return detectWorkoutPRs(
      activeWorkout.id,
      completedOnly,
      previousWorkouts,
      exerciseMap,
      preferences,
      new Date().toISOString()
    );
  }, [
    finishModalOpen,
    activeWorkout,
    previousWorkouts,
    exerciseMap,
    preferences,
  ]);

  const handleAddExercise = (exercise: Exercise) => {
    const prevSets = getPreviousExerciseSets(previousWorkouts, exercise.id);
    const defaultSetCount = prevSets.length > 0 ? Math.min(prevSets.length, 3) : 3;
    const sets: LoggedSet[] = Array.from({ length: defaultSetCount }).map(
      (_, idx) => ({
        id: createFitnessId("set"),
        type: "normal",
        weight: prevSets[idx]?.weight,
        reps: prevSets[idx]?.reps,
        durationSec: prevSets[idx]?.durationSec,
        distance: prevSets[idx]?.distance,
        completed: false,
      })
    );

    onUpdateWorkout((curr) => ({
      ...curr,
      exercises: [
        ...curr.exercises,
        {
          id: createFitnessId("wex"),
          exerciseId: exercise.id,
          order: curr.exercises.length,
          restSeconds: preferences.defaultRestSeconds,
          sets,
        },
      ],
    }));
  };

  const handleSwapExercise = (workoutExerciseId: string, nextEx: Exercise) => {
    onUpdateWorkout((curr) => ({
      ...curr,
      exercises: curr.exercises.map((item) =>
        item.id === workoutExerciseId
          ? { ...item, exerciseId: nextEx.id }
          : item
      ),
    }));
  };

  const handleMoveExercise = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    onUpdateWorkout((curr) => {
      if (target < 0 || target >= curr.exercises.length) return curr;
      const copy = [...curr.exercises];
      const [removed] = copy.splice(index, 1);
      copy.splice(target, 0, removed);
      return {
        ...curr,
        exercises: copy.map((ex, idx) => ({ ...ex, order: idx })),
      };
    });
  };

  const handleRemoveExercise = (workoutExerciseId: string) => {
    onUpdateWorkout((curr) => ({
      ...curr,
      exercises: curr.exercises
        .filter((e) => e.id !== workoutExerciseId)
        .map((e, idx) => ({ ...e, order: idx })),
    }));
  };

  const handleAddSet = (workoutExerciseId: string) => {
    onUpdateWorkout((curr) => ({
      ...curr,
      exercises: curr.exercises.map((ex) => {
        if (ex.id !== workoutExerciseId) return ex;
        const last = ex.sets[ex.sets.length - 1];
        const nextSet: LoggedSet = {
          id: createFitnessId("set"),
          type: "normal",
          weight: last?.weight,
          reps: last?.reps,
          durationSec: last?.durationSec,
          distance: last?.distance,
          completed: false,
        };
        return { ...ex, sets: [...ex.sets, nextSet] };
      }),
    }));
  };

  const handleInsertWarmups = (
    workoutExerciseId: string,
    warmups: GeneratedWarmupSet[]
  ) => {
    onUpdateWorkout((curr) => ({
      ...curr,
      exercises: curr.exercises.map((ex) => {
        if (ex.id !== workoutExerciseId) return ex;
        const warmupLogs: LoggedSet[] = warmups.map((w) => ({
          id: createFitnessId("set"),
          type: "warmup",
          weight: w.weight,
          reps: w.reps,
          completed: false,
        }));
        return {
          ...ex,
          sets: [...warmupLogs, ...ex.sets],
        };
      }),
    }));
  };

  const handleUpdateSet = (
    workoutExerciseId: string,
    setId: string,
    patch: Partial<LoggedSet>,
    triggerRestForSec?: number
  ) => {
    onUpdateWorkout((curr) => ({
      ...curr,
      exercises: curr.exercises.map((ex) => {
        if (ex.id !== workoutExerciseId) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
        };
      }),
    }));

    if (
      patch.completed === true &&
      preferences.autoStartRestTimer &&
      triggerRestForSec &&
      triggerRestForSec > 0
    ) {
      startRestCountdown(triggerRestForSec);
    }
  };

  const handleDeleteSet = (workoutExerciseId: string, setId: string) => {
    onUpdateWorkout((curr) => ({
      ...curr,
      exercises: curr.exercises.map((ex) => {
        if (ex.id !== workoutExerciseId) return ex;
        return {
          ...ex,
          sets: ex.sets.filter((s) => s.id !== setId),
        };
      }),
    }));
  };

  const handleCycleSetType = (
    workoutExerciseId: string,
    setId: string,
    currentType: SetType
  ) => {
    const idx = SET_TYPE_CYCLE.indexOf(currentType);
    const nextType = SET_TYPE_CYCLE[(idx + 1) % SET_TYPE_CYCLE.length];
    handleUpdateSet(workoutExerciseId, setId, { type: nextType });
  };

  const handleConfirmFinish = () => {
    setFinishModalOpen(false);
    onFinish({ updateBaseRoutine: updateRoutineOnSave });
  };

  const barbellWeight =
    preferences.weightUnit === "kg"
      ? preferences.barbellWeightKg
      : preferences.barbellWeightLbs;
  const availablePlates =
    preferences.weightUnit === "kg"
      ? preferences.availablePlatesKg
      : preferences.availablePlatesLbs;

  return (
    <div className="flex flex-col gap-[var(--spacing-2xl)] pb-28">
      {/* Live Session Sticky Header */}
      <div className="sticky top-16 z-20 rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)]/95 p-[var(--spacing-2xl)] shadow-[var(--shadow-md)] backdrop-blur-[var(--blur-md)] lg:top-4">
        <div className="flex flex-col gap-[var(--spacing-xl)]">
          <div className="flex flex-col justify-between gap-[var(--spacing-lg)] lg:flex-row lg:items-center">
            <div className="flex min-w-0 flex-1 flex-col gap-[var(--spacing-sm)]">
              <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
                <Badge size="sm" color="success" dot>
                  Live Session
                </Badge>
                <span className="inline-flex items-center gap-[var(--spacing-xs)] rounded-[var(--radius-md)] bg-[var(--bg-secondary)] px-[var(--spacing-md)] py-[var(--spacing-xxs)] type-text-sm-semibold tabular-nums text-[var(--text-primary)]">
                  <Clock className="h-3.5 w-3.5 text-[var(--fg-brand-primary)]" aria-hidden="true" />
                  {formatDurationClock(elapsedSeconds)}
                </span>
                <span className="type-text-sm-medium text-[var(--text-tertiary)]">
                  {metrics.completedSetsCount} sets
                </span>
                <span className="type-text-sm-medium text-[var(--text-tertiary)]">
                  {formatVolume(metrics.totalVolume, preferences.weightUnit)}
                </span>
              </div>

              <input
                type="text"
                aria-label="Workout session title"
                value={activeWorkout.name}
                onChange={(e) =>
                  onUpdateWorkout((c) => ({ ...c, name: e.target.value }))
                }
                className="w-full truncate bg-transparent type-display-xs-semibold text-[var(--text-primary)] outline-none focus:underline"
                placeholder="Workout Name"
              />
            </div>

            {/* Session Controls */}
            <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
              <Button
                size="sm"
                hierarchy="secondary-gray"
                onClick={() => setShowSessionNotes((v) => !v)}
                iconLeading={<StickyNote className="h-4 w-4" aria-hidden="true" />}
              >
                Notes
              </Button>
              <Button
                size="sm"
                hierarchy="secondary-gray"
                onClick={() =>
                  setUtilitiesState({ open: true, tab: "plates" })
                }
                iconLeading={<Calculator className="h-4 w-4" aria-hidden="true" />}
              >
                Plates &amp; Warm-up
              </Button>
              <Button
                size="sm"
                hierarchy="secondary-gray"
                onClick={onMinimize}
                iconLeading={<Minimize2 className="h-4 w-4" aria-hidden="true" />}
              >
                Minimize
              </Button>
              <Button
                size="sm"
                hierarchy="secondary-gray"
                destructive
                onClick={() => setDiscardConfirmOpen(true)}
              >
                Discard
              </Button>
              <Button
                size="md"
                hierarchy="primary"
                onClick={() => setFinishModalOpen(true)}
                iconLeading={<Check className="h-4 w-4" aria-hidden="true" />}
              >
                Finish Workout
              </Button>
            </div>
          </div>

          {showSessionNotes && (
            <Input
              aria-label="Workout session notes"
              placeholder="Add overall workout notes (sleep, energy, cues)..."
              value={activeWorkout.notes ?? ""}
              onChange={(e) =>
                onUpdateWorkout((c) => ({ ...c, notes: e.target.value }))
              }
            />
          )}
        </div>
      </div>

      {/* Exercises List */}
      {activeWorkout.exercises.length === 0 ? (
        <EmptyState
          icon={<Flame className="h-6 w-6" aria-hidden="true" />}
          title="Your workout is ready"
          description="Add your first exercise from the 60+ movement library to begin logging sets, reps, and live rest timers."
          actions={
            <Button
              size="lg"
              hierarchy="primary"
              onClick={() => setPickerMode({ kind: "add" })}
              iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
            >
              Add Exercise
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-[var(--spacing-2xl)]">
          {activeWorkout.exercises.map((exLog, exIndex) => {
            const exercise = exerciseMap.get(exLog.exerciseId);
            const trackingType = exercise?.trackingType ?? "weight_reps";
            const previousSets = getPreviousExerciseSets(
              previousWorkouts,
              exLog.exerciseId
            );
            const notesOpen =
              expandedExerciseNotes[exLog.id] ?? Boolean(exLog.notes);

            // Detect highest entered working weight for warm-up generator convenience
            const candidateWorkingWeight = exLog.sets.reduce((max, s) => {
              if (s.type !== "warmup" && (s.weight ?? 0) > max) {
                return s.weight ?? 0;
              }
              return max;
            }, 0);

            return (
              <section
                key={exLog.id}
                className={cn(
                  "flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border bg-[var(--bg-primary)] p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)]",
                  exLog.supersetGroupId
                    ? "border-l-4 border-[var(--border-secondary)] border-l-[var(--bg-brand-solid)]"
                    : "border-[var(--border-secondary)]"
                )}
              >
                {/* Exercise Card Header */}
                <div className="flex flex-col justify-between gap-[var(--spacing-lg)] md:flex-row md:items-start">
                  <div className="flex flex-col gap-[var(--spacing-xs)]">
                    <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
                      <span className="type-text-lg-semibold text-[var(--text-primary)]">
                        {exercise?.name ?? "Unknown Exercise"}
                      </span>
                      {exercise && (
                        <Badge size="sm" color="gray">
                          {exercise.primaryMuscle} · {exercise.equipment}
                        </Badge>
                      )}
                      {exLog.supersetGroupId && (
                        <Badge size="sm" color="brand">
                          Superset {exLog.supersetGroupId}
                        </Badge>
                      )}
                    </div>
                    {exercise?.notes && (
                      <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                        Form cue: {exercise.notes}
                      </p>
                    )}
                  </div>

                  {/* Exercise Controls */}
                  <div className="flex flex-wrap items-center gap-[var(--spacing-sm)]">
                    <Select
                      aria-label="Rest timer duration"
                      value={String(exLog.restSeconds)}
                      onChange={(e) => {
                        const sec = Number(e.target.value);
                        onUpdateWorkout((c) => ({
                          ...c,
                          exercises: c.exercises.map((item) =>
                            item.id === exLog.id
                              ? { ...item, restSeconds: sec }
                              : item
                          ),
                        }));
                      }}
                      className="w-[104px]"
                    >
                      {REST_PRESET_SECONDS.map((sec) => (
                        <option key={sec} value={sec}>
                          Rest {formatDurationVerbose(sec)}
                        </option>
                      ))}
                    </Select>

                    <Select
                      aria-label="Superset group"
                      value={exLog.supersetGroupId ?? ""}
                      onChange={(e) => {
                        const grp = e.target.value || undefined;
                        onUpdateWorkout((c) => ({
                          ...c,
                          exercises: c.exercises.map((item) =>
                            item.id === exLog.id
                              ? { ...item, supersetGroupId: grp }
                              : item
                          ),
                        }));
                      }}
                      className="w-[116px]"
                    >
                      {SUPERSET_OPTIONS.map((opt) => (
                        <option key={opt || "none"} value={opt}>
                          {opt ? `Superset ${opt}` : "No Superset"}
                        </option>
                      ))}
                    </Select>

                    {trackingType === "weight_reps" && (
                      <Button
                        size="sm"
                        hierarchy="secondary-gray"
                        onClick={() =>
                          setUtilitiesState({
                            open: true,
                            tab: "warmup",
                            workoutExerciseId: exLog.id,
                            workingWeight: candidateWorkingWeight || undefined,
                            exerciseName: exercise?.name,
                          })
                        }
                        iconLeading={<Flame className="h-3.5 w-3.5" aria-hidden="true" />}
                      >
                        Warm-up
                      </Button>
                    )}

                    <Button
                      size="sm"
                      hierarchy="secondary-gray"
                      onClick={() =>
                        setPickerMode({
                          kind: "swap",
                          workoutExerciseId: exLog.id,
                        })
                      }
                      aria-label="Swap exercise"
                      title="Swap exercise"
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>

                    <Button
                      size="sm"
                      hierarchy="secondary-gray"
                      onClick={() =>
                        setExpandedExerciseNotes((prev) => ({
                          ...prev,
                          [exLog.id]: !notesOpen,
                        }))
                      }
                      aria-label="Toggle exercise note"
                      title="Toggle exercise note"
                    >
                      <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>

                    <Button
                      size="sm"
                      hierarchy="secondary-gray"
                      disabled={exIndex === 0}
                      onClick={() => handleMoveExercise(exIndex, -1)}
                      aria-label="Move exercise up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      size="sm"
                      hierarchy="secondary-gray"
                      disabled={exIndex === activeWorkout.exercises.length - 1}
                      onClick={() => handleMoveExercise(exIndex, 1)}
                      aria-label="Move exercise down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      size="sm"
                      hierarchy="secondary-gray"
                      destructive
                      onClick={() => handleRemoveExercise(exLog.id)}
                      aria-label="Remove exercise"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>

                {notesOpen && (
                  <Input
                    inputSize="sm"
                    placeholder="Exercise note for this session (e.g., pin height 4, belt on last 2 sets)..."
                    value={exLog.notes ?? ""}
                    onChange={(e) =>
                      onUpdateWorkout((c) => ({
                        ...c,
                        exercises: c.exercises.map((item) =>
                          item.id === exLog.id
                            ? { ...item, notes: e.target.value }
                            : item
                        ),
                      }))
                    }
                  />
                )}

                {/* Sets Grid */}
                <div className="flex flex-col gap-[var(--spacing-md)]">
                  {/* Column Headers (desktop/tablet) */}
                  <div className="hidden grid-cols-12 items-center gap-[var(--spacing-md)] px-[var(--spacing-sm)] type-text-xs-semibold uppercase tracking-wider text-[var(--text-quarterary)] sm:grid">
                    <div className="col-span-1 text-center">Set</div>
                    <div className="col-span-3">Previous</div>
                    {trackingType === "weight_reps" ||
                    trackingType === "bodyweight_assisted" ? (
                      <>
                        <div className="col-span-2">
                          {trackingType === "bodyweight_assisted"
                            ? `±${preferences.weightUnit}`
                            : preferences.weightUnit}
                        </div>
                        <div className="col-span-2">Reps</div>
                      </>
                    ) : trackingType === "duration" ? (
                      <div className="col-span-4">Seconds</div>
                    ) : (
                      <>
                        <div className="col-span-2">
                          {preferences.distanceUnit}
                        </div>
                        <div className="col-span-2">Sec</div>
                      </>
                    )}
                    {preferences.showRpeColumn && (
                      <div className="col-span-2">RPE</div>
                    )}
                    <div
                      className={cn(
                        "text-right",
                        preferences.showRpeColumn ? "col-span-2" : "col-span-4"
                      )}
                    >
                      Done
                    </div>
                  </div>

                  {exLog.sets.map((setItem, sIdx) => {
                    const prevSet = previousSets[sIdx];
                    const typeMeta = SET_TYPE_META[setItem.type];
                    const workingIndex = exLog.sets
                      .slice(0, sIdx + 1)
                      .filter((s) => s.type !== "warmup").length;
                    const displayLabel =
                      setItem.type === "normal"
                        ? String(workingIndex)
                        : typeMeta.code;

                    return (
                      <div
                        key={setItem.id}
                        className={cn(
                          "grid grid-cols-12 items-center gap-[var(--spacing-md)] rounded-[var(--radius-lg)] border p-[var(--spacing-md)] transition-colors",
                          setItem.completed
                            ? "border-[var(--utility-success-200)] bg-[var(--utility-success-50)]/60"
                            : "border-[var(--border-secondary)] bg-[var(--bg-secondary)]"
                        )}
                      >
                        {/* Set Type / Number Pill */}
                        <div className="col-span-2 flex justify-center sm:col-span-1">
                          <button
                            type="button"
                            onClick={() =>
                              handleCycleSetType(
                                exLog.id,
                                setItem.id,
                                setItem.type
                              )
                            }
                            title={`${typeMeta.label} — click to cycle (Normal / Warm-up / Drop / Failure)`}
                            className={cn(
                              "flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] border type-text-sm-semibold transition-colors cursor-pointer",
                              setItem.type === "warmup" &&
                                "border-[var(--utility-warning-200)] bg-[var(--utility-warning-50)] text-[var(--utility-warning-700)]",
                              setItem.type === "drop" &&
                                "border-[var(--utility-blue-200)] bg-[var(--utility-blue-50)] text-[var(--utility-blue-700)]",
                              setItem.type === "failure" &&
                                "border-[var(--utility-error-200)] bg-[var(--utility-error-50)] text-[var(--utility-error-700)]",
                              setItem.type === "normal" &&
                                "border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
                            )}
                          >
                            {displayLabel}
                          </button>
                        </div>

                        {/* Previous Reference (click to fill) */}
                        <div className="col-span-4 sm:col-span-3">
                          <button
                            type="button"
                            disabled={!prevSet}
                            onClick={() => {
                              if (!prevSet) return;
                              handleUpdateSet(exLog.id, setItem.id, {
                                weight: prevSet.weight,
                                reps: prevSet.reps,
                                durationSec: prevSet.durationSec,
                                distance: prevSet.distance,
                              });
                            }}
                            className={cn(
                              "w-full truncate rounded-[var(--radius-md)] px-[var(--spacing-sm)] py-[var(--spacing-xs)] text-left type-text-xs-medium",
                              prevSet
                                ? "text-[var(--text-secondary)] hover:bg-[var(--bg-primary_hover)] cursor-pointer"
                                : "text-[var(--text-quarterary)] cursor-default"
                            )}
                            title={
                              prevSet ? "Click to copy previous performance" : ""
                            }
                          >
                            <span className="mr-1 text-[var(--text-quarterary)] sm:hidden">
                              Prev:{" "}
                            </span>
                            {formatPreviousSetSummary(
                              prevSet,
                              trackingType,
                              preferences.weightUnit,
                              preferences.distanceUnit
                            )}
                          </button>
                        </div>

                        {/* Metric Inputs */}
                        {trackingType === "weight_reps" ||
                        trackingType === "bodyweight_assisted" ? (
                          <>
                            <div className="col-span-3 sm:col-span-2">
                              <input
                                type="number"
                                inputMode="decimal"
                                step="0.5"
                                aria-label={`Set ${sIdx + 1} weight`}
                                placeholder={
                                  trackingType === "bodyweight_assisted"
                                    ? "0"
                                    : preferences.weightUnit
                                }
                                value={setItem.weight ?? ""}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  handleUpdateSet(exLog.id, setItem.id, {
                                    weight: raw === "" ? undefined : Number(raw),
                                  });
                                }}
                                className="h-11 w-full rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-primary)] px-[var(--spacing-md)] text-center type-text-md-semibold tabular-nums text-[var(--text-primary)] outline-none focus:border-[var(--border-brand)]"
                              />
                            </div>
                            <div className="col-span-3 sm:col-span-2">
                              <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                aria-label={`Set ${sIdx + 1} reps`}
                                placeholder="reps"
                                value={setItem.reps ?? ""}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  handleUpdateSet(exLog.id, setItem.id, {
                                    reps: raw === "" ? undefined : Number(raw),
                                  });
                                }}
                                className="h-11 w-full rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-primary)] px-[var(--spacing-md)] text-center type-text-md-semibold tabular-nums text-[var(--text-primary)] outline-none focus:border-[var(--border-brand)]"
                              />
                            </div>
                          </>
                        ) : trackingType === "duration" ? (
                          <div className="col-span-6 sm:col-span-4">
                            <input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              aria-label={`Set ${sIdx + 1} duration in seconds`}
                              placeholder="sec"
                              value={setItem.durationSec ?? ""}
                              onChange={(e) => {
                                const raw = e.target.value;
                                handleUpdateSet(exLog.id, setItem.id, {
                                  durationSec:
                                    raw === "" ? undefined : Number(raw),
                                });
                              }}
                              className="h-11 w-full rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-primary)] px-[var(--spacing-md)] text-center type-text-md-semibold tabular-nums text-[var(--text-primary)] outline-none focus:border-[var(--border-brand)]"
                            />
                          </div>
                        ) : (
                          <>
                            <div className="col-span-3 sm:col-span-2">
                              <input
                                type="number"
                                inputMode="decimal"
                                step="0.1"
                                min={0}
                                aria-label={`Set ${sIdx + 1} distance`}
                                placeholder={preferences.distanceUnit}
                                value={setItem.distance ?? ""}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  handleUpdateSet(exLog.id, setItem.id, {
                                    distance:
                                      raw === "" ? undefined : Number(raw),
                                  });
                                }}
                                className="h-11 w-full rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-primary)] px-[var(--spacing-md)] text-center type-text-md-semibold tabular-nums text-[var(--text-primary)] outline-none focus:border-[var(--border-brand)]"
                              />
                            </div>
                            <div className="col-span-3 sm:col-span-2">
                              <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                aria-label={`Set ${sIdx + 1} duration seconds`}
                                placeholder="sec"
                                value={setItem.durationSec ?? ""}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  handleUpdateSet(exLog.id, setItem.id, {
                                    durationSec:
                                      raw === "" ? undefined : Number(raw),
                                  });
                                }}
                                className="h-11 w-full rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-primary)] px-[var(--spacing-md)] text-center type-text-md-semibold tabular-nums text-[var(--text-primary)] outline-none focus:border-[var(--border-brand)]"
                              />
                            </div>
                          </>
                        )}

                        {/* Optional RPE */}
                        {preferences.showRpeColumn && (
                          <div className="col-span-6 sm:col-span-2">
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.5"
                              min={1}
                              max={10}
                              aria-label={`Set ${sIdx + 1} RPE`}
                              placeholder="RPE"
                              value={setItem.rpe ?? ""}
                              onChange={(e) => {
                                const raw = e.target.value;
                                handleUpdateSet(exLog.id, setItem.id, {
                                  rpe: raw === "" ? undefined : Number(raw),
                                });
                              }}
                              className="h-11 w-full rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-primary)] px-[var(--spacing-sm)] text-center type-text-sm-medium tabular-nums text-[var(--text-primary)] outline-none focus:border-[var(--border-brand)]"
                            />
                          </div>
                        )}

                        {/* Complete + Delete Actions */}
                        <div
                          className={cn(
                            "flex items-center justify-end gap-[var(--spacing-sm)]",
                            preferences.showRpeColumn
                              ? "col-span-6 sm:col-span-2"
                              : "col-span-12 sm:col-span-4"
                          )}
                        >
                          <button
                            type="button"
                            aria-label={
                              setItem.completed
                                ? "Mark set incomplete"
                                : "Complete set"
                            }
                            onClick={() =>
                              handleUpdateSet(
                                exLog.id,
                                setItem.id,
                                { completed: !setItem.completed },
                                !setItem.completed ? exLog.restSeconds : undefined
                              )
                            }
                            className={cn(
                              "flex h-11 min-w-[44px] flex-1 items-center justify-center rounded-[var(--radius-md)] border transition-colors cursor-pointer sm:flex-initial sm:px-[var(--spacing-lg)]",
                              setItem.completed
                                ? "border-[var(--utility-success-500)] bg-[var(--utility-success-500)] text-white"
                                : "border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--fg-tertiary)] hover:bg-[var(--bg-primary_hover)]"
                            )}
                          >
                            <Check className="h-5 w-5" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            aria-label={`Delete set ${sIdx + 1}`}
                            onClick={() => handleDeleteSet(exLog.id, setItem.id)}
                            className="flex h-11 w-10 items-center justify-center rounded-[var(--radius-md)] text-[var(--fg-quarterary)] transition-colors hover:bg-[var(--bg-error-primary)] hover:text-[var(--fg-error-primary)] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)] pt-[var(--spacing-xs)]">
                    <Button
                      size="sm"
                      hierarchy="secondary-gray"
                      onClick={() => handleAddSet(exLog.id)}
                      iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
                    >
                      Add Set
                    </Button>

                    <div className="flex items-center gap-[var(--spacing-lg)]">
                      <button
                        type="button"
                        onClick={() => startRestCountdown(exLog.restSeconds)}
                        className="inline-flex items-center gap-[var(--spacing-xs)] type-text-xs-semibold text-[var(--text-brand-secondary)] hover:underline cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Start {formatDurationVerbose(exLog.restSeconds)} Rest
                      </button>
                      {exLog.supersetGroupId && (
                        <span className="inline-flex items-center gap-1 type-text-xs-medium text-[var(--text-tertiary)]">
                          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Paired in Superset {exLog.supersetGroupId}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            );
          })}

          <div className="flex justify-center">
            <Button
              size="lg"
              hierarchy="secondary-color"
              onClick={() => setPickerMode({ kind: "add" })}
              iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
            >
              Add Another Exercise
            </Button>
          </div>
        </div>
      )}

      {/* Floating Collapsible Auto Rest Timer */}
      {(restRunning || restRemaining > 0 || restFinishedAlert) && (
        <div className="fixed bottom-4 right-4 z-40 w-[calc(100vw-2rem)] max-w-sm rounded-[var(--radius-xl)] border border-[var(--utility-brand-200)] bg-[var(--bg-primary)] p-[var(--spacing-xl)] shadow-[var(--shadow-xl)]">
          <div className="flex items-center justify-between gap-[var(--spacing-md)]">
            <div className="flex items-center gap-[var(--spacing-md)]">
              <div
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-[var(--radius-lg)]",
                  restFinishedAlert
                    ? "bg-[var(--utility-success-500)] text-white animate-pulse"
                    : "bg-[var(--bg-brand-solid)] text-white"
                )}
              >
                <BellRing className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="type-text-xs-medium text-[var(--text-tertiary)]">
                  {restFinishedAlert ? "Rest Complete — Next Set!" : "Rest Timer"}
                </p>
                <p className="type-display-xs-semibold tabular-nums text-[var(--text-primary)]">
                  {formatDurationClock(restRemaining)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-[var(--spacing-xs)]">
              <Button
                size="sm"
                hierarchy="tertiary-gray"
                onClick={() => setRestMinimized((v) => !v)}
                aria-label="Toggle timer details"
              >
                {restMinimized ? (
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                )}
              </Button>
            </div>
          </div>

          {!restMinimized && (
            <div className="mt-[var(--spacing-lg)] flex flex-col gap-[var(--spacing-lg)]">
              <div className="h-2 w-full overflow-hidden rounded-[var(--radius-full)] bg-[var(--bg-tertiary)]">
                <div
                  className="h-full rounded-[var(--radius-full)] bg-[var(--bg-brand-solid)] transition-all duration-300"
                  style={{
                    width: `${
                      restTotal > 0
                        ? Math.round((restRemaining / restTotal) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-sm)]">
                <div className="flex items-center gap-[var(--spacing-sm)]">
                  <Button
                    size="sm"
                    hierarchy="secondary-gray"
                    onClick={() =>
                      setRestRemaining((r) => Math.max(0, r - 15))
                    }
                  >
                    -15s
                  </Button>
                  <Button
                    size="sm"
                    hierarchy="secondary-gray"
                    onClick={() => {
                      setRestRemaining((r) => r + 15);
                      setRestTotal((t) => Math.max(t, restRemaining + 15));
                    }}
                  >
                    +15s
                  </Button>
                </div>

                <div className="flex items-center gap-[var(--spacing-sm)]">
                  {restRemaining > 0 && (
                    <Button
                      size="sm"
                      hierarchy="secondary-color"
                      onClick={() => setRestRunning((r) => !r)}
                    >
                      {restRunning ? (
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    hierarchy="secondary-gray"
                    onClick={() => {
                      setRestRunning(false);
                      setRestRemaining(0);
                      setRestFinishedAlert(false);
                    }}
                  >
                    {restFinishedAlert ? "Dismiss" : "Skip"}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Exercise Picker Modal */}
      <ExercisePickerModal
        open={pickerMode.kind !== "closed"}
        onClose={() => setPickerMode({ kind: "closed" })}
        exercises={exercises}
        title={pickerMode.kind === "swap" ? "Swap Exercise" : "Add Exercise"}
        description={
          pickerMode.kind === "swap"
            ? "Replace this exercise while keeping your logged sets."
            : "Choose an exercise from your library or create a custom one."
        }
        onCreateCustomExercise={onCreateCustomExercise}
        onSelect={(ex) => {
          if (pickerMode.kind === "swap") {
            handleSwapExercise(pickerMode.workoutExerciseId, ex);
          } else {
            handleAddExercise(ex);
          }
        }}
      />

      {/* Gym Utilities Modal (Plates & Warmups) */}
      {utilitiesState.open && (
        <GymUtilitiesModal
          open={utilitiesState.open}
          onClose={() => setUtilitiesState({ open: false, tab: "plates" })}
          initialTab={utilitiesState.tab}
          weightUnit={preferences.weightUnit}
          barbellWeight={barbellWeight}
          availablePlates={availablePlates}
          initialWorkingWeight={utilitiesState.workingWeight}
          targetExerciseName={utilitiesState.exerciseName}
          onInsertWarmupSets={
            utilitiesState.workoutExerciseId
              ? (warmups) =>
                  handleInsertWarmups(
                    utilitiesState.workoutExerciseId!,
                    warmups
                  )
              : undefined
          }
        />
      )}

      {/* Discard Confirmation Modal */}
      <Modal
        open={discardConfirmOpen}
        onClose={() => setDiscardConfirmOpen(false)}
        title="Discard Active Workout?"
        description="All uncompleted and completed sets in this session will be deleted and not saved to history."
        footer={
          <>
            <Button
              size="md"
              hierarchy="secondary-gray"
              onClick={() => setDiscardConfirmOpen(false)}
            >
              Keep Training
            </Button>
            <Button
              size="md"
              hierarchy="primary"
              destructive
              onClick={() => {
                setDiscardConfirmOpen(false);
                onDiscard();
              }}
            >
              Discard Session
            </Button>
          </>
        }
      >
        <p className="type-text-sm-regular text-[var(--text-tertiary)]">
          If you want to switch tabs without losing progress, choose{" "}
          <strong>Minimize</strong> instead.
        </p>
      </Modal>

      {/* Finish Review Modal */}
      <Modal
        open={finishModalOpen}
        onClose={() => setFinishModalOpen(false)}
        title="Complete Workout?"
        description="Review your session totals and newly detected Personal Records before saving."
        maxWidthClass="max-w-[var(--width-md)]"
        footer={
          <>
            <Button
              size="md"
              hierarchy="secondary-gray"
              onClick={() => setFinishModalOpen(false)}
            >
              Back to Workout
            </Button>
            <Button
              size="md"
              hierarchy="primary"
              disabled={metrics.completedSetsCount === 0}
              onClick={handleConfirmFinish}
            >
              Save Workout
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-[var(--spacing-xl)]">
          <div className="grid grid-cols-3 gap-[var(--spacing-md)]">
            <div className="rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]">
              <p className="type-text-xs-medium text-[var(--text-tertiary)]">
                Duration
              </p>
              <p className="type-text-lg-semibold text-[var(--text-primary)]">
                {formatDurationVerbose(elapsedSeconds)}
              </p>
            </div>
            <div className="rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]">
              <p className="type-text-xs-medium text-[var(--text-tertiary)]">
                Volume
              </p>
              <p className="type-text-lg-semibold text-[var(--text-primary)]">
                {formatVolume(metrics.totalVolume, preferences.weightUnit)}
              </p>
            </div>
            <div className="rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]">
              <p className="type-text-xs-medium text-[var(--text-tertiary)]">
                Completed Sets
              </p>
              <p className="type-text-lg-semibold text-[var(--text-primary)]">
                {metrics.completedSetsCount}
              </p>
            </div>
          </div>

          {metrics.completedSetsCount === 0 && (
            <p className="rounded-[var(--radius-md)] border border-[var(--utility-warning-200)] bg-[var(--utility-warning-50)] px-[var(--spacing-lg)] py-[var(--spacing-md)] type-text-sm-medium text-[var(--utility-warning-700)]">
              Check off at least one completed set before saving your workout.
            </p>
          )}

          {previewPrs.length > 0 && (
            <div className="flex flex-col gap-[var(--spacing-md)]">
              <div className="flex items-center gap-[var(--spacing-sm)]">
                <Trophy
                  className="h-4 w-4 text-[var(--utility-warning-600)]"
                  aria-hidden="true"
                />
                <span className="type-text-sm-semibold text-[var(--text-primary)]">
                  {previewPrs.length} New Personal Record
                  {previewPrs.length === 1 ? "" : "s"} Detected!
                </span>
              </div>
              <div className="flex max-h-40 flex-col gap-[var(--spacing-sm)] overflow-y-auto">
                {previewPrs.map((pr) => (
                  <div
                    key={pr.id}
                    className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--utility-warning-200)] bg-[var(--utility-warning-50)] px-[var(--spacing-lg)] py-[var(--spacing-md)]"
                  >
                    <span className="type-text-xs-semibold text-[var(--utility-warning-700)]">
                      {pr.exerciseName} — {PR_KIND_LABELS[pr.kind]}
                    </span>
                    <Badge size="sm" color="warning">
                      {pr.value} {pr.unitLabel}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeWorkout.routineId && (
            <label className="flex items-start gap-[var(--spacing-md)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)] cursor-pointer">
              <input
                type="checkbox"
                checked={updateRoutineOnSave}
                onChange={(e) => setUpdateRoutineOnSave(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[var(--bg-brand-solid)]"
              />
              <div className="flex flex-col">
                <span className="type-text-sm-semibold text-[var(--text-primary)]">
                  Update base routine with logged weights &amp; exercises
                </span>
                <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                  Saves any added/swapped exercises and new target weights back to this routine template.
                </span>
              </div>
            </label>
          )}
        </div>
      </Modal>
    </div>
  );
}
