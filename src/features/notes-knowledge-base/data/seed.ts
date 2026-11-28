import type { NoteFolder, NoteItem } from "../types/notes";

export const SEED_FOLDERS: NoteFolder[] = [
  {
    id: "folder-general",
    name: "General",
    color: "brand",
    isSystem: true,
    createdAt: "2026-01-01T09:00:00.000Z",
  },
  {
    id: "folder-work",
    name: "Work",
    color: "blue",
    createdAt: "2026-01-01T09:05:00.000Z",
  },
  {
    id: "folder-ideas",
    name: "Ideas",
    color: "warning",
    createdAt: "2026-01-01T09:10:00.000Z",
  },
];

export function buildSeedNotes(seedIso = "2026-01-01T09:00:00.000Z"): NoteItem[] {
  return [
    {
      id: "note-welcome-cheatsheet",
      title: "Welcome & Markdown Cheat Sheet",
      folderId: "folder-general",
      tags: ["guide", "markdown"],
      color: "brand",
      pinned: true,
      trashed: false,
      attachments: [],
      createdAt: seedIso,
      updatedAt: seedIso,
      content: `# Welcome to Notes & Knowledge Base

Capture quick everyday notes, rich technical docs, meeting minutes, and connected ideas — stored **100% offline** on your device.

## Quick Markdown Cheat Sheet

### Text Formatting
- **Bold text** with \`**double asterisks**\`
- *Italic text* with \`*single asterisks*\`
- ~~Strikethrough~~ with \`~~tildes~~\`
- Inline code with \`backticks\` and links like [Markdown Guide](https://www.markdownguide.org)

### Interactive Checklists
- [x] Pre-seed starter folders (General, Work, Ideas)
- [x] Switch effortlessly between 3-Pane View and Keep-style Card Grid
- [ ] Write your first personal note or clip an idea
- [ ] Pin your most-referenced reference note

### Code Block & Blockquote
> **Tip:** Everything auto-saves instantaneously as you type, complete with live word counts and estimated reading time.

\`\`\`ts
export function greetWorkspace(name: string): string {
  return \`Hello, \${name}! Your notes work 100% offline.\`;
}
\`\`\`

### Simple Table
| View Mode | Best For |
| --- | --- |
| 3-Pane Layout | Long-form writing & organizing notebooks |
| Card Grid | Visual sticky-note scanning & quick browsing |
| Split Preview | Editing Markdown while checking live formatting |

---

Use the toolbar above the editor or type \`/\` anytime to insert headings, tables, checklists, code blocks, or dividers! Also explore connected notes like [[Weekly Sprint & Meeting Notes]] and [[Creative & App Ideas Inbox]].`,
    },
    {
      id: "note-work-sprint",
      title: "Weekly Sprint & Meeting Notes",
      folderId: "folder-work",
      tags: ["meetings", "planning"],
      color: "default",
      pinned: false,
      trashed: false,
      attachments: [],
      createdAt: seedIso,
      updatedAt: seedIso,
      content: `# Weekly Sprint Sync

## Agenda
1. Review completed milestones from last week
2. Identify blockers and dependencies
3. Assign owners for upcoming deliverables

## Action Items
- [ ] Share architecture notes with design team
- [ ] Audit performance metrics before Friday release
- [x] Confirm offline caching behavior across sub-apps

> Note: Tag project docs consistently with \`#meetings\` and \`#planning\` for fast filtering, or reference [[Welcome & Markdown Cheat Sheet]] anytime.`,
    },
    {
      id: "note-ideas-scratchpad",
      title: "Creative & App Ideas Inbox",
      folderId: "folder-ideas",
      tags: ["ideas", "brainstorm"],
      color: "warning",
      pinned: false,
      trashed: false,
      attachments: [],
      createdAt: seedIso,
      updatedAt: seedIso,
      content: `# Brainstorm Scratchpad

Keep raw sparks here before turning them into structured projects:

- Build a keyboard-first command launcher for personal workflows
- Collect favorite typography pairings & color tokens
- Weekend learning log: Rust CLI tools & local-first sync engines`,
    },
  ];
}
