"use client";

import { useEffect, useSyncExternalStore } from "react";
import { getTodayIsoDate } from "@/lib/format";
import {
  buildSampleWorkoutSessions,
  DEFAULT_WEEKLY_SPLIT,
  SEED_EXERCISES,
  SEED_ROUTINES,
} from "../data/seed-exercises";
import {
  DEFAULT_FITNESS_PREFERENCES,
  type ActiveWorkoutState,
  type BodyMeasurementEntry,
  type BodyWeightEntry,
  type CardioActivityType,
  type CardioLog,
  type DailyReadinessEntry,
  type DayOfWeekKey,
  type Exercise,
  type FitnessPreferences,
  type FitnessStoreData,
  type LoggedSet,
  type MuscleGroup,
  type ProgressPhotoEntry,
  type RoutineExercise,
  type WorkoutExerciseLog,
  type WorkoutPRRecord,
  type WorkoutRoutine,
  type WorkoutSession,
} from "../types/fitness";
import {
  computeWorkoutMetrics,
  detectWorkoutPRs,
  getPreviousExerciseSets,
} from "../utils/fitness";
import {
  getCurrentAuthUserId,
  initSupabaseAuth,
  subscribeAuthUserId,
} from "@/lib/supabase/auth-store";
import {
  fetchModuleStateFromCloud,
  pushModuleStateToCloud,
  setModuleSyncState,
} from "@/lib/supabase/sync-bridge";
import { fitnessIdbGet, fitnessIdbSet } from "./idb";

const BASE_IDB_ROOT_KEY = "fitness-root-v1";
const BASE_FALLBACK_LS_KEY = "utility-hub:fitness-root-v1";

function getFitnessKeys(userId: string | null) {
  if (!userId) {
    return { idbKey: BASE_IDB_ROOT_KEY, lsKey: BASE_FALLBACK_LS_KEY };
  }
  return {
    idbKey: `${BASE_IDB_ROOT_KEY}:${userId}`,
    lsKey: `${BASE_FALLBACK_LS_KEY}:${userId}`,
  };
}

export function createFitnessId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createDefaultFitnessStoreData(): FitnessStoreData {
  return {
    version: 1,
    exercises: SEED_EXERCISES.map((ex) => ({
      ...ex,
      secondaryMuscles: [...ex.secondaryMuscles],
    })),
    routines: SEED_ROUTINES.map((r) => ({
      ...r,
      exercises: r.exercises.map((e) => ({
        ...e,
        sets: e.sets.map((s) => ({ ...s })),
      })),
    })),
    weeklySplit: DEFAULT_WEEKLY_SPLIT.map((d) => ({ ...d })),
    workouts: [],
    activeWorkout: null,
    cardioLogs: [],
    bodyWeights: [],
    bodyMeasurements: [],
    progressPhotos: [],
    readinessLogs: [],
    preferences: { ...DEFAULT_FITNESS_PREFERENCES },
  };
}

function mergeWithDefaults(raw: unknown): FitnessStoreData {
  const defaults = createDefaultFitnessStoreData();
  if (!raw || typeof raw !== "object") return defaults;
  const candidate = raw as Partial<FitnessStoreData>;

  // Ensure built-in seed exercises always exist even if custom ones were added
  const storedExercises = Array.isArray(candidate.exercises)
    ? candidate.exercises
    : [];
  const storedMap = new Map(storedExercises.map((e) => [e.id, e]));
  for (const seed of defaults.exercises) {
    if (!storedMap.has(seed.id)) {
      storedMap.set(seed.id, seed);
    }
  }

  return {
    version: 1,
    exercises: Array.from(storedMap.values()),
    routines:
      Array.isArray(candidate.routines) && candidate.routines.length > 0
        ? candidate.routines
        : defaults.routines,
    weeklySplit:
      Array.isArray(candidate.weeklySplit) && candidate.weeklySplit.length === 7
        ? candidate.weeklySplit
        : defaults.weeklySplit,
    workouts: Array.isArray(candidate.workouts) ? candidate.workouts : [],
    activeWorkout:
      candidate.activeWorkout && typeof candidate.activeWorkout === "object"
        ? candidate.activeWorkout
        : null,
    cardioLogs: Array.isArray(candidate.cardioLogs) ? candidate.cardioLogs : [],
    bodyWeights: Array.isArray(candidate.bodyWeights) ? candidate.bodyWeights : [],
    bodyMeasurements: Array.isArray(candidate.bodyMeasurements)
      ? candidate.bodyMeasurements
      : [],
    progressPhotos: Array.isArray(candidate.progressPhotos)
      ? candidate.progressPhotos
      : [],
    readinessLogs: Array.isArray(candidate.readinessLogs)
      ? candidate.readinessLogs
      : [],
    preferences: {
      ...DEFAULT_FITNESS_PREFERENCES,
      ...(candidate.preferences ?? {}),
    },
  };
}

