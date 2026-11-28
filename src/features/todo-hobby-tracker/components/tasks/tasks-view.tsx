"use client";

import {
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Edit3,
  FolderPlus,
  Inbox,
  Kanban,
  Layers,
  List,
  ListChecks,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Sun,
  Tag,
  Timer,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Modal,
  Select,
} from "@/components/ui";
import type { BadgeColor } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { formatLocalDate } from "@/lib/format";
import {
  PRIORITY_META,
  type TaskLayoutMode,
  type TaskPriority,
  type TaskProject,
  type TaskStatus,
  type TodoTask,
  type TrackerIconName,
} from "../../types/tracker";
import {
  computeNextRecurrenceDate,
  formatMinutesVerbose,
  getSubtaskProgress,
} from "../../utils/tracker";
import { TRACKER_ICON_OPTIONS, TrackerIcon } from "../icons";
import { TaskCalendarMonth } from "./task-calendar-month";
import { TaskKanbanBoard } from "./task-kanban-board";

type SmartViewId = "my_day" | "inbox" | "all" | "completed";
type SortMode = "smart" | "due" | "priority" | "newest";

interface TasksViewProps {
  projects: TaskProject[];
  tasks: TodoTask[];
  todayIso: string;
  defaultLayout: TaskLayoutMode;
  showCompletedTasks: boolean;
  onOpenNewTask: (defaultProjectId?: string, initialDueDate?: string) => void;
  onEditTask: (task: TodoTask) => void;
  onDuplicateTask: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onToggleTask: (taskId: string) => void;
  onSetTaskStatus: (taskId: string, nextStatus: TaskStatus) => void;
  onStartFocusTask?: (taskId: string) => void;
  onUpdateTask: (
    taskId: string,
    patch: Partial<Omit<TodoTask, "id" | "createdAt">>
  ) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onAddSubtask: (taskId: string, title: string) => void;
  onDeleteSubtask: (taskId: string, subtaskId: string) => void;
  onAddProject: (input: {
    name: string;
    color: BadgeColor;
    icon: TrackerIconName;
  }) => TaskProject;
  onDeleteProject: (projectId: string) => void;
  onAddSection: (projectId: string, title: string) => void;
  onToggleSectionCollapsed: (projectId: string, sectionId: string) => void;
}

const COLOR_OPTIONS: Array<{ value: BadgeColor; label: string }> = [
  { value: "brand", label: "Indigo Brand" },
  { value: "blue", label: "Blue" },
  { value: "indigo", label: "Indigo" },
  { value: "purple", label: "Purple" },
  { value: "pink", label: "Pink" },
  { value: "success", label: "Green" },
  { value: "warning", label: "Amber" },
  { value: "orange", label: "Orange" },
  { value: "gray", label: "Slate" },
];

