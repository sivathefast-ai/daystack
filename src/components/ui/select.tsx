"use client";

import { Check, ChevronDown } from "lucide-react";
import {
  Children,
  Fragment,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

export interface SelectProps {
  label?: string;
  hint?: string;
  destructive?: boolean;
  value?: string;
  defaultValue?: string;
  onChange?: (event: ChangeEvent<HTMLSelectElement>) => void;
  disabled?: boolean;
  id?: string;
  name?: string;
  className?: string;
  placeholder?: string;
  compact?: boolean;
  "aria-label"?: string;
  children?: ReactNode;
}

interface ParsedOption {
  value: string;
  label: string;
  disabled?: boolean;
  group?: string;
}

function getNodeText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(getNodeText).join("");
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return getNodeText(node.props.children);
  }
  return "";
}

function extractOptions(
  children: ReactNode,
  groupName?: string
): ParsedOption[] {
  const result: ParsedOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;

    if (child.type === Fragment) {
      const frag = child as ReactElement<{ children?: ReactNode }>;
      result.push(...extractOptions(frag.props.children, groupName));
      return;
    }

    if (child.type === "optgroup") {
      const grp = child as ReactElement<{
        label?: string;
        children?: ReactNode;
      }>;
      result.push(
        ...extractOptions(grp.props.children, grp.props.label ?? groupName)
      );
      return;
    }

    if (child.type === "option") {
      const opt = child as ReactElement<{
        value?: string | number;
        disabled?: boolean;
        children?: ReactNode;
      }>;
      const label = getNodeText(opt.props.children);
      const val =
        opt.props.value !== undefined ? String(opt.props.value) : label;
      result.push({
        value: val,
        label,
        disabled: opt.props.disabled,
        group: groupName,
      });
    }
  });
  return result;
}

interface MenuCoords {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
}

/**
 * Design-system Select dropdown with custom ChevronDown trigger and
 * portal-rendered drawer matching knowledge/components/dropdowns/dropdowns.md.
 */
