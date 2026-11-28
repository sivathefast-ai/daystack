"use client";

import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Flame,
  Plus,
  Sparkles,
  Star,
  Target,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, EmptyState, Input, MetricCard, Select } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatLocalDate } from "@/lib/format";
import {
  PRIORITY_META,
  type HobbySessionLog,
  type TaskPriority,
  type TodoHobbyNavSection,
  type TodoHobbyStoreData,
  type TodoTask,
} from "../../types/tracker";
import {
  computeHobbyMastery,
  computeHobbyStreakStats,
  formatMinutesVerbose,
  getSubtaskProgress,
  getWeekBucketKey,
} from "../../utils/tracker";
import { TrackerIcon } from "../icons";

interface DashboardViewProps {
  data: TodoHobbyStoreData;
  todayIso: string;
  isHydrated: boolean;
  onToggleTask: (taskId: string) => void;
  onQuickCreateTask: (input: {
    title: string;
    priority: TaskPriority;
    dueDate?: string;
    isMyDay: boolean;
  }) => void;
  onQuickLogHobby: (
    input: Omit<HobbySessionLog, "id" | "createdAt">
  ) => void;
  onOpenHobbyLogModal: (hobbyId: string) => void;
  onLoadSampleHobbyLogs: () => void;
  onNavigate: (section: TodoHobbyNavSection) => void;
}

