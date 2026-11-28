"use client";

import {
  AlertTriangle,
  CalendarDays,
  Check,
  Clock,
  Grid2x2,
  GripVertical,
  Plus,
  Repeat,
  Star,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, Tabs } from "@/components/ui";
import type { BadgeColor } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { formatLocalDate } from "@/lib/format";
import {
  PRIORITY_META,
  type HobbyProfile,
  type HobbySessionLog,
  type TaskPriority,
  type TaskProject,
  type TodoTask,
} from "../../types/tracker";
import { formatMinutesVerbose } from "../../utils/tracker";
import { TaskCalendarMonth } from "../tasks/task-calendar-month";

interface CalendarMatrixViewProps {
  tasks: TodoTask[];
  projects: TaskProject[];
  hobbies: HobbyProfile[];
  hobbySessions: HobbySessionLog[];
  todayIso: string;
  onToggleTask: (taskId: string) => void;
  onEditTask: (task: TodoTask) => void;
  onUpdateTask: (
    taskId: string,
    patch: Partial<Omit<TodoTask, "id" | "createdAt">>
  ) => void;
  onAddTaskForDate: (dateIso: string) => void;
}

type SubTabId = "upcoming" | "matrix" | "month";
type QuadrantId = "q1" | "q2" | "q3" | "q4";

