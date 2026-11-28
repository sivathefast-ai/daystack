"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { BadgeColor } from "@/components/ui/badge";
import { getTodayIsoDate } from "@/lib/format";
import {
  getCurrentAuthUserId,
  initSupabaseAuth,
  subscribeAuthUserId,
} from "@/lib/supabase/auth-store";
import {
  fetchModuleStateFromCloud,
  pushModuleStateToCloud,
  setModuleSyncState,
} from "@/lib/supabase/sync-bridge";
import { buildSeedNotes, SEED_FOLDERS } from "../data/seed";
import {
  DEFAULT_NOTES_PREFERENCES,
  type NoteColorAccent,
  type NoteFolder,
  type NoteItem,
  type NoteSnapshot,
  type NotesPreferences,
  type NotesStoreData,
} from "../types/notes";
import { normalizeTagInput } from "../utils/markdown";
import { notesIdbGet, notesIdbSet } from "./idb";

const BASE_IDB_KEY = "notes-kb-root-v1";
const BASE_LS_KEY = "utility-hub:notes-kb-root-v1";

export function createNoteId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function getScopedKeys(userId: string | null) {
  if (!userId) return { idbKey: BASE_IDB_KEY, lsKey: BASE_LS_KEY };
  return {
    idbKey: `${BASE_IDB_KEY}:${userId}`,
    lsKey: `${BASE_LS_KEY}:${userId}`,
  };
}

function createDefaultStoreData(seedIso = "2026-01-01T09:00:00.000Z"): NotesStoreData {
  return {
    version: 1,
    folders: SEED_FOLDERS.map((f) => ({ ...f })),
    notes: buildSeedNotes(seedIso),
    preferences: { ...DEFAULT_NOTES_PREFERENCES },
  };
}

function mergeWithDefaults(raw: unknown): NotesStoreData {
  const defaults = createDefaultStoreData();
  if (!raw || typeof raw !== "object") return defaults;
  const rec = raw as Partial<NotesStoreData>;
  const folders =
    Array.isArray(rec.folders) && rec.folders.length > 0
      ? rec.folders
      : defaults.folders;
  return {
    version: 1,
    folders,
    notes: Array.isArray(rec.notes) ? rec.notes : defaults.notes,
    preferences: {
      ...DEFAULT_NOTES_PREFERENCES,
      ...(rec.preferences ?? {}),
    },
  };
}

const SERVER_SNAPSHOT: NotesStoreData = createDefaultStoreData("2026-01-01T09:00:00.000Z");

const store = {
  state: SERVER_SNAPSHOT,
  hydrated: false,
  hydrating: false,
  activeUserId: null as string | null,
  authBound: false,
  cloudTimer: null as number | null,
  listeners: new Set<() => void>(),
};

let snapshotCache: { data: NotesStoreData; isHydrated: boolean } = {
  data: store.state,
  isHydrated: store.hydrated,
};

const SERVER_RESULT = { data: SERVER_SNAPSHOT, isHydrated: false };

function emitChange() {
  snapshotCache = { data: store.state, isHydrated: store.hydrated };
  store.listeners.forEach((cb) => cb());
}

function scheduleNotesCloudPush(userId: string, next: NotesStoreData) {
  if (typeof window === "undefined") return;
  if (store.cloudTimer !== null) {
    window.clearTimeout(store.cloudTimer);
  }
  store.cloudTimer = window.setTimeout(() => {
    store.cloudTimer = null;
    if (store.activeUserId !== userId) return;
    void pushModuleStateToCloud(userId, "notes", next);
  }, 850);
}

function persistState(next: NotesStoreData, syncToCloud = true) {
  const scopeId = store.activeUserId;
  store.state = next;
  store.hydrated = true;
  emitChange();

  if (typeof window !== "undefined") {
    const { idbKey, lsKey } = getScopedKeys(scopeId);
    try {
      window.localStorage.setItem(lsKey, JSON.stringify(next));
    } catch {
      // Ignore quota errors on localStorage fallback
    }
    notesIdbSet(idbKey, next).catch(() => {
      // IndexedDB unavailable in restricted environments
    });
    if (syncToCloud && scopeId) {
      scheduleNotesCloudPush(scopeId, next);
    }
  }
}

