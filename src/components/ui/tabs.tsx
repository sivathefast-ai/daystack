"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface TabOption<T extends string> {
  id: T;
  label: string;
  icon?: ReactNode;
  badge?: string | number;
}

export interface TabsProps<T extends string> {
  items: TabOption<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel?: string;
  className?: string;
}

/**
 * Design-system Underline Tabs implementing spacing, radius, and active tokens
 * from knowledge/components/tabs/tabs.md.
 */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel = "View switcher",
  className,
}: TabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "flex flex-wrap items-center gap-[var(--spacing-md)] border-b border-[var(--border-secondary)] pb-[var(--spacing-xs)]",
        className
      )}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              "-mb-px inline-flex items-center gap-[var(--spacing-md)] border-b-2 px-[var(--spacing-xs)] pb-[var(--spacing-lg)] pt-[var(--spacing-xs)] type-text-sm-semibold transition-colors cursor-pointer",
              active
                ? "border-[var(--border-brand-solid)] text-[var(--text-brand-secondary)]"
                : "border-transparent text-[var(--text-quarterary)] hover:border-[var(--border-primary)] hover:text-[var(--text-secondary)]"
            )}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.badge !== undefined && (
              <span
                className={cn(
                  "rounded-[var(--radius-full)] px-[var(--spacing-md)] py-[var(--spacing-xxs)] type-text-xs-medium",
                  active
                    ? "bg-[var(--utility-brand-50)] text-[var(--utility-brand-700)]"
                    : "bg-[var(--utility-gray-50)] text-[var(--utility-gray-700)]"
                )}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
