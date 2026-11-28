import { toLocalDateKey, getStartOfWeek } from "@/features/fitness-tracker/utils/fitness";
import type {
  HobbyProfile,
  HobbySessionLog,
  MasteryLevelInfo,
  RecurrenceRule,
  TodoTask,
} from "../types/tracker";

export function formatMinutesVerbose(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
}

export function getWeekBucketKey(
  isoDate: string,
  weekStartsOn: 0 | 1 | 6
): string {
  return toLocalDateKey(getStartOfWeek(isoDate, weekStartsOn));
}

export function computeHobbyMastery(
  hobby: HobbyProfile,
  sessions: HobbySessionLog[]
): MasteryLevelInfo {
  const relevant = sessions.filter((s) => s.hobbyId === hobby.id);
  const totalMinutes = relevant.reduce((sum, s) => sum + s.durationMinutes, 0);
  // 2 XP per minute practiced + 25 XP per logged session + 50 XP per completed milestone
  const completedMilestones = hobby.milestones.filter((m) => m.completed).length;
  const xp = Math.round(
    totalMinutes * 2 + relevant.length * 25 + completedMilestones * 50
  );

  const tiers: Array<{
    level: number;
    title: MasteryLevelInfo["title"];
    minXp: number;
    nextXp: number;
  }> = [
    { level: 1, title: "Beginner", minXp: 0, nextXp: 250 },
    { level: 2, title: "Novice", minXp: 250, nextXp: 750 },
    { level: 3, title: "Intermediate", minXp: 750, nextXp: 2000 },
    { level: 4, title: "Skilled", minXp: 2000, nextXp: 5000 },
    { level: 5, title: "Master", minXp: 5000, nextXp: 10000 },
  ];

  let activeTier = tiers[0];
  for (const t of tiers) {
    if (xp >= t.minXp) activeTier = t;
  }

  const span = Math.max(1, activeTier.nextXp - activeTier.minXp);
  const progressPct = Math.min(
    100,
    Math.max(0, Math.round(((xp - activeTier.minXp) / span) * 100))
  );

  return {
    level: activeTier.level,
    title: activeTier.title,
    xp,
    nextLevelXp: activeTier.nextXp,
    progressPct,
  };
}

export interface HobbyStreakStats {
  sessionsThisWeek: number;
  minutesThisWeek: number;
  totalHours: number;
  totalSessions: number;
  currentWeekStreak: number;
  bestWeekStreak: number;
  loggedToday: boolean;
}

/**
 * Computes flexible weekly streak stats (respecting weeklyFrequencyTarget and skipped/freeze dates).
 */
export function computeHobbyStreakStats(
  hobby: HobbyProfile,
  sessions: HobbySessionLog[],
  todayIso: string,
  weekStartsOn: 0 | 1 | 6
): HobbyStreakStats {
  const relevant = sessions.filter((s) => s.hobbyId === hobby.id);
  const targetPerWeek = Math.max(1, hobby.weeklyFrequencyTarget || 1);

  const thisWeekKey = getWeekBucketKey(todayIso, weekStartsOn);
  const weekCounts = new Map<string, number>();

  let sessionsThisWeek = 0;
  let minutesThisWeek = 0;
  let totalMinutes = 0;
  let loggedToday = false;

  for (const s of relevant) {
    totalMinutes += s.durationMinutes;
    if (s.date === todayIso) loggedToday = true;
    const wk = getWeekBucketKey(s.date, weekStartsOn);
    weekCounts.set(wk, (weekCounts.get(wk) ?? 0) + 1);
    if (wk === thisWeekKey) {
      sessionsThisWeek += 1;
      minutesThisWeek += s.durationMinutes;
    }
  }

  // Skipped/Freeze dates count toward maintaining flexible streak goal
  for (const skipDate of hobby.skippedDates) {
    const wk = getWeekBucketKey(skipDate, weekStartsOn);
    weekCounts.set(wk, (weekCounts.get(wk) ?? 0) + 1);
  }

  // Current consecutive weeks hitting target
  let currentWeekStreak = 0;
  const cursor = getStartOfWeek(todayIso, weekStartsOn);
  if ((weekCounts.get(toLocalDateKey(cursor)) ?? 0) >= targetPerWeek) {
    currentWeekStreak += 1;
  }
  cursor.setDate(cursor.getDate() - 7);
  while (true) {
    const key = toLocalDateKey(cursor);
    if ((weekCounts.get(key) ?? 0) >= targetPerWeek) {
      currentWeekStreak += 1;
      cursor.setDate(cursor.getDate() - 7);
    } else {
      break;
    }
  }

  // Best streak across history
  const sortedWeeks = Array.from(weekCounts.keys()).sort((a, b) =>
    a.localeCompare(b)
  );
  let bestWeekStreak = currentWeekStreak;
  let running = 0;
  let prevWeekMs: number | null = null;

  for (const wk of sortedWeeks) {
    const count = weekCounts.get(wk) ?? 0;
    const ms = new Date(`${wk}T12:00:00`).getTime();
    if (count >= targetPerWeek) {
      if (prevWeekMs !== null && Math.round((ms - prevWeekMs) / 86400000) <= 8) {
        running += 1;
      } else {
        running = 1;
      }
      if (running > bestWeekStreak) bestWeekStreak = running;
      prevWeekMs = ms;
    } else {
      running = 0;
      prevWeekMs = null;
    }
  }

  return {
    sessionsThisWeek,
    minutesThisWeek,
    totalHours: Math.round((totalMinutes / 60) * 10) / 10,
    totalSessions: relevant.length,
    currentWeekStreak,
    bestWeekStreak,
    loggedToday,
  };
}

export function getSubtaskProgress(task: TodoTask): {
  done: number;
  total: number;
  pct: number;
} {
  const total = task.subtasks.length;
  if (total === 0) return { done: 0, total: 0, pct: 0 };
  const done = task.subtasks.filter((s) => s.completed).length;
  return {
    done,
    total,
    pct: Math.round((done / total) * 100),
  };
}

export function computeNextRecurrenceDate(
  currentIso: string,
  rule: RecurrenceRule
): string | null {
  if (rule.kind === "none") return null;
  const [y, m, d] = currentIso.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);

  if (rule.kind === "daily") {
    dt.setDate(dt.getDate() + 1);
  } else if (rule.kind === "weekdays") {
    do {
      dt.setDate(dt.getDate() + 1);
    } while (dt.getDay() === 0 || dt.getDay() === 6);
  } else if (rule.kind === "weekly") {
    const allowed = rule.daysOfWeek && rule.daysOfWeek.length > 0 ? rule.daysOfWeek : [dt.getDay()];
    do {
      dt.setDate(dt.getDate() + 1);
    } while (!allowed.includes(dt.getDay()));
  } else if (rule.kind === "monthly") {
    dt.setMonth(dt.getMonth() + 1);
  } else if (rule.kind === "yearly") {
    dt.setFullYear(dt.getFullYear() + 1);
  } else if (rule.kind === "custom") {
    dt.setDate(dt.getDate() + Math.max(1, rule.intervalDays ?? 2));
  }

  return toLocalDateKey(dt);
}
