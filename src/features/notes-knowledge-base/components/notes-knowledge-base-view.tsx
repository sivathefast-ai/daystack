"use client";

import {
  ArrowLeft,
  Calendar,
  Columns3,
  Edit3,
  FileText,
  Folder,
  FolderPlus,
  LayoutGrid,
  Network,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Tag,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Badge,
  Button,
  EmptyState,
  Input,
  PageHeader,
  Select,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  addNoteFolder,
  addTagToNote,
  createNote,
  deleteNoteFolder,
  deleteNotePermanently,
  duplicateNote,
  emptyTrashNotes,
  importMarkdownNotes,
  importNotesBackup,
  moveNoteToTrash,
  openOrCreateDailyNote,
  removeTagFromNote,
  renameNoteFolder,
  resetNotesWorkspace,
  restoreNoteFromTrash,
  updateNote,
  updateNotesPreferences,
  useNotesState,
  useNotesTodayIsoDate,
} from "../storage/store";
import {
  NOTE_COLOR_OPTIONS,
  type NotesFilterView,
  type NoteFolder,
  type NoteItem,
  type NotesLayoutMode,
  type NotesSortMode,
} from "../types/notes";
import { findNoteByWikiTitle } from "../utils/links";
import { extractMarkdownExcerpt } from "../utils/markdown";
import { KnowledgeGraphView } from "./knowledge/knowledge-graph-view";
import { MarkdownEditor } from "./markdown/markdown-editor";
import { FolderModal } from "./modals/folder-modal";
import { NotesSettingsModal } from "./modals/notes-settings-modal";
import { QuickSwitcherModal } from "./modals/quick-switcher-modal";

