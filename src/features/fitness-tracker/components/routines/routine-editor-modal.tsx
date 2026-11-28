"use client";

import { ArrowDown, ArrowUp, Link2, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, Input, Modal, Select } from "@/components/ui";
import type { BadgeColor } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { createFitnessId } from "../../storage/store";
import {
  SET_TYPE_META,
  type Exercise,
  type FitnessPreferences,
  type RoutineExercise,
  type RoutineSetTemplate,
  type SetType,
  type WorkoutRoutine,
} from "../../types/fitness";
import { formatDurationVerbose } from "../../utils/fitness";
import { ExercisePickerModal } from "../workout/exercise-picker-modal";

interface RoutineEditorModalProps {
  open: boolean;
  onClose: () => void;
  routine: WorkoutRoutine | null;
  existingFolders: string[];
  exercises: Exercise[];
  preferences: FitnessPreferences;
  onSave: (
    input: Omit<WorkoutRoutine, "id" | "createdAt" | "updatedAt"> & {
      id?: string;
    }
  ) => void;
  onCreateCustomExercise: (
    input: Omit<Exercise, "id" | "isCustom" | "createdAt">
  ) => Exercise;
}

const COLOR_CHOICES: Array<{ value: BadgeColor; label: string }> = [
  { value: "brand", label: "Brand Purple" },
  { value: "blue", label: "Blue" },
  { value: "success", label: "Green" },
  { value: "warning", label: "Amber" },
  { value: "orange", label: "Orange" },
  { value: "pink", label: "Pink" },
  { value: "indigo", label: "Indigo" },
];

const REST_CHOICES = [30, 45, 60, 90, 120, 150, 180, 240];
const SUPERSET_CHOICES = ["", "A", "B", "C", "D"];
const SET_TYPE_CYCLE: SetType[] = ["normal", "warmup", "drop", "failure"];

