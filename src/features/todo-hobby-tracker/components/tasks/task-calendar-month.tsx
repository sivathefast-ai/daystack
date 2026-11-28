"use client";

import {
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Sparkles,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatLocalDate } from "@/lib/format";
import {
  PRIORITY_META,
  type HobbyProfile,
  type HobbySessionLog,
  type TodoTask,
} from "../../types/tracker";
import { formatMinutesVerbose } from "../../utils/tracker";

interface TaskCalendarMonthProps {
  tasks: TodoTask[];
  todayIso: string;
  hobbies?: HobbyProfile[];
  hobbySessions?: HobbySessionLog[];
  onToggleTask: (taskId: string) => void;
  onEditTask: (task: TodoTask) => void;
  onAddTaskForDate: (dateIso: string) => void;
}

const WEEKDAY_HEADERS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function formatMonthLabel(yearMonth: string): string {
  const [y, m] = yearMonth.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, 1);
  return dt.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

function shiftMonth(yearMonth: string, delta: number): string {
  const [y, m] = yearMonth.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1 + delta, 1);
  const nextY = dt.getFullYear();
  const nextM = String(dt.getMonth() + 1).padStart(2, "0");
  return `${nextY}-${nextM}`;
}

export function TaskCalendarMonth({
  tasks,
  todayIso,
  hobbies = [],
  hobbySessions = [],
  onToggleTask,
  onEditTask,
  onAddTaskForDate,
}: TaskCalendarMonthProps) {
  const [monthCursor, setMonthCursor] = useState(todayIso.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const hobbyMap = useMemo(
    () => new Map(hobbies.map((h) => [h.id, h])),
    [hobbies]
  );

  const tasksByDate = useMemo(() => {
    const map = new Map<string, TodoTask[]>();
    for (const t of tasks) {
      if (!t.dueDate) continue;
      const list = map.get(t.dueDate) ?? [];
      list.push(t);
      map.set(t.dueDate, list);
    }
    return map;
  }, [tasks]);

  const sessionsByDate = useMemo(() => {
    const map = new Map<string, HobbySessionLog[]>();
    for (const s of hobbySessions) {
      const list = map.get(s.date) ?? [];
      list.push(s);
      map.set(s.date, list);
    }
    return map;
  }, [hobbySessions]);

  const calendarCells = useMemo(() => {
    const [year, month] = monthCursor.split("-").map(Number);
    const firstOfMonth = new Date(year, month - 1, 1);
    const mondayOffset = (firstOfMonth.getDay() + 6) % 7;
    const gridStart = new Date(year, month - 1, 1 - mondayOffset);

    const cells: Array<{
      iso: string;
      dayNum: number;
      inMonth: boolean;
    }> = [];

    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      const iso = `${y}-${m}-${day}`;
      cells.push({
        iso,
        dayNum: d.getDate(),
        inMonth: `${y}-${m}` === monthCursor,
      });
    }
    return cells;
  }, [monthCursor]);

  const selectedTasks = tasksByDate.get(selectedDate) ?? [];
  const selectedSessions = sessionsByDate.get(selectedDate) ?? [];

  return (
    <div className="grid grid-cols-1 gap-[var(--spacing-xl)] xl:grid-cols-12">
      {/* Month Grid */}
      <div className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-lg)] shadow-[var(--shadow-xs)] xl:col-span-8">
        <div className="mb-[var(--spacing-md)] flex flex-wrap items-center justify-between gap-2">
          <h3 className="type-text-md-semibold text-[var(--text-primary)]">
            {formatMonthLabel(monthCursor)}
          </h3>
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              hierarchy="secondary-gray"
              onClick={() => {
                setMonthCursor(todayIso.slice(0, 7));
                setSelectedDate(todayIso);
              }}
            >
              Today
            </Button>
            <Button
              size="sm"
              hierarchy="secondary-gray"
              onClick={() => setMonthCursor((m) => shiftMonth(m, -1))}
              className="!px-2"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              size="sm"
              hierarchy="secondary-gray"
              onClick={() => setMonthCursor((m) => shiftMonth(m, 1))}
              className="!px-2"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAY_HEADERS.map((wd) => (
            <div
              key={wd}
              className="py-1.5 type-text-xs-semibold text-[var(--text-quaternary)]"
            >
              {wd}
            </div>
          ))}

          {calendarCells.map((cell) => {
            const dayTasks = tasksByDate.get(cell.iso) ?? [];
            const daySessions = sessionsByDate.get(cell.iso) ?? [];
            const isToday = cell.iso === todayIso;
            const isSelected = cell.iso === selectedDate;

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => setSelectedDate(cell.iso)}
                className={cn(
                  "flex min-h-[76px] cursor-pointer flex-col items-stretch justify-between rounded-[var(--radius-md)] border p-1.5 text-left transition-colors",
                  isSelected
                    ? "border-[var(--border-brand-solid)] bg-[var(--bg-brand-primary)]/45"
                    : "border-[var(--border-secondary)] bg-[var(--bg-primary)] hover:bg-[var(--bg-secondary)]",
                  !cell.inMonth ? "opacity-45" : ""
                )}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={cn(
                      "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 type-text-xs-semibold",
                      isToday
                        ? "bg-[var(--bg-brand-solid)] text-[var(--text-white)]"
                        : "text-[var(--text-secondary)]"
                    )}
                  >
                    {cell.dayNum}
                  </span>
                  {daySessions.length > 0 ? (
                    <span
                      title={`${daySessions.length} hobby session(s)`}
                      className="inline-flex items-center gap-0.5 type-text-xs-medium text-[var(--text-brand-secondary)]"
                    >
                      <Sparkles className="h-2.5 w-2.5" />
                      {daySessions.length}
                    </span>
                  ) : null}
                </div>

                <div className="mt-1 space-y-0.5">
                  {dayTasks.slice(0, 2).map((t) => (
                    <div
                      key={t.id}
                      className={cn(
                        "truncate rounded px-1 py-0.5 text-[10px] font-medium leading-tight",
                        t.status === "done"
                          ? "bg-[var(--bg-secondary)] text-[var(--text-quaternary)] line-through"
                          : t.priority === "p1"
                            ? "bg-[var(--utility-error-50)] text-[var(--utility-error-700)]"
                            : t.priority === "p2"
                              ? "bg-[var(--utility-warning-50)] text-[var(--utility-warning-700)]"
                              : "bg-[var(--utility-brand-50)] text-[var(--utility-brand-700)]"
                      )}
                    >
                      {t.title}
                    </div>
                  ))}
                  {dayTasks.length > 2 ? (
                    <div className="px-1 text-[10px] font-medium text-[var(--text-quaternary)]">
                      +{dayTasks.length - 2} more
                    </div>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Agenda */}
      <div className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-lg)] shadow-[var(--shadow-xs)] xl:col-span-4">
        <div className="mb-[var(--spacing-md)] flex items-center justify-between gap-2">
          <div>
            <p className="type-text-xs-medium text-[var(--text-quaternary)]">
              Selected Day
            </p>
            <h4 className="type-text-md-semibold text-[var(--text-primary)]">
              {formatLocalDate(selectedDate)}
            </h4>
          </div>
          <Button
            size="sm"
            hierarchy="primary"
            iconLeading={<Plus className="h-3.5 w-3.5" />}
            onClick={() => onAddTaskForDate(selectedDate)}
          >
            Add Task
          </Button>
        </div>

        <div className="space-y-[var(--spacing-lg)]">
          <div>
            <p className="mb-2 type-text-xs-semibold uppercase tracking-wide text-[var(--text-quaternary)]">
              Scheduled Tasks ({selectedTasks.length})
            </p>
            {selectedTasks.length === 0 ? (
              <p className="rounded-[var(--radius-md)] bg-[var(--bg-secondary)] p-3 type-text-xs-regular text-[var(--text-tertiary)]">
                No tasks scheduled for this date.
              </p>
            ) : (
              <div className="space-y-2">
                {selectedTasks.map((t) => {
                  const isDone = t.status === "done";
                  const pMeta = PRIORITY_META[t.priority];
                  return (
                    <div
                      key={t.id}
                      className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--border-secondary)] p-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTask(t.id)}
                        className={cn(
                          "mt-0.5 flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-[var(--radius-xs)] border",
                          isDone
                            ? "border-[var(--bg-brand-solid)] bg-[var(--bg-brand-solid)] text-[var(--text-white)]"
                            : "border-[var(--border-primary)] bg-[var(--bg-primary)]"
                        )}
                      >
                        {isDone ? <Check className="h-3 w-3" /> : null}
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditTask(t)}
                        className="min-w-0 flex-1 cursor-pointer text-left"
                      >
                        <p
                          className={cn(
                            "type-text-xs-semibold break-words",
                            isDone
                              ? "text-[var(--text-quaternary)] line-through"
                              : "text-[var(--text-primary)]"
                          )}
                        >
                          {t.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <Badge size="sm" color={pMeta.badgeColor}>
                            {pMeta.shortLabel}
                          </Badge>
                          {t.dueTime ? (
                            <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                              {t.dueTime}
                            </span>
                          ) : null}
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {selectedSessions.length > 0 ? (
            <div>
              <p className="mb-2 type-text-xs-semibold uppercase tracking-wide text-[var(--text-quaternary)]">
                Hobby Activity ({selectedSessions.length})
              </p>
              <div className="space-y-2">
                {selectedSessions.map((s) => {
                  const h = hobbyMap.get(s.hobbyId);
                  return (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded-[var(--radius-md)] bg-[var(--bg-secondary)] px-3 py-2"
                    >
                      <span className="type-text-xs-semibold text-[var(--text-primary)]">
                        {h?.name ?? "Hobby Practice"}
                      </span>
                      <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                        {formatMinutesVerbose(s.durationMinutes)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
