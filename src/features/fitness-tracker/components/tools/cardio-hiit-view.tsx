"use client";

import {
  Activity,
  Flame,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Timer,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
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
  CardioActivityType,
  CardioLog,
  FitnessPreferences,
} from "../../types/fitness";
import {
  formatDurationClock,
  formatDurationVerbose,
  formatPaceAndSpeed,
  playIntervalTone,
} from "../../utils/fitness";

interface CardioHiitViewProps {
  cardioLogs: CardioLog[];
  preferences: FitnessPreferences;
  todayIso: string;
  onAddCardioLog: (input: Omit<CardioLog, "id" | "createdAt">) => void;
  onDeleteCardioLog: (id: string) => void;
}

const CARDIO_ACTIVITIES: CardioActivityType[] = [
  "Running",
  "Cycling",
  "Rowing",
  "Swimming",
  "Walking",
  "HIIT",
  "Other",
];

type IntervalPhase = "idle" | "prep" | "work" | "rest" | "done";

const INTERVAL_PRESETS = [
  { label: "Tabata (20s / 10s × 8)", prep: 5, work: 20, rest: 10, rounds: 8 },
  { label: "HIIT (40s / 20s × 6)", prep: 5, work: 40, rest: 20, rounds: 6 },
  { label: "EMOM 10m (50s / 10s × 10)", prep: 5, work: 50, rest: 10, rounds: 10 },
  { label: "Sprint Intervals (30s / 90s × 6)", prep: 10, work: 30, rest: 90, rounds: 6 },
];