const DEFAULT_SNAPSHOT: FitnessStoreData = createDefaultFitnessStoreData();

interface StoreInternal {
  state: FitnessStoreData;
  hydrated: boolean;
  hydrating: boolean;
  activeUserId: string | null;
  authBound: boolean;
  cloudTimer: number | null;
  listeners: Set<() => void>;
}

const store: StoreInternal = {
  state: DEFAULT_SNAPSHOT,
  hydrated: false,
  hydrating: false,
  activeUserId: null,
  authBound: false,
  cloudTimer: null,
  listeners: new Set(),
};

function notifyListeners() {
  store.listeners.forEach((listener) => listener());
}

function scheduleFitnessCloudPush(
  userId: string | null,
  next: FitnessStoreData
) {
  if (!userId || typeof window === "undefined") return;
  if (store.cloudTimer !== null) {
    window.clearTimeout(store.cloudTimer);
  }
  setModuleSyncState("fitness", "syncing", null);
  store.cloudTimer = window.setTimeout(() => {
    store.cloudTimer = null;
    if (store.activeUserId !== userId) return;
    void pushModuleStateToCloud(userId, "fitness", next);
  }, 600);
}

function persistState(next: FitnessStoreData, syncToCloud = true) {
  const scopeId = store.activeUserId;
  const { idbKey, lsKey } = getFitnessKeys(scopeId);

  store.state = next;
  notifyListeners();

  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(lsKey, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues for fallback mirror
  }
  void fitnessIdbSet(idbKey, next).catch(() => {
    // Fallback localStorage copy remains valid
  });

  if (syncToCloud && scopeId) {
    scheduleFitnessCloudPush(scopeId, next);
  }
}

function bindFitnessAuthScope() {
  if (store.authBound || typeof window === "undefined") return;
  store.authBound = true;
  initSupabaseAuth();
  subscribeAuthUserId((nextUserId) => {
    if (nextUserId === store.activeUserId && store.hydrated) return;
    if (store.cloudTimer !== null) {
      window.clearTimeout(store.cloudTimer);
      store.cloudTimer = null;
    }
    store.activeUserId = nextUserId;
    store.hydrated = false;
    store.hydrating = false;
    store.state = createDefaultFitnessStoreData();
    notifyListeners();
    void hydrateFromStorage();
  });
}

async function hydrateFromStorage() {
  if (typeof window === "undefined" || store.hydrated || store.hydrating) return;
  store.hydrating = true;
  bindFitnessAuthScope();

  store.activeUserId = getCurrentAuthUserId();
  const scopeUserId = store.activeUserId;
  const { idbKey, lsKey } = getFitnessKeys(scopeUserId);

  try {
    let loaded: unknown;
    try {
      loaded = await fitnessIdbGet<FitnessStoreData>(idbKey);
    } catch {
      loaded = undefined;
    }
    if (scopeUserId !== store.activeUserId) return;

    if (!loaded) {
      const lsRaw = window.localStorage.getItem(lsKey);
      if (lsRaw) {
        try {
          loaded = JSON.parse(lsRaw);
        } catch {
          loaded = undefined;
        }
      }
    }

    if (loaded) {
      store.state = mergeWithDefaults(loaded);
    } else {
      store.state = createDefaultFitnessStoreData();
      void fitnessIdbSet(idbKey, store.state).catch(() => {});
    }
  } finally {
    if (scopeUserId === store.activeUserId) {
      store.hydrated = true;
      store.hydrating = false;
      notifyListeners();
    } else {
      store.hydrating = false;
    }
  }

  if (scopeUserId) {
    const remote = await fetchModuleStateFromCloud<FitnessStoreData>(
      scopeUserId,
      "fitness"
    );
    if (scopeUserId !== store.activeUserId) return;
    if (remote.exists && remote.data) {
      const merged = mergeWithDefaults(remote.data);
      persistState(merged, false);
    }
  } else {
    setModuleSyncState("fitness", "local", null);
  }
}

