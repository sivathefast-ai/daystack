import { formatCurrency, formatLocalDate, type CurrencyCode } from "@/lib/format";
import type {
  FinanceProfileData,
  Transaction,
  TransactionInput,
  TransactionType,
} from "../types/finance";
import { resolveCategory } from "./finance";
import { getPeriodBounds } from "./planning";

export type AnalyticsPeriodPreset =
  | "this-week"
  | "this-month"
  | "this-year"
  | "all-time"
  | "custom";

export type SpendingFlowDimension =
  | "category"
  | "account"
  | "label"
  | "person"
  | "place";

export interface AnalyticsFilterOptions {
  preset: AnalyticsPeriodPreset;
  customStart?: string;
  customEnd?: string;
  excludedCategoryIds: string[];
}

export interface FlowBreakdownRow {
  id: string;
  label: string;
  expenseTotal: number;
  incomeTotal: number;
  count: number;
  sharePercent: number;
}

export interface AnalyticsReport {
  periodLabel: string;
  startDate: string | null;
  endDate: string | null;
  totalIncome: number;
  totalExpense: number;
  netSavings: number;
  savingsRate: number;
  transactionCount: number;
  monthlyTrend: Array<{
    monthKey: string;
    label: string;
    income: number;
    expense: number;
  }>;
  matchingTransactions: Transaction[];
}

