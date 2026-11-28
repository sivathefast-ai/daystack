"use client";

import { X } from "lucide-react";
import { useEffect, useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  icon?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  maxWidthClass?: string;
}

/**
 * Accessible dialog modal styled with elevation, radius, and semantic surface tokens
 * from knowledge/components/modals/modals.md.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  icon,
  children,
  footer,
  maxWidthClass = "max-w-[var(--width-md)]",
}: ModalProps) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-[var(--spacing-xl)]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className="fixed inset-0 bg-[var(--bg-overlay)]/60 backdrop-blur-[var(--blur-sm)]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={cn(
          "relative z-10 flex max-h-[90vh] w-full flex-col overflow-hidden rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] shadow-[var(--shadow-xl)]",
          maxWidthClass
        )}
      >
        <div className="flex shrink-0 items-start justify-between gap-[var(--spacing-xl)] p-[var(--spacing-3xl)] pb-[var(--spacing-xl)]">
          <div className="flex items-start gap-[var(--spacing-xl)]">
            {icon && (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--featured-icon-modern-border)] bg-[var(--bg-primary)] text-[var(--fg-secondary)] shadow-[var(--shadow-xs)]">
                {icon}
              </div>
            )}
            <div className="flex flex-col gap-[var(--spacing-xs)]">
              <h2
                id={titleId}
                className="type-text-lg-semibold text-[var(--text-primary)]"
              >
                {title}
              </h2>
              {description && (
                <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                  {description}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-[var(--radius-md)] p-[var(--spacing-md)] text-[var(--fg-quinary)] transition-colors hover:bg-[var(--bg-primary_hover)] hover:text-[var(--fg-quinary_hover)] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-[var(--spacing-3xl)] pb-[var(--spacing-3xl)]">
          {children}
        </div>

        {footer && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-[var(--spacing-lg)] border-t border-[var(--border-secondary)] px-[var(--spacing-3xl)] py-[var(--spacing-2xl)]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