export async function hasLocalGuestFitnessData(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  let candidate: FitnessStoreData | null = null;
  try {
    const stored = await fitnessIdbGet<FitnessStoreData>(BASE_IDB_ROOT_KEY);
    if (stored) candidate = mergeWithDefaults(stored);
  } catch {
    // fallback
  }
  if (!candidate) {
    try {
      const ls = window.localStorage.getItem(BASE_FALLBACK_LS_KEY);
      if (ls) candidate = mergeWithDefaults(JSON.parse(ls));
    } catch {
      candidate = null;
    }
  }
  if (!candidate) return false;
  return (
    candidate.workouts.length > 0 ||
    candidate.cardioLogs.length > 0 ||
    candidate.bodyWeights.length > 0 ||
    candidate.bodyMeasurements.length > 0 ||
    candidate.progressPhotos.length > 0 ||
    candidate.readinessLogs.length > 0 ||
    candidate.exercises.some((e) => e.isCustom)
  );
}

export async function importGuestFitnessToActiveUser(): Promise<boolean> {
  const scopeUserId = store.activeUserId;
  if (!scopeUserId || typeof window === "undefined") return false;
  let candidate: FitnessStoreData | null = null;
  try {
    const stored = await fitnessIdbGet<FitnessStoreData>(BASE_IDB_ROOT_KEY);
    if (stored) candidate = mergeWithDefaults(stored);
  } catch {
    // ignore
  }
  if (!candidate) {
    try {
      const ls = window.localStorage.getItem(BASE_FALLBACK_LS_KEY);
      if (ls) candidate = mergeWithDefaults(JSON.parse(ls));
    } catch {
      candidate = null;
    }
  }
  if (!candidate) return false;
  persistState(candidate, true);
  return true;
}

function subscribe(listener: () => void) {
  store.listeners.add(listener);
  return () => {
    store.listeners.delete(listener);
  };
}

function getSnapshot(): FitnessStoreData {
  return store.state;
}

function getServerSnapshot(): FitnessStoreData {
  return DEFAULT_SNAPSHOT;
}

function getHydratedSnapshot(): boolean {
  return store.hydrated;
}

function getHydratedServerSnapshot(): boolean {
  return false;
}

export function useFitnessState() {
  useEffect(() => {
    void hydrateFromStorage();
  }, []);

  const data = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const isHydrated = useSyncExternalStore(
    subscribe,
    getHydratedSnapshot,
    getHydratedServerSnapshot
  );

  return { data, isHydrated };
}

const subscribeNoop = () => () => {};

export function useTodayIsoDate(): string {
  return useSyncExternalStore(
    subscribeNoop,
    () => getTodayIsoDate(),
    () => "2026-01-01"
  );
}

// ============================================================================
// Actions
// ============================================================================

export function updateFitnessPreferences(patch: Partial<FitnessPreferences>) {
  persistState({
    ...store.state,
    preferences: {
      ...store.state.preferences,
      ...patch,
    },
  });
}

export function loadSampleWorkoutHistory() {
  const samples = buildSampleWorkoutSessions();
  const existingIds = new Set(store.state.workouts.map((w) => w.id));
  const merged = [...store.state.workouts];
  for (const s of samples) {
    if (!existingIds.has(s.id)) {
      merged.push(s);
    }
  }
  merged.sort((a, b) =>
    (b.completedAt ?? b.startedAt).localeCompare(a.completedAt ?? a.startedAt)
  );
  persistState({
    ...store.state,
    workouts: merged,
  });
}

export function startEmptyWorkout(name = "Quick Workout"): ActiveWorkoutState {
  const active: ActiveWorkoutState = {
    id: createFitnessId("wo"),
    name: name.trim() || "Quick Workout",
    startedAt: new Date().toISOString(),
    notes: "",
    exercises: [],
  };
  persistState({
    ...store.state,
    activeWorkout: active,
  });
  return active;
}

