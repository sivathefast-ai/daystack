"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Cloud,
  Home,
  Layers,
  LogIn,
  LogOut,
  Menu,
  PlusCircle,
  Sparkles,
  UploadCloud,
  User,
  X,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { AuthModal } from "@/components/auth/auth-modal";
import { SmartEntryBar } from "@/components/hub/smart-entry-bar";
import { useTheme } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { ToolIcon } from "@/components/shell/tool-icon";
import { Badge, Button, Modal } from "@/components/ui";
import {
  hasLocalGuestFinanceData,
  importGuestFinanceToActiveUser,
  useFinanceState,
} from "@/features/expense-tracker/storage/store";
import {
  hasLocalGuestFitnessData,
  importGuestFitnessToActiveUser,
} from "@/features/fitness-tracker/storage/store";
import {
  hasLocalGuestNotesData,
  importGuestNotesToActiveUser,
} from "@/features/notes-knowledge-base/storage/store";
import {
  hasLocalGuestTodoData,
  importGuestTodoToActiveUser,
} from "@/features/todo-hobby-tracker/storage/store";
import { cn } from "@/lib/cn";
import {
  signOutAccount,
  useAuthState,
  type AuthSnapshot,
} from "@/lib/supabase/auth-store";
import {
  useCloudSyncStatus,
  type SyncStatusSnapshot,
} from "@/lib/supabase/sync-bridge";
import { ACTIVE_TOOLS } from "@/lib/tools-registry";

interface SidebarContentProps {
  pathname: string;
  auth: AuthSnapshot;
  syncStatus: SyncStatusSnapshot;
  onNavigate?: () => void;
  onOpenSmartBar?: () => void;
  onOpenAuthModal?: () => void;
}