export function Select({
  label,
  hint,
  destructive = false,
  value,
  defaultValue,
  onChange,
  disabled = false,
  id,
  name,
  className,
  placeholder = "Select an option",
  compact = false,
  "aria-label": ariaLabel,
  children,
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const listboxId = `${selectId}-listbox`;

  const options = useMemo(() => extractOptions(children), [children]);

  const isControlled = value !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState<string>(
    () => defaultValue ?? options[0]?.value ?? ""
  );
  const currentValue = isControlled ? value : uncontrolledValue;

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === currentValue),
    [options, currentValue]
  );

  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const computeCoords = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const spaceBelow = viewportHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const desiredMax = 272;
    const menuWidth = Math.max(rect.width, 180);
    const clampedLeft = Math.max(
      8,
      Math.min(rect.left, window.innerWidth - menuWidth - 8)
    );

    if (spaceBelow >= 180 || spaceBelow >= spaceAbove) {
      setCoords({
        top: rect.bottom + 6,
        left: clampedLeft,
        width: rect.width,
        maxHeight: Math.min(desiredMax, Math.max(140, spaceBelow)),
      });
    } else {
      setCoords({
        bottom: viewportHeight - rect.top + 6,
        left: clampedLeft,
        width: rect.width,
        maxHeight: Math.min(desiredMax, Math.max(140, spaceAbove)),
      });
    }
  }, []);

  const openMenu = () => {
    if (disabled) return;
    const activeIdx = Math.max(
      0,
      options.findIndex((o) => o.value === currentValue)
    );
    setHighlightedIndex(activeIdx);
    computeCoords();
    setOpen(true);
  };

  const closeMenu = useCallback(() => {
    setOpen(false);
  }, []);

  const commitValue = useCallback(
    (nextVal: string) => {
      if (!isControlled) {
        setUncontrolledValue(nextVal);
      }
      if (onChange) {
        const syntheticEvent = {
          target: { value: nextVal, name: name ?? "" },
          currentTarget: { value: nextVal, name: name ?? "" },
        } as unknown as ChangeEvent<HTMLSelectElement>;
        onChange(syntheticEvent);
      }
      setOpen(false);
      triggerRef.current?.focus();
    },
    [isControlled, name, onChange]
  );

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      closeMenu();
    };

    const handleReposition = () => {
      computeCoords();
    };

    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        closeMenu();
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);

    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [open, closeMenu, computeCoords]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        openMenu();
      } else {
        setHighlightedIndex((prev) =>
          Math.min(options.length - 1, prev + 1)
        );
      }
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openMenu();
      } else {
        setHighlightedIndex((prev) => Math.max(0, prev - 1));
      }
    } else if (event.key === "Enter" || event.key === " ") {
      if (open) {
        event.preventDefault();
        const opt = options[highlightedIndex];
        if (opt && !opt.disabled) {
          commitValue(opt.value);
        }
      }
    }
  };

  return (
    <div className={cn("flex flex-col gap-[var(--spacing-sm)]", className)}>
      {label && (
        <label
          htmlFor={selectId}
          className="type-text-sm-medium text-[var(--text-secondary)]"
        >
          {label}
        </label>
      )}

      <button
        ref={triggerRef}
        id={selectId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (open ? closeMenu() : openMenu())}
        onKeyDown={handleKeyDown}
        className={cn(
          "flex w-full items-center justify-between gap-[var(--spacing-md)] rounded-[var(--radius-md)] border bg-[var(--bg-primary)] text-left shadow-[var(--shadow-xs)] outline-none transition-all cursor-pointer",
          compact
            ? "h-9 px-[var(--spacing-lg)] type-text-sm-medium"
            : "h-11 px-[14px] type-text-md-regular",
          destructive
            ? cn(
                "border-[var(--border-error)]",
                open &&
                  "border-[var(--border-error-solid)] shadow-[var(--ring-error-shadow-xs)]",
                "focus-visible:border-[var(--border-error-solid)] focus-visible:shadow-[var(--ring-error-shadow-xs)]"
              )
            : cn(
                "border-[var(--border-primary)]",
                open &&
                  "border-[var(--border-brand)] shadow-[var(--ring-brand-shadow-xs)]",
                "focus-visible:border-[var(--border-brand)] focus-visible:shadow-[var(--ring-brand-shadow-xs)]"
              ),
          disabled &&
            "cursor-not-allowed border-[var(--border-disabled)] bg-[var(--bg-disabled_subtle)] text-[var(--text-disabled)]"
        )}
      >
        <span
          className={cn(
            "truncate",
            selectedOption
              ? "text-[var(--text-primary)]"
              : "text-[var(--text-placeholder)]"
          )}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-[var(--fg-quarterary)] transition-transform duration-150",
            open && "rotate-180 text-[var(--fg-brand-primary)]"
          )}
          aria-hidden="true"
        />
      </button>

      {hint && (
        <p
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

      {open &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            style={{
              position: "fixed",
              top: coords.top,
              bottom: coords.bottom,
              left: coords.left,
              width: Math.max(coords.width, 180),
              maxHeight: coords.maxHeight,
            }}
            className="z-[100] overflow-y-auto rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xs)] shadow-[var(--shadow-lg)]"
          >
            {options.length === 0 ? (
              <div className="px-[var(--spacing-lg)] py-[var(--spacing-md)] type-text-sm-regular text-[var(--text-tertiary)]">
                No options available
              </div>
            ) : (
              options.map((opt, idx) => {
                const isSelected = opt.value === currentValue;
                const isHighlighted = idx === highlightedIndex;
                return (
                  <button
                    key={`${opt.value}-${idx}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => !opt.disabled && commitValue(opt.value)}
                    className={cn(
                      "flex min-h-[40px] w-full items-center justify-between gap-[var(--spacing-md)] rounded-[var(--radius-sm)] px-[var(--spacing-lg)] py-[var(--spacing-md)] text-left type-text-sm-medium transition-colors cursor-pointer",
                      isSelected
                        ? "bg-[var(--bg-active)] text-[var(--text-primary)]"
                        : isHighlighted
                          ? "bg-[var(--bg-primary_hover)] text-[var(--text-secondary_hover)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-primary_hover)] hover:text-[var(--text-secondary_hover)]",
                      opt.disabled && "cursor-not-allowed text-[var(--text-disabled)] opacity-60"
                    )}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && (
                      <Check
                        className="h-4 w-4 shrink-0 text-[var(--fg-brand-primary)]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