export function computeAnalyticsReport(
  data: FinanceProfileData,
  todayIso: string,
  options: AnalyticsFilterOptions
): AnalyticsReport {
  const excludedSet = new Set(options.excludedCategoryIds);
  let startDate: string | null = null;
  let endDate: string | null = null;
  let periodLabel = "All Time";

  if (options.preset === "this-week" && todayIso) {
    const b = getPeriodBounds("weekly", todayIso, data.preferences);
    startDate = b.start;
    endDate = b.end;
    periodLabel = `This Week (${b.start} – ${b.end})`;
  } else if (options.preset === "this-month" && todayIso) {
    const b = getPeriodBounds("monthly", todayIso, data.preferences);
    startDate = b.start;
    endDate = b.end;
    periodLabel = `${b.label} (${b.start} – ${b.end})`;
  } else if (options.preset === "this-year" && todayIso) {
    const b = getPeriodBounds("yearly", todayIso, data.preferences);
    startDate = b.start;
    endDate = b.end;
    periodLabel = b.label;
  } else if (options.preset === "custom") {
    startDate = options.customStart || null;
    endDate = options.customEnd || null;
    periodLabel = `${startDate ?? "..."} → ${endDate ?? "..."}`;
  }

  const matchingTransactions = data.transactions.filter((tx) => {
    if (excludedSet.has(tx.categoryId)) return false;
    if (startDate && tx.date < startDate) return false;
    if (endDate && tx.date > endDate) return false;
    return true;
  });

  let totalIncome = 0;
  let totalExpense = 0;
  const monthMap = new Map<string, { income: number; expense: number }>();

  for (const tx of matchingTransactions) {
    if (tx.type === "income") totalIncome += tx.amount;
    if (tx.type === "expense") totalExpense += tx.amount;

    const mKey = tx.date.slice(0, 7);
    if (mKey.length === 7) {
      const bucket = monthMap.get(mKey) ?? { income: 0, expense: 0 };
      if (tx.type === "income") bucket.income += tx.amount;
      if (tx.type === "expense") bucket.expense += tx.amount;
      monthMap.set(mKey, bucket);
    }
  }

  const monthlyTrend = Array.from(monthMap.keys())
    .sort()
    .slice(-12)
    .map((key) => {
      const bucket = monthMap.get(key)!;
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

  const netSavings = Math.round((totalIncome - totalExpense) * 100) / 100;
  const savingsRate =
    totalIncome > 0 ? Math.round(((totalIncome - totalExpense) / totalIncome) * 100) : 0;

  return {
    periodLabel,
    startDate,
    endDate,
    totalIncome: Math.round(totalIncome * 100) / 100,
    totalExpense: Math.round(totalExpense * 100) / 100,
    netSavings,
    savingsRate,
    transactionCount: matchingTransactions.length,
    monthlyTrend,
    matchingTransactions,
  };
}

export function computeSpendingFlowByDimension(
  data: FinanceProfileData,
  transactions: Transaction[],
  dimension: SpendingFlowDimension
): FlowBreakdownRow[] {
  const buckets = new Map<
    string,
    { label: string; expenseTotal: number; incomeTotal: number; count: number }
  >();

  const accMap = new Map(data.accounts.map((a) => [a.id, a.name]));
  const lblMap = new Map(data.labels.map((l) => [l.id, `#${l.name}`]));
  const pplMap = new Map(data.people.map((p) => [p.id, p.name]));
  const plcMap = new Map(data.places.map((p) => [p.id, p.name]));

  const add = (id: string, label: string, tx: Transaction) => {
    const prev = buckets.get(id) ?? {
      label,
      expenseTotal: 0,
      incomeTotal: 0,
      count: 0,
    };
    buckets.set(id, {
      label,
      expenseTotal:
        prev.expenseTotal + (tx.type === "expense" ? tx.amount : 0),
      incomeTotal: prev.incomeTotal + (tx.type === "income" ? tx.amount : 0),
      count: prev.count + 1,
    });
  };

  for (const tx of transactions) {
    if (tx.type === "transfer" && dimension === "category") continue;

    if (dimension === "category") {
      const cat = resolveCategory(data.categories, tx.categoryId);
      add(cat.id, cat.label, tx);
    } else if (dimension === "account") {
      add(tx.accountId, accMap.get(tx.accountId) ?? "Account", tx);
    } else if (dimension === "label") {
      if (!tx.labelIds || tx.labelIds.length === 0) {
        add("_unlabeled", "Unlabeled", tx);
      } else {
        for (const id of tx.labelIds) {
          add(id, lblMap.get(id) ?? "Label", tx);
        }
      }
    } else if (dimension === "person") {
      if (!tx.personId) {
        add("_none", "No Person Linked", tx);
      } else {
        add(tx.personId, pplMap.get(tx.personId) ?? "Person", tx);
      }
    } else if (dimension === "place") {
      if (!tx.placeId) {
        add("_none", "No Place Linked", tx);
      } else {
        add(tx.placeId, plcMap.get(tx.placeId) ?? "Place", tx);
      }
    }
  }

  const rows = Array.from(buckets.entries()).map(([id, b]) => ({
    id,
    label: b.label,
    expenseTotal: Math.round(b.expenseTotal * 100) / 100,
    incomeTotal: Math.round(b.incomeTotal * 100) / 100,
    count: b.count,
  }));

  const grandExpense = rows.reduce((sum, r) => sum + r.expenseTotal, 0);

  return rows
    .map((r) => ({
      ...r,
      sharePercent:
        grandExpense > 0
          ? Math.round((r.expenseTotal / grandExpense) * 100)
          : 0,
    }))
    .sort((a, b) => b.expenseTotal - a.expenseTotal || b.incomeTotal - a.incomeTotal);
}

// --------------------------------------------------------------------------
// Advanced Search
// --------------------------------------------------------------------------
export interface AdvancedSearchQuery {
  keyword: string;
  dateFrom: string;
  dateTo: string;
  type: TransactionType | "all";
  accountId: string;
  categoryId: string;
  labelId: string;
  personId: string;
  placeId: string;
  sortBy: "date-desc" | "date-asc" | "amount-desc" | "amount-asc";
}

export const DEFAULT_ADVANCED_SEARCH: AdvancedSearchQuery = {
  keyword: "",
  dateFrom: "",
  dateTo: "",
  type: "all",
  accountId: "all",
  categoryId: "all",
  labelId: "all",
  personId: "all",
  placeId: "all",
  sortBy: "date-desc",
};

export function runAdvancedSearch(
  data: FinanceProfileData,
  query: AdvancedSearchQuery
): {
  results: Transaction[];
  incomeTotal: number;
  expenseTotal: number;
  transferTotal: number;
} {
  const kw = query.keyword.trim().toLowerCase();

  const filtered = data.transactions.filter((tx) => {
    if (query.type !== "all" && tx.type !== query.type) return false;
    if (query.dateFrom && tx.date < query.dateFrom) return false;
    if (query.dateTo && tx.date > query.dateTo) return false;
    if (
      query.accountId !== "all" &&
      tx.accountId !== query.accountId &&
      tx.toAccountId !== query.accountId
    ) {
      return false;
    }
    if (query.categoryId !== "all" && tx.categoryId !== query.categoryId) {
      return false;
    }
    if (
      query.labelId !== "all" &&
      !(tx.labelIds ?? []).includes(query.labelId)
    ) {
      return false;
    }
    if (query.personId !== "all" && tx.personId !== query.personId) {
      return false;
    }
    if (query.placeId !== "all" && tx.placeId !== query.placeId) {
      return false;
    }
    if (kw) {
      const catLabel = resolveCategory(data.categories, tx.categoryId).label.toLowerCase();
      const matchesTitle = tx.title.toLowerCase().includes(kw);
      const matchesNotes = tx.notes?.toLowerCase().includes(kw) ?? false;
      if (!matchesTitle && !matchesNotes && !catLabel.includes(kw)) {
        return false;
      }
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    switch (query.sortBy) {
      case "date-asc":
        return a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);
      case "amount-desc":
        return b.amount - a.amount;
      case "amount-asc":
        return a.amount - b.amount;
      case "date-desc":
      default:
        return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
    }
  });

  let incomeTotal = 0;
  let expenseTotal = 0;
  let transferTotal = 0;
  for (const tx of sorted) {
    if (tx.type === "income") incomeTotal += tx.amount;
    else if (tx.type === "expense") expenseTotal += tx.amount;
    else transferTotal += tx.amount;
  }

  return {
    results: sorted,
    incomeTotal: Math.round(incomeTotal * 100) / 100,
    expenseTotal: Math.round(expenseTotal * 100) / 100,
    transferTotal: Math.round(transferTotal * 100) / 100,
  };
}

// --------------------------------------------------------------------------
// CSV & Printable PDF Export
// --------------------------------------------------------------------------
function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildTransactionsCsv(
  data: FinanceProfileData,
  transactions: Transaction[]
): string {
  const accMap = new Map(data.accounts.map((a) => [a.id, a.name]));
  const lblMap = new Map(data.labels.map((l) => [l.id, l.name]));
  const pplMap = new Map(data.people.map((p) => [p.id, p.name]));
  const plcMap = new Map(data.places.map((p) => [p.id, p.name]));

  const header = [
    "Date",
    "Type",
    "Title",
    "Amount",
    "Currency",
    "Account",
    "To Account",
    "Category",
    "Labels",
    "Person",
    "Place",
    "Notes",
  ];

  const rows = transactions.map((tx) => [
    tx.date,
    tx.type,
    tx.title,
    tx.amount.toFixed(2),
    data.preferences.currency,
    accMap.get(tx.accountId) ?? tx.accountId,
    tx.toAccountId ? accMap.get(tx.toAccountId) ?? tx.toAccountId : "",
    resolveCategory(data.categories, tx.categoryId).label,
    (tx.labelIds ?? []).map((id) => lblMap.get(id) ?? id).join("; "),
    tx.personId ? pplMap.get(tx.personId) ?? "" : "",
    tx.placeId ? plcMap.get(tx.placeId) ?? "" : "",
    tx.notes ?? "",
  ]);

  return [header, ...rows]
    .map((r) => r.map(csvEscape).join(","))
    .join("\r\n");
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Renders a self-contained printable report in a hidden iframe and triggers
 * the browser's Print / Save as PDF dialog without popup blocker issues.
 */
export function printFinanceReport(params: {
  profileName: string;
  currency: CurrencyCode;
  report: AnalyticsReport;
  categoryFlow: FlowBreakdownRow[];
  data: FinanceProfileData;
}): void {
  if (typeof document === "undefined") return;
  const { profileName, currency, report, categoryFlow, data } = params;
  const accMap = new Map(data.accounts.map((a) => [a.id, a.name]));

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Finance Report - ${escapeHtml(profileName)}</title>
  <style>
    body { font-family: Inter, system-ui, -apple-system, sans-serif; color: #101828; margin: 32px; font-size: 13px; }
    h1 { font-size: 22px; margin: 0 0 4px; }
    .sub { color: #475467; margin: 0 0 24px; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
    .card { border: 1px solid #eaecf0; border-radius: 8px; padding: 12px; }
    .label { color: #667085; font-size: 11px; margin-bottom: 4px; }
    .val { font-size: 18px; font-weight: 600; }
    h2 { font-size: 15px; margin: 24px 0 8px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { border-bottom: 1px solid #eaecf0; padding: 8px 6px; text-align: left; }
    th { font-size: 11px; color: #667085; text-transform: uppercase; }
    .right { text-align: right; }
    @media print { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>Personal Finance Report — ${escapeHtml(profileName)}</h1>
  <p class="sub">Period: ${escapeHtml(report.periodLabel)} · ${report.transactionCount} transaction(s)</p>
  <div class="grid">
    <div class="card"><div class="label">Total Income</div><div class="val">${escapeHtml(formatCurrency(report.totalIncome, currency))}</div></div>
    <div class="card"><div class="label">Total Expense</div><div class="val">${escapeHtml(formatCurrency(report.totalExpense, currency))}</div></div>
    <div class="card"><div class="label">Net Savings</div><div class="val">${escapeHtml(formatCurrency(report.netSavings, currency))}</div></div>
    <div class="card"><div class="label">Savings Rate</div><div class="val">${report.savingsRate}%</div></div>
  </div>
  <h2>Category Breakdown</h2>
  <table>
    <thead><tr><th>Category</th><th class="right">Count</th><th class="right">Share</th><th class="right">Expense</th></tr></thead>
    <tbody>
      ${categoryFlow
        .filter((r) => r.expenseTotal > 0)
        .map(
          (r) =>
            `<tr><td>${escapeHtml(r.label)}</td><td class="right">${r.count}</td><td class="right">${r.sharePercent}%</td><td class="right">${escapeHtml(formatCurrency(r.expenseTotal, currency))}</td></tr>`
        )
        .join("")}
    </tbody>
  </table>
  <h2>Transactions (${Math.min(report.matchingTransactions.length, 150)})</h2>
  <table>
    <thead><tr><th>Date</th><th>Title</th><th>Type</th><th>Account</th><th>Category</th><th class="right">Amount</th></tr></thead>
    <tbody>
      ${report.matchingTransactions
        .slice(0, 150)
        .map(
          (tx) =>
            `<tr><td>${escapeHtml(formatLocalDate(tx.date))}</td><td>${escapeHtml(tx.title)}</td><td>${escapeHtml(tx.type)}</td><td>${escapeHtml(accMap.get(tx.accountId) ?? "")}</td><td>${escapeHtml(resolveCategory(data.categories, tx.categoryId).label)}</td><td class="right">${escapeHtml(formatCurrency(tx.amount, currency))}</td></tr>`
        )
        .join("")}
    </tbody>
  </table>
</body>
</html>`;

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    window.setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      window.setTimeout(() => iframe.remove(), 1000);
    }, 150);
  } else {
    iframe.remove();
  }
}

// --------------------------------------------------------------------------
// Achievements & Streaks
// --------------------------------------------------------------------------
export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  progressText: string;
}

export function computeAchievements(
  data: FinanceProfileData,
  todayIso: string
): {
  currentStreak: number;
  longestStreak: number;
  unlockedCount: number;
  badges: AchievementBadge[];
} {
  const uniqueDates = Array.from(new Set(data.transactions.map((t) => t.date))).sort();

  let longestStreak = 0;
  let run = 0;
  for (let i = 0; i < uniqueDates.length; i += 1) {
    if (i === 0) {
      run = 1;
    } else {
      const prev = new Date(`${uniqueDates[i - 1]}T00:00:00`);
      const curr = new Date(`${uniqueDates[i]}T00:00:00`);
      const diff = Math.round((curr.getTime() - prev.getTime()) / 86400000);
      run = diff === 1 ? run + 1 : 1;
    }
    if (run > longestStreak) longestStreak = run;
  }

  let currentStreak = 0;
  if (todayIso && uniqueDates.length > 0) {
    const dateSet = new Set(uniqueDates);
    const cursor = new Date(`${todayIso}T00:00:00`);
    // Allow streak starting today or yesterday
    if (!dateSet.has(todayIso)) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (true) {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, "0");
      const d = String(cursor.getDate()).padStart(2, "0");
      const iso = `${y}-${m}-${d}`;
      if (!dateSet.has(iso)) break;
      currentStreak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
  }

  const hasReceipt = data.transactions.some((t) => Boolean(t.receiptImageDataUrl));
  const hasGoalCompleted = data.goals.some(
    (g) => g.targetAmount > 0 && g.savedAmount >= g.targetAmount
  );
  const hasSettledLoanOrBill =
    data.loans.some((l) => l.settled) ||
    data.splitBills.some((b) => b.participants.every((p) => p.settled));

  const badges: AchievementBadge[] = [
    {
      id: "first-tx",
      title: "First Entry",
      description: "Log your very first transaction.",
      unlocked: data.transactions.length >= 1,
      progressText: `${Math.min(1, data.transactions.length)}/1 transaction`,
    },
    {
      id: "tx-25",
      title: "Consistent Tracker",
      description: "Record at least 25 transactions.",
      unlocked: data.transactions.length >= 25,
      progressText: `${Math.min(25, data.transactions.length)}/25 transactions`,
    },
    {
      id: "streak-3",
      title: "3-Day Logging Streak",
      description: "Log activity on 3 consecutive days.",
      unlocked: longestStreak >= 3,
      progressText: `Best: ${longestStreak}/3 days`,
    },
    {
      id: "multi-account",
      title: "Portfolio Organizer",
      description: "Configure 3 or more financial accounts.",
      unlocked: data.accounts.length >= 3,
      progressText: `${Math.min(3, data.accounts.length)}/3 accounts`,
    },
    {
      id: "asset-builder",
      title: "Wealth Builder",
      description: "Track at least one non-cash asset.",
      unlocked: data.assets.length >= 1,
      progressText: `${Math.min(1, data.assets.length)}/1 asset`,
    },
    {
      id: "budget-planner",
      title: "Budget Strategist",
      description: "Create a category budget to control spending.",
      unlocked: data.budgets.length >= 1,
      progressText: `${Math.min(1, data.budgets.length)}/1 budget`,
    },
    {
      id: "goal-achiever",
      title: "Goal Achiever",
      description: "Reach 100% of a savings goal target.",
      unlocked: hasGoalCompleted,
      progressText: hasGoalCompleted ? "Completed!" : `${data.goals.length} active goal(s)`,
    },
    {
      id: "receipt-keeper",
      title: "Receipt Keeper",
      description: "Attach a local receipt image to a transaction.",
      unlocked: hasReceipt,
      progressText: hasReceipt ? "Attached!" : "0/1 receipt",
    },
    {
      id: "clean-ledger",
      title: "Settled Up",
      description: "Settle a loan or shared split bill completely.",
      unlocked: hasSettledLoanOrBill,
      progressText: hasSettledLoanOrBill ? "Settled!" : "0/1 settled",
    },
  ];

  return {
    currentStreak,
    longestStreak,
    unlockedCount: badges.filter((b) => b.unlocked).length,
    badges,
  };
}

// --------------------------------------------------------------------------
// Guided CSV Import Parser & Mapper
// --------------------------------------------------------------------------
export function buildCsvImportTemplate(): string {
  return [
    "date,type,title,amount,account,category,notes",
    "2026-11-20,expense,Whole Foods Market,84.50,Primary Bank,Food & Dining,Weekly groceries",
    "2026-11-21,income,Monthly Salary,4200.00,Primary Bank,Salary & Payroll,November payroll",
  ].join("\r\n");
}

export function parseCsvText(raw: string): {
  headers: string[];
  rows: string[][];
} {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  const normalized = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i];
    if (inQuotes) {
      if (ch === '"' && normalized[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) {
        rows.push(row);
      }
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) {
    rows.push(row);
  }

  if (rows.length === 0) return { headers: [], rows: [] };
  return {
    headers: rows[0],
    rows: rows.slice(1),
  };
}

export interface CsvColumnMapping {
  date: number;
  title: number;
  amount: number;
  type: number; // -1 = default expense
  account: number; // -1 = default account
  category: number; // -1 = default category
  notes: number; // -1 = none
}

export function suggestCsvMapping(headers: string[]): CsvColumnMapping {
  const find = (patterns: RegExp[]) =>
    headers.findIndex((h) => patterns.some((p) => p.test(h.toLowerCase())));

  return {
    date: Math.max(0, find([/date/, /time/, /day/])),
    title: Math.max(
      0,
      find([/title/, /desc/, /merchant/, /name/, /memo/, /payee/])
    ),
    amount: Math.max(0, find([/amount/, /value/, /total/, /price/, /sum/])),
    type: find([/^type$/, /kind/, /direction/]),
    account: find([/account/, /wallet/, /card/, /bank/]),
    category: find([/category/, /group/, /tag/]),
    notes: find([/note/, /comment/, /memo/]),
  };
}

export interface CsvPreviewRow {
  rowIndex: number;
  valid: boolean;
  error?: string;
  input?: TransactionInput;
}

export function previewCsvImportRows(
  rows: string[][],
  mapping: CsvColumnMapping,
  data: FinanceProfileData
): CsvPreviewRow[] {
  const defaultAccountId =
    data.preferences.defaultAccountId || data.accounts[0]?.id || "";
  const accountByName = new Map(
    data.accounts.map((a) => [a.name.toLowerCase(), a.id])
  );
  const categoryByName = new Map(
    data.categories.map((c) => [c.label.toLowerCase(), c.id])
  );

  return rows.map((cols, idx) => {
    const rawDate = cols[mapping.date] ?? "";
    const rawTitle = cols[mapping.title] ?? "";
    const rawAmount = (cols[mapping.amount] ?? "").replace(/[$,₹€£\s]/g, "");
    const rawType = mapping.type >= 0 ? (cols[mapping.type] ?? "").toLowerCase() : "expense";
    const rawAccount = mapping.account >= 0 ? (cols[mapping.account] ?? "").toLowerCase() : "";
    const rawCategory = mapping.category >= 0 ? (cols[mapping.category] ?? "").toLowerCase() : "";
    const rawNotes = mapping.notes >= 0 ? cols[mapping.notes] : undefined;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
      return {
        rowIndex: idx + 1,
        valid: false,
        error: `Invalid date "${rawDate}" (expected YYYY-MM-DD)`,
      };
    }
    if (!rawTitle.trim()) {
      return {
        rowIndex: idx + 1,
        valid: false,
        error: "Missing title",
      };
    }
    const parsedAmount = Number(rawAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return {
        rowIndex: idx + 1,
        valid: false,
        error: `Invalid amount "${cols[mapping.amount] ?? ""}"`,
      };
    }

    const type: TransactionType =
      rawType === "income"
        ? "income"
        : rawType === "transfer"
          ? "transfer"
          : "expense";

    const accountId = accountByName.get(rawAccount) ?? defaultAccountId;
    const categoryId =
      categoryByName.get(rawCategory) ??
      (type === "income" ? "other-income" : "other");

    return {
      rowIndex: idx + 1,
      valid: true,
      input: {
        type,
        title: rawTitle.trim(),
        amount: Math.round(parsedAmount * 100) / 100,
        date: rawDate,
        accountId,
        categoryId,
        notes: rawNotes?.trim() || undefined,
      },
    };
  });
}

// --------------------------------------------------------------------------
// PIN Hashing Helper (Web Crypto SHA-256 with deterministic fallback)
// --------------------------------------------------------------------------
export async function hashPinCode(pin: string): Promise<string> {
  const salted = `utility-hub-pin:${pin}`;
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const encoded = new TextEncoder().encode(salted);
    const digest = await crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  let hash = 0;
  for (let i = 0; i < salted.length; i += 1) {
    hash = (hash * 31 + salted.charCodeAt(i)) | 0;
  }
  return `fallback-${Math.abs(hash)}`;
}