function SidebarContent({
  pathname,
  auth,
  syncStatus,
  onNavigate,
  onOpenSmartBar,
  onOpenAuthModal,
}: SidebarContentProps) {
  const isHome = pathname === "/";

  return (
    <div className="flex h-full flex-col justify-between bg-[var(--bg-primary)]">
      <div className="flex flex-col gap-[var(--spacing-3xl)] p-[var(--spacing-2xl)]">
        {/* Hub Brand */}
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center justify-between rounded-[var(--radius-md)] px-[var(--spacing-md)] py-[var(--spacing-xs)]"
        >
          <div className="flex items-center gap-[var(--spacing-lg)]">
            <div className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] bg-[var(--bg-brand-solid)] text-[var(--text-white)] shadow-[var(--shadow-xs)]">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <span className="type-text-md-semibold text-[var(--text-primary)]">
                Daystack
              </span>
              <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                Everyday tools
              </span>
            </div>
          </div>
          <Badge size="sm" color="brand">
            v1
          </Badge>
        </Link>

        {/* Primary Navigation */}
        <nav aria-label="Main navigation" className="flex flex-col gap-[var(--spacing-3xl)]">
          <div className="flex flex-col gap-[var(--spacing-xs)]">
            <span className="px-[var(--spacing-lg)] type-text-xs-semibold uppercase tracking-wider text-[var(--text-quarterary)]">
              Workspace
            </span>
            <Link
              href="/"
              onClick={onNavigate}
              aria-current={isHome ? "page" : undefined}
              className={cn(
                "flex h-10 items-center gap-[var(--spacing-lg)] rounded-[var(--radius-sm)] px-[var(--spacing-lg)] type-text-sm-semibold transition-colors",
                isHome
                  ? "bg-[var(--bg-active)] text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-primary_hover)] hover:text-[var(--text-secondary_hover)]"
              )}
            >
              <Home
                className={cn(
                  "h-5 w-5 shrink-0",
                  isHome
                    ? "text-[var(--nav-item-icon-fg_active)]"
                    : "text-[var(--nav-item-icon-fg)]"
                )}
                aria-hidden="true"
              />
              <span>Home Dashboard</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                onNavigate?.();
                onOpenSmartBar?.();
              }}
              className="mt-[var(--spacing-xs)] flex h-10 w-full items-center justify-between gap-[var(--spacing-md)] rounded-[var(--radius-sm)] border border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)] px-[var(--spacing-lg)] type-text-sm-semibold text-[var(--utility-brand-700)] transition-colors hover:border-[var(--border-brand)] cursor-pointer"
            >
              <span className="flex items-center gap-[var(--spacing-md)]">
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Smart AI Log</span>
              </span>
              <kbd className="rounded-[var(--radius-sm)] border border-[var(--utility-brand-200)] bg-[var(--bg-primary)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--utility-brand-700)]">
                Ctrl+K
              </kbd>
            </button>
          </div>

          <div className="flex flex-col gap-[var(--spacing-xs)]">
            <div className="flex items-center justify-between px-[var(--spacing-lg)]">
              <span className="type-text-xs-semibold uppercase tracking-wider text-[var(--text-quarterary)]">
                Utilities
              </span>
              <span className="type-text-xs-medium text-[var(--text-quarterary)]">
                {ACTIVE_TOOLS.length}
              </span>
            </div>

            {ACTIVE_TOOLS.map((tool) => {
              const active = pathname === tool.href || pathname.startsWith(`${tool.href}/`);
              return (
                <Link
                  key={tool.id}
                  href={tool.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-10 items-center justify-between gap-[var(--spacing-md)] rounded-[var(--radius-sm)] px-[var(--spacing-lg)] type-text-sm-semibold transition-colors",
                    active
                      ? "bg-[var(--bg-active)] text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-primary_hover)] hover:text-[var(--text-secondary_hover)]"
                  )}
                >
                  <span className="flex items-center gap-[var(--spacing-lg)] truncate">
                    <ToolIcon
                      name={tool.iconName}
                      className={cn(
                        "h-5 w-5 shrink-0",
                        active
                          ? "text-[var(--fg-brand-primary)]"
                          : "text-[var(--nav-item-icon-fg)]"
                      )}
                    />
                    <span className="truncate">{tool.name}</span>
                  </span>
                </Link>
              );
            })}

            <Link
              href="/#add-tool-guide"
              onClick={onNavigate}
              className="mt-[var(--spacing-xs)] flex h-10 items-center gap-[var(--spacing-lg)] rounded-[var(--radius-sm)] border border-dashed border-[var(--border-secondary)] px-[var(--spacing-lg)] type-text-sm-medium text-[var(--text-tertiary)] transition-colors hover:border-[var(--border-primary)] hover:bg-[var(--bg-primary_hover)] hover:text-[var(--text-secondary)]"
            >
              <PlusCircle className="h-4 w-4 shrink-0 text-[var(--fg-quinary)]" aria-hidden="true" />
              <span>Extend with more tools</span>
            </Link>
          </div>
        </nav>
      </div>

      {/* Sidebar Footer */}
      <div className="flex flex-col gap-[var(--spacing-xl)] border-t border-[var(--border-secondary)] p-[var(--spacing-2xl)]">
        <div className="flex flex-col gap-[var(--spacing-md)]">
          <span className="type-text-xs-medium text-[var(--text-tertiary)]">
            Appearance
          </span>
          <ThemeToggle className="w-full justify-between" />
        </div>

        {/* Account & Cloud Sync Card */}
        <div className="flex flex-col gap-[var(--spacing-md)] rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-lg)] py-[var(--spacing-md)]">
          {auth.status === "signed-in" && auth.user ? (
            <>
              <div className="flex items-start justify-between gap-[var(--spacing-sm)]">
                <div className="min-w-0">
                  <p className="truncate type-text-xs-semibold text-[var(--text-primary)]">
                    {auth.user.displayName}
                  </p>
                  <p className="truncate type-text-xs-regular text-[var(--text-tertiary)]">
                    {auth.user.email}
                  </p>
                </div>
                <Badge
                  size="sm"
                  color={
                    syncStatus.finance === "error" ||
                    syncStatus.fitness === "error" ||
                    syncStatus.todo === "error" ||
                    syncStatus.notes === "error"
                      ? "error"
                      : syncStatus.finance === "syncing" ||
                        syncStatus.fitness === "syncing" ||
                        syncStatus.todo === "syncing" ||
                        syncStatus.notes === "syncing"
                      ? "warning"
                      : "success"
                  }
                >
                  {syncStatus.finance === "error" ||
                  syncStatus.fitness === "error" ||
                  syncStatus.todo === "error" ||
                  syncStatus.notes === "error"
                    ? "Sync Error"
                    : syncStatus.finance === "syncing" ||
                      syncStatus.fitness === "syncing" ||
                      syncStatus.todo === "syncing" ||
                      syncStatus.notes === "syncing"
                    ? "Syncing"
                    : "Synced"}
                </Badge>
              </div>
              {syncStatus.lastError && (
                <p className="type-text-xs-regular text-[var(--text-error-primary)]">
                  {syncStatus.lastError}
                </p>
              )}
              <Button
                size="sm"
                hierarchy="secondary-gray"
                onClick={() => void signOutAccount()}
                iconLeading={<LogOut className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Sign Out
              </Button>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-[var(--spacing-sm)]">
                <p className="type-text-xs-semibold text-[var(--text-secondary)]">
                  Cloud Sync
                </p>
                <Badge size="sm" color="gray">
                  Local Only
                </Badge>
              </div>
              <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                Sign in with Supabase to sync across devices &amp; separate users.
              </p>
              <Button
                size="sm"
                hierarchy="secondary-color"
                onClick={() => {
                  onNavigate?.();
                  onOpenAuthModal?.();
                }}
                iconLeading={<LogIn className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Sign In / Account
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Persistent responsive application shell (desktop sidebar + mobile header/drawer)
 * matching knowledge/components/application-navigation/application-navigation.md.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const auth = useAuthState();
  const syncStatus = useCloudSyncStatus();
  const { resolvedTheme } = useTheme();
  const { data: financeData } = useFinanceState();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [smartOpen, setSmartOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [guestOffer, setGuestOffer] = useState<{
    finance: boolean;
    fitness: boolean;
    todo: boolean;
    notes: boolean;
    dismissedForUser: string | null;
  }>({
    finance: false,
    fitness: false,
    todo: false,
    notes: false,
    dismissedForUser: null,
  });
  const [importingGuest, setImportingGuest] = useState(false);

  // Sync AMOLED Pure Black variant across all sub-apps globally
  useEffect(() => {
    const root = document.documentElement;
    if (
      resolvedTheme === "dark" &&
      financeData.preferences.themeVariant === "pure-black"
    ) {
      root.classList.add("pure-black-theme");
    } else {
      root.classList.remove("pure-black-theme");
    }
  }, [resolvedTheme, financeData.preferences.themeVariant]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        !event.shiftKey &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        setSmartOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (auth.status !== "signed-in" || !auth.user) return;
    let cancelled = false;
    void Promise.all([
      hasLocalGuestFinanceData(),
      hasLocalGuestFitnessData(),
      hasLocalGuestTodoData(),
      hasLocalGuestNotesData(),
    ]).then(([hasFin, hasFit, hasTodo, hasNotes]) => {
      if (cancelled) return;
      setGuestOffer((prev) => ({
        ...prev,
        finance: hasFin,
        fitness: hasFit,
        todo: hasTodo,
        notes: hasNotes,
      }));
    });
    return () => {
      cancelled = true;
    };
  }, [auth.status, auth.user]);

  const showGuestImportBanner =
    auth.status === "signed-in" &&
    Boolean(auth.user) &&
    (guestOffer.finance ||
      guestOffer.fitness ||
      guestOffer.todo ||
      guestOffer.notes) &&
    guestOffer.dismissedForUser !== auth.user?.id;

  const handleImportGuestData = async () => {
    setImportingGuest(true);
    try {
      if (guestOffer.finance) {
        await importGuestFinanceToActiveUser();
      }
      if (guestOffer.fitness) {
        await importGuestFitnessToActiveUser();
      }
      if (guestOffer.todo) {
        await importGuestTodoToActiveUser();
      }
      if (guestOffer.notes) {
        await importGuestNotesToActiveUser();
      }
      setGuestOffer({
        finance: false,
        fitness: false,
        todo: false,
        notes: false,
        dismissedForUser: auth.user?.id ?? null,
      });
    } finally {
      setImportingGuest(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[var(--bg-secondary_subtle)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:block lg:h-screen lg:w-[272px] lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-[var(--border-secondary)]">
        <SidebarContent
          pathname={pathname}
          auth={auth}
          syncStatus={syncStatus}
          onOpenSmartBar={() => setSmartOpen(true)}
          onOpenAuthModal={() => setAuthModalOpen(true)}
        />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[var(--bg-overlay)]/60 backdrop-blur-[var(--blur-sm)]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-[288px] max-w-[85vw] overflow-y-auto border-r border-[var(--border-secondary)] bg-[var(--bg-primary)] shadow-[var(--shadow-xl)]">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-[var(--spacing-lg)] top-[var(--spacing-xl)] rounded-[var(--radius-md)] p-[var(--spacing-md)] text-[var(--fg-quinary)] hover:bg-[var(--bg-primary_hover)] hover:text-[var(--fg-quinary_hover)] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent
              pathname={pathname}
              auth={auth}
              syncStatus={syncStatus}
              onNavigate={() => setMobileOpen(false)}
              onOpenSmartBar={() => setSmartOpen(true)}
              onOpenAuthModal={() => setAuthModalOpen(true)}
            />
          </div>
        </div>
      )}

      {/* Main Viewport */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[var(--border-secondary)] bg-[var(--bg-primary)]/95 px-[var(--container-padding-mobile)] backdrop-blur-[var(--blur-md)] lg:hidden">
          <Link href="/" className="flex items-center gap-[var(--spacing-md)]">
            <div className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] bg-[var(--bg-brand-solid)] text-[var(--text-white)]">
              <Layers className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="type-text-md-semibold text-[var(--text-primary)]">
              Daystack
            </span>
          </Link>

          <div className="flex items-center gap-[var(--spacing-sm)]">
            <button
              type="button"
              onClick={() => setSmartOpen(true)}
              aria-label="Open Smart AI Quick Log"
              className="inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)] px-[var(--spacing-md)] type-text-xs-semibold text-[var(--utility-brand-700)] cursor-pointer"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>AI Log</span>
            </button>
            <button
              type="button"
              onClick={() =>
                auth.status === "signed-in"
                  ? void signOutAccount()
                  : setAuthModalOpen(true)
              }
              aria-label={
                auth.status === "signed-in" ? "Sign out" : "Sign in to cloud"
              }
              title={
                auth.status === "signed-in"
                  ? `Signed in: ${auth.user?.email}`
                  : "Sign in"
              }
              className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] text-[var(--fg-secondary)] hover:bg-[var(--bg-primary_hover)] cursor-pointer"
            >
              {auth.status === "signed-in" ? (
                <User className="h-4 w-4 text-[var(--utility-success-600)]" />
              ) : (
                <Cloud className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] text-[var(--fg-secondary)] hover:bg-[var(--bg-primary_hover)] cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[var(--container-max-width-desktop)] flex-1 px-[var(--container-padding-mobile)] py-[var(--spacing-4xl)] md:px-[var(--container-padding-desktop)] md:py-[var(--spacing-5xl)]">
          {showGuestImportBanner && (
            <div className="mb-[var(--spacing-2xl)] flex flex-col justify-between gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)] px-[var(--spacing-2xl)] py-[var(--spacing-xl)] sm:flex-row sm:items-center">
              <div className="flex items-start gap-[var(--spacing-md)]">
                <UploadCloud
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--utility-brand-700)]"
                  aria-hidden="true"
                />
                <div>
                  <p className="type-text-sm-semibold text-[var(--utility-brand-700)]">
                    Local browser data detected
                  </p>
                  <p className="type-text-xs-regular text-[var(--text-secondary)]">
                    Import your existing offline{" "}
                    {[
                      guestOffer.finance ? "Expense Tracker" : "",
                      guestOffer.fitness ? "Fitness Tracker" : "",
                      guestOffer.todo ? "To-Do & Hobbies" : "",
                      guestOffer.notes ? "Notes" : "",
                    ]
                      .filter(Boolean)
                      .join(", ")}{" "}
                    records into <strong>{auth.user?.email}</strong>?
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-[var(--spacing-sm)]">
                <Button
                  size="sm"
                  hierarchy="tertiary-gray"
                  onClick={() =>
                    setGuestOffer((prev) => ({
                      ...prev,
                      dismissedForUser: auth.user?.id ?? null,
                    }))
                  }
                >
                  Dismiss
                </Button>
                <Button
                  size="sm"
                  hierarchy="primary"
                  disabled={importingGuest}
                  onClick={() => void handleImportGuestData()}
                >
                  {importingGuest ? "Importing..." : "Import Local Data"}
                </Button>
              </div>
            </div>
          )}

          {children}
        </main>
      </div>

      {/* Global Ctrl+K Smart AI Quick Log Modal */}
      <Modal
        open={smartOpen}
        onClose={() => setSmartOpen(false)}
        title="Smart AI Quick Entry"
        description="Auto-classify expenses, workouts, to-do tasks, or quick notes from anywhere in Daystack."
        maxWidthClass="max-w-[var(--width-lg)]"
      >
        <div className="max-h-[72vh] overflow-y-auto pr-[var(--spacing-xs)]">
          <SmartEntryBar
            variant="modal"
            onLoggedClose={() => setSmartOpen(false)}
          />
        </div>
      </Modal>

      {/* Supabase Multi-User Auth Modal */}
      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}
