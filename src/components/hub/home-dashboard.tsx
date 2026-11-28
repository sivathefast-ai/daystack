"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckSquare,
  Dumbbell,
  FileText,
  FolderPlus,
  Search,
  Wallet,
} from "lucide-react";
import { useMemo, useState } from "react";
import { ToolIcon } from "@/components/shell/tool-icon";
import { SmartEntryBar } from "@/components/hub/smart-entry-bar";
import { Badge, Button, Input, MetricCard, PageHeader } from "@/components/ui";
import { FinanceIcon } from "@/features/expense-tracker/components/icons";
import {
  useCurrentMonthKey,
  useFinanceState,
} from "@/features/expense-tracker/storage/store";
import {
  computeDashboardMetrics,
  formatMoney,
  resolveCategory,
} from "@/features/expense-tracker/utils/finance";
import { useFitnessState } from "@/features/fitness-tracker/storage/store";
import { useNotesState } from "@/features/notes-knowledge-base/storage/store";
import {
  useTodoHobbyState,
  useTodoTodayIsoDate,
} from "@/features/todo-hobby-tracker/storage/store";
import { cn } from "@/lib/cn";
import { formatLocalDate } from "@/lib/format";
import {
  ACTIVE_TOOLS,
  TOOL_CATEGORIES,
  TOOLS_REGISTRY,
  type ToolCategory,
} from "@/lib/tools-registry";

