import type {
  BudgetItem,
  BudgetPeriod,
  FinanceProfileData,
  ProfilePreferences,
  SavingsGoal,
  Transaction,
} from "../types/finance";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

function addDays(d: Date, delta: number): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate() + delta);
  return copy;
}

export interface PeriodBounds {
  start: string;
  end: string;
  label: string;
  prevStart: string | null;
  prevEnd: string | null;
}

export function getPeriodBounds(
  period: BudgetPeriod,
  referenceIso: string,
  preferences: Pick<ProfilePreferences, "weekStartsOn" | "monthStartsOn">,
  customStart?: string,
  customEnd?: string
): PeriodBounds {
  const ref = parseIsoDate(referenceIso);

  if (period === "custom") {
    const start = customStart || referenceIso;
    const end = customEnd && customEnd >= start ? customEnd : start;
    return {
      start,
      end,
      label: `${start} → ${end}`,
      prevStart: null,
      prevEnd: null,
    };
  }

  if (period === "daily") {
    const prev = toIsoDate(addDays(ref, -1));
    return {
      start: referenceIso,
      end: referenceIso,
      label: "Today",
      prevStart: prev,
      prevEnd: prev,
    };
  }

  if (period === "weekly") {
    const day = ref.getDay(); // 0..6
    const diff = (day - preferences.weekStartsOn + 7) % 7;
    const weekStart = addDays(ref, -diff);
    const weekEnd = addDays(weekStart, 6);
    const prevWeekStart = addDays(weekStart, -7);
    const prevWeekEnd = addDays(weekStart, -1);
    return {
      start: toIsoDate(weekStart),
      end: toIsoDate(weekEnd),
      label: "This week",
      prevStart: toIsoDate(prevWeekStart),
      prevEnd: toIsoDate(prevWeekEnd),
    };
  }

  if (period === "yearly") {
    const y = ref.getFullYear();
    return {
      start: `${y}-01-01`,
      end: `${y}-12-31`,
      label: `${y}`,
      prevStart: `${y - 1}-01-01`,
      prevEnd: `${y - 1}-12-31`,
    };
  }

  // Monthly respecting custom monthStartsOn (1..28)
  const startDay = Math.min(28, Math.max(1, preferences.monthStartsOn || 1));
  let cycleStart: Date;
  if (ref.getDate() >= startDay) {
    cycleStart = new Date(ref.getFullYear(), ref.getMonth(), startDay);
  } else {
    cycleStart = new Date(ref.getFullYear(), ref.getMonth() - 1, startDay);
  }
  const nextCycleStart = new Date(
    cycleStart.getFullYear(),
    cycleStart.getMonth() + 1,
    startDay
  );
  const cycleEnd = addDays(nextCycleStart, -1);
  const prevCycleStart = new Date(
    cycleStart.getFullYear(),
    cycleStart.getMonth() - 1,
    startDay
  );
  const prevCycleEnd = addDays(cycleStart, -1);

  return {
    start: toIsoDate(cycleStart),
    end: toIsoDate(cycleEnd),
    label: cycleStart.toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    }),
    prevStart: toIsoDate(prevCycleStart),
    prevEnd: toIsoDate(prevCycleEnd),
  };
}

function sumMatchingExpenses(
  transactions: Transaction[],
  categoryIds: string[],
  start: string,
  end: string
): { total: number; count: number } {
  const catSet = new Set(categoryIds);
  let total = 0;
  let count = 0;

  for (const tx of transactions) {
    if (tx.type !== "expense") continue;
    if (tx.date < start || tx.date > end) continue;
    if (catSet.size > 0 && !catSet.has(tx.categoryId)) continue;
    total += tx.amount;
    count += 1;
  }

  return {
    total: Math.round(total * 100) / 100,
    count,
  };
}

export interface BudgetEvaluation {
  budget: BudgetItem;
  bounds: PeriodBounds;
  planned: number;
  rolloverDelta: number;
  effectiveLimit: number;
  actual: number;
  remaining: number;
  percentUsed: number;
  transactionCount: number;
  status: "ok" | "warning" | "exceeded";
}

