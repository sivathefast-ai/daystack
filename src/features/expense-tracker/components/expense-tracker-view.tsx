"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useCurrentMonthKey, useFinanceState } from "../storage/store";
import type { Transaction } from "../types/finance";
import {
  computeDashboardMetrics,
  parseQuickAddSearchParams,
  type QuickAddParams,
} from "../utils/finance";
import { AccountsAssetsView } from "./accounts/accounts-assets-view";
import { AnalyticsSearchView } from "./analytics/analytics-search-view";
import { OrganizersView } from "./organizers/organizers-view";
import { OverviewView } from "./overview/overview-view";
import { PlanningView } from "./planning/planning-view";
import { SettingsView } from "./settings/settings-view";
import { PinLockScreen } from "./shell/pin-lock-screen";
import { TrackerShell, type TrackerSection } from "./shell/tracker-shell";
import { TransactionModal } from "./transactions/transaction-modal";
import { TransactionsView } from "./transactions/transactions-view";

export function ExpenseTrackerView() {
  const { state, activeProfile, data, isHydrated } = useFinanceState();
  const currentMonth = useCurrentMonthKey();
  const searchParams = useSearchParams();

  const [section, setSection] = useState<TrackerSection>("overview");
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [quickAddPreset, setQuickAddPreset] = useState<QuickAddParams | null>(
    null
  );
  const [handledQuickAdd, setHandledQuickAdd] = useState(false);
  const [unlockedProfiles, setUnlockedProfiles] = useState<
    Record<string, boolean>
  >({});

  // Support URL quick-add e.g. ?quickAdd=true&type=expense&amount=50&name=Coffee
  useEffect(() => {
    if (!isHydrated || handledQuickAdd) return;
    const parsed = parseQuickAddSearchParams(searchParams);
    if (parsed.quickAdd) {
      const id = window.setTimeout(() => {
        setQuickAddPreset(parsed);
        setEditingTx(null);
        setTxModalOpen(true);
        setHandledQuickAdd(true);
      }, 0);
      return () => window.clearTimeout(id);
    }
  }, [isHydrated, handledQuickAdd, searchParams]);

  const metrics = useMemo(
    () => computeDashboardMetrics(data, currentMonth),
    [data, currentMonth]
  );

  const openQuickAdd = () => {
    setEditingTx(null);
    setQuickAddPreset(null);
    setTxModalOpen(true);
  };

  const openEditTx = (tx: Transaction) => {
    setEditingTx(tx);
    setQuickAddPreset(null);
    setTxModalOpen(true);
  };

  const isLocked = Boolean(
    isHydrated &&
      data.preferences.pinCodeHash &&
      !unlockedProfiles[activeProfile.id]
  );

  if (isLocked && data.preferences.pinCodeHash) {
    return (
      <PinLockScreen
        profileName={activeProfile.name}
        expectedHash={data.preferences.pinCodeHash}
        onUnlock={() =>
          setUnlockedProfiles((prev) => ({
            ...prev,
            [activeProfile.id]: true,
          }))
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-[var(--spacing-3xl)]">
      <TrackerShell
        activeSection={section}
        onSectionChange={setSection}
        profiles={state.profiles}
        activeProfile={activeProfile}
        privacyMode={data.preferences.privacyMode}
        hasPinLock={Boolean(data.preferences.pinCodeHash)}
        transactionCount={data.transactions.length}
        onQuickAdd={openQuickAdd}
        onLockNow={() =>
          setUnlockedProfiles((prev) => ({
            ...prev,
            [activeProfile.id]: false,
          }))
        }
      />

      {!isHydrated ? (
        <div className="grid gap-[var(--spacing-2xl)] sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((slot) => (
            <div
              key={slot}
              className="h-32 animate-pulse rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)]"
            />
          ))}
        </div>
      ) : section === "overview" ? (
        <OverviewView
          data={data}
          metrics={metrics}
          onQuickAdd={openQuickAdd}
          onEditTransaction={openEditTx}
          onNavigate={setSection}
        />
      ) : section === "transactions" ? (
        <TransactionsView
          data={data}
          onAdd={openQuickAdd}
          onEdit={openEditTx}
        />
      ) : section === "accounts" ? (
        <AccountsAssetsView data={data} metrics={metrics} />
      ) : section === "organizers" ? (
        <OrganizersView data={data} />
      ) : section === "planning" ? (
        <PlanningView data={data} />
      ) : section === "analytics" ? (
        <AnalyticsSearchView
          data={data}
          profileName={activeProfile.name}
          onEditTransaction={openEditTx}
        />
      ) : (
        <SettingsView
          key={activeProfile.id}
          data={data}
          profileName={activeProfile.name}
          onLockNow={() =>
            setUnlockedProfiles((prev) => ({
              ...prev,
              [activeProfile.id]: false,
            }))
          }
        />
      )}

      <TransactionModal
        open={txModalOpen}
        editingTransaction={editingTx}
        quickAddPreset={quickAddPreset}
        data={data}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
          setQuickAddPreset(null);
        }}
      />
    </div>
  );
}