export function startWorkoutFromRoutine(routineId: string): ActiveWorkoutState | null {
  const routine = store.state.routines.find((r) => r.id === routineId);
  if (!routine) return null;

  const exercises: WorkoutExerciseLog[] = routine.exercises
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((re, idx) => {
      const prevSets = getPreviousExerciseSets(store.state.workouts, re.exerciseId);
      const sets: LoggedSet[] = re.sets.map((template, sIdx) => {
        const prev = prevSets[sIdx];
        return {
          id: createFitnessId("set"),
          type: template.type,
          weight: prev?.weight ?? template.targetWeight,
          reps: prev?.reps ?? template.targetReps,
          durationSec: prev?.durationSec ?? template.targetDurationSec,
          distance: prev?.distance ?? template.targetDistance,
          completed: false,
        };
      });

      return {
        id: createFitnessId("wex"),
        exerciseId: re.exerciseId,
        order: idx,
        supersetGroupId: re.supersetGroupId,
        restSeconds: re.restSeconds,
        notes: re.notes,
        sets,
      };
    });

  const active: ActiveWorkoutState = {
    id: createFitnessId("wo"),
    name: routine.name,
    routineId: routine.id,
    startedAt: new Date().toISOString(),
    notes: routine.notes ?? "",
    exercises,
  };

  persistState({
    ...store.state,
    activeWorkout: active,
  });
  return active;
}

export function startWorkoutFromPastSession(
  workoutId: string
): ActiveWorkoutState | null {
  const past = store.state.workouts.find((w) => w.id === workoutId);
  if (!past) return null;

  const exercises: WorkoutExerciseLog[] = past.exercises.map((ex, idx) => ({
    id: createFitnessId("wex"),
    exerciseId: ex.exerciseId,
    order: idx,
    supersetGroupId: ex.supersetGroupId,
    restSeconds: ex.restSeconds,
    notes: ex.notes,
    sets: ex.sets.map((s) => ({
      id: createFitnessId("set"),
      type: s.type,
      weight: s.weight,
      reps: s.reps,
      durationSec: s.durationSec,
      distance: s.distance,
      completed: false,
    })),
  }));

  const active: ActiveWorkoutState = {
    id: createFitnessId("wo"),
    name: past.name,
    routineId: past.routineId,
    startedAt: new Date().toISOString(),
    notes: past.notes,
    exercises,
  };

  persistState({
    ...store.state,
    activeWorkout: active,
  });
  return active;
}

export function updateActiveWorkout(
  updater: (current: ActiveWorkoutState) => ActiveWorkoutState
) {
  if (!store.state.activeWorkout) return;
  const nextActive = updater(store.state.activeWorkout);
  persistState({
    ...store.state,
    activeWorkout: nextActive,
  });
}

export function discardActiveWorkout() {
  if (!store.state.activeWorkout) return;
  persistState({
    ...store.state,
    activeWorkout: null,
  });
}

export function finishActiveWorkout(options: {
  updateBaseRoutine: boolean;
}): { savedSession: WorkoutSession; prs: WorkoutPRRecord[] } | null {
  const active = store.state.activeWorkout;
  if (!active) return null;

  const completedAt = new Date().toISOString();
  const durationSec = Math.max(
    1,
    Math.floor(
      (new Date(completedAt).getTime() - new Date(active.startedAt).getTime()) /
        1000
    )
  );

  // Keep only exercises that have at least one completed set (or keep all if user checked none, pruning unchecked sets from finished logs)
  const cleanedExercises: WorkoutExerciseLog[] = active.exercises
    .map((ex, idx) => ({
      ...ex,
      order: idx,
      sets: ex.sets.filter((s) => s.completed),
    }))
    .filter((ex) => ex.sets.length > 0);

  const exercisesMap = new Map(store.state.exercises.map((e) => [e.id, e]));
  const { totalVolume, completedSetsCount } = computeWorkoutMetrics(
    cleanedExercises,
    exercisesMap
  );

  const prs = detectWorkoutPRs(
    active.id,
    cleanedExercises,
    store.state.workouts,
    exercisesMap,
    store.state.preferences,
    completedAt
  );

  const savedSession: WorkoutSession = {
    id: active.id,
    name: active.name.trim() || "Workout",
    routineId: active.routineId,
    startedAt: active.startedAt,
    completedAt,
    durationSec,
    notes: active.notes?.trim() || undefined,
    exercises: cleanedExercises,
    totalVolume,
    completedSetsCount,
    prsAchieved: prs,
  };

  let updatedRoutines = store.state.routines;
  if (options.updateBaseRoutine && active.routineId && cleanedExercises.length > 0) {
    updatedRoutines = store.state.routines.map((routine) => {
      if (routine.id !== active.routineId) return routine;
      const nextExercises: RoutineExercise[] = cleanedExercises.map((exLog, idx) => ({
        id: createFitnessId("re"),
        exerciseId: exLog.exerciseId,
        order: idx,
        supersetGroupId: exLog.supersetGroupId,
        restSeconds: exLog.restSeconds,
        notes: exLog.notes,
        sets: exLog.sets.map((s) => ({
          id: createFitnessId("rs"),
          type: s.type,
          targetWeight: s.weight,
          targetReps: s.reps,
          targetDurationSec: s.durationSec,
          targetDistance: s.distance,
        })),
      }));
      return {
        ...routine,
        exercises: nextExercises,
        updatedAt: completedAt,
      };
    });
  }

  persistState({
    ...store.state,
    workouts: [savedSession, ...store.state.workouts],
    routines: updatedRoutines,
    activeWorkout: null,
  });

  return { savedSession, prs };
}

