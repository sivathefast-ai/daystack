"use client";

import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, Input, Modal, Select } from "@/components/ui";
import {
  EQUIPMENT_TYPES,
  MUSCLE_GROUPS,
  TRACKING_TYPE_META,
  type EquipmentType,
  type Exercise,
  type ExerciseTrackingType,
  type MuscleGroup,
} from "../../types/fitness";

interface ExercisePickerModalProps {
  open: boolean;
  onClose: () => void;
  exercises: Exercise[];
  title?: string;
  description?: string;
  onSelect: (exercise: Exercise) => void;
  onCreateCustomExercise?: (
    input: Omit<Exercise, "id" | "isCustom" | "createdAt">
  ) => Exercise;
}

export function ExercisePickerModal({
  open,
  onClose,
  exercises,
  title = "Add Exercise",
  description = "Search the starter library or filter by muscle group and equipment.",
  onSelect,
  onCreateCustomExercise,
}: ExercisePickerModalProps) {
  const [search, setSearch] = useState("");
  const [muscleFilter, setMuscleFilter] = useState<string>("all");
  const [equipmentFilter, setEquipmentFilter] = useState<string>("all");
  const [creatingCustom, setCreatingCustom] = useState(false);

  // Custom exercise quick-create state
  const [customName, setCustomName] = useState("");
  const [customMuscle, setCustomMuscle] = useState<MuscleGroup>("Chest");
  const [customEquipment, setCustomEquipment] =
    useState<EquipmentType>("Dumbbell");
  const [customTracking, setCustomTracking] =
    useState<ExerciseTrackingType>("weight_reps");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (
        muscleFilter !== "all" &&
        ex.primaryMuscle !== muscleFilter &&
        !ex.secondaryMuscles.includes(muscleFilter as MuscleGroup)
      ) {
        return false;
      }
      if (equipmentFilter !== "all" && ex.equipment !== equipmentFilter) {
        return false;
      }
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.primaryMuscle.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q)
      );
    });
  }, [exercises, search, muscleFilter, equipmentFilter]);

  const handleCreateCustom = () => {
    if (!onCreateCustomExercise || !customName.trim()) return;
    const created = onCreateCustomExercise({
      name: customName.trim(),
      primaryMuscle: customMuscle,
      secondaryMuscles: [],
      equipment: customEquipment,
      trackingType: customTracking,
    });
    setCustomName("");
    setCreatingCustom(false);
    onSelect(created);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      maxWidthClass="max-w-[var(--width-lg)]"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-[var(--spacing-md)]">
          {onCreateCustomExercise ? (
            <Button
              size="md"
              hierarchy="secondary-color"
              onClick={() => setCreatingCustom((prev) => !prev)}
              iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
            >
              {creatingCustom ? "Back to Library" : "New Custom Exercise"}
            </Button>
          ) : (
            <span />
          )}
          <Button size="md" hierarchy="secondary-gray" onClick={onClose}>
            Cancel
          </Button>
        </div>
      }
    >
      {creatingCustom ? (
        <div className="flex flex-col gap-[var(--spacing-xl)]">
          <Input
            label="Exercise Name"
            placeholder="e.g., Seal Row"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            autoFocus
          />
          <div className="grid gap-[var(--spacing-lg)] sm:grid-cols-3">
            <Select
              label="Primary Muscle"
              value={customMuscle}
              onChange={(e) => setCustomMuscle(e.target.value as MuscleGroup)}
            >
              {MUSCLE_GROUPS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Select>
            <Select
              label="Equipment"
              value={customEquipment}
              onChange={(e) =>
                setCustomEquipment(e.target.value as EquipmentType)
              }
            >
              {EQUIPMENT_TYPES.map((eq) => (
                <option key={eq} value={eq}>
                  {eq}
                </option>
              ))}
            </Select>
            <Select
              label="Tracking Type"
              value={customTracking}
              onChange={(e) =>
                setCustomTracking(e.target.value as ExerciseTrackingType)
              }
            >
              {(Object.keys(TRACKING_TYPE_META) as ExerciseTrackingType[]).map(
                (t) => (
                  <option key={t} value={t}>
                    {TRACKING_TYPE_META[t].label}
                  </option>
                )
              )}
            </Select>
          </div>
          <div className="flex justify-end">
            <Button
              size="md"
              hierarchy="primary"
              disabled={!customName.trim()}
              onClick={handleCreateCustom}
            >
              Create &amp; Add to Workout
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-[var(--spacing-xl)]">
          <div className="grid gap-[var(--spacing-lg)] sm:grid-cols-12">
            <div className="sm:col-span-6">
              <Input
                aria-label="Search exercises"
                placeholder="Search bench, squat, curl..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                iconLeading={<Search className="h-4 w-4" aria-hidden="true" />}
              />
            </div>
            <div className="sm:col-span-3">
              <Select
                aria-label="Filter by muscle group"
                value={muscleFilter}
                onChange={(e) => setMuscleFilter(e.target.value)}
              >
                <option value="all">All muscles</option>
                {MUSCLE_GROUPS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-3">
              <Select
                aria-label="Filter by equipment"
                value={equipmentFilter}
                onChange={(e) => setEquipmentFilter(e.target.value)}
              >
                <option value="all">All equipment</option>
                {EQUIPMENT_TYPES.map((eq) => (
                  <option key={eq} value={eq}>
                    {eq}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="max-h-[360px] divide-y divide-[var(--border-secondary)] overflow-y-auto rounded-[var(--radius-lg)] border border-[var(--border-secondary)]">
            {filtered.length === 0 ? (
              <div className="p-[var(--spacing-3xl)] text-center type-text-sm-regular text-[var(--text-tertiary)]">
                No matching exercises found. Try clearing filters or creating a custom exercise.
              </div>
            ) : (
              filtered.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    onSelect(ex);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-[var(--spacing-lg)] px-[var(--spacing-xl)] py-[var(--spacing-lg)] text-left transition-colors hover:bg-[var(--bg-primary_hover)] cursor-pointer"
                >
                  <div className="flex min-w-0 flex-col gap-[var(--spacing-xxs)]">
                    <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
                      <span className="type-text-sm-semibold text-[var(--text-primary)]">
                        {ex.name}
                      </span>
                      {ex.isCustom && (
                        <Badge size="sm" color="purple">
                          Custom
                        </Badge>
                      )}
                    </div>
                    <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                      {ex.primaryMuscle}
                      {ex.secondaryMuscles.length > 0
                        ? ` (+ ${ex.secondaryMuscles.join(", ")})`
                        : ""}{" "}
                      · {ex.equipment}
                    </span>
                  </div>
                  <Badge size="sm" color="gray">
                    {TRACKING_TYPE_META[ex.trackingType].shortLabel}
                  </Badge>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
