"use client";

import {
  Bold,
  CheckCircle2,
  CheckSquare,
  Code,
  Columns2,
  Copy,
  Download,
  Eye,
  FileCode2,
  Heading1,
  Heading2,
  Heading3,
  History,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Minus,
  PenLine,
  Pin,
  Quote,
  RotateCcw,
  Sparkles,
  Strikethrough,
  Table,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Badge, Button, Select } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  createNoteId,
  restoreNoteSnapshot,
  saveNoteSnapshot,
} from "../../storage/store";
import {
  NOTE_COLOR_OPTIONS,
  type EditorViewMode,
  type NoteAttachment,
  type NoteColorAccent,
  type NoteFolder,
  type NoteItem,
} from "../../types/notes";
import {
  computeMarkdownStats,
  toggleMarkdownChecklistLine,
} from "../../utils/markdown";
import { compressNoteImage } from "../../utils/media";
import { BacklinksPanel } from "../knowledge/backlinks-panel";
import { VersionHistoryModal } from "../modals/version-history-modal";
import { MarkdownPreview } from "./markdown-preview";

interface MarkdownEditorProps {
  note: NoteItem;
  allNotes: NoteItem[];
  folders: NoteFolder[];
  editorMode: EditorViewMode;
  showWordCount: boolean;
  zenMode: boolean;
  onToggleZenMode: () => void;
  onChangeEditorMode: (mode: EditorViewMode) => void;
  onOpenNote: (noteId: string) => void;
  onCreateLinkedNote: (title: string) => void;
  onNavigateWikiLink: (targetTitle: string) => void;
  onUpdateNote: (
    noteId: string,
    patch: Partial<Omit<NoteItem, "id" | "createdAt">>
  ) => void;
  onAddTag: (noteId: string, tag: string) => void;
  onRemoveTag: (noteId: string, tag: string) => void;
  onDuplicateNote: (noteId: string) => void;
  onTrashNote: (noteId: string) => void;
  onRestoreNote: (noteId: string) => void;
  onDeleteForever: (noteId: string) => void;
}

const TOOLBAR_ITEMS: Array<{
  icon: typeof Bold;
  title: string;
  prefix: string;
  suffix: string;
  placeholder: string;
  blockLinePrefix?: boolean;
}> = [
  { icon: Heading1, title: "Heading 1", prefix: "# ", suffix: "", placeholder: "", blockLinePrefix: true },
  { icon: Heading2, title: "Heading 2", prefix: "## ", suffix: "", placeholder: "", blockLinePrefix: true },
  { icon: Heading3, title: "Heading 3", prefix: "### ", suffix: "", placeholder: "", blockLinePrefix: true },
  { icon: Bold, title: "Bold", prefix: "**", suffix: "**", placeholder: "bold text" },
  { icon: Italic, title: "Italic", prefix: "*", suffix: "*", placeholder: "italic text" },
  { icon: Strikethrough, title: "Strikethrough", prefix: "~~", suffix: "~~", placeholder: "strikethrough" },
  { icon: Code, title: "Inline Code", prefix: "`", suffix: "`", placeholder: "code" },
  { icon: FileCode2, title: "Code Block", prefix: "\n```ts\n", suffix: "\n```\n", placeholder: "// code here" },
  { icon: Quote, title: "Blockquote", prefix: "> ", suffix: "", placeholder: "", blockLinePrefix: true },
  { icon: List, title: "Bullet List", prefix: "- ", suffix: "", placeholder: "", blockLinePrefix: true },
  { icon: ListOrdered, title: "Numbered List", prefix: "1. ", suffix: "", placeholder: "", blockLinePrefix: true },
  { icon: CheckSquare, title: "Checklist Item", prefix: "- [ ] ", suffix: "", placeholder: "", blockLinePrefix: true },
  {
    icon: Table,
    title: "Markdown Table",
    prefix: "\n| Column A | Column B |\n| --- | --- |\n| ",
    suffix: " | Value |\n",
    placeholder: "Item",
  },
  { icon: Link2, title: "Link", prefix: "[", suffix: "](https://)", placeholder: "link label" },
  { icon: Minus, title: "Divider", prefix: "\n---\n", suffix: "", placeholder: "" },
];

