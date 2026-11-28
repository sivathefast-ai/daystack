import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type ButtonSize = "sm" | "md" | "lg" | "xl";
export type ButtonHierarchy =
  | "primary"
  | "secondary-gray"
  | "secondary-color"
  | "tertiary-gray"
  | "tertiary-color"
  | "link-gray"
  | "link-color";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  size?: ButtonSize;
  hierarchy?: ButtonHierarchy;
  destructive?: boolean;
  iconLeading?: ReactNode;
  iconTrailing?: ReactNode;
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-8 px-[var(--spacing-lg)] py-[var(--spacing-sm)] rounded-[var(--radius-md)] gap-[var(--spacing-md)] type-text-sm-semibold",
  md: "min-h-9 px-[14px] py-[var(--spacing-md)] rounded-[var(--radius-md)] gap-[var(--spacing-md)] type-text-sm-semibold",
  lg: "min-h-10 px-[var(--spacing-xl)] py-[10px] rounded-[var(--radius-md)] gap-[var(--spacing-md)] type-text-sm-semibold",
  xl: "min-h-11 px-[var(--spacing-2xl)] py-[var(--spacing-lg)] rounded-[var(--radius-md)] gap-[var(--spacing-md)] type-text-md-semibold",
};

const HIERARCHY_CLASSES: Record<ButtonHierarchy, string> = {
  primary:
    "border border-[var(--button-primary-border)] bg-[var(--button-primary-bg)] text-[var(--button-primary-fg)] shadow-[var(--shadow-xs)] hover:border-[var(--button-primary-border_hover)] hover:bg-[var(--button-primary-bg_hover)] hover:text-[var(--button-primary-fg_hover)] focus-visible:shadow-[var(--ring-brand-shadow-xs)] disabled:border-[var(--border-disabled_subtle)] disabled:bg-[var(--bg-disabled)] disabled:text-[var(--fg-disabled)]",
  "secondary-gray":
    "border border-[var(--button-secondary-border)] bg-[var(--button-secondary-bg)] text-[var(--button-secondary-fg)] shadow-[var(--shadow-xs)] hover:border-[var(--button-secondary-border_hover)] hover:bg-[var(--button-secondary-bg_hover)] hover:text-[var(--button-secondary-fg_hover)] focus-visible:shadow-[var(--ring-gray-shadow-xs)] disabled:border-[var(--border-disabled_subtle)] disabled:bg-[var(--bg-primary)] disabled:text-[var(--fg-disabled)]",
  "secondary-color":
    "border border-[var(--button-secondary-color-border)] bg-[var(--button-secondary-color-bg)] text-[var(--button-secondary-color-fg)] shadow-[var(--shadow-xs)] hover:border-[var(--button-secondary-color-border_hover)] hover:bg-[var(--button-secondary-color-bg_hover)] hover:text-[var(--button-secondary-color-fg_hover)] focus-visible:shadow-[var(--ring-brand-shadow-xs)] disabled:border-[var(--border-disabled_subtle)] disabled:bg-[var(--bg-primary)] disabled:text-[var(--fg-disabled)]",
  "tertiary-gray":
    "border border-transparent bg-transparent text-[var(--button-tertiary-fg)] hover:bg-[var(--button-tertiary-bg_hover)] hover:text-[var(--button-tertiary-fg_hover)] focus-visible:shadow-[var(--ring-gray)] disabled:bg-transparent disabled:text-[var(--fg-disabled)]",
  "tertiary-color":
    "border border-transparent bg-transparent text-[var(--button-tertiary-color-fg)] hover:bg-[var(--button-tertiary-color-bg_hover)] hover:text-[var(--button-tertiary-color-fg_hover)] focus-visible:shadow-[var(--ring-brand)] disabled:bg-transparent disabled:text-[var(--fg-disabled)]",
  "link-gray":
    "min-h-0 h-auto px-0 py-0 border-0 bg-transparent text-[var(--button-tertiary-fg)] hover:text-[var(--button-tertiary-fg_hover)] focus-visible:shadow-[var(--ring-gray)] disabled:text-[var(--fg-disabled)]",
  "link-color":
    "min-h-0 h-auto px-0 py-0 border-0 bg-transparent text-[var(--button-tertiary-color-fg)] hover:text-[var(--button-tertiary-color-fg_hover)] focus-visible:shadow-[var(--ring-brand)] disabled:text-[var(--fg-disabled)]",
};

const DESTRUCTIVE_CLASSES: Partial<Record<ButtonHierarchy, string>> = {
  primary:
    "border border-[var(--button-primary-error-border)] bg-[var(--button-primary-error-bg)] text-[var(--button-primary-error-fg)] shadow-[var(--shadow-xs)] hover:border-[var(--button-primary-error-border_hover)] hover:bg-[var(--button-primary-error-bg_hover)] hover:text-[var(--button-primary-error-fg_hover)] focus-visible:shadow-[var(--ring-error-shadow-xs)] disabled:border-[var(--border-disabled_subtle)] disabled:bg-[var(--bg-disabled)] disabled:text-[var(--fg-disabled)]",
  "secondary-gray":
    "border border-[var(--button-secondary-error-border)] bg-[var(--button-secondary-error-bg)] text-[var(--button-secondary-error-fg)] shadow-[var(--shadow-xs)] hover:border-[var(--button-secondary-error-border_hover)] hover:bg-[var(--button-secondary-error-bg_hover)] hover:text-[var(--button-secondary-error-fg_hover)] focus-visible:shadow-[var(--ring-error-shadow-xs)] disabled:border-[var(--border-disabled_subtle)] disabled:bg-[var(--bg-primary)] disabled:text-[var(--fg-disabled)]",
  "tertiary-gray":
    "border border-transparent bg-transparent text-[var(--button-tertiary-error-fg)] hover:bg-[var(--button-tertiary-error-bg_hover)] hover:text-[var(--button-tertiary-error-fg_hover)] focus-visible:shadow-[var(--ring-error)] disabled:bg-transparent disabled:text-[var(--fg-disabled)]",
  "link-gray":
    "h-auto px-0 py-0 border-0 bg-transparent text-[var(--button-tertiary-error-fg)] hover:text-[var(--button-tertiary-error-fg_hover)] focus-visible:shadow-[var(--ring-error)] disabled:text-[var(--fg-disabled)]",
};

/**
 * Design-system Button implementing sizes, hierarchies, and token mappings
 * from knowledge/components/buttons/buttons.md.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      size = "xl",
      hierarchy = "primary",
      destructive = false,
      iconLeading,
      iconTrailing,
      className,
      type = "button",
      children,
      ...props
    },
    ref
  ) {
    const toneClass =
      destructive && DESTRUCTIVE_CLASSES[hierarchy]
        ? DESTRUCTIVE_CLASSES[hierarchy]
        : HIERARCHY_CLASSES[hierarchy];

    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "inline-flex items-center justify-center whitespace-nowrap transition-colors outline-none cursor-pointer disabled:cursor-not-allowed",
          SIZE_CLASSES[size],
          toneClass,
          className
        )}
        {...props}
      >
        {iconLeading}
        {children}
        {iconTrailing}
      </button>
    );
  }
);
