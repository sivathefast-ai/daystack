"use client";

import {
  ArrowLeft,
  Award,
  Check,
  Flame,
  Image as ImageIcon,
  Plus,
  Snowflake,
  Timer,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, Input } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatLocalDate } from "@/lib/format";
import {
  TRACKING_MODE_META,
  type HobbyProfile,
  type HobbySessionLog,
} from "../../types/tracker";
import {
  computeHobbyMastery,
  computeHobbyStreakStats,
  formatMinutesVerbose,
} from "../../utils/tracker";
import { TrackerIcon } from "../icons";
import {
  ActivityHeatmap,
  type HeatmapDayEntry,
} from "../shared/activity-heatmap";

interface HobbyDetailPanelProps {
  hobby: HobbyProfile;
  sessions: HobbySessionLog[];
  todayIso: string;
  weekStartsOn: 0 | 1 | 6;
  privacyMode: boolean;
  onBack: () => void;
  onLogSession: () => void;
  onStartFocus: (hobbyId: string) => void;
  onToggleSkipDate: (hobbyId: string, dateIso: string) => void;
  onAddMilestone: (
    hobbyId: string,
    input: { title: string; targetValue: number; unitLabel: string }
  ) => void;
  onUpdateMilestoneValue: (
    hobbyId: string,
    milestoneId: string,
    nextVal: number,
    completed?: boolean
  ) => void;
  onDeleteMilestone: (hobbyId: string, milestoneId: string) => void;
  onAddChecklistItem: (
    hobbyId: string,
    milestoneId: string,
    title: string
  ) => void;
  onToggleChecklistItem: (
    hobbyId: string,
    milestoneId: string,
    itemId: string
  ) => void;
  onDeleteChecklistItem: (
    hobbyId: string,
    milestoneId: string,
    itemId: string
  ) => void;
  onDeleteSession: (sessionId: string) => void;
}

