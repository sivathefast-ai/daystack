import {
  MUSCLE_GROUPS,
  type CardioLog,
  type DayOfWeekKey,
  type DistanceUnit,
  type Exercise,
  type ExerciseTrackingType,
  type FitnessPreferences,
  type LoggedSet,
  type MuscleGroup,
  type PRKind,
  type WeightUnit,
  type WorkoutExerciseLog,
  type WorkoutPRRecord,
  type WorkoutRoutine,
  type WorkoutSession,
} from "../types/fitness";

/**
 * Epley 1RM formula: w * (1 + r / 30). For 1 rep returns w directly.
 */
export function calculateEstimated1RM(weight: number, reps: number): number {
  if (!Number.isFinite(weight) || !Number.isFinite(reps) || weight <= 0 || reps <= 0) {
    return 0;
  }
  if (reps === 1) return Math.round(weight * 10) / 10;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}

export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatDurationVerbose(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  if (hrs > 0) {
    return `${hrs}h ${mins}m`;
  }
  if (mins > 0) {
    return `${mins}m`;
  }
  return `${safe}s`;
}

export function formatVolume(volume: number, unit: WeightUnit): string {
  const rounded = Math.round(volume);
  return `${rounded.toLocaleString()} ${unit}`;
}

export function formatWeightValue(weight: number | undefined, unit: WeightUnit): string {
  if (weight === undefined || !Number.isFinite(weight)) return "—";
  return `${Number.isInteger(weight) ? weight : weight.toFixed(1)} ${unit}`;
}

export function computeSetVolume(
  set: LoggedSet,
  trackingType: ExerciseTrackingType
): number {
  if (!set.completed || set.type === "warmup") return 0;
  if (trackingType === "weight_reps") {
    return Math.max(0, (set.weight ?? 0) * (set.reps ?? 0));
  }
  if (trackingType === "bodyweight_assisted") {
    const added = set.weight ?? 0;
    return added > 0 ? added * (set.reps ?? 0) : 0;
  }
  return 0;
}

export function computeWorkoutMetrics(
  exercisesLogs: WorkoutExerciseLog[],
  exercisesMap: Map<string, Exercise>
): { totalVolume: number; completedSetsCount: number } {
  let totalVolume = 0;
  let completedSetsCount = 0;

  for (const log of exercisesLogs) {
    const exercise = exercisesMap.get(log.exerciseId);
    const trackingType: ExerciseTrackingType = exercise?.trackingType ?? "weight_reps";
    for (const set of log.sets) {
      if (!set.completed) continue;
      completedSetsCount += 1;
      totalVolume += computeSetVolume(set, trackingType);
    }
  }

  return {
    totalVolume: Math.round(totalVolume),
    completedSetsCount,
  };
}

/**
 * Returns the most recent logged sets for a given exercise from prior workouts.
 */
export function getPreviousExerciseSets(
  workouts: WorkoutSession[],
  exerciseId: string
): LoggedSet[] {
  const sorted = [...workouts].sort((a, b) =>
    (b.completedAt ?? b.startedAt).localeCompare(a.completedAt ?? a.startedAt)
  );

  for (const workout of sorted) {
    const match = workout.exercises.find((e) => e.exerciseId === exerciseId);
    if (match && match.sets.some((s) => s.completed)) {
      return match.sets.filter((s) => s.completed);
    }
  }
  return [];
}

export function formatPreviousSetSummary(
  prevSet: LoggedSet | undefined,
  trackingType: ExerciseTrackingType,
  weightUnit: WeightUnit,
  distanceUnit: DistanceUnit
): string {
  if (!prevSet) return "—";
  switch (trackingType) {
    case "weight_reps":
      return `${prevSet.weight ?? 0} ${weightUnit} × ${prevSet.reps ?? 0}`;
    case "bodyweight_assisted":
      if (prevSet.weight && prevSet.weight !== 0) {
        const sign = prevSet.weight > 0 ? "+" : "";
        return `${sign}${prevSet.weight} ${weightUnit} × ${prevSet.reps ?? 0}`;
      }
      return `${prevSet.reps ?? 0} reps`;
    case "duration":
      return formatDurationClock(prevSet.durationSec ?? 0);
    case "distance_time":
      return `${prevSet.distance ?? 0} ${distanceUnit} / ${formatDurationClock(
        prevSet.durationSec ?? 0
      )}`;
  }
}

