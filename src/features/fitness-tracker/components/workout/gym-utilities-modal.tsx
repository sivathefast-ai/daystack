"use client";

import { Calculator, Flame, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, Input, Modal, Tabs } from "@/components/ui";
import type { WeightUnit } from "../../types/fitness";
import {
  calculatePlatesPerSide,
  generateWarmupSets,
  type GeneratedWarmupSet,
} from "../../utils/fitness";

interface GymUtilitiesModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: "plates" | "warmup";
  weightUnit: WeightUnit;
  barbellWeight: number;
  availablePlates: number[];
  initialWorkingWeight?: number;
  targetExerciseName?: string;
  onInsertWarmupSets?: (sets: GeneratedWarmupSet[]) => void;
}

function getPlateVisualClass(plate: number, unit: WeightUnit): string {
  const normalized = unit === "kg" ? plate : plate * 0.453592;
  if (normalized >= 24) {
    return "h-20 w-5 bg-[var(--utility-error-500)] text-white";
  }
  if (normalized >= 19) {
    return "h-18 w-4 bg-[var(--utility-blue-500)] text-white";
  }
  if (normalized >= 14) {
    return "h-16 w-4 bg-[var(--utility-warning-500)] text-white";
  }
  if (normalized >= 9) {
    return "h-14 w-3.5 bg-[var(--utility-success-500)] text-white";
  }
  if (normalized >= 4.5) {
    return "h-11 w-3 bg-[var(--bg-brand-solid)] text-white";
  }
  return "h-9 w-2.5 bg-[var(--utility-gray-500)] text-white";
}

