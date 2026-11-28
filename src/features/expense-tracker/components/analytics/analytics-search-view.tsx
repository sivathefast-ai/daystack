"use client";

import {
  Award,
  BarChart3,
  CheckCircle2,
  Download,
  Filter,
  Flame,
  Lock,
  Printer,
  RotateCcw,
  Search,
  SlidersHorizontal,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  Badge,
  Button,
  EmptyState,
  Input,
  MetricCard,
  Select,
  Tabs,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatLocalDate } from "@/lib/format";
import {
  updateProfilePreferences,
  useTodayIsoDate,
} from "../../storage/store";
import type {
  FinanceProfileData,
  Transaction,
  TransactionType,
} from "../../types/finance";
import { formatMoney, resolveCategory } from "../../utils/finance";
import {
  buildTransactionsCsv,
  computeAchievements,
  computeAnalyticsReport,
  computeSpendingFlowByDimension,
  DEFAULT_ADVANCED_SEARCH,
  printFinanceReport,
  runAdvancedSearch,
  type AdvancedSearchQuery,
  type AnalyticsPeriodPreset,
  type SpendingFlowDimension,
} from "../../utils/phase4";
import { FinanceIcon } from "../icons";

type AnalyticsTab = "reports" | "search" | "achievements";

interface AnalyticsSearchViewProps {
  data: FinanceProfileData;
  profileName: string;
  onEditTransaction: (tx: Transaction) => void;
}

const FLOW_DIMENSIONS: Array<{ id: SpendingFlowDimension; label: string }> = [
  { id: "category", label: "Category" },
  { id: "account", label: "Account" },
  { id: "label", label: "Label" },
  { id: "person", label: "Person" },
  { id: "place", label: "Place" },
];

