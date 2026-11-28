"use client";

import {
  CalendarDays,
  Copy,
  Edit3,
  FolderOpen,
  Play,
  Plus,
  Trash2,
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
import {
  DAY_OF_WEEK_LABELS,
  type DayOfWeekKey,
  type Exercise,
  type FitnessPreferences,
  type WeeklySplitEntry,
  type WorkoutRoutine,
} from "../../types/fitness";
import { getPlannedRoutineForToday } from "../../utils/fitness";
import { RoutineEditorModal } from "./routine-editor-modal";

interface RoutinesSplitViewProps {
  routines: WorkoutRoutine[];
  weeklySplit: WeeklySplitEntry[];
  exercises: Exercise[];
  preferences: FitnessPreferences;
  todayIso: string;
  onStartRoutine: (routineId: string) => void;
  onSaveRoutine: (
    input: Omit<WorkoutRoutine, "id" | "createdAt" | "updatedAt"> & {
      id?: string;
    }
  ) => void;
  onDuplicateRoutine: (routineId: string) => void;
  onDeleteRoutine: (routineId: string) => void;
  onUpdateWeeklySplitDay: (
    day: DayOfWeekKey,
    routineId: string | null,
    label?: string
  ) => void;
  onCreateCustomExercise: (
    input: Omit<Exercise, "id" | "isCustom" | "createdAt">
  ) => Exercise;
}

const ORDERED_DAYS: DayOfWeekKey[] = [1, 2, 3, 4, 5, 6, 0];

export function RoutinesSplitView({
  routines,
  weeklySplit,
  exercises,
  preferences,
  todayIso,
  onStartRoutine,
  onSaveRoutine,
  onDuplicateRoutine,
  onDeleteRoutine,
  onUpdateWeeklySplitDay,
  onCreateCustomExercise,
}: RoutinesSplitViewProps) {
  const [subTab, setSubTab] = useState<"routines" | "split">("routines");
  const [folderFilter, setFolderFilter] = useState<string>("all");

  // Modal state with incremented key so form state resets cleanly
  const [editorState, setEditorState] = useState<{
    open: boolean;
    routine: WorkoutRoutine | null;
    key: number;
  }>({ open: false, routine: null, key: 0 });

  const [deleteTarget, setDeleteTarget] = useState<WorkoutRoutine | null>(null);

  const exerciseMap = useMemo(
    () => new Map(exercises.map((e) => [e.id, e])),
    [exercises]
  );

  const folders = useMemo(() => {
    const set = new Set<string>();
    for (const r of routines) {
      if (r.folder) set.add(r.folder);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [routines]);

  const filteredRoutines = useMemo(() => {
    if (folderFilter === "all") return routines;
    return routines.filter((r) => r.folder === folderFilter);
  }, [routines, folderFilter]);

  const todayPlan = useMemo(
    () => getPlannedRoutineForToday(routines, weeklySplit, todayIso),
    [routines, weeklySplit, todayIso]
  );

  return (
    <div className="flex flex-col gap-[var(--spacing-2xl)]">
      {/* Header & Tabs */}
      <div className="flex flex-col justify-between gap-[var(--spacing-lg)] sm:flex-row sm:items-center">
        <div>
          <h2 className="type-display-xs-semibold text-[var(--text-primary)]">
            Workout Routines &amp; Weekly Split
          </h2>
          <p className="type-text-sm-regular text-[var(--text-tertiary)]">
            Organize training templates into folders, link supersets, and map your weekly schedule.
          </p>
        </div>

        <Button
          size="md"
          hierarchy="primary"
          onClick={() =>
            setEditorState((prev) => ({
              open: true,
              routine: null,
              key: prev.key + 1,
            }))
          }
          iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
        >
          New Routine
        </Button>
      </div>

      <Tabs
        value={subTab}
        onChange={setSubTab}
        items={[
          {
            id: "routines",
            label: `Routine Builder (${routines.length})`,
            icon: <FolderOpen className="h-4 w-4" aria-hidden="true" />,
          },
          {
            id: "split",
            label: "Weekly Split Planner",
            icon: <CalendarDays className="h-4 w-4" aria-hidden="true" />,
          },
        ]}
      />

      {subTab === "routines" ? (
        <div className="flex flex-col gap-[var(--spacing-xl)]">
          {/* Folder Filter Pills */}
          {folders.length > 0 && (
            <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
              <button
                type="button"
                onClick={() => setFolderFilter("all")}
                className={cn(
                  "rounded-[var(--radius-full)] border px-[var(--spacing-lg)] py-[var(--spacing-xs)] type-text-xs-semibold transition-colors cursor-pointer",
                  folderFilter === "all"
                    ? "border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)] text-[var(--utility-brand-700)]"
                    : "border-[var(--border-secondary)] bg-[var(--bg-primary)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                )}
              >
                All Folders ({routines.length})
              </button>
              {folders.map((folderName) => {
                const count = routines.filter(
                  (r) => r.folder === folderName
                ).length;
                const active = folderFilter === folderName;
                return (
                  <button
                    key={folderName}
                    type="button"
                    onClick={() => setFolderFilter(folderName)}
                    className={cn(
                      "rounded-[var(--radius-full)] border px-[var(--spacing-lg)] py-[var(--spacing-xs)] type-text-xs-semibold transition-colors cursor-pointer",
                      active
                        ? "border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)] text-[var(--utility-brand-700)]"
                        : "border-[var(--border-secondary)] bg-[var(--bg-primary)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                    )}
                  >
                    {folderName} ({count})
                  </button>
                );
              })}
            </div>
          )}

          {filteredRoutines.length === 0 ? (
            <EmptyState
              icon={<FolderOpen className="h-6 w-6" aria-hidden="true" />}
              title="No workout routines yet"
              description="Build your first Push/Pull/Legs, Upper/Lower, or Full Body template to launch workouts in one tap."
              actions={
                <Button
                  size="md"
                  hierarchy="primary"
                  onClick={() =>
                    setEditorState((prev) => ({
                      open: true,
                      routine: null,
                      key: prev.key + 1,
                    }))
                  }
                  iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
                >
                  Create Routine
                </Button>
              }
            />
          ) : (
            <div className="grid gap-[var(--spacing-2xl)] lg:grid-cols-2">
              {filteredRoutines.map((routine) => {
                const totalSets = routine.exercises.reduce(
                  (sum, e) => sum + e.sets.length,
                  0
                );
                return (
                  <div
                    key={routine.id}
                    className="flex flex-col justify-between gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)]"
                  >
                    <div className="flex flex-col gap-[var(--spacing-lg)]">
                      <div className="flex items-start justify-between gap-[var(--spacing-md)]">
                        <div className="flex flex-col gap-[var(--spacing-xxs)]">
                          <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                            {routine.folder}
                          </span>
                          <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
                            {routine.name}
                          </h3>
                        </div>
                        <Badge size="sm" color={routine.color}>
                          {routine.exercises.length} exercises · {totalSets} sets
                        </Badge>
                      </div>

                      {routine.notes && (
                        <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                          {routine.notes}
                        </p>
                      )}

                      <div className="flex flex-col gap-[var(--spacing-xs)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]">
                        {routine.exercises.length === 0 ? (
                          <span className="type-text-xs-regular text-[var(--text-quarterary)]">
                            Empty template — edit to add exercises
                          </span>
                        ) : (
                          routine.exercises.map((re) => {
                            const ex = exerciseMap.get(re.exerciseId);
                            return (
                              <div
                                key={re.id}
                                className="flex items-center justify-between gap-[var(--spacing-md)] type-text-xs-medium"
                              >
                                <span className="truncate text-[var(--text-primary)]">
                                  {re.supersetGroupId && (
                                    <span className="mr-1.5 text-[var(--text-brand-secondary)]">
                                      [{re.supersetGroupId}]
                                    </span>
                                  )}
                                  {ex?.name ?? "Exercise"}
                                </span>
                                <span className="shrink-0 text-[var(--text-tertiary)]">
                                  {re.sets.length} sets
                                  {re.targetRepRange
                                    ? ` · ${re.targetRepRange} reps`
                                    : ""}
                                </span>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)] border-t border-[var(--border-secondary)] pt-[var(--spacing-lg)]">
                      <Button
                        size="md"
                        hierarchy="primary"
                        onClick={() => onStartRoutine(routine.id)}
                        iconLeading={<Play className="h-4 w-4" aria-hidden="true" />}
                      >
                        Start Workout
                      </Button>

                      <div className="flex items-center gap-[var(--spacing-xs)]">
                        <Button
                          size="sm"
                          hierarchy="secondary-gray"
                          onClick={() =>
                            setEditorState((prev) => ({
                              open: true,
                              routine,
                              key: prev.key + 1,
                            }))
                          }
                          aria-label={`Edit ${routine.name}`}
                          iconLeading={<Edit3 className="h-3.5 w-3.5" aria-hidden="true" />}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          hierarchy="secondary-gray"
                          onClick={() => onDuplicateRoutine(routine.id)}
                          aria-label={`Duplicate ${routine.name}`}
                          title="Duplicate routine"
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          size="sm"
                          hierarchy="secondary-gray"
                          destructive
                          onClick={() => setDeleteTarget(routine)}
                          aria-label={`Delete ${routine.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Weekly Split Planner */
        <div className="flex flex-col gap-[var(--spacing-xl)]">
          <div className="grid gap-[var(--spacing-lg)] md:grid-cols-2 xl:grid-cols-4">
            {ORDERED_DAYS.map((dow) => {
              const slot = weeklySplit.find((s) => s.day === dow) ?? {
                day: dow,
                routineId: null,
                label: "Rest Day",
              };
              const isToday = dow === todayPlan.dayOfWeek;
              const assignedRoutine = slot.routineId
                ? routines.find((r) => r.id === slot.routineId) ?? null
                : null;

              return (
                <div
                  key={dow}
                  className={cn(
                    "flex flex-col justify-between gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)]",
                    isToday
                      ? "border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)]/40"
                      : "border-[var(--border-secondary)] bg-[var(--bg-primary)]"
                  )}
                >
                  <div className="flex flex-col gap-[var(--spacing-md)]">
                    <div className="flex items-center justify-between gap-[var(--spacing-md)]">
                      <span className="type-text-md-semibold text-[var(--text-primary)]">
                        {DAY_OF_WEEK_LABELS[dow].full}
                      </span>
                      {isToday && (
                        <Badge size="sm" color="brand" dot>
                          Today
                        </Badge>
                      )}
                    </div>

                    <Select
                      aria-label={`Schedule for ${DAY_OF_WEEK_LABELS[dow].full}`}
                      value={slot.routineId ?? ""}
                      onChange={(e) => {
                        const val = e.target.value || null;
                        onUpdateWeeklySplitDay(
                          dow,
                          val,
                          val ? undefined : slot.label ?? "Rest Day"
                        );
                      }}
                    >
                      <option value="">Rest / Recovery Day</option>
                      {routines.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </Select>

                    {!assignedRoutine ? (
                      <Input
                        inputSize="sm"
                        aria-label={`Rest label for ${DAY_OF_WEEK_LABELS[dow].full}`}
                        placeholder="Rest / Active Recovery..."
                        value={slot.label ?? "Rest Day"}
                        onChange={(e) =>
                          onUpdateWeeklySplitDay(dow, null, e.target.value)
                        }
                      />
                    ) : (
                      <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                        {assignedRoutine.exercises.length} exercises ·{" "}
                        {assignedRoutine.folder}
                      </p>
                    )}
                  </div>

                  {assignedRoutine && (
                    <Button
                      size="sm"
                      hierarchy={isToday ? "primary" : "secondary-color"}
                      onClick={() => onStartRoutine(assignedRoutine.id)}
                      iconLeading={<Play className="h-3.5 w-3.5" aria-hidden="true" />}
                    >
                      Start {DAY_OF_WEEK_LABELS[dow].short} Workout
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Routine Builder Modal */}
      {editorState.open && (
        <RoutineEditorModal
          key={editorState.key}
          open={editorState.open}
          onClose={() =>
            setEditorState((prev) => ({ ...prev, open: false }))
          }
          routine={editorState.routine}
          existingFolders={folders}
          exercises={exercises}
          preferences={preferences}
          onSave={onSaveRoutine}
          onCreateCustomExercise={onCreateCustomExercise}
        />
      )}

      {/* Delete Routine Confirm Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Routine?"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.name}" from your saved templates? Completed workouts in your history will not be affected.`
            : ""
        }
        footer={
          <>
            <Button
              size="md"
              hierarchy="secondary-gray"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              size="md"
              hierarchy="primary"
              destructive
              onClick={() => {
                if (deleteTarget) onDeleteRoutine(deleteTarget.id);
                setDeleteTarget(null);
              }}
            >
              Delete Routine
            </Button>
          </>
        }
      >
        <p className="type-text-sm-regular text-[var(--text-tertiary)]">
          Any day in your Weekly Split assigned to this routine will switch back to a Rest Day.
        </p>
      </Modal>
    </div>
  );
}
