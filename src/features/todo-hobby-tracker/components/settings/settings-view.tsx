"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Download,
  RotateCcw,
  Shield,
  Trash2,
  Upload,
} from "lucide-react";
import { useState } from "react";
import { Badge, Button, Input, Modal, Select } from "@/components/ui";
import type {
  TaskLayoutMode,
  TodoHobbyPreferences,
  TodoHobbyStoreData,
} from "../../types/tracker";

interface SettingsViewProps {
  data: TodoHobbyStoreData;
  todayIso: string;
  onUpdatePreferences: (patch: Partial<TodoHobbyPreferences>) => void;
  onImportBackup: (raw: unknown) => { ok: boolean; error?: string };
  onResetData: (mode: "starter" | "empty") => void;
}

function escapeCsvCell(val: string | number | boolean | undefined): string {
  const str = String(val ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function SettingsView({
  data,
  todayIso,
  onUpdatePreferences,
  onImportBackup,
  onResetData,
}: SettingsViewProps) {
  const { preferences } = data;
  const [statusMessage, setStatusMessage] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [confirmResetMode, setConfirmResetMode] = useState<
    "starter" | "empty" | null
  >(null);

  function handleExportJson() {
    const payload = JSON.stringify(data, null, 2);
    triggerDownload(
      `todo-hobby-backup-${todayIso}.json`,
      payload,
      "application/json"
    );
    setStatusMessage({
      kind: "success",
      text: "Full JSON backup downloaded cleanly.",
    });
  }

  function handleExportTasksCsv() {
    const projectMap = new Map(data.projects.map((p) => [p.id, p.name]));
    const headers = [
      "ID",
      "Title",
      "Project",
      "Status",
      "Priority",
      "Due Date",
      "Due Time",
      "Estimated Min",
      "Time Spent Min",
      "Tags",
      "Recurrence",
      "Completed At",
    ];
    const rows = data.tasks.map((t) =>
      [
        t.id,
        t.title,
        projectMap.get(t.projectId) ?? t.projectId,
        t.status,
        t.priority,
        t.dueDate ?? "",
        t.dueTime ?? "",
        t.estimatedMinutes ?? "",
        t.timeSpentMinutes,
        t.tags.join("; "),
        t.recurrence.kind,
        t.completedAt ?? "",
      ]
        .map(escapeCsvCell)
        .join(",")
    );
    triggerDownload(
      `todo-tasks-${todayIso}.csv`,
      [headers.join(","), ...rows].join("\n"),
      "text/csv;charset=utf-8;"
    );
    setStatusMessage({
      kind: "success",
      text: `Exported ${data.tasks.length} tasks to CSV.`,
    });
  }

  function handleExportHobbyCsv() {
    const hobbyMap = new Map(data.hobbies.map((h) => [h.id, h]));
    const headers = [
      "Session ID",
      "Date",
      "Hobby",
      "Duration (mins)",
      "Quantity",
      "Unit",
      "Mood (1-5)",
      "Source",
      "Reflection",
    ];
    const rows = data.hobbySessions.map((s) => {
      const hobby = hobbyMap.get(s.hobbyId);
      return [
        s.id,
        s.date,
        hobby?.name ?? s.hobbyId,
        s.durationMinutes,
        s.quantity ?? "",
        hobby?.unitLabel ?? "",
        s.moodRating,
        s.source,
        s.reflection ?? "",
      ]
        .map(escapeCsvCell)
        .join(",");
    });
    triggerDownload(
      `hobby-sessions-${todayIso}.csv`,
      [headers.join(","), ...rows].join("\n"),
      "text/csv;charset=utf-8;"
    );
    setStatusMessage({
      kind: "success",
      text: `Exported ${data.hobbySessions.length} hobby sessions to CSV.`,
    });
  }

  async function handleJsonImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = onImportBackup(parsed);
      if (res.ok) {
        setStatusMessage({
          kind: "success",
          text: "Backup restored successfully from JSON file.",
        });
      } else {
        setStatusMessage({
          kind: "error",
          text: res.error ?? "Backup import failed.",
        });
      }
    } catch {
      setStatusMessage({
        kind: "error",
        text: "Could not parse JSON file. Ensure it is a valid backup.",
      });
    } finally {
      e.target.value = "";
    }
  }

  return (
    <div className="space-y-[var(--spacing-2xl)]">
      {statusMessage ? (
        <div
          className={
            statusMessage.kind === "success"
              ? "flex items-center gap-2 rounded-[var(--radius-xl)] border border-[var(--utility-success-200)] bg-[var(--bg-success-secondary)] px-4 py-3 type-text-sm-medium text-[var(--text-success-primary)]"
              : "flex items-center gap-2 rounded-[var(--radius-xl)] border border-[var(--border-error-subtle)] bg-[var(--bg-error-secondary)] px-4 py-3 type-text-sm-medium text-[var(--text-error-primary)]"
          }
        >
          {statusMessage.kind === "success" ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <AlertTriangle className="h-4 w-4" />
          )}
          {statusMessage.text}
        </div>
      ) : null}

      {/* Workflow & Timer Preferences */}
      <section className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xl)] shadow-[var(--shadow-xs)]">
        <div className="mb-[var(--spacing-lg)]">
          <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
            Workspace & Focus Preferences
          </h2>
          <p className="type-text-xs-regular text-[var(--text-tertiary)]">
            Customize default task layouts, focus timer presets, and privacy
            options. Changes save locally right away.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-[var(--spacing-lg)] md:grid-cols-2">
          <Select
            label="Default Task Layout"
            value={preferences.defaultTaskLayout}
            onChange={(e) =>
              onUpdatePreferences({
                defaultTaskLayout: e.target.value as TaskLayoutMode,
              })
            }
          >
            <option value="list">List View</option>
            <option value="board">Kanban Board View</option>
            <option value="calendar">Month Calendar View</option>
          </Select>

          <Select
            label="Week Starts On (for Hobby Weekly Streaks)"
            value={String(preferences.weekStartsOn)}
            onChange={(e) =>
              onUpdatePreferences({
                weekStartsOn: Number(e.target.value) as 0 | 1 | 6,
              })
            }
          >
            <option value="1">Monday</option>
            <option value="0">Sunday</option>
            <option value="6">Saturday</option>
          </Select>

          <Input
            label="Default Pomodoro Focus (minutes)"
            type="number"
            min="1"
            max="120"
            value={String(preferences.pomodoroFocusMin)}
            onChange={(e) =>
              onUpdatePreferences({
                pomodoroFocusMin: Math.max(
                  1,
                  Math.min(120, Number(e.target.value) || 25)
                ),
              })
            }
          />

          <Input
            label="Daily Focus Goal (minutes)"
            type="number"
            min="5"
            max="480"
            value={String(preferences.dailyFocusGoalMin)}
            onChange={(e) =>
              onUpdatePreferences({
                dailyFocusGoalMin: Math.max(
                  5,
                  Math.min(480, Number(e.target.value) || 60)
                ),
              })
            }
          />

          <Input
            label="Short Break (minutes)"
            type="number"
            min="1"
            max="30"
            value={String(preferences.pomodoroShortBreakMin)}
            onChange={(e) =>
              onUpdatePreferences({
                pomodoroShortBreakMin: Math.max(
                  1,
                  Math.min(30, Number(e.target.value) || 5)
                ),
              })
            }
          />

          <Input
            label="Long Break (minutes)"
            type="number"
            min="1"
            max="60"
            value={String(preferences.pomodoroLongBreakMin)}
            onChange={(e) =>
              onUpdatePreferences({
                pomodoroLongBreakMin: Math.max(
                  1,
                  Math.min(60, Number(e.target.value) || 15)
                ),
              })
            }
          />
        </div>

        <div className="mt-[var(--spacing-xl)] grid grid-cols-1 gap-[var(--spacing-md)] border-t border-[var(--border-secondary)] pt-[var(--spacing-lg)] sm:grid-cols-3">
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--border-secondary)] p-[var(--spacing-md)]">
            <div>
              <p className="type-text-sm-medium text-[var(--text-primary)]">
                Timer Sound Chime
              </p>
              <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                Play tone when sessions end
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences.soundEffects}
              onChange={(e) =>
                onUpdatePreferences({ soundEffects: e.target.checked })
              }
              className="h-4 w-4 accent-[var(--bg-brand-solid)]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--border-secondary)] p-[var(--spacing-md)]">
            <div>
              <p className="type-text-sm-medium text-[var(--text-primary)]">
                Show Completed Tasks
              </p>
              <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                Keep done tasks inline in lists
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences.showCompletedTasks}
              onChange={(e) =>
                onUpdatePreferences({ showCompletedTasks: e.target.checked })
              }
              className="h-4 w-4 accent-[var(--bg-brand-solid)]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--border-secondary)] p-[var(--spacing-md)]">
            <div>
              <p className="flex items-center gap-1.5 type-text-sm-medium text-[var(--text-primary)]">
                <Shield className="h-3.5 w-3.5 text-[var(--text-brand-secondary)]" />
                Privacy Mode
              </p>
              <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                Hide journal notes & photos
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences.privacyMode}
              onChange={(e) =>
                onUpdatePreferences({ privacyMode: e.target.checked })
              }
              className="h-4 w-4 accent-[var(--bg-brand-solid)]"
            />
          </label>
        </div>
      </section>

      {/* Data Backup, Restore & CSV Export */}
      <section className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xl)] shadow-[var(--shadow-xs)]">
        <div className="mb-[var(--spacing-lg)] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
              Offline Data Management & Backups
            </h2>
            <p className="type-text-xs-regular text-[var(--text-tertiary)]">
              All data is persisted locally in IndexedDB. Export full JSON
              backups or spreadsheet-ready CSV files anytime.
            </p>
          </div>
          <Badge size="sm" color="success">
            {data.tasks.length} tasks · {data.hobbies.length} hobbies ·{" "}
            {data.hobbySessions.length} logs
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
          <Button
            size="sm"
            hierarchy="primary"
            iconLeading={<Download className="h-4 w-4" />}
            onClick={handleExportJson}
          >
            Export Full JSON Backup
          </Button>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3.5 py-2 type-text-sm-semibold text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]">
            <Upload className="h-4 w-4" />
            Restore JSON Backup
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleJsonImport}
              className="hidden"
            />
          </label>

          <Button
            size="sm"
            hierarchy="secondary-gray"
            iconLeading={<Download className="h-4 w-4" />}
            onClick={handleExportTasksCsv}
          >
            Export Tasks CSV
          </Button>

          <Button
            size="sm"
            hierarchy="secondary-gray"
            iconLeading={<Download className="h-4 w-4" />}
            onClick={handleExportHobbyCsv}
          >
            Export Hobby Logs CSV
          </Button>
        </div>

        <div className="mt-[var(--spacing-xl)] flex flex-wrap items-center gap-[var(--spacing-md)] border-t border-[var(--border-secondary)] pt-[var(--spacing-lg)]">
          <Button
            size="sm"
            hierarchy="secondary-gray"
            iconLeading={<RotateCcw className="h-4 w-4" />}
            onClick={() => setConfirmResetMode("starter")}
          >
            Restore Starter Templates
          </Button>
          <Button
            size="sm"
            hierarchy="secondary-gray"
            destructive
            iconLeading={<Trash2 className="h-4 w-4" />}
            onClick={() => setConfirmResetMode("empty")}
          >
            Clear All Data
          </Button>
        </div>
      </section>

      <Modal
        open={Boolean(confirmResetMode)}
        onClose={() => setConfirmResetMode(null)}
        title={
          confirmResetMode === "starter"
            ? "Restore Starter Templates?"
            : "Clear All To-Do & Hobby Data?"
        }
        description={
          confirmResetMode === "starter"
            ? "This replaces current tasks, hobbies, and logs with the original sample templates."
            : "This permanently clears all tasks, hobbies, milestones, focus logs, and photos on this device."
        }
        maxWidthClass="max-w-md"
        footer={
          <>
            <Button
              size="sm"
              hierarchy="secondary-gray"
              onClick={() => setConfirmResetMode(null)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              hierarchy="primary"
              destructive
              onClick={() => {
                if (confirmResetMode) {
                  onResetData(confirmResetMode);
                  setStatusMessage({
                    kind: "success",
                    text:
                      confirmResetMode === "starter"
                        ? "Starter templates restored."
                        : "All local To-Do & Hobby Tracker data cleared.",
                  });
                }
                setConfirmResetMode(null);
              }}
            >
              Confirm Reset
            </Button>
          </>
        }
      >
        <p className="type-text-sm-regular text-[var(--text-secondary)]">
          Tip: Consider downloading a JSON backup first if you want a copy of
          your current tasks and hobby sessions.
        </p>
      </Modal>
    </div>
  );
}