export interface ExerciseBestMetrics {
  heaviestWeight: number;
  best1RM: number;
  bestSetVolume: number;
  bestSessionVolume: number;
  longestDurationSec: number;
  longestDistance: number;
}

export function getExerciseHistoricalBests(
  workouts: WorkoutSession[],
  exerciseId: string,
  trackingType: ExerciseTrackingType
): ExerciseBestMetrics {
  const best: ExerciseBestMetrics = {
    heaviestWeight: 0,
    best1RM: 0,
    bestSetVolume: 0,
    bestSessionVolume: 0,
    longestDurationSec: 0,
    longestDistance: 0,
  };

  for (const wo of workouts) {
    let sessionVol = 0;
    for (const exLog of wo.exercises) {
      if (exLog.exerciseId !== exerciseId) continue;
      for (const s of exLog.sets) {
        if (!s.completed || s.type === "warmup") continue;
        const w = s.weight ?? 0;
        const r = s.reps ?? 0;
        const setVol = computeSetVolume(s, trackingType);
        sessionVol += setVol;

        if (trackingType === "weight_reps" || trackingType === "bodyweight_assisted") {
          if (w > best.heaviestWeight) best.heaviestWeight = w;
          if (w > 0 && r > 0) {
            const est1rm = calculateEstimated1RM(w, r);
            if (est1rm > best.best1RM) best.best1RM = est1rm;
          }
          if (setVol > best.bestSetVolume) best.bestSetVolume = setVol;
        }
        if (s.durationSec && s.durationSec > best.longestDurationSec) {
          best.longestDurationSec = s.durationSec;
        }
        if (s.distance && s.distance > best.longestDistance) {
          best.longestDistance = s.distance;
        }
      }
    }
    if (sessionVol > best.bestSessionVolume) {
      best.bestSessionVolume = sessionVol;
    }
  }

  return best;
}

export const PR_KIND_LABELS: Record<PRKind, string> = {
  heaviest_weight: "Heaviest Weight",
  best_1rm: "Best Est. 1RM",
  best_set_volume: "Best Set Volume",
  best_session_volume: "Best Session Volume",
  longest_duration: "Longest Duration",
  longest_distance: "Longest Distance",
};

/**
 * Compares a finished workout against all previous workouts and returns newly achieved PRs.
 */
export function detectWorkoutPRs(
  workoutId: string,
  exercisesLogs: WorkoutExerciseLog[],
  previousWorkouts: WorkoutSession[],
  exercisesMap: Map<string, Exercise>,
  prefs: FitnessPreferences,
  achievedAt: string
): WorkoutPRRecord[] {
  const prs: WorkoutPRRecord[] = [];
  const seenExercise = new Set<string>();

  for (const log of exercisesLogs) {
    if (seenExercise.has(log.exerciseId)) continue;
    seenExercise.add(log.exerciseId);

    const exercise = exercisesMap.get(log.exerciseId);
    if (!exercise) continue;
    const trackingType = exercise.trackingType;
    const hist = getExerciseHistoricalBests(
      previousWorkouts,
      log.exerciseId,
      trackingType
    );

    // Aggregate all logs of this exercise in current workout
    const matchingLogs = exercisesLogs.filter((l) => l.exerciseId === log.exerciseId);
    let maxWeight = 0;
    let max1RM = 0;
    let maxSetVol = 0;
    let totalSessVol = 0;
    let maxDur = 0;
    let maxDist = 0;

    for (const m of matchingLogs) {
      for (const s of m.sets) {
        if (!s.completed || s.type === "warmup") continue;
        const w = s.weight ?? 0;
        const r = s.reps ?? 0;
        const sv = computeSetVolume(s, trackingType);
        totalSessVol += sv;
        if (w > maxWeight) maxWeight = w;
        if (w > 0 && r > 0) {
          const e1rm = calculateEstimated1RM(w, r);
          if (e1rm > max1RM) max1RM = e1rm;
        }
        if (sv > maxSetVol) maxSetVol = sv;
        if ((s.durationSec ?? 0) > maxDur) maxDur = s.durationSec ?? 0;
        if ((s.distance ?? 0) > maxDist) maxDist = s.distance ?? 0;
      }
    }

    const pushPr = (
      kind: PRKind,
      value: number,
      prev: number,
      unitLabel: string
    ) => {
      if (value <= 0 || value <= prev) return;
      prs.push({
        id: `pr-${workoutId}-${log.exerciseId}-${kind}`,
        workoutId,
        exerciseId: log.exerciseId,
        exerciseName: exercise.name,
        kind,
        value: Math.round(value * 10) / 10,
        previousBest: prev > 0 ? Math.round(prev * 10) / 10 : undefined,
        unitLabel,
        achievedAt,
      });
    };

    if (trackingType === "weight_reps" || trackingType === "bodyweight_assisted") {
      pushPr("heaviest_weight", maxWeight, hist.heaviestWeight, prefs.weightUnit);
      pushPr("best_1rm", max1RM, hist.best1RM, prefs.weightUnit);
      pushPr("best_set_volume", maxSetVol, hist.bestSetVolume, prefs.weightUnit);
      pushPr(
        "best_session_volume",
        totalSessVol,
        hist.bestSessionVolume,
        prefs.weightUnit
      );
    }
    if (trackingType === "duration" || trackingType === "distance_time") {
      pushPr("longest_duration", maxDur, hist.longestDurationSec, "sec");
    }
    if (trackingType === "distance_time") {
      pushPr("longest_distance", maxDist, hist.longestDistance, prefs.distanceUnit);
    }
  }

  return prs;
}

