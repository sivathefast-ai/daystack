"use client";

import {
  Camera,
  Eye,
  EyeOff,
  HeartPulse,
  Plus,
  Ruler,
  Scale,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  Badge,
  Button,
  EmptyState,
  Input,
  MetricCard,
  Select,
  Tabs,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatLocalDate } from "@/lib/format";
import type {
  BodyMeasurementEntry,
  BodyWeightEntry,
  DailyReadinessEntry,
  FitnessPreferences,
  ProgressPhotoEntry,
} from "../../types/fitness";

interface BodyRecoveryViewProps {
  bodyWeights: BodyWeightEntry[];
  bodyMeasurements: BodyMeasurementEntry[];
  progressPhotos: ProgressPhotoEntry[];
  readinessLogs: DailyReadinessEntry[];
  preferences: FitnessPreferences;
  todayIso: string;
  onUpsertWeight: (date: string, weight: number) => void;
  onDeleteWeight: (id: string) => void;
  onAddMeasurement: (
    input: Omit<BodyMeasurementEntry, "id" | "createdAt">
  ) => void;
  onDeleteMeasurement: (id: string) => void;
  onAddPhoto: (input: Omit<ProgressPhotoEntry, "id" | "createdAt">) => void;
  onDeletePhoto: (id: string) => void;
  onUpsertReadiness: (input: Omit<DailyReadinessEntry, "id">) => void;
  onDeleteReadiness: (id: string) => void;
  onTogglePrivacy: () => void;
}

type MeasurementSiteKey =
  | "bodyFatPct"
  | "waist"
  | "chest"
  | "hips"
  | "leftArm"
  | "rightArm"
  | "forearms"
  | "thighs"
  | "calves"
  | "shoulders"
  | "neck";

const MEASUREMENT_SITES: Array<{ key: MeasurementSiteKey; label: string; isPct?: boolean }> = [
  { key: "bodyFatPct", label: "Body Fat %", isPct: true },
  { key: "chest", label: "Chest" },
  { key: "waist", label: "Waist" },
  { key: "hips", label: "Hips" },
  { key: "shoulders", label: "Shoulders" },
  { key: "neck", label: "Neck" },
  { key: "leftArm", label: "Left Arm" },
  { key: "rightArm", label: "Right Arm" },
  { key: "forearms", label: "Forearms" },
  { key: "thighs", label: "Thighs" },
  { key: "calves", label: "Calves" },
];

async function compressPhotoToDataUrl(file: File): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Invalid image"));
    el.src = rawUrl;
  });

  const maxDim = 900;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return rawUrl;
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

