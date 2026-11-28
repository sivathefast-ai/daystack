"use client";

import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Landmark,
  Plus,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useMemo } from "react";
import { Badge, Button, EmptyState, MetricCard } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatLocalDate } from "@/lib/format";
import { loadSampleProfileData } from "../../storage/store";
import {
  ACCOUNT_KIND_META,
  type FinanceProfileData,
  type Transaction,
} from "../../types/finance";
import {
  formatMoney,
  groupTransactionsByDate,
  resolveCategory,
  type DashboardMetrics,
} from "../../utils/finance";
import { FinanceIcon } from "../icons";
import type { TrackerSection } from "../shell/tracker-shell";

interface OverviewViewProps {
  data: FinanceProfileData;
  metrics: DashboardMetrics;
  onQuickAdd: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onNavigate: (section: TrackerSection) => void;
}

export function OverviewView({
  data,
  metrics,
  onQuickAdd,
  onEditTransaction,
  onNavigate,
}: OverviewViewProps) {
  const {
    currency,
    monthlyBudget,
    budgetWarningThreshold,
    privacyMode,
    dashboardWidgets,
  } = data.preferences;

  const budgetPercent =
    monthlyBudget > 0
      ? Math.min(999, Math.round((metrics.monthExpense / monthlyBudget) * 100))
      : 0;
  const budgetBarTone =
    budgetPercent > 100
      ? "bg-[var(--bg-error-solid)]"
      : budgetPercent >= budgetWarningThreshold
        ? "bg-[var(--bg-warning-solid)]"
        : "bg-[var(--bg-brand-solid)]";

  const maxChartValue = useMemo(
    () =>
      metrics.monthlySeries.reduce(
        (max, point) => Math.max(max, point.income, point.expense),
        0
      ),
    [metrics.monthlySeries]
  );

  const recentGroups = useMemo(
    () => groupTransactionsByDate(data.transactions.slice(0, 12)).slice(0, 4),
    [data.transactions]
  );

  const accountMap = useMemo(
    () => Object.fromEntries(data.accounts.map((a) => [a.id, a])),
    [data.accounts]
  );

  return (
    <div className="flex flex-col gap-[var(--spacing-3xl)]">
      {/* Top Financial KPIs */}
      {dashboardWidgets.netWorth && (
        <div className="grid gap-[var(--spacing-2xl)] sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Net Worth"
            value={formatMoney(metrics.netWorth, currency, privacyMode)}
            supportingText={`Assets: ${formatMoney(metrics.totalAssets, currency, privacyMode)}${
              metrics.lentOutstanding > 0 || metrics.borrowedOutstanding > 0
                ? ` · Lent: +${formatMoney(metrics.lentOutstanding, currency, privacyMode)} · Debt: -${formatMoney(metrics.borrowedOutstanding, currency, privacyMode)}`
                : ""
            }`}
            icon={<Landmark className="h-5 w-5" aria-hidden="true" />}
          />

          <MetricCard
            label="Total Balance"
            value={formatMoney(metrics.totalAccountBalance, currency, privacyMode)}
            supportingText={`Across ${data.accounts.length} account(s)`}
            icon={<Wallet className="h-5 w-5" aria-hidden="true" />}
          />

          <MetricCard
            label="Monthly Income"
            value={formatMoney(metrics.monthIncome, currency, privacyMode)}
            supportingText={`Net cashflow: ${metrics.monthNetCashflow >= 0 ? "+" : ""}${formatMoney(metrics.monthNetCashflow, currency, privacyMode)}`}
            icon={
              <ArrowDownLeft
                className="h-5 w-5 text-[var(--fg-success-primary)]"
                aria-hidden="true"
              />
            }
          />

          <MetricCard
            label="Monthly Expense"
            value={formatMoney(metrics.monthExpense, currency, privacyMode)}
            supportingText={`Budget: ${formatMoney(monthlyBudget, currency, privacyMode)}`}
            icon={
              <ArrowUpRight
                className="h-5 w-5 text-[var(--fg-error-primary)]"
                aria-hidden="true"
              />
            }
            footer={
              <div className="flex flex-col gap-[var(--spacing-xs)]">
                <div className="h-2 w-full overflow-hidden rounded-[var(--radius-full)] bg-[var(--bg-tertiary)]">
                  <div
                    className={cn(
                      "h-full rounded-[var(--radius-full)] transition-all",
                      budgetBarTone
                    )}
                    style={{ width: `${Math.min(100, budgetPercent)}%` }}
                  />
                </div>
                <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                  {budgetPercent}% of monthly target
                </span>
              </div>
            }
          />
        </div>
      )}

      {/* Swipeable / Scrollable Account Cards */}
      {dashboardWidgets.accounts && (
        <section className="flex flex-col gap-[var(--spacing-xl)]">
          <div className="flex items-center justify-between gap-[var(--spacing-lg)]">
            <div>
              <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
                Accounts
              </h2>
              <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                Live balances across your banks, cash, cards, and wallets.
              </p>
            </div>
            <Button
              size="sm"
              hierarchy="secondary-gray"
              onClick={() => onNavigate("accounts")}
              iconTrailing={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Manage Accounts
            </Button>
          </div>

          <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {data.accounts.map((acc) => {
              const bal = metrics.accountBalances[acc.id] ?? acc.initialBalance;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => onNavigate("accounts")}
                  className="flex flex-col justify-between gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] text-left shadow-[var(--shadow-xs)] transition-shadow hover:shadow-[var(--shadow-md)] cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-[var(--spacing-md)]">
                    <div className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--featured-icon-modern-border)] bg-[var(--bg-secondary)] text-[var(--fg-brand-primary)]">
                      <FinanceIcon name={acc.icon} className="h-5 w-5" />
                    </div>
                    <Badge size="sm" color={acc.color}>
                      {ACCOUNT_KIND_META[acc.kind].label}
                    </Badge>
                  </div>
                  <div className="flex flex-col gap-[var(--spacing-xxs)]">
                    <span className="type-text-sm-medium text-[var(--text-tertiary)]">
                      {acc.name}
                    </span>
                    <span className="type-display-xs-semibold tabular-nums text-[var(--text-primary)]">
                      {formatMoney(bal, acc.currency, privacyMode)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Income vs Expense Trend + Recent Grouped Transactions */}
      {(dashboardWidgets.incomeVsExpense ||
        dashboardWidgets.recentTransactions) && (
        <div className="grid gap-[var(--spacing-2xl)] lg:grid-cols-12">
          {/* Monthly Income vs Expense Chart */}
          {dashboardWidgets.incomeVsExpense && (
            <section
              className={cn(
                "flex flex-col justify-between gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]",
                dashboardWidgets.recentTransactions
                  ? "lg:col-span-5"
                  : "lg:col-span-12"
              )}
            >
              <div className="flex items-start justify-between gap-[var(--spacing-lg)]">
                <div>
                  <h2 className="type-text-md-semibold text-[var(--text-primary)]">
                    Income vs. Expense
                  </h2>
                  <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                    Monthly cashflow comparison across recent months.
                  </p>
                </div>
                <TrendingUp
                  className="h-5 w-5 text-[var(--fg-quarterary)]"
                  aria-hidden="true"
                />
              </div>

              <div className="flex h-48 items-end gap-[var(--spacing-xl)] border-b border-[var(--border-secondary)] pt-[var(--spacing-xl)] pb-[var(--spacing-md)]">
                {metrics.monthlySeries.map((point) => {
                  const incHeight =
                    maxChartValue > 0
                      ? Math.max(
                          point.income > 0 ? 10 : 3,
                          Math.round((point.income / maxChartValue) * 100)
                        )
                      : 4;
                  const expHeight =
                    maxChartValue > 0
                      ? Math.max(
                          point.expense > 0 ? 10 : 3,
                          Math.round((point.expense / maxChartValue) * 100)
                        )
                      : 4;
                  return (
                    <div
                      key={point.monthKey}
                      className="flex h-full flex-1 flex-col items-center justify-end gap-[var(--spacing-md)]"
                    >
                      <div className="flex h-full w-full items-end justify-center gap-[var(--spacing-xs)]">
                        <div
                          title={`Income: ${formatMoney(point.income, currency, privacyMode)}`}
                          className="w-3.5 rounded-t-[var(--radius-xs)] bg-[var(--bg-success-solid)] transition-all"
                          style={{ height: `${incHeight}%` }}
                        />
                        <div
                          title={`Expense: ${formatMoney(point.expense, currency, privacyMode)}`}
                          className="w-3.5 rounded-t-[var(--radius-xs)] bg-[var(--bg-brand-solid)] transition-all"
                          style={{ height: `${expHeight}%` }}
                        />
                      </div>
                      <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                        {point.label}
                      </span>
                    </div>
                  );
                })}
              </div>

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
          )}

          {/* Recent Transactions Grouped by Date */}
          {dashboardWidgets.recentTransactions && (
            <section
              className={cn(
                "flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]",
                dashboardWidgets.incomeVsExpense
                  ? "lg:col-span-7"
                  : "lg:col-span-12"
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-lg)]">
                <div>
                  <h2 className="type-text-md-semibold text-[var(--text-primary)]">
                    Recent Transactions
                  </h2>
                  <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                    Grouped by date. Click any row to edit details.
                  </p>
                </div>
                <div className="flex items-center gap-[var(--spacing-md)]">
                  <Button
                    size="sm"
                    hierarchy="secondary-gray"
                    onClick={onQuickAdd}
                    iconLeading={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                  >
                    Quick Add
                  </Button>
                  <Button
                    size="sm"
                    hierarchy="tertiary-color"
                    onClick={() => onNavigate("transactions")}
                  >
                    View All
                  </Button>
                </div>
              </div>

              {recentGroups.length === 0 ? (
                <EmptyState
                  icon={<Wallet className="h-6 w-6" aria-hidden="true" />}
                  title="Ready to track your finances"
                  description="Log your first expense, income, or transfer — or load sample accounts, assets, and transactions."
                  className="py-[var(--spacing-4xl)]"
                  actions={
                    <>
                      <Button
                        size="md"
                        hierarchy="secondary-gray"
                        onClick={loadSampleProfileData}
                        iconLeading={<Sparkles className="h-4 w-4" aria-hidden="true" />}
                      >
                        Load Sample Data
                      </Button>
                      <Button
                        size="md"
                        hierarchy="primary"
                        onClick={onQuickAdd}
                        iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
                      >
                        Add Transaction
                      </Button>
                    </>
                  }
                />
              ) : (
                <div className="flex flex-col gap-[var(--spacing-lg)]">
                  {recentGroups.map((group) => (
                    <div
                      key={group.date}
                      className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-secondary)]"
                    >
                      <div className="flex items-center justify-between bg-[var(--bg-secondary)] px-[var(--spacing-lg)] py-[var(--spacing-xs)]">
                        <span className="type-text-xs-semibold text-[var(--text-secondary)]">
                          {formatLocalDate(group.date)}
                        </span>
                        <span className="type-text-xs-medium tabular-nums text-[var(--text-tertiary)]">
                          {group.netTotal >= 0 ? "+" : ""}
                          {formatMoney(group.netTotal, currency, privacyMode)}
                        </span>
                      </div>
                      <div className="divide-y divide-[var(--border-secondary)]">
                        {group.items.map((tx) => {
                          const cat = resolveCategory(data.categories, tx.categoryId);
                          const fromAcc = accountMap[tx.accountId];
                          return (
                            <button
                              key={tx.id}
                              type="button"
                              onClick={() => onEditTransaction(tx)}
                              className="flex w-full items-center justify-between gap-[var(--spacing-md)] px-[var(--spacing-lg)] py-[var(--spacing-md)] text-left transition-colors hover:bg-[var(--bg-primary_hover)] cursor-pointer"
                            >
                              <div className="flex min-w-0 items-center gap-[var(--spacing-md)]">
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--bg-secondary)] text-[var(--fg-secondary)]">
                                  {tx.type === "transfer" ? (
                                    <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                                  ) : (
                                    <FinanceIcon name={cat.icon} className="h-3.5 w-3.5" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate type-text-sm-medium text-[var(--text-primary)]">
                                    {tx.title}
                                  </p>
                                  <p className="truncate type-text-xs-regular text-[var(--text-tertiary)]">
                                    {tx.type === "transfer" ? "Transfer" : cat.label} ·{" "}
                                    {fromAcc?.name ?? "Account"}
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
                                {tx.type === "income"
                                  ? "+"
                                  : tx.type === "expense"
                                    ? "-"
                                    : ""}
                                {formatMoney(tx.amount, currency, privacyMode)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
