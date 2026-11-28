# Daystack

An offline-first personal utility hub built with **Next.js (App Router)**, **React 19**, **Tailwind CSS v4**, and a three-tier design token system — uniting everyday finances, fitness tracking, tasks & focus timers, and a Markdown knowledge base in one workspace.

## Modules

1. **Money & Expense Tracker** (`/tools/expense-tracker`) — Debit/credit ledger, category budgets, recurring entries, analytics charts, and CSV/JSON import & export.
2. **Fitness & Workout Tracker** (`/tools/fitness-tracker`) — Workout logging, exercise templates, streak & volume tracking, body metrics, and progress analytics.
3. **To-Do, Habits & Focus Timer** (`/tools/todo-hobby-tracker`) — Smart task views (My Day, Important, Planned), hobby practice logs, and a persistent Pomodoro/Stopwatch focus timer.
4. **Notes & Knowledge Base** (`/tools/notes-knowledge-base`) — Offline-first Markdown editor with live/split preview, slash (`/`) commands, `[[wiki-links]]`, backlinks, interactive checklists, knowledge graph, folders/tags, version snapshots, and Zen mode.

## Hub Capabilities

- **100% Offline-First Storage** backed by local persistence (`localStorage` / IndexedDB) with instant responsiveness.
- **Smart AI Quick Entry (`Ctrl+K`)** to parse natural-language expenses, workouts, tasks, or quick notes from anywhere in the app.
- **Light & Dark Themes** powered by semantic design tokens.
- **Optional Supabase Sync / Auth** configured via environment variables.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Environment Variables

Copy `.env.example` to `.env.local` if you want to enable optional Supabase authentication/sync or AI smart-entry API features.
