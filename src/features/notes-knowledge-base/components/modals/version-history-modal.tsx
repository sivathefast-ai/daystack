"use client";

import { History, Plus, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Badge, Button, Modal } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { NoteItem } from "../../types/notes";
import { computeMarkdownStats } from "../../utils/markdown";
import { MarkdownPreview } from "../markdown/markdown-preview";

interface VersionHistoryModalProps {
  open: boolean;
  note: NoteItem;
  onClose: () => void;
  onSaveCheckpoint: () => void;
  onRestoreSnapshot: (snapshotId: string) => void;
}

export function VersionHistoryModal({
  open,
  note,
  onClose,
  onSaveCheckpoint,
  onRestoreSnapshot,
}: VersionHistoryModalProps) {
  const snapshots = note.snapshots ?? [];
  const [selectedId, setSelectedId] = useState<string>(snapshots[0]?.id ?? "");

  const selectedSnap =
    snapshots.find((s) => s.id === selectedId) ?? snapshots[0] ?? null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Note Version History"
      description="View saved checkpoints for this note and restore any earlier draft."
      maxWidthClass="max-w-3xl"
      footer={
        <>
          <Button
            size="sm"
            hierarchy="secondary-gray"
            iconLeading={<Plus className="h-3.5 w-3.5" />}
            onClick={onSaveCheckpoint}
          >
            Save Checkpoint Now
          </Button>
          <Button size="sm" hierarchy="secondary-gray" onClick={onClose}>
            Close
          </Button>
          {selectedSnap ? (
            <Button
              size="sm"
              hierarchy="primary"
              iconLeading={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={() => {
                onRestoreSnapshot(selectedSnap.id);
                onClose();
              }}
            >
              Restore Selected Version
            </Button>
          ) : null}
        </>
      }
    >
      {snapshots.length === 0 ? (
        <div className="py-8 text-center">
          <History className="mx-auto h-8 w-8 text-[var(--text-quaternary)]" />
          <p className="mt-2 type-text-sm-medium text-[var(--text-primary)]">
            No saved checkpoints yet
          </p>
          <p className="mt-1 type-text-xs-regular text-[var(--text-tertiary)]">
            Click &ldquo;Save Checkpoint Now&rdquo; to capture a snapshot before
            making major edits.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-[var(--spacing-lg)] md:grid-cols-12">
          <div className="max-h-80 space-y-1.5 overflow-y-auto md:col-span-4">
            {snapshots.map((snap, idx) => {
              const active = selectedSnap?.id === snap.id;
              const stats = computeMarkdownStats(snap.content);
              return (
                <button
                  key={snap.id}
                  type="button"
                  onClick={() => setSelectedId(snap.id)}
                  className={cn(
                    "flex w-full cursor-pointer flex-col rounded-[var(--radius-md)] border px-3 py-2 text-left transition-colors",
                    active
                      ? "border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)]"
                      : "border-[var(--border-secondary)] hover:bg-[var(--bg-secondary)]"
                  )}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="type-text-xs-semibold text-[var(--text-primary)]">
                      {new Date(snap.savedAt).toLocaleString([], {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    {idx === 0 ? (
                      <Badge size="sm" color="brand">
                        Latest
                      </Badge>
                    ) : null}
                  </div>
                  <span className="mt-0.5 truncate type-text-xs-regular text-[var(--text-tertiary)]">
                    {snap.title || "Untitled Note"} · {stats.words}w
                  </span>
                </button>
              );
            })}
          </div>

          <div className="max-h-80 overflow-y-auto rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)]/40 p-[var(--spacing-lg)] md:col-span-8">
            {selectedSnap ? (
              <div className="space-y-3">
                <h4 className="border-b border-[var(--border-secondary)] pb-2 type-text-md-semibold text-[var(--text-primary)]">
                  {selectedSnap.title || "Untitled Note"}
                </h4>
                <MarkdownPreview
                  content={selectedSnap.content}
                  attachments={note.attachments}
                />
              </div>
            ) : null}
          </div>
        </div>
      )}
    </Modal>
  );
}
