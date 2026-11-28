import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  actions?: ReactNode;
  className?: string;
}

/**
 * Design-system Empty State implementing featured icon framing and typography
 * from knowledge/components/empty-states/empty-states.md.
 */
export function EmptyState({
  icon,
  title,
  description,
  actions,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[var(--radius-xl)] border border-dashed border-[var(--border-primary)] bg-[var(--bg-primary)] px-[var(--spacing-3xl)] py-[var(--spacing-7xl)] text-center",
        className
      )}
    >
      <div className="mb-[var(--spacing-xl)] flex h-12 w-12 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--featured-icon-modern-border)] bg-[var(--bg-primary)] text-[var(--fg-secondary)] shadow-[var(--shadow-xs)]">
        {icon}
      </div>
      <h3 className="type-text-md-semibold text-[var(--text-primary)]">
        {title}
      </h3>
      <p className="mt-[var(--spacing-xs)] max-w-[var(--width-xs)] type-text-sm-regular text-[var(--text-tertiary)]">
        {description}
      </p>
      {actions && (
        <div className="mt-[var(--spacing-3xl)] flex flex-wrap items-center justify-center gap-[var(--spacing-lg)]">
          {actions}
        </div>
      )}
    </div>
  );
}