export function addCustomExercise(input: Omit<Exercise, "id" | "isCustom" | "createdAt">): Exercise {
  const next: Exercise = {
    ...input,
    id: createFitnessId("ex-custom"),
    isCustom: true,
    createdAt: new Date().toISOString(),
  };
  persistState({
    ...store.state,
    exercises: [next, ...store.state.exercises],
  });
  return next;
}

export function updateExercise(
  exerciseId: string,
  patch: Partial<Omit<Exercise, "id" | "isCustom" | "createdAt">>
) {
  persistState({
    ...store.state,
    exercises: store.state.exercises.map((ex) =>
      ex.id === exerciseId ? { ...ex, ...patch } : ex
    ),
  });
}

export function deleteCustomExercise(exerciseId: string) {
  const target = store.state.exercises.find((e) => e.id === exerciseId);
  if (!target || !target.isCustom) return;
  persistState({
    ...store.state,
    exercises: store.state.exercises.filter((e) => e.id !== exerciseId),
    routines: store.state.routines.map((r) => ({
      ...r,
      exercises: r.exercises
        .filter((re) => re.exerciseId !== exerciseId)
        .map((re, idx) => ({ ...re, order: idx })),
    })),
  });
}

export function saveRoutine(
  input: Omit<WorkoutRoutine, "id" | "createdAt" | "updatedAt"> & {
    id?: string;
  }
): WorkoutRoutine {
  const now = new Date().toISOString();
  if (input.id) {
    let updated: WorkoutRoutine | null = null;
    const nextRoutines = store.state.routines.map((r) => {
      if (r.id !== input.id) return r;
      updated = {
        ...r,
        name: input.name.trim() || "Untitled Routine",
        folder: input.folder.trim() || "General",
        notes: input.notes?.trim() || undefined,
        color: input.color,
        exercises: input.exercises.map((ex, idx) => ({ ...ex, order: idx })),
        updatedAt: now,
      };
      return updated;
    });
    if (updated) {
      persistState({ ...store.state, routines: nextRoutines });
      return updated;
    }
  }

  const created: WorkoutRoutine = {
    id: createFitnessId("routine"),
    name: input.name.trim() || "Untitled Routine",
    folder: input.folder.trim() || "General",
    notes: input.notes?.trim() || undefined,
    color: input.color,
    exercises: input.exercises.map((ex, idx) => ({ ...ex, order: idx })),
    createdAt: now,
    updatedAt: now,
  };

  persistState({
    ...store.state,
    routines: [created, ...store.state.routines],
  });
  return created;
}

export function duplicateRoutine(routineId: string): WorkoutRoutine | null {
  const source = store.state.routines.find((r) => r.id === routineId);
  if (!source) return null;
  const now = new Date().toISOString();
  const clone: WorkoutRoutine = {
    id: createFitnessId("routine"),
    name: `${source.name} (Copy)`,
    folder: source.folder,
    notes: source.notes,
    color: source.color,
    createdAt: now,
    updatedAt: now,
    exercises: source.exercises.map((ex, idx) => ({
      ...ex,
      id: createFitnessId("re"),
      order: idx,
      sets: ex.sets.map((s) => ({ ...s, id: createFitnessId("rs") })),
    })),
  };
  persistState({
    ...store.state,
    routines: [clone, ...store.state.routines],
  });
  return clone;
}