export function HobbyDetailPanel({
  hobby,
  sessions,
  todayIso,
  weekStartsOn,
  privacyMode,
  onBack,
  onLogSession,
  onStartFocus,
  onToggleSkipDate,
  onAddMilestone,
  onUpdateMilestoneValue,
  onDeleteMilestone,
  onAddChecklistItem,
  onToggleChecklistItem,
  onDeleteChecklistItem,
  onDeleteSession,
}: HobbyDetailPanelProps) {
  const [msTitle, setMsTitle] = useState("");
  const [msTarget, setMsTarget] = useState("100");
  const [msUnit, setMsUnit] = useState(
    hobby.trackingMode === "quantity" ? hobby.unitLabel : "mins"
  );
  const [checkDrafts, setCheckDrafts] = useState<Record<string, string>>({});

  const hobbySessions = useMemo(
    () =>
      sessions
        .filter((s) => s.hobbyId === hobby.id)
        .sort(
          (a, b) =>
            b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
        ),
    [sessions, hobby.id]
  );

  const streak = useMemo(
    () => computeHobbyStreakStats(hobby, sessions, todayIso, weekStartsOn),
    [hobby, sessions, todayIso, weekStartsOn]
  );

  const mastery = useMemo(
    () => computeHobbyMastery(hobby, sessions),
    [hobby, sessions]
  );

  const heatmapEntries = useMemo<HeatmapDayEntry[]>(() => {
    const byDate = new Map<string, HeatmapDayEntry>();
    for (const skip of hobby.skippedDates) {
      byDate.set(skip, { date: skip, minutes: 0, count: 0, isFreeze: true });
    }
    for (const s of hobbySessions) {
      const prev = byDate.get(s.date) ?? {
        date: s.date,
        minutes: 0,
        count: 0,
      };
      byDate.set(s.date, {
        ...prev,
        minutes: prev.minutes + s.durationMinutes,
        count: prev.count + 1,
      });
    }
    return Array.from(byDate.values());
  }, [hobby.skippedDates, hobbySessions]);

  const isTodayFrozen = hobby.skippedDates.includes(todayIso);

  function handleCreateMilestone(e: React.FormEvent) {
    e.preventDefault();
    if (!msTitle.trim()) return;
    onAddMilestone(hobby.id, {
      title: msTitle.trim(),
      targetValue: Math.max(1, Number(msTarget) || 10),
      unitLabel: msUnit.trim() || "units",
    });
    setMsTitle("");
  }

  return (
    <div className="space-y-[var(--spacing-2xl)]">
      {/* Header Card */}
      <section className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xl)] shadow-[var(--shadow-xs)]">
        <div className="flex flex-wrap items-start justify-between gap-[var(--spacing-lg)]">
          <div className="flex items-start gap-[var(--spacing-md)]">
            <Button
              size="sm"
              hierarchy="secondary-gray"
              onClick={onBack}
              className="!px-2.5"
              title="Back to all hobbies"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[var(--radius-xl)] bg-[var(--bg-brand-primary)] text-[var(--text-brand-secondary)]">
              <TrackerIcon name={hobby.icon} className="h-6 w-6" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="type-text-xl-semibold text-[var(--text-primary)]">
                  {hobby.name}
                </h2>
                <Badge size="sm" color={hobby.color}>
                  {hobby.category}
                </Badge>
                <Badge size="sm" color="gray">
                  {TRACKING_MODE_META[hobby.trackingMode].label}
                </Badge>
              </div>
              {hobby.description ? (
                <p className="mt-1 type-text-sm-regular text-[var(--text-tertiary)]">
                  {hobby.description}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              hierarchy={isTodayFrozen ? "secondary-color" : "secondary-gray"}
              disabled={!isTodayFrozen && hobby.streakFreezesRemaining <= 0}
              onClick={() => onToggleSkipDate(hobby.id, todayIso)}
              iconLeading={<Snowflake className="h-4 w-4" />}
              title="Use a streak freeze for today so rest days do not break your weekly goal"
            >
              {isTodayFrozen
                ? "Unfreeze Today"
                : `Freeze Today (${hobby.streakFreezesRemaining} left)`}
            </Button>
            <Button
              size="sm"
              hierarchy="secondary-gray"
              iconLeading={<Timer className="h-4 w-4" />}
              onClick={() => onStartFocus(hobby.id)}
            >
              Start Focus
            </Button>
            <Button
              size="sm"
              hierarchy="primary"
              iconLeading={<Plus className="h-4 w-4" />}
              onClick={onLogSession}
            >
              Log Session
            </Button>
          </div>
        </div>

        {/* Metrics & Heatmap */}
        <div className="mt-[var(--spacing-xl)] grid grid-cols-2 gap-[var(--spacing-md)] sm:grid-cols-4">
          <div className="rounded-[var(--radius-lg)] bg-[var(--bg-secondary)] p-[var(--spacing-md)]">
            <p className="type-text-xs-medium text-[var(--text-tertiary)]">
              Weekly Target
            </p>
            <p className="mt-1 type-text-lg-semibold text-[var(--text-primary)]">
              {streak.sessionsThisWeek} / {hobby.weeklyFrequencyTarget}
            </p>
          </div>
          <div className="rounded-[var(--radius-lg)] bg-[var(--bg-secondary)] p-[var(--spacing-md)]">
            <p className="type-text-xs-medium text-[var(--text-tertiary)]">
              Weekly Streak
            </p>
            <p className="mt-1 flex items-center gap-1 type-text-lg-semibold text-[var(--text-brand-secondary)]">
              <Flame className="h-4 w-4" />
              {streak.currentWeekStreak}w (best {streak.bestWeekStreak}w)
            </p>
          </div>
          <div className="rounded-[var(--radius-lg)] bg-[var(--bg-secondary)] p-[var(--spacing-md)]">
            <p className="type-text-xs-medium text-[var(--text-tertiary)]">
              Skill Mastery
            </p>
            <p className="mt-1 flex items-center gap-1 type-text-lg-semibold text-[var(--text-primary)]">
              <Award className="h-4 w-4 text-[var(--text-brand-secondary)]" />
              Lvl {mastery.level} · {mastery.title}
            </p>
          </div>
          <div className="rounded-[var(--radius-lg)] bg-[var(--bg-secondary)] p-[var(--spacing-md)]">
            <p className="type-text-xs-medium text-[var(--text-tertiary)]">
              Total Logged
            </p>
            <p className="mt-1 type-text-lg-semibold text-[var(--text-primary)]">
              {streak.totalHours}h · {streak.totalSessions} logs
            </p>
          </div>
        </div>

        <div className="mt-[var(--spacing-xl)] border-t border-[var(--border-secondary)] pt-[var(--spacing-lg)]">
          <ActivityHeatmap
            todayIso={todayIso}
            entries={heatmapEntries}
            title={`${hobby.name} Practice Heatmap`}
          />
        </div>
      </section>

      {/* Milestones / Books / Projects */}
      <section className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xl)] shadow-[var(--shadow-xs)]">
        <div className="mb-[var(--spacing-lg)]">
          <h3 className="type-text-md-semibold text-[var(--text-primary)]">
            Projects, Books & Milestones
          </h3>
          <p className="type-text-xs-regular text-[var(--text-tertiary)]">
            Track specific goals inside {hobby.name} with quantitative progress
            bars and nested checklists.
          </p>
        </div>

        <form
          onSubmit={handleCreateMilestone}
          className="mb-[var(--spacing-xl)] grid grid-cols-1 gap-[var(--spacing-sm)] rounded-[var(--radius-lg)] bg-[var(--bg-secondary)] p-[var(--spacing-md)] sm:grid-cols-12"
        >
          <div className="sm:col-span-5">
            <Input
              inputSize="sm"
              placeholder='Milestone title (e.g., "Read Atomic Habits")'
              value={msTitle}
              onChange={(e) => setMsTitle(e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <Input
              inputSize="sm"
              type="number"
              min="1"
              placeholder="Target"
              value={msTarget}
              onChange={(e) => setMsTarget(e.target.value)}
            />
          </div>
          <div className="sm:col-span-3">
            <Input
              inputSize="sm"
              placeholder="Unit (pages, songs)"
              value={msUnit}
              onChange={(e) => setMsUnit(e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <Button
              type="submit"
              size="sm"
              hierarchy="primary"
              className="w-full"
              disabled={!msTitle.trim()}
            >
              Add Goal
            </Button>
          </div>
        </form>

        {hobby.milestones.length === 0 ? (
          <p className="py-4 text-center type-text-sm-regular text-[var(--text-tertiary)]">
            No milestones yet. Add a book, song, or practice project above.
          </p>
        ) : (
          <div className="space-y-[var(--spacing-md)]">
            {hobby.milestones.map((ms) => {
              const pct = Math.min(
                100,
                Math.round((ms.currentValue / Math.max(1, ms.targetValue)) * 100)
              );
              const draft = checkDrafts[ms.id] ?? "";
              return (
                <div
                  key={ms.id}
                  className="rounded-[var(--radius-lg)] border border-[var(--border-secondary)] p-[var(--spacing-lg)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="type-text-sm-semibold text-[var(--text-primary)]">
                        {ms.title}
                      </span>
                      <Badge size="sm" color={ms.completed ? "success" : "brand"}>
                        {ms.completed ? "Completed" : `${pct}%`}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        hierarchy="secondary-gray"
                        onClick={() =>
                          onUpdateMilestoneValue(
                            hobby.id,
                            ms.id,
                            Math.max(0, ms.currentValue - 1)
                          )
                        }
                        className="!px-2.5"
                      >
                        -1
                      </Button>
                      <span className="min-w-[84px] text-center type-text-xs-semibold text-[var(--text-secondary)]">
                        {ms.currentValue} / {ms.targetValue} {ms.unitLabel}
                      </span>
                      <Button
                        size="sm"
                        hierarchy="secondary-gray"
                        onClick={() =>
                          onUpdateMilestoneValue(
                            hobby.id,
                            ms.id,
                            ms.currentValue + 1
                          )
                        }
                        className="!px-2.5"
                      >
                        +1
                      </Button>
                      <Button
                        size="sm"
                        hierarchy="tertiary-gray"
                        destructive
                        onClick={() => onDeleteMilestone(hobby.id, ms.id)}
                        className="!px-2"
                        title="Delete milestone"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-tertiary)]">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        ms.completed
                          ? "bg-[var(--utility-success-500)]"
                          : "bg-[var(--bg-brand-solid)]"
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {/* Nested Checklist */}
                  <div className="mt-[var(--spacing-md)] space-y-1.5">
                    {ms.checklist.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2 py-1 hover:bg-[var(--bg-secondary)]"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onToggleChecklistItem(hobby.id, ms.id, item.id)
                          }
                          className="flex flex-1 cursor-pointer items-center gap-2 text-left"
                        >
                          <span
                            className={cn(
                              "flex h-4 w-4 shrink-0 items-center justify-center rounded-[var(--radius-xs)] border",
                              item.completed
                                ? "border-[var(--bg-brand-solid)] bg-[var(--bg-brand-solid)] text-[var(--text-white)]"
                                : "border-[var(--border-primary)] bg-[var(--bg-primary)]"
                            )}
                          >
                            {item.completed ? <Check className="h-3 w-3" /> : null}
                          </span>
                          <span
                            className={cn(
                              "type-text-xs-medium",
                              item.completed
                                ? "text-[var(--text-quaternary)] line-through"
                                : "text-[var(--text-secondary)]"
                            )}
                          >
                            {item.title}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onDeleteChecklistItem(hobby.id, ms.id, item.id)
                          }
                          className="cursor-pointer text-[var(--text-quaternary)] hover:text-[var(--text-error-primary)]"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}

                    <div className="mt-2 flex items-center gap-2">
                      <Input
                        inputSize="sm"
                        placeholder="Add milestone step..."
                        value={draft}
                        onChange={(e) =>
                          setCheckDrafts((prev) => ({
                            ...prev,
                            [ms.id]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            if (!draft.trim()) return;
                            onAddChecklistItem(hobby.id, ms.id, draft);
                            setCheckDrafts((prev) => ({ ...prev, [ms.id]: "" }));
                          }
                        }}
                      />
                      <Button
                        size="sm"
                        hierarchy="secondary-gray"
                        onClick={() => {
                          if (!draft.trim()) return;
                          onAddChecklistItem(hobby.id, ms.id, draft);
                          setCheckDrafts((prev) => ({ ...prev, [ms.id]: "" }));
                        }}
                      >
                        Add Step
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Hobby Sessions & Photos */}
      <section className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xl)] shadow-[var(--shadow-xs)]">
        <h3 className="mb-[var(--spacing-md)] type-text-md-semibold text-[var(--text-primary)]">
          Session Journal & Progress Photos ({hobbySessions.length})
        </h3>

        {hobbySessions.length === 0 ? (
          <p className="py-4 text-center type-text-sm-regular text-[var(--text-tertiary)]">
            No sessions logged for {hobby.name} yet.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border-secondary)]">
            {hobbySessions.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-start justify-between gap-[var(--spacing-md)] py-[var(--spacing-md)]"
              >
                <div className="flex min-w-0 flex-1 items-start gap-[var(--spacing-md)]">
                  {s.photoDataUrl ? (
                    privacyMode ? (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] text-[var(--text-quaternary)]">
                        <ImageIcon className="h-5 w-5" />
                      </div>
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={s.photoDataUrl}
                        alt={`${hobby.name} progress`}
                        className="h-16 w-16 shrink-0 rounded-[var(--radius-md)] border border-[var(--border-secondary)] object-cover"
                      />
                    )
                  ) : null}

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="type-text-sm-semibold text-[var(--text-primary)]">
                        {formatMinutesVerbose(s.durationMinutes)}
                        {s.quantity ? ` · ${s.quantity} ${hobby.unitLabel}` : ""}
                      </span>
                      <Badge size="sm" color="gray">
                        Mood {s.moodRating}/5
                      </Badge>
                      {s.source === "timer" ? (
                        <Badge size="sm" color="indigo">
                          Focus Timer
                        </Badge>
                      ) : null}
                      <span className="type-text-xs-regular text-[var(--text-quaternary)]">
                        {formatLocalDate(s.date)}
                      </span>
                    </div>
                    {s.reflection ? (
                      <p className="type-text-xs-regular text-[var(--text-secondary)]">
                        {privacyMode
                          ? "Journal note hidden (Privacy Mode active)"
                          : s.reflection}
                      </p>
                    ) : null}
                  </div>
                </div>

                <Button
                  size="sm"
                  hierarchy="tertiary-gray"
                  destructive
                  onClick={() => onDeleteSession(s.id)}
                  className="!px-2"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