/**
 * Returns YYYY-MM-DD in local time for an ISO datetime or Date.
 */
export function toLocalDateKey(dateInput: Date | string): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getStartOfWeek(
  referenceIsoDate: string,
  weekStartsOn: DayOfWeekKey
): Date {
  const [y, m, d] = referenceIsoDate.split("-").map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  const day = date.getDay();
  const diff = (day - weekStartsOn + 7) % 7;
  date.setDate(date.getDate() - diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function computeWeeklyStats(
  workouts: WorkoutSession[],
  todayIso: string,
  weekStartsOn: DayOfWeekKey,
  weeklyGoal: number
): {
  workoutsThisWeek: number;
  weeklyVolume: number;
  weeklySets: number;
  weeklyStreak: number;
} {
  const startOfThisWeek = getStartOfWeek(todayIso, weekStartsOn);
  const endOfThisWeek = new Date(startOfThisWeek);
  endOfThisWeek.setDate(endOfThisWeek.getDate() + 7);

  let workoutsThisWeek = 0;
  let weeklyVolume = 0;
  let weeklySets = 0;

  for (const w of workouts) {
    const dt = new Date(w.completedAt ?? w.startedAt);
    if (dt >= startOfThisWeek && dt < endOfThisWeek) {
      workoutsThisWeek += 1;
      weeklyVolume += w.totalVolume;
      weeklySets += w.completedSetsCount;
    }
  }

  // Compute consecutive weeks hitting >= 1 workout (or meeting goal if prior weeks)
  const weekBuckets = new Map<string, number>();
  for (const w of workouts) {
    const key = toLocalDateKey(w.completedAt ?? w.startedAt);
    const wkStart = getStartOfWeek(key, weekStartsOn);
    const wkKey = toLocalDateKey(wkStart);
    weekBuckets.set(wkKey, (weekBuckets.get(wkKey) ?? 0) + 1);
  }

  let weeklyStreak = 0;
  const cursor = new Date(startOfThisWeek);
  // If this week already has >= 1 workout (or goal met), count it, otherwise start checking from last week
  const thisWeekCount = weekBuckets.get(toLocalDateKey(cursor)) ?? 0;
  if (thisWeekCount > 0) {
    weeklyStreak += 1;
  }
  cursor.setDate(cursor.getDate() - 7);
  while (true) {
    const count = weekBuckets.get(toLocalDateKey(cursor)) ?? 0;
    if (count >= Math.max(1, Math.min(weeklyGoal, 1))) {
      weeklyStreak += 1;
      cursor.setDate(cursor.getDate() - 7);
    } else {
      break;
    }
  }

  return {
    workoutsThisWeek,
    weeklyVolume: Math.round(weeklyVolume),
    weeklySets,
    weeklyStreak,
  };
}

export interface PlateBreakdownItem {
  plateWeight: number;
  countPerSide: number;
}

export interface PlateCalculatorResult {
  targetWeight: number;
  barWeight: number;
  achievableWeight: number;
  remainder: number;
  perSide: PlateBreakdownItem[];
}

export function calculatePlatesPerSide(
  targetWeight: number,
  barWeight: number,
  availablePlates: number[]
): PlateCalculatorResult {
  const safeBar = Math.max(0, barWeight);
  const safeTarget = Math.max(safeBar, targetWeight);
  const sortedPlates = [...availablePlates].filter((p) => p > 0).sort((a, b) => b - a);

  let remainingPerSide = (safeTarget - safeBar) / 2;
  const perSide: PlateBreakdownItem[] = [];

  for (const plate of sortedPlates) {
    if (remainingPerSide + 1e-6 >= plate) {
      const count = Math.floor((remainingPerSide + 1e-6) / plate);
      if (count > 0) {
        perSide.push({ plateWeight: plate, countPerSide: count });
        remainingPerSide -= count * plate;
      }
    }
  }

  const loadedPerSide = perSide.reduce(
    (sum, item) => sum + item.plateWeight * item.countPerSide,
    0
  );
  const achievableWeight = Math.round((safeBar + loadedPerSide * 2) * 100) / 100;
  const remainder = Math.round((safeTarget - achievableWeight) * 100) / 100;

  return {
    targetWeight: safeTarget,
    barWeight: safeBar,
    achievableWeight,
    remainder,
    perSide,
  };
}

export interface GeneratedWarmupSet {
  weight: number;
  reps: number;
  pctLabel: string;
}

export function generateWarmupSets(
  workingWeight: number,
  barWeight: number,
  increment = 2.5
): GeneratedWarmupSet[] {
  if (!Number.isFinite(workingWeight) || workingWeight <= barWeight) {
    return [{ weight: barWeight, reps: 10, pctLabel: "Bar" }];
  }

  const roundToInc = (val: number) =>
    Math.max(barWeight, Math.round(val / increment) * increment);

  const rawSteps: Array<{ weight: number; reps: number; pctLabel: string }> = [
    { weight: barWeight, reps: 10, pctLabel: "Empty Bar" },
    { weight: roundToInc(workingWeight * 0.5), reps: 6, pctLabel: "50%" },
    { weight: roundToInc(workingWeight * 0.7), reps: 4, pctLabel: "70%" },
    { weight: roundToInc(workingWeight * 0.85), reps: 2, pctLabel: "85%" },
  ];

  // Deduplicate identical rounded weights while keeping progression crisp
  const deduped: GeneratedWarmupSet[] = [];
  for (const step of rawSteps) {
    if (step.weight >= workingWeight) continue;
    const prev = deduped[deduped.length - 1];
    if (!prev || prev.weight !== step.weight) {
      deduped.push(step);
    }
  }
  return deduped;
}

/**
 * Plays a gentle dual-tone Web Audio chime when a rest timer completes.
 */
export function playTimerAlert(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    [587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.26);
    });
  } catch {
    // Ignore autoplay / audio context restrictions gracefully
  }
}

