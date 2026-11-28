"use client";

import {
  Award,
  CheckCircle2,
  Clock,
  Edit3,
  Flame,
  FolderOpen,
  Image as ImageIcon,
  Plus,
  Sparkles,
  Timer,
  Trash2,
  Upload,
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
import { formatLocalDate } from "@/lib/format";
import {
  HOBBY_CATEGORIES,
  TRACKING_MODE_META,
  type HobbyCategory,
  type HobbyProfile,
  type HobbySessionLog,
  type HobbyTrackingMode,
  type TrackerIconName,
} from "../../types/tracker";
import { compressImageToDataUrl } from "../../utils/media";
import {
  computeHobbyMastery,
  computeHobbyStreakStats,
  formatMinutesVerbose,
} from "../../utils/tracker";
import { TRACKER_ICON_OPTIONS, TrackerIcon } from "../icons";
import { HobbyDetailPanel } from "./hobby-detail-panel";

interface HobbiesViewProps {
  hobbies: HobbyProfile[];
  sessions: HobbySessionLog[];
  todayIso: string;
  weekStartsOn: 0 | 1 | 6;
  privacyMode: boolean;
  externalLogHobbyId: string | null;
  onClearExternalLogHobby: () => void;
  onAddHobby: (
    input: Omit<
      HobbyProfile,
      | "id"
      | "milestones"
      | "streakFreezesRemaining"
      | "skippedDates"
      | "createdAt"
    >
  ) => HobbyProfile;
  onUpdateHobby: (
    hobbyId: string,
    patch: Partial<Omit<HobbyProfile, "id" | "createdAt">>
  ) => void;
  onDeleteHobby: (hobbyId: string) => void;
  onLogSession: (input: Omit<HobbySessionLog, "id" | "createdAt">) => void;
  onDeleteSession: (sessionId: string) => void;
  onLoadSampleLogs: () => void;
  onStartFocusHobby: (hobbyId: string) => void;
  onToggleSkipDate: (hobbyId: string, dateIso: string) => void;
  onAddMilestone: (
    hobbyId: string,
    input: { title: string; targetValue: number; unitLabel: string }
  ) => void;
  onUpdateMilestoneValue: (
    hobbyId: string,
    milestoneId: string,
    nextVal: number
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
];

const MOOD_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: "1 · Drained",
  2: "2 · Slow",
  3: "3 · Steady",
  4: "4 · Energized",
  5: "5 · In Flow",
};

export function HobbiesView({
  hobbies,
  sessions,
  todayIso,
  weekStartsOn,
  privacyMode,
  externalLogHobbyId,
  onClearExternalLogHobby,
  onAddHobby,
  onUpdateHobby,
  onDeleteHobby,
  onLogSession,
  onDeleteSession,
  onLoadSampleLogs,
  onStartFocusHobby,
  onToggleSkipDate,
  onAddMilestone,
  onUpdateMilestoneValue,
  onDeleteMilestone,
  onAddChecklistItem,
  onToggleChecklistItem,
  onDeleteChecklistItem,
}: HobbiesViewProps) {
  const [selectedHobbyId, setSelectedHobbyId] = useState<string | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileModalKey, setProfileModalKey] = useState(0);
  const [editingHobby, setEditingHobby] = useState<HobbyProfile | null>(null);

  const [localLogHobbyId, setLocalLogHobbyId] = useState<string | null>(null);
  const [logModalKey, setLogModalKey] = useState(0);

  const activeLogHobbyId = externalLogHobbyId ?? localLogHobbyId;
  const activeLogHobby = useMemo(
    () => hobbies.find((h) => h.id === activeLogHobbyId) ?? hobbies[0] ?? null,
    [hobbies, activeLogHobbyId]
  );

  const selectedHobby = useMemo(
    () =>
      selectedHobbyId
        ? hobbies.find((h) => h.id === selectedHobbyId) ?? null
        : null,
    [hobbies, selectedHobbyId]
  );

  const hobbyById = useMemo(
    () => new Map(hobbies.map((h) => [h.id, h])),
    [hobbies]
  );

  const recentSessions = useMemo(
    () =>
      [...sessions]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 12),
    [sessions]
  );

  function openNewHobby() {
    setEditingHobby(null);
    setProfileModalKey((k) => k + 1);
    setProfileModalOpen(true);
  }

  function openEditHobby(hobby: HobbyProfile) {
    setEditingHobby(hobby);
    setProfileModalKey((k) => k + 1);
    setProfileModalOpen(true);
  }

  function openLogModal(hobbyId: string) {
    setLocalLogHobbyId(hobbyId);
    setLogModalKey((k) => k + 1);
  }

  function closeLogModal() {
    setLocalLogHobbyId(null);
    onClearExternalLogHobby();
  }

  function handleQuickCheckIn(hobby: HobbyProfile) {
    onLogSession({
      hobbyId: hobby.id,
      date: todayIso,
      durationMinutes:
        hobby.trackingMode === "time"
          ? Math.max(5, hobby.targetPerSession)
          : hobby.trackingMode === "habit"
            ? 15
            : 25,
      quantity:
        hobby.trackingMode === "quantity"
          ? Math.max(1, hobby.targetPerSession)
          : hobby.trackingMode === "habit"
            ? 1
            : undefined,
      moodRating: 4,
      source: "manual",
    });
  }

  return selectedHobby ? (
    <div className="space-y-[var(--spacing-2xl)]">
      <HobbyDetailPanel
        hobby={selectedHobby}
        sessions={sessions}
        todayIso={todayIso}
        weekStartsOn={weekStartsOn}
        privacyMode={privacyMode}
        onBack={() => setSelectedHobbyId(null)}
        onLogSession={() => openLogModal(selectedHobby.id)}
        onStartFocus={onStartFocusHobby}
        onToggleSkipDate={onToggleSkipDate}
        onAddMilestone={onAddMilestone}
        onUpdateMilestoneValue={(hobbyId, msId, nextVal) =>
          onUpdateMilestoneValue(hobbyId, msId, nextVal)
        }
        onDeleteMilestone={onDeleteMilestone}
        onAddChecklistItem={onAddChecklistItem}
        onToggleChecklistItem={onToggleChecklistItem}
        onDeleteChecklistItem={onDeleteChecklistItem}
        onDeleteSession={onDeleteSession}
      />

      {activeLogHobby ? (
        <HobbySessionModal
          key={`${logModalKey}-${activeLogHobby.id}`}
          open={Boolean(activeLogHobbyId)}
          hobbies={hobbies}
          initialHobby={activeLogHobby}
          todayIso={todayIso}
          onClose={closeLogModal}
          onSubmit={(payload) => {
            onLogSession(payload);
            closeLogModal();
          }}
        />
      ) : null}
    </div>
  ) : (
    <div className="space-y-[var(--spacing-2xl)]">
      {/* Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xl)] shadow-[var(--shadow-xs)]">
        <div>
          <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
            Hobbies, Skills & Mastery Profiles
          </h2>
          <p className="mt-1 type-text-sm-regular text-[var(--text-tertiary)]">
            Track practice by time, count/pages, or check-in with flexible
            weekly streaks and XP levels.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-[var(--spacing-sm)]">
          {sessions.length === 0 ? (
            <Button size="sm" hierarchy="secondary-gray" onClick={onLoadSampleLogs}>
              Load Sample Sessions
            </Button>
          ) : null}
          {hobbies.length > 0 ? (
            <Button
              size="sm"
              hierarchy="secondary-gray"
              onClick={() => openLogModal(hobbies[0].id)}
            >
              Log Practice
            </Button>
          ) : null}
          <Button
            size="sm"
            hierarchy="primary"
            iconLeading={<Plus className="h-4 w-4" />}
            onClick={openNewHobby}
          >
            New Hobby
          </Button>
        </div>
      </div>

      {/* Hobby Cards Grid */}
      {hobbies.length === 0 ? (
        <EmptyState
          icon={<Sparkles className="h-6 w-6" />}
          title="No hobbies added yet"
          description="Create your first hobby profile to start tracking practice streaks, milestones, and mastery XP."
          actions={
            <Button
              size="sm"
              hierarchy="primary"
              iconLeading={<Plus className="h-4 w-4" />}
              onClick={openNewHobby}
            >
              Add Hobby
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-[var(--spacing-xl)] md:grid-cols-2 xl:grid-cols-3">
          {hobbies.map((hobby) => {
            const hSessions = sessions.filter((s) => s.hobbyId === hobby.id);
            const streak = computeHobbyStreakStats(
              hobby,
              sessions,
              todayIso,
              weekStartsOn
            );
            const mastery = computeHobbyMastery(hobby, sessions);
            const checkedToday = hSessions.some((s) => s.date === todayIso);
            const activeMilestone = hobby.milestones.find((m) => !m.completed);
            const weeklyPct = Math.min(
              100,
              Math.round(
                (streak.sessionsThisWeek /
                  Math.max(1, hobby.weeklyFrequencyTarget)) *
                  100
              )
            );

            return (
              <section
                key={hobby.id}
                className="flex flex-col justify-between rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xl)] shadow-[var(--shadow-xs)]"
              >
                <div className="space-y-[var(--spacing-lg)]">
                  <div className="flex items-start justify-between gap-[var(--spacing-sm)]">
                    <div className="flex items-center gap-[var(--spacing-md)]">
                      <span className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--bg-brand-primary)] text-[var(--text-brand-secondary)]">
                        <TrackerIcon name={hobby.icon} className="h-5 w-5" />
                      </span>
                      <div>
                        <button
                          type="button"
                          onClick={() => setSelectedHobbyId(hobby.id)}
                          className="cursor-pointer text-left type-text-md-semibold text-[var(--text-primary)] hover:text-[var(--text-brand-secondary)]"
                        >
                          {hobby.name}
                        </button>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          <Badge size="sm" color={hobby.color}>
                            {hobby.category}
                          </Badge>
                          <span className="type-text-xs-medium text-[var(--text-quaternary)]">
                            {TRACKING_MODE_META[hobby.trackingMode].label}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        hierarchy="tertiary-gray"
                        title="Open workspace, milestones & heatmap"
                        onClick={() => setSelectedHobbyId(hobby.id)}
                        className="!px-2"
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        hierarchy="tertiary-gray"
                        title="Start Focus Timer"
                        onClick={() => onStartFocusHobby(hobby.id)}
                        className="!px-2"
                      >
                        <Timer className="h-3.5 w-3.5 text-[var(--text-brand-secondary)]" />
                      </Button>
                      <Button
                        size="sm"
                        hierarchy="tertiary-gray"
                        title="Edit hobby"
                        onClick={() => openEditHobby(hobby)}
                        className="!px-2"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        hierarchy="tertiary-gray"
                        destructive
                        title="Delete hobby"
                        onClick={() => onDeleteHobby(hobby.id)}
                        className="!px-2"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  {hobby.description ? (
                    <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                      {hobby.description}
                    </p>
                  ) : null}

                  {/* Weekly Target & Streak */}
                  <div className="rounded-[var(--radius-lg)] bg-[var(--bg-secondary)] p-[var(--spacing-md)]">
                    <div className="flex items-center justify-between type-text-xs-medium">
                      <span className="text-[var(--text-secondary)]">
                        Weekly Target ({streak.sessionsThisWeek}/
                        {hobby.weeklyFrequencyTarget} sessions)
                      </span>
                      <span className="inline-flex items-center gap-1 text-[var(--text-brand-secondary)]">
                        <Flame className="h-3.5 w-3.5" />
                        {streak.currentWeekStreak}w streak (best{" "}
                        {streak.bestWeekStreak}w)
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-tertiary)]">
                      <div
                        className="h-full rounded-full bg-[var(--bg-brand-solid)] transition-all"
                        style={{ width: `${weeklyPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Skill Mastery XP */}
                  <div>
                    <div className="mb-1 flex items-center justify-between type-text-xs-medium">
                      <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                        <Award className="h-3.5 w-3.5 text-[var(--text-brand-secondary)]" />
                        Lvl {mastery.level} · {mastery.title}
                      </span>
                      <span className="text-[var(--text-quaternary)]">
                        {mastery.xp} / {mastery.nextLevelXp} XP
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-tertiary)]">
                      <div
                        className="h-full rounded-full bg-[var(--utility-success-500)] transition-all"
                        style={{ width: `${mastery.progressPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Active Milestone Preview */}
                  {activeMilestone ? (
                    <div className="rounded-[var(--radius-md)] border border-[var(--border-secondary)] px-[var(--spacing-md)] py-[var(--spacing-sm)]">
                      <div className="flex items-center justify-between gap-2 type-text-xs-medium">
                        <span className="truncate text-[var(--text-primary)]">
                          Goal: {activeMilestone.title}
                        </span>
                        <span className="shrink-0 text-[var(--text-tertiary)]">
                          {activeMilestone.currentValue}/
                          {activeMilestone.targetValue}{" "}
                          {activeMilestone.unitLabel}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-tertiary)]">
                        <div
                          className="h-full rounded-full bg-[var(--utility-indigo-500)]"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round(
                                (activeMilestone.currentValue /
                                  Math.max(1, activeMilestone.targetValue)) *
                                  100
                              )
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Footer Actions */}
                <div className="mt-[var(--spacing-lg)] flex items-center justify-between gap-[var(--spacing-sm)] border-t border-[var(--border-secondary)] pt-[var(--spacing-md)]">
                  <span className="inline-flex items-center gap-1 type-text-xs-medium text-[var(--text-tertiary)]">
                    <Clock className="h-3.5 w-3.5" />
                    {streak.totalHours}h ({streak.totalSessions} logs)
                  </span>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      size="sm"
                      hierarchy="tertiary-gray"
                      onClick={() => setSelectedHobbyId(hobby.id)}
                    >
                      Milestones
                    </Button>
                    <Button
                      size="sm"
                      hierarchy={checkedToday ? "secondary-gray" : "primary"}
                      onClick={() => handleQuickCheckIn(hobby)}
                    >
                      {checkedToday ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-[var(--text-success-primary)]" />
                          +1 Check-In
                        </>
                      ) : (
                        <>
                          + {hobby.targetPerSession} {hobby.unitLabel}
                        </>
                      )}
                    </Button>
                    <Button
                      size="sm"
                      hierarchy="secondary-gray"
                      onClick={() => openLogModal(hobby.id)}
                    >
                      Journal
                    </Button>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Recent Session History */}
      <section className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xl)] shadow-[var(--shadow-xs)]">
        <div className="mb-[var(--spacing-md)] flex items-center justify-between">
          <h3 className="type-text-md-semibold text-[var(--text-primary)]">
            Recent Hobby Session Journal
          </h3>
          <span className="type-text-xs-medium text-[var(--text-tertiary)]">
            {sessions.length} total session{sessions.length === 1 ? "" : "s"}
          </span>
        </div>

        {recentSessions.length === 0 ? (
          <p className="py-[var(--spacing-lg)] text-center type-text-sm-regular text-[var(--text-tertiary)]">
            No sessions logged yet. Tap &ldquo;+ Check-In&rdquo; on any hobby or
            load sample history above to see XP & streaks update.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border-secondary)]">
            {recentSessions.map((session) => {
              const hobby = hobbyById.get(session.hobbyId);
              const milestone = hobby?.milestones.find(
                (m) => m.id === session.milestoneId
              );
              return (
                <div
                  key={session.id}
                  className="flex flex-wrap items-start justify-between gap-[var(--spacing-md)] py-[var(--spacing-md)]"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-[var(--spacing-md)]">
                    {session.photoDataUrl ? (
                      privacyMode ? (
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] text-[var(--text-quaternary)]">
                          <ImageIcon className="h-4 w-4" />
                        </div>
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={session.photoDataUrl}
                          alt="Hobby session progress"
                          className="h-12 w-12 shrink-0 rounded-[var(--radius-md)] border border-[var(--border-secondary)] object-cover"
                        />
                      )
                    ) : null}

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-[var(--spacing-sm)]">
                        {hobby ? (
                          <Badge size="sm" color={hobby.color}>
                            <TrackerIcon
                              name={hobby.icon}
                              className="mr-1 h-3 w-3"
                            />
                            {hobby.name}
                          </Badge>
                        ) : null}
                        <span className="type-text-xs-semibold text-[var(--text-primary)]">
                          {formatMinutesVerbose(session.durationMinutes)}
                          {session.quantity && hobby
                            ? ` · ${session.quantity} ${hobby.unitLabel}`
                            : ""}
                        </span>
                        <Badge size="sm" color="gray">
                          Mood {session.moodRating}/5
                        </Badge>
                        <span className="type-text-xs-regular text-[var(--text-quaternary)]">
                          {formatLocalDate(session.date)}
                        </span>
                      </div>
                      {milestone ? (
                        <p className="type-text-xs-medium text-[var(--text-brand-secondary)]">
                          Milestone: {milestone.title}
                        </p>
                      ) : null}
                      {session.reflection ? (
                        <p className="type-text-xs-regular text-[var(--text-secondary)]">
                          {privacyMode
                            ? "Reflection note hidden (Privacy Mode active)"
                            : session.reflection}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    hierarchy="tertiary-gray"
                    destructive
                    title="Delete session log"
                    onClick={() => onDeleteSession(session.id)}
                    className="!px-2"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <HobbyProfileModal
        key={profileModalKey}
        open={profileModalOpen}
        hobby={editingHobby}
        onClose={() => setProfileModalOpen(false)}
        onSave={(payload) => {
          if (editingHobby) {
            onUpdateHobby(editingHobby.id, payload);
          } else {
            onAddHobby(payload);
          }
          setProfileModalOpen(false);
        }}
      />

      {activeLogHobby ? (
        <HobbySessionModal
          key={`${logModalKey}-${activeLogHobby.id}`}
          open={Boolean(activeLogHobbyId)}
          hobbies={hobbies}
          initialHobby={activeLogHobby}
          todayIso={todayIso}
          onClose={closeLogModal}
          onSubmit={(payload) => {
            onLogSession(payload);
            closeLogModal();
          }}
        />
      ) : null}
    </div>
  );
}

function HobbyProfileModal({
  open,
  hobby,
  onClose,
  onSave,
}: {
  open: boolean;
  hobby: HobbyProfile | null;
  onClose: () => void;
  onSave: (
    input: Omit<
      HobbyProfile,
      | "id"
      | "milestones"
      | "streakFreezesRemaining"
      | "skippedDates"
      | "createdAt"
    >
  ) => void;
}) {
  const [name, setName] = useState(hobby?.name ?? "");
  const [category, setCategory] = useState<HobbyCategory>(
    hobby?.category ?? "Creative"
  );
  const [icon, setIcon] = useState<TrackerIconName>(hobby?.icon ?? "sparkles");
  const [color, setColor] = useState<BadgeColor>(hobby?.color ?? "brand");
  const [trackingMode, setTrackingMode] = useState<HobbyTrackingMode>(
    hobby?.trackingMode ?? "time"
  );
  const [unitLabel, setUnitLabel] = useState(hobby?.unitLabel ?? "mins");
  const [targetPerSession, setTargetPerSession] = useState(
    String(hobby?.targetPerSession ?? 30)
  );
  const [weeklyFrequencyTarget, setWeeklyFrequencyTarget] = useState(
    String(hobby?.weeklyFrequencyTarget ?? 3)
  );
  const [description, setDescription] = useState(hobby?.description ?? "");

  function handleSave() {
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave({
      name: trimmed,
      category,
      icon,
      color,
      trackingMode,
      unitLabel: unitLabel.trim() || "mins",
      targetPerSession: Math.max(1, Number(targetPerSession) || 1),
      weeklyFrequencyTarget: Math.min(
        7,
        Math.max(1, Number(weeklyFrequencyTarget) || 3)
      ),
      description: description.trim() || undefined,
    });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={hobby ? "Edit Hobby Profile" : "New Hobby Profile"}
      description="Choose how you want to track sessions and set a realistic weekly frequency target."
      maxWidthClass="max-w-lg"
      footer={
        <>
          <Button size="sm" hierarchy="secondary-gray" onClick={onClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            hierarchy="primary"
            disabled={!name.trim()}
            onClick={handleSave}
          >
            {hobby ? "Save Changes" : "Create Hobby"}
          </Button>
        </>
      }
    >
      <div className="space-y-[var(--spacing-lg)]">
        <Input
          label="Hobby Name"
          placeholder="e.g., Piano, Watercolor, Japanese"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <div className="grid grid-cols-1 gap-[var(--spacing-md)] sm:grid-cols-3">
          <Select
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value as HobbyCategory)}
          >
            {HOBBY_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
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
            label="Accent Color"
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

        <div className="grid grid-cols-1 gap-[var(--spacing-md)] sm:grid-cols-2">
          <Select
            label="Tracking Mode"
            value={trackingMode}
            onChange={(e) => {
              const mode = e.target.value as HobbyTrackingMode;
              setTrackingMode(mode);
              if (mode === "time") {
                setUnitLabel("mins");
                setTargetPerSession("30");
              } else if (mode === "quantity") {
                setUnitLabel("pages");
                setTargetPerSession("15");
              } else {
                setUnitLabel("check-in");
                setTargetPerSession("1");
              }
            }}
          >
            <option value="time">Time-Based (mins/hours)</option>
            <option value="quantity">Quantity / Count (pages, sketches)</option>
            <option value="habit">Habit Check-In (1x completion)</option>
          </Select>

          <Input
            label="Weekly Frequency Target (days/wk)"
            type="number"
            min="1"
            max="7"
            value={weeklyFrequencyTarget}
            onChange={(e) => setWeeklyFrequencyTarget(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-[var(--spacing-md)] sm:grid-cols-2">
          <Input
            label="Unit Label"
            placeholder="mins, pages, sketches"
            value={unitLabel}
            onChange={(e) => setUnitLabel(e.target.value)}
          />
          <Input
            label="Default Session Target"
            type="number"
            min="1"
            value={targetPerSession}
            onChange={(e) => setTargetPerSession(e.target.value)}
          />
        </div>

        <Input
          label="Description (optional)"
          placeholder="What are you working towards?"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
    </Modal>
  );
}

function HobbySessionModal({
  open,
  hobbies,
  initialHobby,
  todayIso,
  onClose,
  onSubmit,
}: {
  open: boolean;
  hobbies: HobbyProfile[];
  initialHobby: HobbyProfile;
  todayIso: string;
  onClose: () => void;
  onSubmit: (input: Omit<HobbySessionLog, "id" | "createdAt">) => void;
}) {
  const [hobbyId, setHobbyId] = useState(initialHobby.id);
  const selectedHobby =
    hobbies.find((h) => h.id === hobbyId) ?? initialHobby;

  const [date, setDate] = useState(todayIso);
  const [durationStr, setDurationStr] = useState(
    selectedHobby.trackingMode === "time"
      ? String(selectedHobby.targetPerSession)
      : "25"
  );
  const [quantityStr, setQuantityStr] = useState(
    selectedHobby.trackingMode === "quantity"
      ? String(selectedHobby.targetPerSession)
      : ""
  );
  const [milestoneId, setMilestoneId] = useState(
    selectedHobby.milestones.find((m) => !m.completed)?.id ?? ""
  );
  const [moodRating, setMoodRating] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [reflection, setReflection] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(
    undefined
  );
  const [photoProcessing, setPhotoProcessing] = useState(false);

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoProcessing(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      setPhotoDataUrl(compressed);
    } finally {
      setPhotoProcessing(false);
    }
  }

  function handleHobbyChange(newId: string) {
    setHobbyId(newId);
    const next = hobbies.find((h) => h.id === newId);
    if (next) {
      setDurationStr(
        next.trackingMode === "time" ? String(next.targetPerSession) : "25"
      );
      setQuantityStr(
        next.trackingMode === "quantity" ? String(next.targetPerSession) : ""
      );
      setMilestoneId(next.milestones.find((m) => !m.completed)?.id ?? "");
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Log Hobby Practice Session"
      description="Record practice duration, measurable progress, mood, and a quick reflection."
      maxWidthClass="max-w-lg"
      footer={
        <>
          <Button size="sm" hierarchy="secondary-gray" onClick={onClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            hierarchy="primary"
            onClick={() =>
              onSubmit({
                hobbyId: selectedHobby.id,
                milestoneId: milestoneId || undefined,
                date,
                durationMinutes: Math.max(1, Number(durationStr) || 15),
                quantity:
                  selectedHobby.trackingMode === "quantity"
                    ? Math.max(1, Number(quantityStr) || 1)
                    : undefined,
                moodRating,
                reflection: reflection.trim() || undefined,
                photoDataUrl,
                source: "manual",
              })
            }
          >
            Save Session Log
          </Button>
        </>
      }
    >
      <div className="space-y-[var(--spacing-lg)]">
        <div className="grid grid-cols-1 gap-[var(--spacing-md)] sm:grid-cols-2">
          <Select
            label="Hobby"
            value={selectedHobby.id}
            onChange={(e) => handleHobbyChange(e.target.value)}
          >
            {hobbies.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </Select>

          <Input
            label="Date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-[var(--spacing-md)] sm:grid-cols-2">
          <Input
            label="Duration (minutes)"
            type="number"
            min="1"
            value={durationStr}
            onChange={(e) => setDurationStr(e.target.value)}
          />
          {selectedHobby.trackingMode === "quantity" ? (
            <Input
              label={`Quantity (${selectedHobby.unitLabel})`}
              type="number"
              min="1"
              value={quantityStr}
              onChange={(e) => setQuantityStr(e.target.value)}
            />
          ) : (
            <Select
              label="Mood / Flow Rating"
              value={String(moodRating)}
              onChange={(e) =>
                setMoodRating(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)
              }
            >
              {([5, 4, 3, 2, 1] as const).map((m) => (
                <option key={m} value={String(m)}>
                  {MOOD_LABELS[m]}
                </option>
              ))}
            </Select>
          )}
        </div>

        {selectedHobby.trackingMode === "quantity" ? (
          <Select
            label="Mood / Flow Rating"
            value={String(moodRating)}
            onChange={(e) =>
              setMoodRating(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)
            }
          >
            {([5, 4, 3, 2, 1] as const).map((m) => (
              <option key={m} value={String(m)}>
                {MOOD_LABELS[m]}
              </option>
            ))}
          </Select>
        ) : null}

        {selectedHobby.milestones.length > 0 ? (
          <Select
            label="Link to Milestone / Book / Goal (optional)"
            value={milestoneId}
            onChange={(e) => setMilestoneId(e.target.value)}
          >
            <option value="">No specific milestone</option>
            {selectedHobby.milestones.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title} ({m.currentValue}/{m.targetValue} {m.unitLabel})
              </option>
            ))}
          </Select>
        ) : null}

        <div>
          <label className="mb-1.5 block type-text-sm-medium text-[var(--text-secondary)]">
            Session Reflection Notes
          </label>
          <textarea
            rows={3}
            value={reflection}
            onChange={(e) => setReflection(e.target.value)}
            placeholder="What clicked today? Any technique breakthroughs or notes for next session..."
            className="w-full rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-primary)] px-[var(--spacing-lg)] py-[var(--spacing-md)] type-text-sm-regular text-[var(--text-primary)] placeholder:text-[var(--text-placeholder)] focus:border-[var(--border-brand)] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block type-text-sm-medium text-[var(--text-secondary)]">
            Local Progress Photo (Optional, stored offline)
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 py-2 type-text-xs-medium text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]">
              <Upload className="h-3.5 w-3.5" />
              {photoProcessing ? "Compressing..." : "Attach Photo"}
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </label>
            {photoDataUrl ? (
              <div className="flex items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoDataUrl}
                  alt="Upload preview"
                  className="h-12 w-12 rounded-[var(--radius-md)] border border-[var(--border-secondary)] object-cover"
                />
                <Button
                  size="sm"
                  hierarchy="tertiary-gray"
                  onClick={() => setPhotoDataUrl(undefined)}
                >
                  Remove
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </Modal>
  );
}
