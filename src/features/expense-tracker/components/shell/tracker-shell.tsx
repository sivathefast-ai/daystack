"use client";

import {
  BarChart3,
  CalendarClock,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Landmark,
  LayoutDashboard,
  ListOrdered,
  Lock,
  Pencil,
  Plus,
  Settings,
  Tags,
  Trash2,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Badge, Button, Input, Modal, Select } from "@/components/ui";
import type { BadgeColor } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import {
  createProfile,
  deleteProfile,
  renameProfile,
  switchProfile,
  togglePrivacyMode,
} from "../../storage/store";
import { COLOR_OPTIONS, type ProfileMeta } from "../../types/finance";

export type TrackerSection =
  | "overview"
  | "transactions"
  | "accounts"
  | "organizers"
  | "planning"
  | "analytics"
  | "settings";

interface NavItem {
  id: TrackerSection;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "transactions", label: "Transactions", icon: ListOrdered },
  { id: "accounts", label: "Accounts & Assets", icon: Landmark },
  { id: "organizers", label: "Organizers", icon: Tags },
  { id: "planning", label: "Planning & Bills", icon: CalendarClock },
  { id: "analytics", label: "Analytics & Search", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
];

interface TrackerShellProps {
  activeSection: TrackerSection;
  onSectionChange: (section: TrackerSection) => void;
  profiles: ProfileMeta[];
  activeProfile: ProfileMeta;
  privacyMode: boolean;
  hasPinLock: boolean;
  transactionCount: number;
  onQuickAdd: () => void;
  onLockNow: () => void;
}

