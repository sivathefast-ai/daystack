"use client";

import {
  Download,
  Dumbbell,
  EyeOff,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Sliders,
  Upload,
} from "lucide-react";
import { useState } from "react";
import { Badge, Button, Input, Modal, Select } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  DAY_OF_WEEK_LABELS,
  type DayOfWeekKey,
  type DistanceUnit,
  type Exercise,
  type FitnessPreferences,
  type FitnessStoreData,
  type MeasurementUnit,
  type WeightUnit,
} from "../../types/fitness";
import { calculateEstimated1RM, toLocalDateKey } from "../../utils/fitness";

interface FitnessSettingsViewProps {
  data: FitnessStoreData;
  todayIso: string;
  onUpdatePreferences: (patch: Partial<FitnessPreferences>) => void;
  onImportBackup: (jsonText: string) => { ok: boolean; message: string };
  onResetAllData: () => void;
}

const STANDARD_KG_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
const STANDARD_LBS_PLATES = [45, 35, 25, 10, 5, 2.5];

export function FitnessSettingsView({
  data,
  todayIso,
  onUpdatePreferences,
  onImportBackup,
  onResetAllData,
}: FitnessSettingsViewProps) {
  const { preferences } = data;
  const [customPlateStr, setCustomPlateStr] = useState("");
  const [statusMessage, setStatusMessage] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const activePlates =
    preferences.weightUnit === "kg"
      ? preferences.availablePlatesKg
      : preferences.availablePlatesLbs;

  const standardPool =
    preferences.weightUnit === "kg" ? STANDARD_KG_PLATES : STANDARD_LBS_PLATES;

  const allDisplayedPlates = Array.from(
    new Set([...standardPool, ...activePlates])
  ).sort((a, b) => b - a);

  const togglePlate = (plate: number) => {
    const exists = activePlates.includes(plate);
    const next = exists
      ? activePlates.filter((p) => p !== plate)
      : [...activePlates, plate].sort((a, b) => b - a);

    if (preferences.weightUnit === "kg") {
      onUpdatePreferences({ availablePlatesKg: next });
    } else {
      onUpdatePreferences({ availablePlatesLbs: next });
    }
  };

  const handleAddCustomPlate = () => {
    const num = Number(customPlateStr);
    if (!Number.isFinite(num) || num <= 0) return;
    if (!activePlates.includes(num)) {
      const next = [...activePlates, num].sort((a, b) => b - a);
      if (preferences.weightUnit === "kg") {
        onUpdatePreferences({ availablePlatesKg: next });
      } else {
        onUpdatePreferences({ availablePlatesLbs: next });
      }
    }
    setCustomPlateStr("");
  };

  const handleExportJsonBackup = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fitness-tracker-backup-${todayIso}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage({
      tone: "success",
      text: "Downloaded full offline JSON backup.",
    });
  };

  const handleExportWorkoutCsv = () => {
    const exMap = new Map<string, Exercise>(
      data.exercises.map((e) => [e.id, e])
    );
    const rows: string[] = [
      "Date,Workout,Exercise,Set,Set Type,Weight,Unit,Reps,RPE,Duration (s),Distance,Est. 1RM,Notes",
    ];

    const escapeCsv = (val: unknown) => {
      const str = String(val ?? "");
      if (/[",\n]/.test(str)) {
        return `"${str.replaceAll('"', '""')}"`;
      }
      return str;
    };

    for (const wo of data.workouts) {
      const dateStr = toLocalDateKey(wo.completedAt ?? wo.startedAt);
      for (const exLog of wo.exercises) {
        const ex = exMap.get(exLog.exerciseId);
        exLog.sets.forEach((s, idx) => {
          const est1rm =
            s.weight && s.reps && s.type !== "warmup"
              ? calculateEstimated1RM(s.weight, s.reps)
              : "";
          rows.push(
            [
              dateStr,
              wo.name,
              ex?.name ?? exLog.exerciseId,
              idx + 1,
              s.type,
              s.weight ?? "",
              preferences.weightUnit,
              s.reps ?? "",
              s.rpe ?? "",
              s.durationSec ?? "",
              s.distance ?? "",
              est1rm,
              exLog.notes ?? wo.notes ?? "",
            ]
              .map(escapeCsv)
              .join(",")
          );
        });
      }
    }

    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `workout-logs-${todayIso}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage({
      tone: "success",
      text: `Exported ${data.workouts.length} workout(s) to CSV.`,
    });
  };

  const handleImportJson = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = onImportBackup(text);
      setStatusMessage({
        tone: res.ok ? "success" : "error",
        text: res.message,
      });
    } catch {
      setStatusMessage({
        tone: "error",
        text: "Failed to read the selected JSON file.",
      });
    } finally {
      event.target.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-[var(--spacing-2xl)]">
      <div>
        <h2 className="type-display-xs-semibold text-[var(--text-primary)]">
          Fitness Settings &amp; Data Management
        </h2>
        <p className="type-text-sm-regular text-[var(--text-tertiary)]">
          Configure training units, rest timers, barbell plate inventory, privacy blur, and local backups.
        </p>
      </div>

      {statusMessage && (
        <div
          className={cn(
            "flex items-center justify-between rounded-[var(--radius-lg)] border px-[var(--spacing-xl)] py-[var(--spacing-md)]",
            statusMessage.tone === "success"
              ? "border-[var(--utility-success-200)] bg-[var(--utility-success-50)] text-[var(--utility-success-700)]"
              : "border-[var(--utility-error-200)] bg-[var(--utility-error-50)] text-[var(--utility-error-700)]"
          )}
        >
          <span className="type-text-sm-medium">{statusMessage.text}</span>
          <Button
            size="sm"
            hierarchy="tertiary-gray"
            onClick={() => setStatusMessage(null)}
          >
            Dismiss
          </Button>
        </div>
      )}

      <div className="grid gap-[var(--spacing-2xl)] lg:grid-cols-2">
        {/* Units & Training Defaults */}
        <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]">
          <div className="flex items-center gap-[var(--spacing-md)]">
            <Sliders
              className="h-5 w-5 text-[var(--fg-brand-primary)]"
              aria-hidden="true"
            />
            <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
              Units &amp; Workout Defaults
            </h3>
          </div>

          <div className="grid gap-[var(--spacing-lg)] sm:grid-cols-3">
            <Select
              label="Weight Unit"
              value={preferences.weightUnit}
              onChange={(e) =>
                onUpdatePreferences({
                  weightUnit: e.target.value as WeightUnit,
                })
              }
            >
              <option value="kg">Kilograms (kg)</option>
              <option value="lbs">Pounds (lbs)</option>
            </Select>
            <Select
              label="Distance Unit"
              value={preferences.distanceUnit}
              onChange={(e) =>
                onUpdatePreferences({
                  distanceUnit: e.target.value as DistanceUnit,
                })
              }
            >
              <option value="km">Kilometers (km)</option>
              <option value="mi">Miles (mi)</option>
            </Select>
            <Select
              label="Measurement Unit"
              value={preferences.measurementUnit}
              onChange={(e) =>
                onUpdatePreferences({
                  measurementUnit: e.target.value as MeasurementUnit,
                })
              }
            >
              <option value="cm">Centimeters (cm)</option>
              <option value="in">Inches (in)</option>
            </Select>
          </div>

          <div className="grid gap-[var(--spacing-lg)] sm:grid-cols-3">
            <Select
              label="Default Rest Timer"
              value={String(preferences.defaultRestSeconds)}
              onChange={(e) =>
                onUpdatePreferences({
                  defaultRestSeconds: Number(e.target.value),
                })
              }
            >
              {[30, 45, 60, 90, 120, 150, 180, 240].map((sec) => (
                <option key={sec} value={sec}>
                  {sec} sec
                </option>
              ))}
            </Select>

            <Input
              label="Weekly Workout Goal"
              type="number"
              min={1}
              max={7}
              value={String(preferences.weeklyWorkoutGoal)}
              onChange={(e) =>
                onUpdatePreferences({
                  weeklyWorkoutGoal: Math.min(
                    7,
                    Math.max(1, Number(e.target.value) || 1)
                  ),
                })
              }
            />

            <Select
              label="Week Starts On"
              value={String(preferences.weekStartsOn)}
              onChange={(e) =>
                onUpdatePreferences({
                  weekStartsOn: Number(e.target.value) as DayOfWeekKey,
                })
              }
            >
              {([1, 0, 6] as DayOfWeekKey[]).map((d) => (
                <option key={d} value={d}>
                  {DAY_OF_WEEK_LABELS[d].full}
                </option>
              ))}
            </Select>
          </div>

          {/* Feature Toggles */}
          <div className="flex flex-col gap-[var(--spacing-md)] border-t border-[var(--border-secondary)] pt-[var(--spacing-lg)]">
            {[
              {
                title: "Auto-Start Rest Timer",
                desc: "Automatically start the countdown timer when checking off a set.",
                checked: preferences.autoStartRestTimer,
                onChange: (v: boolean) =>
                  onUpdatePreferences({ autoStartRestTimer: v }),
              },
              {
                title: "Sound Alerts",
                desc: "Play a Web Audio chime when rest timers or HIIT intervals finish.",
                checked: preferences.soundAlerts,
                onChange: (v: boolean) =>
                  onUpdatePreferences({ soundAlerts: v }),
              },
              {
                title: "Show RPE Column in Logger",
                desc: "Display Rate of Perceived Exertion (1–10) input on set rows.",
                checked: preferences.showRpeColumn,
                onChange: (v: boolean) =>
                  onUpdatePreferences({ showRpeColumn: v }),
              },
            ].map((item) => (
              <label
                key={item.title}
                className="flex items-start justify-between gap-[var(--spacing-lg)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-xl)] py-[var(--spacing-lg)] cursor-pointer"
              >
                <div className="flex flex-col">
                  <span className="type-text-sm-semibold text-[var(--text-primary)]">
                    {item.title}
                  </span>
                  <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                    {item.desc}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.onChange(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[var(--bg-brand-solid)]"
                />
              </label>
            ))}
          </div>
        </section>

        {/* Equipment Defaults + Privacy + Data Tools */}
        <div className="flex flex-col gap-[var(--spacing-2xl)]">
          {/* Barbell & Plate Inventory */}
          <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]">
            <div className="flex items-center justify-between gap-[var(--spacing-md)]">
              <div className="flex items-center gap-[var(--spacing-md)]">
                <Dumbbell
                  className="h-5 w-5 text-[var(--fg-brand-primary)]"
                  aria-hidden="true"
                />
                <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
                  Equipment Defaults ({preferences.weightUnit})
                </h3>
              </div>
              <Badge size="sm" color="gray">
                Plate Calculator
              </Badge>
            </div>

            <div className="grid gap-[var(--spacing-lg)] sm:grid-cols-2">
              <Input
                label="Barbell Weight (kg)"
                type="number"
                step="0.5"
                min={0}
                value={String(preferences.barbellWeightKg)}
                onChange={(e) =>
                  onUpdatePreferences({
                    barbellWeightKg: Math.max(0, Number(e.target.value)),
                  })
                }
              />
              <Input
                label="Barbell Weight (lbs)"
                type="number"
                step="1"
                min={0}
                value={String(preferences.barbellWeightLbs)}
                onChange={(e) =>
                  onUpdatePreferences({
                    barbellWeightLbs: Math.max(0, Number(e.target.value)),
                  })
                }
              />
            </div>

            <div className="flex flex-col gap-[var(--spacing-sm)]">
              <span className="type-text-sm-medium text-[var(--text-secondary)]">
                Available Plates ({preferences.weightUnit})
              </span>
              <div className="flex flex-wrap gap-[var(--spacing-xs)]">
                {allDisplayedPlates.map((plate) => {
                  const enabled = activePlates.includes(plate);
                  return (
                    <button
                      key={plate}
                      type="button"
                      onClick={() => togglePlate(plate)}
                      className={cn(
                        "rounded-[var(--radius-full)] border px-[var(--spacing-lg)] py-[var(--spacing-xs)] type-text-xs-semibold transition-colors cursor-pointer",
                        enabled
                          ? "border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)] text-[var(--utility-brand-700)]"
                          : "border-[var(--border-secondary)] bg-[var(--bg-secondary)] text-[var(--text-quarterary)] hover:text-[var(--text-primary)]"
                      )}
                    >
                      {plate} {preferences.weightUnit}
                    </button>
                  );
                })}
              </div>

              <div className="mt-[var(--spacing-sm)] flex items-end gap-[var(--spacing-md)]">
                <div className="flex-1">
                  <Input
                    inputSize="sm"
                    label={`Add Custom Plate (${preferences.weightUnit})`}
                    type="number"
                    step="0.25"
                    min={0.25}
                    placeholder="e.g., 0.5"
                    value={customPlateStr}
                    onChange={(e) => setCustomPlateStr(e.target.value)}
                  />
                </div>
                <Button
                  size="sm"
                  hierarchy="secondary-gray"
                  onClick={handleAddCustomPlate}
                  iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
                >
                  Add Plate
                </Button>
              </div>
            </div>
          </section>

          {/* Privacy Mode & Backup Tools */}
          <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]">
            <div className="flex items-center gap-[var(--spacing-md)]">
              <EyeOff
                className="h-5 w-5 text-[var(--fg-brand-primary)]"
                aria-hidden="true"
              />
              <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
                Privacy &amp; Offline Backup Tools
              </h3>
            </div>

            <label className="flex items-start justify-between gap-[var(--spacing-lg)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-xl)] py-[var(--spacing-lg)] cursor-pointer">
              <div className="flex flex-col">
                <span className="type-text-sm-semibold text-[var(--text-primary)]">
                  Privacy Mode
                </span>
                <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                  Blur body weight, body measurements, and progress photos on screen.
                </span>
              </div>
              <input
                type="checkbox"
                checked={preferences.privacyMode}
                onChange={(e) =>
                  onUpdatePreferences({ privacyMode: e.target.checked })
                }
                className="mt-1 h-4 w-4 accent-[var(--bg-brand-solid)]"
              />
            </label>

            <div className="grid gap-[var(--spacing-md)] sm:grid-cols-2">
              <Button
                size="md"
                hierarchy="secondary-gray"
                onClick={handleExportJsonBackup}
                iconLeading={<Download className="h-4 w-4" aria-hidden="true" />}
              >
                Export JSON Backup
              </Button>

              <label className="inline-flex min-h-9 items-center justify-center gap-[var(--spacing-md)] rounded-[var(--radius-md)] border border-[var(--button-secondary-border)] bg-[var(--button-secondary-bg)] px-[14px] py-[var(--spacing-md)] type-text-sm-semibold text-[var(--button-secondary-fg)] shadow-[var(--shadow-xs)] hover:bg-[var(--button-secondary-bg_hover)] cursor-pointer">
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Restore JSON Backup</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportJson}
                  className="sr-only"
                />
              </label>

              <Button
                size="md"
                hierarchy="secondary-gray"
                onClick={handleExportWorkoutCsv}
                iconLeading={
                  <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                }
              >
                Export Workouts (CSV)
              </Button>

              <Button
                size="md"
                hierarchy="secondary-gray"
                destructive
                onClick={() => setResetConfirmOpen(true)}
                iconLeading={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
              >
                Reset Fitness Data
              </Button>
            </div>
          </section>
        </div>
      </div>

      {/* Reset Data Confirmation */}
      <Modal
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        title="Reset All Fitness Data?"
        description="This permanently clears your logged workouts, custom exercises, routines, cardio, and body metrics from this browser."
        footer={
          <>
            <Button
              size="md"
              hierarchy="secondary-gray"
              onClick={() => setResetConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              size="md"
              hierarchy="primary"
              destructive
              onClick={() => {
                onResetAllData();
                setResetConfirmOpen(false);
                setStatusMessage({
                  tone: "success",
                  text: "Fitness data reset to clean starter library & Push/Pull/Legs routines.",
                });
              }}
            >
              Reset Everything
            </Button>
          </>
        }
      >
        <p className="type-text-sm-regular text-[var(--text-tertiary)]">
          Tip: Export a JSON backup first if you want a copy before clearing.
        </p>
      </Modal>
    </div>
  );
}