async function hydrateForUser(userId: string | null) {
  if (typeof window === "undefined") return;
  if (store.hydrating && store.activeUserId === userId) return;
  if (store.cloudTimer !== null) {
    window.clearTimeout(store.cloudTimer);
    store.cloudTimer = null;
  }

  store.activeUserId = userId;
  store.hydrating = true;
  const { idbKey, lsKey } = getScopedKeys(userId);

  try {
    const fromIdb = await notesIdbGet<NotesStoreData>(idbKey);
    if (userId !== store.activeUserId) return;
    if (fromIdb) {
      store.state = mergeWithDefaults(fromIdb);
      store.hydrated = true;
      emitChange();
    } else {
      const rawLs = window.localStorage.getItem(lsKey);
      if (rawLs) {
        const parsed = JSON.parse(rawLs);
        store.state = mergeWithDefaults(parsed);
        store.hydrated = true;
        emitChange();
        notesIdbSet(idbKey, store.state).catch(() => {});
      } else {
        const fresh = createDefaultStoreData(new Date().toISOString());
        persistState(fresh, false);
      }
    }
  } catch {
    store.state = createDefaultStoreData(new Date().toISOString());
    store.hydrated = true;
    emitChange();
  } finally {
    store.hydrating = false;
  }

  if (userId) {
    const remote = await fetchModuleStateFromCloud<NotesStoreData>(
      userId,
      "notes"
    );
    if (userId !== store.activeUserId) return;
    if (remote.exists && remote.data) {
      persistState(mergeWithDefaults(remote.data), false);
    }
  } else {
    setModuleSyncState("notes", "local", null);
  }
}

export async function hasLocalGuestNotesData(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  let candidate: NotesStoreData | null = null;
  try {
    const stored = await notesIdbGet<NotesStoreData>(BASE_IDB_KEY);
    if (stored) candidate = mergeWithDefaults(stored);
  } catch {
    // ignore
  }
  if (!candidate) {
    try {
      const ls = window.localStorage.getItem(BASE_LS_KEY);
      if (ls) candidate = mergeWithDefaults(JSON.parse(ls));
    } catch {
      candidate = null;
    }
  }
  if (!candidate) return false;
  const seedIds = new Set([
    "note-welcome-cheatsheet",
    "note-work-sprint",
    "note-ideas-scratchpad",
  ]);
  return (
    candidate.notes.some((n) => !seedIds.has(n.id)) ||
    candidate.folders.some(
      (f) =>
        f.id !== "folder-general" &&
        f.id !== "folder-work" &&
        f.id !== "folder-ideas"
    )
  );
}

export async function importGuestNotesToActiveUser(): Promise<boolean> {
  const scopeUserId = store.activeUserId;
  if (!scopeUserId || typeof window === "undefined") return false;
  let candidate: NotesStoreData | null = null;
  try {
    const stored = await notesIdbGet<NotesStoreData>(BASE_IDB_KEY);
    if (stored) candidate = mergeWithDefaults(stored);
  } catch {
    // ignore
  }
  if (!candidate) {
    try {
      const ls = window.localStorage.getItem(BASE_LS_KEY);
      if (ls) candidate = mergeWithDefaults(JSON.parse(ls));
    } catch {
      candidate = null;
    }
  }
  if (!candidate) return false;
  persistState(candidate, true);
  return true;
}

export function useNotesState(): {
  data: NotesStoreData;
  isHydrated: boolean;
} {
  useEffect(() => {
    initSupabaseAuth();
    if (!store.authBound) {
      store.authBound = true;
      subscribeAuthUserId((uid) => {
        if (uid !== store.activeUserId) {
          void hydrateForUser(uid);
        }
      });
    }
    const uid = getCurrentAuthUserId();
    if (!store.hydrated || uid !== store.activeUserId) {
      void hydrateForUser(uid);
    }
  }, []);

  return useSyncExternalStore(
    (cb) => {
      store.listeners.add(cb);
      return () => store.listeners.delete(cb);
    },
    () => snapshotCache,
    () => SERVER_RESULT
  );
}

// ============================================================================
// Preferences
// ============================================================================

export function updateNotesPreferences(patch: Partial<NotesPreferences>) {
  persistState({
    ...store.state,
    preferences: { ...store.state.preferences, ...patch },
  });
}

// ============================================================================
// Folders CRUD
// ============================================================================

export function addNoteFolder(input: {
  name: string;
  color: BadgeColor;
  parentId?: string | null;
}): NoteFolder {
  const created: NoteFolder = {
    id: createNoteId("folder"),
    name: input.name.trim() || "Untitled Folder",
    color: input.color,
    parentId: input.parentId ?? null,
    createdAt: new Date().toISOString(),
  };
  persistState({
    ...store.state,
    folders: [...store.state.folders, created],
  });
  return created;
}

