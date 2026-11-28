import type { Metadata } from "next";
import { Suspense } from "react";
import { NotesKnowledgeBaseView } from "@/features/notes-knowledge-base/components/notes-knowledge-base-view";

export const metadata: Metadata = {
  title: "Notes & Knowledge Base",
  description:
    "Offline-first Markdown notes and knowledge base with 3-pane and card grid views, folders, tags, auto-save, and split live preview.",
};

export default function NotesKnowledgeBasePage() {
  return (
    <Suspense
      fallback={
        <div className="grid gap-[var(--spacing-2xl)] sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((slot) => (
            <div
              key={slot}
              className="h-44 animate-pulse rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)]"
            />
          ))}
        </div>
      }
    >
      <NotesKnowledgeBaseView />
    </Suspense>
  );
}