export function CardioHiitView({
  cardioLogs,
  preferences,
  todayIso,
  onAddCardioLog,
  onDeleteCardioLog,
}: CardioHiitViewProps) {
  const [subTab, setSubTab] = useState<"timer" | "cardio">("timer");

  // HIIT / Interval Timer config
  const [prepSec, setPrepSec] = useState(5);
  const [workSec, setWorkSec] = useState(20);
  const [restSec, setRestSec] = useState(10);
  const [rounds, setRounds] = useState(8);

  // Interval Runner state
  const [phase, setPhase] = useState<IntervalPhase>("idle");
  const [currentRound, setCurrentRound] = useState(1);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [isRunning, setIsRunning] = useState(false);

  // Cardio Logger form
  const [activity, setActivity] = useState<CardioActivityType>("Running");
  const [date, setDate] = useState(todayIso);
  const [durationMins, setDurationMins] = useState("30");
  const [distanceStr, setDistanceStr] = useState("5");
  const [intensity, setIntensity] =
    useState<CardioLog["intensity"]>("Moderate");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!isRunning || phase === "idle" || phase === "done") return;

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;

        // Phase transition
        if (phase === "prep") {
          if (preferences.soundAlerts) playIntervalTone("work");
          setPhase("work");
          return Math.max(1, workSec);
        }
        if (phase === "work") {
          if (currentRound >= rounds) {
            if (preferences.soundAlerts) playIntervalTone("done");
            setPhase("done");
            setIsRunning(false);
            return 0;
          }
          if (restSec > 0) {
            if (preferences.soundAlerts) playIntervalTone("rest");
            setPhase("rest");
            return restSec;
          }
          if (preferences.soundAlerts) playIntervalTone("work");
          setCurrentRound((r) => r + 1);
          return Math.max(1, workSec);
        }
        if (phase === "rest") {
          if (preferences.soundAlerts) playIntervalTone("work");
          setCurrentRound((r) => r + 1);
          setPhase("work");
          return Math.max(1, workSec);
        }
        return 0;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    isRunning,
    phase,
    currentRound,
    rounds,
    workSec,
    restSec,
    preferences.soundAlerts,
  ]);

  const startTimer = () => {
    setCurrentRound(1);
    if (prepSec > 0) {
      setPhase("prep");
      setSecondsLeft(prepSec);
    } else {
      if (preferences.soundAlerts) playIntervalTone("work");
      setPhase("work");
      setSecondsLeft(Math.max(1, workSec));
    }
    setIsRunning(true);
  };

  const resetTimer = () => {
    setIsRunning(false);
    setPhase("idle");
    setCurrentRound(1);
    setSecondsLeft(0);
  };

  const skipPhase = () => {
    if (phase === "prep") {
      if (preferences.soundAlerts) playIntervalTone("work");
      setPhase("work");
      setSecondsLeft(Math.max(1, workSec));
    } else if (phase === "work") {
      if (currentRound >= rounds) {
        if (preferences.soundAlerts) playIntervalTone("done");
        setPhase("done");
        setIsRunning(false);
        setSecondsLeft(0);
      } else if (restSec > 0) {
        if (preferences.soundAlerts) playIntervalTone("rest");
        setPhase("rest");
        setSecondsLeft(restSec);
      } else {
        setCurrentRound((r) => r + 1);
        setSecondsLeft(Math.max(1, workSec));
      }
    } else if (phase === "rest") {
      if (preferences.soundAlerts) playIntervalTone("work");
      setCurrentRound((r) => r + 1);
      setPhase("work");
      setSecondsLeft(Math.max(1, workSec));
    }
  };

  const totalTimerSec = prepSec + rounds * workSec + Math.max(0, rounds - 1) * restSec;

  // Cardio stats
  const cardioStats = useMemo(() => {
    const totalMins = Math.round(
      cardioLogs.reduce((s, c) => s + c.durationSec, 0) / 60
    );
    const totalDist =
      Math.round(
        cardioLogs.reduce((s, c) => s + (c.distance ?? 0), 0) * 10
      ) / 10;
    return { totalMins, totalDist, count: cardioLogs.length };
  }, [cardioLogs]);

  const previewPaceSpeed = useMemo(() => {
    const mins = Number(durationMins);
    const dist = Number(distanceStr);
    return formatPaceAndSpeed(
      Number.isFinite(dist) ? dist : undefined,
      Number.isFinite(mins) ? mins * 60 : 0,
      preferences.distanceUnit
    );
  }, [durationMins, distanceStr, preferences.distanceUnit]);

  const handleLogCardio = () => {
    const mins = Number(durationMins);
    if (!Number.isFinite(mins) || mins <= 0) return;
    const dist = distanceStr.trim() === "" ? undefined : Number(distanceStr);
    onAddCardioLog({
      activity,
      date: date || todayIso,
      durationSec: Math.round(mins * 60),
      distance: dist && Number.isFinite(dist) && dist > 0 ? dist : undefined,
      intensity,
      notes: notes.trim() || undefined,
    });
    setNotes("");
  };

  return (
    <div className="flex flex-col gap-[var(--spacing-2xl)]">
      <div>
        <h2 className="type-display-xs-semibold text-[var(--text-primary)]">
          Cardio Logger &amp; HIIT / Tabata Timer
        </h2>
        <p className="type-text-sm-regular text-[var(--text-tertiary)]">
          Run high-contrast interval timers or log cardio sessions with automatic pace &amp; speed calculations.
        </p>
      </div>

      <Tabs
        value={subTab}
        onChange={setSubTab}
        items={[
          {
            id: "timer",
            label: "Interval / HIIT Timer",
            icon: <Timer className="h-4 w-4" aria-hidden="true" />,
          },
          {
            id: "cardio",
            label: `Cardio Sessions (${cardioLogs.length})`,
            icon: <Activity className="h-4 w-4" aria-hidden="true" />,
          },
        ]}
      />

      {subTab === "timer" ? (
        <div className="grid gap-[var(--spacing-2xl)] lg:grid-cols-12">
          {/* Active Visual Timer Display */}
          <section
            className={cn(
              "flex flex-col items-center justify-between gap-[var(--spacing-2xl)] rounded-[var(--radius-xl)] border p-[var(--spacing-3xl)] text-center shadow-[var(--shadow-sm)] lg:col-span-7",
              phase === "work" &&
                "border-[var(--utility-success-200)] bg-[var(--utility-success-50)]",
              phase === "rest" &&
                "border-[var(--utility-blue-200)] bg-[var(--utility-blue-50)]",
              phase === "prep" &&
                "border-[var(--utility-warning-200)] bg-[var(--utility-warning-50)]",
              (phase === "idle" || phase === "done") &&
                "border-[var(--border-secondary)] bg-[var(--bg-primary)]"
            )}
          >
            <div className="flex w-full items-center justify-between">
              <Badge
                size="md"
                color={
                  phase === "work"
                    ? "success"
                    : phase === "rest"
                    ? "blue"
                    : phase === "prep"
                    ? "warning"
                    : phase === "done"
                    ? "brand"
                    : "gray"
                }
                dot
              >
                {phase === "idle"
                  ? "Ready"
                  : phase === "prep"
                  ? "Get Ready"
                  : phase === "work"
                  ? "WORK HARD"
                  : phase === "rest"
                  ? "REST & RECOVER"
                  : "Session Complete!"}
              </Badge>

              <span className="type-text-sm-semibold text-[var(--text-secondary)]">
                Round {phase === "idle" ? 1 : currentRound} / {rounds}
              </span>
            </div>

            <div className="py-[var(--spacing-xl)]">
              <p className="text-6xl font-bold tracking-tight tabular-nums text-[var(--text-primary)] sm:text-7xl">
                {phase === "idle"
                  ? formatDurationClock(prepSec > 0 ? prepSec : workSec)
                  : formatDurationClock(secondsLeft)}
              </p>
              <p className="mt-[var(--spacing-md)] type-text-sm-medium text-[var(--text-tertiary)]">
                Total workout length: {formatDurationVerbose(totalTimerSec)}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-[var(--spacing-lg)]">
              {phase === "idle" || phase === "done" ? (
                <Button
                  size="lg"
                  hierarchy="primary"
                  onClick={startTimer}
                  iconLeading={<Play className="h-4 w-4" aria-hidden="true" />}
                >
                  {phase === "done" ? "Restart Session" : "Start Interval Timer"}
                </Button>
              ) : (
                <>
                  <Button
                    size="lg"
                    hierarchy="primary"
                    onClick={() => setIsRunning((r) => !r)}
                    iconLeading={
                      isRunning ? (
                        <Pause className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Play className="h-4 w-4" aria-hidden="true" />
                      )
                    }
                  >
                    {isRunning ? "Pause" : "Resume"}
                  </Button>
                  <Button
                    size="lg"
                    hierarchy="secondary-gray"
                    onClick={skipPhase}
                    iconLeading={
                      <SkipForward className="h-4 w-4" aria-hidden="true" />
                    }
                  >
                    Skip Phase
                  </Button>
                </>
              )}

              {phase !== "idle" && (
                <Button
                  size="lg"
                  hierarchy="secondary-gray"
                  onClick={resetTimer}
                  iconLeading={
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  }
                >
                  Reset
                </Button>
              )}
            </div>
          </section>

          {/* Timer Config & Presets */}
          <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)] lg:col-span-5">
            <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
              Configure Intervals
            </h3>

            <div className="flex flex-wrap gap-[var(--spacing-sm)]">
              {INTERVAL_PRESETS.map((p) => (
                <Button
                  key={p.label}
                  size="sm"
                  hierarchy="secondary-gray"
                  disabled={phase !== "idle" && phase !== "done"}
                  onClick={() => {
                    setPrepSec(p.prep);
                    setWorkSec(p.work);
                    setRestSec(p.rest);
                    setRounds(p.rounds);
                  }}
                >
                  {p.label}
                </Button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-[var(--spacing-lg)]">
              <Input
                label="Prep (sec)"
                type="number"
                min={0}
                disabled={phase !== "idle" && phase !== "done"}
                value={String(prepSec)}
                onChange={(e) => setPrepSec(Math.max(0, Number(e.target.value)))}
              />
              <Input
                label="Rounds"
                type="number"
                min={1}
                disabled={phase !== "idle" && phase !== "done"}
                value={String(rounds)}
                onChange={(e) => setRounds(Math.max(1, Number(e.target.value)))}
              />
              <Input
                label="Work (sec)"
                type="number"
                min={5}
                disabled={phase !== "idle" && phase !== "done"}
                value={String(workSec)}
                onChange={(e) => setWorkSec(Math.max(1, Number(e.target.value)))}
              />
              <Input
                label="Rest (sec)"
                type="number"
                min={0}
                disabled={phase !== "idle" && phase !== "done"}
                value={String(restSec)}
                onChange={(e) => setRestSec(Math.max(0, Number(e.target.value)))}
              />
            </div>

            <Button
              size="md"
              hierarchy="secondary-color"
              onClick={() =>
                onAddCardioLog({
                  activity: "HIIT",
                  date: todayIso,
                  durationSec: Math.max(60, totalTimerSec),
                  intensity: "High",
                  notes: `${rounds} rounds (${workSec}s work / ${restSec}s rest)`,
                })
              }
              iconLeading={<Flame className="h-4 w-4" aria-hidden="true" />}
            >
              Quick-Log This HIIT Session
            </Button>
          </section>
        </div>
      ) : (
        <div className="flex flex-col gap-[var(--spacing-2xl)]">
          {/* Cardio KPI Strip */}
          <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-3">
            <MetricCard
              label="Total Cardio Sessions"
              value={String(cardioStats.count)}
              supportingText="Logged offline sessions"
              icon={<Activity className="h-5 w-5" aria-hidden="true" />}
            />
            <MetricCard
              label="Total Cardio Time"
              value={`${cardioStats.totalMins} min`}
              supportingText="Cumulative endurance work"
              icon={<Timer className="h-5 w-5" aria-hidden="true" />}
            />
            <MetricCard
              label="Total Distance"
              value={`${cardioStats.totalDist} ${preferences.distanceUnit}`}
              supportingText="Across distance-tracked sessions"
              icon={<Flame className="h-5 w-5" aria-hidden="true" />}
            />
          </div>

          <div className="grid gap-[var(--spacing-2xl)] lg:grid-cols-12">
            {/* Log Cardio Form */}
            <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)] lg:col-span-5">
              <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
                Log Cardio Session
              </h3>

              <div className="grid gap-[var(--spacing-lg)] sm:grid-cols-2">
                <Select
                  label="Activity"
                  value={activity}
                  onChange={(e) =>
                    setActivity(e.target.value as CardioActivityType)
                  }
                >
                  {CARDIO_ACTIVITIES.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </Select>

                <Input
                  label="Date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />

                <Input
                  label="Duration (minutes)"
                  type="number"
                  min={1}
                  step="1"
                  value={durationMins}
                  onChange={(e) => setDurationMins(e.target.value)}
                />

                <Input
                  label={`Distance (${preferences.distanceUnit}, opt.)`}
                  type="number"
                  min={0}
                  step="0.1"
                  value={distanceStr}
                  onChange={(e) => setDistanceStr(e.target.value)}
                />
              </div>

              <div className="grid gap-[var(--spacing-lg)] sm:grid-cols-2">
                <Select
                  label="Intensity"
                  value={intensity}
                  onChange={(e) =>
                    setIntensity(e.target.value as CardioLog["intensity"])
                  }
                >
                  <option value="Low">Low (Zone 1–2)</option>
                  <option value="Moderate">Moderate (Zone 3)</option>
                  <option value="High">High (Zone 4)</option>
                  <option value="Max">Max Effort (Zone 5)</option>
                </Select>

                <div className="flex flex-col justify-end rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-lg)] py-[var(--spacing-md)]">
                  <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                    Auto Pace &amp; Speed
                  </span>
                  <span className="type-text-sm-semibold text-[var(--text-primary)]">
                    {previewPaceSpeed.pace} · {previewPaceSpeed.speed}
                  </span>
                </div>
              </div>

              <Input
                label="Notes (Optional)"
                placeholder="Heart rate, route, treadmill incline..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />

              <Button
                size="lg"
                hierarchy="primary"
                onClick={handleLogCardio}
                iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
              >
                Save Cardio Session
              </Button>
            </section>

            {/* Cardio Logs List */}
            <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)] lg:col-span-7">
              <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
                Cardio History
              </h3>

              {cardioLogs.length === 0 ? (
                <EmptyState
                  icon={<Activity className="h-6 w-6" aria-hidden="true" />}
                  title="No cardio sessions logged yet"
                  description="Log a run, ride, row, or quick HIIT session on the left to track endurance volume and pace."
                />
              ) : (
                <div className="flex flex-col divide-y divide-[var(--border-secondary)]">
                  {cardioLogs.map((log) => {
                    const { pace, speed } = formatPaceAndSpeed(
                      log.distance,
                      log.durationSec,
                      preferences.distanceUnit
                    );
                    return (
                      <div
                        key={log.id}
                        className="flex flex-col justify-between gap-[var(--spacing-md)] py-[var(--spacing-lg)] first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                      >
                        <div className="flex flex-col gap-[var(--spacing-xxs)]">
                          <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
                            <span className="type-text-md-semibold text-[var(--text-primary)]">
                              {log.activity}
                            </span>
                            <Badge
                              size="sm"
                              color={
                                log.intensity === "Max" || log.intensity === "High"
                                  ? "warning"
                                  : "blue-light"
                              }
                            >
                              {log.intensity}
                            </Badge>
                          </div>
                          <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                            {formatLocalDate(log.date)} ·{" "}
                            {formatDurationVerbose(log.durationSec)}
                            {log.distance
                              ? ` · ${log.distance} ${preferences.distanceUnit} (${pace}, ${speed})`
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
                          onClick={() => onDeleteCardioLog(log.id)}
                          aria-label="Delete cardio log"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
