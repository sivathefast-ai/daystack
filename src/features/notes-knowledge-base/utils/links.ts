import type { NoteItem } from "../types/notes";

export interface WikiLinkReference {
  rawTitle: string;
  alias?: string;
}

export interface BacklinkMatch {
  sourceNote: NoteItem;
  snippet: string;
}

/**
 * Parses [[Note Title]] or [[Note Title|Alias]] references while skipping fenced code blocks.
 */
export function extractWikiLinkTargets(content: string): WikiLinkReference[] {
  const withoutCode = content.replace(/```[\s\S]*?```/g, " ");
  const regex = /\[\[([^[\]|]+?)(?:\|([^[\]]+?))?\]\]/g;
  const seen = new Set<string>();
  const refs: WikiLinkReference[] = [];

  let match: RegExpExecArray | null = regex.exec(withoutCode);
  while (match !== null) {
    const rawTitle = match[1].trim();
    const alias = match[2]?.trim();
    const key = rawTitle.toLowerCase();
    if (rawTitle && !seen.has(key)) {
      seen.add(key);
      refs.push({ rawTitle, alias });
    }
    match = regex.exec(withoutCode);
  }
  return refs;
}

export function findNoteByWikiTitle(
  notes: NoteItem[],
  wikiTitle: string
): NoteItem | null {
  const needle = wikiTitle.trim().toLowerCase();
  if (!needle) return null;
  return (
    notes.find(
      (n) => !n.trashed && n.title.trim().toLowerCase() === needle
    ) ?? null
  );
}

export function extractSnippetForWikiTitle(
  content: string,
  targetTitle: string
): string {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const lowerTarget = targetTitle.trim().toLowerCase();
  for (const line of lines) {
    if (line.toLowerCase().includes(`[[${lowerTarget}`)) {
      const cleaned = line.trim();
      return cleaned.length > 140 ? `${cleaned.slice(0, 140)}…` : cleaned;
    }
  }
  return "Referenced in note body";
}

export function computeNoteBacklinks(
  targetNote: NoteItem,
  allNotes: NoteItem[]
): BacklinkMatch[] {
  const titleLower = targetNote.title.trim().toLowerCase();
  if (!titleLower) return [];

  const results: BacklinkMatch[] = [];
  for (const candidate of allNotes) {
    if (candidate.id === targetNote.id || candidate.trashed) continue;
    const refs = extractWikiLinkTargets(candidate.content);
    if (refs.some((r) => r.rawTitle.toLowerCase() === titleLower)) {
      results.push({
        sourceNote: candidate,
        snippet: extractSnippetForWikiTitle(
          candidate.content,
          targetNote.title
        ),
      });
    }
  }
  return results;
}