function WeightMovingAvgChart({
  entries,
  weightUnit,
  privacyMode,
}: {
  entries: Array<{ date: string; weight: number; movingAvg: number }>;
  weightUnit: string;
  privacyMode: boolean;
}) {
  if (entries.length === 0) {
    return (
      <div className="flex h-52 flex-col items-center justify-center rounded-[var(--radius-xl)] border border-dashed border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-2xl)] text-center">
        <TrendingUp
          className="mb-[var(--spacing-sm)] h-6 w-6 text-[var(--fg-quarterary)]"
          aria-hidden="true"
        />
        <p className="type-text-sm-semibold text-[var(--text-secondary)]">
          No body weight entries yet
        </p>
        <p className="mt-[var(--spacing-xxs)] type-text-xs-regular text-[var(--text-tertiary)]">
          Log your daily or weekly weigh-ins to view your 7-day moving average trend.
        </p>
      </div>
    );
  }

  const width = 560;
  const height = 180;
  const padX = 32;
  const padY = 24;
  const recent = entries.slice(-24);
  const allVals = recent.flatMap((e) => [e.weight, e.movingAvg]);
  const minVal = Math.min(...allVals);
  const maxVal = Math.max(...allVals);
  const range = Math.max(0.5, maxVal - minVal);

  const toCoords = (selector: (e: (typeof recent)[number]) => number) =>
    recent.map((e, idx) => {
      const x =
        recent.length === 1
          ? width / 2
          : padX + (idx / (recent.length - 1)) * (width - padX * 2);
      const y =
        height -
        padY -
        ((selector(e) - minVal) / range) * (height - padY * 2);
      return { x, y, e };
    });

  const dailyCoords = toCoords((e) => e.weight);
  const avgCoords = toCoords((e) => e.movingAvg);
  const latest = recent[recent.length - 1];

  return (
    <div className="flex flex-col gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)]">
      <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)]">
        <div className="flex flex-wrap items-center gap-[var(--spacing-lg)]">
          <span className="type-text-md-semibold text-[var(--text-primary)]">
            Body Weight &amp; 7-Day Moving Average
          </span>
          <div className="flex items-center gap-[var(--spacing-md)] type-text-xs-medium text-[var(--text-tertiary)]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--utility-gray-400)]" />
              Daily
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--bg-brand-solid)]" />
              7-Day Avg
            </span>
          </div>
        </div>
        <Badge size="sm" color="brand">
          7d Avg: {privacyMode ? "•••" : `${latest.movingAvg} ${weightUnit}`}
        </Badge>
      </div>

      <div className={cn("transition-all", privacyMode && "blur-md select-none")}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-44 w-full overflow-visible"
          role="img"
          aria-label="Body weight and 7-day moving average chart"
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

          {dailyCoords.length > 1 && (
            <polyline
              fill="none"
              stroke="var(--utility-gray-400)"
              strokeWidth="2"
              strokeDasharray="3 3"
              points={dailyCoords.map((c) => `${c.x},${c.y}`).join(" ")}
            />
          )}
          {avgCoords.length > 1 && (
            <polyline
              fill="none"
              stroke="var(--bg-brand-solid)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={avgCoords.map((c) => `${c.x},${c.y}`).join(" ")}
            />
          )}

          {dailyCoords.map((c, idx) => (
            <circle
              key={`d-${idx}`}
              cx={c.x}
              cy={c.y}
              r="3.5"
              fill="var(--utility-gray-400)"
            />
          ))}
          {avgCoords.map((c, idx) => (
            <g key={`a-${idx}`}>
              <circle
                cx={c.x}
                cy={c.y}
                r="4.5"
                fill="var(--bg-primary)"
                stroke="var(--bg-brand-solid)"
                strokeWidth="2.5"
              />
              {(idx === 0 ||
                idx === avgCoords.length - 1 ||
                idx % Math.max(1, Math.floor(avgCoords.length / 4)) === 0) && (
                <text
                  x={c.x}
                  y={height - 4}
                  textAnchor="middle"
                  className="fill-[var(--text-quarterary)] text-[9px]"
                >
                  {formatLocalDate(c.e.date)}
                </text>
              )}
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}

export function BodyRecoveryView({
  bodyWeights,
  bodyMeasurements,
  progressPhotos,
  readinessLogs,
  preferences,
  todayIso,
  onUpsertWeight,
  onDeleteWeight,
  onAddMeasurement,
  onDeleteMeasurement,
  onAddPhoto,
  onDeletePhoto,
  onUpsertReadiness,
  onDeleteReadiness,
  onTogglePrivacy,
}: BodyRecoveryViewProps) {
  const [subTab, setSubTab] = useState<
    "weight" | "measurements" | "photos" | "readiness"
  >("weight");

  const { privacyMode, weightUnit, measurementUnit } = preferences;

  // Weight form state
  const [weightDate, setWeightDate] = useState(todayIso);
  const [weightValStr, setWeightValStr] = useState("");

  // Measurements form state
  const [measDate, setMeasDate] = useState(todayIso);
  const [measValues, setMeasValues] = useState<
    Partial<Record<MeasurementSiteKey, string>>
  >({});
  const [selectedMeasSite, setSelectedMeasSite] =
    useState<MeasurementSiteKey>("waist");

  // Progress photos form & Before/After comparison state
  const [photoDate, setPhotoDate] = useState(todayIso);
  const [photoWeightStr, setPhotoWeightStr] = useState("");
  const [photoLabel, setPhotoLabel] = useState("Front");
  const [beforePhotoId, setBeforePhotoId] = useState<string>("");
  const [afterPhotoId, setAfterPhotoId] = useState<string>("");

  // Readiness form state
  const [readyDate, setReadyDate] = useState(todayIso);
  const [sleepHoursStr, setSleepHoursStr] = useState("7.5");
  const [energyRating, setEnergyRating] = useState("4");
  const [sorenessRating, setSorenessRating] = useState("2");
  const [stepsStr, setStepsStr] = useState("8500");
  const [waterStr, setWaterStr] = useState("2.5");
  const [readyNotes, setReadyNotes] = useState("");

  // Compute 7-day moving average chronologically
  const weightSeries = useMemo(() => {
    const asc = [...bodyWeights].sort((a, b) => a.date.localeCompare(b.date));
    return asc.map((entry, idx) => {
      const entryTime = new Date(entry.date).getTime();
      const windowEntries = asc.slice(0, idx + 1).filter((candidate) => {
        const diffDays =
          (entryTime - new Date(candidate.date).getTime()) / 86400000;
        return diffDays >= 0 && diffDays <= 6;
      });
      const avg =
        windowEntries.reduce((sum, item) => sum + item.weight, 0) /
        Math.max(1, windowEntries.length);
      return {
        ...entry,
        movingAvg: Math.round(avg * 10) / 10,
      };
    });
  }, [bodyWeights]);

  const latestWeight = weightSeries[weightSeries.length - 1];
  const prevWeight =
    weightSeries.length > 1 ? weightSeries[weightSeries.length - 2] : undefined;
  const weightDelta =
    latestWeight && prevWeight
      ? Math.round((latestWeight.weight - prevWeight.weight) * 10) / 10
      : null;

  // Measurement site trend
  const measurementTrendPoints = useMemo(() => {
    const asc = [...bodyMeasurements].sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    return asc
      .filter((m) => typeof m[selectedMeasSite] === "number")
      .map((m) => ({
        date: m.date,
        value: m[selectedMeasSite] as number,
      }));
  }, [bodyMeasurements, selectedMeasSite]);

  // Photos sorted oldest -> newest for comparison defaults
  const photosChronological = useMemo(
    () => [...progressPhotos].sort((a, b) => a.date.localeCompare(b.date)),
    [progressPhotos]
  );

  const resolvedBeforePhoto =
    progressPhotos.find((p) => p.id === beforePhotoId) ??
    photosChronological[0] ??
    null;
  const resolvedAfterPhoto =
    progressPhotos.find((p) => p.id === afterPhotoId) ??
    photosChronological[photosChronological.length - 1] ??
    null;

  // Readiness averages
  const readinessStats = useMemo(() => {
    if (readinessLogs.length === 0) {
      return { avgSleep: "—", avgEnergy: "—", latestSteps: "—" };
    }
    const sleepList = readinessLogs.filter((r) => r.sleepHours !== undefined);
    const energyList = readinessLogs.filter((r) => r.energyRating !== undefined);
    const avgSleep =
      sleepList.length > 0
        ? `${(
            sleepList.reduce((s, r) => s + (r.sleepHours ?? 0), 0) /
            sleepList.length
          ).toFixed(1)} hrs`
        : "—";
    const avgEnergy =
      energyList.length > 0
        ? `${(
            energyList.reduce((s, r) => s + (r.energyRating ?? 0), 0) /
            energyList.length
          ).toFixed(1)} / 5`
        : "—";
    const latestSteps =
      readinessLogs[0]?.steps !== undefined
        ? readinessLogs[0].steps.toLocaleString()
        : "—";
    return { avgSleep, avgEnergy, latestSteps };
  }, [readinessLogs]);

  const handlePhotoUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressPhotoToDataUrl(file);
      const w =
        photoWeightStr.trim() === "" ? undefined : Number(photoWeightStr);
      onAddPhoto({
        date: photoDate || todayIso,
        weight: w && Number.isFinite(w) ? w : undefined,
        label: photoLabel.trim() || undefined,
        dataUrl,
      });
      setPhotoWeightStr("");
    } catch {
      // Ignore corrupt image reads gracefully
    } finally {
      event.target.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-[var(--spacing-2xl)]">
      {/* Header + Privacy Quick Toggle */}
      <div className="flex flex-col justify-between gap-[var(--spacing-lg)] sm:flex-row sm:items-center">
        <div>
          <h2 className="type-display-xs-semibold text-[var(--text-primary)]">
            Body Metrics, Progress Photos &amp; Recovery
          </h2>
          <p className="type-text-sm-regular text-[var(--text-tertiary)]">
            Track daily body weight trends, 11 body measurement sites, side-by-side physique photos, and readiness.
          </p>
        </div>

        <Button
          size="md"
          hierarchy={privacyMode ? "secondary-color" : "secondary-gray"}
          onClick={onTogglePrivacy}
          iconLeading={
            privacyMode ? (
              <Eye className="h-4 w-4" aria-hidden="true" />
            ) : (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            )
          }
        >
          {privacyMode ? "Privacy On (Reveal)" : "Privacy Blur Off"}
        </Button>
      </div>

      <Tabs
        value={subTab}
        onChange={setSubTab}
        items={[
          {
            id: "weight",
            label: `Body Weight (${bodyWeights.length})`,
            icon: <Scale className="h-4 w-4" aria-hidden="true" />,
          },
          {
            id: "measurements",
            label: `Measurements (${bodyMeasurements.length})`,
            icon: <Ruler className="h-4 w-4" aria-hidden="true" />,
          },
          {
            id: "photos",
            label: `Progress Photos (${progressPhotos.length})`,
            icon: <Camera className="h-4 w-4" aria-hidden="true" />,
          },
          {
            id: "readiness",
            label: `Readiness (${readinessLogs.length})`,
            icon: <HeartPulse className="h-4 w-4" aria-hidden="true" />,
          },
        ]}
      />

      {/* SUB-TAB 1: BODY WEIGHT */}
      {subTab === "weight" && (
        <div className="flex flex-col gap-[var(--spacing-2xl)]">
          <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-3">
            <MetricCard
              label="Latest Weight"
              value={
                privacyMode
                  ? "•••"
                  : latestWeight
                  ? `${latestWeight.weight} ${weightUnit}`
                  : "—"
              }
              supportingText={
                latestWeight
                  ? `Logged ${formatLocalDate(latestWeight.date)}`
                  : "No entries yet"
              }
              icon={<Scale className="h-5 w-5" aria-hidden="true" />}
            />
            <MetricCard
              label="7-Day Moving Average"
              value={
                privacyMode
                  ? "•••"
                  : latestWeight
                  ? `${latestWeight.movingAvg} ${weightUnit}`
                  : "—"
              }
              supportingText="Smoothed rolling trend"
              icon={<TrendingUp className="h-5 w-5" aria-hidden="true" />}
            />
            <MetricCard
              label="Recent Change"
              value={
                privacyMode
                  ? "•••"
                  : weightDelta !== null
                  ? `${weightDelta > 0 ? "+" : ""}${weightDelta} ${weightUnit}`
                  : "—"
              }
              supportingText="Since prior weigh-in"
              icon={<HeartPulse className="h-5 w-5" aria-hidden="true" />}
            />
          </div>

          <WeightMovingAvgChart
            entries={weightSeries}
            weightUnit={weightUnit}
            privacyMode={privacyMode}
          />

          <div className="grid gap-[var(--spacing-2xl)] lg:grid-cols-12">
            <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)] lg:col-span-5">
              <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
                Log Weigh-In
              </h3>
              <Input
                label="Date"
                type="date"
                value={weightDate}
                onChange={(e) => setWeightDate(e.target.value)}
              />
              <Input
                label={`Weight (${weightUnit})`}
                type="number"
                step="0.1"
                min={20}
                placeholder={weightUnit === "kg" ? "e.g., 74.5" : "e.g., 165.0"}
                value={weightValStr}
                onChange={(e) => setWeightValStr(e.target.value)}
              />
              <Button
                size="lg"
                hierarchy="primary"
                disabled={!weightValStr || Number(weightValStr) <= 0}
                onClick={() => {
                  const num = Number(weightValStr);
                  if (!Number.isFinite(num) || num <= 0) return;
                  onUpsertWeight(weightDate || todayIso, num);
                  setWeightValStr("");
                }}
                iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
              >
                Save Weight Entry
              </Button>
            </section>

            <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)] lg:col-span-7">
              <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
                Weight History
              </h3>
              {bodyWeights.length === 0 ? (
                <EmptyState
                  icon={<Scale className="h-6 w-6" aria-hidden="true" />}
                  title="No weigh-ins recorded"
                  description="Add your weight on the left to start tracking daily fluctuations and your 7-day trend."
                />
              ) : (
                <div className="flex max-h-80 flex-col divide-y divide-[var(--border-secondary)] overflow-y-auto">
                  {bodyWeights.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-[var(--spacing-md)] py-[var(--spacing-md)] first:pt-0 last:pb-0"
                    >
                      <span className="type-text-sm-medium text-[var(--text-secondary)]">
                        {formatLocalDate(entry.date)}
                      </span>
                      <div className="flex items-center gap-[var(--spacing-lg)]">
                        <span
                          className={cn(
                            "type-text-md-semibold text-[var(--text-primary)]",
                            privacyMode && "blur-sm select-none"
                          )}
                        >
                          {entry.weight} {weightUnit}
                        </span>
                        <Button
                          size="sm"
                          hierarchy="secondary-gray"
                          destructive
                          onClick={() => onDeleteWeight(entry.id)}
                          aria-label="Delete weight entry"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: BODY MEASUREMENTS */}
      {subTab === "measurements" && (
        <div className="flex flex-col gap-[var(--spacing-2xl)]">
          {/* Site Trend Selector + Quick Chart */}
          <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]">
            <div className="flex flex-col justify-between gap-[var(--spacing-md)] sm:flex-row sm:items-center">
              <div>
                <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
                  Measurement Trend
                </h3>
                <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                  Inspect circumference or body-fat % changes over time.
                </p>
              </div>
              <div className="w-full sm:w-56">
                <Select
                  aria-label="Select measurement site"
                  value={selectedMeasSite}
                  onChange={(e) =>
                    setSelectedMeasSite(e.target.value as MeasurementSiteKey)
                  }
                >
                  {MEASUREMENT_SITES.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label} ({s.isPct ? "%" : measurementUnit})
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {measurementTrendPoints.length === 0 ? (
              <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-2xl)] text-center type-text-sm-regular text-[var(--text-tertiary)]">
                Log at least one entry containing{" "}
                <strong>
                  {MEASUREMENT_SITES.find((s) => s.key === selectedMeasSite)?.label}
                </strong>{" "}
                below to view its trend.
              </div>
            ) : (
              <div
                className={cn(
                  "flex flex-wrap gap-[var(--spacing-md)]",
                  privacyMode && "blur-sm select-none"
                )}
              >
                {measurementTrendPoints.map((pt, idx) => {
                  const site = MEASUREMENT_SITES.find(
                    (s) => s.key === selectedMeasSite
                  );
                  return (
                    <div
                      key={`${pt.date}-${idx}`}
                      className="flex flex-col rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-xl)] py-[var(--spacing-md)]"
                    >
                      <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                        {formatLocalDate(pt.date)}
                      </span>
                      <span className="type-text-md-semibold text-[var(--text-primary)]">
                        {pt.value} {site?.isPct ? "%" : measurementUnit}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <div className="grid gap-[var(--spacing-2xl)] lg:grid-cols-12">
            {/* Log Measurements Form */}
            <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)] lg:col-span-6">
              <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
                Log Measurements ({measurementUnit})
              </h3>
              <Input
                label="Date"
                type="date"
                value={measDate}
                onChange={(e) => setMeasDate(e.target.value)}
              />
              <div className="grid grid-cols-2 gap-[var(--spacing-md)] sm:grid-cols-3">
                {MEASUREMENT_SITES.map((site) => (
                  <Input
                    key={site.key}
                    inputSize="sm"
                    label={`${site.label} (${site.isPct ? "%" : measurementUnit})`}
                    type="number"
                    step="0.1"
                    min={0}
                    placeholder="—"
                    value={measValues[site.key] ?? ""}
                    onChange={(e) =>
                      setMeasValues((prev) => ({
                        ...prev,
                        [site.key]: e.target.value,
                      }))
                    }
                  />
                ))}
              </div>
              <Button
                size="lg"
                hierarchy="primary"
                onClick={() => {
                  const payload: Omit<
                    BodyMeasurementEntry,
                    "id" | "createdAt"
                  > = {
                    date: measDate || todayIso,
                  };
                  let hasAny = false;
                  for (const site of MEASUREMENT_SITES) {
                    const raw = measValues[site.key];
                    if (raw !== undefined && raw.trim() !== "") {
                      const num = Number(raw);
                      if (Number.isFinite(num) && num > 0) {
                        payload[site.key] = num;
                        hasAny = true;
                      }
                    }
                  }
                  if (!hasAny) return;
                  onAddMeasurement(payload);
                  setMeasValues({});
                }}
                iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
              >
                Save Measurements
              </Button>
            </section>

            {/* Measurements History */}
            <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)] lg:col-span-6">
              <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
                Measurement Log History
              </h3>
              {bodyMeasurements.length === 0 ? (
                <EmptyState
                  icon={<Ruler className="h-6 w-6" aria-hidden="true" />}
                  title="No measurements logged yet"
                  description="Enter any combination of sites on the left (e.g., Waist, Chest, Arms) to track physique changes."
                />
              ) : (
                <div className="flex max-h-[420px] flex-col gap-[var(--spacing-lg)] overflow-y-auto">
                  {bodyMeasurements.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex flex-col gap-[var(--spacing-md)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-xl)]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="type-text-sm-semibold text-[var(--text-primary)]">
                          {formatLocalDate(entry.date)}
                        </span>
                        <Button
                          size="sm"
                          hierarchy="secondary-gray"
                          destructive
                          onClick={() => onDeleteMeasurement(entry.id)}
                          aria-label="Delete measurement entry"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                      <div
                        className={cn(
                          "flex flex-wrap gap-[var(--spacing-sm)]",
                          privacyMode && "blur-sm select-none"
                        )}
                      >
                        {MEASUREMENT_SITES.map((site) => {
                          const val = entry[site.key];
                          if (val === undefined) return null;
                          return (
                            <Badge key={site.key} size="sm" color="gray">
                              {site.label}: {val}{" "}
                              {site.isPct ? "%" : measurementUnit}
                            </Badge>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: PROGRESS PHOTOS & SIDE-BY-SIDE COMPARE */}
      {subTab === "photos" && (
        <div className="flex flex-col gap-[var(--spacing-2xl)]">
          {/* Upload Panel */}
          <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]">
            <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
              Add Progress Photo (Stored Offline)
            </h3>
            <div className="grid gap-[var(--spacing-lg)] sm:grid-cols-12">
              <div className="sm:col-span-3">
                <Input
                  label="Date"
                  type="date"
                  value={photoDate}
                  onChange={(e) => setPhotoDate(e.target.value)}
                />
              </div>
              <div className="sm:col-span-3">
                <Input
                  label={`Weight (${weightUnit}, opt.)`}
                  type="number"
                  step="0.1"
                  placeholder="Optional"
                  value={photoWeightStr}
                  onChange={(e) => setPhotoWeightStr(e.target.value)}
                />
              </div>
              <div className="sm:col-span-3">
                <Select
                  label="Pose / Angle"
                  value={photoLabel}
                  onChange={(e) => setPhotoLabel(e.target.value)}
                >
                  <option value="Front">Front</option>
                  <option value="Side">Side</option>
                  <option value="Back">Back</option>
                  <option value="Physique Check">Physique Check</option>
                </Select>
              </div>
              <div className="flex items-end sm:col-span-3">
                <label className="inline-flex h-11 w-full items-center justify-center gap-[var(--spacing-md)] rounded-[var(--radius-md)] border border-[var(--button-primary-border)] bg-[var(--button-primary-bg)] px-[var(--spacing-xl)] type-text-sm-semibold text-[var(--button-primary-fg)] shadow-[var(--shadow-xs)] hover:bg-[var(--button-primary-bg_hover)] cursor-pointer">
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>Upload Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>
          </section>

          {progressPhotos.length === 0 ? (
            <EmptyState
              icon={<Camera className="h-6 w-6" aria-hidden="true" />}
              title="No progress photos yet"
              description="Upload photos locally to compare your physique side-by-side over weeks and months. Photos never leave your browser."
            />
          ) : (
            <>
              {/* Side-by-Side Before & After Comparison */}
              {progressPhotos.length >= 2 &&
                resolvedBeforePhoto &&
                resolvedAfterPhoto && (
                  <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]">
                    <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)]">
                      <div>
                        <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
                          Side-by-Side Before &amp; After Comparison
                        </h3>
                        <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                          Compare any two check-in photos horizontally.
                        </p>
                      </div>
                      {resolvedBeforePhoto.weight &&
                        resolvedAfterPhoto.weight && (
                          <Badge size="md" color="brand">
                            {privacyMode
                              ? "Delta: •••"
                              : `Delta: ${(
                                  resolvedAfterPhoto.weight -
                                  resolvedBeforePhoto.weight
                                ).toFixed(1)} ${weightUnit}`}
                          </Badge>
                        )}
                    </div>

                    <div className="grid gap-[var(--spacing-xl)] md:grid-cols-2">
                      {[
                        {
                          title: "Before",
                          photo: resolvedBeforePhoto,
                          value: resolvedBeforePhoto.id,
                          onChange: setBeforePhotoId,
                        },
                        {
                          title: "After",
                          photo: resolvedAfterPhoto,
                          value: resolvedAfterPhoto.id,
                          onChange: setAfterPhotoId,
                        },
                      ].map((slot) => (
                        <div
                          key={slot.title}
                          className="flex flex-col gap-[var(--spacing-md)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-xl)]"
                        >
                          <div className="flex items-center justify-between gap-[var(--spacing-md)]">
                            <span className="type-text-sm-semibold text-[var(--text-primary)]">
                              {slot.title}
                            </span>
                            <Select
                              aria-label={`Select ${slot.title} photo`}
                              value={slot.value}
                              onChange={(e) => slot.onChange(e.target.value)}
                              className="w-56"
                            >
                              {photosChronological.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {formatLocalDate(p.date)} —{" "}
                                  {p.label ?? "Photo"}
                                </option>
                              ))}
                            </Select>
                          </div>

                          <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-primary)]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={slot.photo.dataUrl}
                              alt={`${slot.title} progress photo (${slot.photo.date})`}
                              className={cn(
                                "h-72 w-full object-contain transition-all",
                                privacyMode && "blur-xl"
                              )}
                            />
                          </div>

                          <div className="flex items-center justify-between type-text-xs-medium text-[var(--text-tertiary)]">
                            <span>
                              {formatLocalDate(slot.photo.date)} ·{" "}
                              {slot.photo.label ?? "Photo"}
                            </span>
                            <span>
                              {slot.photo.weight
                                ? privacyMode
                                  ? "•••"
                                  : `${slot.photo.weight} ${weightUnit}`
                                : ""}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

              {/* Gallery Grid */}
              <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-2 lg:grid-cols-3">
                {progressPhotos.map((photo) => (
                  <div
                    key={photo.id}
                    className="flex flex-col gap-[var(--spacing-md)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xl)] shadow-[var(--shadow-xs)]"
                  >
                    <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.dataUrl}
                        alt={`Progress photo ${photo.date}`}
                        className={cn(
                          "h-56 w-full object-cover transition-all",
                          privacyMode && "blur-xl"
                        )}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex flex-col">
                        <span className="type-text-sm-semibold text-[var(--text-primary)]">
                          {formatLocalDate(photo.date)}
                        </span>
                        <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                          {photo.label ?? "Check-in"}
                          {photo.weight
                            ? ` · ${
                                privacyMode
                                  ? "•••"
                                  : `${photo.weight} ${weightUnit}`
                              }`
                            : ""}
                        </span>
                      </div>
                      <Button
                        size="sm"
                        hierarchy="secondary-gray"
                        destructive
                        onClick={() => onDeletePhoto(photo.id)}
                        aria-label="Delete photo"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* SUB-TAB 4: DAILY READINESS / RECOVERY */}
      {subTab === "readiness" && (
        <div className="flex flex-col gap-[var(--spacing-2xl)]">
          <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-3">
            <MetricCard
              label="Average Sleep"
              value={readinessStats.avgSleep}
              supportingText="Across check-ins"
              icon={<HeartPulse className="h-5 w-5" aria-hidden="true" />}
            />
            <MetricCard
              label="Average Energy"
              value={readinessStats.avgEnergy}
              supportingText="Self-rated recovery (1–5)"
              icon={<TrendingUp className="h-5 w-5" aria-hidden="true" />}
            />
            <MetricCard
              label="Latest Daily Steps"
              value={readinessStats.latestSteps}
              supportingText="Most recent check-in"
              icon={<Scale className="h-5 w-5" aria-hidden="true" />}
            />
          </div>

          <div className="grid gap-[var(--spacing-2xl)] lg:grid-cols-12">
            <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)] lg:col-span-5">
              <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
                Daily Readiness Check-In
              </h3>
              <div className="grid gap-[var(--spacing-lg)] sm:grid-cols-2">
                <Input
                  label="Date"
                  type="date"
                  value={readyDate}
                  onChange={(e) => setReadyDate(e.target.value)}
                />
                <Input
                  label="Sleep (hours)"
                  type="number"
                  step="0.5"
                  min={0}
                  max={24}
                  value={sleepHoursStr}
                  onChange={(e) => setSleepHoursStr(e.target.value)}
                />
                <Select
                  label="Energy (1–5)"
                  value={energyRating}
                  onChange={(e) => setEnergyRating(e.target.value)}
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} / 5
                    </option>
                  ))}
                </Select>
                <Select
                  label="Soreness (1–5)"
                  value={sorenessRating}
                  onChange={(e) => setSorenessRating(e.target.value)}
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} / 5 {n === 1 ? "(Fresh)" : n === 5 ? "(Very Sore)" : ""}
                    </option>
                  ))}
                </Select>
                <Input
                  label="Daily Steps"
                  type="number"
                  min={0}
                  value={stepsStr}
                  onChange={(e) => setStepsStr(e.target.value)}
                />
                <Input
                  label="Water Intake (L)"
                  type="number"
                  step="0.25"
                  min={0}
                  value={waterStr}
                  onChange={(e) => setWaterStr(e.target.value)}
                />
              </div>
              <Input
                label="Recovery Notes (Optional)"
                placeholder="Feeling strong, slight knee tightness..."
                value={readyNotes}
                onChange={(e) => setReadyNotes(e.target.value)}
              />
              <Button
                size="lg"
                hierarchy="primary"
                onClick={() => {
                  onUpsertReadiness({
                    date: readyDate || todayIso,
                    sleepHours: sleepHoursStr ? Number(sleepHoursStr) : undefined,
                    energyRating: Number(energyRating),
                    sorenessRating: Number(sorenessRating),
                    steps: stepsStr ? Number(stepsStr) : undefined,
                    waterLiters: waterStr ? Number(waterStr) : undefined,
                    notes: readyNotes.trim() || undefined,
                  });
                  setReadyNotes("");
                }}
                iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
              >
                Save Readiness Check-In
              </Button>
            </section>

            <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)] lg:col-span-7">
              <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
                Recovery Log
              </h3>
              {readinessLogs.length === 0 ? (
                <EmptyState
                  icon={<HeartPulse className="h-6 w-6" aria-hidden="true" />}
                  title="No readiness check-ins yet"
                  description="Track sleep, energy, soreness, daily steps, and hydration to spot recovery trends."
                />
              ) : (
                <div className="flex flex-col divide-y divide-[var(--border-secondary)]">
                  {readinessLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-col justify-between gap-[var(--spacing-md)] py-[var(--spacing-lg)] first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                    >
                      <div className="flex flex-col gap-[var(--spacing-xs)]">
                        <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
                          <span className="type-text-sm-semibold text-[var(--text-primary)]">
                            {formatLocalDate(log.date)}
                          </span>
                          {log.energyRating !== undefined && (
                            <Badge size="sm" color="success">
                              Energy {log.energyRating}/5
                            </Badge>
                          )}
                          {log.sorenessRating !== undefined && (
                            <Badge size="sm" color="warning">
                              Soreness {log.sorenessRating}/5
                            </Badge>
                          )}
                        </div>
                        <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                          {log.sleepHours !== undefined
                            ? `${log.sleepHours}h sleep`
                            : ""}
                          {log.steps !== undefined
                            ? ` · ${log.steps.toLocaleString()} steps`
                            : ""}
                          {log.waterLiters !== undefined
                            ? ` · ${log.waterLiters}L water`
                            : ""}
                        </span>
                        {log.notes && (
                          <span className="type-text-xs-regular text-[var(--text-secondary)]">
                            {log.notes}
                          </span>
                        )}
                      </div>

                      <Button
                        size="sm"
                        hierarchy="secondary-gray"
                        destructive
                        onClick={() => onDeleteReadiness(log.id)}
                        aria-label="Delete readiness entry"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
