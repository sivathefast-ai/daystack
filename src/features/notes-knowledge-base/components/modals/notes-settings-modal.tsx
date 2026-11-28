"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileUp,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import { useState } from "react";
import { Badge, Button, Modal, Select } from "@/components/ui";
import type {
  EditorViewMode,
  NotesLayoutMode,
  NotesPreferences,
  NotesSortMode,
  NotesStoreData,
} from "../../types/notes";

interface NotesSettingsModalProps {
  open: boolean;
  data: NotesStoreData;
  todayIso: string;
  onClose: () => void;
  onUpdatePreferences: (patch: Partial<NotesPreferences>) => void;
  onImportBackup: (raw: unknown) => { ok: boolean; error?: string };
  onImportMarkdown: (
    items: Array<{ fileName: string; content: string }>
  ) => void;
  onResetWorkspace: (mode: "starter" | "empty") => void;
}

function downloadBlob(filename: string, content: string, mimeType: string) {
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

export function NotesSettingsModal({
  open,
  data,
  todayIso,
  onClose,
  onUpdatePreferences,
  onImportBackup,
  onImportMarkdown,
  onResetWorkspace,
}: NotesSettingsModalProps) {
  const { preferences } = data;
  const [notice, setNotice] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  function handleExportJson() {
    downloadBlob(
      `notes-knowledge-base-${todayIso}.json`,
      JSON.stringify(data, null, 2),
      "application/json"
    );
    setNotice({
      kind: "success",
      text: "Full JSON backup exported cleanly.",
    });
  }

  async function handleJsonImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const res = onImportBackup(parsed);
      setNotice(
        res.ok
          ? { kind: "success", text: "Notes workspace restored from JSON backup." }
          : { kind: "error", text: res.error ?? "Invalid backup file." }
      );
    } catch {
      setNotice({ kind: "error", text: "Could not parse JSON file." });
    } finally {
      e.target.value = "";
    }
  }

  async function handleMdImport(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    try {
      const loaded = await Promise.all(
        files.map(async (f) => ({
          fileName: f.name,
          content: await f.text(),
        }))
      );
      onImportMarkdown(loaded);
      setNotice({
        kind: "success",
        text: `Imported ${loaded.length} Markdown note${loaded.length === 1 ? "" : "s"}.`,
      });
    } finally {
      e.target.value = "";
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Notes Preferences, Import & Backup"
      description="Customize writing defaults, import Markdown files, or back up your entire offline Knowledge Base."
      maxWidthClass="max-w-2xl"
      footer={
        <Button size="sm" hierarchy="primary" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="space-y-[var(--spacing-xl)]">
        {notice ? (
          <div
            className={
              notice.kind === "success"
                ? "flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--utility-success-200)] bg-[var(--bg-success-secondary)] px-3 py-2 type-text-xs-medium text-[var(--text-success-primary)]"
                : "flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border-error-subtle)] bg-[var(--bg-error-secondary)] px-3 py-2 type-text-xs-medium text-[var(--text-error-primary)]"
            }
          >
            {notice.kind === "success" ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <AlertTriangle className="h-4 w-4" />
            )}
            {notice.text}
          </div>
        ) : null}

        {/* Editor Preferences */}
        <div className="grid grid-cols-1 gap-[var(--spacing-md)] sm:grid-cols-3">
          <Select
            label="Default Layout"
            value={preferences.defaultLayout}
            onChange={(e) =>
              onUpdatePreferences({
                defaultLayout: e.target.value as NotesLayoutMode,
              })
            }
          >
            <option value="three-pane">3-Pane</option>
            <option value="grid">Card Grid</option>
            <option value="graph">Knowledge Graph</option>
          </Select>

          <Select
            label="Default Editor View"
            value={preferences.defaultEditorMode}
            onChange={(e) =>
              onUpdatePreferences({
                defaultEditorMode: e.target.value as EditorViewMode,
              })
            }
          >
            <option value="split">Split Preview</option>
            <option value="write">Write Only</option>
            <option value="preview">Preview Only</option>
          </Select>

          <Select
            label="Default Sort"
            value={preferences.sortBy}
            onChange={(e) =>
              onUpdatePreferences({ sortBy: e.target.value as NotesSortMode })
            }
          >
            <option value="updated">Recently Edited</option>
            <option value="created">Date Created</option>
            <option value="title">Title (A–Z)</option>
          </Select>
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded-[var(--radius-lg)] border border-[var(--border-secondary)] px-4 py-3">
          <div>
            <p className="type-text-sm-medium text-[var(--text-primary)]">
              Show Writing Stats Bar
            </p>
            <p className="type-text-xs-regular text-[var(--text-tertiary)]">
              Display word count, character count, and reading time below notes
            </p>
          </div>
          <input
            type="checkbox"
            checked={preferences.showWordCount}
            onChange={(e) =>
              onUpdatePreferences({ showWordCount: e.target.checked })
            }
            className="h-4 w-4 accent-[var(--bg-brand-solid)]"
          />
        </label>

        {/* Import / Export */}
        <div className="space-y-3 border-t border-[var(--border-secondary)] pt-4">
          <div className="flex items-center justify-between">
            <h4 className="type-text-sm-semibold text-[var(--text-primary)]">
              Import & Backup
            </h4>
            <Badge size="sm" color="brand">
              {data.notes.filter((n) => !n.trashed).length} notes ·{" "}
              {data.folders.length} folders
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              hierarchy="primary"
              iconLeading={<Download className="h-4 w-4" />}
              onClick={handleExportJson}
            >
              Export JSON Backup
            </Button>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 py-2 type-text-xs-semibold text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]">
              <Upload className="h-3.5 w-3.5" />
              Restore JSON
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleJsonImport}
                className="hidden"
              />
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 py-2 type-text-xs-semibold text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]">
              <FileUp className="h-3.5 w-3.5" />
              Import .md Files
              <input
                type="file"
                accept=".md,.markdown,.txt"
                multiple
                onChange={handleMdImport}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* Reset Zone */}
        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-secondary)] pt-4">
          <Button
            size="sm"
            hierarchy="secondary-gray"
            iconLeading={<RotateCcw className="h-3.5 w-3.5" />}
            onClick={() => {
              onResetWorkspace("starter");
              setNotice({ kind: "success", text: "Starter notes restored." });
            }}
          >
            Restore Starter Notes
          </Button>
          <Button
            size="sm"
            hierarchy="secondary-gray"
            destructive
            iconLeading={<Trash2 className="h-3.5 w-3.5" />}
            onClick={() => {
              onResetWorkspace("empty");
              setNotice({ kind: "success", text: "All local notes cleared." });
            }}
          >
            Clear All Notes
          </Button>
        </div>
      </div>
    </Modal>
  );
}