export function AnalyticsSearchView({
  data,
  profileName,
  onEditTransaction,
}: AnalyticsSearchViewProps) {
  const { currency, privacyMode, excludedReportCategoryIds } = data.preferences;
  const todayIso = useTodayIsoDate();

  const [tab, setTab] = useState<AnalyticsTab>("reports");

  // Analytics Filters
  const [preset, setPreset] = useState<AnalyticsPeriodPreset>("this-month");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [flowDimension, setFlowDimension] =
    useState<SpendingFlowDimension>("category");
  const [showExclusionBar, setShowExclusionBar] = useState(false);

  // Advanced Search State
  const [searchQuery, setSearchQuery] = useState<AdvancedSearchQuery>(
    DEFAULT_ADVANCED_SEARCH
  );

  const report = useMemo(
    () =>
      computeAnalyticsReport(data, todayIso, {
        preset,
        customStart,
        customEnd,
        excludedCategoryIds: excludedReportCategoryIds,
      }),
    [data, todayIso, preset, customStart, customEnd, excludedReportCategoryIds]
  );

  const flowRows = useMemo(
    () =>
      computeSpendingFlowByDimension(
        data,
        report.matchingTransactions,
        flowDimension
      ),
    [data, report.matchingTransactions, flowDimension]
  );

  const categoryFlowForPdf = useMemo(
    () =>
      computeSpendingFlowByDimension(
        data,
        report.matchingTransactions,
        "category"
      ),
    [data, report.matchingTransactions]
  );

  const searchOutput = useMemo(
    () => runAdvancedSearch(data, searchQuery),
    [data, searchQuery]
  );

  const achievements = useMemo(
    () => computeAchievements(data, todayIso),
    [data, todayIso]
  );

  const accountMap = useMemo(
    () => Object.fromEntries(data.accounts.map((a) => [a.id, a])),
    [data.accounts]
  );

  const maxTrendValue = useMemo(
    () =>
      report.monthlyTrend.reduce(
        (max, point) => Math.max(max, point.income, point.expense),
        0
      ),
    [report.monthlyTrend]
  );

  const toggleExcludedCategory = (categoryId: string) => {
    const exists = excludedReportCategoryIds.includes(categoryId);
    const next = exists
      ? excludedReportCategoryIds.filter((id) => id !== categoryId)
      : [...excludedReportCategoryIds, categoryId];
    updateProfilePreferences({ excludedReportCategoryIds: next });
  };

  const downloadCsv = (transactions: Transaction[], filename: string) => {
    if (transactions.length === 0) return;
    const csv = buildTransactionsCsv(data, transactions);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-[var(--spacing-3xl)]">
      <Tabs
        value={tab}
        onChange={setTab}
        ariaLabel="Analytics, Search, and Achievements"
        items={[
          {
            id: "reports",
            label: "Analytics & Reports",
            icon: <BarChart3 className="h-4 w-4" aria-hidden="true" />,
          },
          {
            id: "search",
            label: "Advanced Search",
            icon: <Search className="h-4 w-4" aria-hidden="true" />,
            badge: searchOutput.results.length,
          },
          {
            id: "achievements",
            label: "Achievements",
            icon: <Trophy className="h-4 w-4" aria-hidden="true" />,
            badge: `${achievements.unlockedCount}/${achievements.badges.length}`,
          },
        ]}
      />

      {tab === "reports" && (
        <div className="flex flex-col gap-[var(--spacing-3xl)]">
          {/* Report Controls & Export Actions */}
          <div className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)]">
            <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-lg)]">
              <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
                <Select
                  aria-label="Report period"
                  value={preset}
                  onChange={(e) =>
                    setPreset(e.target.value as AnalyticsPeriodPreset)
                  }
                >
                  <option value="this-week">This Week</option>
                  <option value="this-month">This Month</option>
                  <option value="this-year">This Year</option>
                  <option value="all-time">All Time</option>
                  <option value="custom">Custom Range</option>
                </Select>

                {preset === "custom" && (
                  <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
                    <Input
                      aria-label="Custom start date"
                      type="date"
                      value={customStart}
                      onChange={(e) => setCustomStart(e.target.value)}
                    />
                    <Input
                      aria-label="Custom end date"
                      type="date"
                      value={customEnd}
                      onChange={(e) => setCustomEnd(e.target.value)}
                    />
                  </div>
                )}

                <Button
                  size="md"
                  hierarchy={
                    excludedReportCategoryIds.length > 0
                      ? "secondary-color"
                      : "secondary-gray"
                  }
                  onClick={() => setShowExclusionBar((prev) => !prev)}
                  iconLeading={<SlidersHorizontal className="h-4 w-4" aria-hidden="true" />}
                >
                  Exclude Categories
                  {excludedReportCategoryIds.length > 0
                    ? ` (${excludedReportCategoryIds.length})`
                    : ""}
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
                <Button
                  size="md"
                  hierarchy="secondary-gray"
                  disabled={report.matchingTransactions.length === 0}
                  onClick={() =>
                    downloadCsv(
                      report.matchingTransactions,
                      `report-${preset}.csv`
                    )
                  }
                  iconLeading={<Download className="h-4 w-4" aria-hidden="true" />}
                >
                  Export CSV
                </Button>
                <Button
                  size="md"
                  hierarchy="primary"
                  onClick={() =>
                    printFinanceReport({
                      profileName,
                      currency,
                      report,
                      categoryFlow: categoryFlowForPdf,
                      data,
                    })
                  }
                  iconLeading={<Printer className="h-4 w-4" aria-hidden="true" />}
                >
                  Print / Save PDF
                </Button>
              </div>
            </div>

            {showExclusionBar && (
              <div className="flex flex-col gap-[var(--spacing-md)] border-t border-[var(--border-secondary)] pt-[var(--spacing-lg)]">
                <div className="flex items-center justify-between">
                  <span className="type-text-xs-semibold text-[var(--text-secondary)]">
                    Click categories to exclude from analytics &amp; reports:
                  </span>
                  {excludedReportCategoryIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateProfilePreferences({ excludedReportCategoryIds: [] })
                      }
                      className="type-text-xs-medium text-[var(--text-brand-secondary)] hover:underline cursor-pointer"
                    >
                      Include all
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-[var(--spacing-xs)]">
                  {data.categories.map((cat) => {
                    const isExcluded = excludedReportCategoryIds.includes(cat.id);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => toggleExcludedCategory(cat.id)}
                        className={cn(
                          "rounded-[var(--radius-full)] border px-[var(--spacing-xs)] py-[1px] transition-all cursor-pointer",
                          isExcluded
                            ? "border-[var(--border-error)] opacity-45 line-through"
                            : "border-transparent"
                        )}
                      >
                        <Badge
                          size="sm"
                          color={cat.badgeColor}
                          iconLeading={<FinanceIcon name={cat.icon} className="h-3 w-3" />}
                        >
                          {cat.label}
                        </Badge>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Summary KPIs */}
          <div className="grid gap-[var(--spacing-2xl)] sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Total Income"
              value={formatMoney(report.totalIncome, currency, privacyMode)}
              supportingText={report.periodLabel}
            />
            <MetricCard
              label="Total Expense"
              value={formatMoney(report.totalExpense, currency, privacyMode)}
              supportingText={`${report.transactionCount} included transaction(s)`}
            />
            <MetricCard
              label="Net Cashflow"
              value={`${report.netSavings >= 0 ? "+" : ""}${formatMoney(report.netSavings, currency, privacyMode)}`}
              supportingText="Income minus Expense"
            />
            <MetricCard
              label="Savings Rate"
              value={privacyMode ? "••%" : `${report.savingsRate}%`}
              supportingText="Of period income retained"
            />
          </div>

          {/* Trend Chart & Spending Flow Breakdown */}
          <div className="grid gap-[var(--spacing-2xl)] lg:grid-cols-12">
            <section className="flex flex-col justify-between gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)] lg:col-span-5">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="type-text-md-semibold text-[var(--text-primary)]">
                    Income vs. Expense Trend
                  </h2>
                  <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                    Monthly totals for {report.periodLabel}.
                  </p>
                </div>
                <TrendingUp className="h-5 w-5 text-[var(--fg-quarterary)]" aria-hidden="true" />
              </div>

              {report.monthlyTrend.length === 0 ? (
                <p className="py-[var(--spacing-4xl)] text-center type-text-sm-regular text-[var(--text-tertiary)]">
                  No trend data in the selected range.
                </p>
              ) : (
                <div className="flex h-52 items-end gap-[var(--spacing-md)] border-b border-[var(--border-secondary)] pt-[var(--spacing-xl)] pb-[var(--spacing-md)]">
                  {report.monthlyTrend.map((point) => {
                    const incH =
                      maxTrendValue > 0
                        ? Math.max(
                            point.income > 0 ? 8 : 2,
                            Math.round((point.income / maxTrendValue) * 100)
                          )
                        : 2;
                    const expH =
                      maxTrendValue > 0
                        ? Math.max(
                            point.expense > 0 ? 8 : 2,
                            Math.round((point.expense / maxTrendValue) * 100)
                          )
                        : 2;
                    return (
                      <div
                        key={point.monthKey}
                        className="flex h-full flex-1 flex-col items-center justify-end gap-[var(--spacing-xs)]"
                      >
                        <div className="flex h-full w-full items-end justify-center gap-1">
                          <div
                            title={`Income: ${formatMoney(point.income, currency, privacyMode)}`}
                            className="w-3 rounded-t-[var(--radius-xs)] bg-[var(--bg-success-solid)]"
                            style={{ height: `${incH}%` }}
                          />
                          <div
                            title={`Expense: ${formatMoney(point.expense, currency, privacyMode)}`}
                            className="w-3 rounded-t-[var(--radius-xs)] bg-[var(--bg-brand-solid)]"
                            style={{ height: `${expH}%` }}
                          />
                        </div>
                        <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                          {point.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center gap-[var(--spacing-xl)]">
                <span className="inline-flex items-center gap-[var(--spacing-xs)] type-text-xs-medium text-[var(--text-secondary)]">
                  <span className="h-2.5 w-2.5 rounded-[var(--radius-full)] bg-[var(--bg-success-solid)]" />
                  Income
                </span>
                <span className="inline-flex items-center gap-[var(--spacing-xs)] type-text-xs-medium text-[var(--text-secondary)]">
                  <span className="h-2.5 w-2.5 rounded-[var(--radius-full)] bg-[var(--bg-brand-solid)]" />
                  Expense
                </span>
              </div>
            </section>

            {/* Spending Flow by Dimension */}
            <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)] lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)]">
                <div>
                  <h2 className="type-text-md-semibold text-[var(--text-primary)]">
                    Spending Flow &amp; Breakdown
                  </h2>
                  <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                    Group cashflow by Category, Account, Label, Person, or Place.
                  </p>
                </div>

                <div className="inline-flex flex-wrap rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-xxs)]">
                  {FLOW_DIMENSIONS.map((dim) => (
                    <button
                      key={dim.id}
                      type="button"
                      onClick={() => setFlowDimension(dim.id)}
                      className={cn(
                        "rounded-[var(--radius-sm)] px-[var(--spacing-md)] py-[var(--spacing-xxs)] type-text-xs-semibold cursor-pointer",
                        flowDimension === dim.id
                          ? "bg-[var(--bg-primary)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
                          : "text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]"
                      )}
                    >
                      {dim.label}
                    </button>
                  ))}
                </div>
              </div>

              {flowRows.length === 0 ? (
                <p className="py-[var(--spacing-4xl)] text-center type-text-sm-regular text-[var(--text-tertiary)]">
                  No transactions match the current report filters.
                </p>
              ) : (
                <div className="flex flex-col gap-[var(--spacing-md)]">
                  {flowRows.map((row) => (
                    <div
                      key={row.id}
                      className="flex flex-col gap-[var(--spacing-xs)] rounded-[var(--radius-md)] border border-[var(--border-secondary)] p-[var(--spacing-lg)]"
                    >
                      <div className="flex items-center justify-between gap-[var(--spacing-md)]">
                        <div className="flex items-center gap-[var(--spacing-md)]">
                          <span className="type-text-sm-semibold text-[var(--text-primary)]">
                            {row.label}
                          </span>
                          <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                            {row.count} tx
                          </span>
                        </div>
                        <div className="flex items-baseline gap-[var(--spacing-md)] tabular-nums">
                          {row.incomeTotal > 0 && (
                            <span className="type-text-xs-medium text-[var(--text-success-primary)]">
                              +{formatMoney(row.incomeTotal, currency, privacyMode)}
                            </span>
                          )}
                          <span className="type-text-sm-semibold text-[var(--text-primary)]">
                            {formatMoney(row.expenseTotal, currency, privacyMode)}
                          </span>
                          <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                            {row.sharePercent}%
                          </span>
                        </div>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-[var(--radius-full)] bg-[var(--bg-tertiary)]">
                        <div
                          className="h-full rounded-[var(--radius-full)] bg-[var(--bg-brand-solid)]"
                          style={{
                            width: `${row.expenseTotal > 0 ? Math.max(2, row.sharePercent) : 0}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {tab === "search" && (
        <div className="flex flex-col gap-[var(--spacing-3xl)]">
          {/* Multi-criteria Filter Panel */}
          <div className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]">
            <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-lg)]">
              <div className="flex items-center gap-[var(--spacing-md)]">
                <Filter className="h-5 w-5 text-[var(--fg-brand-primary)]" aria-hidden="true" />
                <div>
                  <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
                    Advanced Transaction Search
                  </h2>
                  <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                    Filter across dates, accounts, categories, labels, people, and places.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-[var(--spacing-md)]">
                <Button
                  size="md"
                  hierarchy="secondary-gray"
                  onClick={() => setSearchQuery(DEFAULT_ADVANCED_SEARCH)}
                  iconLeading={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
                >
                  Reset All
                </Button>
                <Button
                  size="md"
                  hierarchy="primary"
                  disabled={searchOutput.results.length === 0}
                  onClick={() =>
                    downloadCsv(
                      searchOutput.results,
                      "advanced-search-results.csv"
                    )
                  }
                  iconLeading={<Download className="h-4 w-4" aria-hidden="true" />}
                >
                  Export Results CSV
                </Button>
              </div>
            </div>

            <div className="grid gap-[var(--spacing-lg)] sm:grid-cols-2 lg:grid-cols-4">
              <Input
                label="Keyword"
                placeholder="Title, notes, category..."
                value={searchQuery.keyword}
                onChange={(e) =>
                  setSearchQuery((q) => ({ ...q, keyword: e.target.value }))
                }
                iconLeading={<Search className="h-4 w-4" aria-hidden="true" />}
              />
              <Input
                label="From Date"
                type="date"
                value={searchQuery.dateFrom}
                onChange={(e) =>
                  setSearchQuery((q) => ({ ...q, dateFrom: e.target.value }))
                }
              />
              <Input
                label="To Date"
                type="date"
                value={searchQuery.dateTo}
                onChange={(e) =>
                  setSearchQuery((q) => ({ ...q, dateTo: e.target.value }))
                }
              />
              <Select
                label="Type"
                value={searchQuery.type}
                onChange={(e) =>
                  setSearchQuery((q) => ({
                    ...q,
                    type: e.target.value as TransactionType | "all",
                  }))
                }
              >
                <option value="all">All types</option>
                <option value="expense">Expense</option>
                <option value="income">Income</option>
                <option value="transfer">Transfer</option>
              </Select>

              <Select
                label="Account"
                value={searchQuery.accountId}
                onChange={(e) =>
                  setSearchQuery((q) => ({ ...q, accountId: e.target.value }))
                }
              >
                <option value="all">All accounts</option>
                {data.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>

              <Select
                label="Category"
                value={searchQuery.categoryId}
                onChange={(e) =>
                  setSearchQuery((q) => ({ ...q, categoryId: e.target.value }))
                }
              >
                <option value="all">All categories</option>
                {data.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </Select>

              <Select
                label="Label"
                value={searchQuery.labelId}
                onChange={(e) =>
                  setSearchQuery((q) => ({ ...q, labelId: e.target.value }))
                }
              >
                <option value="all">All labels</option>
                {data.labels.map((l) => (
                  <option key={l.id} value={l.id}>
                    #{l.name}
                  </option>
                ))}
              </Select>

              <Select
                label="Person"
                value={searchQuery.personId}
                onChange={(e) =>
                  setSearchQuery((q) => ({ ...q, personId: e.target.value }))
                }
              >
                <option value="all">All people</option>
                {data.people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>

              <Select
                label="Place"
                value={searchQuery.placeId}
                onChange={(e) =>
                  setSearchQuery((q) => ({ ...q, placeId: e.target.value }))
                }
              >
                <option value="all">All places</option>
                {data.places.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>

              <Select
                label="Sort By"
                value={searchQuery.sortBy}
                onChange={(e) =>
                  setSearchQuery((q) => ({
                    ...q,
                    sortBy: e.target.value as AdvancedSearchQuery["sortBy"],
                  }))
                }
              >
                <option value="date-desc">Newest first</option>
                <option value="date-asc">Oldest first</option>
                <option value="amount-desc">Highest amount</option>
                <option value="amount-asc">Lowest amount</option>
              </Select>
            </div>
          </div>

          {/* Filtered Summary Totals */}
          <div className="grid gap-[var(--spacing-2xl)] sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Matching Transactions"
              value={String(searchOutput.results.length)}
              supportingText={`Out of ${data.transactions.length} total`}
            />
            <MetricCard
              label="Filtered Income"
              value={formatMoney(searchOutput.incomeTotal, currency, privacyMode)}
            />
            <MetricCard
              label="Filtered Expense"
              value={formatMoney(searchOutput.expenseTotal, currency, privacyMode)}
            />
            <MetricCard
              label="Filtered Net"
              value={formatMoney(
                searchOutput.incomeTotal - searchOutput.expenseTotal,
                currency,
                privacyMode
              )}
            />
          </div>

          {/* Search Results List */}
          {searchOutput.results.length === 0 ? (
            <EmptyState
              icon={<Search className="h-6 w-6" aria-hidden="true" />}
              title="No matching transactions"
              description="Adjust or reset your search filters to see results."
            />
          ) : (
            <div className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] shadow-[var(--shadow-xs)]">
              <div className="divide-y divide-[var(--border-secondary)]">
                {searchOutput.results.map((tx) => {
                  const cat = resolveCategory(data.categories, tx.categoryId);
                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      className="flex w-full items-center justify-between gap-[var(--spacing-lg)] px-[var(--spacing-2xl)] py-[var(--spacing-lg)] text-left transition-colors hover:bg-[var(--bg-primary_hover)] cursor-pointer"
                    >
                      <div className="flex min-w-0 items-center gap-[var(--spacing-lg)]">
                        <Badge
                          size="sm"
                          color={tx.type === "transfer" ? "blue-light" : cat.badgeColor}
                          iconLeading={<FinanceIcon name={cat.icon} className="h-3 w-3" />}
                        >
                          {tx.type === "transfer" ? "Transfer" : cat.label}
                        </Badge>
                        <div className="min-w-0">
                          <p className="truncate type-text-sm-semibold text-[var(--text-primary)]">
                            {tx.title}
                          </p>
                          <p className="truncate type-text-xs-regular text-[var(--text-tertiary)]">
                            {formatLocalDate(tx.date)} ·{" "}
                            {accountMap[tx.accountId]?.name ?? "Account"}
                            {tx.notes ? ` · ${tx.notes}` : ""}
                          </p>
                        </div>
                      </div>
                      <span
                        className={
                          tx.type === "income"
                            ? "shrink-0 type-text-sm-semibold tabular-nums text-[var(--text-success-primary)]"
                            : "shrink-0 type-text-sm-semibold tabular-nums text-[var(--text-primary)]"
                        }
                      >
                        {tx.type === "income" ? "+" : tx.type === "expense" ? "-" : ""}
                        {formatMoney(tx.amount, currency, privacyMode)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "achievements" && (
        <div className="flex flex-col gap-[var(--spacing-3xl)]">
          <div className="grid gap-[var(--spacing-2xl)] sm:grid-cols-3">
            <MetricCard
              label="Current Logging Streak"
              value={`${achievements.currentStreak} day(s)`}
              supportingText="Consecutive active days"
              icon={<Flame className="h-5 w-5 text-[var(--fg-warning-primary)]" aria-hidden="true" />}
            />
            <MetricCard
              label="Longest Streak"
              value={`${achievements.longestStreak} day(s)`}
              supportingText="Personal best record"
              icon={<Trophy className="h-5 w-5 text-[var(--fg-brand-primary)]" aria-hidden="true" />}
            />
            <MetricCard
              label="Milestones Unlocked"
              value={`${achievements.unlockedCount} / ${achievements.badges.length}`}
              supportingText="Based on live profile activity"
              icon={<Award className="h-5 w-5 text-[var(--fg-success-primary)]" aria-hidden="true" />}
            />
          </div>

          <div className="grid gap-[var(--spacing-2xl)] sm:grid-cols-2 lg:grid-cols-3">
            {achievements.badges.map((badge) => (
              <div
                key={badge.id}
                className={cn(
                  "flex flex-col justify-between gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)]",
                  badge.unlocked
                    ? "border-[var(--border-brand)] bg-[var(--bg-primary)]"
                    : "border-[var(--border-secondary)] bg-[var(--bg-secondary)] opacity-75"
                )}
              >
                <div className="flex items-start justify-between gap-[var(--spacing-md)]">
                  <div className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-brand-primary_alt)] text-[var(--fg-brand-primary)]">
                    {badge.unlocked ? (
                      <CheckCircle2 className="h-5 w-5 text-[var(--fg-success-primary)]" aria-hidden="true" />
                    ) : (
                      <Lock className="h-4 w-4 text-[var(--fg-quinary)]" aria-hidden="true" />
                    )}
                  </div>
                  <Badge size="sm" color={badge.unlocked ? "success" : "gray"}>
                    {badge.unlocked ? "Unlocked" : "Locked"}
                  </Badge>
                </div>

                <div>
                  <h3 className="type-text-md-semibold text-[var(--text-primary)]">
                    {badge.title}
                  </h3>
                  <p className="mt-[var(--spacing-xxs)] type-text-sm-regular text-[var(--text-tertiary)]">
                    {badge.description}
                  </p>
                </div>

                <span className="type-text-xs-medium text-[var(--text-secondary)]">
                  {badge.progressText}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