export function RoutineEditorModal({
  open,
  onClose,
  routine,
  existingFolders,
  exercises,
  preferences,
  onSave,
  onCreateCustomExercise,
}: RoutineEditorModalProps) {
  const exerciseMap = useMemo(
    () => new Map(exercises.map((e) => [e.id, e])),
    [exercises]
  );

  const [name, setName] = useState(routine?.name ?? "");
  const [folder, setFolder] = useState(
    routine?.folder ?? existingFolders[0] ?? "Push / Pull / Legs"
  );
  const [color, setColor] = useState<BadgeColor>(routine?.color ?? "brand");
  const [notes, setNotes] = useState(routine?.notes ?? "");
  const [routineExercises, setRoutineExercises] = useState<RoutineExercise[]>(
    () =>
      routine
        ? routine.exercises.map((ex, idx) => ({
            ...ex,
            order: idx,
            sets: ex.sets.map((s) => ({ ...s })),
          }))
        : []
  );

  const [pickerOpen, setPickerOpen] = useState(false);

  const handleAddExercise = (ex: Exercise) => {
    const defaultSet: RoutineSetTemplate = {
      id: createFitnessId("rs"),
      type: "normal",
      targetWeight:
        ex.trackingType === "weight_reps" ? 20 : undefined,
      targetReps:
        ex.trackingType === "weight_reps" ||
        ex.trackingType === "bodyweight_assisted"
          ? 10
          : undefined,
      targetDurationSec:
        ex.trackingType === "duration" || ex.trackingType === "distance_time"
          ? 60
          : undefined,
      targetDistance: ex.trackingType === "distance_time" ? 1 : undefined,
    };

    const next: RoutineExercise = {
      id: createFitnessId("re"),
      exerciseId: ex.id,
      order: routineExercises.length,
      restSeconds: preferences.defaultRestSeconds,
      targetRepRange:
        ex.trackingType === "weight_reps" ||
        ex.trackingType === "bodyweight_assisted"
          ? "8-12"
          : undefined,
      sets: [
        { ...defaultSet, id: createFitnessId("rs") },
        { ...defaultSet, id: createFitnessId("rs") },
        { ...defaultSet, id: createFitnessId("rs") },
      ],
    };

    setRoutineExercises((prev) => [...prev, next]);
  };

  const handleMove = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= routineExercises.length) return;
    setRoutineExercises((prev) => {
      const copy = [...prev];
      const [removed] = copy.splice(index, 1);
      copy.splice(target, 0, removed);
      return copy.map((e, i) => ({ ...e, order: i }));
    });
  };

  const handleRemoveExercise = (reId: string) => {
    setRoutineExercises((prev) =>
      prev
        .filter((e) => e.id !== reId)
        .map((e, i) => ({ ...e, order: i }))
    );
  };

  const updateExerciseField = (
    reId: string,
    patch: Partial<RoutineExercise>
  ) => {
    setRoutineExercises((prev) =>
      prev.map((e) => (e.id === reId ? { ...e, ...patch } : e))
    );
  };

  const addSet = (reId: string) => {
    setRoutineExercises((prev) =>
      prev.map((e) => {
        if (e.id !== reId) return e;
        const last = e.sets[e.sets.length - 1];
        const nextSet: RoutineSetTemplate = {
          id: createFitnessId("rs"),
          type: "normal",
          targetWeight: last?.targetWeight,
          targetReps: last?.targetReps ?? 10,
          targetDurationSec: last?.targetDurationSec,
          targetDistance: last?.targetDistance,
        };
        return { ...e, sets: [...e.sets, nextSet] };
      })
    );
  };

  const updateSet = (
    reId: string,
    setId: string,
    patch: Partial<RoutineSetTemplate>
  ) => {
    setRoutineExercises((prev) =>
      prev.map((e) => {
        if (e.id !== reId) return e;
        return {
          ...e,
          sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
        };
      })
    );
  };

  const removeSet = (reId: string, setId: string) => {
    setRoutineExercises((prev) =>
      prev.map((e) => {
        if (e.id !== reId) return e;
        return { ...e, sets: e.sets.filter((s) => s.id !== setId) };
      })
    );
  };

  const handleSubmit = () => {
    if (!name.trim()) return;
    onSave({
      id: routine?.id,
      name: name.trim(),
      folder: folder.trim() || "General",
      notes: notes.trim() || undefined,
      color,
      exercises: routineExercises,
    });
    onClose();
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={routine ? `Edit Routine: ${routine.name}` : "Create Workout Routine"}
        description="Configure exercises, target rep ranges, rest timers, and superset pairs."
        maxWidthClass="max-w-[var(--width-lg)]"
        footer={
          <>
            <Button size="md" hierarchy="secondary-gray" onClick={onClose}>
              Cancel
            </Button>
            <Button
              size="md"
              hierarchy="primary"
              disabled={!name.trim()}
              onClick={handleSubmit}
            >
              {routine ? "Save Routine" : "Create Routine"}
            </Button>
          </>
        }
      >
        <div className="flex max-h-[68vh] flex-col gap-[var(--spacing-2xl)] overflow-y-auto pr-[var(--spacing-xs)]">
          {/* Metadata Fields */}
          <div className="grid gap-[var(--spacing-lg)] sm:grid-cols-12">
            <div className="sm:col-span-5">
              <Input
                label="Routine Name"
                placeholder="e.g., Upper Body Power"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="sm:col-span-4">
              <Input
                label="Folder / Split"
                placeholder="e.g., Push / Pull / Legs"
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                list="fitness-routine-folders"
              />
              <datalist id="fitness-routine-folders">
                {existingFolders.map((f) => (
                  <option key={f} value={f} />
                ))}
              </datalist>
            </div>
            <div className="sm:col-span-3">
              <Select
                label="Tag Color"
                value={color}
                onChange={(e) => setColor(e.target.value as BadgeColor)}
              >
                {COLOR_CHOICES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <Input
            label="Routine Notes (Optional)"
            placeholder="Progression focus, warm-up reminders, or tempo targets..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          {/* Exercises Stack */}
          <div className="flex flex-col gap-[var(--spacing-lg)]">
            <div className="flex items-center justify-between gap-[var(--spacing-md)]">
              <h3 className="type-text-md-semibold text-[var(--text-primary)]">
                Exercises ({routineExercises.length})
              </h3>
              <Button
                size="sm"
                hierarchy="secondary-color"
                onClick={() => setPickerOpen(true)}
                iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
              >
                Add Exercise
              </Button>
            </div>

            {routineExercises.length === 0 ? (
              <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border-secondary)] p-[var(--spacing-3xl)] text-center type-text-sm-regular text-[var(--text-tertiary)]">
                No exercises added yet. Click <strong>Add Exercise</strong> to build your template.
              </div>
            ) : (
              routineExercises.map((re, idx) => {
                const ex = exerciseMap.get(re.exerciseId);
                const trackingType = ex?.trackingType ?? "weight_reps";
                return (
                  <div
                    key={re.id}
                    className={cn(
                      "flex flex-col gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border bg-[var(--bg-secondary)] p-[var(--spacing-xl)]",
                      re.supersetGroupId
                        ? "border-l-4 border-[var(--border-secondary)] border-l-[var(--bg-brand-solid)]"
                        : "border-[var(--border-secondary)]"
                    )}
                  >
                    <div className="flex flex-col justify-between gap-[var(--spacing-md)] sm:flex-row sm:items-center">
                      <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
                        <span className="type-text-md-semibold text-[var(--text-primary)]">
                          {idx + 1}. {ex?.name ?? "Unknown Exercise"}
                        </span>
                        {ex && (
                          <Badge size="sm" color="gray">
                            {ex.primaryMuscle}
                          </Badge>
                        )}
                        {re.supersetGroupId && (
                          <Badge size="sm" color="brand">
                            <Link2 className="mr-1 h-3 w-3" aria-hidden="true" />
                            Superset {re.supersetGroupId}
                          </Badge>
                        )}
                      </div>

                      <div className="flex items-center gap-[var(--spacing-xs)]">
                        <Button
                          size="sm"
                          hierarchy="secondary-gray"
                          disabled={idx === 0}
                          onClick={() => handleMove(idx, -1)}
                          aria-label="Move exercise up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          size="sm"
                          hierarchy="secondary-gray"
                          disabled={idx === routineExercises.length - 1}
                          onClick={() => handleMove(idx, 1)}
                          aria-label="Move exercise down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          size="sm"
                          hierarchy="secondary-gray"
                          destructive
                          onClick={() => handleRemoveExercise(re.id)}
                          aria-label="Remove exercise"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>

                    {/* Exercise Settings */}
                    <div className="grid gap-[var(--spacing-md)] sm:grid-cols-3">
                      <Select
                        label="Default Rest"
                        value={String(re.restSeconds)}
                        onChange={(e) =>
                          updateExerciseField(re.id, {
                            restSeconds: Number(e.target.value),
                          })
                        }
                      >
                        {REST_CHOICES.map((sec) => (
                          <option key={sec} value={sec}>
                            {formatDurationVerbose(sec)}
                          </option>
                        ))}
                      </Select>
                      <Select
                        label="Superset Group"
                        value={re.supersetGroupId ?? ""}
                        onChange={(e) =>
                          updateExerciseField(re.id, {
                            supersetGroupId: e.target.value || undefined,
                          })
                        }
                      >
                        {SUPERSET_CHOICES.map((grp) => (
                          <option key={grp || "none"} value={grp}>
                            {grp ? `Superset ${grp}` : "None"}
                          </option>
                        ))}
                      </Select>
                      <Input
                        label="Target Rep Range"
                        placeholder="e.g., 8-12"
                        value={re.targetRepRange ?? ""}
                        onChange={(e) =>
                          updateExerciseField(re.id, {
                            targetRepRange: e.target.value,
                          })
                        }
                      />
                    </div>

                    {/* Set Templates */}
                    <div className="flex flex-col gap-[var(--spacing-xs)]">
                      {re.sets.map((s, sIdx) => (
                        <div
                          key={s.id}
                          className="grid grid-cols-12 items-center gap-[var(--spacing-sm)] rounded-[var(--radius-md)] bg-[var(--bg-primary)] px-[var(--spacing-md)] py-[var(--spacing-sm)]"
                        >
                          <div className="col-span-2">
                            <button
                              type="button"
                              onClick={() => {
                                const cur = SET_TYPE_CYCLE.indexOf(s.type);
                                const nxt =
                                  SET_TYPE_CYCLE[
                                    (cur + 1) % SET_TYPE_CYCLE.length
                                  ];
                                updateSet(re.id, s.id, { type: nxt });
                              }}
                              className="flex h-9 w-full items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-secondary)] type-text-xs-semibold text-[var(--text-primary)] hover:bg-[var(--bg-primary_hover)] cursor-pointer"
                            >
                              {s.type === "normal"
                                ? `Set ${sIdx + 1}`
                                : SET_TYPE_META[s.type].code}
                            </button>
                          </div>

                          {trackingType === "weight_reps" ||
                          trackingType === "bodyweight_assisted" ? (
                            <>
                              <div className="col-span-4">
                                <input
                                  type="number"
                                  step="0.5"
                                  placeholder={preferences.weightUnit}
                                  value={s.targetWeight ?? ""}
                                  onChange={(e) =>
                                    updateSet(re.id, s.id, {
                                      targetWeight:
                                        e.target.value === ""
                                          ? undefined
                                          : Number(e.target.value),
                                    })
                                  }
                                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-primary)] px-[var(--spacing-sm)] text-center type-text-sm-medium text-[var(--text-primary)] outline-none"
                                />
                              </div>
                              <div className="col-span-4">
                                <input
                                  type="number"
                                  min={0}
                                  placeholder="reps"
                                  value={s.targetReps ?? ""}
                                  onChange={(e) =>
                                    updateSet(re.id, s.id, {
                                      targetReps:
                                        e.target.value === ""
                                          ? undefined
                                          : Number(e.target.value),
                                    })
                                  }
                                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-primary)] px-[var(--spacing-sm)] text-center type-text-sm-medium text-[var(--text-primary)] outline-none"
                                />
                              </div>
                            </>
                          ) : trackingType === "duration" ? (
                            <div className="col-span-8">
                              <input
                                type="number"
                                min={0}
                                placeholder="seconds"
                                value={s.targetDurationSec ?? ""}
                                onChange={(e) =>
                                  updateSet(re.id, s.id, {
                                    targetDurationSec:
                                      e.target.value === ""
                                        ? undefined
                                        : Number(e.target.value),
                                  })
                                }
                                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-primary)] px-[var(--spacing-sm)] text-center type-text-sm-medium text-[var(--text-primary)] outline-none"
                              />
                            </div>
                          ) : (
                            <>
                              <div className="col-span-4">
                                <input
                                  type="number"
                                  step="0.1"
                                  placeholder={preferences.distanceUnit}
                                  value={s.targetDistance ?? ""}
                                  onChange={(e) =>
                                    updateSet(re.id, s.id, {
                                      targetDistance:
                                        e.target.value === ""
                                          ? undefined
                                          : Number(e.target.value),
                                    })
                                  }
                                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-primary)] px-[var(--spacing-sm)] text-center type-text-sm-medium text-[var(--text-primary)] outline-none"
                                />
                              </div>
                              <div className="col-span-4">
                                <input
                                  type="number"
                                  min={0}
                                  placeholder="sec"
                                  value={s.targetDurationSec ?? ""}
                                  onChange={(e) =>
                                    updateSet(re.id, s.id, {
                                      targetDurationSec:
                                        e.target.value === ""
                                          ? undefined
                                          : Number(e.target.value),
                                    })
                                  }
                                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-primary)] px-[var(--spacing-sm)] text-center type-text-sm-medium text-[var(--text-primary)] outline-none"
                                />
                              </div>
                            </>
                          )}

                          <div className="col-span-2 flex justify-end">
                            <button
                              type="button"
                              onClick={() => removeSet(re.id, s.id)}
                              aria-label="Remove set"
                              className="rounded-[var(--radius-md)] p-[var(--spacing-xs)] text-[var(--fg-quarterary)] hover:text-[var(--fg-error-primary)] cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}

                      <div className="pt-[var(--spacing-xs)]">
                        <Button
                          size="sm"
                          hierarchy="secondary-gray"
                          onClick={() => addSet(re.id)}
                          iconLeading={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                        >
                          Add Set
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </Modal>

      <ExercisePickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        exercises={exercises}
        title="Add Exercise to Routine"
        onCreateCustomExercise={onCreateCustomExercise}
        onSelect={handleAddExercise}
      />
    </>
  );
}
