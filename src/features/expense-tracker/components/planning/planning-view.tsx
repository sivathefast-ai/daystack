"use client";

import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Handshake,
  Pencil,
  PiggyBank,
  Plus,
  RefreshCw,
  Target,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, EmptyState, MetricCard, Tabs } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatLocalDate } from "@/lib/format";
import {
  deleteBudgetItem,
  deleteSavingsGoal,
  useTodayIsoDate,
} from "../../storage/store";
import type {
  BudgetItem,
  FinanceProfileData,
  SavingsGoal,
} from "../../types/finance";
import { formatMoney, resolveCategory } from "../../utils/finance";
import {
  evaluateBudgetProgress,
  evaluateGoalProgress,
} from "../../utils/planning";
import { FinanceIcon } from "../icons";
import { BudgetModal } from "./budget-modal";
import { ContributeGoalModal, GoalModal } from "./goal-modal";
import { LoansSplitterView } from "./loans-splitter-view";
import { SubscriptionsView } from "./subscriptions-view";

type PlanningTab = "budgets" | "goals" | "subscriptions" | "loans";

interface PlanningViewProps {
  data: FinanceProfileData;
}

export function PlanningView({ data }: PlanningViewProps) {
  const { currency, privacyMode } = data.preferences;
  const todayIso = useTodayIsoDate();
  const [tab, setTab] = useState<PlanningTab>("budgets");

  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<BudgetItem | null>(null);

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [contributingGoal, setContributingGoal] = useState<SavingsGoal | null>(
    null
  );

  const budgetEvaluations = useMemo(() => {
    if (!todayIso) return [];
    return data.budgets.map((budget) =>
      evaluateBudgetProgress(
        budget,
        data.transactions,
        todayIso,
        data.preferences
      )
    );
  }, [data.budgets, data.transactions, todayIso, data.preferences]);

  const budgetTotals = useMemo(() => {
    let planned = 0;
    let effective = 0;
    let actual = 0;
    let alerts = 0;
    for (const item of budgetEvaluations) {
      planned += item.planned;
      effective += item.effectiveLimit;
      actual += item.actual;
      if (item.status !== "ok") alerts += 1;
    }
    return { planned, effective, actual, alerts };
  }, [budgetEvaluations]);

  const goalTotals = useMemo(() => {
    let target = 0;
    let saved = 0;
    for (const g of data.goals) {
      target += g.targetAmount;
      saved += g.savedAmount;
    }
    const percent = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
    return { target, saved, percent };
  }, [data.goals]);

  return (
    <div className="flex flex-col gap-[var(--spacing-3xl)]">
      <Tabs
        value={tab}
        onChange={setTab}
        ariaLabel="Planning & Tracking modules"
        items={[
          {
            id: "budgets",
            label: "Budgets",
            icon: <PiggyBank className="h-4 w-4" aria-hidden="true" />,
            badge: data.budgets.length,
          },
          {
            id: "goals",
            label: "Savings Goals",
            icon: <Target className="h-4 w-4" aria-hidden="true" />,
            badge: data.goals.length,
          },
          {
            id: "subscriptions",
            label: "Subscriptions",
            icon: <CalendarClock className="h-4 w-4" aria-hidden="true" />,
            badge: data.subscriptions.length,
          },
          {
            id: "loans",
            label: "Loans & Splitter",
            icon: <Handshake className="h-4 w-4" aria-hidden="true" />,
            badge: data.loans.length + data.splitBills.length,
          },
        ]}
      />

      {tab === "budgets" && (
        <div className="flex flex-col gap-[var(--spacing-3xl)]">
          <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-lg)]">
            <div>
              <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
                Budgets &amp; Rollover Tracking
              </h2>
              <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                Create daily, weekly, monthly, yearly, or custom budgets across one or more categories.
              </p>
            </div>
            <Button
              size="md"
              hierarchy="primary"
              onClick={() => {
                setEditingBudget(null);
                setBudgetModalOpen(true);
              }}
              iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
            >
              Create Budget
            </Button>
          </div>

          {budgetEvaluations.length > 0 && (
            <>
              <div className="grid gap-[var(--spacing-2xl)] sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard
                  label="Total Planned"
                  value={formatMoney(budgetTotals.planned, currency, privacyMode)}
                  supportingText={`${budgetEvaluations.length} active budget(s)`}
                />
                <MetricCard
                  label="Effective Limit (w/ Rollover)"
                  value={formatMoney(budgetTotals.effective, currency, privacyMode)}
                  supportingText="Includes carried surplus/deficit"
                />
                <MetricCard
                  label="Actual Spent"
                  value={formatMoney(budgetTotals.actual, currency, privacyMode)}
                  supportingText="Matched expenses in current period"
                />
                <MetricCard
                  label="Budget Alerts"
                  value={String(budgetTotals.alerts)}
                  supportingText={`Warning at ${data.preferences.budgetWarningThreshold}%+`}
                />
              </div>

              {budgetTotals.alerts > 0 && (
                <div
                  role="alert"
                  className="flex items-center gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border border-[var(--utility-warning-200)] bg-[var(--bg-warning-primary)] px-[var(--spacing-2xl)] py-[var(--spacing-lg)]"
                >
                  <AlertTriangle
                    className="h-5 w-5 shrink-0 text-[var(--fg-warning-primary)]"
                    aria-hidden="true"
                  />
                  <p className="type-text-sm-medium text-[var(--text-warning-primary)]">
                    {budgetTotals.alerts} budget(s) have reached or exceeded your spending alert threshold.
                  </p>
                </div>
              )}
            </>
          )}

          {budgetEvaluations.length === 0 ? (
            <EmptyState
              icon={<PiggyBank className="h-6 w-6" aria-hidden="true" />}
              title="No budgets configured yet"
              description="Create unlimited category budgets with daily, weekly, monthly, yearly, or custom ranges and optional rollover."
              actions={
                <Button
                  size="lg"
                  hierarchy="primary"
                  onClick={() => {
                    setEditingBudget(null);
                    setBudgetModalOpen(true);
                  }}
                  iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
                >
                  Create First Budget
                </Button>
              }
            />
          ) : (
            <div className="grid gap-[var(--spacing-2xl)] md:grid-cols-2">
              {budgetEvaluations.map((ev) => {
                const barTone =
                  ev.status === "exceeded"
                    ? "bg-[var(--bg-error-solid)]"
                    : ev.status === "warning"
                      ? "bg-[var(--bg-warning-solid)]"
                      : "bg-[var(--bg-brand-solid)]";

                return (
                  <div
                    key={ev.budget.id}
                    className="flex flex-col justify-between gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]"
                  >
                    <div className="flex flex-col gap-[var(--spacing-lg)]">
                      <div className="flex items-start justify-between gap-[var(--spacing-md)]">
                        <div className="flex flex-col gap-[var(--spacing-xs)]">
                          <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
                            <h3 className="type-text-md-semibold text-[var(--text-primary)]">
                              {ev.budget.name}
                            </h3>
                            <Badge size="sm" color="gray-blue">
                              {ev.budget.period}
                            </Badge>
                            {ev.budget.rolloverEnabled && (
                              <Badge
                                size="sm"
                                color={ev.rolloverDelta >= 0 ? "success" : "warning"}
                                iconLeading={
                                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                                }
                              >
                                Rollover {ev.rolloverDelta >= 0 ? "+" : ""}
                                {formatMoney(ev.rolloverDelta, currency, privacyMode)}
                              </Badge>
                            )}
                          </div>
                          <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                            {ev.bounds.label} ({formatLocalDate(ev.bounds.start)} –{" "}
                            {formatLocalDate(ev.bounds.end)})
                          </span>
                        </div>

                        <div className="flex items-center gap-[var(--spacing-xs)]">
                          <Button
                            size="sm"
                            hierarchy="tertiary-gray"
                            onClick={() => {
                              setEditingBudget(ev.budget);
                              setBudgetModalOpen(true);
                            }}
                            className="px-[var(--spacing-md)]"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </Button>
                          <Button
                            size="sm"
                            hierarchy="tertiary-gray"
                            destructive
                            onClick={() => deleteBudgetItem(ev.budget.id)}
                            className="px-[var(--spacing-md)]"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>

                      {/* Covered categories */}
                      <div className="flex flex-wrap gap-[var(--spacing-xs)]">
                        {ev.budget.categoryIds.map((catId) => {
                          const cat = resolveCategory(data.categories, catId);
                          return (
                            <Badge
                              key={catId}
                              size="sm"
                              color={cat.badgeColor}
                              iconLeading={
                                <FinanceIcon name={cat.icon} className="h-3 w-3" />
                              }
                            >
                              {cat.label}
                            </Badge>
                          );
                        })}
                      </div>
                    </div>

                    {/* Progress & Planned vs Actual */}
                    <div className="flex flex-col gap-[var(--spacing-md)] border-t border-[var(--border-secondary)] pt-[var(--spacing-xl)]">
                      <div className="flex items-baseline justify-between gap-[var(--spacing-md)]">
                        <span className="type-text-lg-semibold tabular-nums text-[var(--text-primary)]">
                          {formatMoney(ev.actual, currency, privacyMode)}
                          <span className="type-text-sm-regular text-[var(--text-tertiary)]">
                            {" "}
                            / {formatMoney(ev.effectiveLimit, currency, privacyMode)}
                          </span>
                        </span>
                        <Badge
                          size="sm"
                          color={
                            ev.status === "exceeded"
                              ? "error"
                              : ev.status === "warning"
                                ? "warning"
                                : "success"
                          }
                        >
                          {ev.percentUsed}% used
                        </Badge>
                      </div>

                      <div className="h-2.5 w-full overflow-hidden rounded-[var(--radius-full)] bg-[var(--bg-tertiary)]">
                        <div
                          className={cn(
                            "h-full rounded-[var(--radius-full)] transition-all",
                            barTone
                          )}
                          style={{ width: `${Math.min(100, ev.percentUsed)}%` }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)] type-text-xs-medium">
                        <span className="text-[var(--text-tertiary)]">
                          Planned: {formatMoney(ev.planned, currency, privacyMode)}
                        </span>
                        <span
                          className={
                            ev.remaining >= 0
                              ? "text-[var(--text-success-primary)]"
                              : "text-[var(--text-error-primary)]"
                          }
                        >
                          {ev.remaining >= 0
                            ? `${formatMoney(ev.remaining, currency, privacyMode)} left`
                            : `${formatMoney(Math.abs(ev.remaining), currency, privacyMode)} over limit`}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === "goals" && (
        <div className="flex flex-col gap-[var(--spacing-3xl)]">
          <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-lg)]">
            <div>
              <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
                Savings Goals
              </h2>
              <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                Set savings targets, deadlines, and log contributions toward each goal.
              </p>
            </div>
            <Button
              size="md"
              hierarchy="primary"
              onClick={() => {
                setEditingGoal(null);
                setGoalModalOpen(true);
              }}
              iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
            >
              Create Goal
            </Button>
          </div>

          {data.goals.length > 0 && (
            <div className="grid gap-[var(--spacing-2xl)] sm:grid-cols-3">
              <MetricCard
                label="Total Saved"
                value={formatMoney(goalTotals.saved, currency, privacyMode)}
                supportingText={`Across ${data.goals.length} goal(s)`}
              />
              <MetricCard
                label="Combined Target"
                value={formatMoney(goalTotals.target, currency, privacyMode)}
                supportingText={`${goalTotals.percent}% overall funded`}
              />
              <MetricCard
                label="Remaining to Save"
                value={formatMoney(
                  Math.max(0, goalTotals.target - goalTotals.saved),
                  currency,
                  privacyMode
                )}
                supportingText="Total gap to reach all targets"
              />
            </div>
          )}

          {data.goals.length === 0 ? (
            <EmptyState
              icon={<Target className="h-6 w-6" aria-hidden="true" />}
              title="No savings goals yet"
              description="Create a goal for your emergency fund, vacation, or major purchase and log contributions as you save."
              actions={
                <Button
                  size="lg"
                  hierarchy="primary"
                  onClick={() => {
                    setEditingGoal(null);
                    setGoalModalOpen(true);
                  }}
                  iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
                >
                  Create First Goal
                </Button>
              }
            />
          ) : (
            <div className="grid gap-[var(--spacing-2xl)] md:grid-cols-2">
              {data.goals.map((goal) => {
                const progress = evaluateGoalProgress(
                  goal,
                  todayIso || "2026-01-01"
                );
                return (
                  <div
                    key={goal.id}
                    className="flex flex-col justify-between gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]"
                  >
                    <div className="flex items-start justify-between gap-[var(--spacing-md)]">
                      <div className="flex items-center gap-[var(--spacing-lg)]">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--featured-icon-modern-border)] bg-[var(--bg-brand-primary_alt)] text-[var(--fg-brand-primary)]">
                          <FinanceIcon name={goal.icon} className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="type-text-md-semibold text-[var(--text-primary)]">
                            {goal.name}
                          </h3>
                          <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                            {goal.deadline
                              ? `Target date: ${formatLocalDate(goal.deadline)}${
                                  progress.daysLeft !== null
                                    ? progress.daysLeft >= 0
                                      ? ` (${progress.daysLeft}d left)`
                                      : " (Past deadline)"
                                    : ""
                                }`
                              : "No deadline set"}
                          </span>
                        </div>
                      </div>

                      {progress.isCompleted ? (
                        <Badge
                          size="sm"
                          color="success"
                          iconLeading={
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          }
                        >
                          Completed
                        </Badge>
                      ) : (
                        <Badge size="sm" color={goal.color}>
                          {progress.percent}%
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-col gap-[var(--spacing-md)]">
                      <div className="flex items-baseline justify-between">
                        <span className="type-display-xs-semibold tabular-nums text-[var(--text-primary)]">
                          {formatMoney(goal.savedAmount, currency, privacyMode)}
                        </span>
                        <span className="type-text-sm-regular tabular-nums text-[var(--text-tertiary)]">
                          of {formatMoney(goal.targetAmount, currency, privacyMode)}
                        </span>
                      </div>

                      <div className="h-2.5 w-full overflow-hidden rounded-[var(--radius-full)] bg-[var(--bg-tertiary)]">
                        <div
                          className={cn(
                            "h-full rounded-[var(--radius-full)] transition-all",
                            progress.isCompleted
                              ? "bg-[var(--bg-success-solid)]"
                              : "bg-[var(--bg-brand-solid)]"
                          )}
                          style={{ width: `${progress.percent}%` }}
                        />
                      </div>

                      <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                        {progress.isCompleted
                          ? "Target achieved!"
                          : `${formatMoney(progress.remaining, currency, privacyMode)} remaining to reach target`}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)] border-t border-[var(--border-secondary)] pt-[var(--spacing-lg)]">
                      <Button
                        size="sm"
                        hierarchy="secondary-color"
                        onClick={() => setContributingGoal(goal)}
                        iconLeading={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                      >
                        Add Contribution
                      </Button>

                      <div className="flex items-center gap-[var(--spacing-md)]">
                        <Button
                          size="sm"
                          hierarchy="tertiary-gray"
                          onClick={() => {
                            setEditingGoal(goal);
                            setGoalModalOpen(true);
                          }}
                          className="px-[var(--spacing-md)]"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          size="sm"
                          hierarchy="tertiary-gray"
                          destructive
                          onClick={() => deleteSavingsGoal(goal.id)}
                          className="px-[var(--spacing-md)]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === "subscriptions" && <SubscriptionsView data={data} />}

      {tab === "loans" && <LoansSplitterView data={data} />}

      <BudgetModal
        open={budgetModalOpen}
        editingBudget={editingBudget}
        categories={data.categories}
        currency={currency}
        onClose={() => {
          setBudgetModalOpen(false);
          setEditingBudget(null);
        }}
      />

      <GoalModal
        open={goalModalOpen}
        editingGoal={editingGoal}
        currency={currency}
        onClose={() => {
          setGoalModalOpen(false);
          setEditingGoal(null);
        }}
      />

      <ContributeGoalModal
        goal={contributingGoal}
        accounts={data.accounts}
        currency={currency}
        onClose={() => setContributingGoal(null)}
      />
    </div>
  );
}