export function GymUtilitiesModal({
  open,
  onClose,
  initialTab = "plates",
  weightUnit,
  barbellWeight,
  availablePlates,
  initialWorkingWeight,
  targetExerciseName,
  onInsertWarmupSets,
}: GymUtilitiesModalProps) {
  const [activeTab, setActiveTab] = useState<"plates" | "warmup">(initialTab);
  const [targetWeightStr, setTargetWeightStr] = useState<string>(
    String(initialWorkingWeight && initialWorkingWeight > barbellWeight ? initialWorkingWeight : weightUnit === "kg" ? 80 : 185)
  );
  const [workingWeightStr, setWorkingWeightStr] = useState<string>(
    String(initialWorkingWeight && initialWorkingWeight > barbellWeight ? initialWorkingWeight : weightUnit === "kg" ? 80 : 185)
  );

  const plateResult = useMemo(() => {
    const val = Number(targetWeightStr);
    return calculatePlatesPerSide(
      Number.isFinite(val) ? val : barbellWeight,
      barbellWeight,
      availablePlates
    );
  }, [targetWeightStr, barbellWeight, availablePlates]);

  const warmupSets = useMemo(() => {
    const val = Number(workingWeightStr);
    return generateWarmupSets(
      Number.isFinite(val) ? val : barbellWeight,
      barbellWeight,
      weightUnit === "kg" ? 2.5 : 5
    );
  }, [workingWeightStr, barbellWeight, weightUnit]);

  const stepAmount = weightUnit === "kg" ? 2.5 : 5;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Gym Utilities"
      description={
        targetExerciseName
          ? `Quick tools for ${targetExerciseName}`
          : "Barbell plate loader & progressive warm-up calculator."
      }
      maxWidthClass="max-w-[var(--width-md)]"
      footer={
        <Button size="md" hierarchy="secondary-gray" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="flex flex-col gap-[var(--spacing-2xl)]">
        <Tabs
          value={activeTab}
          onChange={(v) => setActiveTab(v)}
          items={[
            {
              id: "plates",
              label: "Plate Calculator",
              icon: <Calculator className="h-4 w-4" aria-hidden="true" />,
            },
            {
              id: "warmup",
              label: "Warm-up Generator",
              icon: <Flame className="h-4 w-4" aria-hidden="true" />,
            },
          ]}
        />

        {activeTab === "plates" ? (
          <div className="flex flex-col gap-[var(--spacing-xl)]">
            <div className="flex flex-wrap items-end gap-[var(--spacing-md)]">
              <div className="min-w-[160px] flex-1">
                <Input
                  label={`Target Weight (${weightUnit})`}
                  type="number"
                  step={stepAmount}
                  min={barbellWeight}
                  value={targetWeightStr}
                  onChange={(e) => setTargetWeightStr(e.target.value)}
                />
              </div>
              <Button
                size="md"
                hierarchy="secondary-gray"
                onClick={() =>
                  setTargetWeightStr(
                    String(Math.max(barbellWeight, (Number(targetWeightStr) || barbellWeight) - stepAmount * 2))
                  )
                }
              >
                -{stepAmount * 2}
              </Button>
              <Button
                size="md"
                hierarchy="secondary-gray"
                onClick={() =>
                  setTargetWeightStr(
                    String((Number(targetWeightStr) || barbellWeight) + stepAmount * 2)
                  )
                }
              >
                +{stepAmount * 2}
              </Button>
            </div>

            <div className="flex flex-col gap-[var(--spacing-lg)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-2xl)]">
              <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)]">
                <span className="type-text-sm-semibold text-[var(--text-primary)]">
                  Plates Per Side (Bar: {barbellWeight} {weightUnit})
                </span>
                <Badge size="md" color="brand">
                  Loaded: {plateResult.achievableWeight} {weightUnit}
                </Badge>
              </div>

              {/* Visual Barbell Sleeve Preview */}
              <div className="flex min-h-[96px] items-center justify-center gap-1 rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] px-[var(--spacing-lg)] py-[var(--spacing-md)]">
                <div className="h-3 w-12 rounded-l bg-[var(--fg-quarterary)]" />
                <div className="h-7 w-2 rounded-sm bg-[var(--fg-secondary)]" />
                {plateResult.perSide.length === 0 ? (
                  <span className="px-[var(--spacing-lg)] type-text-xs-medium text-[var(--text-tertiary)]">
                    Empty barbell only
                  </span>
                ) : (
                  plateResult.perSide.flatMap((item) =>
                    Array.from({ length: item.countPerSide }).map((_, idx) => (
                      <div
                        key={`${item.plateWeight}-${idx}`}
                        title={`${item.plateWeight} ${weightUnit}`}
                        className={`flex items-center justify-center rounded-[3px] shadow-[var(--shadow-xs)] ${getPlateVisualClass(
                          item.plateWeight,
                          weightUnit
                        )}`}
                      >
                        <span className="rotate-90 text-[10px] font-bold leading-none">
                          {item.plateWeight}
                        </span>
                      </div>
                    ))
                  )
                )}
                <div className="h-2.5 flex-1 rounded-r bg-[var(--fg-quarterary)]" />
              </div>

              {plateResult.perSide.length > 0 && (
                <div className="flex flex-wrap gap-[var(--spacing-md)]">
                  {plateResult.perSide.map((item) => (
                    <Badge key={item.plateWeight} size="md" color="gray">
                      {item.countPerSide} × {item.plateWeight} {weightUnit}
                    </Badge>
                  ))}
                </div>
              )}

              {plateResult.remainder > 0 && (
                <p className="type-text-xs-medium text-[var(--text-warning-primary)]">
                  Closest achievable load leaves {plateResult.remainder} {weightUnit}{" "}
                  unloaded based on your configured plate sizes.
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-[var(--spacing-xl)]">
            <Input
              label={`Target Working Weight (${weightUnit})`}
              type="number"
              step={stepAmount}
              min={barbellWeight}
              value={workingWeightStr}
              onChange={(e) => setWorkingWeightStr(e.target.value)}
            />

            <div className="flex flex-col divide-y divide-[var(--border-secondary)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)]">
              {warmupSets.map((ws, idx) => (
                <div
                  key={`${ws.weight}-${idx}`}
                  className="flex items-center justify-between px-[var(--spacing-xl)] py-[var(--spacing-lg)]"
                >
                  <div className="flex items-center gap-[var(--spacing-md)]">
                    <Badge size="sm" color="warning">
                      W{idx + 1}
                    </Badge>
                    <span className="type-text-sm-semibold text-[var(--text-primary)]">
                      {ws.weight} {weightUnit} × {ws.reps} reps
                    </span>
                  </div>
                  <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                    {ws.pctLabel}
                  </span>
                </div>
              ))}
            </div>

            {onInsertWarmupSets && (
              <Button
                size="md"
                hierarchy="primary"
                onClick={() => {
                  onInsertWarmupSets(warmupSets);
                  onClose();
                }}
                iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
              >
                Insert {warmupSets.length} Warm-up Sets into Exercise
              </Button>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
