import type {
  LoanItem,
  RecurrenceFrequency,
  SplitBill,
  SplitMode,
  SplitParticipant,
  SubscriptionItem,
} from "../types/finance";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function parseIso(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

function formatIso(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function advanceRecurrenceDate(
  isoDate: string,
  frequency: RecurrenceFrequency
): string {
  const d = parseIso(isoDate);
  switch (frequency) {
    case "daily":
      return formatIso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1));
    case "weekly":
      return formatIso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7));
    case "monthly": {
      const targetMonth = d.getMonth() + 1;
      const day = d.getDate();
      const next = new Date(d.getFullYear(), targetMonth, 1);
      const daysInTarget = new Date(
        next.getFullYear(),
        next.getMonth() + 1,
        0
      ).getDate();
      next.setDate(Math.min(day, daysInTarget));
      return formatIso(next);
    }
    case "yearly": {
      const day = d.getDate();
      const next = new Date(d.getFullYear() + 1, d.getMonth(), 1);
      const daysInTarget = new Date(
        next.getFullYear(),
        next.getMonth() + 1,
        0
      ).getDate();
      next.setDate(Math.min(day, daysInTarget));
      return formatIso(next);
    }
  }
}

export function computeRecurringCosts(subscriptions: SubscriptionItem[]): {
  monthlyAverage: number;
  annualProjected: number;
  activeCount: number;
} {
  let monthly = 0;
  let activeCount = 0;

  for (const sub of subscriptions) {
    if (!sub.active) continue;
    activeCount += 1;
    switch (sub.frequency) {
      case "daily":
        monthly += sub.amount * 30.4375;
        break;
      case "weekly":
        monthly += sub.amount * (52 / 12);
        break;
      case "monthly":
        monthly += sub.amount;
        break;
      case "yearly":
        monthly += sub.amount / 12;
        break;
    }
  }

  const monthlyAverage = Math.round(monthly * 100) / 100;
  const annualProjected = Math.round(monthly * 12 * 100) / 100;
  return { monthlyAverage, annualProjected, activeCount };
}

export interface DueSubscriptionAlert {
  subscription: SubscriptionItem;
  daysUntilDue: number; // negative = overdue, 0 = today
}

export function getUpcomingDueSubscriptions(
  subscriptions: SubscriptionItem[],
  todayIso: string,
  withinDays = 7
): DueSubscriptionAlert[] {
  if (!todayIso) return [];
  const today = parseIso(todayIso);
  const alerts: DueSubscriptionAlert[] = [];

  for (const sub of subscriptions) {
    if (!sub.active) continue;
    const due = parseIso(sub.nextDueDate);
    const diffDays = Math.ceil(
      (due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
    );
    if (diffDays <= withinDays) {
      alerts.push({ subscription: sub, daysUntilDue: diffDays });
    }
  }

  return alerts.sort((a, b) => a.daysUntilDue - b.daysUntilDue);
}

/**
 * Expands all active subscriptions into occurrences falling inside the given year & 0-based month.
 */
export function getSubscriptionOccurrencesInMonth(
  subscriptions: SubscriptionItem[],
  year: number,
  monthIndex: number
): Record<string, SubscriptionItem[]> {
  const map: Record<string, SubscriptionItem[]> = {};
  const monthStart = `${year}-${pad2(monthIndex + 1)}-01`;
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const monthEnd = `${year}-${pad2(monthIndex + 1)}-${pad2(lastDay)}`;

  for (const sub of subscriptions) {
    if (!sub.active) continue;
    let cursor = sub.nextDueDate;
    let guard = 0;

    // Fast-forward daily/weekly/monthly from nextDueDate within [monthStart, monthEnd]
    while (cursor <= monthEnd && guard < 120) {
      guard += 1;
      if (cursor >= monthStart && cursor <= monthEnd) {
        if (!map[cursor]) map[cursor] = [];
        map[cursor].push(sub);
      }
      const next = advanceRecurrenceDate(cursor, sub.frequency);
      if (next <= cursor) break;
      cursor = next;
    }
  }

  return map;
}

export interface LoanEvaluation {
  repaid: number;
  outstanding: number;
  percentRepaid: number;
  isOverdue: boolean;
}

export function evaluateLoan(
  loan: LoanItem,
  todayIso: string
): LoanEvaluation {
  const repaid =
    Math.round(
      loan.repayments.reduce((sum, item) => sum + item.amount, 0) * 100
    ) / 100;
  const outstanding = loan.settled
    ? 0
    : Math.max(0, Math.round((loan.principal - repaid) * 100) / 100);
  const percentRepaid =
    loan.principal > 0
      ? Math.min(100, Math.round((repaid / loan.principal) * 100))
      : 0;
  const isOverdue = Boolean(
    !loan.settled &&
      outstanding > 0 &&
      loan.dueDate &&
      todayIso &&
      loan.dueDate < todayIso
  );

  return {
    repaid,
    outstanding,
    percentRepaid,
    isOverdue,
  };
}

export function buildSplitParticipants(
  totalAmount: number,
  mode: SplitMode,
  drafts: Array<{
    id: string;
    name: string;
    shareAmount: number;
    sharePercent?: number;
    settled: boolean;
  }>
): SplitParticipant[] {
  if (drafts.length === 0) return [];
  const totalCents = Math.round(totalAmount * 100);

  if (mode === "equal") {
    const baseCents = Math.floor(totalCents / drafts.length);
    const remainder = totalCents - baseCents * drafts.length;
    return drafts.map((d, idx) => ({
      id: d.id,
      name: d.name.trim(),
      shareAmount: (baseCents + (idx === 0 ? remainder : 0)) / 100,
      sharePercent: Math.round((100 / drafts.length) * 100) / 100,
      settled: d.settled,
    }));
  }

  if (mode === "percentage") {
    return drafts.map((d) => {
      const pct = d.sharePercent ?? 0;
      return {
        id: d.id,
        name: d.name.trim(),
        shareAmount: Math.round(totalAmount * (pct / 100) * 100) / 100,
        sharePercent: pct,
        settled: d.settled,
      };
    });
  }

  return drafts.map((d) => ({
    id: d.id,
    name: d.name.trim(),
    shareAmount: Math.round(d.shareAmount * 100) / 100,
    sharePercent:
      totalAmount > 0
        ? Math.round((d.shareAmount / totalAmount) * 10000) / 100
        : 0,
    settled: d.settled,
  }));
}

export interface SettlementInstruction {
  from: string;
  to: string;
  amount: number;
  settled: boolean;
}

export function computeSplitSettlements(bill: SplitBill): {
  instructions: SettlementInstruction[];
  unsettledTotal: number;
} {
  const payerNormalized = bill.paidBy.trim().toLowerCase();
  const instructions: SettlementInstruction[] = [];
  let unsettledTotal = 0;

  for (const participant of bill.participants) {
    if (participant.shareAmount <= 0) continue;
    if (participant.name.trim().toLowerCase() === payerNormalized) {
      continue; // Payer doesn't owe themselves
    }
    instructions.push({
      from: participant.name,
      to: bill.paidBy,
      amount: participant.shareAmount,
      settled: participant.settled,
    });
    if (!participant.settled) {
      unsettledTotal += participant.shareAmount;
    }
  }

  return {
    instructions,
    unsettledTotal: Math.round(unsettledTotal * 100) / 100,
  };
}
