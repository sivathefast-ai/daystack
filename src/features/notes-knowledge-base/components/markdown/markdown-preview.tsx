"use client";

import {
  AlertTriangle,
  Check,
  Copy,
  Info,
  Lightbulb,
  ShieldAlert,
} from "lucide-react";
import { Fragment, useMemo, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { NoteAttachment, NoteItem } from "../../types/notes";
import { findNoteByWikiTitle } from "../../utils/links";
import { parseMarkdownBlocks, type CalloutKind } from "../../utils/markdown";

interface MarkdownPreviewProps {
  content: string;
  attachments?: NoteAttachment[];
  notes?: NoteItem[];
  onToggleChecklistLine?: (lineIndex: number) => void;
  onNavigateWikiLink?: (targetTitle: string) => void;
}

function isSafeHref(rawUrl: string): boolean {
  const trimmed = rawUrl.trim().toLowerCase();
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("mailto:") ||
    trimmed.startsWith("#") ||
    trimmed.startsWith("/")
  );
}

function resolveImageSource(
  rawSrc: string,
  attachmentMap: Map<string, NoteAttachment>
): string | null {
  if (rawSrc.startsWith("attachment:")) {
    const id = rawSrc.slice("attachment:".length);
    return attachmentMap.get(id)?.dataUrl ?? null;
  }
  const lower = rawSrc.trim().toLowerCase();
  if (
    lower.startsWith("https://") ||
    lower.startsWith("http://") ||
    lower.startsWith("data:image/")
  ) {
    return rawSrc;
  }
  return null;
}

/**
 * Renders inline Markdown formatting cleanly without innerHTML injection:
 * **bold**, *italic*, ~~strike~~, `code`, and [text](url).
 */