export function HomeDashboard() {
  const { activeProfile, data, isHydrated } = useFinanceState();
  const { data: fitnessData, isHydrated: fitnessHydrated } = useFitnessState();
  const { data: todoData, isHydrated: todoHydrated } = useTodoHobbyState();
  const { data: notesData, isHydrated: notesHydrated } = useNotesState();
  const todayIso = useTodoTodayIsoDate();
  const currentMonth = useCurrentMonthKey();

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<
    ToolCategory | "All"
  >("All");

  const metrics = useMemo(
    () => computeDashboardMetrics(data, currentMonth),
    [data, currentMonth]
  );

  const filteredTools = useMemo(() => {
    const query = search.trim().toLowerCase();
    return TOOLS_REGISTRY.filter((tool) => {
      if (selectedCategory !== "All" && tool.category !== selectedCategory) {
        return false;
      }
      if (!query) return true;
      return (
        tool.name.toLowerCase().includes(query) ||
        tool.shortDescription.toLowerCase().includes(query) ||
        tool.category.toLowerCase().includes(query)
      );
    });
  }, [search, selectedCategory]);

  const recentTransactions = useMemo(
    () =>
      [...data.transactions]
        .sort(
          (a, b) =>
            b.date.localeCompare(a.date) ||
            b.createdAt.localeCompare(a.createdAt)
        )
        .slice(0, 4),
    [data.transactions]
  );

  const { currency, privacyMode } = data.preferences;

  const openTasksCount = todoData.tasks.filter(
    (t) => t.status !== "done"
  ).length;
  const dueTodayTasks = todoData.tasks.filter(
    (t) =>
      t.status !== "done" &&
      (t.isMyDay || t.dueDate === todayIso || (t.dueDate && t.dueDate < todayIso))
  ).length;
  const activeNotesCount = notesData.notes.filter((n) => !n.trashed).length;
  const pinnedNotesCount = notesData.notes.filter(
    (n) => !n.trashed && n.pinned
  ).length;

  return (
    <div className="flex flex-col gap-[var(--spacing-4xl)]">
      <PageHeader
        title="Welcome to Daystack"
        description="A modular offline-first workspace uniting your finances, workouts, tasks & hobbies, and Markdown knowledge base."
        breadcrumbs={[{ label: "Home Dashboard" }]}
        actions={
          <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
            <Badge size="md" color="brand" dot>
              {ACTIVE_TOOLS.length} Active Utilities
            </Badge>
            <Link href="/tools/todo-hobby-tracker">
              <Button size="lg" hierarchy="secondary-gray">
                Open My Day
              </Button>
            </Link>
            <Link href="/tools/expense-tracker">
              <Button
                size="lg"
                hierarchy="primary"
                iconTrailing={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
              >
                Expense Tracker
              </Button>
            </Link>
          </div>
        }
      />

      {/* Unified AI / Smart Quick Entry Bar */}
      <SmartEntryBar variant="inline" />

      {/* Cross-App Hub Overview Metrics */}
      <section
        aria-label="Workspace overview"
        className="grid gap-[var(--spacing-2xl)] sm:grid-cols-2 xl:grid-cols-4"
      >
        <MetricCard
          label={`Finance (${activeProfile.name})`}
          value={
            isHydrated
              ? formatMoney(metrics.netWorth, currency, privacyMode)
              : "—"
          }
          supportingText={
            isHydrated
              ? `Month spend: ${formatMoney(metrics.monthExpense, currency, privacyMode)}`
              : "Loading finance data..."
          }
          icon={<Wallet className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Fitness & Workouts"
          value={
            fitnessHydrated
              ? `${fitnessData.workouts.length} workout${fitnessData.workouts.length === 1 ? "" : "s"}`
              : "—"
          }
          supportingText={
            fitnessHydrated
              ? fitnessData.activeWorkout
                ? `Active session: ${fitnessData.activeWorkout.name}`
                : `${fitnessData.routines.length} routine(s) · ${fitnessData.cardioLogs.length} cardio log(s)`
              : "Loading fitness data..."
          }
          icon={<Dumbbell className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="To-Do & Hobbies"
          value={todoHydrated ? `${openTasksCount} open` : "—"}
          supportingText={
            todoHydrated
              ? `${dueTodayTasks} in My Day · ${todoData.hobbies.length} hobbies tracked`
              : "Loading tasks & hobbies..."
          }
          icon={<CheckSquare className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Notes & Knowledge"
          value={notesHydrated ? `${activeNotesCount} notes` : "—"}
          supportingText={
            notesHydrated
              ? `${pinnedNotesCount} pinned · ${notesData.folders.length} folders`
              : "Loading notes..."
          }
          icon={<FileText className="h-5 w-5" aria-hidden="true" />}
        />
      </section>

      {/* Utility Directory */}
      <section className="flex flex-col gap-[var(--spacing-2xl)]">
        <div className="flex flex-col gap-[var(--spacing-xl)] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-[var(--spacing-xxs)]">
            <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
              Utility Directory
            </h2>
            <p className="type-text-sm-regular text-[var(--text-tertiary)]">
              Browse and launch tools registered in the hub.
            </p>
          </div>

          <div className="w-full sm:max-w-[var(--width-xxs)]">
            <Input
              aria-label="Search utilities"
              placeholder="Search tools..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              iconLeading={<Search className="h-4 w-4" aria-hidden="true" />}
            />
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
          {(["All", ...TOOL_CATEGORIES] as const).map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={cn(
                  "rounded-[var(--radius-full)] border px-[var(--spacing-lg)] py-[var(--spacing-xs)] type-text-sm-medium transition-colors cursor-pointer",
                  active
                    ? "border-[var(--border-brand)] bg-[var(--bg-brand-primary)] text-[var(--text-brand-secondary)]"
                    : "border-[var(--border-secondary)] bg-[var(--bg-primary)] text-[var(--text-tertiary)] hover:bg-[var(--bg-primary_hover)] hover:text-[var(--text-secondary)]"
                )}
              >
                {category}
              </button>
            );
          })}
        </div>

        {/* Tool Cards Grid */}
        <div className="grid gap-[var(--spacing-2xl)] lg:grid-cols-2">
          {filteredTools.map((tool) => (
            <div
              key={tool.id}
              className="flex flex-col justify-between gap-[var(--spacing-2xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)] transition-shadow hover:shadow-[var(--shadow-md)]"
            >
              <div className="flex flex-col gap-[var(--spacing-xl)]">
                <div className="flex items-start justify-between gap-[var(--spacing-lg)]">
                  <div className="flex items-center gap-[var(--spacing-xl)]">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--featured-icon-modern-border)] bg-[var(--bg-brand-primary_alt)] text-[var(--fg-brand-primary)] shadow-[var(--shadow-xs)]">
                      <ToolIcon name={tool.iconName} className="h-6 w-6" />
                    </div>
                    <div className="flex flex-col gap-[var(--spacing-xxs)]">
                      <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
                        {tool.name}
                      </h3>
                      <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                        {tool.category}
                      </span>
                    </div>
                  </div>
                  <Badge size="sm" color={tool.badgeColor} dot>
                    Active
                  </Badge>
                </div>

                <p className="type-text-sm-regular text-[var(--text-secondary)]">
                  {tool.description}
                </p>

                <div className="flex flex-wrap gap-[var(--spacing-md)]">
                  {tool.highlights.map((feature) => (
                    <Badge key={feature} size="sm" color="gray">
                      {feature}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--border-secondary)] pt-[var(--spacing-xl)]">
                <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                  Route: <code>{tool.href}</code>
                </span>
                <Link href={tool.href}>
                  <Button
                    size="md"
                    hierarchy="primary"
                    iconTrailing={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
                  >
                    Launch Tool
                  </Button>
                </Link>
              </div>
            </div>
          ))}

          {/* Extensible Architecture Card */}
          <div
            id="add-tool-guide"
            className="flex flex-col justify-between gap-[var(--spacing-2xl)] rounded-[var(--radius-xl)] border border-dashed border-[var(--border-primary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)]"
          >
            <div className="flex flex-col gap-[var(--spacing-xl)]">
              <div className="flex items-start justify-between gap-[var(--spacing-lg)]">
                <div className="flex items-center gap-[var(--spacing-xl)]">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--featured-icon-modern-border)] bg-[var(--bg-secondary)] text-[var(--fg-secondary)]">
                    <FolderPlus className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div className="flex flex-col gap-[var(--spacing-xxs)]">
                    <h3 className="type-text-lg-semibold text-[var(--text-primary)]">
                      Ready for Your Next Utility
                    </h3>
                    <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                      Modular plugin pattern
                    </span>
                  </div>
                </div>
                <Badge size="sm" color="gray-blue">
                  Extensible
                </Badge>
              </div>

              <p className="type-text-sm-regular text-[var(--text-secondary)]">
                Add new everyday utilities cleanly without modifying the shell layout:
              </p>

              <ol className="flex list-decimal flex-col gap-[var(--spacing-xs)] pl-[var(--spacing-xl)] type-text-sm-regular text-[var(--text-tertiary)]">
                <li>
                  Register tool metadata in{" "}
                  <code className="text-[var(--text-primary)]">
                    src/lib/tools-registry.ts
                  </code>
                </li>
                <li>
                  Add a feature module under{" "}
                  <code className="text-[var(--text-primary)]">
                    src/features/&lt;tool&gt;/
                  </code>
                </li>
                <li>
                  Create its App Router page at{" "}
                  <code className="text-[var(--text-primary)]">
                    src/app/tools/&lt;slug&gt;/page.tsx
                  </code>
                </li>
              </ol>
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border-secondary)] pt-[var(--spacing-xl)]">
              <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                Sidebar &amp; directory update automatically from the registry.
              </span>
            </div>
          </div>
        </div>

        {filteredTools.length === 0 && (
          <div className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] text-center">
            <p className="type-text-md-semibold text-[var(--text-primary)]">
              No tools match &ldquo;{search}&rdquo; in {selectedCategory}
            </p>
            <p className="mt-[var(--spacing-xs)] type-text-sm-regular text-[var(--text-tertiary)]">
              Reset the category or search filter to see available utilities.
            </p>
            <Button
              size="md"
              hierarchy="secondary-gray"
              className="mt-[var(--spacing-xl)]"
              onClick={() => {
                setSearch("");
                setSelectedCategory("All");
              }}
            >
              Show all tools
            </Button>
          </div>
        )}
      </section>

      {/* Live Recent Activity Preview */}
      {isHydrated && recentTransactions.length > 0 && (
        <section className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]">
          <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-lg)]">
            <div className="flex flex-col gap-[var(--spacing-xxs)]">
              <h2 className="type-text-md-semibold text-[var(--text-primary)]">
                Recent Transactions ({activeProfile.name})
              </h2>
              <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                Live preview synced from your offline finance store.
              </p>
            </div>
            <Link href="/tools/expense-tracker">
              <Button
                size="sm"
                hierarchy="secondary-gray"
                iconTrailing={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Manage All
              </Button>
            </Link>
          </div>

          <div className="divide-y divide-[var(--border-secondary)]">
            {recentTransactions.map((tx) => {
              const cat = resolveCategory(data.categories, tx.categoryId);
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-[var(--spacing-lg)] py-[var(--spacing-lg)]"
                >
                  <div className="flex min-w-0 items-center gap-[var(--spacing-lg)]">
                    <Badge
                      size="sm"
                      color={tx.type === "transfer" ? "blue-light" : cat.badgeColor}
                      iconLeading={
                        <FinanceIcon name={cat.icon} className="h-3.5 w-3.5" />
                      }
                    >
                      {tx.type === "transfer" ? "Transfer" : cat.label}
                    </Badge>
                    <div className="min-w-0">
                      <p className="truncate type-text-sm-medium text-[var(--text-primary)]">
                        {tx.title}
                      </p>
                      <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                        {formatLocalDate(tx.date)}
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
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
