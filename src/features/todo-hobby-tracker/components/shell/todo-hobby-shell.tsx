"use client";

import {
  BarChart3,
  CalendarDays,
  CheckSquare,
  LayoutDashboard,
  Plus,
  Settings,
  Sparkles,
  Timer,
} from "lucide-react";
import type { ReactNode } from "react";
import { Badge, Button, PageHeader } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { TodoHobbyNavSection } from "../../types/tracker";

interface TodoHobbyShellProps {
  activeSection: TodoHobbyNavSection;
  onSectionChange: (section: TodoHobbyNavSection) => void;
  activeTasksCount: number;
  hobbiesCount: number;
  onQuickAddTask: () => void;
  onQuickLogHobby: () => void;
  liveFocusBanner?: ReactNode;
  children: ReactNode;
}

interface NavItem {
  id: TodoHobbyNavSection;
  label: string;
  icon: typeof LayoutDashboard;
  phaseBadge?: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "tasks", label: "Tasks", icon: CheckSquare },
  { id: "hobbies", label: "Hobbies", icon: Sparkles },
  { id: "timer", label: "Focus Timer", icon: Timer },
  { id: "calendar", label: "Calendar & Matrix", icon: CalendarDays },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
];

export function TodoHobbyShell({
  activeSection,
  onSectionChange,
  activeTasksCount,
  hobbiesCount,
  onQuickAddTask,
  onQuickLogHobby,
  liveFocusBanner,
  children,
}: TodoHobbyShellProps) {
  return (
    <div className="flex flex-col gap-[var(--spacing-3xl)]">
      <PageHeader
        title="To-Do & Hobby Tracker"
        description="Offline-first daily task manager paired with flexible hobby streaks, skill mastery XP, and practice tracking."
        breadcrumbs={[
          { label: "Home Dashboard", href: "/" },
          { label: "To-Do & Hobby Tracker" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
            <Badge size="sm" color="indigo" dot>
              {activeTasksCount} Active · {hobbiesCount} Hobbies
            </Badge>
            <Button
              size="md"
              hierarchy="secondary-color"
              onClick={onQuickLogHobby}
              iconLeading={<Sparkles className="h-4 w-4" aria-hidden="true" />}
            >
              Log Hobby
            </Button>
            <Button
              size="md"
              hierarchy="primary"
              onClick={onQuickAddTask}
              iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
            >
              New Task
            </Button>
          </div>
        }
      />

      {/* Internal Navigation Rail */}
      <nav
        aria-label="To-Do and Hobby Tracker sections"
        className="flex flex-nowrap items-center gap-[var(--spacing-md)] overflow-x-auto no-scrollbar border-b border-[var(--border-secondary)] pb-[var(--spacing-lg)] sm:flex-wrap"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSectionChange(item.id)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center gap-[var(--spacing-md)] rounded-[var(--radius-md)] border px-[var(--spacing-lg)] py-[var(--spacing-md)] type-text-sm-semibold transition-colors cursor-pointer",
                active
                  ? "border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)] text-[var(--utility-brand-700)]"
                  : "border-transparent text-[var(--text-tertiary)] hover:bg-[var(--bg-primary_hover)] hover:text-[var(--text-secondary)]"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
              {item.id === "tasks" && activeTasksCount > 0 && (
                <span
                  className={cn(
                    "rounded-[var(--radius-full)] px-[var(--spacing-md)] py-[var(--spacing-xxs)] type-text-xs-medium",
                    active
                      ? "bg-[var(--utility-brand-200)] text-[var(--utility-brand-700)]"
                      : "bg-[var(--bg-secondary)] text-[var(--text-secondary)]"
                  )}
                >
                  {activeTasksCount}
                </span>
              )}
              {item.phaseBadge && (
                <span
                  className={cn(
                    "rounded-[var(--radius-full)] border px-[var(--spacing-xs)] py-[1px] type-text-xs-regular",
                    active
                      ? "border-[var(--utility-brand-200)] text-[var(--utility-brand-700)]"
                      : "border-[var(--border-secondary)] text-[var(--text-quarterary)]"
                  )}
                >
                  {item.phaseBadge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {liveFocusBanner ? <div>{liveFocusBanner}</div> : null}

      <div>{children}</div>
    </div>
  );
}