export function getPlannedRoutineForToday(
  routines: WorkoutRoutine[],
  weeklySplit: { day: DayOfWeekKey; routineId: string | null; label?: string }[],
  todayIso: string
): { routine: WorkoutRoutine | null; splitLabel?: string; dayOfWeek: DayOfWeekKey } {
  const [y, m, d] = todayIso.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const dow = dt.getDay() as DayOfWeekKey;
  const entry = weeklySplit.find((s) => s.day === dow);
  if (!entry || !entry.routineId) {
    return { routine: null, splitLabel: entry?.label ?? "Rest Day", dayOfWeek: dow };
  }
  const routine = routines.find((r) => r.id === entry.routineId) ?? null;
  return { routine, splitLabel: entry.label, dayOfWeek: dow };
}

export interface ExerciseSessionHistoryPoint {
  workoutId: string;
  workoutName: string;
  dateKey: string;
  achievedAt: string;
  sets: LoggedSet[];
  maxWeight: number;
  best1RM: number;
  sessionVolume: number;
  maxDurationSec: number;
  maxDistance: number;
}

/**
 * Returns chronological history points (oldest -> newest) for an exercise across all logged sessions.
 */
export function getExerciseProgressionHistory(
  workouts: WorkoutSession[],
  exerciseId: string,
  trackingType: ExerciseTrackingType
): ExerciseSessionHistoryPoint[] {
  const points: ExerciseSessionHistoryPoint[] = [];

  for (const wo of workouts) {
    const matchingLogs = wo.exercises.filter((e) => e.exerciseId === exerciseId);
    if (matchingLogs.length === 0) continue;

    const allSets: LoggedSet[] = [];
    let maxWeight = 0;
    let best1RM = 0;
    let sessionVolume = 0;
    let maxDurationSec = 0;
    let maxDistance = 0;

    for (const log of matchingLogs) {
      for (const s of log.sets) {
        if (!s.completed) continue;
        allSets.push(s);
        if (s.type === "warmup") continue;

        const w = s.weight ?? 0;
        const r = s.reps ?? 0;
        const sv = computeSetVolume(s, trackingType);
        sessionVolume += sv;

        if (w > maxWeight) maxWeight = w;
        if (w > 0 && r > 0) {
          const e1rm = calculateEstimated1RM(w, r);
          if (e1rm > best1RM) best1RM = e1rm;
        }
        if ((s.durationSec ?? 0) > maxDurationSec) {
          maxDurationSec = s.durationSec ?? 0;
        }
        if ((s.distance ?? 0) > maxDistance) {
          maxDistance = s.distance ?? 0;
        }
      }
    }

    if (allSets.length === 0) continue;
    const achievedAt = wo.completedAt ?? wo.startedAt;
    points.push({
      workoutId: wo.id,
      workoutName: wo.name,
      dateKey: toLocalDateKey(achievedAt),
      achievedAt,
      sets: allSets,
      maxWeight: Math.round(maxWeight * 10) / 10,
      best1RM: Math.round(best1RM * 10) / 10,
      sessionVolume: Math.round(sessionVolume),
      maxDurationSec,
      maxDistance,
    });
  }

  return points.sort((a, b) => a.achievedAt.localeCompare(b.achievedAt));
}