export function NotesKnowledgeBaseView() {
  const { data } = useNotesState();
  const todayIso = useNotesTodayIsoDate();
  const { folders, notes, preferences } = data;

  const [layoutOverride, setLayoutOverride] =
    useState<NotesLayoutMode | null>(null);
  const layoutMode = layoutOverride ?? preferences.defaultLayout;
  const [filterView, setFilterView] = useState<NotesFilterView>("all");
  const [selectedFolderId, setSelectedFolderId] = useState<string>(
    folders[0]?.id ?? "folder-general"
  );
  const [selectedTag, setSelectedTag] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOverride, setSortOverride] = useState<NotesSortMode | null>(null);
  const sortBy = sortOverride ?? preferences.sortBy;

  const [selectedNoteId, setSelectedNoteId] = useState<string>(
    notes.find((n) => !n.trashed)?.id ?? ""
  );
  const [gridEditingNoteId, setGridEditingNoteId] = useState<string | null>(
    null
  );
  const [zenMode, setZenMode] = useState(false);
  const [quickSwitchOpen, setQuickSwitchOpen] = useState(false);
  const [quickSwitchKey, setQuickSwitchKey] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsKey, setSettingsKey] = useState(0);

  // Folder create/rename modal
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [folderModalKey, setFolderModalKey] = useState(0);
  const [editingFolder, setEditingFolder] = useState<NoteFolder | null>(null);

  useEffect(() => {
    function handleShortcut(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setQuickSwitchKey((k) => k + 1);
        setQuickSwitchOpen(true);
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  const folderById = useMemo(
    () => new Map(folders.map((f) => [f.id, f])),
    [folders]
  );

  const colorCardClassMap = useMemo(
    () => new Map(NOTE_COLOR_OPTIONS.map((c) => [c.id, c.cardClass])),
    []
  );

  const counts = useMemo(() => {
    let all = 0;
    let pinned = 0;
    let trash = 0;
    const byFolder = new Map<string, number>();
    const byTag = new Map<string, number>();

    for (const n of notes) {
      if (n.trashed) {
        trash += 1;
        continue;
      }
      all += 1;
      if (n.pinned) pinned += 1;
      byFolder.set(n.folderId, (byFolder.get(n.folderId) ?? 0) + 1);
      for (const t of n.tags) {
        byTag.set(t, (byTag.get(t) ?? 0) + 1);
      }
    }

    return {
      all,
      pinned,
      trash,
      byFolder,
      tags: Array.from(byTag.entries()).sort((a, b) => a[0].localeCompare(b[0])),
    };
  }, [notes]);

  // Helper returning descendant folder IDs so filtering a parent folder includes nested subfolders
  const visibleFolderIds = useMemo(() => {
    if (filterView !== "folder") return null;
    const set = new Set<string>([selectedFolderId]);
    for (const f of folders) {
      if (f.parentId === selectedFolderId) set.add(f.id);
    }
    return set;
  }, [filterView, selectedFolderId, folders]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (filterView === "trash") {
          if (!n.trashed) return false;
        } else {
          if (n.trashed) return false;
          if (filterView === "pinned" && !n.pinned) return false;
          if (
            filterView === "folder" &&
            visibleFolderIds &&
            !visibleFolderIds.has(n.folderId)
          ) {
            return false;
          }
          if (filterView === "tag" && !n.tags.includes(selectedTag)) {
            return false;
          }
        }

        if (q) {
          const hay =
            `${n.title} ${n.content} ${n.tags.join(" ")}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned && filterView !== "trash") {
          return a.pinned ? -1 : 1;
        }
        if (sortBy === "title") {
          return (a.title || "Untitled").localeCompare(b.title || "Untitled");
        }
        if (sortBy === "created") {
          return b.createdAt.localeCompare(a.createdAt);
        }
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [
    notes,
    filterView,
    visibleFolderIds,
    selectedTag,
    searchQuery,
    sortBy,
  ]);

  const activeNote = useMemo(() => {
    const id = layoutMode === "grid" ? gridEditingNoteId : selectedNoteId;
    if (!id) return filteredNotes[0] ?? null;
    return (
      notes.find((n) => n.id === id) ??
      (layoutMode === "three-pane" ? filteredNotes[0] ?? null : null)
    );
  }, [layoutMode, gridEditingNoteId, selectedNoteId, notes, filteredNotes]);

  const topFolders = useMemo(
    () => folders.filter((f) => !f.parentId),
    [folders]
  );

  function handleCreateNote() {
    const targetFolder =
      filterView === "folder" && selectedFolderId
        ? selectedFolderId
        : "folder-general";
    const targetTags =
      filterView === "tag" && selectedTag ? [selectedTag] : [];
    const created = createNote({
      title: "",
      content: "",
      folderId: targetFolder,
      tags: targetTags,
    });
    if (filterView === "trash") {
      setFilterView("all");
    }
    setSelectedNoteId(created.id);
    if (layoutMode === "grid") {
      setGridEditingNoteId(created.id);
    }
  }

  function handleDuplicate(noteId: string) {
    const copy = duplicateNote(noteId);
    if (copy) {
      setSelectedNoteId(copy.id);
      if (layoutMode === "grid") setGridEditingNoteId(copy.id);
    }
  }

  function handleTrash(noteId: string) {
    moveNoteToTrash(noteId);
    if (gridEditingNoteId === noteId) {
      setGridEditingNoteId(null);
    }
  }

  function openNewFolderModal() {
    setEditingFolder(null);
    setFolderModalKey((k) => k + 1);
    setFolderModalOpen(true);
  }

  function openEditFolderModal(folder: NoteFolder) {
    setEditingFolder(folder);
    setFolderModalKey((k) => k + 1);
    setFolderModalOpen(true);
  }

  function handleOpenNote(noteId: string) {
    setFilterView("all");
    setSelectedNoteId(noteId);
    if (layoutMode === "graph") {
      setLayoutOverride("three-pane");
    } else if (layoutMode === "grid") {
      setGridEditingNoteId(noteId);
    }
  }

  function handleNavigateWikiLink(targetTitle: string) {
    const existing = findNoteByWikiTitle(notes, targetTitle);
    if (existing) {
      handleOpenNote(existing.id);
      return;
    }
    const created = createNote({
      title: targetTitle,
      content: `# ${targetTitle}\n\n`,
      folderId:
        filterView === "folder" && selectedFolderId
          ? selectedFolderId
          : "folder-general",
    });
    handleOpenNote(created.id);
  }

  function renderEditor(targetNote: NoteItem, isZen: boolean) {
    return (
      <MarkdownEditor
        key={targetNote.id}
        note={targetNote}
        allNotes={notes}
        folders={folders}
        editorMode={preferences.defaultEditorMode}
        showWordCount={preferences.showWordCount}
        zenMode={isZen}
        onToggleZenMode={() => setZenMode(!isZen)}
        onChangeEditorMode={(m) =>
          updateNotesPreferences({ defaultEditorMode: m })
        }
        onOpenNote={handleOpenNote}
        onCreateLinkedNote={handleNavigateWikiLink}
        onNavigateWikiLink={handleNavigateWikiLink}
        onUpdateNote={updateNote}
        onAddTag={addTagToNote}
        onRemoveTag={removeTagFromNote}
        onDuplicateNote={handleDuplicate}
        onTrashNote={handleTrash}
        onRestoreNote={restoreNoteFromTrash}
        onDeleteForever={deleteNotePermanently}
      />
    );
  }

  function formatShortDate(iso: string): string {
    try {
      return new Date(iso).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
    } catch {
      return iso.slice(0, 10);
    }
  }

  function renderNoteCardContent(n: NoteItem, compact = false, isSelected = false) {
    const folder = folderById.get(n.folderId);
    const tintClass =
      colorCardClassMap.get(n.color) ??
      "bg-[var(--bg-primary)] border-[var(--border-secondary)]";

    return (
      <div
        className={cn(
          "rounded-[var(--radius-lg)] border p-[var(--spacing-md)] transition-all",
          tintClass,
          isSelected &&
            "border-[var(--border-brand-solid)] ring-1 ring-inset ring-[var(--border-brand-solid)] shadow-[var(--shadow-sm)]",
          !compact && "flex h-full flex-col justify-between shadow-[var(--shadow-xs)] hover:border-[var(--border-brand)]"
        )}
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-1 type-text-sm-semibold text-[var(--text-primary)]">
              {n.title.trim() || "Untitled Note"}
            </h3>
            {n.pinned ? (
              <Pin className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-[var(--text-brand-secondary)] text-[var(--text-brand-secondary)]" />
            ) : null}
          </div>
          <p className="mt-1 line-clamp-2 type-text-xs-regular text-[var(--text-tertiary)]">
            {extractMarkdownExcerpt(n.content, compact ? 85 : 130)}
          </p>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {folder ? (
              <Badge size="sm" color={folder.color}>
                {folder.name}
              </Badge>
            ) : null}
            {n.tags.slice(0, 2).map((t) => (
              <span
                key={t}
                className="rounded-[var(--radius-full)] bg-[var(--bg-secondary)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-tertiary)]"
              >
                #{t}
              </span>
            ))}
          </div>
          <span className="type-text-xs-regular text-[var(--text-quaternary)]">
            {formatShortDate(n.updatedAt)}
          </span>
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <aside className="space-y-[var(--spacing-lg)]">
      {/* Smart Filters */}
      <div className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-lg)] shadow-[var(--shadow-xs)]">
        <p className="mb-2 type-text-xs-semibold uppercase tracking-wide text-[var(--text-quaternary)]">
          Library
        </p>
        <div className="space-y-1">
          {[
            {
              id: "all" as NotesFilterView,
              label: "All Notes",
              icon: FileText,
              count: counts.all,
            },
            {
              id: "pinned" as NotesFilterView,
              label: "Pinned",
              icon: Pin,
              count: counts.pinned,
            },
            {
              id: "trash" as NotesFilterView,
              label: "Trash",
              icon: Trash2,
              count: counts.trash,
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = filterView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setFilterView(item.id);
                  setGridEditingNoteId(null);
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between rounded-[var(--radius-md)] border px-2.5 py-2 type-text-sm-medium transition-colors",
                  active
                    ? "border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)] text-[var(--utility-brand-700)]"
                    : "border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"
                )}
              >
                <span className="flex items-center gap-2">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                <span
                  className={cn(
                    "type-text-xs-semibold",
                    active
                      ? "text-[var(--utility-brand-700)]/80"
                      : "text-[var(--text-quaternary)]"
                  )}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Notebooks / Folders */}
      <div className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-lg)] shadow-[var(--shadow-xs)]">
        <div className="mb-2 flex items-center justify-between">
          <p className="type-text-xs-semibold uppercase tracking-wide text-[var(--text-quaternary)]">
            Folders
          </p>
          <Button
            size="sm"
            hierarchy="tertiary-gray"
            onClick={openNewFolderModal}
            title="New folder"
            className="!px-2"
          >
            <FolderPlus className="h-3.5 w-3.5" />
          </Button>
        </div>

        <div className="space-y-1">
          {topFolders.map((folder) => {
            const children = folders.filter((f) => f.parentId === folder.id);
            const active =
              filterView === "folder" && selectedFolderId === folder.id;
            const folderCount =
              (counts.byFolder.get(folder.id) ?? 0) +
              children.reduce(
                (acc, c) => acc + (counts.byFolder.get(c.id) ?? 0),
                0
              );

            return (
              <div key={folder.id} className="space-y-0.5">
                <div
                  className={cn(
                    "group flex items-center justify-between rounded-[var(--radius-md)] border px-2.5 py-1.5 transition-colors",
                    active
                      ? "border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)] text-[var(--utility-brand-700)]"
                      : "border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setFilterView("folder");
                      setSelectedFolderId(folder.id);
                      setGridEditingNoteId(null);
                    }}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left type-text-sm-medium"
                  >
                    <Folder className="h-4 w-4 shrink-0" />
                    <span className="truncate">{folder.name}</span>
                  </button>
                  <div className="flex items-center gap-1">
                    <span
                      className={cn(
                        "type-text-xs-semibold",
                        active
                          ? "text-[var(--utility-brand-700)]/80"
                          : "text-[var(--text-quaternary)]"
                      )}
                    >
                      {folderCount}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditFolderModal(folder)}
                      title="Edit folder"
                      className="cursor-pointer opacity-70 hover:opacity-100"
                    >
                      <Edit3 className="h-3 w-3" />
                    </button>
                    {!folder.isSystem ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedFolderId === folder.id) {
                            setFilterView("all");
                          }
                          deleteNoteFolder(folder.id);
                        }}
                        title="Delete folder"
                        className="cursor-pointer text-[var(--text-quaternary)] hover:text-[var(--text-error-primary)]"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    ) : null}
                  </div>
                </div>

                {/* Nested Sub-folders */}
                {children.map((sub) => {
                  const subActive =
                    filterView === "folder" && selectedFolderId === sub.id;
                  return (
                    <div
                      key={sub.id}
                      className={cn(
                        "ml-4 flex items-center justify-between rounded-[var(--radius-md)] border px-2.5 py-1 transition-colors",
                        subActive
                          ? "border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)] text-[var(--utility-brand-700)]"
                          : "border-transparent text-[var(--text-tertiary)] hover:bg-[var(--bg-secondary)]"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setFilterView("folder");
                          setSelectedFolderId(sub.id);
                          setGridEditingNoteId(null);
                        }}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left type-text-xs-medium"
                      >
                        <Folder className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{sub.name}</span>
                      </button>
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] text-[var(--text-quaternary)]">
                          {counts.byFolder.get(sub.id) ?? 0}
                        </span>
                        <button
                          type="button"
                          onClick={() => openEditFolderModal(sub)}
                          title="Edit subfolder"
                          className="cursor-pointer opacity-70 hover:opacity-100"
                        >
                          <Edit3 className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (selectedFolderId === sub.id) {
                              setFilterView("all");
                            }
                            deleteNoteFolder(sub.id);
                          }}
                          title="Delete subfolder"
                          className="cursor-pointer text-[var(--text-quaternary)] hover:text-[var(--text-error-primary)]"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* Tags List */}
      <div className="rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-lg)] shadow-[var(--shadow-xs)]">
        <p className="mb-2 type-text-xs-semibold uppercase tracking-wide text-[var(--text-quaternary)]">
          Tags
        </p>
        {counts.tags.length === 0 ? (
          <p className="type-text-xs-regular text-[var(--text-quaternary)]">
            Add tags inside any note to browse topics here.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {counts.tags.map(([tag, count]) => {
              const active = filterView === "tag" && selectedTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    setFilterView("tag");
                    setSelectedTag(tag);
                    setGridEditingNoteId(null);
                  }}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1 rounded-[var(--radius-full)] border px-2.5 py-0.5 type-text-xs-medium transition-colors",
                    active
                      ? "border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)] text-[var(--utility-brand-700)]"
                      : "border-[var(--border-secondary)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:border-[var(--border-primary)]"
                  )}
                >
                  <Tag className="h-3 w-3" />#{tag}
                  <span className="text-[10px] opacity-70">{count}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );

  return (
    <div className="space-y-[var(--spacing-2xl)]">
      {!zenMode ? (
        <>
          <PageHeader
            title="Notes & Knowledge Base"
            description="Offline-first Markdown notes, folders, tags, live split preview, and visual Keep-style cards."
            breadcrumbs={[
              { label: "Home Dashboard", href: "/" },
              { label: "Notes & Knowledge Base" },
            ]}
            actions={
              <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
                {/* Layout Switcher */}
                <div className="inline-flex rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-0.5">
                  {(
                    [
                      {
                        id: "three-pane" as NotesLayoutMode,
                        label: "3-Pane",
                        icon: Columns3,
                      },
                      {
                        id: "grid" as NotesLayoutMode,
                        label: "Card Grid",
                        icon: LayoutGrid,
                      },
                      {
                        id: "graph" as NotesLayoutMode,
                        label: "Knowledge Graph",
                        icon: Network,
                      },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const active = layoutMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setLayoutOverride(opt.id);
                          setGridEditingNoteId(null);
                          updateNotesPreferences({ defaultLayout: opt.id });
                        }}
                        className={cn(
                          "inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] px-3 py-1.5 type-text-xs-semibold transition-colors",
                          active
                            ? "bg-[var(--bg-primary)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
                            : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                <Button
                  size="md"
                  hierarchy="secondary-gray"
                  iconLeading={<Calendar className="h-4 w-4" />}
                  onClick={() => {
                    const daily = openOrCreateDailyNote(todayIso);
                    handleOpenNote(daily.id);
                  }}
                >
                  Today&apos;s Note
                </Button>

                <Button
                  size="md"
                  hierarchy="secondary-gray"
                  iconLeading={<Search className="h-4 w-4" />}
                  onClick={() => {
                    setQuickSwitchKey((k) => k + 1);
                    setQuickSwitchOpen(true);
                  }}
                >
                  Quick Switch
                </Button>

                <Button
                  size="md"
                  hierarchy="tertiary-gray"
                  iconLeading={<Settings className="h-4 w-4" />}
                  onClick={() => {
                    setSettingsKey((k) => k + 1);
                    setSettingsOpen(true);
                  }}
                  title="Preferences, .md import & JSON backup"
                  className="!px-2.5"
                />

                <Button
                  size="md"
                  hierarchy="primary"
                  iconLeading={<Plus className="h-4 w-4" />}
                  onClick={handleCreateNote}
                >
                  New Note
                </Button>
              </div>
            }
          />

          {/* Search & Trash Controls Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="w-full sm:max-w-sm">
              <Input
                inputSize="sm"
                placeholder="Search titles, Markdown content, or tags..."
                iconLeading={<Search className="h-4 w-4" />}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {filterView === "trash" && counts.trash > 0 ? (
                <Button
                  size="sm"
                  hierarchy="secondary-gray"
                  destructive
                  onClick={emptyTrashNotes}
                >
                  Empty Trash ({counts.trash})
                </Button>
              ) : null}

              <Select
                compact
                aria-label="Sort notes"
                value={sortBy}
                onChange={(e) => {
                  const next = e.target.value as NotesSortMode;
                  setSortOverride(next);
                  updateNotesPreferences({ sortBy: next });
                }}
                className="w-44"
              >
                <option value="updated">Sort: Recently Edited</option>
                <option value="created">Sort: Date Created</option>
                <option value="title">Sort: Title (A–Z)</option>
              </Select>
            </div>
          </div>
        </>
      ) : null}

      {/* Main Content Area: Zen Mode, Knowledge Graph, 3-Pane, or Keep-Style Card Grid */}
      {zenMode && activeNote ? (
        <div className="mx-auto max-w-5xl">{renderEditor(activeNote, true)}</div>
      ) : layoutMode === "graph" ? (
        <KnowledgeGraphView
          notes={notes}
          folders={folders}
          onOpenNoteInEditor={(noteId) => {
            setSelectedNoteId(noteId);
            setLayoutOverride("three-pane");
          }}
        />
      ) : layoutMode === "three-pane" ? (
        <div className="grid grid-cols-1 gap-[var(--spacing-lg)] lg:grid-cols-12">
          {/* Pane 1: Sidebar */}
          <div className="lg:col-span-3">{sidebarContent}</div>

          {/* Pane 2: Note Selector List */}
          <div className="lg:col-span-3">
            <div className="space-y-2 rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-md)] shadow-[var(--shadow-xs)]">
              <div className="flex items-center justify-between px-1 pb-1">
                <span className="type-text-xs-semibold text-[var(--text-tertiary)]">
                  {filterView === "folder"
                    ? folderById.get(selectedFolderId)?.name ?? "Folder"
                    : filterView === "tag"
                      ? `#${selectedTag}`
                      : filterView === "pinned"
                        ? "Pinned Notes"
                        : filterView === "trash"
                          ? "Trash"
                          : "All Notes"}{" "}
                  ({filteredNotes.length})
                </span>
              </div>

              {filteredNotes.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="type-text-xs-regular text-[var(--text-quaternary)]">
                    No notes in this view.
                  </p>
                  {filterView !== "trash" ? (
                    <Button
                      size="sm"
                      hierarchy="secondary-gray"
                      className="mt-3"
                      onClick={handleCreateNote}
                    >
                      Create Note
                    </Button>
                  ) : null}
                </div>
              ) : (
                <div className="max-h-[580px] space-y-2 overflow-y-auto p-0.5">
                  {filteredNotes.map((n) => {
                    const selected = activeNote?.id === n.id;
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => setSelectedNoteId(n.id)}
                        className={cn(
                          "w-full cursor-pointer rounded-[var(--radius-lg)] text-left transition-all",
                          !selected && "hover:opacity-90"
                        )}
                      >
                        {renderNoteCardContent(n, true, selected)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Pane 3: Live Markdown Editor */}
          <div className="lg:col-span-6">
            {activeNote ? (
              renderEditor(activeNote, false)
            ) : (
              <EmptyState
                icon={<FileText className="h-6 w-6" />}
                title="Select or create a note"
                description="Choose a note from the list or start a fresh Markdown note."
                actions={
                  <Button
                    size="sm"
                    hierarchy="primary"
                    iconLeading={<Plus className="h-4 w-4" />}
                    onClick={handleCreateNote}
                  >
                    New Note
                  </Button>
                }
              />
            )}
          </div>
        </div>
      ) : (
        /* Card Grid View */
        <div className="grid grid-cols-1 gap-[var(--spacing-xl)] lg:grid-cols-12">
          <div className="lg:col-span-3">{sidebarContent}</div>

          <div className="lg:col-span-9">
            {gridEditingNoteId && activeNote ? (
              <div className="space-y-3">
                <Button
                  size="sm"
                  hierarchy="secondary-gray"
                  iconLeading={<ArrowLeft className="h-4 w-4" />}
                  onClick={() => setGridEditingNoteId(null)}
                >
                  Back to Card Grid
                </Button>
                {renderEditor(activeNote, false)}
              </div>
            ) : filteredNotes.length === 0 ? (
              <EmptyState
                icon={<FileText className="h-6 w-6" />}
                title="No notes match this filter"
                description="Create a new note or switch folders/tags in the sidebar."
                actions={
                  filterView !== "trash" ? (
                    <Button
                      size="sm"
                      hierarchy="primary"
                      iconLeading={<Plus className="h-4 w-4" />}
                      onClick={handleCreateNote}
                    >
                      New Note
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="grid grid-cols-1 gap-[var(--spacing-lg)] sm:grid-cols-2 xl:grid-cols-3">
                {filteredNotes.map((n) => (
                  <div key={n.id} className="group relative h-full">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setGridEditingNoteId(n.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setGridEditingNoteId(n.id);
                        }
                      }}
                      className="h-full cursor-pointer text-left"
                    >
                      {renderNoteCardContent(n, false)}
                    </div>

                    {/* Quick Card Hover Actions */}
                    <div className="absolute right-2.5 top-2.5 hidden items-center gap-1 rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-primary)]/95 p-0.5 shadow-[var(--shadow-xs)] group-hover:flex">
                      {!n.trashed ? (
                        <>
                          <button
                            type="button"
                            title={n.pinned ? "Unpin" : "Pin"}
                            onClick={(e) => {
                              e.stopPropagation();
                              updateNote(n.id, { pinned: !n.pinned });
                            }}
                            className="cursor-pointer rounded p-1 text-[var(--text-tertiary)] hover:bg-[var(--bg-secondary)]"
                          >
                            <Pin className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Move to Trash"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleTrash(n.id);
                            }}
                            className="cursor-pointer rounded p-1 text-[var(--text-tertiary)] hover:text-[var(--text-error-primary)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          title="Restore"
                          onClick={(e) => {
                            e.stopPropagation();
                            restoreNoteFromTrash(n.id);
                          }}
                          className="cursor-pointer rounded p-1 text-[var(--text-brand-secondary)] hover:bg-[var(--bg-secondary)]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <FolderModal
        key={`folder-${folderModalKey}`}
        open={folderModalOpen}
        folder={editingFolder}
        allFolders={folders}
        onClose={() => setFolderModalOpen(false)}
        onSave={(payload) => {
          if (payload.id) {
            renameNoteFolder(payload.id, {
              name: payload.name,
              color: payload.color,
              parentId: payload.parentId,
            });
          } else {
            const created = addNoteFolder({
              name: payload.name,
              color: payload.color,
              parentId: payload.parentId,
            });
            setFilterView("folder");
            setSelectedFolderId(created.id);
          }
        }}
      />

      <QuickSwitcherModal
        key={`quick-${quickSwitchKey}`}
        open={quickSwitchOpen}
        notes={notes}
        folders={folders}
        onClose={() => setQuickSwitchOpen(false)}
        onSelectNote={handleOpenNote}
        onCreateNoteWithTitle={handleNavigateWikiLink}
      />

      <NotesSettingsModal
        key={`settings-${settingsKey}`}
        open={settingsOpen}
        data={data}
        todayIso={todayIso}
        onClose={() => setSettingsOpen(false)}
        onUpdatePreferences={(patch) => {
          updateNotesPreferences(patch);
          if (patch.defaultLayout) setLayoutOverride(patch.defaultLayout);
          if (patch.sortBy) setSortOverride(patch.sortBy);
        }}
        onImportBackup={importNotesBackup}
        onImportMarkdown={(items) => {
          const imported = importMarkdownNotes(
            items,
            filterView === "folder" && selectedFolderId
              ? selectedFolderId
              : "folder-general"
          );
          if (imported[0]) {
            handleOpenNote(imported[0].id);
          }
        }}
        onResetWorkspace={(mode) => {
          resetNotesWorkspace(mode);
          setFilterView("all");
          setGridEditingNoteId(null);
        }}
      />
    </div>
  );
}
