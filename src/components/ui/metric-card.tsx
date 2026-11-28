import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface MetricCardProps {
  label: string;
  value: string;
  supportingText?: string;
  icon?: ReactNode;
  action?: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/**
 * Design-system Metric Card implementing spacing, radius, border, and
 * typography tokens from knowledge/components/metrics/metrics.md.
 */
export function MetricCard({
  label,
  value,
  supportingText,
  icon,
  action,
  footer,
  className,
}: MetricCardProps) {
  return (
    <div
      className={cn(
        "flex flex-col justify-between gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]",
        className
      )}
    >
      <div className="flex items-start justify-between gap-[var(--spacing-lg)]">
        <div className="flex items-center gap-[var(--spacing-lg)]">
          {icon && (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--featured-icon-modern-border)] bg-[var(--bg-primary)] text-[var(--fg-secondary)] shadow-[var(--shadow-xs)]">
              {icon}
            </div>
          )}
          <span className="type-text-sm-medium text-[var(--text-tertiary)]">
            {label}
          </span>
        </div>
        {action}
      </div>

      <div className="flex flex-col gap-[var(--spacing-xs)]">
        <p className="type-display-sm-semibold tabular-nums text-[var(--text-primary)]">
          {value}
        </p>
        {supportingText && (
          <p className="type-text-sm-regular text-[var(--text-tertiary)]">
            {supportingText}
          </p>
        )}
      </div>

      {footer}
    </div>
  );
}
