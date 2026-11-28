"use client";

import { Award, Trophy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Badge, Button, Modal } from "@/components/ui";
import {
  addBodyMeasurement,
  addCardioLog,
  addCustomExercise,
  addProgressPhoto,
  deleteBodyMeasurement,
  deleteBodyWeight,
  deleteCardioLog,
  deleteCustomExercise,
  deleteProgressPhoto,
  deleteReadinessLog,
  deleteRoutine,
  deleteWorkoutSession,
  discardActiveWorkout,
  duplicateRoutine,
  finishActiveWorkout,
  importFitnessBackupJson,
  loadSampleWorkoutHistory,
  resetAllFitnessData,
  saveRoutine,
  saveWorkoutAsRoutine,
  startEmptyWorkout,
  startWorkoutFromPastSession,
  startWorkoutFromRoutine,
  updateActiveWorkout,
  updateExercise,
  updateFitnessPreferences,
  updateWeeklySplitDay,
  updateWorkoutSession,
  upsertBodyWeight,
  upsertReadinessLog,
  useFitnessState,
  useTodayIsoDate,
} from "../storage/store";
import type {
  FitnessNavSection,
  WorkoutPRRecord,
  WorkoutSession,
} from "../types/fitness";
import {
  computeWorkoutMetrics,
  formatDurationVerbose,
  formatVolume,
  PR_KIND_LABELS,
} from "../utils/fitness";
import { AnalyticsPrsView } from "./analytics/analytics-prs-view";
import { BodyRecoveryView } from "./body/body-recovery-view";
import { FitnessDashboard } from "./dashboard/fitness-dashboard";
import { ExerciseLibraryView } from "./exercises/exercise-library-view";
import { MuscleRecoveryView } from "./recovery/muscle-recovery-view";
import { RoutinesSplitView } from "./routines/routines-split-view";
import { FitnessSettingsView } from "./settings/fitness-settings-view";
import { FitnessShell } from "./shell/fitness-shell";
import { CardioHiitView } from "./tools/cardio-hiit-view";
import { ActiveWorkoutView } from "./workout/active-workout-view";

