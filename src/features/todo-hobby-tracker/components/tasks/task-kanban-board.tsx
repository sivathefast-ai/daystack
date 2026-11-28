"use client";

import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Clock,
  GripVertical,
  ListChecks,
  Plus,
  Repeat,
  Star,
} from "lucide-react";
import { useState } from "react";
import { Badge, Button } from "@/components/ui";
import type { BadgeColor } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { formatLocalDate } from "@/lib/format";
import {
  PRIORITY_META,
  type TaskProject,
  type TaskStatus,
  type TodoTask,
} from "../../types/tracker";
import { formatMinutesVerbose, getSubtaskProgress } from "../../utils/tracker";

interface TaskKanbanBoardProps {
  tasks: TodoTask[];
  projects: TaskProject[];
  todayIso: string;
  onMoveStatus: (taskId: string, nextStatus: TaskStatus) => void;
  onEditTask: (task: TodoTask) => void;
  onNewTask: () => void;
}

const COLUMNS: Array<{
  id: TaskStatus;
  title: string;
  badgeColor: BadgeColor;
  emptyHint: string;
}> = [
  {
    id: "todo",
    title: "To Do",
    badgeColor: "gray",
    emptyHint: "Drop planned tasks here",
  },
  {
    id: "in_progress",
    title: "In Progress",
    badgeColor: "blue",
    emptyHint: "Drag active focus tasks here",
  },
  {
    id: "done",
    title: "Done",
    badgeColor: "success",
    emptyHint: "Drag completed tasks here",
  },
];

