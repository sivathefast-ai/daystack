import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type InputSize = "sm" | "md";

export interface InputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  label?: string;
  hint?: string;
  destructive?: boolean;
  inputSize?: InputSize;
  iconLeading?: ReactNode;
  iconTrailing?: ReactNode;
}

const INPUT_HEIGHT_CLASSES: Record<InputSize, string> = {
  sm: "h-10 px-[var(--spacing-lg)] py-[var(--spacing-md)]",
  md: "h-11 px-[14px] py-[10px]",
};

/**
 * Design-system Input field implementing typography, border, and focus tokens
 * from knowledge/components/inputs/inputs.md.
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    label,
    hint,
    destructive = false,
    inputSize = "md",
    iconLeading,
    iconTrailing,
    disabled,
    id,
    className,
    ...props
  },
  ref
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;

  return (
    <div className={cn("flex flex-col gap-[var(--spacing-sm)]", className)}>
      {label && (
        <label
          htmlFor={inputId}
          className="type-text-sm-medium text-[var(--text-secondary)]"
        >
          {label}
        </label>
      )}
      <div
        className={cn(
          "flex items-center gap-[var(--spacing-md)] rounded-[var(--radius-md)] border bg-[var(--bg-primary)] shadow-[var(--shadow-xs)] transition-shadow",
          INPUT_HEIGHT_CLASSES[inputSize],
          destructive
            ? "border-[var(--border-error)] focus-within:border-[var(--border-error-solid)] focus-within:shadow-[var(--ring-error-shadow-xs)]"
            : "border-[var(--border-primary)] focus-within:border-[var(--border-brand)] focus-within:shadow-[var(--ring-brand-shadow-xs)]",
          disabled &&
            "cursor-not-allowed border-[var(--border-disabled)] bg-[var(--bg-disabled_subtle)]"
        )}
      >
        {iconLeading && (
          <span className="shrink-0 text-[var(--fg-quarterary)]">
            {iconLeading}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          disabled={disabled}
          aria-invalid={destructive || undefined}
          aria-describedby={hintId}
          className="w-full bg-transparent type-text-md-regular text-[var(--text-primary)] placeholder:text-[var(--text-placeholder)] outline-none disabled:cursor-not-allowed disabled:text-[var(--text-disabled)]"
          {...props}
        />
        {iconTrailing && (
          <span
            className={cn(
              "shrink-0",
              destructive
                ? "text-[var(--fg-error-secondary)]"
                : "text-[var(--fg-quarterary)]"
            )}
          >
            {iconTrailing}
          </span>
        )}
      </div>
      {hint && (
        <p
          id={hintId}
          className={cn(
            "type-text-sm-regular",
            destructive
              ? "text-[var(--text-error-primary)]"
              : "text-[var(--text-tertiary)]"
          )}
        >
          {hint}
        </p>
      )}
    </div>
  );
});