export function FitnessTrackerView() {
  const { data, isHydrated } = useFitnessState();
  const todayIso = useTodayIsoDate();

  const [activeSection, setActiveSection] =
    useState<FitnessNavSection>("dashboard");
  const [isWorkoutMinimized, setIsWorkoutMinimized] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [savedSummary, setSavedSummary] = useState<{
    session: WorkoutSession;
    prs: WorkoutPRRecord[];
  } | null>(null);

  const activeWorkout = data.activeWorkout;

  const exerciseMap = useMemo(
    () => new Map(data.exercises.map((e) => [e.id, e])),
    [data.exercises]
  );

  const activeMetrics = useMemo(
    () =>
      activeWorkout
        ? computeWorkoutMetrics(activeWorkout.exercises, exerciseMap)
        : { totalVolume: 0, completedSetsCount: 0 },
    [activeWorkout, exerciseMap]
  );

  // Live session elapsed timer (updates purely inside async timer callbacks)
  useEffect(() => {
    if (!activeWorkout) return;
    const immediate = window.setTimeout(() => setNowMs(Date.now()), 0);
    const interval = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(interval);
    };
  }, [activeWorkout]);

  const elapsedSeconds =
    activeWorkout && nowMs !== null
      ? Math.max(
          0,
          Math.floor((nowMs - new Date(activeWorkout.startedAt).getTime()) / 1000)
        )
      : 0;

  const handleStartRoutine = (routineId: string) => {
    const started = startWorkoutFromRoutine(routineId);
    if (started) {
      setIsWorkoutMinimized(false);
    }
  };

  const handleStartEmpty = () => {
    startEmptyWorkout("Quick Workout");
    setIsWorkoutMinimized(false);
  };

  const handleRepeatWorkout = (workoutId: string) => {
    const started = startWorkoutFromPastSession(workoutId);
    if (started) {
      setIsWorkoutMinimized(false);
    }
  };

  const handleFinish = (options: { updateBaseRoutine: boolean }) => {
    const result = finishActiveWorkout(options);
    if (result) {
      setIsWorkoutMinimized(false);
      setSavedSummary({ session: result.savedSession, prs: result.prs });
      setActiveSection("dashboard");
    }
  };

  return (
    <FitnessShell
      activeSection={activeSection}
      onSectionChange={(sec) => {
        setActiveSection(sec);
        if (activeWorkout) {
          setIsWorkoutMinimized(true);
        }
      }}
      activeWorkout={activeWorkout}
      isWorkoutMinimized={isWorkoutMinimized}
      elapsedSeconds={elapsedSeconds}
      weightUnit={data.preferences.weightUnit}
      completedSetsCount={activeMetrics.completedSetsCount}
      totalVolume={activeMetrics.totalVolume}
      exercisesCount={data.exercises.length}
      routinesCount={data.routines.length}
      onResumeActiveWorkout={() => setIsWorkoutMinimized(false)}
      onQuickStartEmpty={handleStartEmpty}
    >
      {/* Active Workout View takes center stage unless minimized */}
      {activeWorkout && !isWorkoutMinimized ? (
        <ActiveWorkoutView
          activeWorkout={activeWorkout}
          elapsedSeconds={elapsedSeconds}
          exercises={data.exercises}
          previousWorkouts={data.workouts}
          preferences={data.preferences}
          onUpdateWorkout={updateActiveWorkout}
          onDiscard={() => {
            discardActiveWorkout();
            setIsWorkoutMinimized(false);
          }}
          onFinish={handleFinish}
          onMinimize={() => setIsWorkoutMinimized(true)}
          onCreateCustomExercise={addCustomExercise}
        />
      ) : activeSection === "dashboard" ? (
        <FitnessDashboard
          data={data}
          todayIso={todayIso}
          isHydrated={isHydrated}
          onStartRoutine={handleStartRoutine}
          onStartEmpty={handleStartEmpty}
          onRepeatWorkout={handleRepeatWorkout}
          onLoadSamples={loadSampleWorkoutHistory}
          onNavigate={setActiveSection}
        />
      ) : activeSection === "routines" ? (
        <RoutinesSplitView
          routines={data.routines}
          weeklySplit={data.weeklySplit}
          exercises={data.exercises}
          preferences={data.preferences}
          todayIso={todayIso}
          onStartRoutine={handleStartRoutine}
          onSaveRoutine={saveRoutine}
          onDuplicateRoutine={duplicateRoutine}
          onDeleteRoutine={deleteRoutine}
          onUpdateWeeklySplitDay={updateWeeklySplitDay}
          onCreateCustomExercise={addCustomExercise}
        />
      ) : activeSection === "exercises" ? (
        <ExerciseLibraryView
          exercises={data.exercises}
          workouts={data.workouts}
          preferences={data.preferences}
          onCreateExercise={addCustomExercise}
          onUpdateExercise={updateExercise}
          onDeleteCustomExercise={deleteCustomExercise}
        />
      ) : activeSection === "recovery" ? (
        <MuscleRecoveryView
          workouts={data.workouts}
          exercises={data.exercises}
          preferences={data.preferences}
          todayIso={todayIso}
          onStartQuickWorkout={handleStartEmpty}
          onLoadSampleWorkouts={loadSampleWorkoutHistory}
        />
      ) : activeSection === "analytics" ? (
        <AnalyticsPrsView
          workouts={data.workouts}
          cardioLogs={data.cardioLogs}
          exercises={data.exercises}
          routines={data.routines}
          preferences={data.preferences}
          todayIso={todayIso}
          onRepeatWorkout={handleRepeatWorkout}
          onSaveAsRoutine={saveWorkoutAsRoutine}
          onUpdateWorkoutSession={updateWorkoutSession}
          onDeleteWorkoutSession={deleteWorkoutSession}
        />
      ) : activeSection === "tools" ? (
        <CardioHiitView
          cardioLogs={data.cardioLogs}
          preferences={data.preferences}
          todayIso={todayIso}
          onAddCardioLog={addCardioLog}
          onDeleteCardioLog={deleteCardioLog}
        />
      ) : activeSection === "body" ? (
        <BodyRecoveryView
          bodyWeights={data.bodyWeights}
          bodyMeasurements={data.bodyMeasurements}
          progressPhotos={data.progressPhotos}
          readinessLogs={data.readinessLogs}
          preferences={data.preferences}
          todayIso={todayIso}
          onUpsertWeight={upsertBodyWeight}
          onDeleteWeight={deleteBodyWeight}
          onAddMeasurement={addBodyMeasurement}
          onDeleteMeasurement={deleteBodyMeasurement}
          onAddPhoto={addProgressPhoto}
          onDeletePhoto={deleteProgressPhoto}
          onUpsertReadiness={upsertReadinessLog}
          onDeleteReadiness={deleteReadinessLog}
          onTogglePrivacy={() =>
            updateFitnessPreferences({
              privacyMode: !data.preferences.privacyMode,
            })
          }
        />
      ) : (
        <FitnessSettingsView
          data={data}
          todayIso={todayIso}
          onUpdatePreferences={updateFitnessPreferences}
          onImportBackup={importFitnessBackupJson}
          onResetAllData={resetAllFitnessData}
        />
      )}

      {/* Post-Workout Summary Modal */}
      {savedSummary && (
        <Modal
          open={Boolean(savedSummary)}
          onClose={() => setSavedSummary(null)}
          title="Workout Saved!"
          description={`${savedSummary.session.name} has been saved to your offline history.`}
          icon={<Award className="h-6 w-6 text-[var(--fg-brand-primary)]" aria-hidden="true" />}
          maxWidthClass="max-w-[var(--width-md)]"
          footer={
            <Button
              size="md"
              hierarchy="primary"
              onClick={() => setSavedSummary(null)}
            >
              Done
            </Button>
          }
        >
          <div className="flex flex-col gap-[var(--spacing-xl)]">
            <div className="grid grid-cols-3 gap-[var(--spacing-md)]">
              <div className="rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]">
                <p className="type-text-xs-medium text-[var(--text-tertiary)]">
                  Duration
                </p>
                <p className="type-text-lg-semibold text-[var(--text-primary)]">
                  {formatDurationVerbose(savedSummary.session.durationSec)}
                </p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]">
                <p className="type-text-xs-medium text-[var(--text-tertiary)]">
                  Volume
                </p>
                <p className="type-text-lg-semibold text-[var(--text-primary)]">
                  {formatVolume(
                    savedSummary.session.totalVolume,
                    data.preferences.weightUnit
                  )}
                </p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]">
                <p className="type-text-xs-medium text-[var(--text-tertiary)]">
                  Sets
                </p>
                <p className="type-text-lg-semibold text-[var(--text-primary)]">
                  {savedSummary.session.completedSetsCount}
                </p>
              </div>
            </div>

            {savedSummary.prs.length > 0 && (
              <div className="flex flex-col gap-[var(--spacing-md)]">
                <div className="flex items-center gap-[var(--spacing-sm)]">
                  <Trophy
                    className="h-4 w-4 text-[var(--utility-warning-600)]"
                    aria-hidden="true"
                  />
                  <span className="type-text-sm-semibold text-[var(--text-primary)]">
                    {savedSummary.prs.length} New Personal Record
                    {savedSummary.prs.length === 1 ? "" : "s"}!
                  </span>
                </div>
                <div className="flex max-h-48 flex-col gap-[var(--spacing-sm)] overflow-y-auto">
                  {savedSummary.prs.map((pr) => (
                    <div
                      key={pr.id}
                      className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--utility-warning-200)] bg-[var(--utility-warning-50)] px-[var(--spacing-lg)] py-[var(--spacing-md)]"
                    >
                      <span className="type-text-xs-semibold text-[var(--utility-warning-700)]">
                        {pr.exerciseName} — {PR_KIND_LABELS[pr.kind]}
                      </span>
                      <Badge size="sm" color="warning">
                        {pr.value} {pr.unitLabel}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}
    </FitnessShell>
  );
}