export function TasksView({
  projects,
  tasks,
  todayIso,
  defaultLayout,
  showCompletedTasks,
  onOpenNewTask,
  onEditTask,
  onDuplicateTask,
  onDeleteTask,
  onToggleTask,
  onSetTaskStatus,
  onStartFocusTask,
  onUpdateTask,
  onToggleSubtask,
  onAddSubtask,
  onDeleteSubtask,
  onAddProject,
  onDeleteProject,
  onAddSection,
  onToggleSectionCollapsed,
}: TasksViewProps) {
  const [smartView, setSmartView] = useState<SmartViewId>("my_day");
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    null
  );
  const [layoutOverride, setLayoutOverride] = useState<TaskLayoutMode | null>(
    null
  );
  const layout = layoutOverride ?? defaultLayout;
  const [sortBy, setSortBy] = useState<SortMode>("smart");
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "all">(
    "all"
  );
  const [tagFilter, setTagFilter] = useState<string>("all");
  const [expandedTaskIds, setExpandedTaskIds] = useState<
    Record<string, boolean>
  >({});
  const [subtaskDrafts, setSubtaskDrafts] = useState<Record<string, string>>(
    {}
  );

  // Add List modal state
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [projectModalKey, setProjectModalKey] = useState(0);

  // Inline Add Section state
  const [sectionDraft, setSectionDraft] = useState("");

  const projectById = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );

  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    for (const t of tasks) {
      for (const tag of t.tags) {
        tagSet.add(tag);
      }
    }
    return Array.from(tagSet).sort((a, b) => a.localeCompare(b));
  }, [tasks]);

  const counts = useMemo(() => {
    let myDay = 0;
    let inbox = 0;
    let allActive = 0;
    let completed = 0;
    for (const t of tasks) {
      if (t.status === "done") {
        completed++;
        continue;
      }
      allActive++;
      if (t.projectId === "proj-inbox") inbox++;
      if (
        t.isMyDay ||
        t.dueDate === todayIso ||
        (t.dueDate && t.dueDate < todayIso)
      ) {
        myDay++;
      }
    }
    return { myDay, inbox, allActive, completed };
  }, [tasks, todayIso]);

  const matchesScopeAndFilters = (
    t: TodoTask,
    includeDone: boolean
  ): boolean => {
    if (selectedProjectId) {
      if (t.projectId !== selectedProjectId) return false;
      if (!includeDone && t.status === "done") return false;
    } else if (smartView === "completed") {
      if (t.status !== "done") return false;
    } else {
      if (!includeDone && t.status === "done") return false;
      if (smartView === "inbox" && t.projectId !== "proj-inbox") return false;
      if (
        smartView === "my_day" &&
        !t.isMyDay &&
        t.dueDate !== todayIso &&
        !(t.dueDate && t.dueDate < todayIso)
      ) {
        return false;
      }
    }

    if (priorityFilter !== "all" && t.priority !== priorityFilter) {
      return false;
    }
    if (tagFilter !== "all" && !t.tags.includes(tagFilter)) {
      return false;
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      const hay =
        `${t.title} ${t.notes ?? ""} ${t.tags.join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  };

  const sortTasks = (list: TodoTask[]): TodoTask[] =>
    [...list].sort((a, b) => {
      if (smartView === "completed" && !selectedProjectId) {
        return (b.completedAt ?? b.createdAt).localeCompare(
          a.completedAt ?? a.createdAt
        );
      }
      if (sortBy === "due") {
        return (a.dueDate ?? "9999-99-99").localeCompare(
          b.dueDate ?? "9999-99-99"
        );
      }
      if (sortBy === "priority") {
        return PRIORITY_META[a.priority].order - PRIORITY_META[b.priority].order;
      }
      if (sortBy === "newest") {
        return b.createdAt.localeCompare(a.createdAt);
      }
      if (a.isTopPriority !== b.isTopPriority) {
        return a.isTopPriority ? -1 : 1;
      }
      const pa = PRIORITY_META[a.priority].order;
      const pb = PRIORITY_META[b.priority].order;
      if (pa !== pb) return pa - pb;
      return (a.dueDate ?? "9999-99-99").localeCompare(
        b.dueDate ?? "9999-99-99"
      );
    });

  const filteredTasks = useMemo(
    () =>
      sortTasks(
        tasks.filter((t) => matchesScopeAndFilters(t, showCompletedTasks))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      tasks,
      selectedProjectId,
      smartView,
      todayIso,
      priorityFilter,
      tagFilter,
      searchQuery,
      sortBy,
      showCompletedTasks,
    ]
  );

  const boardAndCalendarTasks = useMemo(
    () => sortTasks(tasks.filter((t) => matchesScopeAndFilters(t, true))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      tasks,
      selectedProjectId,
      smartView,
      todayIso,
      priorityFilter,
      tagFilter,
      searchQuery,
      sortBy,
    ]
  );

  const activeProject = selectedProjectId
    ? projectById.get(selectedProjectId) ?? null
    : null;

  const groupedBySection = useMemo(() => {
    if (!activeProject) return null;
    const sortedSections = [...activeProject.sections].sort(
      (a, b) => a.order - b.order
    );
    const unsectioned = filteredTasks.filter((t) => !t.sectionId);
    const groups = sortedSections.map((sec) => ({
      section: sec,
      items: filteredTasks.filter((t) => t.sectionId === sec.id),
    }));
    return { unsectioned, groups };
  }, [activeProject, filteredTasks]);

  function toggleExpanded(taskId: string) {
    setExpandedTaskIds((prev) => ({
      ...prev,
      [taskId]: !prev[taskId],
    }));
  }

  function handleAddSubtaskSubmit(taskId: string) {
    const draft = (subtaskDrafts[taskId] ?? "").trim();
    if (!draft) return;
    onAddSubtask(taskId, draft);
    setSubtaskDrafts((prev) => ({ ...prev, [taskId]: "" }));
    setExpandedTaskIds((prev) => ({ ...prev, [taskId]: true }));
  }

  function handleAddSectionSubmit() {
    if (!activeProject) return;
    const trimmed = sectionDraft.trim();
    if (!trimmed) return;
    onAddSection(activeProject.id, trimmed);
    setSectionDraft("");
  }

  function renderTaskRow(task: TodoTask) {
    const isDone = task.status === "done";
    const isOverdue = !isDone && Boolean(task.dueDate && task.dueDate < todayIso);
    const project = projectById.get(task.projectId);
    const subProgress = getSubtaskProgress(task);
    const isExpanded =
      expandedTaskIds[task.id] ?? (task.subtasks.length > 0 && !isDone);
    const pMeta = PRIORITY_META[task.priority];

    return (
      <div
        key={task.id}
        className={cn(
          "rounded-[var(--radius-xl)] border bg-[var(--bg-primary)] p-[var(--spacing-lg)] shadow-[var(--shadow-xs)] transition-colors",
          isOverdue
            ? "border-[var(--border-error-subtle)]"
            : "border-[var(--border-secondary)]"
        )}
      >
        <div className="flex items-start gap-[var(--spacing-md)]">
          <button
            type="button"
            onClick={() => onToggleTask(task.id)}
            aria-label={isDone ? "Mark task incomplete" : "Complete task"}
            className={cn(
              "mt-[2px] flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-xs)] border transition-colors",
              isDone
                ? "border-[var(--bg-brand-solid)] bg-[var(--bg-brand-solid)] text-[var(--text-white)]"
                : "border-[var(--border-primary)] bg-[var(--bg-primary)] hover:border-[var(--border-brand)]"
            )}
          >
            {isDone ? <Check className="h-3.5 w-3.5" /> : null}
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-[var(--spacing-sm)]">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-[var(--spacing-sm)]">
                  <span
                    className={cn(
                      "type-text-sm-semibold break-words",
                      isDone
                        ? "text-[var(--text-quaternary)] line-through"
                        : "text-[var(--text-primary)]"
                    )}
                  >
                    {task.title}
                  </span>
                  <Badge size="sm" color={pMeta.badgeColor}>
                    {pMeta.shortLabel}
                  </Badge>
                  {task.isTopPriority && !isDone ? (
                    <Badge size="sm" color="warning">
                      MIT
                    </Badge>
                  ) : null}
                  {task.isMyDay && !isDone ? (
                    <Badge size="sm" color="blue-light">
                      My Day
                    </Badge>
                  ) : null}
                  {task.recurrence.kind !== "none" ? (
                    <Badge
                      size="sm"
                      color="indigo"
                      title={(() => {
                        const nextIso = computeNextRecurrenceDate(
                          task.dueDate ?? todayIso,
                          task.recurrence
                        );
                        return nextIso
                          ? `Next occurrence on completion: ${formatLocalDate(nextIso)}`
                          : "Recurring task";
                      })()}
                    >
                      <Repeat className="mr-1 h-3 w-3" />
                      {task.recurrence.kind}
                    </Badge>
                  ) : null}
                </div>

                {task.notes ? (
                  <p className="mt-1 line-clamp-2 type-text-xs-regular text-[var(--text-tertiary)]">
                    {task.notes}
                  </p>
                ) : null}

                <div className="mt-[var(--spacing-sm)] flex flex-wrap items-center gap-[var(--spacing-sm)]">
                  {project ? (
                    <Badge size="sm" color={project.color}>
                      <TrackerIcon name={project.icon} className="mr-1 h-3 w-3" />
                      {project.name}
                    </Badge>
                  ) : null}

                  {task.dueDate ? (
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-1.5 py-0.5 type-text-xs-medium",
                        isOverdue
                          ? "bg-[var(--bg-error-secondary)] text-[var(--text-error-primary)]"
                          : "bg-[var(--bg-secondary)] text-[var(--text-tertiary)]"
                      )}
                    >
                      <Calendar className="h-3 w-3" />
                      {isOverdue ? "Overdue: " : ""}
                      {formatLocalDate(task.dueDate)}
                      {task.dueTime ? ` · ${task.dueTime}` : ""}
                    </span>
                  ) : null}

                  {task.estimatedMinutes ? (
                    <span className="inline-flex items-center gap-1 type-text-xs-medium text-[var(--text-quaternary)]">
                      <Clock className="h-3 w-3" />
                      {formatMinutesVerbose(task.estimatedMinutes)}
                    </span>
                  ) : null}

                  {subProgress.total > 0 ? (
                    <button
                      type="button"
                      onClick={() => toggleExpanded(task.id)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--bg-secondary)] px-1.5 py-0.5 type-text-xs-medium text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]"
                    >
                      <ListChecks className="h-3 w-3" />
                      {subProgress.done}/{subProgress.total}
                    </button>
                  ) : null}

                  {task.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setTagFilter(tag)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-[var(--radius-full)] border border-[var(--border-secondary)] px-2 py-0.5 type-text-xs-medium text-[var(--text-tertiary)] hover:border-[var(--border-brand)] hover:text-[var(--text-brand-secondary)]"
                    >
                      <Tag className="h-2.5 w-2.5" />#{tag}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {!isDone ? (
                  <>
                    <Button
                      size="sm"
                      hierarchy="tertiary-gray"
                      title={
                        task.isTopPriority
                          ? "Remove from Top 3 Priorities"
                          : "Pin as Top Priority (MIT)"
                      }
                      onClick={() =>
                        onUpdateTask(task.id, {
                          isTopPriority: !task.isTopPriority,
                        })
                      }
                      className="!px-2"
                    >
                      <Star
                        className={cn(
                          "h-3.5 w-3.5",
                          task.isTopPriority
                            ? "fill-[var(--utility-warning-500)] text-[var(--utility-warning-500)]"
                            : "text-[var(--text-quaternary)]"
                        )}
                      />
                    </Button>
                    <Button
                      size="sm"
                      hierarchy="tertiary-gray"
                      title={
                        task.isMyDay ? "Remove from My Day" : "Add to My Day"
                      }
                      onClick={() =>
                        onUpdateTask(task.id, { isMyDay: !task.isMyDay })
                      }
                      className="!px-2"
                    >
                      <Sun
                        className={cn(
                          "h-3.5 w-3.5",
                          task.isMyDay
                            ? "text-[var(--text-brand-secondary)]"
                            : "text-[var(--text-quaternary)]"
                        )}
                      />
                    </Button>
                    {onStartFocusTask ? (
                      <Button
                        size="sm"
                        hierarchy="tertiary-gray"
                        title="Start Focus Timer on this task"
                        onClick={() => onStartFocusTask(task.id)}
                        className="!px-2"
                      >
                        <Timer className="h-3.5 w-3.5 text-[var(--text-brand-secondary)]" />
                      </Button>
                    ) : null}
                  </>
                ) : (
                  <Button
                    size="sm"
                    hierarchy="secondary-gray"
                    title="Restore task to To-Do"
                    onClick={() => onSetTaskStatus(task.id, "todo")}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restore
                  </Button>
                )}

                <Button
                  size="sm"
                  hierarchy="tertiary-gray"
                  title="Subtasks"
                  onClick={() => toggleExpanded(task.id)}
                  className="!px-2"
                >
                  {isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </Button>
                <Button
                  size="sm"
                  hierarchy="tertiary-gray"
                  title="Edit task"
                  onClick={() => onEditTask(task)}
                  className="!px-2"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="sm"
                  hierarchy="tertiary-gray"
                  title="Duplicate task"
                  onClick={() => onDuplicateTask(task.id)}
                  className="!px-2"
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="sm"
                  hierarchy="tertiary-gray"
                  destructive
                  title="Delete task"
                  onClick={() => onDeleteTask(task.id)}
                  className="!px-2"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            {isExpanded ? (
              <div className="mt-[var(--spacing-md)] border-t border-[var(--border-secondary)] pt-[var(--spacing-md)]">
                {subProgress.total > 0 ? (
                  <div className="mb-[var(--spacing-sm)]">
                    <div className="mb-1 flex items-center justify-between type-text-xs-medium text-[var(--text-tertiary)]">
                      <span>Checklist Progress</span>
                      <span>
                        {subProgress.done}/{subProgress.total} ({subProgress.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-tertiary)]">
                      <div
                        className="h-full rounded-full bg-[var(--bg-brand-solid)] transition-all"
                        style={{ width: `${subProgress.pct}%` }}
                      />
                    </div>
                  </div>
                ) : null}

                <div className="space-y-1.5">
                  {task.subtasks.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center gap-[var(--spacing-sm)] rounded-[var(--radius-md)] px-2 py-1 hover:bg-[var(--bg-secondary)]"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleSubtask(task.id, sub.id)}
                        className={cn(
                          "flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-xs)] border",
                          sub.completed
                            ? "border-[var(--bg-brand-solid)] bg-[var(--bg-brand-solid)] text-[var(--text-white)]"
                            : "border-[var(--border-primary)] bg-[var(--bg-primary)]"
                        )}
                      >
                        {sub.completed ? <Check className="h-3 w-3" /> : null}
                      </button>
                      <span
                        className={cn(
                          "flex-1 type-text-xs-medium",
                          sub.completed
                            ? "text-[var(--text-quaternary)] line-through"
                            : "text-[var(--text-secondary)]"
                        )}
                      >
                        {sub.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteSubtask(task.id, sub.id)}
                        className="cursor-pointer text-[var(--text-quaternary)] hover:text-[var(--text-error-primary)]"
                        aria-label="Remove subtask"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>

                {!isDone ? (
                  <div className="mt-2 flex items-center gap-[var(--spacing-sm)]">
                    <Input
                      inputSize="sm"
                      placeholder="Add a subtask..."
                      value={subtaskDrafts[task.id] ?? ""}
                      onChange={(e) =>
                        setSubtaskDrafts((prev) => ({
                          ...prev,
                          [task.id]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddSubtaskSubmit(task.id);
                        }
                      }}
                    />
                    <Button
                      size="sm"
                      hierarchy="secondary-gray"
                      onClick={() => handleAddSubtaskSubmit(task.id)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-[var(--spacing-xl)] lg:grid-cols-12">
      {/* Left Smart Views & Projects Sidebar */}
      <aside className="space-y-[var(--spacing-xl)] lg:col-span-3">
        <div className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-lg)] shadow-[var(--shadow-xs)]">
          <p className="mb-[var(--spacing-sm)] type-text-xs-semibold uppercase tracking-wide text-[var(--text-quaternary)]">
            Smart Views
          </p>
          <div className="space-y-1">
            {(
              [
                {
                  id: "my_day" as SmartViewId,
                  label: "My Day / Today",
                  icon: Sun,
                  count: counts.myDay,
                },
                {
                  id: "inbox" as SmartViewId,
                  label: "Inbox",
                  icon: Inbox,
                  count: counts.inbox,
                },
                {
                  id: "all" as SmartViewId,
                  label: "All Active",
                  icon: Layers,
                  count: counts.allActive,
                },
                {
                  id: "completed" as SmartViewId,
                  label: "Completed",
                  icon: Sparkles,
                  count: counts.completed,
                },
              ] as const
            ).map((item) => {
              const active = !selectedProjectId && smartView === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedProjectId(null);
                    setSmartView(item.id);
                  }}
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-between rounded-[var(--radius-md)] border px-[var(--spacing-md)] py-[var(--spacing-sm)] type-text-sm-medium transition-colors",
                    active
                      ? "border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)] text-[var(--utility-brand-700)]"
                      : "border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"
                  )}
                >
                  <span className="flex items-center gap-[var(--spacing-sm)]">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  <span
                    className={cn(
                      "type-text-xs-semibold",
                      active
                        ? "text-[var(--utility-brand-700)]/80"
                        : "text-[var(--text-quaternary)]"
                    )}
                  >
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-lg)] shadow-[var(--shadow-xs)]">
          <div className="mb-[var(--spacing-sm)] flex items-center justify-between">
            <p className="type-text-xs-semibold uppercase tracking-wide text-[var(--text-quaternary)]">
              Lists & Projects
            </p>
            <Button
              size="sm"
              hierarchy="tertiary-gray"
              onClick={() => {
                setProjectModalKey((k) => k + 1);
                setProjectModalOpen(true);
              }}
              title="Create new list"
              className="!px-2"
            >
              <FolderPlus className="h-3.5 w-3.5" />
            </Button>
          </div>
          <div className="space-y-1">
            {projects.map((proj) => {
              const active = selectedProjectId === proj.id;
              const openCount = tasks.filter(
                (t) => t.projectId === proj.id && t.status !== "done"
              ).length;
              return (
                <div
                  key={proj.id}
                  className={cn(
                    "flex items-center justify-between rounded-[var(--radius-md)] border px-[var(--spacing-md)] py-[var(--spacing-sm)] transition-colors",
                    active
                      ? "border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)] text-[var(--utility-brand-700)]"
                      : "border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedProjectId(proj.id)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-[var(--spacing-sm)] text-left type-text-sm-medium"
                  >
                    <TrackerIcon name={proj.icon} className="h-4 w-4 shrink-0" />
                    <span className="truncate">{proj.name}</span>
                  </button>
                  <div className="flex items-center gap-1.5">
                    <span className="type-text-xs-semibold text-[var(--text-quaternary)]">
                      {openCount}
                    </span>
                    {!proj.isSystem ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedProjectId === proj.id) {
                            setSelectedProjectId(null);
                          }
                          onDeleteProject(proj.id);
                        }}
                        title="Delete list"
                        className="cursor-pointer text-[var(--text-quaternary)] hover:text-[var(--text-error-primary)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Main Task Area */}
      <div className="space-y-[var(--spacing-lg)] lg:col-span-9">
        <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-lg)] shadow-[var(--shadow-xs)]">
          <div>
            <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
              {activeProject
                ? activeProject.name
                : smartView === "my_day"
                  ? "My Day / Today"
                  : smartView === "inbox"
                    ? "Inbox"
                    : smartView === "completed"
                      ? "Completed Archive"
                      : "All Active Tasks"}
            </h2>
            <p className="type-text-xs-regular text-[var(--text-tertiary)]">
              {filteredTasks.length} task{filteredTasks.length === 1 ? "" : "s"}{" "}
              matching current filters
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-[var(--spacing-sm)]">
            <div className="inline-flex rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-0.5">
              {(
                [
                  { id: "list" as TaskLayoutMode, label: "List", icon: List },
                  { id: "board" as TaskLayoutMode, label: "Board", icon: Kanban },
                  {
                    id: "calendar" as TaskLayoutMode,
                    label: "Calendar",
                    icon: Calendar,
                  },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const active = layout === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLayoutOverride(opt.id)}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1 rounded-[var(--radius-sm)] px-2.5 py-1 type-text-xs-medium transition-colors",
                      active
                        ? "bg-[var(--bg-primary)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
                        : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <Button
              size="sm"
              hierarchy="primary"
              iconLeading={<Plus className="h-4 w-4" />}
              onClick={() =>
                onOpenNewTask(
                  activeProject?.id ??
                    (smartView === "inbox" ? "proj-inbox" : "proj-personal")
                )
              }
            >
              New Task
            </Button>
          </div>
        </div>

        {/* Search, Filter & Sort Strip */}
        <div className="grid grid-cols-1 gap-[var(--spacing-md)] sm:grid-cols-12">
          <div className="sm:col-span-5">
            <Input
              inputSize="sm"
              placeholder="Search tasks, notes, or tags..."
              iconLeading={<Search className="h-4 w-4" />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <Select
              compact
              value={priorityFilter}
              onChange={(e) =>
                setPriorityFilter(e.target.value as TaskPriority | "all")
              }
            >
              <option value="all">All Priorities</option>
              <option value="p1">P1 Urgent</option>
              <option value="p2">P2 High</option>
              <option value="p3">P3 Medium</option>
              <option value="p4">P4 Low</option>
            </Select>
          </div>
          <div className="sm:col-span-3">
            <Select
              compact
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
            >
              <option value="all">All Tags</option>
              {allTags.map((tag) => (
                <option key={tag} value={tag}>
                  #{tag}
                </option>
              ))}
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Select
              compact
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
            >
              <option value="smart">Sort: Smart</option>
              <option value="due">Sort: Due Date</option>
              <option value="priority">Sort: Priority</option>
              <option value="newest">Sort: Newest</option>
            </Select>
          </div>
        </div>

        {/* Section Builder when inside a Project */}
        {activeProject ? (
          <div className="flex flex-wrap items-center gap-[var(--spacing-sm)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-md)] py-[var(--spacing-sm)]">
            <Input
              inputSize="sm"
              className="max-w-xs"
              placeholder="Add collapsible section to this list..."
              value={sectionDraft}
              onChange={(e) => setSectionDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddSectionSubmit();
                }
              }}
            />
            <Button
              size="sm"
              hierarchy="secondary-gray"
              onClick={handleAddSectionSubmit}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Section
            </Button>
          </div>
        ) : null}

        {/* Task Views: Board, Calendar, or List */}
        {layout === "board" ? (
          <TaskKanbanBoard
            tasks={boardAndCalendarTasks}
            projects={projects}
            todayIso={todayIso}
            onMoveStatus={onSetTaskStatus}
            onEditTask={onEditTask}
            onNewTask={() =>
              onOpenNewTask(
                activeProject?.id ??
                  (smartView === "inbox" ? "proj-inbox" : "proj-personal")
              )
            }
          />
        ) : layout === "calendar" ? (
          <TaskCalendarMonth
            tasks={boardAndCalendarTasks}
            todayIso={todayIso}
            onToggleTask={onToggleTask}
            onEditTask={onEditTask}
            onAddTaskForDate={(dateIso) =>
              onOpenNewTask(
                activeProject?.id ??
                  (smartView === "inbox" ? "proj-inbox" : "proj-personal"),
                dateIso
              )
            }
          />
        ) : filteredTasks.length === 0 ? (
          <EmptyState
            icon={<ListChecks className="h-6 w-6" />}
            title="No tasks match this view"
            description="Create a new task or adjust your filters to see matching items."
            actions={
              <Button
                size="sm"
                hierarchy="primary"
                iconLeading={<Plus className="h-4 w-4" />}
                onClick={() => onOpenNewTask(activeProject?.id ?? "proj-inbox")}
              >
                Create Task
              </Button>
            }
          />
        ) : groupedBySection ? (
          <div className="space-y-[var(--spacing-xl)]">
            {groupedBySection.unsectioned.length > 0 ? (
              <div className="space-y-[var(--spacing-sm)]">
                {groupedBySection.unsectioned.map((t) => renderTaskRow(t))}
              </div>
            ) : null}

            {groupedBySection.groups.map(({ section, items }) => (
              <div key={section.id} className="space-y-[var(--spacing-sm)]">
                <button
                  type="button"
                  onClick={() =>
                    onToggleSectionCollapsed(activeProject!.id, section.id)
                  }
                  className="flex w-full cursor-pointer items-center justify-between rounded-[var(--radius-md)] bg-[var(--bg-secondary)] px-[var(--spacing-md)] py-[var(--spacing-sm)] text-left"
                >
                  <span className="flex items-center gap-[var(--spacing-sm)] type-text-sm-semibold text-[var(--text-primary)]">
                    {section.collapsed ? (
                      <ChevronRight className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                    {section.title}
                  </span>
                  <Badge size="sm" color="gray">
                    {items.length}
                  </Badge>
                </button>
                {!section.collapsed ? (
                  items.length > 0 ? (
                    <div className="space-y-[var(--spacing-sm)] pl-2">
                      {items.map((t) => renderTaskRow(t))}
                    </div>
                  ) : (
                    <p className="px-4 py-2 type-text-xs-regular text-[var(--text-quaternary)]">
                      No active tasks in this section yet.
                    </p>
                  )
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-[var(--spacing-sm)]">
            {filteredTasks.map((t) => renderTaskRow(t))}
          </div>
        )}
      </div>

      <NewProjectModal
        key={projectModalKey}
        open={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        onCreate={(payload) => {
          const created = onAddProject(payload);
          setSelectedProjectId(created.id);
          setProjectModalOpen(false);
        }}
      />
    </div>
  );
}

function NewProjectModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (input: {
    name: string;
    color: BadgeColor;
    icon: TrackerIconName;
  }) => void;
}) {
  const [name, setName] = useState("");
  const [color, setColor] = useState<BadgeColor>("brand");
  const [icon, setIcon] = useState<TrackerIconName>("folder");

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New Task List / Project"
      description="Create a color-coded list with custom icon and collapsible sections."
      maxWidthClass="max-w-md"
      footer={
        <>
          <Button size="sm" hierarchy="secondary-gray" onClick={onClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            hierarchy="primary"
            disabled={!name.trim()}
            onClick={() =>
              onCreate({
                name: name.trim(),
                color,
                icon,
              })
            }
          >
            Create List
          </Button>
        </>
      }
    >
      <div className="space-y-[var(--spacing-lg)]">
        <Input
          label="List Name"
          placeholder="e.g., Home Renovation, Side Project"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-[var(--spacing-md)]">
          <Select
            label="Icon"
            value={icon}
            onChange={(e) => setIcon(e.target.value as TrackerIconName)}
          >
            {TRACKER_ICON_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
          <Select
            label="Color"
            value={color}
            onChange={(e) => setColor(e.target.value as BadgeColor)}
          >
            {COLOR_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>
      </div>
    </Modal>
  );
}