function renderInline(
  text: string,
  notes: NoteItem[] = [],
  onNavigateWikiLink?: (targetTitle: string) => void
): ReactNode[] {
  const pattern =
    /(\*\*[^*]+\*\*|~~[^~]+~~|`[^`]+`|\*[^*]+\*|\[\[[^[\]]+\]\]|\[[^\]]+\]\([^)]+\))/g;
  const parts = text.split(pattern);

  return parts.map((part, idx) => {
    if (!part) return null;

    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--text-primary)]">
          {renderInline(part.slice(2, -2), notes, onNavigateWikiLink)}
        </strong>
      );
    }

    if (part.startsWith("~~") && part.endsWith("~~") && part.length > 4) {
      return (
        <del key={idx} className="text-[var(--text-quaternary)] line-through">
          {renderInline(part.slice(2, -2), notes, onNavigateWikiLink)}
        </del>
      );
    }

    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded-[var(--radius-xs)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-1.5 py-0.5 font-mono text-[12px] text-[var(--text-brand-secondary)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {renderInline(part.slice(1, -1), notes, onNavigateWikiLink)}
        </em>
      );
    }

    if (part.startsWith("[[") && part.endsWith("]]") && part.length > 4) {
      const inner = part.slice(2, -2);
      const [rawTarget, rawAlias] = inner.split("|");
      const targetTitle = (rawTarget ?? "").trim();
      const display = (rawAlias ?? rawTarget ?? "").trim();
      const matched = findNoteByWikiTitle(notes, targetTitle);
      return (
        <button
          key={idx}
          type="button"
          onClick={() => onNavigateWikiLink?.(targetTitle)}
          title={
            matched
              ? `Open note: ${matched.title}`
              : `Create & open "${targetTitle}"`
          }
          className={cn(
            "inline cursor-pointer rounded-[var(--radius-xs)] px-1 py-0.5 font-medium transition-colors",
            matched
              ? "bg-[var(--utility-brand-50)] text-[var(--utility-brand-700)] hover:underline"
              : "border border-dashed border-[var(--border-primary)] text-[var(--text-tertiary)] hover:border-[var(--border-brand)] hover:text-[var(--text-brand-secondary)]"
          )}
        >
          {display}
        </button>
      );
    }

    const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      if (isSafeHref(href)) {
        return (
          <a
            key={idx}
            href={href}
            target={href.startsWith("http") ? "_blank" : undefined}
            rel={href.startsWith("http") ? "noopener noreferrer" : undefined}
            className="font-medium text-[var(--text-brand-secondary)] underline underline-offset-2 hover:text-[var(--text-brand-primary)]"
          >
            {label}
          </a>
        );
      }
      return <Fragment key={idx}>{label}</Fragment>;
    }

    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function CodeBlockCard({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <div className="my-3 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)]">
      <div className="flex items-center justify-between border-b border-[var(--border-secondary)] px-3 py-1.5">
        <span className="font-mono type-text-xs-medium text-[var(--text-quaternary)]">
          {language || "code"}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex cursor-pointer items-center gap-1 rounded-[var(--radius-xs)] px-2 py-0.5 type-text-xs-medium text-[var(--text-secondary)] hover:bg-[var(--bg-primary)]"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-[var(--text-success-primary)]" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              Copy
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-[13px] leading-relaxed text-[var(--text-primary)]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

const CALLOUT_STYLES: Record<
  CalloutKind,
  { border: string; bg: string; labelColor: string; Icon: typeof Info }
> = {
  NOTE: {
    border: "border-[var(--utility-blue-500)]",
    bg: "bg-[var(--utility-blue-50)]/60",
    labelColor: "text-[var(--utility-blue-700)]",
    Icon: Info,
  },
  TIP: {
    border: "border-[var(--utility-success-500)]",
    bg: "bg-[var(--utility-success-50)]/60",
    labelColor: "text-[var(--utility-success-700)]",
    Icon: Lightbulb,
  },
  IMPORTANT: {
    border: "border-[var(--utility-brand-500)]",
    bg: "bg-[var(--utility-brand-50)]/60",
    labelColor: "text-[var(--utility-brand-700)]",
    Icon: Info,
  },
  WARNING: {
    border: "border-[var(--utility-warning-500)]",
    bg: "bg-[var(--utility-warning-50)]/70",
    labelColor: "text-[var(--utility-warning-700)]",
    Icon: AlertTriangle,
  },
  CAUTION: {
    border: "border-[var(--utility-error-500)]",
    bg: "bg-[var(--utility-error-50)]/65",
    labelColor: "text-[var(--utility-error-700)]",
    Icon: ShieldAlert,
  },
};

export function MarkdownPreview({
  content,
  attachments = [],
  notes = [],
  onToggleChecklistLine,
  onNavigateWikiLink,
}: MarkdownPreviewProps) {
  const blocks = useMemo(() => parseMarkdownBlocks(content), [content]);
  const attachmentMap = useMemo(
    () => new Map(attachments.map((a) => [a.id, a])),
    [attachments]
  );

  const inline = (text: string) =>
    renderInline(text, notes, onNavigateWikiLink);

  if (blocks.length === 0) {
    return (
      <p className="type-text-sm-regular italic text-[var(--text-quaternary)]">
        Start writing Markdown on the left or type &ldquo;/&rdquo; for quick
        commands…
      </p>
    );
  }

  return (
    <div className="space-y-3 type-text-sm-regular text-[var(--text-secondary)]">
      {blocks.map((block, idx) => {
        if (block.type === "heading") {
          if (block.level === 1) {
            return (
              <h1
                key={idx}
                className="pt-1 type-display-xs-semibold text-[var(--text-primary)]"
              >
                {inline(block.text)}
              </h1>
            );
          }
          if (block.level === 2) {
            return (
              <h2
                key={idx}
                className="pt-2 type-text-lg-semibold text-[var(--text-primary)]"
              >
                {inline(block.text)}
              </h2>
            );
          }
          return (
            <h3
              key={idx}
              className="pt-1 type-text-md-semibold text-[var(--text-primary)]"
            >
              {inline(block.text)}
            </h3>
          );
        }

        if (block.type === "hr") {
          return (
            <hr
              key={idx}
              className="my-4 border-t border-[var(--border-secondary)]"
            />
          );
        }

        if (block.type === "image") {
          const resolved = resolveImageSource(block.src, attachmentMap);
          if (!resolved) {
            return (
              <div
                key={idx}
                className="rounded-[var(--radius-md)] border border-dashed border-[var(--border-secondary)] px-3 py-2 type-text-xs-regular text-[var(--text-quaternary)]"
              >
                Image unavailable ({block.alt})
              </div>
            );
          }
          return (
            <figure
              key={idx}
              className="my-3 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={resolved}
                alt={block.alt}
                className="max-h-96 w-full object-contain"
              />
              {block.alt && block.alt !== "Embedded image" ? (
                <figcaption className="border-t border-[var(--border-secondary)] px-3 py-1.5 type-text-xs-regular text-[var(--text-tertiary)]">
                  {block.alt}
                </figcaption>
              ) : null}
            </figure>
          );
        }

        if (block.type === "blockquote") {
          if (block.calloutKind) {
            const style = CALLOUT_STYLES[block.calloutKind];
            const Icon = style.Icon;
            return (
              <div
                key={idx}
                className={cn(
                  "rounded-r-[var(--radius-md)] border-l-4 px-4 py-3",
                  style.border,
                  style.bg
                )}
              >
                <div
                  className={cn(
                    "mb-1 flex items-center gap-1.5 type-text-xs-semibold",
                    style.labelColor
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {block.calloutKind}
                </div>
                <div className="space-y-1 type-text-sm-regular text-[var(--text-secondary)]">
                  {block.lines.map((ln, lIdx) => (
                    <p key={lIdx}>{inline(ln)}</p>
                  ))}
                </div>
              </div>
            );
          }

          return (
            <blockquote
              key={idx}
              className="rounded-r-[var(--radius-md)] border-l-4 border-[var(--border-brand-solid)] bg-[var(--bg-brand-primary)]/40 px-4 py-2.5 type-text-sm-regular text-[var(--text-secondary)]"
            >
              {block.lines.map((ln, lIdx) => (
                <p key={lIdx}>{renderInline(ln)}</p>
              ))}
            </blockquote>
          );
        }

        if (block.type === "code") {
          return (
            <CodeBlockCard
              key={idx}
              language={block.language}
              code={block.code}
            />
          );
        }

        if (block.type === "ul") {
          return (
            <ul key={idx} className="list-disc space-y-1 pl-5">
              {block.items.map((item, i) => (
                <li key={i}>{inline(item)}</li>
              ))}
            </ul>
          );
        }

        if (block.type === "ol") {
          return (
            <ol key={idx} className="list-decimal space-y-1 pl-5">
              {block.items.map((item, i) => (
                <li key={i}>{inline(item)}</li>
              ))}
            </ol>
          );
        }

        if (block.type === "checklist") {
          return (
            <div key={idx} className="space-y-1.5">
              {block.items.map((item) => (
                <button
                  key={item.lineIndex}
                  type="button"
                  disabled={!onToggleChecklistLine}
                  onClick={() => onToggleChecklistLine?.(item.lineIndex)}
                  className={cn(
                    "flex w-full items-start gap-2 rounded-[var(--radius-sm)] px-1 py-0.5 text-left transition-colors",
                    onToggleChecklistLine
                      ? "cursor-pointer hover:bg-[var(--bg-secondary)]"
                      : ""
                  )}
                >
                  <span
                    className={
                      item.checked
                        ? "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[var(--radius-xs)] bg-[var(--bg-brand-solid)] text-[var(--text-white)]"
                        : "mt-0.5 h-4 w-4 shrink-0 rounded-[var(--radius-xs)] border border-[var(--border-primary)] bg-[var(--bg-primary)]"
                    }
                  >
                    {item.checked ? <Check className="h-3 w-3" /> : null}
                  </span>
                  <span
                    className={
                      item.checked
                        ? "text-[var(--text-quaternary)] line-through"
                        : "text-[var(--text-secondary)]"
                    }
                  >
                    {inline(item.text)}
                  </span>
                </button>
              ))}
            </div>
          );
        }

        if (block.type === "table") {
          return (
            <div
              key={idx}
              className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--border-secondary)]"
            >
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--border-secondary)] bg-[var(--bg-secondary)]">
                    {block.headers.map((h, hIdx) => (
                      <th
                        key={hIdx}
                        className="px-3 py-2 type-text-xs-semibold text-[var(--text-primary)]"
                      >
                        {inline(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-secondary)]">
                  {block.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {block.headers.map((_, cIdx) => (
                        <td
                          key={cIdx}
                          className="px-3 py-2 type-text-xs-regular text-[var(--text-secondary)]"
                        >
                          {inline(row[cIdx] ?? "")}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        return (
          <p key={idx} className="leading-relaxed">
            {inline(block.text)}
          </p>
        );
      })}
    </div>
  );
}