export function renameNoteFolder(
  folderId: string,
  patch: Partial<Pick<NoteFolder, "name" | "color" | "parentId">>
) {
  persistState({
    ...store.state,
    folders: store.state.folders.map((f) =>
      f.id === folderId
        ? {
            ...f,
            ...patch,
            name: patch.name !== undefined ? patch.name.trim() || f.name : f.name,
          }
        : f
    ),
  });
}

export function deleteNoteFolder(folderId: string) {
  const target = store.state.folders.find((f) => f.id === folderId);
  if (!target || target.isSystem) return;
  const fallbackId =
    store.state.folders.find((f) => f.isSystem)?.id ?? "folder-general";
  persistState({
    ...store.state,
    folders: store.state.folders
      .filter((f) => f.id !== folderId)
      .map((f) =>
        f.parentId === folderId ? { ...f, parentId: target.parentId ?? null } : f
      ),
    notes: store.state.notes.map((n) =>
      n.folderId === folderId ? { ...n, folderId: fallbackId } : n
    ),
  });
}

// ============================================================================
// Notes CRUD, Tags & Trash
// ============================================================================

export function createNote(input?: {
  title?: string;
  content?: string;
  folderId?: string;
  tags?: string[];
  color?: NoteColorAccent;
  pinned?: boolean;
}): NoteItem {
  const now = new Date().toISOString();
  const note: NoteItem = {
    id: createNoteId("note"),
    title: input?.title ?? "",
    content: input?.content ?? "",
    folderId: input?.folderId ?? "folder-general",
    tags: input?.tags ?? [],
    color: input?.color ?? "default",
    pinned: input?.pinned ?? false,
    trashed: false,
    attachments: [],
    createdAt: now,
    updatedAt: now,
  };
  persistState({
    ...store.state,
    notes: [note, ...store.state.notes],
  });
  return note;
}

export function updateNote(
  noteId: string,
  patch: Partial<
    Omit<NoteItem, "id" | "createdAt">
  >
) {
  const now = new Date().toISOString();
  persistState({
    ...store.state,
    notes: store.state.notes.map((n) =>
      n.id === noteId
        ? {
            ...n,
            ...patch,
            updatedAt: now,
          }
        : n
    ),
  });
}

export function duplicateNote(noteId: string): NoteItem | null {
  const source = store.state.notes.find((n) => n.id === noteId);
  if (!source) return null;
  const now = new Date().toISOString();
  const copy: NoteItem = {
    ...source,
    id: createNoteId("note"),
    title: source.title ? `${source.title} (Copy)` : "Untitled Note (Copy)",
    pinned: false,
    trashed: false,
    trashedAt: undefined,
    createdAt: now,
    updatedAt: now,
    tags: [...source.tags],
    attachments: source.attachments.map((a) => ({ ...a })),
  };
  persistState({
    ...store.state,
    notes: [copy, ...store.state.notes],
  });
  return copy;
}

export function addTagToNote(noteId: string, rawTag: string) {
  const tag = normalizeTagInput(rawTag);
  if (!tag) return;
  const target = store.state.notes.find((n) => n.id === noteId);
  if (!target || target.tags.includes(tag)) return;
  updateNote(noteId, { tags: [...target.tags, tag] });
}

export function removeTagFromNote(noteId: string, tag: string) {
  const target = store.state.notes.find((n) => n.id === noteId);
  if (!target) return;
  updateNote(noteId, { tags: target.tags.filter((t) => t !== tag) });
}

export function moveNoteToTrash(noteId: string) {
  const now = new Date().toISOString();
  persistState({
    ...store.state,
    notes: store.state.notes.map((n) =>
      n.id === noteId
        ? { ...n, trashed: true, pinned: false, trashedAt: now, updatedAt: now }
        : n
    ),
  });
}

export function restoreNoteFromTrash(noteId: string) {
  const now = new Date().toISOString();
  persistState({
    ...store.state,
    notes: store.state.notes.map((n) =>
      n.id === noteId
        ? { ...n, trashed: false, trashedAt: undefined, updatedAt: now }
        : n
    ),
  });
}

export function deleteNotePermanently(noteId: string) {
  persistState({
    ...store.state,
    notes: store.state.notes.filter((n) => n.id !== noteId),
  });
}

export function emptyTrashNotes() {
  persistState({
    ...store.state,
    notes: store.state.notes.filter((n) => !n.trashed),
  });
}

const subscribeNoop = () => () => {};

