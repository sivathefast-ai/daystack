"use client";

import { ArrowUpRight, Link2, Plus } from "lucide-react";
import { useMemo } from "react";
import { Badge } from "@/components/ui";
import type { NoteItem } from "../../types/notes";
import {
  computeNoteBacklinks,
  extractWikiLinkTargets,
  findNoteByWikiTitle,
} from "../../utils/links";

interface BacklinksPanelProps {
  note: NoteItem;
  allNotes: NoteItem[];
  onOpenNote: (noteId: string) => void;
  onCreateLinkedNote: (title: string) => void;
}

export function BacklinksPanel({
  note,
  allNotes,
  onOpenNote,
  onCreateLinkedNote,
}: BacklinksPanelProps) {
  const backlinks = useMemo(
    () => computeNoteBacklinks(note, allNotes),
    [note, allNotes]
  );

  const outgoing = useMemo(() => {
    const refs = extractWikiLinkTargets(note.content);
    return refs.map((ref) => ({
      ref,
      target: findNoteByWikiTitle(allNotes, ref.rawTitle),
    }));
  }, [note.content, allNotes]);

  if (backlinks.length === 0 && outgoing.length === 0) {
    return null;
  }

  return (
    <div className="border-t border-[var(--border-secondary)] bg-[var(--bg-secondary)]/45 px-[var(--spacing-xl)] py-[var(--spacing-md)]">
      <div className="grid grid-cols-1 gap-[var(--spacing-lg)] md:grid-cols-2">
        {/* Outgoing Links */}
        <div>
          <p className="mb-1.5 flex items-center gap-1.5 type-text-xs-semibold text-[var(--text-tertiary)]">
            <ArrowUpRight className="h-3.5 w-3.5" />
            Outgoing Links ({outgoing.length})
          </p>
          {outgoing.length === 0 ? (
            <p className="type-text-xs-regular text-[var(--text-quaternary)]">
              Type <code className="font-mono">[[Note Title]]</code> to link another note.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {outgoing.map(({ ref, target }) =>
                target ? (
                  <button
                    key={ref.rawTitle}
                    type="button"
                    onClick={() => onOpenNote(target.id)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-[var(--radius-md)] border border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)] px-2 py-0.5 type-text-xs-medium text-[var(--utility-brand-700)] hover:opacity-85"
                  >
                    <Link2 className="h-3 w-3" />
                    {target.title}
                  </button>
                ) : (
                  <button
                    key={ref.rawTitle}
                    type="button"
                    onClick={() => onCreateLinkedNote(ref.rawTitle)}
                    title="Note does not exist yet — click to create"
                    className="inline-flex cursor-pointer items-center gap-1 rounded-[var(--radius-md)] border border-dashed border-[var(--border-primary)] bg-[var(--bg-primary)] px-2 py-0.5 type-text-xs-medium text-[var(--text-tertiary)] hover:border-[var(--border-brand)] hover:text-[var(--text-brand-secondary)]"
                  >
                    <Plus className="h-3 w-3" />
                    Create &ldquo;{ref.rawTitle}&rdquo;
                  </button>
                )
              )}
            </div>
          )}
        </div>

        {/* Incoming Backlinks */}
        <div>
          <p className="mb-1.5 flex items-center gap-1.5 type-text-xs-semibold text-[var(--text-tertiary)]">
            <Link2 className="h-3.5 w-3.5" />
            Linked References / Backlinks ({backlinks.length})
          </p>
          {backlinks.length === 0 ? (
            <p className="type-text-xs-regular text-[var(--text-quaternary)]">
              No other notes link to this title yet.
            </p>
          ) : (
            <div className="space-y-1.5">
              {backlinks.map((bl) => (
                <button
                  key={bl.sourceNote.id}
                  type="button"
                  onClick={() => onOpenNote(bl.sourceNote.id)}
                  className="flex w-full cursor-pointer flex-col rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] px-2.5 py-1.5 text-left transition-colors hover:border-[var(--border-brand)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="type-text-xs-semibold text-[var(--text-primary)]">
                      {bl.sourceNote.title || "Untitled Note"}
                    </span>
                    <Badge size="sm" color="brand">
                      Linked
                    </Badge>
                  </div>
                  <span className="mt-0.5 line-clamp-1 type-text-xs-regular text-[var(--text-tertiary)]">
                    {bl.snippet}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