interface SlashCommandItem {
  id: string;
  label: string;
  description: string;
  keywords: string;
  snippet: string;
}

const SLASH_COMMANDS: SlashCommandItem[] = [
  {
    id: "h1",
    label: "Heading 1",
    description: "Large section title (# )",
    keywords: "heading 1 title h1",
    snippet: "# ",
  },
  {
    id: "h2",
    label: "Heading 2",
    description: "Subsection header (## )",
    keywords: "heading 2 subtitle h2",
    snippet: "## ",
  },
  {
    id: "h3",
    label: "Heading 3",
    description: "Small header (### )",
    keywords: "heading 3 h3",
    snippet: "### ",
  },
  {
    id: "checklist",
    label: "Checklist / To-Do",
    description: "Interactive checkbox item (- [ ] )",
    keywords: "todo task checklist checkbox",
    snippet: "- [ ] ",
  },
  {
    id: "code",
    label: "Code Block",
    description: "Fenced code snippet with Copy button",
    keywords: "code block snippet ts js",
    snippet: "```ts\n// code here\n```\n",
  },
  {
    id: "callout-note",
    label: "Callout · Note",
    description: "Highlighted info callout box",
    keywords: "callout note info box",
    snippet: "> [!NOTE]\n> Key context or insight here.\n",
  },
  {
    id: "callout-tip",
    label: "Callout · Tip",
    description: "Highlighted helpful tip box",
    keywords: "callout tip hint",
    snippet: "> [!TIP]\n> Helpful reminder or shortcut.\n",
  },
  {
    id: "callout-warn",
    label: "Callout · Warning",
    description: "Highlighted caution callout box",
    keywords: "callout warning alert",
    snippet: "> [!WARNING]\n> Important caveat to watch out for.\n",
  },
  {
    id: "table",
    label: "Table",
    description: "2-column Markdown table",
    keywords: "table grid columns",
    snippet: "| Column A | Column B |\n| --- | --- |\n| Value 1 | Value 2 |\n",
  },
  {
    id: "divider",
    label: "Divider",
    description: "Horizontal separator line (---)",
    keywords: "divider hr line separator",
    snippet: "---\n",
  },
  {
    id: "tpl-meeting",
    label: "Template: Meeting Notes",
    description: "Attendees, agenda, decisions & action items",
    keywords: "template meeting sync notes",
    snippet:
      "## Meeting Notes\n\n- **Attendees:** \n- **Topic:** \n\n### Agenda\n1. \n\n### Action Items\n- [ ] \n",
  },
  {
    id: "tpl-brief",
    label: "Template: Project Brief",
    description: "Goal, scope, risks & milestones",
    keywords: "template project brief spec",
    snippet:
      "## Project Brief\n\n> [!NOTE]\n> One-sentence summary of the goal.\n\n### Scope & Milestones\n- [ ] Milestone 1\n- [ ] Milestone 2\n\n### Open Questions\n- \n",
  },
  {
    id: "tpl-book",
    label: "Template: Book / Article Notes",
    description: "Summary, key takeaways & favorite quotes",
    keywords: "template book reading summary quotes",
    snippet:
      "## Reading Summary\n\n- **Author / Source:** \n\n### Key Takeaways\n1. \n\n### Memorable Quotes\n> \n",
  },
];