export type AnalyticsDateRange = "1M" | "3M" | "6M" | "1Y" | "ALL";

export function isDateInAnalyticsRange(
  dateKey: string,
  todayIso: string,
  range: AnalyticsDateRange
): boolean {
  if (range === "ALL") return true;
  const [y, m, d] = todayIso.split("-").map(Number);
  const cutoff = new Date(y, (m || 1) - 1, d || 1);
  if (range === "1M") cutoff.setMonth(cutoff.getMonth() - 1);
  if (range === "3M") cutoff.setMonth(cutoff.getMonth() - 3);
  if (range === "6M") cutoff.setMonth(cutoff.getMonth() - 6);
  if (range === "1Y") cutoff.setFullYear(cutoff.getFullYear() - 1);
  return dateKey >= toLocalDateKey(cutoff);
}

export interface MuscleSetBalanceItem {
  muscle: MuscleGroup;
  directSets: number;
  assistedSets: number;
  effectiveSets: number;
  status: "none" | "under" | "optimal" | "high";
}

export function computeMuscleGroupWeeklySets(
  workouts: WorkoutSession[],
  exercisesMap: Map<string, Exercise>,
  todayIso: string,
  weekStartsOn: DayOfWeekKey
): MuscleSetBalanceItem[] {
  const weekStart = getStartOfWeek(todayIso, weekStartsOn);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 7);

  const directMap = new Map<MuscleGroup, number>();
  const secondaryMap = new Map<MuscleGroup, number>();
  for (const m of MUSCLE_GROUPS) {
    directMap.set(m, 0);
    secondaryMap.set(m, 0);
  }

  for (const w of workouts) {
    const dt = new Date(w.completedAt ?? w.startedAt);
    if (dt < weekStart || dt >= weekEnd) continue;

    for (const exLog of w.exercises) {
      const ex = exercisesMap.get(exLog.exerciseId);
      if (!ex) continue;
      const workingSets = exLog.sets.filter(
        (s) => s.completed && s.type !== "warmup"
      ).length;
      if (workingSets === 0) continue;

      directMap.set(
        ex.primaryMuscle,
        (directMap.get(ex.primaryMuscle) ?? 0) + workingSets
      );
      for (const sec of ex.secondaryMuscles) {
        secondaryMap.set(sec, (secondaryMap.get(sec) ?? 0) + workingSets * 0.5);
      }
    }
  }

  return MUSCLE_GROUPS.filter((m) => m !== "Cardio").map((muscle) => {
    const directSets = directMap.get(muscle) ?? 0;
    const assistedSets = Math.round((secondaryMap.get(muscle) ?? 0) * 10) / 10;
    const effectiveSets = Math.round((directSets + assistedSets) * 10) / 10;
    let status: MuscleSetBalanceItem["status"] = "none";
    if (effectiveSets > 0 && effectiveSets < 10) status = "under";
    else if (effectiveSets >= 10 && effectiveSets <= 20) status = "optimal";
    else if (effectiveSets > 20) status = "high";

    return { muscle, directSets, assistedSets, effectiveSets, status };
  });
}

export interface HeatmapDayCell {
  dateKey: string;
  count: number;
  volume: number;
  cardioMins: number;
}