export function useNotesTodayIsoDate(): string {
  return useSyncExternalStore(
    subscribeNoop,
    () => getTodayIsoDate(),
    () => "2026-01-01"
  );
}

// ============================================================================
// Daily Notes & Version Snapshots
// ============================================================================

export function openOrCreateDailyNote(todayIso: string): NoteItem {
  const dailyTitle = `Daily Note · ${todayIso}`;
  const existing = store.state.notes.find(
    (n) => !n.trashed && n.title.trim().toLowerCase() === dailyTitle.toLowerCase()
  );
  if (existing) return existing;

  return createNote({
    title: dailyTitle,
    folderId: "folder-general",
    tags: ["daily"],
    color: "blue",
    content: `# Daily Note · ${todayIso}

## Top Focus Today
- [ ] 
- [ ] 

## Notes & Highlights
- 

## End-of-Day Reflection
> [!NOTE]
> What moved forward today? What deserves attention tomorrow?`,
  });
}

export function saveNoteSnapshot(noteId: string, force = false): boolean {
  const target = store.state.notes.find((n) => n.id === noteId);
  if (!target || target.trashed) return false;

  const existing = target.snapshots ?? [];
  const latest = existing[0];
  if (
    !force &&
    latest &&
    latest.title === target.title &&
    latest.content === target.content
  ) {
    return false;
  }
  if (!force && latest) {
    const elapsedMs = Date.now() - new Date(latest.savedAt).getTime();
    if (elapsedMs < 5 * 60 * 1000) return false;
  }

  const snap: NoteSnapshot = {
    id: createNoteId("snap"),
    title: target.title,
    content: target.content,
    savedAt: new Date().toISOString(),
  };

  persistState({
    ...store.state,
    notes: store.state.notes.map((n) =>
      n.id === noteId
        ? { ...n, snapshots: [snap, ...existing].slice(0, 20) }
        : n
    ),
  });
  return true;
}

export function restoreNoteSnapshot(noteId: string, snapshotId: string) {
  const target = store.state.notes.find((n) => n.id === noteId);
  const snap = target?.snapshots?.find((s) => s.id === snapshotId);
  if (!target || !snap) return;

  const currentBackup: NoteSnapshot = {
    id: createNoteId("snap"),
    title: target.title,
    content: target.content,
    savedAt: new Date().toISOString(),
  };

  const nextSnapshots = [currentBackup, ...(target.snapshots ?? [])].slice(0, 20);
  persistState({
    ...store.state,
    notes: store.state.notes.map((n) =>
      n.id === noteId
        ? {
            ...n,
            title: snap.title,
            content: snap.content,
            snapshots: nextSnapshots,
            updatedAt: new Date().toISOString(),
          }
        : n
    ),
  });
}

// ============================================================================
// Import, Backup & Reset
// ============================================================================

export function importNotesBackup(raw: unknown): {
  ok: boolean;
  error?: string;
} {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Invalid JSON structure." };
  }
  const obj = raw as Partial<NotesStoreData>;
  if (!Array.isArray(obj.notes)) {
    return { ok: false, error: "File is not a valid Notes backup." };
  }
  const next = mergeWithDefaults(obj);
  persistState(next);
  return { ok: true };
}

export function importMarkdownNotes(
  items: Array<{ fileName: string; content: string }>,
  folderId = "folder-general"
): NoteItem[] {
  const now = new Date().toISOString();
  const created: NoteItem[] = items.map((item) => {
    const cleanName = item.fileName.replace(/\.(md|markdown|txt)$/i, "").trim();
    const h1Match = /^#\s+(.+)$/m.exec(item.content);
    const title = cleanName || h1Match?.[1]?.trim() || "Imported Note";
    return {
      id: createNoteId("note"),
      title,
      content: item.content,
      folderId,
      tags: ["imported"],
      color: "default",
      pinned: false,
      trashed: false,
      attachments: [],
      createdAt: now,
      updatedAt: now,
    };
  });

  if (created.length > 0) {
    persistState({
      ...store.state,
      notes: [...created, ...store.state.notes],
    });
  }
  return created;
}

export function resetNotesWorkspace(mode: "starter" | "empty") {
  if (mode === "starter") {
    persistState(createDefaultStoreData(new Date().toISOString()));
    return;
  }
  persistState({
    version: 1,
    folders: [
      {
        id: "folder-general",
        name: "General",
        color: "brand",
        isSystem: true,
        createdAt: new Date().toISOString(),
      },
    ],
    notes: [],
    preferences: { ...DEFAULT_NOTES_PREFERENCES },
  });
}
