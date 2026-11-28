import type { BadgeColor } from "@/components/ui/badge";

export type MuscleGroup =
  | "Chest"
  | "Back"
  | "Quads"
  | "Hamstrings"
  | "Glutes"
  | "Shoulders"
  | "Biceps"
  | "Triceps"
  | "Forearms"
  | "Neck"
  | "Calves"
  | "Core"
  | "Full Body"
  | "Cardio";

export type EquipmentType =
  | "Barbell"
  | "Dumbbell"
  | "Machine"
  | "Cable"
  | "Bodyweight"
  | "Kettlebell"
  | "Resistance Band"
  | "Other";

export type ExerciseTrackingType =
  | "weight_reps"
  | "bodyweight_assisted"
  | "duration"
  | "distance_time";

export type SetType = "warmup" | "normal" | "drop" | "failure";

export type WeightUnit = "kg" | "lbs";
export type DistanceUnit = "km" | "mi";
export type MeasurementUnit = "cm" | "in";

export type DayOfWeekKey = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sun ... 6 = Sat

export type FitnessNavSection =
  | "dashboard"
  | "routines"
  | "exercises"
  | "recovery"
  | "analytics"
  | "body"
  | "tools"
  | "settings";

export interface Exercise {
  id: string;
  name: string;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  equipment: EquipmentType;
  trackingType: ExerciseTrackingType;
  notes?: string;
  isCustom: boolean;
  createdAt: string;
}

export interface RoutineSetTemplate {
  id: string;
  type: SetType;
  targetWeight?: number;
  targetReps?: number;
  targetRepRange?: string; // e.g. "8-12"
  targetDurationSec?: number;
  targetDistance?: number;
}

export interface RoutineExercise {
  id: string;
  exerciseId: string;
  order: number;
  supersetGroupId?: string;
  restSeconds: number;
  notes?: string;
  targetRepRange?: string;
  sets: RoutineSetTemplate[];
}

export interface WorkoutRoutine {
  id: string;
  name: string;
  folder: string; // e.g., "Push / Pull / Legs"
  notes?: string;
  color: BadgeColor;
  exercises: RoutineExercise[];
  createdAt: string;
  updatedAt: string;
}

export interface WeeklySplitEntry {
  day: DayOfWeekKey;
  routineId: string | null; // null = Rest Day
  label?: string;
}

export interface LoggedSet {
  id: string;
  type: SetType;
  weight?: number;
  reps?: number;
  durationSec?: number;
  distance?: number;
  rpe?: number; // 1 - 10
  completed: boolean;
}

export interface WorkoutExerciseLog {
  id: string;
  exerciseId: string;
  order: number;
  supersetGroupId?: string;
  restSeconds: number;
  notes?: string;
  sets: LoggedSet[];
}

export type PRKind =
  | "heaviest_weight"
  | "best_1rm"
  | "best_set_volume"
  | "best_session_volume"
  | "longest_duration"
  | "longest_distance";

export interface WorkoutPRRecord {
  id: string;
  workoutId: string;
  exerciseId: string;
  exerciseName: string;
  kind: PRKind;
  value: number;
  previousBest?: number;
  unitLabel: string;
  achievedAt: string;
}

export interface WorkoutSession {
  id: string;
  name: string;
  routineId?: string;
  startedAt: string; // ISO datetime
  completedAt?: string; // ISO datetime
  durationSec: number;
  notes?: string;
  exercises: WorkoutExerciseLog[];
  totalVolume: number;
  completedSetsCount: number;
  prsAchieved: WorkoutPRRecord[];
}

export interface ActiveWorkoutState {
  id: string;
  name: string;
  routineId?: string;
  startedAt: string;
  notes?: string;
  exercises: WorkoutExerciseLog[];
}

export type CardioActivityType =
  | "Running"
  | "Cycling"
  | "Rowing"
  | "Swimming"
  | "Walking"
  | "HIIT"
  | "Other";

export interface CardioLog {
  id: string;
  activity: CardioActivityType;
  date: string; // YYYY-MM-DD
  durationSec: number;
  distance?: number;
  intensity: "Low" | "Moderate" | "High" | "Max";
  notes?: string;
  createdAt: string;
}

export interface BodyWeightEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weight: number;
  createdAt: string;
}

export interface BodyMeasurementEntry {
  id: string;
  date: string;
  bodyFatPct?: number;
  chest?: number;
  waist?: number;
  hips?: number;
  leftArm?: number;
  rightArm?: number;
  forearms?: number;
  thighs?: number;
  calves?: number;
  shoulders?: number;
  neck?: number;
  createdAt: string;
}

export interface ProgressPhotoEntry {
  id: string;
  date: string;
  weight?: number;
  label?: string;
  dataUrl: string;
  createdAt: string;
}

