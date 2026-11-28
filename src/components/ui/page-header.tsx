import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface PageHeaderProps {
  title: string;
  description?: string;
  breadcrumbs?: BreadcrumbItem[];
  actions?: ReactNode;
  divider?: boolean;
  className?: string;
}

/**
 * Design-system Page Header with breadcrumbs, title, supporting text,
 * action slot, and optional bottom divider (knowledge/components/page-headers).
 */
export function PageHeader({
  title,
  description,
  breadcrumbs,
  actions,
  divider = true,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-[var(--spacing-2xl)]",
        divider && "border-b border-[var(--border-secondary)] pb-[var(--spacing-3xl)]",
        className
      )}
    >
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="flex items-center gap-[var(--spacing-md)]">
          {breadcrumbs.map((crumb, index) => {
            const isLast = index === breadcrumbs.length - 1;
            return (
              <div key={`${crumb.label}-${index}`} className="flex items-center gap-[var(--spacing-md)]">
                {crumb.href && !isLast ? (
                  <Link
                    href={crumb.href}
                    className="rounded-[var(--radius-sm)] px-[var(--spacing-xs)] py-[var(--spacing-xxs)] type-text-sm-medium text-[var(--breadcrumb-fg)] transition-colors hover:bg-[var(--breadcrumb-bg_hover)] hover:text-[var(--breadcrumb-fg_hover)]"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span
                    className={cn(
                      "px-[var(--spacing-xs)] py-[var(--spacing-xxs)] type-text-sm-medium",
                      isLast
                        ? "text-[var(--text-brand-secondary)]"
                        : "text-[var(--breadcrumb-fg)]"
                    )}
                  >
                    {crumb.label}
                  </span>
                )}
                {!isLast && (
                  <ChevronRight
                    className="h-4 w-4 text-[var(--fg-quinary)]"
                    aria-hidden="true"
                  />
                )}
              </div>
            );
          })}
        </nav>
      )}

      <div className="flex flex-col gap-[var(--spacing-xl)] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-[var(--spacing-xs)]">
          <h1 className="type-display-xs-semibold sm:type-display-sm-semibold text-[var(--text-primary)]">
            {title}
          </h1>
          {description && (
            <p className="max-w-[var(--paragraph-max-width)] type-text-md-regular text-[var(--text-tertiary)]">
              {description}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-[var(--spacing-lg)]">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}