export function DashboardView({
  data,
  todayIso,
  isHydrated,
  onToggleTask,
  onQuickCreateTask,
  onQuickLogHobby,
  onOpenHobbyLogModal,
  onLoadSampleHobbyLogs,
  onNavigate,
}: DashboardViewProps) {
  const { tasks, projects, hobbies, hobbySessions, preferences } = data;

  // Unified Quick-Add State
  const [quickMode, setQuickMode] = useState<"task" | "hobby">("task");
  const [quickTaskTitle, setQuickTaskTitle] = useState("");
  const [quickTaskPriority, setQuickTaskPriority] =
    useState<TaskPriority>("p2");
  const [quickHobbyId, setQuickHobbyId] = useState<string>(
    () => hobbies[0]?.id ?? ""
  );
  const [quickHobbyAmount, setQuickHobbyAmount] = useState("30");

  const effectiveHobbyId =
    hobbies.find((h) => h.id === quickHobbyId)?.id ?? hobbies[0]?.id ?? "";

  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );

  // Task KPI metrics
  const taskStats = useMemo(() => {
    const todayTasks = tasks.filter(
      (t) => t.isMyDay || t.dueDate === todayIso
    );
    const todayDone = todayTasks.filter((t) => t.status === "done").length;
    const overdue = tasks.filter(
      (t) => t.status !== "done" && t.dueDate && t.dueDate < todayIso
    );
    const topPriorities = tasks
      .filter((t) => t.status !== "done" && t.isTopPriority)
      .slice(0, 3);
    const focusTasks =
      topPriorities.length > 0
        ? topPriorities
        : tasks
            .filter(
              (t) =>
                t.status !== "done" && (t.isMyDay || t.dueDate === todayIso)
            )
            .sort(
              (a, b) =>
                PRIORITY_META[a.priority].order - PRIORITY_META[b.priority].order
            )
            .slice(0, 3);

    return {
      todayTotal: todayTasks.length,
      todayDone,
      pct:
        todayTasks.length > 0
          ? Math.round((todayDone / todayTasks.length) * 100)
          : 0,
      overdue,
      focusTasks,
    };
  }, [tasks, todayIso]);

  // Hobby & Weekly Focus Metrics
  const hobbyOverview = useMemo(() => {
    const thisWeek = getWeekBucketKey(todayIso, preferences.weekStartsOn);
    let weeklyFocusMins = 0;

    const cards = hobbies.map((hobby) => {
      const streak = computeHobbyStreakStats(
        hobby,
        hobbySessions,
        todayIso,
        preferences.weekStartsOn
      );
      const mastery = computeHobbyMastery(hobby, hobbySessions);
      return { hobby, streak, mastery };
    });

    const activeStreaks = cards.filter(
      (c) => c.streak.currentWeekStreak > 0
    ).length;
    const checkedInToday = cards.filter((c) => c.streak.loggedToday).length;

    for (const s of hobbySessions) {
      if (getWeekBucketKey(s.date, preferences.weekStartsOn) === thisWeek) {
        weeklyFocusMins += s.durationMinutes;
      }
    }

    return { cards, weeklyFocusMins, activeStreaks, checkedInToday };
  }, [hobbies, hobbySessions, todayIso, preferences.weekStartsOn]);

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickMode === "task") {
      if (!quickTaskTitle.trim()) return;
      onQuickCreateTask({
        title: quickTaskTitle.trim(),
        priority: quickTaskPriority,
        dueDate: todayIso,
        isMyDay: true,
      });
      setQuickTaskTitle("");
      return;
    }

    const hobby = hobbies.find((h) => h.id === effectiveHobbyId);
    if (!hobby) return;
    const val = Math.max(1, Number(quickHobbyAmount) || hobby.targetPerSession);
    onQuickLogHobby({
      hobbyId: hobby.id,
      date: todayIso,
      durationMinutes: hobby.trackingMode === "time" ? val : 20,
      quantity:
        hobby.trackingMode === "quantity"
          ? val
          : hobby.trackingMode === "habit"
          ? 1
          : undefined,
      moodRating: 4,
      source: "manual",
    });
  };

  const renderTaskRow = (task: TodoTask) => {
    const proj = projectMap.get(task.projectId);
    const sub = getSubtaskProgress(task);
    const isOverdue = Boolean(
      task.dueDate && task.dueDate < todayIso && task.status !== "done"
    );

    return (
      <div
        key={task.id}
        className="flex items-start justify-between gap-[var(--spacing-md)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-lg)] py-[var(--spacing-md)]"
      >
        <div className="flex min-w-0 items-start gap-[var(--spacing-md)]">
          <button
            type="button"
            onClick={() => onToggleTask(task.id)}
            aria-label={
              task.status === "done"
                ? `Mark ${task.title} incomplete`
                : `Complete ${task.title}`
            }
            className={cn(
              "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[var(--radius-xs)] border transition-colors cursor-pointer",
              task.status === "done"
                ? "border-[var(--utility-success-500)] bg-[var(--utility-success-500)] text-white"
                : "border-[var(--border-primary)] bg-[var(--bg-primary)] hover:border-[var(--border-brand)]"
            )}
          >
            {task.status === "done" && (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          <div className="flex min-w-0 flex-col gap-[var(--spacing-xxs)]">
            <div className="flex flex-wrap items-center gap-[var(--spacing-sm)]">
              <span
                className={cn(
                  "type-text-sm-semibold",
                  task.status === "done"
                    ? "line-through text-[var(--text-quarterary)]"
                    : "text-[var(--text-primary)]"
                )}
              >
                {task.title}
              </span>
              {task.isTopPriority && (
                <Star
                  className="h-3.5 w-3.5 fill-[var(--utility-warning-500)] text-[var(--utility-warning-500)]"
                  aria-hidden="true"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-[var(--spacing-sm)] type-text-xs-regular text-[var(--text-tertiary)]">
              <Badge size="sm" color={PRIORITY_META[task.priority].badgeColor}>
                {PRIORITY_META[task.priority].shortLabel}
              </Badge>
              {proj && <span>{proj.name}</span>}
              {task.dueDate && (
                <span
                  className={cn(
                    isOverdue && "font-semibold text-[var(--text-error-primary)]"
                  )}
                >
                  {isOverdue ? "Overdue · " : ""}
                  {formatLocalDate(task.dueDate)}
                </span>
              )}
              {sub.total > 0 && (
                <span>
                  Subtasks {sub.done}/{sub.total}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-[var(--spacing-3xl)]">
      {/* KPI Strip */}
      <section
        aria-label="Daily overview metrics"
        className="grid gap-[var(--spacing-2xl)] sm:grid-cols-2 xl:grid-cols-4"
      >
        <MetricCard
          label="Today's Tasks"
          value={
            isHydrated
              ? `${taskStats.todayDone} / ${taskStats.todayTotal}`
              : "—"
          }
          supportingText={`${taskStats.pct}% daily completion`}
          icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Overdue Tasks"
          value={isHydrated ? String(taskStats.overdue.length) : "—"}
          supportingText={
            taskStats.overdue.length > 0
              ? "Needs attention or reschedule"
              : "All caught up!"
          }
          icon={<Target className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Hobby Check-Ins Today"
          value={
            isHydrated
              ? `${hobbyOverview.checkedInToday} / ${hobbies.length}`
              : "—"
          }
          supportingText={`${hobbyOverview.activeStreaks} active weekly streak(s)`}
          icon={<Flame className="h-5 w-5" aria-hidden="true" />}
        />
        <MetricCard
          label="Weekly Practice Time"
          value={
            isHydrated
              ? formatMinutesVerbose(hobbyOverview.weeklyFocusMins)
              : "—"
          }
          supportingText={`${hobbySessions.length} total hobby session(s)`}
          icon={<Clock className="h-5 w-5" aria-hidden="true" />}
        />
      </section>

      {/* Unified Quick-Add Bar (Task OR Hobby Check-in) */}
      <section className="flex flex-col gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)]">
        <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)]">
          <div>
            <h2 className="type-text-md-semibold text-[var(--text-primary)]">
              Quick Capture
            </h2>
            <p className="type-text-xs-regular text-[var(--text-tertiary)]">
              Add a My Day task or log today&apos;s hobby practice right from the overview.
            </p>
          </div>
          <div className="flex items-center gap-[var(--spacing-xs)]">
            <Button
              size="sm"
              hierarchy={quickMode === "task" ? "secondary-color" : "secondary-gray"}
              onClick={() => setQuickMode("task")}
            >
              Quick Task
            </Button>
            <Button
              size="sm"
              hierarchy={quickMode === "hobby" ? "secondary-color" : "secondary-gray"}
              onClick={() => setQuickMode("hobby")}
            >
              Quick Hobby Log
            </Button>
          </div>
        </div>

        <form
          onSubmit={handleQuickSubmit}
          className="grid gap-[var(--spacing-md)] sm:grid-cols-12"
        >
          {quickMode === "task" ? (
            <>
              <div className="sm:col-span-7">
                <Input
                  aria-label="Quick task title"
                  placeholder="Add a task to My Day (e.g., Review presentation slides)..."
                  value={quickTaskTitle}
                  onChange={(e) => setQuickTaskTitle(e.target.value)}
                />
              </div>
              <div className="sm:col-span-3">
                <Select
                  aria-label="Quick task priority"
                  value={quickTaskPriority}
                  onChange={(e) =>
                    setQuickTaskPriority(e.target.value as TaskPriority)
                  }
                >
                  {(Object.keys(PRIORITY_META) as TaskPriority[]).map((p) => (
                    <option key={p} value={p}>
                      {PRIORITY_META[p].label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="sm:col-span-2">
                <Button
                  type="submit"
                  size="lg"
                  hierarchy="primary"
                  disabled={!quickTaskTitle.trim()}
                  className="w-full"
                  iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
                >
                  Add
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="sm:col-span-6">
                <Select
                  aria-label="Select hobby to log"
                  value={effectiveHobbyId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setQuickHobbyId(id);
                    const found = hobbies.find((h) => h.id === id);
                    if (found) {
                      setQuickHobbyAmount(String(found.targetPerSession));
                    }
                  }}
                >
                  {hobbies.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.unitLabel})
                    </option>
                  ))}
                </Select>
              </div>
              <div className="sm:col-span-4">
                <Input
                  aria-label="Duration or quantity"
                  type="number"
                  min={1}
                  value={quickHobbyAmount}
                  onChange={(e) => setQuickHobbyAmount(e.target.value)}
                  placeholder="Amount"
                />
              </div>
              <div className="sm:col-span-2">
                <Button
                  type="submit"
                  size="lg"
                  hierarchy="primary"
                  disabled={!effectiveHobbyId}
                  className="w-full"
                  iconLeading={<Sparkles className="h-4 w-4" aria-hidden="true" />}
                >
                  Log
                </Button>
              </div>
            </>
          )}
        </form>
      </section>

      {/* Main Two-Column Spotlight: Top 3 Priorities + Today's Hobby Check-ins */}
      <div className="grid gap-[var(--spacing-2xl)] lg:grid-cols-12">
        {/* Today's Top 3 Priorities */}
        <section className="flex flex-col justify-between gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)] lg:col-span-6">
          <div className="flex flex-col gap-[var(--spacing-lg)]">
            <div className="flex items-center justify-between gap-[var(--spacing-md)]">
              <div>
                <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
                  Today&apos;s Top 3 Priorities (MITs)
                </h2>
                <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                  Focus on what moves the needle today ({formatLocalDate(todayIso)}).
                </p>
              </div>
              <Button
                size="sm"
                hierarchy="link-color"
                onClick={() => onNavigate("tasks")}
              >
                All Tasks →
              </Button>
            </div>

            {taskStats.overdue.length > 0 && (
              <div className="flex items-center justify-between gap-[var(--spacing-md)] rounded-[var(--radius-lg)] border border-[var(--utility-warning-200)] bg-[var(--utility-warning-50)] px-[var(--spacing-lg)] py-[var(--spacing-md)]">
                <span className="inline-flex items-center gap-[var(--spacing-sm)] type-text-xs-semibold text-[var(--utility-warning-700)]">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {taskStats.overdue.length} overdue task
                  {taskStats.overdue.length === 1 ? "" : "s"} awaiting review
                </span>
                <Button
                  size="sm"
                  hierarchy="link-color"
                  onClick={() => onNavigate("tasks")}
                >
                  Review
                </Button>
              </div>
            )}

            {taskStats.focusTasks.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 className="h-6 w-6" aria-hidden="true" />}
                title="No pending priorities for today"
                description="Use Quick Capture above or open Tasks to star up to 3 Most Important Tasks."
                actions={
                  <Button
                    size="md"
                    hierarchy="primary"
                    onClick={() => onNavigate("tasks")}
                  >
                    Open Tasks
                  </Button>
                }
              />
            ) : (
              <div className="flex flex-col gap-[var(--spacing-md)]">
                {taskStats.focusTasks.map(renderTaskRow)}
              </div>
            )}
          </div>
        </section>

        {/* Today's Hobby Check-Ins & Mastery */}
        <section className="flex flex-col justify-between gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)] lg:col-span-6">
          <div className="flex flex-col gap-[var(--spacing-lg)]">
            <div className="flex items-center justify-between gap-[var(--spacing-md)]">
              <div>
                <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
                  Today&apos;s Hobby Check-Ins
                </h2>
                <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                  Flexible weekly targets keep streaks alive without burnout.
                </p>
              </div>
              <div className="flex items-center gap-[var(--spacing-md)]">
                {hobbySessions.length === 0 && (
                  <Button
                    size="sm"
                    hierarchy="secondary-gray"
                    onClick={onLoadSampleHobbyLogs}
                  >
                    Load Sample Logs
                  </Button>
                )}
                <Button
                  size="sm"
                  hierarchy="link-color"
                  onClick={() => onNavigate("hobbies")}
                >
                  All Hobbies →
                </Button>
              </div>
            </div>

            {hobbyOverview.cards.length === 0 ? (
              <EmptyState
                icon={<Sparkles className="h-6 w-6" aria-hidden="true" />}
                title="No hobbies added yet"
                description="Create your first hobby profile to start building streaks and earning mastery XP."
                actions={
                  <Button
                    size="md"
                    hierarchy="primary"
                    onClick={() => onNavigate("hobbies")}
                  >
                    Add Hobby
                  </Button>
                }
              />
            ) : (
              <div className="flex flex-col gap-[var(--spacing-md)]">
                {hobbyOverview.cards.map(({ hobby, streak, mastery }) => (
                  <div
                    key={hobby.id}
                    className="flex flex-col justify-between gap-[var(--spacing-md)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)] sm:flex-row sm:items-center"
                  >
                    <div className="flex items-center gap-[var(--spacing-md)]">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--featured-icon-modern-border)] bg-[var(--bg-primary)] text-[var(--fg-brand-primary)]">
                        <TrackerIcon name={hobby.icon} className="h-5 w-5" />
                      </div>
                      <div className="flex flex-col gap-[var(--spacing-xxs)]">
                        <div className="flex flex-wrap items-center gap-[var(--spacing-sm)]">
                          <span className="type-text-sm-semibold text-[var(--text-primary)]">
                            {hobby.name}
                          </span>
                          <Badge size="sm" color={hobby.color}>
                            Lv.{mastery.level} {mastery.title}
                          </Badge>
                          {streak.loggedToday && (
                            <Badge size="sm" color="success">
                              Done Today
                            </Badge>
                          )}
                        </div>
                        <span className="inline-flex items-center gap-[var(--spacing-md)] type-text-xs-regular text-[var(--text-tertiary)]">
                          <span>
                            Week: {streak.sessionsThisWeek}/
                            {hobby.weeklyFrequencyTarget}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Flame className="h-3.5 w-3.5 text-[var(--utility-warning-600)]" aria-hidden="true" />
                            {streak.currentWeekStreak}w streak
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Award className="h-3.5 w-3.5" aria-hidden="true" />
                            {mastery.xp} XP
                          </span>
                        </span>
                      </div>
                    </div>

                    <Button
                      size="sm"
                      hierarchy={streak.loggedToday ? "secondary-gray" : "primary"}
                      onClick={() => onOpenHobbyLogModal(hobby.id)}
                    >
                      {streak.loggedToday ? "Log More" : "Check In"}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
