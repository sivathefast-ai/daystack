"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { formatLocalDate } from "@/lib/format";

export interface HeatmapDayEntry {
  date: string; // YYYY-MM-DD
  minutes: number;
  count: number;
  isFreeze?: boolean;
}

interface ActivityHeatmapProps {
  todayIso: string;
  entries: HeatmapDayEntry[];
  weeks?: number;
  title?: string;
  emptyLabel?: string;
}

function addDaysIso(isoDate: string, delta: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
  dt.setDate(dt.getDate() + delta);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function getIntensityLevel(entry?: HeatmapDayEntry): 0 | 1 | 2 | 3 | 4 {
  if (!entry || (entry.count === 0 && entry.minutes === 0)) return 0;
  if (entry.minutes >= 60 || entry.count >= 3) return 4;
  if (entry.minutes >= 35 || entry.count >= 2) return 3;
  if (entry.minutes >= 15) return 2;
  return 1;
}

export function ActivityHeatmap({
  todayIso,
  entries,
  weeks = 16,
  title = "Consistency Heatmap",
}: ActivityHeatmapProps) {
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);

  const entryMap = useMemo(() => {
    const map = new Map<string, HeatmapDayEntry>();
    for (const item of entries) {
      map.set(item.date, item);
    }
    return map;
  }, [entries]);

  const gridColumns = useMemo(() => {
    const [y, m, d] = todayIso.split("-").map(Number);
    const todayDt = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
    const dayOfWeekMon0 = (todayDt.getDay() + 6) % 7;
    const totalDays = (weeks - 1) * 7 + dayOfWeekMon0 + 1;
    const startIso = addDaysIso(todayIso, -(totalDays - 1));

    const cols: Array<Array<{ iso: string; entry?: HeatmapDayEntry }>> = [];
    for (let w = 0; w < weeks; w++) {
      const col: Array<{ iso: string; entry?: HeatmapDayEntry }> = [];
      for (let r = 0; r < 7; r++) {
        const offset = w * 7 + r;
        const iso = addDaysIso(startIso, offset);
        if (iso <= todayIso) {
          col.push({ iso, entry: entryMap.get(iso) });
        }
      }
      cols.push(col);
    }
    return cols;
  }, [todayIso, weeks, entryMap]);

  const hoveredInfo = hoveredDate ? entryMap.get(hoveredDate) : null;

  return (
    <div className="space-y-[var(--spacing-sm)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="type-text-xs-semibold text-[var(--text-secondary)]">
          {title} (last {weeks} weeks)
        </span>
        <span className="type-text-xs-regular text-[var(--text-tertiary)]">
          {hoveredDate
            ? `${formatLocalDate(hoveredDate)}: ${
                hoveredInfo?.isFreeze
                  ? "Rest / Streak Freeze"
                  : hoveredInfo
                    ? `${hoveredInfo.count} log${hoveredInfo.count === 1 ? "" : "s"} · ${hoveredInfo.minutes}m`
                    : "No activity"
              }`
            : "Hover a square to inspect day"}
        </span>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-flex gap-1">
          {gridColumns.map((col, colIdx) => (
            <div key={colIdx} className="flex flex-col gap-1">
              {col.map((cell) => {
                const level = getIntensityLevel(cell.entry);
                const isFreeze = Boolean(cell.entry?.isFreeze);
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onMouseEnter={() => setHoveredDate(cell.iso)}
                    onFocus={() => setHoveredDate(cell.iso)}
                    title={`${formatLocalDate(cell.iso)}`}
                    className={cn(
                      "h-3.5 w-3.5 rounded-[3px] border transition-transform hover:scale-110",
                      isFreeze && level === 0
                        ? "border-[var(--utility-blue-300)] bg-[var(--utility-blue-100)]"
                        : level === 0
                          ? "border-[var(--border-secondary)] bg-[var(--bg-secondary)]"
                          : level === 1
                            ? "border-[var(--utility-brand-200)] bg-[var(--utility-brand-100)]"
                            : level === 2
                              ? "border-[var(--utility-brand-300)] bg-[var(--utility-brand-300)]"
                              : level === 3
                                ? "border-[var(--utility-brand-500)] bg-[var(--utility-brand-500)]"
                                : "border-[var(--utility-brand-700)] bg-[var(--utility-brand-700)]"
                    )}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 type-text-xs-regular text-[var(--text-quaternary)]">
        <span>Less</span>
        <span className="h-3 w-3 rounded-[2px] border border-[var(--border-secondary)] bg-[var(--bg-secondary)]" />
        <span className="h-3 w-3 rounded-[2px] bg-[var(--utility-brand-100)]" />
        <span className="h-3 w-3 rounded-[2px] bg-[var(--utility-brand-300)]" />
        <span className="h-3 w-3 rounded-[2px] bg-[var(--utility-brand-500)]" />
        <span className="h-3 w-3 rounded-[2px] bg-[var(--utility-brand-700)]" />
        <span>More</span>
        <span className="ml-2 inline-flex items-center gap-1">
          <span className="h-3 w-3 rounded-[2px] border border-[var(--utility-blue-300)] bg-[var(--utility-blue-100)]" />
          Freeze
        </span>
      </div>
    </div>
  );
}