/**
 * Generates 26 weeks (~6 months) or 52 weeks of daily activity for the Consistency Heatmap.
 */
export function buildActivityHeatmap(
  workouts: WorkoutSession[],
  cardioLogs: CardioLog[],
  todayIso: string,
  weeksCount = 26
): HeatmapDayCell[][] {
  const counts = new Map<
    string,
    { count: number; volume: number; cardioMins: number }
  >();

  for (const w of workouts) {
    const k = toLocalDateKey(w.completedAt ?? w.startedAt);
    const cur = counts.get(k) ?? { count: 0, volume: 0, cardioMins: 0 };
    counts.set(k, {
      count: cur.count + 1,
      volume: cur.volume + w.totalVolume,
      cardioMins: cur.cardioMins,
    });
  }
  for (const c of cardioLogs) {
    const cur = counts.get(c.date) ?? { count: 0, volume: 0, cardioMins: 0 };
    counts.set(c.date, {
      count: cur.count + 1,
      volume: cur.volume,
      cardioMins: cur.cardioMins + Math.round(c.durationSec / 60),
    });
  }

  const [y, m, d] = todayIso.split("-").map(Number);
  const endSunday = new Date(y, (m || 1) - 1, d || 1);
  // Align end column cleanly to Saturday (or today's week end)
  const endOffset = 6 - endSunday.getDay();
  endSunday.setDate(endSunday.getDate() + endOffset);

  const totalDays = weeksCount * 7;
  const startDate = new Date(endSunday);
  startDate.setDate(startDate.getDate() - totalDays + 1);

  const weeks: HeatmapDayCell[][] = [];
  const cursor = new Date(startDate);
  for (let w = 0; w < weeksCount; w++) {
    const col: HeatmapDayCell[] = [];
    for (let day = 0; day < 7; day++) {
      const k = toLocalDateKey(cursor);
      const item = counts.get(k) ?? { count: 0, volume: 0, cardioMins: 0 };
      col.push({ dateKey: k, ...item });
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(col);
  }
  return weeks;
}

export interface WeeklyTrendPoint {
  weekKey: string;
  label: string;
  volume: number;
  sessions: number;
}

export function computeWeeklyTrendSeries(
  workouts: WorkoutSession[],
  todayIso: string,
  range: AnalyticsDateRange,
  weekStartsOn: DayOfWeekKey
): WeeklyTrendPoint[] {
  const buckets = new Map<string, { volume: number; sessions: number }>();

  for (const w of workouts) {
    const dateKey = toLocalDateKey(w.completedAt ?? w.startedAt);
    if (!isDateInAnalyticsRange(dateKey, todayIso, range)) continue;
    const wkStart = toLocalDateKey(getStartOfWeek(dateKey, weekStartsOn));
    const cur = buckets.get(wkStart) ?? { volume: 0, sessions: 0 };
    buckets.set(wkStart, {
      volume: cur.volume + w.totalVolume,
      sessions: cur.sessions + 1,
    });
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-16)
    .map(([weekKey, stats]) => ({
      weekKey,
      label: weekKey.slice(5), // MM-DD
      volume: Math.round(stats.volume),
      sessions: stats.sessions,
    }));
}

export function formatPaceAndSpeed(
  distance: number | undefined,
  durationSec: number,
  distanceUnit: DistanceUnit
): { pace: string; speed: string } {
  if (!distance || distance <= 0 || durationSec <= 0) {
    return { pace: "—", speed: "—" };
  }
  const minsPerUnit = durationSec / 60 / distance;
  const paceMin = Math.floor(minsPerUnit);
  const paceSec = Math.round((minsPerUnit - paceMin) * 60);
  const fixedSec = paceSec === 60 ? 0 : paceSec;
  const fixedMin = paceSec === 60 ? paceMin + 1 : paceMin;
  const pace = `${fixedMin}:${String(fixedSec).padStart(2, "0")} /${distanceUnit}`;

  const speedVal = distance / (durationSec / 3600);
  const speedUnit = distanceUnit === "km" ? "km/h" : "mph";
  const speed = `${speedVal.toFixed(1)} ${speedUnit}`;

  return { pace, speed };
}

export function playIntervalTone(kind: "work" | "rest" | "done"): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const freqs =
      kind === "work"
        ? [880]
        : kind === "rest"
        ? [440]
        : [587.33, 783.99, 1046.5];

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.16, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.25);
    });
  } catch {
    // Ignore Web Audio restrictions
  }
}