export function deleteRoutine(routineId: string) {
  persistState({
    ...store.state,
    routines: store.state.routines.filter((r) => r.id !== routineId),
    weeklySplit: store.state.weeklySplit.map((entry) =>
      entry.routineId === routineId
        ? { ...entry, routineId: null, label: entry.label ?? "Rest Day" }
        : entry
    ),
  });
}

export function updateWeeklySplitDay(
  day: DayOfWeekKey,
  routineId: string | null,
  label?: string
) {
  persistState({
    ...store.state,
    weeklySplit: store.state.weeklySplit.map((entry) =>
      entry.day === day
        ? {
            day,
            routineId,
            label: routineId ? undefined : label?.trim() || "Rest Day",
          }
        : entry
    ),
  });
}

export function updateWorkoutSession(
  workoutId: string,
  updater: (session: WorkoutSession) => WorkoutSession
) {
  const exercisesMap = new Map(store.state.exercises.map((e) => [e.id, e]));
  persistState({
    ...store.state,
    workouts: store.state.workouts.map((w) => {
      if (w.id !== workoutId) return w;
      const next = updater(w);
      const { totalVolume, completedSetsCount } = computeWorkoutMetrics(
        next.exercises,
        exercisesMap
      );
      return {
        ...next,
        totalVolume,
        completedSetsCount,
      };
    }),
  });
}

export function deleteWorkoutSession(workoutId: string) {
  persistState({
    ...store.state,
    workouts: store.state.workouts.filter((w) => w.id !== workoutId),
  });
}

export function saveWorkoutAsRoutine(workoutId: string): WorkoutRoutine | null {
  const wo = store.state.workouts.find((w) => w.id === workoutId);
  if (!wo) return null;
  const now = new Date().toISOString();
  const created: WorkoutRoutine = {
    id: createFitnessId("routine"),
    name: `${wo.name} (Routine)`,
    folder: "From History",
    notes: wo.notes,
    color: "brand",
    createdAt: now,
    updatedAt: now,
    exercises: wo.exercises.map((ex, idx) => ({
      id: createFitnessId("re"),
      exerciseId: ex.exerciseId,
      order: idx,
      supersetGroupId: ex.supersetGroupId,
      restSeconds: ex.restSeconds,
      notes: ex.notes,
      sets: ex.sets.map((s) => ({
        id: createFitnessId("rs"),
        type: s.type,
        targetWeight: s.weight,
        targetReps: s.reps,
        targetDurationSec: s.durationSec,
        targetDistance: s.distance,
      })),
    })),
  };
  persistState({
    ...store.state,
    routines: [created, ...store.state.routines],
  });
  return created;
}

export function addCardioLog(
  input: Omit<CardioLog, "id" | "createdAt">
): CardioLog {
  const created: CardioLog = {
    ...input,
    id: createFitnessId("cardio"),
    createdAt: new Date().toISOString(),
  };
  const nextLogs = [created, ...store.state.cardioLogs].sort((a, b) =>
    b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  );
  persistState({
    ...store.state,
    cardioLogs: nextLogs,
  });
  return created;
}

export function deleteCardioLog(id: string) {
  persistState({
    ...store.state,
    cardioLogs: store.state.cardioLogs.filter((c) => c.id !== id),
  });
}

export function upsertBodyWeight(date: string, weight: number): BodyWeightEntry {
  const existing = store.state.bodyWeights.find((b) => b.date === date);
  const entry: BodyWeightEntry = existing
    ? { ...existing, weight }
    : {
        id: createFitnessId("bw"),
        date,
        weight,
        createdAt: new Date().toISOString(),
      };
  const next = existing
    ? store.state.bodyWeights.map((b) => (b.id === existing.id ? entry : b))
    : [entry, ...store.state.bodyWeights];
  next.sort((a, b) => b.date.localeCompare(a.date));
  persistState({
    ...store.state,
    bodyWeights: next,
  });
  return entry;
}

export function deleteBodyWeight(id: string) {
  persistState({
    ...store.state,
    bodyWeights: store.state.bodyWeights.filter((b) => b.id !== id),
  });
}

export function addBodyMeasurement(
  input: Omit<BodyMeasurementEntry, "id" | "createdAt">
): BodyMeasurementEntry {
  const entry: BodyMeasurementEntry = {
    ...input,
    id: createFitnessId("bm"),
    createdAt: new Date().toISOString(),
  };
  const next = [entry, ...store.state.bodyMeasurements].sort((a, b) =>
    b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  );
  persistState({
    ...store.state,
    bodyMeasurements: next,
  });
  return entry;
}

