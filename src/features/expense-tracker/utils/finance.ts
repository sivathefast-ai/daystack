import {
  formatCompactCurrency,
  formatCurrency,
  type CurrencyCode,
} from "@/lib/format";
import {
  DEFAULT_FINANCE_CATEGORIES,
  type Account,
  type FinanceCategory,
  type FinanceProfileData,
  type LoanItem,
  type Transaction,
  type TransactionType,
} from "../types/finance";

export function formatMoney(
  amount: number,
  currency: CurrencyCode,
  privacyMode = false,
  compact = false
): string {
  if (privacyMode) return "•••••";
  return compact
    ? formatCompactCurrency(amount, currency)
    : formatCurrency(amount, currency);
}

/**
 * Computes current balance for every account from initialBalance + transactions.
 */
export function computeAccountBalances(
  accounts: Account[],
  transactions: Transaction[]
): Record<string, number> {
  const balances: Record<string, number> = {};
  for (const account of accounts) {
    balances[account.id] = account.initialBalance;
  }

  for (const tx of transactions) {
    if (tx.type === "income") {
      if (tx.accountId in balances) {
        balances[tx.accountId] += tx.amount;
      }
    } else if (tx.type === "expense") {
      if (tx.accountId in balances) {
        balances[tx.accountId] -= tx.amount;
      }
    } else if (tx.type === "transfer") {
      if (tx.accountId in balances) {
        balances[tx.accountId] -= tx.amount;
      }
      if (tx.toAccountId && tx.toAccountId in balances) {
        balances[tx.toAccountId] += tx.amount;
      }
    }
  }

  for (const id of Object.keys(balances)) {
    balances[id] = Math.round(balances[id] * 100) / 100;
  }

  return balances;
}

export function computeLoanTotals(loans: LoanItem[]): {
  lentOutstanding: number;
  borrowedOutstanding: number;
} {
  let lentOutstanding = 0;
  let borrowedOutstanding = 0;

  for (const loan of loans) {
    if (loan.settled) continue;
    const repaid = loan.repayments.reduce((sum, item) => sum + item.amount, 0);
    const outstanding = Math.max(0, loan.principal - repaid);
    if (loan.direction === "lent") {
      lentOutstanding += outstanding;
    } else {
      borrowedOutstanding += outstanding;
    }
  }

  return {
    lentOutstanding: Math.round(lentOutstanding * 100) / 100,
    borrowedOutstanding: Math.round(borrowedOutstanding * 100) / 100,
  };
}

export interface DashboardMetrics {
  accountBalances: Record<string, number>;
  totalAccountBalance: number;
  totalAssets: number;
  lentOutstanding: number;
  borrowedOutstanding: number;
  netWorth: number;
  monthIncome: number;
  monthExpense: number;
  monthNetCashflow: number;
  monthTransactionCount: number;
  monthlySeries: Array<{
    monthKey: string;
    label: string;
    income: number;
    expense: number;
  }>;
}

export function computeDashboardMetrics(
  profile: FinanceProfileData,
  currentMonthKey: string
): DashboardMetrics {
  const accountBalances = computeAccountBalances(
    profile.accounts,
    profile.transactions
  );

  let totalAccountBalance = 0;
  let netWorthAccounts = 0;
  for (const acc of profile.accounts) {
    const bal = accountBalances[acc.id] ?? acc.initialBalance;
    totalAccountBalance += bal;
    if (acc.includeInNetWorth) {
      netWorthAccounts += bal;
    }
  }

  const totalAssets = profile.assets.reduce(
    (sum, asset) => sum + asset.valuation,
    0
  );
  const { lentOutstanding, borrowedOutstanding } = computeLoanTotals(
    profile.loans
  );

  const netWorth =
    Math.round(
      (netWorthAccounts + totalAssets + lentOutstanding - borrowedOutstanding) *
        100
    ) / 100;

  let monthIncome = 0;
  let monthExpense = 0;
  let monthTransactionCount = 0;

  const monthBuckets = new Map<string, { income: number; expense: number }>();

  for (const tx of profile.transactions) {
    const mKey = tx.date.slice(0, 7);
    if (mKey.length === 7) {
      const bucket = monthBuckets.get(mKey) ?? { income: 0, expense: 0 };
      if (tx.type === "income") bucket.income += tx.amount;
      if (tx.type === "expense") bucket.expense += tx.amount;
      monthBuckets.set(mKey, bucket);
    }

    if (currentMonthKey && tx.date.startsWith(currentMonthKey)) {
      monthTransactionCount += 1;
      if (tx.type === "income") monthIncome += tx.amount;
      if (tx.type === "expense") monthExpense += tx.amount;
    }
  }

  // Build up to last 6 months sorted chronologically
  const monthKeys = Array.from(monthBuckets.keys()).sort();
  if (currentMonthKey && !monthBuckets.has(currentMonthKey)) {
    monthKeys.push(currentMonthKey);
    monthKeys.sort();
  }
  const recentKeys = monthKeys.slice(-6);
  const monthlySeries = recentKeys.map((key) => {
    const bucket = monthBuckets.get(key) ?? { income: 0, expense: 0 };
    const [y, m] = key.split("-").map(Number);
    const label =
      y && m
        ? new Date(y, m - 1, 1).toLocaleDateString("en-US", { month: "short" })
        : key;
    return {
      monthKey: key,
      label,
      income: Math.round(bucket.income * 100) / 100,
      expense: Math.round(bucket.expense * 100) / 100,
    };
  });

  return {
    accountBalances,
    totalAccountBalance: Math.round(totalAccountBalance * 100) / 100,
    totalAssets: Math.round(totalAssets * 100) / 100,
    lentOutstanding,
    borrowedOutstanding,
    netWorth,
    monthIncome: Math.round(monthIncome * 100) / 100,
    monthExpense: Math.round(monthExpense * 100) / 100,
    monthNetCashflow: Math.round((monthIncome - monthExpense) * 100) / 100,
    monthTransactionCount,
    monthlySeries,
  };
}