export function TrackerShell({
  activeSection,
  onSectionChange,
  profiles,
  activeProfile,
  privacyMode,
  hasPinLock,
  transactionCount,
  onQuickAdd,
  onLockNow,
}: TrackerShellProps) {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState("");
  const [newProfileKind, setNewProfileKind] =
    useState<ProfileMeta["kind"]>("custom");
  const [newProfileColor, setNewProfileColor] = useState<BadgeColor>("brand");
  const [profileError, setProfileError] = useState<string | undefined>();
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const profileDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        profileDropdownRef.current &&
        !profileDropdownRef.current.contains(event.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setProfileMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [profileMenuOpen]);

  const handleCreateProfile = (event: FormEvent) => {
    event.preventDefault();
    const res = createProfile(newProfileName, newProfileKind, newProfileColor);
    if (!res.ok) {
      setProfileError(res.error);
      return;
    }
    setNewProfileName("");
    setProfileError(undefined);
  };

  const handleRenameSubmit = (event: FormEvent, id: string) => {
    event.preventDefault();
    const res = renameProfile(id, renameValue);
    if (!res.ok) {
      setProfileError(res.error);
      return;
    }
    setRenamingId(null);
    setProfileError(undefined);
  };

  return (
    <div className="flex flex-col gap-[var(--spacing-2xl)]">
      {/* Sub-app Header & Controls */}
      <div className="flex flex-col gap-[var(--spacing-xl)] lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-[var(--spacing-xs)]">
          <div className="flex flex-wrap items-center gap-[var(--spacing-lg)]">
            <h1 className="type-display-xs-semibold sm:type-display-sm-semibold text-[var(--text-primary)]">
              Personal Finance Tracker
            </h1>
            <Badge size="sm" color={activeProfile.color} dot>
              {activeProfile.name} Profile
            </Badge>
          </div>
          <p className="type-text-sm-regular text-[var(--text-tertiary)]">
            Offline-first multi-profile finance workspace powered by IndexedDB.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
          {/* Quick Profile Switcher Dropdown */}
          <div ref={profileDropdownRef} className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={profileMenuOpen}
              aria-label="Active finance profile"
              onClick={() => setProfileMenuOpen((prev) => !prev)}
              className={cn(
                "inline-flex h-10 items-center gap-[var(--spacing-md)] rounded-[var(--radius-md)] border bg-[var(--bg-primary)] px-[var(--spacing-lg)] type-text-sm-semibold text-[var(--text-primary)] shadow-[var(--shadow-xs)] transition-all cursor-pointer",
                profileMenuOpen
                  ? "border-[var(--border-brand)] shadow-[var(--ring-brand-shadow-xs)]"
                  : "border-[var(--border-primary)] hover:bg-[var(--bg-primary_hover)]"
              )}
            >
              <Users className="h-4 w-4 text-[var(--fg-quarterary)]" aria-hidden="true" />
              <span>{activeProfile.name}</span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 text-[var(--fg-quarterary)] transition-transform duration-150",
                  profileMenuOpen && "rotate-180 text-[var(--fg-brand-primary)]"
                )}
                aria-hidden="true"
              />
            </button>

            {profileMenuOpen && (
              <div
                role="menu"
                className="absolute left-0 top-full z-40 mt-[var(--spacing-xs)] w-60 rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xs)] shadow-[var(--shadow-lg)] lg:left-auto lg:right-0"
              >
                <div className="px-[var(--spacing-lg)] py-[var(--spacing-xs)] type-text-xs-semibold uppercase tracking-wider text-[var(--text-quarterary)]">
                  Switch Profile
                </div>
                <div className="flex flex-col gap-[2px]">
                  {profiles.map((p) => {
                    const isActive = p.id === activeProfile.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          switchProfile(p.id);
                          setProfileMenuOpen(false);
                        }}
                        className={cn(
                          "flex min-h-[40px] w-full items-center justify-between gap-[var(--spacing-md)] rounded-[var(--radius-sm)] px-[var(--spacing-lg)] py-[var(--spacing-md)] text-left type-text-sm-medium transition-colors cursor-pointer",
                          isActive
                            ? "bg-[var(--bg-active)] text-[var(--text-primary)]"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-primary_hover)] hover:text-[var(--text-secondary_hover)]"
                        )}
                      >
                        <Badge size="sm" color={p.color} dot>
                          {p.name}
                        </Badge>
                        {isActive && (
                          <Check
                            className="h-4 w-4 shrink-0 text-[var(--fg-brand-primary)]"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
                <div className="my-[var(--spacing-xs)] border-t border-[var(--border-secondary)]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    setProfileModalOpen(true);
                  }}
                  className="flex min-h-[38px] w-full items-center gap-[var(--spacing-md)] rounded-[var(--radius-sm)] px-[var(--spacing-lg)] py-[var(--spacing-md)] text-left type-text-sm-semibold text-[var(--text-brand-secondary)] transition-colors hover:bg-[var(--bg-brand-primary)] cursor-pointer"
                >
                  <Pencil className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Manage profiles...</span>
                </button>
              </div>
            )}
          </div>

          {/* Privacy Mode Toggle */}
          <Button
            size="lg"
            hierarchy={privacyMode ? "secondary-color" : "secondary-gray"}
            onClick={togglePrivacyMode}
            aria-pressed={privacyMode}
            iconLeading={
              privacyMode ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )
            }
          >
            {privacyMode ? "Masked" : "Privacy"}
          </Button>

          {hasPinLock && (
            <Button
              size="lg"
              hierarchy="secondary-gray"
              onClick={onLockNow}
              aria-label="Lock workspace"
              iconLeading={<Lock className="h-4 w-4" aria-hidden="true" />}
            >
              Lock
            </Button>
          )}

          {/* Quick Add */}
          <Button
            size="lg"
            hierarchy="primary"
            onClick={onQuickAdd}
            iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            Quick Add
          </Button>
        </div>
      </div>

      {/* Internal Sub-App Navigation Rail */}
      <nav
        aria-label="Expense Tracker sections"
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
              {item.id === "transactions" && transactionCount > 0 && (
                <span
                  className={cn(
                    "rounded-[var(--radius-full)] px-[var(--spacing-md)] py-[var(--spacing-xxs)] type-text-xs-medium",
                    active
                      ? "bg-[var(--utility-brand-200)] text-[var(--utility-brand-700)]"
                      : "bg-[var(--bg-secondary)] text-[var(--text-secondary)]"
                  )}
                >
                  {transactionCount}
                </span>
              )}
              {item.badge && (
                <span className="rounded-[var(--radius-full)] border border-[var(--border-secondary)] px-[var(--spacing-xs)] py-[1px] type-text-xs-regular text-[var(--text-quarterary)]">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Profile Management Modal */}
      <Modal
        open={profileModalOpen}
        onClose={() => {
          setProfileModalOpen(false);
          setRenamingId(null);
          setProfileError(undefined);
        }}
        title="Manage Finance Profiles"
        description="Each profile maintains isolated accounts, transactions, budgets, and preferences."
        icon={<Users className="h-5 w-5" aria-hidden="true" />}
        maxWidthClass="max-w-[var(--width-md)]"
      >
        <div className="flex flex-col gap-[var(--spacing-2xl)]">
          <div className="flex flex-col gap-[var(--spacing-md)]">
            {profiles.map((profile) => {
              const isActive = profile.id === activeProfile.id;
              const isRenaming = renamingId === profile.id;
              return (
                <div
                  key={profile.id}
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-[var(--spacing-md)] rounded-[var(--radius-md)] border p-[var(--spacing-lg)]",
                    isActive
                      ? "border-[var(--border-brand)] bg-[var(--bg-brand-primary_alt)]"
                      : "border-[var(--border-secondary)] bg-[var(--bg-primary)]"
                  )}
                >
                  {isRenaming ? (
                    <form
                      onSubmit={(e) => handleRenameSubmit(e, profile.id)}
                      className="flex flex-1 items-center gap-[var(--spacing-md)]"
                    >
                      <Input
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        className="flex-1"
                        autoFocus
                      />
                      <Button type="submit" size="sm" hierarchy="primary">
                        Save
                      </Button>
                      <Button
                        size="sm"
                        hierarchy="secondary-gray"
                        onClick={() => setRenamingId(null)}
                      >
                        Cancel
                      </Button>
                    </form>
                  ) : (
                    <>
                      <div className="flex items-center gap-[var(--spacing-md)]">
                        <Badge size="sm" color={profile.color} dot>
                          {profile.name}
                        </Badge>
                        {isActive && (
                          <span className="type-text-xs-medium text-[var(--text-brand-secondary)]">
                            Active
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-[var(--spacing-xs)]">
                        {!isActive && (
                          <Button
                            size="sm"
                            hierarchy="secondary-gray"
                            onClick={() => switchProfile(profile.id)}
                          >
                            Switch
                          </Button>
                        )}
                        <Button
                          size="sm"
                          hierarchy="tertiary-gray"
                          onClick={() => {
                            setRenamingId(profile.id);
                            setRenameValue(profile.name);
                          }}
                          aria-label={`Rename ${profile.name}`}
                          className="px-[var(--spacing-md)]"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        {profiles.length > 1 && (
                          <Button
                            size="sm"
                            hierarchy="tertiary-gray"
                            destructive
                            onClick={() => deleteProfile(profile.id)}
                            aria-label={`Delete ${profile.name}`}
                            className="px-[var(--spacing-md)]"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Create New Profile */}
          <form
            onSubmit={handleCreateProfile}
            className="flex flex-col gap-[var(--spacing-lg)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-xl)]"
          >
            <span className="type-text-sm-semibold text-[var(--text-primary)]">
              Create New Profile
            </span>
            <div className="grid gap-[var(--spacing-lg)] sm:grid-cols-2">
              <Input
                label="Profile Name"
                placeholder="e.g., Side Hustle, Family"
                value={newProfileName}
                onChange={(e) => {
                  setNewProfileName(e.target.value);
                  if (profileError) setProfileError(undefined);
                }}
                destructive={Boolean(profileError)}
                hint={profileError}
              />
              <Select
                label="Profile Type"
                value={newProfileKind}
                onChange={(e) =>
                  setNewProfileKind(e.target.value as ProfileMeta["kind"])
                }
              >
                <option value="personal">Personal</option>
                <option value="business">Business</option>
                <option value="custom">Custom</option>
              </Select>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-lg)]">
              <div className="flex flex-wrap items-center gap-[var(--spacing-xs)]">
                {COLOR_OPTIONS.slice(0, 6).map((opt) => (
                  <button
                    key={opt.color}
                    type="button"
                    onClick={() => setNewProfileColor(opt.color)}
                    aria-label={`Color ${opt.label}`}
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-[var(--radius-full)] border cursor-pointer",
                      newProfileColor === opt.color
                        ? "border-[var(--border-brand-solid)] ring-2 ring-[var(--border-brand)]"
                        : "border-[var(--border-secondary)]"
                    )}
                    style={{ backgroundColor: "var(--bg-primary)" }}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-[var(--radius-full)]"
                      style={{ backgroundColor: opt.barColorVar }}
                    />
                  </button>
                ))}
              </div>
              <Button
                type="submit"
                size="md"
                hierarchy="primary"
                iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
              >
                Add Profile
              </Button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
}