export function deleteBodyMeasurement(id: string) {
  persistState({
    ...store.state,
    bodyMeasurements: store.state.bodyMeasurements.filter((m) => m.id !== id),
  });
}

export function addProgressPhoto(
  input: Omit<ProgressPhotoEntry, "id" | "createdAt">
): ProgressPhotoEntry {
  const entry: ProgressPhotoEntry = {
    ...input,
    id: createFitnessId("photo"),
    createdAt: new Date().toISOString(),
  };
  const next = [entry, ...store.state.progressPhotos].sort((a, b) =>
    b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  );
  persistState({
    ...store.state,
    progressPhotos: next,
  });
  return entry;
}

export function deleteProgressPhoto(id: string) {
  persistState({
    ...store.state,
    progressPhotos: store.state.progressPhotos.filter((p) => p.id !== id),
  });
}

export function upsertReadinessLog(
  input: Omit<DailyReadinessEntry, "id">
): DailyReadinessEntry {
  const existing = store.state.readinessLogs.find((r) => r.date === input.date);
  const entry: DailyReadinessEntry = existing
    ? { ...existing, ...input }
    : { ...input, id: createFitnessId("ready") };
  const next = existing
    ? store.state.readinessLogs.map((r) => (r.id === existing.id ? entry : r))
    : [entry, ...store.state.readinessLogs];
  next.sort((a, b) => b.date.localeCompare(a.date));
  persistState({
    ...store.state,
    readinessLogs: next,
  });
  return entry;
}

export function deleteReadinessLog(id: string) {
  persistState({
    ...store.state,
    readinessLogs: store.state.readinessLogs.filter((r) => r.id !== id),
  });
}

export function importFitnessBackupJson(rawText: string): {
  ok: boolean;
  message: string;
} {
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== "object") {
      return { ok: false, message: "Invalid JSON backup structure." };
    }
    const candidate = parsed as Partial<FitnessStoreData>;
    if (!Array.isArray(candidate.workouts) && !Array.isArray(candidate.routines)) {
      return {
        ok: false,
        message: "JSON file does not look like a Fitness Tracker backup.",
      };
    }
    const merged = mergeWithDefaults(parsed);
    persistState(merged);
    return {
      ok: true,
      message: `Restored ${merged.workouts.length} workout(s), ${merged.routines.length} routine(s), and ${merged.exercises.length} exercise(s).`,
    };
  } catch {
    return { ok: false, message: "Could not parse JSON file." };
  }
}

export function resetAllFitnessData() {
  persistState(createDefaultFitnessStoreData());
}

const SMART_MUSCLE_MAP: Record<string, MuscleGroup> = {
  Chest: "Chest",
  Back: "Back",
  Legs: "Quads",
  Shoulders: "Shoulders",
  Arms: "Biceps",
  Neck: "Neck",
  Core: "Core",
  Cardio: "Cardio",
  "Full Body": "Full Body",
};

export function findBestMatchingExercise(
  exercises: Exercise[],
  queryName: string
): Exercise | null {
  const q = queryName.trim().toLowerCase();
  if (!q) return null;
  const exact = exercises.find((e) => e.name.toLowerCase() === q);
  if (exact) return exact;
  const starts = exercises.find((e) => e.name.toLowerCase().startsWith(q));
  if (starts) return starts;
  const includes = exercises.find(
    (e) =>
      e.name.toLowerCase().includes(q) || q.includes(e.name.toLowerCase())
  );
  if (includes) return includes;

  const tokens = q.split(/\s+/).filter((t) => t.length > 2);
  if (tokens.length === 0) return null;
  let best: { ex: Exercise; score: number } | null = null;
  for (const ex of exercises) {
    const lower = ex.name.toLowerCase();
    const score = tokens.reduce(
      (sum, tok) => sum + (lower.includes(tok) ? 1 : 0),
      0
    );
    if (score > 0 && (!best || score > best.score)) {
      best = { ex, score };
    }
  }
  return best?.ex ?? null;
}

