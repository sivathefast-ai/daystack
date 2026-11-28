"use client";

import {
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  Save,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useMemo } from "react";
import { Badge, Button, Input, Select } from "@/components/ui";
import { cn } from "@/lib/cn";
import type {
  FocusSessionRecord,
  HobbyProfile,
  TodoHobbyPreferences,
  TodoTask,
} from "../../types/tracker";
import { formatMinutesVerbose } from "../../utils/tracker";
import type {
  FocusPomodoroPhase,
  FocusTargetType,
  FocusTimerState,
} from "./use-focus-timer";

interface FocusTimerViewProps {
  timer: FocusTimerState;
  tasks: TodoTask[];
  hobbies: HobbyProfile[];
  focusHistory: FocusSessionRecord[];
  preferences: TodoHobbyPreferences;
  todayIso: string;
  onStartOrPause: () => void;
  onReset: (overrideMins?: number) => void;
  onSwitchMode: (mode: "pomodoro" | "stopwatch") => void;
  onSwitchPhase: (phase: FocusPomodoroPhase, explicitMins?: number) => void;
  onSetTarget: (targetType: FocusTargetType, targetId?: string) => void;
  onSetNotes: (notes: string) => void;
  onFinishAndLog: () => void;
  onDismissNotice: () => void;
  onUpdatePreferences: (patch: Partial<TodoHobbyPreferences>) => void;
}

