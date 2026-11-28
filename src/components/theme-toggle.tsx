"use client";

import { useTheme, type ThemeMode } from "@/components/theme-provider";
import { cn } from "@/lib/cn";

const MODES: Array<{ value: ThemeMode; label: string }> = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

/**
 * Segmented theme switcher for testing Light, Dark, and System modes.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();

  return (
    <div
      role="group"
      aria-label="Theme mode"
      className={cn(
        "inline-flex items-center gap-[var(--spacing-xxs)] rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-xs)]",
        className
      )}
    >
      {MODES.map((item) => {
        const active = theme === item.value;
        return (
          <button
            key={item.value}
            type="button"
            onClick={() => setTheme(item.value)}
            aria-pressed={active}
            className={cn(
              "rounded-[var(--radius-sm)] px-[var(--spacing-lg)] py-[var(--spacing-xs)] type-text-sm-semibold transition-colors cursor-pointer",
              active
                ? "bg-[var(--bg-primary)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
                : "text-[var(--text-tertiary)] hover:text-[var(--text-secondary_hover)]"
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
