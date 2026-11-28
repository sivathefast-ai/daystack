"use client";

import { useCallback, useEffect, useState } from "react";
import type { TodoHobbyPreferences } from "../../types/tracker";
import { playTimerCompletionChime } from "../../utils/media";

export type FocusTimerMode = "pomodoro" | "stopwatch";
export type FocusPomodoroPhase = "focus" | "short_break" | "long_break";
export type FocusTargetType = "task" | "hobby" | "none";

export interface FocusTimerState {
  mode: FocusTimerMode;
  phase: FocusPomodoroPhase;
  isRunning: boolean;
  hasStarted: boolean;
  remainingSeconds: number;
  totalPhaseSeconds: number;
  elapsedSeconds: number;
  targetType: FocusTargetType;
  targetId: string;
  sessionNotes: string;
  completedPomodoros: number;
  completionNotice: string | null;
}

function getPhaseSeconds(
  phase: FocusPomodoroPhase,
  preferences: TodoHobbyPreferences
): number {
  const mins =
    phase === "focus"
      ? preferences.pomodoroFocusMin
      : phase === "short_break"
        ? preferences.pomodoroShortBreakMin
        : preferences.pomodoroLongBreakMin;
  return Math.max(60, mins * 60);
}

export function useFocusTimer({
  preferences,
  todayIso,
  onRecordCompleted,
}: {
  preferences: TodoHobbyPreferences;
  todayIso: string;
  onRecordCompleted: (input: {
    mode: FocusTimerMode;
    targetType: FocusTargetType;
    targetId?: string;
    durationMinutes: number;
    todayIso: string;
    notes?: string;
  }) => void;
}) {
  const [state, setState] = useState<FocusTimerState>(() => ({
    mode: "pomodoro",
    phase: "focus",
    isRunning: false,
    hasStarted: false,
    remainingSeconds: preferences.pomodoroFocusMin * 60,
    totalPhaseSeconds: preferences.pomodoroFocusMin * 60,
    elapsedSeconds: 0,
    targetType: "none",
    targetId: "",
    sessionNotes: "",
    completedPomodoros: 0,
    completionNotice: null,
  }));

  useEffect(() => {
    if (!state.isRunning) return;

    const interval = window.setInterval(() => {
      setState((prev) => {
        if (!prev.isRunning) return prev;

        if (prev.mode === "stopwatch") {
          return {
            ...prev,
            hasStarted: true,
            elapsedSeconds: prev.elapsedSeconds + 1,
          };
        }

        if (prev.remainingSeconds > 1) {
          return {
            ...prev,
            hasStarted: true,
            remainingSeconds: prev.remainingSeconds - 1,
          };
        }

        // Pomodoro phase finished!
        if (preferences.soundEffects) {
          playTimerCompletionChime();
        }

        const completedFocus = prev.phase === "focus";
        if (completedFocus) {
          const mins = Math.max(1, Math.round(prev.totalPhaseSeconds / 60));
          onRecordCompleted({
            mode: "pomodoro",
            targetType: prev.targetType,
            targetId: prev.targetId || undefined,
            durationMinutes: mins,
            todayIso,
            notes: prev.sessionNotes || undefined,
          });
        }

        const nextPomodoroCount = completedFocus
          ? prev.completedPomodoros + 1
          : prev.completedPomodoros;
        const nextPhase: FocusPomodoroPhase = completedFocus
          ? nextPomodoroCount % 4 === 0
            ? "long_break"
            : "short_break"
          : "focus";
        const nextSecs = getPhaseSeconds(nextPhase, preferences);

        return {
          ...prev,
          isRunning: false,
          hasStarted: false,
          phase: nextPhase,
          remainingSeconds: nextSecs,
          totalPhaseSeconds: nextSecs,
          completedPomodoros: nextPomodoroCount,
          completionNotice: completedFocus
            ? `Logged ${Math.max(1, Math.round(prev.totalPhaseSeconds / 60))}m focus session! Ready for ${nextPhase === "long_break" ? "Long Break" : "Short Break"}.`
            : "Break complete! Ready for the next Focus round.",
        };
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [
    state.isRunning,
    preferences,
    todayIso,
    onRecordCompleted,
  ]);

  const startOrPause = useCallback(() => {
    setState((prev) => {
      const nextRunning = !prev.isRunning;
      const secs =
        !prev.hasStarted && prev.mode === "pomodoro"
          ? getPhaseSeconds(prev.phase, preferences)
          : prev.remainingSeconds;
      const totalSecs =
        !prev.hasStarted && prev.mode === "pomodoro"
          ? secs
          : prev.totalPhaseSeconds;
      return {
        ...prev,
        isRunning: nextRunning,
        hasStarted: true,
        remainingSeconds: secs,
        totalPhaseSeconds: totalSecs,
        completionNotice: null,
      };
    });
  }, [preferences]);

  const resetTimer = useCallback(
    (overrideMins?: number) => {
      setState((prev) => {
        if (prev.mode === "stopwatch") {
          return {
            ...prev,
            isRunning: false,
            hasStarted: false,
            elapsedSeconds: 0,
            completionNotice: null,
          };
        }
        const secs = overrideMins
          ? Math.max(60, overrideMins * 60)
          : getPhaseSeconds(prev.phase, preferences);
        return {
          ...prev,
          isRunning: false,
          hasStarted: false,
          remainingSeconds: secs,
          totalPhaseSeconds: secs,
          completionNotice: null,
        };
      });
    },
    [preferences]
  );

  const switchMode = useCallback(
    (mode: FocusTimerMode) => {
      setState((prev) => {
        const secs = getPhaseSeconds("focus", preferences);
        return {
          ...prev,
          mode,
          phase: "focus",
          isRunning: false,
          hasStarted: false,
          remainingSeconds: secs,
          totalPhaseSeconds: secs,
          elapsedSeconds: 0,
          completionNotice: null,
        };
      });
    },
    [preferences]
  );

  const switchPhase = useCallback(
    (phase: FocusPomodoroPhase, explicitMins?: number) => {
      setState((prev) => {
        const secs = explicitMins
          ? Math.max(60, explicitMins * 60)
          : getPhaseSeconds(phase, preferences);
        return {
          ...prev,
          mode: "pomodoro",
          phase,
          isRunning: false,
          hasStarted: false,
          remainingSeconds: secs,
          totalPhaseSeconds: secs,
          completionNotice: null,
        };
      });
    },
    [preferences]
  );

  const setTarget = useCallback(
    (targetType: FocusTargetType, targetId = "", autoStart = false) => {
      setState((prev) => {
        const secs =
          !prev.hasStarted && prev.mode === "pomodoro"
            ? getPhaseSeconds(prev.phase, preferences)
            : prev.remainingSeconds;
        const totalSecs =
          !prev.hasStarted && prev.mode === "pomodoro"
            ? secs
            : prev.totalPhaseSeconds;
        return {
          ...prev,
          targetType,
          targetId,
          remainingSeconds: secs,
          totalPhaseSeconds: totalSecs,
          hasStarted: autoStart ? true : prev.hasStarted,
          isRunning: autoStart ? true : prev.isRunning,
          completionNotice: null,
        };
      });
    },
    [preferences]
  );

  const setSessionNotes = useCallback((notes: string) => {
    setState((prev) => ({ ...prev, sessionNotes: notes }));
  }, []);

  const finishAndLogNow = useCallback(() => {
    setState((prev) => {
      const elapsedMins =
        prev.mode === "stopwatch"
          ? Math.max(1, Math.round(prev.elapsedSeconds / 60))
          : Math.max(
              1,
              Math.round((prev.totalPhaseSeconds - prev.remainingSeconds) / 60)
            );
      if (preferences.soundEffects) {
        playTimerCompletionChime();
      }
      onRecordCompleted({
        mode: prev.mode,
        targetType: prev.targetType,
        targetId: prev.targetId || undefined,
        durationMinutes: elapsedMins,
        todayIso,
        notes: prev.sessionNotes || undefined,
      });
      const focusSecs = getPhaseSeconds("focus", preferences);
      return {
        ...prev,
        isRunning: false,
        hasStarted: false,
        elapsedSeconds: 0,
        remainingSeconds: focusSecs,
        totalPhaseSeconds: focusSecs,
        sessionNotes: "",
        completedPomodoros:
          prev.mode === "pomodoro" && prev.phase === "focus"
            ? prev.completedPomodoros + 1
            : prev.completedPomodoros,
        completionNotice: `Saved ${elapsedMins}m focus session cleanly!`,
      };
    });
  }, [preferences, todayIso, onRecordCompleted]);

  const dismissNotice = useCallback(() => {
    setState((prev) => ({ ...prev, completionNotice: null }));
  }, []);

  // Derived view respects hydrated preferences while idle before start
  const derivedState: FocusTimerState =
    !state.isRunning && !state.hasStarted && state.mode === "pomodoro"
      ? {
          ...state,
          remainingSeconds: getPhaseSeconds(state.phase, preferences),
          totalPhaseSeconds: getPhaseSeconds(state.phase, preferences),
        }
      : state;

  return {
    state: derivedState,
    startOrPause,
    resetTimer,
    switchMode,
    switchPhase,
    setTarget,
    setSessionNotes,
    finishAndLogNow,
    dismissNotice,
  };
}