export function logQuickWorkoutFromSmartEntry(input: {
  exerciseName: string;
  muscleGroup: string;
  sets: number | null;
  reps: number | null;
  weightKg: number | null;
  durationMin: number | null;
  note?: string;
  dateIso: string;
  appendToActive?: boolean;
}): {
  mode: "cardio" | "appended" | "session";
  exerciseLabel: string;
  prsCount: number;
} {
  const prefs = store.state.preferences;
  const isCardioOnly =
    input.muscleGroup === "Cardio" ||
    (Boolean(input.durationMin) && !input.sets && !input.reps && !input.weightKg);

  if (isCardioOnly) {
    const lower = input.exerciseName.toLowerCase();
    let activity: CardioActivityType = "Other";
    if (lower.includes("run") || lower.includes("jog")) activity = "Running";
    else if (lower.includes("cycl") || lower.includes("bike"))
      activity = "Cycling";
    else if (lower.includes("row")) activity = "Rowing";
    else if (lower.includes("swim")) activity = "Swimming";
    else if (lower.includes("walk")) activity = "Walking";
    else if (lower.includes("hiit") || lower.includes("interval"))
      activity = "HIIT";

    const durationSec = Math.max(60, Math.round((input.durationMin ?? 20) * 60));
    addCardioLog({
      activity,
      date: input.dateIso,
      durationSec,
      intensity: "Moderate",
      notes: input.note?.trim() || input.exerciseName,
    });
    return { mode: "cardio", exerciseLabel: activity, prsCount: 0 };
  }

  let matched = findBestMatchingExercise(
    store.state.exercises,
    input.exerciseName
  );
  if (!matched) {
    matched = addCustomExercise({
      name: input.exerciseName.trim() || "Custom Exercise",
      primaryMuscle: SMART_MUSCLE_MAP[input.muscleGroup] ?? "Full Body",
      secondaryMuscles: [],
      equipment: input.weightKg ? "Barbell" : "Bodyweight",
      trackingType:
        input.durationMin && !input.reps ? "duration" : "weight_reps",
      notes: input.note?.trim() || undefined,
    });
  }

  const setCount = Math.max(1, Math.min(20, input.sets ?? 1));
  const convertedWeight =
    input.weightKg !== null
      ? prefs.weightUnit === "lbs"
        ? Math.round(input.weightKg * 2.20462 * 10) / 10
        : input.weightKg
      : undefined;

  const builtSets: LoggedSet[] = Array.from({ length: setCount }).map(() => ({
    id: createFitnessId("set"),
    type: "normal",
    weight: convertedWeight,
    reps: input.reps ?? undefined,
    durationSec:
      input.durationMin !== null ? Math.round(input.durationMin * 60) : undefined,
    completed: true,
  }));

  const newExerciseLog: WorkoutExerciseLog = {
    id: createFitnessId("wex"),
    exerciseId: matched.id,
    order: 0,
    restSeconds: prefs.defaultRestSeconds,
    notes: input.note?.trim() || undefined,
    sets: builtSets,
  };

  if (input.appendToActive && store.state.activeWorkout) {
    const active = store.state.activeWorkout;
    persistState({
      ...store.state,
      activeWorkout: {
        ...active,
        exercises: [
          ...active.exercises,
          { ...newExerciseLog, order: active.exercises.length },
        ],
      },
    });
    return { mode: "appended", exerciseLabel: matched.name, prsCount: 0 };
  }

  const nowIso = new Date().toISOString();
  const durationSec = Math.max(
    60,
    Math.round((input.durationMin ?? setCount * 3) * 60)
  );
  const startedAt = new Date(
    new Date(nowIso).getTime() - durationSec * 1000
  ).toISOString();
  const workoutId = createFitnessId("wo");

  const exercisesMap = new Map(store.state.exercises.map((e) => [e.id, e]));
  const { totalVolume, completedSetsCount } = computeWorkoutMetrics(
    [newExerciseLog],
    exercisesMap
  );
  const prs = detectWorkoutPRs(
    workoutId,
    [newExerciseLog],
    store.state.workouts,
    exercisesMap,
    prefs,
    nowIso
  );

  const session: WorkoutSession = {
    id: workoutId,
    name: `Quick Log: ${matched.name}`,
    startedAt,
    completedAt: nowIso,
    durationSec,
    notes: input.note?.trim() || undefined,
    exercises: [newExerciseLog],
    totalVolume,
    completedSetsCount,
    prsAchieved: prs,
  };

  persistState({
    ...store.state,
    workouts: [session, ...store.state.workouts],
  });

  return { mode: "session", exerciseLabel: matched.name, prsCount: prs.length };
}