export function TaskKanbanBoard({
  tasks,
  projects,
  todayIso,
  onMoveStatus,
  onEditTask,
  onNewTask,
}: TaskKanbanBoardProps) {
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);

  const projectById = new Map(projects.map((p) => [p.id, p]));

  function handleDrop(columnId: TaskStatus) {
    if (dragTaskId) {
      onMoveStatus(dragTaskId, columnId);
    }
    setDragTaskId(null);
    setDragOverColumn(null);
  }

  return (
    <div className="grid grid-cols-1 gap-[var(--spacing-lg)] md:grid-cols-3">
      {COLUMNS.map((col) => {
        const colTasks = tasks.filter((t) => t.status === col.id);
        const isDropTarget = dragOverColumn === col.id && dragTaskId !== null;

        return (
          <div
            key={col.id}
            onDragOver={(e) => {
              e.preventDefault();
              if (dragOverColumn !== col.id) {
                setDragOverColumn(col.id);
              }
            }}
            onDragLeave={() => {
              if (dragOverColumn === col.id) {
                setDragOverColumn(null);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              handleDrop(col.id);
            }}
            className={cn(
              "flex min-h-[340px] flex-col rounded-[var(--radius-xl)] border bg-[var(--bg-secondary)] p-[var(--spacing-md)] transition-colors",
              isDropTarget
                ? "border-[var(--border-brand-solid)] bg-[var(--bg-brand-primary)]/40"
                : "border-[var(--border-secondary)]"
            )}
          >
            <div className="mb-[var(--spacing-md)] flex items-center justify-between px-1">
              <div className="flex items-center gap-[var(--spacing-sm)]">
                <span className="type-text-sm-semibold text-[var(--text-primary)]">
                  {col.title}
                </span>
                <Badge size="sm" color={col.badgeColor}>
                  {colTasks.length}
                </Badge>
              </div>
              {col.id === "todo" ? (
                <Button
                  size="sm"
                  hierarchy="tertiary-gray"
                  onClick={onNewTask}
                  className="!px-2"
                  title="Add task"
                >
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              ) : null}
            </div>

            <div className="flex-1 space-y-[var(--spacing-sm)]">
              {colTasks.length === 0 ? (
                <div className="flex h-36 items-center justify-center rounded-[var(--radius-lg)] border border-dashed border-[var(--border-secondary)] p-4 text-center type-text-xs-regular text-[var(--text-quaternary)]">
                  {col.emptyHint}
                </div>
              ) : (
                colTasks.map((task) => {
                  const pMeta = PRIORITY_META[task.priority];
                  const project = projectById.get(task.projectId);
                  const sub = getSubtaskProgress(task);
                  const isDone = task.status === "done";
                  const isOverdue =
                    !isDone && Boolean(task.dueDate && task.dueDate < todayIso);

                  return (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={() => setDragTaskId(task.id)}
                      onDragEnd={() => {
                        setDragTaskId(null);
                        setDragOverColumn(null);
                      }}
                      className={cn(
                        "cursor-grab rounded-[var(--radius-lg)] border bg-[var(--bg-primary)] p-[var(--spacing-md)] shadow-[var(--shadow-xs)] active:cursor-grabbing",
                        dragTaskId === task.id ? "opacity-60" : "",
                        isOverdue
                          ? "border-[var(--border-error-subtle)]"
                          : "border-[var(--border-secondary)]"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onEditTask(task)}
                          className="min-w-0 flex-1 cursor-pointer text-left"
                        >
                          <p
                            className={cn(
                              "type-text-sm-semibold break-words",
                              isDone
                                ? "text-[var(--text-quaternary)] line-through"
                                : "text-[var(--text-primary)]"
                            )}
                          >
                            {task.title}
                          </p>
                        </button>
                        <GripVertical className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-quaternary)]" />
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Badge size="sm" color={pMeta.badgeColor}>
                          {pMeta.shortLabel}
                        </Badge>
                        {task.isTopPriority && !isDone ? (
                          <Badge size="sm" color="warning">
                            <Star className="mr-0.5 h-2.5 w-2.5" />
                            MIT
                          </Badge>
                        ) : null}
                        {project ? (
                          <Badge size="sm" color={project.color}>
                            {project.name}
                          </Badge>
                        ) : null}
                        {task.recurrence.kind !== "none" ? (
                          <Badge size="sm" color="indigo">
                            <Repeat className="mr-0.5 h-2.5 w-2.5" />
                            {task.recurrence.kind}
                          </Badge>
                        ) : null}
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-secondary)] pt-2">
                        <div className="flex flex-wrap items-center gap-2 type-text-xs-medium text-[var(--text-tertiary)]">
                          {task.dueDate ? (
                            <span
                              className={cn(
                                "inline-flex items-center gap-1",
                                isOverdue ? "text-[var(--text-error-primary)]" : ""
                              )}
                            >
                              <Calendar className="h-3 w-3" />
                              {formatLocalDate(task.dueDate)}
                            </span>
                          ) : null}
                          {sub.total > 0 ? (
                            <span className="inline-flex items-center gap-1">
                              <ListChecks className="h-3 w-3" />
                              {sub.done}/{sub.total}
                            </span>
                          ) : null}
                          {task.estimatedMinutes ? (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {formatMinutesVerbose(task.estimatedMinutes)}
                            </span>
                          ) : null}
                        </div>

                        {/* Quick mobile/keyboard column move buttons */}
                        <div className="flex items-center gap-1">
                          {col.id !== "todo" ? (
                            <button
                              type="button"
                              onClick={() =>
                                onMoveStatus(
                                  task.id,
                                  col.id === "done" ? "in_progress" : "todo"
                                )
                              }
                              title="Move left"
                              className="cursor-pointer rounded-[var(--radius-xs)] border border-[var(--border-secondary)] p-1 text-[var(--text-tertiary)] hover:bg-[var(--bg-secondary)]"
                            >
                              <ArrowLeft className="h-3 w-3" />
                            </button>
                          ) : null}
                          {col.id !== "done" ? (
                            <button
                              type="button"
                              onClick={() =>
                                onMoveStatus(
                                  task.id,
                                  col.id === "todo" ? "in_progress" : "done"
                                )
                              }
                              title={
                                col.id === "in_progress"
                                  ? "Mark Done"
                                  : "Move to In Progress"
                              }
                              className="cursor-pointer rounded-[var(--radius-xs)] border border-[var(--border-secondary)] p-1 text-[var(--text-brand-secondary)] hover:bg-[var(--bg-brand-primary)]"
                            >
                              {col.id === "in_progress" ? (
                                <Check className="h-3 w-3" />
                              ) : (
                                <ArrowRight className="h-3 w-3" />
                              )}
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