export function evaluateBudgetProgress(
  budget: BudgetItem,
  transactions: Transaction[],
  referenceIso: string,
  preferences: Pick<
    ProfilePreferences,
    "weekStartsOn" | "monthStartsOn" | "budgetWarningThreshold"
  >
): BudgetEvaluation {
  const bounds = getPeriodBounds(
    budget.period,
    referenceIso,
    preferences,
    budget.startDate,
    budget.endDate
  );

  let rolloverDelta = 0;
  if (budget.rolloverEnabled && bounds.prevStart && bounds.prevEnd) {
    const prev = sumMatchingExpenses(
      transactions,
      budget.categoryIds,
      bounds.prevStart,
      bounds.prevEnd
    );
    // Only roll over when previous period actually had activity or budget existed before current start
    const createdDate = budget.createdAt.slice(0, 10);
    if (prev.count > 0 || createdDate <= bounds.prevEnd) {
      rolloverDelta = Math.round((budget.amount - prev.total) * 100) / 100;
    }
  }

  const effectiveLimit = Math.max(
    0,
    Math.round((budget.amount + rolloverDelta) * 100) / 100
  );
  const current = sumMatchingExpenses(
    transactions,
    budget.categoryIds,
    bounds.start,
    bounds.end
  );
  const remaining = Math.round((effectiveLimit - current.total) * 100) / 100;
  const percentUsed =
    effectiveLimit > 0
      ? Math.round((current.total / effectiveLimit) * 100)
      : current.total > 0
        ? 100
        : 0;

  const status: BudgetEvaluation["status"] =
    current.total > effectiveLimit
      ? "exceeded"
      : percentUsed >= preferences.budgetWarningThreshold
        ? "warning"
        : "ok";

  return {
    budget,
    bounds,
    planned: budget.amount,
    rolloverDelta,
    effectiveLimit,
    actual: current.total,
    remaining,
    percentUsed,
    transactionCount: current.count,
    status,
  };
}

export interface GoalProgress {
  percent: number;
  remaining: number;
  isCompleted: boolean;
  daysLeft: number | null;
}

export function evaluateGoalProgress(
  goal: SavingsGoal,
  referenceIso: string
): GoalProgress {
  const remaining = Math.max(
    0,
    Math.round((goal.targetAmount - goal.savedAmount) * 100) / 100
  );
  const percent =
    goal.targetAmount > 0
      ? Math.min(100, Math.round((goal.savedAmount / goal.targetAmount) * 100))
      : 0;
  const isCompleted = goal.savedAmount >= goal.targetAmount && goal.targetAmount > 0;

  let daysLeft: number | null = null;
  if (goal.deadline) {
    const today = parseIsoDate(referenceIso);
    const target = parseIsoDate(goal.deadline);
    daysLeft = Math.ceil(
      (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
    );
  }

  return {
    percent,
    remaining,
    isCompleted,
    daysLeft,
  };
}

export interface EntitySpendStat {
  count: number;
  expenseTotal: number;
  incomeTotal: number;
}

export function computeOrganizerStats(data: FinanceProfileData): {
  categoryCounts: Record<string, number>;
  labelStats: Record<string, EntitySpendStat>;
  personStats: Record<string, EntitySpendStat>;
  placeStats: Record<string, EntitySpendStat>;
} {
  const categoryCounts: Record<string, number> = {};
  const labelStats: Record<string, EntitySpendStat> = {};
  const personStats: Record<string, EntitySpendStat> = {};
  const placeStats: Record<string, EntitySpendStat> = {};

  const recordStat = (
    bucket: Record<string, EntitySpendStat>,
    key: string,
    tx: Transaction
  ) => {
    const prev = bucket[key] ?? { count: 0, expenseTotal: 0, incomeTotal: 0 };
    bucket[key] = {
      count: prev.count + 1,
      expenseTotal:
        prev.expenseTotal + (tx.type === "expense" ? tx.amount : 0),
      incomeTotal: prev.incomeTotal + (tx.type === "income" ? tx.amount : 0),
    };
  };

  for (const tx of data.transactions) {
    categoryCounts[tx.categoryId] = (categoryCounts[tx.categoryId] ?? 0) + 1;
    for (const lblId of tx.labelIds ?? []) {
      recordStat(labelStats, lblId, tx);
    }
    if (tx.personId) {
      recordStat(personStats, tx.personId, tx);
    }
    if (tx.placeId) {
      recordStat(placeStats, tx.placeId, tx);
    }
  }

  return {
    categoryCounts,
    labelStats,
    personStats,
    placeStats,
  };
}