export interface DailyReadinessEntry {
  id: string;
  date: string; // YYYY-MM-DD
  sleepHours?: number;
  energyRating?: number; // 1-5
  sorenessRating?: number; // 1-5
  steps?: number;
  waterLiters?: number;
  notes?: string;
}

export interface PlateInventoryItem {
  weight: number;
  color: string;
  label: string;
}

export interface FitnessPreferences {
  weightUnit: WeightUnit;
  distanceUnit: DistanceUnit;
  measurementUnit: MeasurementUnit;
  defaultRestSeconds: number;
  autoStartRestTimer: boolean;
  soundAlerts: boolean;
  showRpeColumn: boolean;
  weeklyWorkoutGoal: number;
  weekStartsOn: DayOfWeekKey;
  barbellWeightKg: number;
  barbellWeightLbs: number;
  availablePlatesKg: number[];
  availablePlatesLbs: number[];
  privacyMode: boolean;
}

export interface FitnessStoreData {
  version: number;
  exercises: Exercise[];
  routines: WorkoutRoutine[];
  weeklySplit: WeeklySplitEntry[];
  workouts: WorkoutSession[];
  activeWorkout: ActiveWorkoutState | null;
  cardioLogs: CardioLog[];
  bodyWeights: BodyWeightEntry[];
  bodyMeasurements: BodyMeasurementEntry[];
  progressPhotos: ProgressPhotoEntry[];
  readinessLogs: DailyReadinessEntry[];
  preferences: FitnessPreferences;
}

export const MUSCLE_GROUPS: MuscleGroup[] = [
  "Chest",
  "Back",
  "Quads",
  "Hamstrings",
  "Glutes",
  "Shoulders",
  "Biceps",
  "Triceps",
  "Forearms",
  "Neck",
  "Calves",
  "Core",
  "Full Body",
  "Cardio",
];

export const EQUIPMENT_TYPES: EquipmentType[] = [
  "Barbell",
  "Dumbbell",
  "Machine",
  "Cable",
  "Bodyweight",
  "Kettlebell",
  "Resistance Band",
  "Other",
];

export const TRACKING_TYPE_META: Record<
  ExerciseTrackingType,
  { label: string; shortLabel: string; description: string }
> = {
  weight_reps: {
    label: "Weight & Reps",
    shortLabel: "Weight × Reps",
    description: "Standard loaded resistance sets (weight and reps).",
  },
  bodyweight_assisted: {
    label: "Bodyweight / Assisted",
    shortLabel: "BW / ±Weight",
    description: "Bodyweight reps with optional added or assisted weight.",
  },
  duration: {
    label: "Duration (Time)",
    shortLabel: "Time",
    description: "Timed holds, planks, or isometric sets.",
  },
  distance_time: {
    label: "Distance & Time",
    shortLabel: "Dist & Time",
    description: "Conditioning, ergs, carries, or cardio distances.",
  },
};

export const SET_TYPE_META: Record<
  SetType,
  {
    code: string;
    label: string;
    badgeColor: BadgeColor;
    description: string;
  }
> = {
  normal: {
    code: "N",
    label: "Normal",
    badgeColor: "gray",
    description: "Standard working set",
  },
  warmup: {
    code: "W",
    label: "Warm-up",
    badgeColor: "warning",
    description: "Warm-up set (excluded from working volume PRs)",
  },
  drop: {
    code: "D",
    label: "Drop Set",
    badgeColor: "blue",
    description: "Immediate weight drop without full rest",
  },
  failure: {
    code: "F",
    label: "Failure",
    badgeColor: "error",
    description: "Taken to technical/muscular failure",
  },
};

export const DAY_OF_WEEK_LABELS: Record<DayOfWeekKey, { short: string; full: string }> = {
  0: { short: "Sun", full: "Sunday" },
  1: { short: "Mon", full: "Monday" },
  2: { short: "Tue", full: "Tuesday" },
  3: { short: "Wed", full: "Wednesday" },
  4: { short: "Thu", full: "Thursday" },
  5: { short: "Fri", full: "Friday" },
  6: { short: "Sat", full: "Saturday" },
};

export const DEFAULT_PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25];
export const DEFAULT_PLATES_LBS = [45, 35, 25, 10, 5, 2.5];

export const DEFAULT_FITNESS_PREFERENCES: FitnessPreferences = {
  weightUnit: "kg",
  distanceUnit: "km",
  measurementUnit: "cm",
  defaultRestSeconds: 90,
  autoStartRestTimer: true,
  soundAlerts: true,
  showRpeColumn: true,
  weeklyWorkoutGoal: 4,
  weekStartsOn: 1,
  barbellWeightKg: 20,
  barbellWeightLbs: 45,
  availablePlatesKg: DEFAULT_PLATES_KG,
  availablePlatesLbs: DEFAULT_PLATES_LBS,
  privacyMode: false,
};