export function formatMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function FocusTimerView({
  timer,
  tasks,
  hobbies,
  focusHistory,
  preferences,
  todayIso,
  onStartOrPause,
  onReset,
  onSwitchMode,
  onSwitchPhase,
  onSetTarget,
  onSetNotes,
  onFinishAndLog,
  onDismissNotice,
  onUpdatePreferences,
}: FocusTimerViewProps) {
  const activeTasks = useMemo(
    () => tasks.filter((t) => t.status !== "done"),
    [tasks]
  );

  const taskMap = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const hobbyMap = useMemo(
    () => new Map(hobbies.map((h) => [h.id, h])),
    [hobbies]
  );

  const todayFocusMins = useMemo(
    () =>
      focusHistory
        .filter((f) => f.completedAt.slice(0, 10) === todayIso)
        .reduce((acc, f) => acc + f.durationMinutes, 0),
    [focusHistory, todayIso]
  );

  const dailyPct = Math.min(
    100,
    Math.round(
      (todayFocusMins / Math.max(1, preferences.dailyFocusGoalMin)) * 100
    )
  );

  const ringProgress =
    timer.mode === "pomodoro"
      ? 1 - timer.remainingSeconds / Math.max(1, timer.totalPhaseSeconds)
      : (timer.elapsedSeconds % 60) / 60;

  const circumference = 2 * Math.PI * 84;
  const strokeOffset = circumference * (1 - Math.max(0, Math.min(1, ringProgress)));

  const selectValue =
    timer.targetType === "none"
      ? "none"
      : `${timer.targetType}:${timer.targetId}`;

  const canFinishEarly =
    timer.mode === "stopwatch"
      ? timer.elapsedSeconds >= 10
      : timer.totalPhaseSeconds - timer.remainingSeconds >= 10;

  function handleLinkedChange(rawVal: string) {
    if (rawVal === "none") {
      onSetTarget("none", "");
      return;
    }
    const [kind, ...rest] = rawVal.split(":");
    const id = rest.join(":");
    if (kind === "task" || kind === "hobby") {
      onSetTarget(kind, id);
    }
  }

  return (
    <div className="space-y-[var(--spacing-2xl)]">
      {timer.completionNotice ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-xl)] border border-[var(--utility-success-200)] bg-[var(--bg-success-secondary)] px-[var(--spacing-lg)] py-[var(--spacing-md)]">
          <span className="flex items-center gap-2 type-text-sm-medium text-[var(--text-success-primary)]">
            <CheckCircle2 className="h-4 w-4" />
            {timer.completionNotice}
          </span>
          <Button size="sm" hierarchy="tertiary-gray" onClick={onDismissNotice}>
            Dismiss
          </Button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-[var(--spacing-xl)] lg:grid-cols-12">
        {/* Main Timer Panel */}
        <section className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)] lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-0.5">
              {(["pomodoro", "stopwatch"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onSwitchMode(m)}
                  className={cn(
                    "cursor-pointer rounded-[var(--radius-sm)] px-3 py-1 type-text-xs-semibold transition-colors",
                    timer.mode === m
                      ? "bg-[var(--bg-primary)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
                      : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                  )}
                >
                  {m === "pomodoro" ? "Pomodoro" : "Stopwatch"}
                </button>
              ))}
            </div>

            {timer.mode === "pomodoro" ? (
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: "focus" as FocusPomodoroPhase, label: "Focus" },
                    {
                      id: "short_break" as FocusPomodoroPhase,
                      label: "Short Break",
                    },
                    {
                      id: "long_break" as FocusPomodoroPhase,
                      label: "Long Break",
                    },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSwitchPhase(p.id)}
                    className={cn(
                      "cursor-pointer rounded-[var(--radius-md)] border px-2.5 py-1 type-text-xs-medium transition-colors",
                      timer.phase === p.id
                        ? "border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)] text-[var(--utility-brand-700)]"
                        : "border-transparent text-[var(--text-tertiary)] hover:bg-[var(--bg-secondary)]"
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Clock Ring */}
          <div className="my-[var(--spacing-2xl)] flex flex-col items-center">
            <div className="relative flex h-52 w-52 items-center justify-center">
              <svg className="h-52 w-52 -rotate-90" viewBox="0 0 192 192">
                <circle
                  cx="96"
                  cy="96"
                  r="84"
                  fill="none"
                  stroke="var(--bg-tertiary)"
                  strokeWidth="10"
                />
                <circle
                  cx="96"
                  cy="96"
                  r="84"
                  fill="none"
                  stroke={
                    timer.phase === "focus" || timer.mode === "stopwatch"
                      ? "var(--bg-brand-solid)"
                      : "var(--utility-success-500)"
                  }
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeOffset}
                  className="transition-[stroke-dashoffset] duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="type-text-xs-semibold uppercase tracking-wide text-[var(--text-quaternary)]">
                  {timer.mode === "stopwatch"
                    ? "Elapsed"
                    : timer.phase.replace("_", " ")}
                </span>
                <span className="mt-1 font-mono text-4xl font-semibold tabular-nums text-[var(--text-primary)]">
                  {timer.mode === "pomodoro"
                    ? formatMmSs(timer.remainingSeconds)
                    : formatMmSs(timer.elapsedSeconds)}
                </span>
              </div>
            </div>

            {/* Timer Controls */}
            <div className="mt-[var(--spacing-lg)] flex flex-wrap items-center justify-center gap-[var(--spacing-md)]">
              <Button
                size="md"
                hierarchy="primary"
                iconLeading={
                  timer.isRunning ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )
                }
                onClick={onStartOrPause}
              >
                {timer.isRunning ? "Pause" : "Start Focus"}
              </Button>

              <Button
                size="md"
                hierarchy="secondary-gray"
                iconLeading={<RotateCcw className="h-4 w-4" />}
                onClick={() => onReset()}
              >
                Reset
              </Button>

              {canFinishEarly ? (
                <Button
                  size="md"
                  hierarchy="secondary-color"
                  iconLeading={<Save className="h-4 w-4" />}
                  onClick={onFinishAndLog}
                >
                  Log Elapsed Now
                </Button>
              ) : null}
            </div>
          </div>

          {/* Link Target Task / Hobby */}
          <div className="space-y-[var(--spacing-md)] border-t border-[var(--border-secondary)] pt-[var(--spacing-lg)]">
            <Select
              label="Link Session to a Task or Hobby (Auto-logs when finished)"
              value={selectValue}
              onChange={(e) => handleLinkedChange(e.target.value)}
            >
              <option value="none">Unlinked Deep Work</option>
              {hobbies.length > 0 ? (
                <optgroup label="Hobbies">
                  {hobbies.map((h) => (
                    <option key={h.id} value={`hobby:${h.id}`}>
                      Hobby: {h.name}
                    </option>
                  ))}
                </optgroup>
              ) : null}
              {activeTasks.length > 0 ? (
                <optgroup label="Active Tasks">
                  {activeTasks.map((t) => (
                    <option key={t.id} value={`task:${t.id}`}>
                      Task: {t.title}
                    </option>
                  ))}
                </optgroup>
              ) : null}
            </Select>

            <Input
              inputSize="sm"
              label="Optional Focus Note"
              placeholder="What do you want to finish in this block?"
              value={timer.sessionNotes}
              onChange={(e) => onSetNotes(e.target.value)}
            />
          </div>
        </section>

        {/* Right Side: Presets, Daily Goal & Focus Log */}
        <div className="space-y-[var(--spacing-xl)] lg:col-span-5">
          <section className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xl)] shadow-[var(--shadow-xs)]">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="type-text-md-semibold text-[var(--text-primary)]">
                  Today&apos;s Focus Goal
                </h3>
                <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                  {formatMinutesVerbose(todayFocusMins)} of{" "}
                  {formatMinutesVerbose(preferences.dailyFocusGoalMin)} target
                </p>
              </div>
              <Badge size="md" color="brand">
                {timer.completedPomodoros} Pomodoro
                {timer.completedPomodoros === 1 ? "" : "s"}
              </Badge>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-tertiary)]">
              <div
                className="h-full rounded-full bg-[var(--bg-brand-solid)] transition-all"
                style={{ width: `${dailyPct}%` }}
              />
            </div>
          </section>

          <section className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xl)] shadow-[var(--shadow-xs)]">
            <div className="mb-[var(--spacing-md)] flex items-center justify-between">
              <h3 className="type-text-md-semibold text-[var(--text-primary)]">
                Timer Durations & Sound
              </h3>
              <Button
                size="sm"
                hierarchy="tertiary-gray"
                onClick={() =>
                  onUpdatePreferences({
                    soundEffects: !preferences.soundEffects,
                  })
                }
                iconLeading={
                  preferences.soundEffects ? (
                    <Volume2 className="h-4 w-4 text-[var(--text-brand-secondary)]" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-[var(--text-quaternary)]" />
                  )
                }
              >
                {preferences.soundEffects ? "Chime On" : "Muted"}
              </Button>
            </div>

            <div className="grid grid-cols-3 gap-[var(--spacing-sm)]">
              <Input
                inputSize="sm"
                label="Focus (m)"
                type="number"
                min="1"
                max="120"
                value={String(preferences.pomodoroFocusMin)}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(120, Number(e.target.value) || 25));
                  onUpdatePreferences({ pomodoroFocusMin: val });
                  if (!timer.isRunning && timer.phase === "focus") {
                    onSwitchPhase("focus", val);
                  }
                }}
              />
              <Input
                inputSize="sm"
                label="Short (m)"
                type="number"
                min="1"
                max="30"
                value={String(preferences.pomodoroShortBreakMin)}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(30, Number(e.target.value) || 5));
                  onUpdatePreferences({ pomodoroShortBreakMin: val });
                  if (!timer.isRunning && timer.phase === "short_break") {
                    onSwitchPhase("short_break", val);
                  }
                }}
              />
              <Input
                inputSize="sm"
                label="Long (m)"
                type="number"
                min="1"
                max="60"
                value={String(preferences.pomodoroLongBreakMin)}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(60, Number(e.target.value) || 15));
                  onUpdatePreferences({ pomodoroLongBreakMin: val });
                  if (!timer.isRunning && timer.phase === "long_break") {
                    onSwitchPhase("long_break", val);
                  }
                }}
              />
            </div>
          </section>

          <section className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xl)] shadow-[var(--shadow-xs)]">
            <h3 className="mb-[var(--spacing-md)] type-text-md-semibold text-[var(--text-primary)]">
              Recent Focus Sessions
            </h3>
            {focusHistory.length === 0 ? (
              <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                Complete a Pomodoro or Stopwatch block to log focus time here.
              </p>
            ) : (
              <div className="space-y-2">
                {focusHistory.slice(0, 6).map((item) => {
                  const label =
                    item.targetType === "task" && item.targetId
                      ? taskMap.get(item.targetId)?.title ?? "Completed Task"
                      : item.targetType === "hobby" && item.targetId
                        ? hobbyMap.get(item.targetId)?.name ?? "Hobby Practice"
                        : "Unlinked Focus";
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--bg-secondary)] px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {item.targetType === "hobby" ? (
                          <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--text-brand-secondary)]" />
                        ) : (
                          <Timer className="h-3.5 w-3.5 shrink-0 text-[var(--text-tertiary)]" />
                        )}
                        <span className="truncate type-text-xs-semibold text-[var(--text-primary)]">
                          {label}
                        </span>
                      </div>
                      <Badge size="sm" color="gray">
                        {item.durationMinutes}m · {item.mode}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