export function MarkdownEditor({
  note,
  allNotes,
  folders,
  editorMode,
  showWordCount,
  zenMode,
  onToggleZenMode,
  onChangeEditorMode,
  onOpenNote,
  onCreateLinkedNote,
  onNavigateWikiLink,
  onUpdateNote,
  onAddTag,
  onRemoveTag,
  onDuplicateNote,
  onTrashNote,
  onRestoreNote,
  onDeleteForever,
}: MarkdownEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const [saveStatus, setSaveStatus] = useState<"saved" | "saving">("saved");
  const [tagDraft, setTagDraft] = useState("");
  const [slashState, setSlashState] = useState<{
    triggerIndex: number;
    query: string;
  } | null>(null);
  const [slashIndex, setSlashIndex] = useState(0);
  const [wikiState, setWikiState] = useState<{
    triggerIndex: number;
    query: string;
  } | null>(null);
  const [wikiIndex, setWikiIndex] = useState(0);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const stats = computeMarkdownStats(note.content);

  const wikiMatches = useMemo(() => {
    if (!wikiState) return [];
    const q = wikiState.query.trim().toLowerCase();
    return allNotes
      .filter((n) => !n.trashed && n.id !== note.id)
      .filter((n) => !q || n.title.toLowerCase().includes(q))
      .slice(0, 8);
  }, [wikiState, allNotes, note.id]);

  const slashMatches = useMemo(() => {
    if (!slashState) return [];
    const q = slashState.query.toLowerCase();
    if (!q) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(q) ||
        cmd.keywords.includes(q) ||
        cmd.description.toLowerCase().includes(q)
    );
  }, [slashState]);

  function triggerAutoSave(
    patch: Partial<Omit<NoteItem, "id" | "createdAt">>
  ) {
    setSaveStatus("saving");
    onUpdateNote(note.id, patch);
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      setSaveStatus("saved");
      saveNoteSnapshot(note.id, false);
    }, 350);
  }

  function handleExportMarkdown() {
    const slug = (note.title.trim() || "untitled-note")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const frontmatter = note.tags.length
      ? `---\ntitle: "${note.title.replace(/"/g, '\\"')}"\ntags: [${note.tags.join(", ")}]\n---\n\n`
      : "";
    const body = `${frontmatter}${note.content}`;
    const blob = new Blob([body], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug || "note"}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function applyFormat(
    prefix: string,
    suffix = "",
    placeholder = "text",
    blockLinePrefix = false
  ) {
    const el = textareaRef.current;
    if (!el) return;

    const start = el.selectionStart;
    const end = el.selectionEnd;
    const value = note.content;
    const selected = value.slice(start, end);

    let nextContent: string;
    let nextCursorStart: number;
    let nextCursorEnd: number;

    if (blockLinePrefix) {
      const lineStart = value.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
      const before = value.slice(0, lineStart);
      const after = value.slice(lineStart);
      nextContent = `${before}${prefix}${after}`;
      nextCursorStart = start + prefix.length;
      nextCursorEnd = end + prefix.length;
    } else if (selected) {
      nextContent = `${value.slice(0, start)}${prefix}${selected}${suffix}${value.slice(end)}`;
      nextCursorStart = start + prefix.length;
      nextCursorEnd = end + prefix.length;
    } else {
      const inserted = `${prefix}${placeholder}${suffix}`;
      nextContent = `${value.slice(0, start)}${inserted}${value.slice(end)}`;
      nextCursorStart = start + prefix.length;
      nextCursorEnd = start + prefix.length + placeholder.length;
    }

    setSlashState(null);
    triggerAutoSave({ content: nextContent });
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextCursorStart, nextCursorEnd);
    });
  }

  function applySlashCommand(cmd: SlashCommandItem) {
    const el = textareaRef.current;
    if (!el || !slashState) return;
    const cursor = el.selectionStart;
    const before = note.content.slice(0, slashState.triggerIndex);
    const after = note.content.slice(cursor);
    const nextContent = `${before}${cmd.snippet}${after}`;
    const nextCursor = slashState.triggerIndex + cmd.snippet.length;

    setSlashState(null);
    setSlashIndex(0);
    triggerAutoSave({ content: nextContent });
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextCursor, nextCursor);
    });
  }

  function applyWikiLink(targetTitle: string) {
    const el = textareaRef.current;
    if (!el || !wikiState) return;
    const cursor = el.selectionStart;
    const inserted = `[[${targetTitle}]]`;
    const before = note.content.slice(0, wikiState.triggerIndex);
    const after = note.content.slice(cursor);
    const nextContent = `${before}${inserted}${after}`;
    const nextCursor = wikiState.triggerIndex + inserted.length;

    setWikiState(null);
    setWikiIndex(0);
    triggerAutoSave({ content: nextContent });
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextCursor, nextCursor);
    });
  }

  function handleContentChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const nextVal = e.target.value;
    const cursor = e.target.selectionStart ?? nextVal.length;
    triggerAutoSave({ content: nextVal });

    const lineStart = nextVal.lastIndexOf("\n", Math.max(0, cursor - 1)) + 1;
    const lineBeforeCursor = nextVal.slice(lineStart, cursor);

    // Detect [[wiki-link trigger first
    const wikiMatch = /\[\[([^[\]\n]*)$/.exec(lineBeforeCursor);
    if (wikiMatch) {
      const triggerIndex =
        lineStart + lineBeforeCursor.length - wikiMatch[0].length;
      setWikiState({ triggerIndex, query: wikiMatch[1] });
      setWikiIndex(0);
      setSlashState(null);
      return;
    }
    setWikiState(null);

    const match = /(^|\s)\/([a-z0-9-]*)$/i.exec(lineBeforeCursor);
    if (match) {
      const slashPos =
        lineStart + lineBeforeCursor.length - match[2].length - 1;
      setSlashState({ triggerIndex: slashPos, query: match[2] });
      setSlashIndex(0);
    } else {
      setSlashState(null);
    }
  }

  function handleEditorKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (wikiState && (wikiMatches.length > 0 || wikiState.query.trim())) {
      if (e.key === "ArrowDown" && wikiMatches.length > 0) {
        e.preventDefault();
        setWikiIndex((idx) => (idx + 1) % wikiMatches.length);
        return;
      }
      if (e.key === "ArrowUp" && wikiMatches.length > 0) {
        e.preventDefault();
        setWikiIndex(
          (idx) => (idx - 1 + wikiMatches.length) % wikiMatches.length
        );
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        const chosen = wikiMatches[wikiIndex] ?? wikiMatches[0];
        if (chosen) {
          applyWikiLink(chosen.title || "Untitled Note");
        } else if (wikiState.query.trim()) {
          applyWikiLink(wikiState.query.trim());
        }
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setWikiState(null);
        return;
      }
    }

    if (!slashState || slashMatches.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSlashIndex((idx) => (idx + 1) % slashMatches.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSlashIndex(
        (idx) => (idx - 1 + slashMatches.length) % slashMatches.length
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const chosen = slashMatches[slashIndex] ?? slashMatches[0];
      if (chosen) applySlashCommand(chosen);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setSlashState(null);
    }
  }

  async function embedImageFiles(files: File[]) {
    const imageFiles = files.filter((f) => f.type.startsWith("image/"));
    if (imageFiles.length === 0) return;
    setUploadingImage(true);
    try {
      const added: NoteAttachment[] = [];
      let snippets = "";
      for (const file of imageFiles) {
        const dataUrl = await compressNoteImage(file);
        const id = createNoteId("att");
        const cleanName = file.name.replace(/[[\]()]/g, "").trim() || "Image";
        added.push({
          id,
          name: cleanName,
          dataUrl,
          createdAt: new Date().toISOString(),
        });
        snippets += `\n![${cleanName}](attachment:${id})\n`;
      }

      const el = textareaRef.current;
      const start = el ? el.selectionStart : note.content.length;
      const end = el ? el.selectionEnd : note.content.length;
      const nextContent = `${note.content.slice(0, start)}${snippets}${note.content.slice(end)}`;
      triggerAutoSave({
        content: nextContent,
        attachments: [...note.attachments, ...added],
      });
    } finally {
      setUploadingImage(false);
    }
  }

  function handleRemoveAttachment(attachmentId: string) {
    const cleanedContent = note.content.replace(
      new RegExp(`\\n?!\\[[^\\]]*\\]\\(attachment:${attachmentId}\\)\\n?`, "g"),
      "\n"
    );
    triggerAutoSave({
      content: cleanedContent,
      attachments: note.attachments.filter((a) => a.id !== attachmentId),
    });
  }

  function handleAddTagSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!tagDraft.trim()) return;
    onAddTag(note.id, tagDraft);
    setTagDraft("");
  }

  const formattedUpdated = note.updatedAt
    ? new Date(note.updatedAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  const clampedSlashIdx =
    slashMatches.length > 0 ? slashIndex % slashMatches.length : 0;

  return (
    <div className="flex h-full min-h-[620px] flex-col rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] shadow-[var(--shadow-xs)]">
      {/* Trashed Banner */}
      {note.trashed ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-[var(--radius-xl)] border-b border-[var(--border-error-subtle)] bg-[var(--bg-error-secondary)] px-4 py-2.5">
          <span className="type-text-xs-semibold text-[var(--text-error-primary)]">
            This note is in Trash. Restore it to continue editing cleanly.
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              hierarchy="secondary-gray"
              iconLeading={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={() => onRestoreNote(note.id)}
            >
              Restore
            </Button>
            <Button
              size="sm"
              hierarchy="primary"
              destructive
              iconLeading={<Trash2 className="h-3.5 w-3.5" />}
              onClick={() => onDeleteForever(note.id)}
            >
              Delete Forever
            </Button>
          </div>
        </div>
      ) : null}

      {/* Top Meta Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-secondary)] px-[var(--spacing-xl)] py-[var(--spacing-md)]">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            compact
            aria-label="Folder"
            value={note.folderId}
            onChange={(e) => triggerAutoSave({ folderId: e.target.value })}
            className="w-40"
          >
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </Select>

          <div className="flex items-center gap-1 rounded-[var(--radius-md)] border border-[var(--border-secondary)] px-2 py-1">
            {NOTE_COLOR_OPTIONS.map((c) => (
              <button
                key={c.id}
                type="button"
                title={c.label}
                onClick={() =>
                  triggerAutoSave({ color: c.id as NoteColorAccent })
                }
                className={cn(
                  "h-4 w-4 cursor-pointer rounded-full border transition-transform hover:scale-110",
                  c.swatchClass,
                  note.color === c.id
                    ? "ring-2 ring-[var(--border-brand-solid)] ring-offset-1"
                    : ""
                )}
              />
            ))}
          </div>

          <Badge
            size="sm"
            color={saveStatus === "saving" ? "warning" : "success"}
          >
            <CheckCircle2 className="mr-1 h-3 w-3" />
            {saveStatus === "saving"
              ? "Saving…"
              : `Saved${formattedUpdated ? ` · ${formattedUpdated}` : ""}`}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Write / Split / Preview Switcher */}
          <div className="inline-flex rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-0.5">
            {(
              [
                { id: "write" as EditorViewMode, label: "Write", icon: PenLine },
                { id: "split" as EditorViewMode, label: "Split", icon: Columns2 },
                { id: "preview" as EditorViewMode, label: "Preview", icon: Eye },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = editorMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeEditorMode(opt.id)}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1 rounded-[var(--radius-sm)] px-2.5 py-1 type-text-xs-medium transition-colors",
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
            size="sm"
            hierarchy={zenMode ? "secondary-color" : "tertiary-gray"}
            onClick={onToggleZenMode}
            title={zenMode ? "Exit Focus / Zen Mode" : "Focus / Zen Mode"}
            className="!px-2.5"
          >
            {zenMode ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </Button>

          {!note.trashed ? (
            <>
              <Button
                size="sm"
                hierarchy={note.pinned ? "secondary-color" : "tertiary-gray"}
                onClick={() => onUpdateNote(note.id, { pinned: !note.pinned })}
                title={note.pinned ? "Unpin note" : "Pin note"}
                className="!px-2.5"
              >
                <Pin className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="sm"
                hierarchy="tertiary-gray"
                onClick={() => setHistoryOpen(true)}
                title="Version history & snapshots"
                className="!px-2.5"
              >
                <History className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="sm"
                hierarchy="tertiary-gray"
                onClick={handleExportMarkdown}
                title="Export note as Markdown (.md)"
                className="!px-2.5"
              >
                <Download className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="sm"
                hierarchy="tertiary-gray"
                onClick={() => onDuplicateNote(note.id)}
                title="Duplicate note"
                className="!px-2.5"
              >
                <Copy className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="sm"
                hierarchy="tertiary-gray"
                destructive
                onClick={() => onTrashNote(note.id)}
                title="Move to Trash"
                className="!px-2.5"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {/* Title & Tags Header */}
      <div className="space-y-3 border-b border-[var(--border-secondary)] px-[var(--spacing-xl)] py-[var(--spacing-lg)]">
        <input
          type="text"
          value={note.title}
          onChange={(e) => triggerAutoSave({ title: e.target.value })}
          placeholder="Untitled Note..."
          disabled={note.trashed}
          className="w-full bg-transparent type-display-xs-semibold text-[var(--text-primary)] placeholder:text-[var(--text-placeholder)] focus:outline-none"
        />

        <div className="flex flex-wrap items-center gap-2">
          {note.tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 rounded-[var(--radius-full)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-2.5 py-0.5 type-text-xs-medium text-[var(--text-secondary)]"
            >
              <Tag className="h-3 w-3 text-[var(--text-quaternary)]" />
              #{tag}
              {!note.trashed ? (
                <button
                  type="button"
                  onClick={() => onRemoveTag(note.id, tag)}
                  className="ml-0.5 cursor-pointer text-[var(--text-quaternary)] hover:text-[var(--text-error-primary)]"
                  aria-label={`Remove tag ${tag}`}
                >
                  <X className="h-3 w-3" />
                </button>
              ) : null}
            </span>
          ))}

          {!note.trashed ? (
            <form onSubmit={handleAddTagSubmit} className="inline-flex items-center">
              <input
                type="text"
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                placeholder="+ Add tag (Enter)"
                className="w-36 rounded-[var(--radius-md)] border border-dashed border-[var(--border-secondary)] bg-transparent px-2.5 py-0.5 type-text-xs-regular text-[var(--text-secondary)] placeholder:text-[var(--text-placeholder)] focus:border-[var(--border-brand)] focus:outline-none"
              />
            </form>
          ) : null}
        </div>
      </div>

      {/* Formatting Toolbar (shown when Write or Split is active) */}
      {editorMode !== "preview" && !note.trashed ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-secondary)] bg-[var(--bg-secondary)]/60 px-[var(--spacing-xl)] py-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {TOOLBAR_ITEMS.map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.title}
                  type="button"
                  title={tool.title}
                  onClick={() =>
                    applyFormat(
                      tool.prefix,
                      tool.suffix,
                      tool.placeholder,
                      Boolean(tool.blockLinePrefix)
                    )
                  }
                  className="cursor-pointer rounded-[var(--radius-sm)] p-1.5 text-[var(--text-tertiary)] transition-colors hover:bg-[var(--bg-primary)] hover:text-[var(--text-primary)]"
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}

            <button
              type="button"
              title="Embed Local Image (or paste/drop image)"
              disabled={uploadingImage}
              onClick={() => fileInputRef.current?.click()}
              className="cursor-pointer rounded-[var(--radius-sm)] p-1.5 text-[var(--text-tertiary)] transition-colors hover:bg-[var(--bg-primary)] hover:text-[var(--text-primary)]"
            >
              <ImagePlus className="h-4 w-4" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) {
                  void embedImageFiles(Array.from(e.target.files));
                }
                e.target.value = "";
              }}
            />
          </div>

          <span className="hidden items-center gap-1 type-text-xs-regular text-[var(--text-quaternary)] sm:inline-flex">
            <Sparkles className="h-3 w-3" />
            Type <code className="font-mono">/</code> for commands · paste images
          </span>
        </div>
      ) : null}

      {/* Editor Body */}
      <div
        className={cn(
          "relative grid flex-1",
          editorMode === "split" ? "grid-cols-1 xl:grid-cols-2" : "grid-cols-1"
        )}
      >
        {editorMode !== "preview" ? (
          <div
            className={cn(
              "relative flex flex-col",
              editorMode === "split"
                ? "border-b border-[var(--border-secondary)] xl:border-r xl:border-b-0"
                : ""
            )}
          >
            <textarea
              ref={textareaRef}
              value={note.content}
              disabled={note.trashed}
              onChange={handleContentChange}
              onKeyDown={handleEditorKeyDown}
              onPaste={(e) => {
                const files = Array.from(e.clipboardData.files);
                if (files.some((f) => f.type.startsWith("image/"))) {
                  e.preventDefault();
                  void embedImageFiles(files);
                }
              }}
              onDrop={(e) => {
                const files = Array.from(e.dataTransfer.files);
                if (files.some((f) => f.type.startsWith("image/"))) {
                  e.preventDefault();
                  void embedImageFiles(files);
                }
              }}
              placeholder="Write Markdown freely, type '/' for commands & templates, or paste/drop an image..."
              className="min-h-[380px] w-full flex-1 resize-none bg-transparent p-[var(--spacing-xl)] font-mono text-[13.5px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-placeholder)] focus:outline-none"
            />

            {/* Slash Command Popover */}
            {slashState && slashMatches.length > 0 ? (
              <div className="absolute bottom-4 left-4 right-4 z-20 max-h-64 overflow-y-auto rounded-[var(--radius-xl)] border border-[var(--border-primary)] bg-[var(--bg-primary)] p-1.5 shadow-[var(--shadow-lg)] sm:right-auto sm:w-80">
                <div className="px-2.5 py-1 type-text-xs-semibold uppercase tracking-wide text-[var(--text-quaternary)]">
                  Slash Commands {slashState.query ? `· /${slashState.query}` : ""}
                </div>
                {slashMatches.map((cmd, idx) => (
                  <button
                    key={cmd.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      applySlashCommand(cmd);
                    }}
                    className={cn(
                      "flex w-full cursor-pointer flex-col rounded-[var(--radius-md)] border px-2.5 py-1.5 text-left transition-colors",
                      idx === clampedSlashIdx
                        ? "border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)] text-[var(--utility-brand-700)]"
                        : "border-transparent hover:bg-[var(--bg-secondary)]"
                    )}
                  >
                    <span className="type-text-xs-semibold text-[var(--text-primary)]">
                      {cmd.label}
                    </span>
                    <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                      {cmd.description}
                    </span>
                  </button>
                ))}
              </div>
            ) : null}

            {/* Wiki-Link [[ Autocomplete Popover */}
            {wikiState && !note.trashed ? (
              <div className="absolute bottom-4 left-4 right-4 z-20 max-h-60 overflow-y-auto rounded-[var(--radius-xl)] border border-[var(--border-brand)] bg-[var(--bg-primary)] p-1.5 shadow-[var(--shadow-lg)] sm:right-auto sm:w-80">
                <div className="px-2.5 py-1 type-text-xs-semibold uppercase tracking-wide text-[var(--text-brand-secondary)]">
                  Link Note [[ {wikiState.query ? `· ${wikiState.query}` : ""}
                </div>
                {wikiMatches.length > 0 ? (
                  wikiMatches.map((candidate, idx) => (
                    <button
                      key={candidate.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        applyWikiLink(candidate.title || "Untitled Note");
                      }}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between rounded-[var(--radius-md)] border px-2.5 py-1.5 text-left transition-colors",
                        idx === wikiIndex % wikiMatches.length
                          ? "border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)] text-[var(--utility-brand-700)]"
                          : "border-transparent hover:bg-[var(--bg-secondary)]"
                      )}
                    >
                      <span className="truncate type-text-xs-semibold text-[var(--text-primary)]">
                        {candidate.title.trim() || "Untitled Note"}
                      </span>
                    </button>
                  ))
                ) : wikiState.query.trim() ? (
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      applyWikiLink(wikiState.query.trim());
                    }}
                    className="flex w-full cursor-pointer items-center gap-1.5 rounded-[var(--radius-md)] px-2.5 py-1.5 text-left type-text-xs-medium text-[var(--utility-brand-700)] hover:bg-[var(--utility-brand-50)]"
                  >
                    Insert link [[{wikiState.query.trim()}]]
                  </button>
                ) : (
                  <p className="px-2.5 py-1.5 type-text-xs-regular text-[var(--text-quaternary)]">
                    Type a note title to link…
                  </p>
                )}
              </div>
            ) : null}
          </div>
        ) : null}

        {editorMode !== "write" ? (
          <div className="min-h-[380px] overflow-y-auto p-[var(--spacing-xl)]">
            <MarkdownPreview
              content={note.content}
              attachments={note.attachments}
              notes={allNotes}
              onNavigateWikiLink={onNavigateWikiLink}
              onToggleChecklistLine={
                note.trashed
                  ? undefined
                  : (lineIndex) =>
                      triggerAutoSave({
                        content: toggleMarkdownChecklistLine(
                          note.content,
                          lineIndex
                        ),
                      })
              }
            />
          </div>
        ) : null}
      </div>

      {/* Outgoing Links & Backlinks Panel */}
      {!note.trashed ? (
        <BacklinksPanel
          note={note}
          allNotes={allNotes}
          onOpenNote={onOpenNote}
          onCreateLinkedNote={onCreateLinkedNote}
        />
      ) : null}

      {/* Embedded Local Attachments Strip */}
      {note.attachments.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-secondary)] bg-[var(--bg-secondary)]/50 px-[var(--spacing-xl)] py-2">
          <span className="type-text-xs-semibold text-[var(--text-tertiary)]">
            Local Images ({note.attachments.length}):
          </span>
          {note.attachments.map((att) => (
            <span
              key={att.id}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] px-2 py-0.5 type-text-xs-medium text-[var(--text-secondary)]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={att.dataUrl}
                alt={att.name}
                className="h-4 w-4 rounded object-cover"
              />
              <span className="max-w-[120px] truncate">{att.name}</span>
              {!note.trashed ? (
                <button
                  type="button"
                  onClick={() => handleRemoveAttachment(att.id)}
                  className="cursor-pointer text-[var(--text-quaternary)] hover:text-[var(--text-error-primary)]"
                  title="Remove embedded image"
                >
                  <X className="h-3 w-3" />
                </button>
              ) : null}
            </span>
          ))}
        </div>
      ) : null}

      {/* Writing Stats Footer */}
      {showWordCount ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-secondary)] px-[var(--spacing-xl)] py-2 type-text-xs-regular text-[var(--text-quaternary)]">
          <div className="flex flex-wrap items-center gap-3">
            <span>{stats.words} words</span>
            <span>{stats.characters} characters</span>
            <span>
              {stats.readingMinutes === 0
                ? "0 min read"
                : `${stats.readingMinutes} min read`}
            </span>
          </div>
          <span>Offline IndexedDB · Auto-saved</span>
        </div>
      ) : null}

      <VersionHistoryModal
        open={historyOpen}
        note={note}
        onClose={() => setHistoryOpen(false)}
        onSaveCheckpoint={() => saveNoteSnapshot(note.id, true)}
        onRestoreSnapshot={(snapId) => restoreNoteSnapshot(note.id, snapId)}
      />
    </div>
  );
}
