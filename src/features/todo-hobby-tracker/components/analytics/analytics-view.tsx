"use client";

import {
  Award,
  BarChart3,
  CheckCircle2,
  Clock,
  EyeOff,
  Flame,
  Image as ImageIcon,
  TrendingUp,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  Badge,
  EmptyState,
  MetricCard,
  Select,
  Tabs,
} from "@/components/ui";
import { formatLocalDate } from "@/lib/format";
import type { TodoHobbyStoreData } from "../../types/tracker";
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

interface AnalyticsViewProps {
  data: TodoHobbyStoreData;
  todayIso: string;
}

type RangeFilter = "weekly" | "monthly" | "all";
type AnalyticsTab = "insights" | "gallery";

const PIE_PALETTE = [
  "var(--utility-brand-500)",
  "var(--utility-indigo-500)",
  "var(--utility-success-500)",
  "var(--utility-warning-500)",
  "var(--utility-pink-500)",
  "var(--utility-blue-500)",
  "var(--utility-orange-500)",
];

const WEEKDAY_ORDER = [
  { dow: 1, label: "Mon" },
  { dow: 2, label: "Tue" },
  { dow: 3, label: "Wed" },
  { dow: 4, label: "Thu" },
  { dow: 5, label: "Fri" },
  { dow: 6, label: "Sat" },
  { dow: 0, label: "Sun" },
];

function subtractDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
  dt.setDate(dt.getDate() - days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function AnalyticsView({ data, todayIso }: AnalyticsViewProps) {
  const [activeTab, setActiveTab] = useState<AnalyticsTab>("insights");
  const [range, setRange] = useState<RangeFilter>("monthly");
  const [galleryHobbyFilter, setGalleryHobbyFilter] = useState<string>("all");

  const { hobbies, hobbySessions, tasks, focusHistory, preferences } = data;

  const hobbyById = useMemo(
    () => new Map(hobbies.map((h) => [h.id, h])),
    [hobbies]
  );

  // Unified activity heatmap entries (Tasks completed + Hobby logs + Focus sessions)
  const unifiedHeatmapEntries = useMemo<HeatmapDayEntry[]>(() => {
    const map = new Map<string, HeatmapDayEntry>();
    for (const s of hobbySessions) {
      const prev = map.get(s.date) ?? { date: s.date, minutes: 0, count: 0 };
      map.set(s.date, {
        date: s.date,
        minutes: prev.minutes + s.durationMinutes,
        count: prev.count + 1,
      });
    }
    for (const t of tasks) {
      if (t.status === "done" && t.completedAt) {
        const d = t.completedAt.slice(0, 10);
        const prev = map.get(d) ?? { date: d, minutes: 0, count: 0 };
        map.set(d, {
          date: d,
          minutes: prev.minutes + Math.max(10, t.timeSpentMinutes || 15),
          count: prev.count + 1,
        });
      }
    }
    for (const f of focusHistory) {
      if (f.targetType !== "hobby") {
        const d = f.completedAt.slice(0, 10);
        const prev = map.get(d) ?? { date: d, minutes: 0, count: 0 };
        map.set(d, {
          date: d,
          minutes: prev.minutes + f.durationMinutes,
          count: prev.count + 1,
        });
      }
    }
    return Array.from(map.values());
  }, [hobbySessions, tasks, focusHistory]);

  // Filtered hobby sessions for selected range
  const rangeStartIso = useMemo(() => {
    if (range === "weekly") return subtractDaysIso(todayIso, 6);
    if (range === "monthly") return subtractDaysIso(todayIso, 29);
    return "0000-01-01";
  }, [range, todayIso]);

  const timePerHobby = useMemo(() => {
    const minsMap = new Map<string, number>();
    for (const s of hobbySessions) {
      if (s.date < rangeStartIso) continue;
      minsMap.set(s.hobbyId, (minsMap.get(s.hobbyId) ?? 0) + s.durationMinutes);
    }
    const rows = hobbies
      .map((h, idx) => ({
        hobby: h,
        minutes: minsMap.get(h.id) ?? 0,
        fill: PIE_PALETTE[idx % PIE_PALETTE.length],
      }))
      .sort((a, b) => b.minutes - a.minutes);
    const totalMinutes = rows.reduce((acc, r) => acc + r.minutes, 0);
    return { rows, totalMinutes };
  }, [hobbies, hobbySessions, rangeStartIso]);

  // Donut segments calculation
  const donutSegments = useMemo(() => {
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    const total = Math.max(1, timePerHobby.totalMinutes);
    const segments: Array<{
      hobby: (typeof timePerHobby.rows)[number]["hobby"];
      minutes: number;
      fill: string;
      dash: number;
      offset: number;
      pct: number;
      circumference: number;
    }> = [];
    let offset = 0;
    for (const r of timePerHobby.rows) {
      if (r.minutes <= 0) continue;
      const fraction = r.minutes / total;
      const dash = fraction * circumference;
      segments.push({
        ...r,
        dash,
        offset,
        pct: Math.round(fraction * 100),
        circumference,
      });
      offset += dash;
    }
    return segments;
  }, [timePerHobby]);

  // Task completion trends & on-time rate
  const taskStats = useMemo(() => {
    const completed = tasks.filter((t) => t.status === "done");
    const withDue = completed.filter((t) => Boolean(t.dueDate));
    const onTime = withDue.filter((t) => {
      const doneDay = (t.completedAt ?? t.createdAt).slice(0, 10);
      return doneDay <= (t.dueDate ?? "9999-99-99");
    });
    const onTimeRate =
      withDue.length > 0
        ? Math.round((onTime.length / withDue.length) * 100)
        : 100;

    const byDow = new Map<number, number>();
    for (const t of completed) {
      const dayIso = (t.completedAt ?? t.createdAt).slice(0, 10);
      const [y, m, d] = dayIso.split("-").map(Number);
      const dow = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0).getDay();
      byDow.set(dow, (byDow.get(dow) ?? 0) + 1);
    }
    const weekdayBars = WEEKDAY_ORDER.map((w) => ({
      ...w,
      count: byDow.get(w.dow) ?? 0,
    }));
    const maxWeekdayCount = Math.max(1, ...weekdayBars.map((b) => b.count));

    return {
      completedCount: completed.length,
      onTimeRate,
      withDueCount: withDue.length,
      weekdayBars,
      maxWeekdayCount,
    };
  }, [tasks]);

  // Hobby Mastery & Longest Streak table
  const hobbyLeaderboard = useMemo(() => {
    return hobbies
      .map((h) => {
        const streak = computeHobbyStreakStats(
          h,
          hobbySessions,
          todayIso,
          preferences.weekStartsOn
        );
        const mastery = computeHobbyMastery(h, hobbySessions);
        return { hobby: h, streak, mastery };
      })
      .sort((a, b) => b.mastery.xp - a.mastery.xp);
  }, [hobbies, hobbySessions, todayIso, preferences.weekStartsOn]);

  const totalHobbyHours = useMemo(() => {
    const mins = hobbySessions.reduce((acc, s) => acc + s.durationMinutes, 0);
    return Math.round((mins / 60) * 10) / 10;
  }, [hobbySessions]);

  const bestOverallStreak = useMemo(
    () =>
      Math.max(
        0,
        ...hobbyLeaderboard.map((item) => item.streak.bestWeekStreak)
      ),
    [hobbyLeaderboard]
  );

  // Progress Gallery photos
  const galleryPhotos = useMemo(() => {
    return hobbySessions
      .filter((s) => {
        if (!s.photoDataUrl) return false;
        if (galleryHobbyFilter !== "all" && s.hobbyId !== galleryHobbyFilter) {
          return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
      );
  }, [hobbySessions, galleryHobbyFilter]);

  return (
    <div className="space-y-[var(--spacing-2xl)]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs
          value={activeTab}
          onChange={setActiveTab}
          items={[
            {
              id: "insights",
              label: "Analytics & Heatmaps",
              icon: <BarChart3 className="h-4 w-4" />,
            },
            {
              id: "gallery",
              label: "Progress Photo Gallery",
              icon: <ImageIcon className="h-4 w-4" />,
              badge: hobbySessions.filter((s) => Boolean(s.photoDataUrl)).length,
            },
          ]}
        />
      </div>

      {activeTab === "insights" ? (
        <div className="space-y-[var(--spacing-2xl)]">
          {/* Top KPI Summary */}
          <div className="grid grid-cols-1 gap-[var(--spacing-lg)] sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              label="Total Hobby Hours"
              value={`${totalHobbyHours}h`}
              supportingText={`${hobbySessions.length} practice logs`}
              icon={<Clock className="h-5 w-5" />}
            />
            <MetricCard
              label="Tasks Completed"
              value={`${taskStats.completedCount}`}
              supportingText={`${tasks.filter((t) => t.status !== "done").length} remaining`}
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
            <MetricCard
              label="On-Time Completion"
              value={`${taskStats.onTimeRate}%`}
              supportingText={
                taskStats.withDueCount > 0
                  ? `${taskStats.withDueCount} scheduled done`
                  : "No due dates overdue"
              }
              icon={<TrendingUp className="h-5 w-5" />}
            />
            <MetricCard
              label="Longest Weekly Streak"
              value={`${bestOverallStreak}w`}
              supportingText="Flexible weekly goal streak"
              icon={<Flame className="h-5 w-5" />}
            />
          </div>

          {/* Unified Consistency Heatmap */}
          <section className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xl)] shadow-[var(--shadow-xs)]">
            <ActivityHeatmap
              todayIso={todayIso}
              entries={unifiedHeatmapEntries}
              weeks={20}
              title="Overall Tasks, Focus & Hobby Consistency Heatmap"
            />
          </section>

          {/* Charts Row: Time per Hobby + Tasks by Day of Week */}
          <div className="grid grid-cols-1 gap-[var(--spacing-xl)] lg:grid-cols-12">
            {/* Time Spent Per Hobby Donut + Bar Chart */}
            <section className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xl)] shadow-[var(--shadow-xs)] lg:col-span-6">
              <div className="mb-[var(--spacing-lg)] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="type-text-md-semibold text-[var(--text-primary)]">
                    Time Spent per Hobby
                  </h3>
                  <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                    Total {formatMinutesVerbose(timePerHobby.totalMinutes)} in
                    selected range
                  </p>
                </div>
                <Select
                  compact
                  value={range}
                  onChange={(e) => setRange(e.target.value as RangeFilter)}
                  className="w-36"
                >
                  <option value="weekly">Last 7 Days</option>
                  <option value="monthly">Last 30 Days</option>
                  <option value="all">All Time</option>
                </Select>
              </div>

              {timePerHobby.totalMinutes === 0 ? (
                <p className="py-10 text-center type-text-sm-regular text-[var(--text-tertiary)]">
                  Log hobby sessions in this window to view distribution charts.
                </p>
              ) : (
                <div className="flex flex-col items-center gap-[var(--spacing-xl)] sm:flex-row">
                  <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
                    <svg className="h-40 w-40 -rotate-90" viewBox="0 0 140 140">
                      <circle
                        cx="70"
                        cy="70"
                        r="56"
                        fill="none"
                        stroke="var(--bg-tertiary)"
                        strokeWidth="16"
                      />
                      {donutSegments.map((seg) => (
                        <circle
                          key={seg.hobby.id}
                          cx="70"
                          cy="70"
                          r="56"
                          fill="none"
                          stroke={seg.fill}
                          strokeWidth="16"
                          strokeDasharray={`${seg.dash} ${seg.circumference - seg.dash}`}
                          strokeDashoffset={-seg.offset}
                        />
                      ))}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="type-text-sm-semibold text-[var(--text-primary)]">
                        {formatMinutesVerbose(timePerHobby.totalMinutes)}
                      </span>
                      <span className="type-text-xs-regular text-[var(--text-quaternary)]">
                        logged
                      </span>
                    </div>
                  </div>

                  <div className="w-full flex-1 space-y-3">
                    {timePerHobby.rows.map((row) => {
                      const pct =
                        timePerHobby.totalMinutes > 0
                          ? Math.round(
                              (row.minutes / timePerHobby.totalMinutes) * 100
                            )
                          : 0;
                      return (
                        <div key={row.hobby.id} className="space-y-1">
                          <div className="flex items-center justify-between type-text-xs-medium">
                            <span className="flex items-center gap-2 text-[var(--text-primary)]">
                              <span
                                className="h-2.5 w-2.5 rounded-full"
                                style={{ backgroundColor: row.fill }}
                              />
                              {row.hobby.name}
                            </span>
                            <span className="text-[var(--text-tertiary)]">
                              {formatMinutesVerbose(row.minutes)} ({pct}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-tertiary)]">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: row.fill,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* Task Completion by Day of Week */}
            <section className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xl)] shadow-[var(--shadow-xs)] lg:col-span-6">
              <div className="mb-[var(--spacing-lg)]">
                <h3 className="type-text-md-semibold text-[var(--text-primary)]">
                  Task Completion by Day of Week
                </h3>
                <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                  Distribution of your completed tasks across the week
                </p>
              </div>

              <div className="flex h-44 items-end justify-between gap-2 pt-4">
                {taskStats.weekdayBars.map((bar) => {
                  const heightPct = Math.round(
                    (bar.count / taskStats.maxWeekdayCount) * 100
                  );
                  return (
                    <div
                      key={bar.label}
                      className="flex flex-1 flex-col items-center gap-2"
                    >
                      <span className="type-text-xs-semibold text-[var(--text-secondary)]">
                        {bar.count}
                      </span>
                      <div className="flex h-28 w-full max-w-[38px] items-end rounded-[var(--radius-md)] bg-[var(--bg-secondary)] p-1">
                        <div
                          className="w-full rounded-[var(--radius-sm)] bg-[var(--bg-brand-solid)] transition-all"
                          style={{
                            height: `${bar.count > 0 ? Math.max(12, heightPct) : 0}%`,
                          }}
                        />
                      </div>
                      <span className="type-text-xs-medium text-[var(--text-tertiary)]">
                        {bar.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Hobby Mastery Breakdown Table */}
          <section className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xl)] shadow-[var(--shadow-xs)]">
            <h3 className="mb-[var(--spacing-md)] type-text-md-semibold text-[var(--text-primary)]">
              Skill Mastery Breakdown & Streaks
            </h3>
            {hobbyLeaderboard.length === 0 ? (
              <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                No hobby profiles created yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-[var(--border-secondary)] type-text-xs-semibold text-[var(--text-quaternary)]">
                      <th className="py-2 pr-4">Hobby</th>
                      <th className="py-2 pr-4">Mastery Level</th>
                      <th className="py-2 pr-4">Total Hours</th>
                      <th className="py-2 pr-4">Sessions</th>
                      <th className="py-2">Current / Best Streak</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-secondary)] type-text-sm-regular">
                    {hobbyLeaderboard.map(({ hobby, streak, mastery }) => (
                      <tr key={hobby.id}>
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                            <TrackerIcon
                              name={hobby.icon}
                              className="h-4 w-4 text-[var(--text-brand-secondary)]"
                            />
                            {hobby.name}
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge size="sm" color="brand">
                            <Award className="mr-1 h-3 w-3" />
                            Lvl {mastery.level} · {mastery.title} ({mastery.xp}{" "}
                            XP)
                          </Badge>
                        </td>
                        <td className="py-3 pr-4 text-[var(--text-secondary)]">
                          {streak.totalHours}h
                        </td>
                        <td className="py-3 pr-4 text-[var(--text-secondary)]">
                          {streak.totalSessions}
                        </td>
                        <td className="py-3 text-[var(--text-secondary)]">
                          {streak.currentWeekStreak}w / {streak.bestWeekStreak}w
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Hobby Progress Photo Gallery */
        <div className="space-y-[var(--spacing-xl)]">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-lg)] shadow-[var(--shadow-xs)]">
            <div>
              <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
                Hobby Progress Photo Gallery
              </h2>
              <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                Visual timeline of snapshots attached to your hobby practice
                sessions.
              </p>
            </div>
            <Select
              compact
              value={galleryHobbyFilter}
              onChange={(e) => setGalleryHobbyFilter(e.target.value)}
              className="w-48"
            >
              <option value="all">All Hobbies</option>
              {hobbies.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </Select>
          </div>

          {preferences.privacyMode ? (
            <EmptyState
              icon={<EyeOff className="h-6 w-6" />}
              title="Privacy Mode is Enabled"
              description="Progress photos and journal reflections are hidden while Privacy Mode is active in Settings."
            />
          ) : galleryPhotos.length === 0 ? (
            <EmptyState
              icon={<ImageIcon className="h-6 w-6" />}
              title="No progress photos uploaded yet"
              description='When logging a session in Hobbies ("Journal" modal), attach a photo to track your creative evolution visually here.'
            />
          ) : (
            <div className="grid grid-cols-1 gap-[var(--spacing-lg)] sm:grid-cols-2 lg:grid-cols-3">
              {galleryPhotos.map((session) => {
                const hobby = hobbyById.get(session.hobbyId);
                return (
                  <article
                    key={session.id}
                    className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] shadow-[var(--shadow-xs)]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={session.photoDataUrl}
                      alt={hobby?.name ?? "Hobby snapshot"}
                      className="h-52 w-full object-cover"
                    />
                    <div className="space-y-1.5 p-[var(--spacing-lg)]">
                      <div className="flex items-center justify-between gap-2">
                        {hobby ? (
                          <Badge size="sm" color={hobby.color}>
                            {hobby.name}
                          </Badge>
                        ) : null}
                        <span className="type-text-xs-regular text-[var(--text-quaternary)]">
                          {formatLocalDate(session.date)}
                        </span>
                      </div>
                      <p className="type-text-xs-semibold text-[var(--text-primary)]">
                        {formatMinutesVerbose(session.durationMinutes)}
                        {session.quantity && hobby
                          ? ` · ${session.quantity} ${hobby.unitLabel}`
                          : ""}
                      </p>
                      {session.reflection ? (
                        <p className="line-clamp-2 type-text-xs-regular text-[var(--text-secondary)]">
                          {session.reflection}
                        </p>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
