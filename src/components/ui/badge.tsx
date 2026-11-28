import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type BadgeSize = "sm" | "md" | "lg" | "xl";
export type BadgeColor =
  | "gray"
  | "brand"
  | "error"
  | "warning"
  | "success"
  | "blue-light"
  | "blue"
  | "indigo"
  | "purple"
  | "pink"
  | "orange"
  | "gray-blue";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  size?: BadgeSize;
  color?: BadgeColor;
  dot?: boolean;
  iconLeading?: ReactNode;
  iconTrailing?: ReactNode;
}

const SIZE_CLASSES: Record<BadgeSize, string> = {
  sm: "h-[22px] px-[var(--spacing-md)] py-[var(--spacing-xxs)] type-text-xs-medium",
  md: "h-6 px-[10px] py-[var(--spacing-xxs)] type-text-sm-medium",
  lg: "h-7 px-[var(--spacing-lg)] py-[var(--spacing-xs)] type-text-sm-medium",
  xl: "h-8 px-[var(--spacing-lg)] py-[6px] type-text-sm-medium",
};

const COLOR_CLASSES: Record<BadgeColor, string> = {
  gray: "bg-[var(--utility-gray-50)] border-[var(--utility-gray-200)] text-[var(--utility-gray-700)]",
  brand:
    "bg-[var(--utility-brand-50)] border-[var(--utility-brand-200)] text-[var(--utility-brand-700)]",
  error:
    "bg-[var(--utility-error-50)] border-[var(--utility-error-200)] text-[var(--utility-error-700)]",
  warning:
    "bg-[var(--utility-warning-50)] border-[var(--utility-warning-200)] text-[var(--utility-warning-700)]",
  success:
    "bg-[var(--utility-success-50)] border-[var(--utility-success-200)] text-[var(--utility-success-700)]",
  "blue-light":
    "bg-[var(--utility-blue-light-50)] border-[var(--utility-blue-light-200)] text-[var(--utility-blue-light-700)]",
  blue: "bg-[var(--utility-blue-50)] border-[var(--utility-blue-200)] text-[var(--utility-blue-700)]",
  indigo:
    "bg-[var(--utility-indigo-50)] border-[var(--utility-indigo-200)] text-[var(--utility-indigo-700)]",
  purple:
    "bg-[var(--utility-purple-50)] border-[var(--utility-purple-200)] text-[var(--utility-purple-700)]",
  pink: "bg-[var(--utility-pink-50)] border-[var(--utility-pink-200)] text-[var(--utility-pink-700)]",
  orange:
    "bg-[var(--utility-orange-50)] border-[var(--utility-orange-200)] text-[var(--utility-orange-700)]",
  "gray-blue":
    "bg-[var(--utility-gray-blue-50)] border-[var(--utility-gray-blue-200)] text-[var(--utility-gray-blue-700)]",
};

/**
 * Design-system Pill Badge implementing size and utility color tokens
 * from knowledge/components/badges/badges.md.
 */
export function Badge({
  size = "md",
  color = "gray",
  dot = false,
  iconLeading,
  iconTrailing,
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-[var(--spacing-sm)] rounded-[var(--radius-full)] border whitespace-nowrap",
        SIZE_CLASSES[size],
        COLOR_CLASSES[color],
        className
      )}
      {...props}
    >
      {dot && (
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-[var(--radius-full)] bg-current"
        />
      )}
      {iconLeading}
      {children}
      {iconTrailing}
    </span>
  );
}