export function groupTransactionsByDate(
  transactions: Transaction[]
): Array<{ date: string; items: Transaction[]; netTotal: number }> {
  const groups = new Map<string, Transaction[]>();
  const sorted = [...transactions].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  );

  for (const tx of sorted) {
    const existing = groups.get(tx.date);
    if (existing) {
      existing.push(tx);
    } else {
      groups.set(tx.date, [tx]);
    }
  }

  return Array.from(groups.entries()).map(([date, items]) => {
    const netTotal = items.reduce((sum, tx) => {
      if (tx.type === "income") return sum + tx.amount;
      if (tx.type === "expense") return sum - tx.amount;
      return sum;
    }, 0);
    return {
      date,
      items,
      netTotal: Math.round(netTotal * 100) / 100,
    };
  });
}

export function resolveCategory(
  categories: FinanceCategory[],
  categoryId: string
): FinanceCategory {
  return (
    categories.find((c) => c.id === categoryId) ??
    DEFAULT_FINANCE_CATEGORIES.find((c) => c.id === categoryId) ??
    DEFAULT_FINANCE_CATEGORIES[7] // "other"
  );
}

export function getSmartTitleSuggestions(
  transactions: Transaction[],
  query: string,
  limit = 6
): Array<{
  title: string;
  type: TransactionType;
  amount: number;
  categoryId: string;
  accountId: string;
}> {
  const normalized = query.trim().toLowerCase();
  const seen = new Set<string>();
  const results: Array<{
    title: string;
    type: TransactionType;
    amount: number;
    categoryId: string;
    accountId: string;
  }> = [];

  const sorted = [...transactions].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );

  for (const tx of sorted) {
    const key = tx.title.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    if (normalized && !key.includes(normalized)) continue;
    seen.add(key);
    results.push({
      title: tx.title,
      type: tx.type,
      amount: tx.amount,
      categoryId: tx.categoryId,
      accountId: tx.accountId,
    });
    if (results.length >= limit) break;
  }

  return results;
}

export interface QuickAddParams {
  quickAdd: boolean;
  type?: TransactionType;
  amount?: number;
  name?: string;
  categoryId?: string;
  notes?: string;
}

export function parseQuickAddSearchParams(params: {
  get: (key: string) => string | null;
}): QuickAddParams {
  const quickAdd = params.get("quickAdd") === "true" || params.get("quickAdd") === "1";
  if (!quickAdd) return { quickAdd: false };

  const rawType = params.get("type");
  const type: TransactionType | undefined =
    rawType === "expense" || rawType === "income" || rawType === "transfer"
      ? rawType
      : undefined;

  const rawAmount = params.get("amount");
  const parsedAmount = rawAmount ? Number(rawAmount) : NaN;
  const amount =
    Number.isFinite(parsedAmount) && parsedAmount > 0
      ? Math.round(parsedAmount * 100) / 100
      : undefined;

  const name = params.get("name")?.trim() || undefined;
  const categoryId = params.get("category")?.trim() || undefined;
  const notes = params.get("notes")?.trim() || undefined;

  return {
    quickAdd: true,
    type,
    amount,
    name,
    categoryId,
    notes,
  };
}