function addDaysIso(isoDate: string, days: number): string {
  const dt = new Date(`${isoDate}T12:00:00`);
  dt.setDate(dt.getDate() + days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function resolveTaskQuadrant(task: TodoTask, soonIso: string): QuadrantId {
  if (task.isUrgent !== undefined || task.isImportant !== undefined) {
    const urgent = Boolean(task.isUrgent);
    const important =
      task.isImportant !== undefined
        ? task.isImportant
        : task.priority === "p1" || task.priority === "p2" || task.isTopPriority;
    if (urgent && important) return "q1";
    if (!urgent && important) return "q2";
    if (urgent && !important) return "q3";
    return "q4";
  }

  const dueSoon = Boolean(task.dueDate && task.dueDate <= soonIso);
  if (task.priority === "p1" || (task.isTopPriority && dueSoon)) return "q1";
  if (task.priority === "p2" || task.isTopPriority) return "q2";
  if (task.priority === "p3" || dueSoon) return "q3";
  return "q4";
}

const QUADRANTS: Array<{
  id: QuadrantId;
  title: string;
  subtitle: string;
  badgeColor: BadgeColor;
  borderClass: string;
  patch: {
    isUrgent: boolean;
    isImportant: boolean;
    priority: TaskPriority;
  };
}> = [
  {
    id: "q1",
    title: "Q1 · Do First",
    subtitle: "Urgent & Important — deadlines, crises, MITs due now",
    badgeColor: "error",
    borderClass: "border-[var(--border-error-subtle)]",
    patch: { isUrgent: true, isImportant: true, priority: "p1" },
  },
  {
    id: "q2",
    title: "Q2 · Schedule",
    subtitle: "Not Urgent & Important — deep work, growth, strategy",
    badgeColor: "brand",
    borderClass: "border-[var(--border-brand)]",
    patch: { isUrgent: false, isImportant: true, priority: "p2" },
  },
  {
    id: "q3",
    title: "Q3 · Batch / Delegate",
    subtitle: "Urgent & Less Important — quick chores, routine pings",
    badgeColor: "warning",
    borderClass: "border-[var(--utility-warning-200)]",
    patch: { isUrgent: true, isImportant: false, priority: "p3" },
  },
  {
    id: "q4",
    title: "Q4 · Someday / Trim",
    subtitle: "Not Urgent & Not Important — low-leverage nice-to-haves",
    badgeColor: "gray",
    borderClass: "border-[var(--border-secondary)]",
    patch: { isUrgent: false, isImportant: false, priority: "p4" },
  },
];

export function CalendarMatrixView({
  tasks,
  projects,
  hobbies,
  hobbySessions,
  todayIso,
  onToggleTask,
  onEditTask,
  onUpdateTask,
  onAddTaskForDate,
}: CalendarMatrixViewProps) {
  const [subTab, setSubTab] = useState<SubTabId>("upcoming");
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverQuadrant, setDragOverQuadrant] = useState<QuadrantId | null>(
    null
  );

  const projectById = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );

  const tomorrowIso = useMemo(() => addDaysIso(todayIso, 1), [todayIso]);
  const nextWeekIso = useMemo(() => addDaysIso(todayIso, 7), [todayIso]);
  const soonIso = useMemo(() => addDaysIso(todayIso, 2), [todayIso]);

  const activeTasks = useMemo(
    () => tasks.filter((t) => t.status !== "done"),
    [tasks]
  );

  const timelineBuckets = useMemo(() => {
    const overdue: TodoTask[] = [];
    const today: TodoTask[] = [];
    const tomorrow: TodoTask[] = [];
    const next7: TodoTask[] = [];
    const later: TodoTask[] = [];
    const unscheduled: TodoTask[] = [];

    const sorted = [...activeTasks].sort((a, b) => {
      const da = a.dueDate ?? "9999-99-99";
      const db = b.dueDate ?? "9999-99-99";
      if (da !== db) return da.localeCompare(db);
      return PRIORITY_META[a.priority].order - PRIORITY_META[b.priority].order;
    });

    for (const t of sorted) {
      if (!t.dueDate) {
        unscheduled.push(t);
      } else if (t.dueDate < todayIso) {
        overdue.push(t);
      } else if (t.dueDate === todayIso) {
        today.push(t);
      } else if (t.dueDate === tomorrowIso) {
        tomorrow.push(t);
      } else if (t.dueDate <= nextWeekIso) {
        next7.push(t);
      } else {
        later.push(t);
      }
    }

    return [
      {
        id: "overdue",
        title: "Overdue",
        badgeColor: "error" as BadgeColor,
        items: overdue,
      },
      {
        id: "today",
        title: `Today · ${formatLocalDate(todayIso)}`,
        badgeColor: "brand" as BadgeColor,
        items: today,
      },
      {
        id: "tomorrow",
        title: `Tomorrow · ${formatLocalDate(tomorrowIso)}`,
        badgeColor: "blue" as BadgeColor,
        items: tomorrow,
      },
      {
        id: "next7",
        title: "Next 7 Days",
        badgeColor: "indigo" as BadgeColor,
        items: next7,
      },
      {
        id: "later",
        title: "Later",
        badgeColor: "gray" as BadgeColor,
        items: later,
      },
      {
        id: "unscheduled",
        title: "Unscheduled Backlog",
        badgeColor: "gray" as BadgeColor,
        items: unscheduled,
      },
    ];
  }, [activeTasks, todayIso, tomorrowIso, nextWeekIso]);

  const matrixBuckets = useMemo(() => {
    const groups: Record<QuadrantId, TodoTask[]> = {
      q1: [],
      q2: [],
      q3: [],
      q4: [],
    };
    for (const t of activeTasks) {
      const q = resolveTaskQuadrant(t, soonIso);
      groups[q].push(t);
    }
    return groups;
  }, [activeTasks, soonIso]);

  function handleDropQuadrant(qId: QuadrantId) {
    if (!draggedTaskId) return;
    const meta = QUADRANTS.find((q) => q.id === qId);
    if (meta) {
      onUpdateTask(draggedTaskId, meta.patch);
    }
    setDraggedTaskId(null);
    setDragOverQuadrant(null);
  }

  return (
    <div className="space-y-[var(--spacing-xl)]">
      <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)]">
        <Tabs
          value={subTab}
          onChange={setSubTab}
          items={[
            {
              id: "upcoming",
              label: "Upcoming Timeline",
              icon: <Clock className="h-4 w-4" />,
              badge: activeTasks.length,
            },
            {
              id: "matrix",
              label: "Eisenhower 2×2 Matrix",
              icon: <Grid2x2 className="h-4 w-4" />,
            },
            {
              id: "month",
              label: "Month Calendar",
              icon: <CalendarDays className="h-4 w-4" />,
            },
          ]}
        />

        <Button
          size="sm"
          hierarchy="primary"
          iconLeading={<Plus className="h-4 w-4" />}
          onClick={() => onAddTaskForDate(todayIso)}
        >
          Schedule Task
        </Button>
      </div>

      {subTab === "upcoming" ? (
        <div className="grid grid-cols-1 gap-[var(--spacing-xl)] lg:grid-cols-12">
          <div className="space-y-[var(--spacing-lg)] lg:col-span-7">
            {timelineBuckets.map((bucket) => {
              if (bucket.items.length === 0 && bucket.id === "overdue") {
                return null;
              }
              return (
                <section
                  key={bucket.id}
                  className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-lg)] shadow-[var(--shadow-xs)]"
                >
                  <div className="mb-[var(--spacing-md)] flex items-center justify-between">
                    <div className="flex items-center gap-[var(--spacing-sm)]">
                      {bucket.id === "overdue" ? (
                        <AlertTriangle className="h-4 w-4 text-[var(--text-error-primary)]" />
                      ) : null}
                      <h3 className="type-text-sm-semibold text-[var(--text-primary)]">
                        {bucket.title}
                      </h3>
                    </div>
                    <Badge size="sm" color={bucket.badgeColor}>
                      {bucket.items.length}
                    </Badge>
                  </div>

                  {bucket.items.length === 0 ? (
                    <p className="type-text-xs-regular text-[var(--text-quaternary)]">
                      Nothing scheduled here.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {bucket.items.map((t) => {
                        const proj = projectById.get(t.projectId);
                        const pMeta = PRIORITY_META[t.priority];
                        return (
                          <div
                            key={t.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border-secondary)] px-3 py-2"
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => onToggleTask(t.id)}
                                aria-label="Complete task"
                                className="flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-xs)] border border-[var(--border-primary)] bg-[var(--bg-primary)] hover:border-[var(--border-brand)]"
                              />
                              <button
                                type="button"
                                onClick={() => onEditTask(t)}
                                className="min-w-0 flex-1 cursor-pointer text-left"
                              >
                                <p className="truncate type-text-sm-medium text-[var(--text-primary)]">
                                  {t.title}
                                </p>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                  <Badge size="sm" color={pMeta.badgeColor}>
                                    {pMeta.shortLabel}
                                  </Badge>
                                  {proj ? (
                                    <Badge size="sm" color={proj.color}>
                                      {proj.name}
                                    </Badge>
                                  ) : null}
                                  {t.dueDate ? (
                                    <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                                      {formatLocalDate(t.dueDate)}
                                      {t.dueTime ? ` · ${t.dueTime}` : ""}
                                    </span>
                                  ) : null}
                                  {t.recurrence.kind !== "none" ? (
                                    <Badge size="sm" color="indigo">
                                      <Repeat className="mr-0.5 h-2.5 w-2.5" />
                                      {t.recurrence.kind}
                                    </Badge>
                                  ) : null}
                                </div>
                              </button>
                            </div>

                            {/* Quick Reschedule Buttons */}
                            <div className="flex shrink-0 items-center gap-1">
                              {t.dueDate !== todayIso ? (
                                <Button
                                  size="sm"
                                  hierarchy="tertiary-gray"
                                  onClick={() =>
                                    onUpdateTask(t.id, {
                                      dueDate: todayIso,
                                      isMyDay: true,
                                    })
                                  }
                                  className="!px-2 type-text-xs-medium"
                                >
                                  Today
                                </Button>
                              ) : null}
                              {t.dueDate !== tomorrowIso ? (
                                <Button
                                  size="sm"
                                  hierarchy="tertiary-gray"
                                  onClick={() =>
                                    onUpdateTask(t.id, {
                                      dueDate: tomorrowIso,
                                    })
                                  }
                                  className="!px-2 type-text-xs-medium"
                                >
                                  Tomorrow
                                </Button>
                              ) : null}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-lg)] shadow-[var(--shadow-xs)]">
              <h3 className="mb-[var(--spacing-sm)] type-text-md-semibold text-[var(--text-primary)]">
                Quick Date Overview
              </h3>
              <p className="mb-[var(--spacing-md)] type-text-xs-regular text-[var(--text-tertiary)]">
                Switch to &ldquo;Month Calendar&rdquo; for full interactive day
                planning or inspect task loads below.
              </p>
              <div className="grid grid-cols-2 gap-[var(--spacing-md)]">
                {timelineBuckets.slice(0, 4).map((b) => (
                  <div
                    key={b.id}
                    className="rounded-[var(--radius-lg)] bg-[var(--bg-secondary)] p-[var(--spacing-md)]"
                  >
                    <p className="type-text-xs-medium text-[var(--text-tertiary)]">
                      {b.title.split(" · ")[0]}
                    </p>
                    <p className="mt-1 type-display-xs-semibold text-[var(--text-primary)]">
                      {b.items.length}
                    </p>
                  </div>
                ))}
              </div>
              <Button
                size="sm"
                hierarchy="secondary-gray"
                className="mt-[var(--spacing-lg)] w-full"
                onClick={() => setSubTab("month")}
              >
                Open Full Month Calendar
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {subTab === "matrix" ? (
        <div className="space-y-[var(--spacing-md)]">
          <p className="type-text-xs-regular text-[var(--text-tertiary)]">
            Drag and drop any task card across quadrants (or use quick Q1–Q4
            actions) to rebalance Urgent vs. Important priorities.
          </p>
          <div className="grid grid-cols-1 gap-[var(--spacing-lg)] md:grid-cols-2">
            {QUADRANTS.map((q) => {
              const items = matrixBuckets[q.id];
              const isDropTarget =
                dragOverQuadrant === q.id && draggedTaskId !== null;

              return (
                <section
                  key={q.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverQuadrant !== q.id) setDragOverQuadrant(q.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverQuadrant === q.id) setDragOverQuadrant(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDropQuadrant(q.id);
                  }}
                  className={cn(
                    "flex min-h-[260px] flex-col rounded-[var(--radius-xl)] border bg-[var(--bg-primary)] p-[var(--spacing-lg)] shadow-[var(--shadow-xs)] transition-colors",
                    isDropTarget
                      ? "border-[var(--border-brand-solid)] bg-[var(--bg-brand-primary)]/35"
                      : q.borderClass
                  )}
                >
                  <div className="mb-[var(--spacing-md)] flex items-start justify-between gap-2">
                    <div>
                      <h3 className="type-text-md-semibold text-[var(--text-primary)]">
                        {q.title}
                      </h3>
                      <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                        {q.subtitle}
                      </p>
                    </div>
                    <Badge size="sm" color={q.badgeColor}>
                      {items.length}
                    </Badge>
                  </div>

                  {items.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center rounded-[var(--radius-lg)] border border-dashed border-[var(--border-secondary)] p-4 text-center type-text-xs-regular text-[var(--text-quaternary)]">
                      Drop tasks here
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {items.map((t) => {
                        const proj = projectById.get(t.projectId);
                        return (
                          <div
                            key={t.id}
                            draggable
                            onDragStart={() => setDraggedTaskId(t.id)}
                            onDragEnd={() => {
                              setDraggedTaskId(null);
                              setDragOverQuadrant(null);
                            }}
                            className="flex cursor-grab items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)]/50 px-3 py-2 active:cursor-grabbing"
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-2">
                              <GripVertical className="h-3.5 w-3.5 shrink-0 text-[var(--text-quaternary)]" />
                              <button
                                type="button"
                                onClick={() => onToggleTask(t.id)}
                                aria-label="Complete task"
                                className="flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-xs)] border border-[var(--border-primary)] bg-[var(--bg-primary)] hover:border-[var(--border-brand)]"
                              >
                                {t.status === "done" ? (
                                  <Check className="h-3 w-3" />
                                ) : null}
                              </button>
                              <button
                                type="button"
                                onClick={() => onEditTask(t)}
                                className="min-w-0 flex-1 cursor-pointer text-left"
                              >
                                <p className="truncate type-text-sm-medium text-[var(--text-primary)]">
                                  {t.title}
                                </p>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 type-text-xs-regular text-[var(--text-tertiary)]">
                                  {proj ? <span>{proj.name}</span> : null}
                                  {t.dueDate ? (
                                    <span>· {formatLocalDate(t.dueDate)}</span>
                                  ) : null}
                                  {t.estimatedMinutes ? (
                                    <span>
                                      · {formatMinutesVerbose(t.estimatedMinutes)}
                                    </span>
                                  ) : null}
                                  {t.isTopPriority ? (
                                    <Star className="h-3 w-3 fill-[var(--utility-warning-500)] text-[var(--utility-warning-500)]" />
                                  ) : null}
                                </div>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      ) : null}

      {subTab === "month" ? (
        <TaskCalendarMonth
          tasks={tasks}
          todayIso={todayIso}
          hobbies={hobbies}
          hobbySessions={hobbySessions}
          onToggleTask={onToggleTask}
          onEditTask={onEditTask}
          onAddTaskForDate={onAddTaskForDate}
        />
      ) : null}
    </div>
  );
}
