"use client";

import { FileText, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, Input, Modal } from "@/components/ui";
import type { NoteFolder, NoteItem } from "../../types/notes";
import { extractMarkdownExcerpt } from "../../utils/markdown";

interface QuickSwitcherModalProps {
  open: boolean;
  notes: NoteItem[];
  folders: NoteFolder[];
  onClose: () => void;
  onSelectNote: (noteId: string) => void;
  onCreateNoteWithTitle: (title: string) => void;
}

export function QuickSwitcherModal({
  open,
  notes,
  folders,
  onClose,
  onSelectNote,
  onCreateNoteWithTitle,
}: QuickSwitcherModalProps) {
  const [query, setQuery] = useState("");

  const folderMap = useMemo(
    () => new Map(folders.map((f) => [f.id, f])),
    [folders]
  );

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const active = notes.filter((n) => !n.trashed);
    if (!q) {
      return [...active]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 12);
    }
    return active
      .filter((n) => {
        const hay =
          `${n.title} ${n.content} ${n.tags.join(" ")}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        const aTitle = a.title.toLowerCase().includes(q) ? 1 : 0;
        const bTitle = b.title.toLowerCase().includes(q) ? 1 : 0;
        if (aTitle !== bTitle) return bTitle - aTitle;
        return b.updatedAt.localeCompare(a.updatedAt);
      })
      .slice(0, 14);
  }, [notes, query]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Quick Search & Note Switcher"
      description="Jump to any note by title, content, or #tag — or create a new note right away."
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-[var(--spacing-md)]">
        <Input
          autoFocus
          inputSize="sm"
          placeholder="Search notes, [[topics]], or #tags..."
          iconLeading={<Search className="h-4 w-4" />}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (matches.length > 0) {
                onSelectNote(matches[0].id);
                onClose();
              } else if (query.trim()) {
                onCreateNoteWithTitle(query.trim());
                onClose();
              }
            }
          }}
        />

        <div className="max-h-72 space-y-1.5 overflow-y-auto">
          {matches.map((n) => {
            const folder = folderMap.get(n.folderId);
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  onSelectNote(n.id);
                  onClose();
                }}
                className="flex w-full cursor-pointer items-start justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border-secondary)] px-3 py-2 text-left transition-colors hover:border-[var(--border-brand)] hover:bg-[var(--bg-brand-primary)]/30"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--text-brand-secondary)]" />
                    <span className="truncate type-text-sm-semibold text-[var(--text-primary)]">
                      {n.title.trim() || "Untitled Note"}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-1 type-text-xs-regular text-[var(--text-tertiary)]">
                    {extractMarkdownExcerpt(n.content, 90)}
                  </p>
                </div>
                {folder ? (
                  <Badge size="sm" color={folder.color}>
                    {folder.name}
                  </Badge>
                ) : null}
              </button>
            );
          })}

          {query.trim() ? (
            <Button
              size="sm"
              hierarchy="secondary-color"
              className="w-full"
              iconLeading={<Plus className="h-3.5 w-3.5" />}
              onClick={() => {
                onCreateNoteWithTitle(query.trim());
                onClose();
              }}
            >
              Create Note &ldquo;{query.trim()}&rdquo;
            </Button>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
