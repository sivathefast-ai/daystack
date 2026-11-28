"use client";

import {
  Dumbbell,
  Edit3,
  History,
  Plus,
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
  EQUIPMENT_TYPES,
  MUSCLE_GROUPS,
  SET_TYPE_META,
  TRACKING_TYPE_META,
  type EquipmentType,
  type Exercise,
  type ExerciseTrackingType,
  type FitnessPreferences,
  type MuscleGroup,
  type WorkoutSession,
} from "../../types/fitness";
import {
  calculateEstimated1RM,
  formatDurationClock,
  formatVolume,
  getExerciseHistoricalBests,
  getExerciseProgressionHistory,
} from "../../utils/fitness";

interface ExerciseLibraryViewProps {
  exercises: Exercise[];
  workouts: WorkoutSession[];
  preferences: FitnessPreferences;
  onCreateExercise: (
    input: Omit<Exercise, "id" | "isCustom" | "createdAt">
  ) => Exercise;
  onUpdateExercise: (
    exerciseId: string,
    patch: Partial<Omit<Exercise, "id" | "isCustom" | "createdAt">>
  ) => void;
  onDeleteCustomExercise: (exerciseId: string) => void;
}

interface ChartPoint {
  label: string;
  value: number;
}

function SimpleProgressionChart({
  title,
  unitLabel,
  points,
  accentVar = "var(--bg-brand-solid)",
}: {
  title: string;
  unitLabel: string;
  points: ChartPoint[];
  accentVar?: string;
}) {
  if (points.length === 0) {
    return (
      <div className="flex h-44 flex-col items-center justify-center rounded-[var(--radius-lg)] border border-dashed border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-xl)] text-center">
        <TrendingUp
          className="mb-[var(--spacing-xs)] h-5 w-5 text-[var(--fg-quarterary)]"
          aria-hidden="true"
        />
        <p className="type-text-xs-medium text-[var(--text-tertiary)]">
          Log this exercise in a workout to unlock {title.toLowerCase()}.
        </p>
      </div>
    );
  }

  const width = 460;
  const height = 150;
  const padX = 28;
  const padY = 20;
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
      height -
      padY -
      ((pt.value - minVal) / range) * (height - padY * 2);
    return { ...pt, x, y };
  });

  const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(" ");
  const latest = points[points.length - 1];

  return (
    <div className="flex flex-col gap-[var(--spacing-md)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-xl)]">
      <div className="flex items-center justify-between gap-[var(--spacing-md)]">
        <span className="type-text-sm-semibold text-[var(--text-primary)]">
          {title}
        </span>
        <Badge size="sm" color="brand">
          Latest: {latest.value} {unitLabel}
        </Badge>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-36 w-full overflow-visible"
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
            stroke={accentVar}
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
              stroke={accentVar}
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

export function ExerciseLibraryView({
  exercises,
  workouts,
  preferences,
  onCreateExercise,
  onUpdateExercise,
  onDeleteCustomExercise,
}: ExerciseLibraryViewProps) {
  const [search, setSearch] = useState("");
  const [muscleFilter, setMuscleFilter] = useState<string>("all");
  const [equipmentFilter, setEquipmentFilter] = useState<string>("all");
  const [trackingFilter, setTrackingFilter] = useState<string>("all");
  const [customOnly, setCustomOnly] = useState(false);

  // Selected Exercise Detail modal
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(
    null
  );
  const [detailTab, setDetailTab] = useState<"charts" | "history">("charts");

  // Create/Edit Exercise Modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null);
  const [formName, setFormName] = useState("");
  const [formPrimaryMuscle, setFormPrimaryMuscle] =
    useState<MuscleGroup>("Chest");
  const [formSecondaryMuscles, setFormSecondaryMuscles] = useState<
    MuscleGroup[]
  >([]);
  const [formEquipment, setFormEquipment] =
    useState<EquipmentType>("Dumbbell");
  const [formTracking, setFormTracking] =
    useState<ExerciseTrackingType>("weight_reps");
  const [formNotes, setFormNotes] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exercises
      .filter((ex) => {
        if (customOnly && !ex.isCustom) return false;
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
        if (trackingFilter !== "all" && ex.trackingType !== trackingFilter) {
          return false;
        }
        if (!q) return true;
        return (
          ex.name.toLowerCase().includes(q) ||
          ex.primaryMuscle.toLowerCase().includes(q) ||
          ex.equipment.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [
    exercises,
    customOnly,
    muscleFilter,
    equipmentFilter,
    trackingFilter,
    search,
  ]);

  const openCreateModal = () => {
    setEditingExercise(null);
    setFormName("");
    setFormPrimaryMuscle("Chest");
    setFormSecondaryMuscles([]);
    setFormEquipment("Dumbbell");
    setFormTracking("weight_reps");
    setFormNotes("");
    setEditorOpen(true);
  };

  const openEditModal = (ex: Exercise) => {
    setEditingExercise(ex);
    setFormName(ex.name);
    setFormPrimaryMuscle(ex.primaryMuscle);
    setFormSecondaryMuscles(ex.secondaryMuscles);
    setFormEquipment(ex.equipment);
    setFormTracking(ex.trackingType);
    setFormNotes(ex.notes ?? "");
    setEditorOpen(true);
  };

  const toggleSecondaryMuscle = (m: MuscleGroup) => {
    if (m === formPrimaryMuscle) return;
    setFormSecondaryMuscles((prev) =>
      prev.includes(m) ? prev.filter((item) => item !== m) : [...prev, m]
    );
  };

  const handleSaveExercise = () => {
    if (!formName.trim()) return;
    const payload = {
      name: formName.trim(),
      primaryMuscle: formPrimaryMuscle,
      secondaryMuscles: formSecondaryMuscles.filter(
        (m) => m !== formPrimaryMuscle
      ),
      equipment: formEquipment,
      trackingType: formTracking,
      notes: formNotes.trim() || undefined,
    };

    if (editingExercise) {
      onUpdateExercise(editingExercise.id, payload);
      if (selectedExercise?.id === editingExercise.id) {
        setSelectedExercise({ ...editingExercise, ...payload });
      }
    } else {
      onCreateExercise(payload);
    }
    setEditorOpen(false);
  };

  const detailHistory = useMemo(() => {
    if (!selectedExercise) return [];
    return getExerciseProgressionHistory(
      workouts,
      selectedExercise.id,
      selectedExercise.trackingType
    );
  }, [workouts, selectedExercise]);

  const detailBests = useMemo(() => {
    if (!selectedExercise) return null;
    return getExerciseHistoricalBests(
      workouts,
      selectedExercise.id,
      selectedExercise.trackingType
    );
  }, [workouts, selectedExercise]);

  const customCount = useMemo(
    () => exercises.filter((e) => e.isCustom).length,
    [exercises]
  );

  return (
    <div className="flex flex-col gap-[var(--spacing-2xl)]">
      {/* Header Controls */}
      <div className="flex flex-col justify-between gap-[var(--spacing-lg)] sm:flex-row sm:items-center">
        <div>
          <h2 className="type-display-xs-semibold text-[var(--text-primary)]">
            Exercise Library ({filtered.length})
          </h2>
          <p className="type-text-sm-regular text-[var(--text-tertiary)]">
            Click any movement to view Personal Records, Estimated 1RM charts, and session logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
          <Button
            size="md"
            hierarchy={customOnly ? "secondary-color" : "secondary-gray"}
            onClick={() => setCustomOnly((v) => !v)}
          >
            Custom Only ({customCount})
          </Button>
          <Button
            size="md"
            hierarchy="primary"
            onClick={openCreateModal}
            iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            New Custom Exercise
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)] md:grid-cols-12">
        <div className="md:col-span-4">
          <Input
            aria-label="Search exercises"
            placeholder="Search exercise name, muscle, equipment..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            iconLeading={<Search className="h-4 w-4" aria-hidden="true" />}
          />
        </div>
        <div className="md:col-span-3">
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
        <div className="md:col-span-3">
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
        <div className="md:col-span-2">
          <Select
            aria-label="Filter by tracking type"
            value={trackingFilter}
            onChange={(e) => setTrackingFilter(e.target.value)}
          >
            <option value="all">All types</option>
            {(Object.keys(TRACKING_TYPE_META) as ExerciseTrackingType[]).map(
              (t) => (
                <option key={t} value={t}>
                  {TRACKING_TYPE_META[t].shortLabel}
                </option>
              )
            )}
          </Select>
        </div>
      </div>

      {/* Exercises List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Dumbbell className="h-6 w-6" aria-hidden="true" />}
          title="No exercises match your filters"
          description="Reset your search filters or create a new custom exercise."
          actions={
            <div className="flex flex-wrap gap-[var(--spacing-md)]">
              <Button
                size="md"
                hierarchy="secondary-gray"
                onClick={() => {
                  setSearch("");
                  setMuscleFilter("all");
                  setEquipmentFilter("all");
                  setTrackingFilter("all");
                  setCustomOnly(false);
                }}
              >
                Reset Filters
              </Button>
              <Button size="md" hierarchy="primary" onClick={openCreateModal}>
                Create Custom Exercise
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((ex) => {
            const bests = getExerciseHistoricalBests(
              workouts,
              ex.id,
              ex.trackingType
            );
            const hasPr =
              bests.best1RM > 0 ||
              bests.heaviestWeight > 0 ||
              bests.longestDurationSec > 0 ||
              bests.longestDistance > 0;

            return (
              <button
                key={ex.id}
                type="button"
                onClick={() => {
                  setSelectedExercise(ex);
                  setDetailTab("charts");
                }}
                className="flex flex-col justify-between gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] text-left shadow-[var(--shadow-xs)] transition-shadow hover:shadow-[var(--shadow-md)] cursor-pointer"
              >
                <div className="flex flex-col gap-[var(--spacing-md)]">
                  <div className="flex items-start justify-between gap-[var(--spacing-md)]">
                    <span className="type-text-md-semibold text-[var(--text-primary)]">
                      {ex.name}
                    </span>
                    {ex.isCustom && (
                      <Badge size="sm" color="purple">
                        Custom
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-[var(--spacing-xs)]">
                    <Badge size="sm" color="brand">
                      {ex.primaryMuscle}
                    </Badge>
                    <Badge size="sm" color="gray">
                      {ex.equipment}
                    </Badge>
                    <Badge size="sm" color="blue-light">
                      {TRACKING_TYPE_META[ex.trackingType].shortLabel}
                    </Badge>
                  </div>

                  {ex.secondaryMuscles.length > 0 && (
                    <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                      Secondary: {ex.secondaryMuscles.join(", ")}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-[var(--border-secondary)] pt-[var(--spacing-md)]">
                  {hasPr ? (
                    <span className="inline-flex items-center gap-[var(--spacing-xs)] type-text-xs-semibold text-[var(--utility-warning-700)]">
                      <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                      {ex.trackingType === "weight_reps" ||
                      ex.trackingType === "bodyweight_assisted"
                        ? `PR: ${bests.heaviestWeight} ${preferences.weightUnit}${
                            bests.best1RM > 0
                              ? ` · 1RM ${bests.best1RM} ${preferences.weightUnit}`
                              : ""
                          }`
                        : bests.longestDistance > 0
                        ? `Best: ${bests.longestDistance} ${preferences.distanceUnit}`
                        : `Best: ${formatDurationClock(
                            bests.longestDurationSec
                          )}`}
                    </span>
                  ) : (
                    <span className="type-text-xs-regular text-[var(--text-quarterary)]">
                      No logs yet
                    </span>
                  )}
                  <span className="type-text-xs-semibold text-[var(--text-brand-secondary)]">
                    View Details →
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Exercise Detail Modal (PRs, 1RM & Volume Charts, History Logs) */}
      {selectedExercise && detailBests && (
        <Modal
          open={Boolean(selectedExercise)}
          onClose={() => setSelectedExercise(null)}
          title={selectedExercise.name}
          description={`${selectedExercise.primaryMuscle}${
            selectedExercise.secondaryMuscles.length > 0
              ? ` · Secondary: ${selectedExercise.secondaryMuscles.join(", ")}`
              : ""
          } · ${selectedExercise.equipment} · ${
            TRACKING_TYPE_META[selectedExercise.trackingType].label
          }`}
          maxWidthClass="max-w-[var(--width-lg)]"
          footer={
            <div className="flex w-full flex-wrap items-center justify-between gap-[var(--spacing-md)]">
              <div className="flex items-center gap-[var(--spacing-md)]">
                <Button
                  size="md"
                  hierarchy="secondary-gray"
                  onClick={() => openEditModal(selectedExercise)}
                  iconLeading={<Edit3 className="h-4 w-4" aria-hidden="true" />}
                >
                  {selectedExercise.isCustom ? "Edit Custom Exercise" : "Edit Notes / Details"}
                </Button>
                {selectedExercise.isCustom && (
                  <Button
                    size="md"
                    hierarchy="secondary-gray"
                    destructive
                    onClick={() => {
                      onDeleteCustomExercise(selectedExercise.id);
                      setSelectedExercise(null);
                    }}
                    iconLeading={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                  >
                    Delete
                  </Button>
                )}
              </div>
              <Button
                size="md"
                hierarchy="primary"
                onClick={() => setSelectedExercise(null)}
              >
                Close
              </Button>
            </div>
          }
        >
          <div className="flex max-h-[65vh] flex-col gap-[var(--spacing-xl)] overflow-y-auto pr-[var(--spacing-xs)]">
            {selectedExercise.notes && (
              <div className="rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-xl)] py-[var(--spacing-lg)]">
                <span className="type-text-xs-semibold uppercase tracking-wider text-[var(--text-quarterary)]">
                  Form Cues &amp; Notes
                </span>
                <p className="mt-[var(--spacing-xxs)] type-text-sm-regular text-[var(--text-secondary)]">
                  {selectedExercise.notes}
                </p>
              </div>
            )}

            {/* All-Time PR Summary Row */}
            <div className="grid grid-cols-2 gap-[var(--spacing-md)] sm:grid-cols-4">
              {selectedExercise.trackingType === "weight_reps" ||
              selectedExercise.trackingType === "bodyweight_assisted" ? (
                <>
                  <div className="rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]">
                    <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                      Heaviest Weight
                    </span>
                    <p className="mt-[var(--spacing-xxs)] type-text-lg-semibold text-[var(--text-primary)]">
                      {detailBests.heaviestWeight > 0
                        ? `${detailBests.heaviestWeight} ${preferences.weightUnit}`
                        : "—"}
                    </p>
                  </div>
                  <div className="rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]">
                    <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                      Best Est. 1RM
                    </span>
                    <p className="mt-[var(--spacing-xxs)] type-text-lg-semibold text-[var(--text-primary)]">
                      {detailBests.best1RM > 0
                        ? `${detailBests.best1RM} ${preferences.weightUnit}`
                        : "—"}
                    </p>
                  </div>
                  <div className="rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]">
                    <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                      Best Set Volume
                    </span>
                    <p className="mt-[var(--spacing-xxs)] type-text-lg-semibold text-[var(--text-primary)]">
                      {detailBests.bestSetVolume > 0
                        ? formatVolume(
                            detailBests.bestSetVolume,
                            preferences.weightUnit
                          )
                        : "—"}
                    </p>
                  </div>
                  <div className="rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]">
                    <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                      Max Session Vol
                    </span>
                    <p className="mt-[var(--spacing-xxs)] type-text-lg-semibold text-[var(--text-primary)]">
                      {detailBests.bestSessionVolume > 0
                        ? formatVolume(
                            detailBests.bestSessionVolume,
                            preferences.weightUnit
                          )
                        : "—"}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]">
                    <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                      Longest Duration
                    </span>
                    <p className="mt-[var(--spacing-xxs)] type-text-lg-semibold text-[var(--text-primary)]">
                      {detailBests.longestDurationSec > 0
                        ? formatDurationClock(detailBests.longestDurationSec)
                        : "—"}
                    </p>
                  </div>
                  <div className="rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]">
                    <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                      Longest Distance
                    </span>
                    <p className="mt-[var(--spacing-xxs)] type-text-lg-semibold text-[var(--text-primary)]">
                      {detailBests.longestDistance > 0
                        ? `${detailBests.longestDistance} ${preferences.distanceUnit}`
                        : "—"}
                    </p>
                  </div>
                  <div className="rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)] sm:col-span-2">
                    <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                      Total Sessions Logged
                    </span>
                    <p className="mt-[var(--spacing-xxs)] type-text-lg-semibold text-[var(--text-primary)]">
                      {detailHistory.length}
                    </p>
                  </div>
                </>
              )}
            </div>

            <Tabs
              value={detailTab}
              onChange={setDetailTab}
              items={[
                {
                  id: "charts",
                  label: "Progression Charts",
                  icon: <TrendingUp className="h-4 w-4" aria-hidden="true" />,
                },
                {
                  id: "history",
                  label: `History (${detailHistory.length})`,
                  icon: <History className="h-4 w-4" aria-hidden="true" />,
                },
              ]}
            />

            {detailTab === "charts" ? (
              <div className="grid gap-[var(--spacing-xl)] md:grid-cols-2">
                {selectedExercise.trackingType === "weight_reps" ||
                selectedExercise.trackingType === "bodyweight_assisted" ? (
                  <>
                    <SimpleProgressionChart
                      title="Estimated 1RM Progression"
                      unitLabel={preferences.weightUnit}
                      points={detailHistory
                        .filter((p) => p.best1RM > 0)
                        .map((p) => ({
                          label: formatLocalDate(p.dateKey),
                          value: p.best1RM,
                        }))}
                    />
                    <SimpleProgressionChart
                      title="Max Session Volume"
                      unitLabel={preferences.weightUnit}
                      accentVar="var(--utility-success-500)"
                      points={detailHistory
                        .filter((p) => p.sessionVolume > 0)
                        .map((p) => ({
                          label: formatLocalDate(p.dateKey),
                          value: p.sessionVolume,
                        }))}
                    />
                  </>
                ) : (
                  <>
                    <SimpleProgressionChart
                      title="Duration Progression"
                      unitLabel="sec"
                      points={detailHistory
                        .filter((p) => p.maxDurationSec > 0)
                        .map((p) => ({
                          label: formatLocalDate(p.dateKey),
                          value: p.maxDurationSec,
                        }))}
                    />
                    {selectedExercise.trackingType === "distance_time" && (
                      <SimpleProgressionChart
                        title="Distance Progression"
                        unitLabel={preferences.distanceUnit}
                        accentVar="var(--utility-success-500)"
                        points={detailHistory
                          .filter((p) => p.maxDistance > 0)
                          .map((p) => ({
                            label: formatLocalDate(p.dateKey),
                            value: p.maxDistance,
                          }))}
                      />
                    )}
                  </>
                )}
              </div>
            ) : detailHistory.length === 0 ? (
              <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border-secondary)] p-[var(--spacing-3xl)] text-center type-text-sm-regular text-[var(--text-tertiary)]">
                No completed workout history recorded for this exercise yet.
              </div>
            ) : (
              <div className="flex flex-col gap-[var(--spacing-lg)]">
                {detailHistory
                  .slice()
                  .reverse()
                  .map((entry) => (
                    <div
                      key={entry.workoutId}
                      className="flex flex-col gap-[var(--spacing-md)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-xl)]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)]">
                        <span className="type-text-sm-semibold text-[var(--text-primary)]">
                          {entry.workoutName}
                        </span>
                        <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                          {formatLocalDate(entry.dateKey)}
                          {entry.sessionVolume > 0 &&
                            ` · Vol: ${formatVolume(
                              entry.sessionVolume,
                              preferences.weightUnit
                            )}`}
                        </span>
                      </div>

                      <div className="flex flex-col gap-[var(--spacing-xs)]">
                        {entry.sets.map((s, sIdx) => {
                          const est =
                            s.weight && s.reps && s.type !== "warmup"
                              ? calculateEstimated1RM(s.weight, s.reps)
                              : 0;
                          return (
                            <div
                              key={s.id}
                              className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)] rounded-[var(--radius-md)] bg-[var(--bg-primary)] px-[var(--spacing-lg)] py-[var(--spacing-sm)] type-text-xs-medium"
                            >
                              <div className="flex items-center gap-[var(--spacing-md)]">
                                <Badge
                                  size="sm"
                                  color={SET_TYPE_META[s.type].badgeColor}
                                >
                                  {s.type === "normal"
                                    ? `#${sIdx + 1}`
                                    : SET_TYPE_META[s.type].code}
                                </Badge>
                                <span className="text-[var(--text-primary)]">
                                  {selectedExercise.trackingType === "duration"
                                    ? formatDurationClock(s.durationSec ?? 0)
                                    : selectedExercise.trackingType ===
                                      "distance_time"
                                    ? `${s.distance ?? 0} ${
                                        preferences.distanceUnit
                                      } in ${formatDurationClock(
                                        s.durationSec ?? 0
                                      )}`
                                    : `${s.weight ?? 0} ${
                                        preferences.weightUnit
                                      } × ${s.reps ?? 0} reps`}
                                  {s.rpe ? ` · RPE ${s.rpe}` : ""}
                                </span>
                              </div>
                              {est > 0 && (
                                <span className="text-[var(--text-tertiary)]">
                                  Est. 1RM: {est} {preferences.weightUnit}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Create / Edit Custom Exercise Modal */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={
          editingExercise
            ? editingExercise.isCustom
              ? "Edit Custom Exercise"
              : `Edit ${editingExercise.name}`
            : "Create Custom Exercise"
        }
        description="Configure muscles, equipment, tracking method, and personal form cues."
        maxWidthClass="max-w-[var(--width-md)]"
        footer={
          <>
            <Button
              size="md"
              hierarchy="secondary-gray"
              onClick={() => setEditorOpen(false)}
            >
              Cancel
            </Button>
            <Button
              size="md"
              hierarchy="primary"
              disabled={!formName.trim()}
              onClick={handleSaveExercise}
            >
              {editingExercise ? "Save Changes" : "Create Exercise"}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-[var(--spacing-xl)]">
          <Input
            label="Exercise Name"
            placeholder="e.g., Weighted Chin-Up"
            value={formName}
            onChange={(e) => setFormName(e.target.value)}
            disabled={Boolean(editingExercise && !editingExercise.isCustom)}
          />

          <div className="grid gap-[var(--spacing-lg)] sm:grid-cols-3">
            <Select
              label="Primary Muscle"
              value={formPrimaryMuscle}
              onChange={(e) =>
                setFormPrimaryMuscle(e.target.value as MuscleGroup)
              }
            >
              {MUSCLE_GROUPS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Select>
            <Select
              label="Equipment"
              value={formEquipment}
              onChange={(e) =>
                setFormEquipment(e.target.value as EquipmentType)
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
              value={formTracking}
              onChange={(e) =>
                setFormTracking(e.target.value as ExerciseTrackingType)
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

          <div className="flex flex-col gap-[var(--spacing-sm)]">
            <span className="type-text-sm-medium text-[var(--text-secondary)]">
              Secondary Muscles (Optional)
            </span>
            <div className="flex flex-wrap gap-[var(--spacing-xs)]">
              {MUSCLE_GROUPS.filter((m) => m !== formPrimaryMuscle).map((m) => {
                const selected = formSecondaryMuscles.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => toggleSecondaryMuscle(m)}
                    className={cn(
                      "rounded-[var(--radius-full)] border px-[var(--spacing-md)] py-[var(--spacing-xxs)] type-text-xs-medium transition-colors cursor-pointer",
                      selected
                        ? "border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)] text-[var(--utility-brand-700)]"
                        : "border-[var(--border-secondary)] bg-[var(--bg-secondary)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                    )}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          </div>

          <Input
            label="Form Notes & Cues (Optional)"
            placeholder="e.g., Pause 1s at bottom, elbows tucked 45 degrees..."
            value={formNotes}
            onChange={(e) => setFormNotes(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}
