import type { BadgeColor } from "@/components/ui/badge";

export type NoteColorAccent =
  | "default"
  | "brand"
  | "blue"
  | "indigo"
  | "success"
  | "warning"
  | "pink";

export type NotesLayoutMode = "three-pane" | "grid" | "graph";
export type EditorViewMode = "write" | "split" | "preview";
export type NotesFilterView = "all" | "pinned" | "trash" | "folder" | "tag";
export type NotesSortMode = "updated" | "created" | "title";

export interface NoteFolder {
  id: string;
  name: string;
  color: BadgeColor;
  parentId?: string | null;
  isSystem?: boolean;
  createdAt: string;
}

export interface NoteAttachment {
  id: string;
  name: string;
  dataUrl: string;
  createdAt: string;
}

export interface NoteSnapshot {
  id: string;
  title: string;
  content: string;
  savedAt: string;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  folderId: string;
  tags: string[];
  color: NoteColorAccent;
  pinned: boolean;
  trashed: boolean;
  trashedAt?: string;
  attachments: NoteAttachment[];
  snapshots?: NoteSnapshot[];
  createdAt: string;
  updatedAt: string;
}

export interface NotesPreferences {
  defaultLayout: NotesLayoutMode;
  defaultEditorMode: EditorViewMode;
  sortBy: NotesSortMode;
  showWordCount: boolean;
}

export interface NotesStoreData {
  version: number;
  folders: NoteFolder[];
  notes: NoteItem[];
  preferences: NotesPreferences;
}

export const DEFAULT_NOTES_PREFERENCES: NotesPreferences = {
  defaultLayout: "three-pane",
  defaultEditorMode: "split",
  sortBy: "updated",
  showWordCount: true,
};

export const NOTE_COLOR_OPTIONS: Array<{
  id: NoteColorAccent;
  label: string;
  cardClass: string;
  swatchClass: string;
}> = [
  {
    id: "default",
    label: "Clean White",
    cardClass: "bg-[var(--bg-primary)] border-[var(--border-secondary)]",
    swatchClass: "bg-[var(--bg-primary)] border-[var(--border-primary)]",
  },
  {
    id: "brand",
    label: "Lavender Tint",
    cardClass: "bg-[var(--utility-brand-50)]/60 border-[var(--utility-brand-200)]",
    swatchClass: "bg-[var(--utility-brand-100)] border-[var(--utility-brand-400)]",
  },
  {
    id: "blue",
    label: "Sky Tint",
    cardClass: "bg-[var(--utility-blue-50)]/60 border-[var(--utility-blue-200)]",
    swatchClass: "bg-[var(--utility-blue-100)] border-[var(--utility-blue-400)]",
  },
  {
    id: "indigo",
    label: "Indigo Tint",
    cardClass: "bg-[var(--utility-indigo-50)]/60 border-[var(--utility-indigo-200)]",
    swatchClass: "bg-[var(--utility-indigo-100)] border-[var(--utility-indigo-400)]",
  },
  {
    id: "success",
    label: "Sage Tint",
    cardClass: "bg-[var(--utility-success-50)]/60 border-[var(--utility-success-200)]",
    swatchClass: "bg-[var(--utility-success-100)] border-[var(--utility-success-400)]",
  },
  {
    id: "warning",
    label: "Amber Tint",
    cardClass: "bg-[var(--utility-warning-50)]/65 border-[var(--utility-warning-200)]",
    swatchClass: "bg-[var(--utility-warning-100)] border-[var(--utility-warning-400)]",
  },
  {
    id: "pink",
    label: "Rose Tint",
    cardClass: "bg-[var(--utility-pink-50)]/60 border-[var(--utility-pink-200)]",
    swatchClass: "bg-[var(--utility-pink-100)] border-[var(--utility-pink-400)]",
  },
];
