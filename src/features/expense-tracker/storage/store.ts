"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { BadgeColor } from "@/components/ui/badge";
import {
  getCurrentMonthKey,
  getTodayIsoDate,
  isSupportedCurrency,
  type CurrencyCode,
} from "@/lib/format";
import {
  ACCOUNT_KIND_META,
  ASSET_KIND_META,
  COLOR_OPTIONS,
  DEFAULT_FINANCE_CATEGORIES,
  type Account,
  type AccountInput,
  type Asset,
  type AssetInput,
  type BudgetItem,
  type BudgetPeriod,
  type FinanceCategory,
  type FinanceIconName,
  type FinanceProfileData,
  type FinanceRootState,
  type LabelTag,
  type LoanDirection,
  type LoanItem,
  type PaymentMethod,
  type PersonEntity,
  type PlaceEntity,
  type ProfileMeta,
  type ProfilePreferences,
  type RecurrenceFrequency,
  type SavingsGoal,
  type SplitBill,
  type SplitMode,
  type SplitParticipant,
  type SubscriptionItem,
  type Transaction,
  type TransactionInput,
  type TransactionTemplate,
} from "../types/finance";
import {
  getCurrentAuthUserId,
  initSupabaseAuth,
  subscribeAuthUserId,
} from "@/lib/supabase/auth-store";
import {
  fetchModuleStateFromCloud,
  pushModuleStateToCloud,
  setModuleSyncState,
} from "@/lib/supabase/sync-bridge";
import { advanceRecurrenceDate } from "../utils/phase3";
import { idbGet, idbSet } from "./idb";

const BASE_IDB_ROOT_KEY = "finance-root-v2";
const BASE_FALLBACK_LS_KEY = "utility-hub:finance-root-v2";
const LEGACY_EXPENSES_KEY = "utility-hub:expenses:v1";
const LEGACY_PREFS_KEY = "utility-hub:expense-preferences:v1";
const LEGACY_BUDGET_KEY = "utility-hub:expense-budget:v1";

function getFinanceKeys(userId: string | null) {
  if (!userId) {
    return { idbKey: BASE_IDB_ROOT_KEY, lsKey: BASE_FALLBACK_LS_KEY };
  }
  return {
    idbKey: `${BASE_IDB_ROOT_KEY}:${userId}`,
    lsKey: `${BASE_FALLBACK_LS_KEY}:${userId}`,
  };
}

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createEmptyProfileData(
  currency: CurrencyCode = "USD",
  monthlyBudget = 2000
): FinanceProfileData {
  const now = "2026-01-01T00:00:00.000Z";
  const bankId = "acc-checking";
  const cashId = "acc-cash";

  return {
    accounts: [
      {
        id: bankId,
        name: "Primary Bank",
        kind: "bank",
        initialBalance: 0,
        currency,
        color: ACCOUNT_KIND_META.bank.defaultColor,
        icon: ACCOUNT_KIND_META.bank.defaultIcon,
        includeInNetWorth: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: cashId,
        name: "Cash Wallet",
        kind: "cash",
        initialBalance: 0,
        currency,
        color: ACCOUNT_KIND_META.cash.defaultColor,
        icon: ACCOUNT_KIND_META.cash.defaultIcon,
        includeInNetWorth: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    assets: [],
    transactions: [],
    templates: [],
    categories: DEFAULT_FINANCE_CATEGORIES.map((cat) => ({
      ...cat,
      subCategories: [...cat.subCategories],
    })),
    labels: [
      { id: "lbl-essential", name: "essential", color: "brand" },
      { id: "lbl-tax", name: "tax-deductible", color: "indigo" },
      { id: "lbl-work", name: "work-trip", color: "blue" },
    ],
    people: [],
    places: [],
    budgets: [],
    goals: [],
    subscriptions: [],
    loans: [],
    splitBills: [],
    preferences: {
      currency,
      monthlyBudget,
      budgetWarningThreshold: 80,
      defaultAccountId: bankId,
      defaultPaymentMethod: "Card",
      weekStartsOn: 1,
      monthStartsOn: 1,
      privacyMode: false,
      excludedReportCategoryIds: [],
      themeVariant: "default",
      dashboardWidgets: {
        netWorth: true,
        accounts: true,
        incomeVsExpense: true,
        recentTransactions: true,
      },
    },
  };
}

function createDefaultRootState(): FinanceRootState {
  const now = "2026-01-01T00:00:00.000Z";
  return {
    activeProfileId: "personal",
    profiles: [
      {
        id: "personal",
        name: "Personal",
        kind: "personal",
        color: "brand",
        createdAt: now,
      },
      {
        id: "business",
        name: "Business",
        kind: "business",
        color: "blue",
        createdAt: now,
      },
    ],
    dataByProfile: {
      personal: createEmptyProfileData("USD", 2000),
      business: createEmptyProfileData("USD", 5000),
    },
  };
}

const SERVER_ROOT_STATE: FinanceRootState = createDefaultRootState();

let clientState: FinanceRootState = SERVER_ROOT_STATE;
let hydrated = false;
let initStarted = false;
let activeScopeUserId: string | null = null;
let authListenerBound = false;
let cloudSyncTimer: number | null = null;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

function migrateFromLegacyV1(): FinanceRootState | null {
  if (typeof window === "undefined") return null;
  try {
    const rawExpenses = window.localStorage.getItem(LEGACY_EXPENSES_KEY);
    const rawPrefs = window.localStorage.getItem(LEGACY_PREFS_KEY);
    const rawBudget = window.localStorage.getItem(LEGACY_BUDGET_KEY);

    if (!rawExpenses && !rawPrefs && !rawBudget) {
      return null;
    }

    const base = createDefaultRootState();
    const personal = base.dataByProfile.personal;

    if (rawPrefs) {
      const parsedPrefs = JSON.parse(rawPrefs) as Record<string, unknown>;
      if (isSupportedCurrency(parsedPrefs.currency)) {
        personal.preferences.currency = parsedPrefs.currency;
        personal.accounts = personal.accounts.map((acc) => ({
          ...acc,
          currency: parsedPrefs.currency as CurrencyCode,
        }));
      }
      if (
        typeof parsedPrefs.monthlyBudget === "number" &&
        Number.isFinite(parsedPrefs.monthlyBudget) &&
        parsedPrefs.monthlyBudget > 0
      ) {
        personal.preferences.monthlyBudget = parsedPrefs.monthlyBudget;
      }
      if (
        typeof parsedPrefs.budgetWarningThreshold === "number" &&
        Number.isFinite(parsedPrefs.budgetWarningThreshold)
      ) {
        personal.preferences.budgetWarningThreshold =
          parsedPrefs.budgetWarningThreshold;
      }
      if (Array.isArray(parsedPrefs.categories)) {
        const existingIds = new Set(personal.categories.map((c) => c.id));
        for (const item of parsedPrefs.categories) {
          if (!item || typeof item !== "object") continue;
          const cat = item as Record<string, unknown>;
          if (
            typeof cat.id === "string" &&
            typeof cat.label === "string" &&
            !existingIds.has(cat.id)
          ) {
            personal.categories.push({
              id: cat.id,
              label: cat.label,
              kind: "expense",
              badgeColor:
                typeof cat.badgeColor === "string"
                  ? (cat.badgeColor as BadgeColor)
                  : "gray",
              barColorVar:
                typeof cat.barColorVar === "string"
                  ? cat.barColorVar
                  : "var(--palette-gray-light-500)",
              icon: "tag",
              subCategories: [],
              isCustom: true,
            });
            existingIds.add(cat.id);
          }
        }
      }
    } else if (rawBudget) {
      const num = Number(rawBudget);
      if (Number.isFinite(num) && num > 0) {
        personal.preferences.monthlyBudget = num;
      }
    }

    if (rawExpenses) {
      const parsedExpenses = JSON.parse(rawExpenses) as unknown;
      if (Array.isArray(parsedExpenses)) {
        const migrated: Transaction[] = [];
        for (const raw of parsedExpenses) {
          if (!raw || typeof raw !== "object") continue;
          const rec = raw as Record<string, unknown>;
          if (
            typeof rec.id === "string" &&
            typeof rec.title === "string" &&
            typeof rec.amount === "number" &&
            Number.isFinite(rec.amount) &&
            typeof rec.date === "string"
          ) {
            migrated.push({
              id: rec.id,
              type: "expense",
              title: rec.title,
              amount: rec.amount,
              date: rec.date,
              accountId:
                rec.paymentMethod === "Cash" ? "acc-cash" : "acc-checking",
              categoryId:
                typeof rec.category === "string" ? rec.category : "other",
              labelIds: [],
              paymentMethod:
                typeof rec.paymentMethod === "string"
                  ? (rec.paymentMethod as PaymentMethod)
                  : "Card",
              notes: typeof rec.notes === "string" ? rec.notes : undefined,
              createdAt:
                typeof rec.createdAt === "string"
                  ? rec.createdAt
                  : new Date().toISOString(),
              updatedAt:
                typeof rec.updatedAt === "string"
                  ? rec.updatedAt
                  : new Date().toISOString(),
            });
          }
        }
        personal.transactions = migrated;
      }
    }

    return base;
  } catch {
    return null;
  }
}

function normalizeProfileData(raw: unknown): FinanceProfileData {
  const fallback = createEmptyProfileData();
  if (!raw || typeof raw !== "object") return fallback;
  const rec = raw as Partial<FinanceProfileData>;
  return {
    accounts: Array.isArray(rec.accounts) ? rec.accounts : fallback.accounts,
    assets: Array.isArray(rec.assets) ? rec.assets : [],
    transactions: Array.isArray(rec.transactions) ? rec.transactions : [],
    templates: Array.isArray(rec.templates) ? rec.templates : [],
    categories:
      Array.isArray(rec.categories) && rec.categories.length > 0
        ? (rec.categories as FinanceCategory[])
        : fallback.categories,
    labels: Array.isArray(rec.labels) ? rec.labels : fallback.labels,
    people: Array.isArray(rec.people) ? rec.people : [],
    places: Array.isArray(rec.places) ? rec.places : [],
    budgets: Array.isArray(rec.budgets) ? rec.budgets : [],
    goals: Array.isArray(rec.goals) ? rec.goals : [],
    subscriptions: Array.isArray(rec.subscriptions) ? rec.subscriptions : [],
    loans: Array.isArray(rec.loans) ? rec.loans : [],
    splitBills: Array.isArray(rec.splitBills) ? rec.splitBills : [],
    preferences: {
      ...fallback.preferences,
      ...(rec.preferences ?? {}),
      dashboardWidgets: {
        ...fallback.preferences.dashboardWidgets,
        ...(rec.preferences?.dashboardWidgets ?? {}),
      },
    },
  };
}

function normalizeRootState(raw: unknown): FinanceRootState {
  const fallback = createDefaultRootState();
  if (!raw || typeof raw !== "object") return fallback;
  const rec = raw as Partial<FinanceRootState>;
  if (!Array.isArray(rec.profiles) || rec.profiles.length === 0) {
    return fallback;
  }

  const dataByProfile: Record<string, FinanceProfileData> = {};
  for (const profile of rec.profiles) {
    dataByProfile[profile.id] = normalizeProfileData(
      rec.dataByProfile?.[profile.id]
    );
  }

  const activeId =
    rec.activeProfileId && rec.activeProfileId in dataByProfile
      ? rec.activeProfileId
      : rec.profiles[0].id;

  return {
    activeProfileId: activeId,
    profiles: rec.profiles,
    dataByProfile,
  };
}

function scheduleCloudPush(userId: string | null, next: FinanceRootState) {
  if (!userId || typeof window === "undefined") return;
  if (cloudSyncTimer !== null) {
    window.clearTimeout(cloudSyncTimer);
  }
  setModuleSyncState("finance", "syncing", null);
  cloudSyncTimer = window.setTimeout(() => {
    cloudSyncTimer = null;
    if (activeScopeUserId !== userId) return;
    void pushModuleStateToCloud(userId, "finance", next);
  }, 600);
}

async function persistState(
  next: FinanceRootState,
  syncToCloud = true
): Promise<void> {
  const scopeId = activeScopeUserId;
  const { idbKey, lsKey } = getFinanceKeys(scopeId);

  clientState = next;
  notifyListeners();

  try {
    await idbSet(idbKey, next);
  } catch {
    // Fallback handled below
  }

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(lsKey, JSON.stringify(next));
    } catch {
      // Ignore quota errors (e.g. large receipt images live in IndexedDB)
    }
  }

  if (syncToCloud && scopeId) {
    scheduleCloudPush(scopeId, next);
  }
}

function bindAuthScopeListener() {
  if (authListenerBound || typeof window === "undefined") return;
  authListenerBound = true;
  initSupabaseAuth();
  subscribeAuthUserId((nextUserId) => {
    if (nextUserId === activeScopeUserId && initStarted) return;
    if (cloudSyncTimer !== null) {
      window.clearTimeout(cloudSyncTimer);
      cloudSyncTimer = null;
    }
    activeScopeUserId = nextUserId;
    initStarted = false;
    hydrated = false;
    clientState = createDefaultRootState();
    notifyListeners();
    void initializeStore();
  });
}

async function initializeStore(): Promise<void> {
  if (initStarted || typeof window === "undefined") return;
  initStarted = true;
  bindAuthScopeListener();

  activeScopeUserId = getCurrentAuthUserId();
  const scopeUserId = activeScopeUserId;
  const { idbKey, lsKey } = getFinanceKeys(scopeUserId);

  let loadedLocal = false;

  try {
    const stored = await idbGet<FinanceRootState>(idbKey);
    if (scopeUserId !== activeScopeUserId) return;
    if (stored) {
      clientState = normalizeRootState(stored);
      loadedLocal = true;
    }
  } catch {
    // Try localStorage fallback
  }

  if (!loadedLocal) {
    try {
      const lsRaw = window.localStorage.getItem(lsKey);
      if (lsRaw) {
        clientState = normalizeRootState(JSON.parse(lsRaw));
        loadedLocal = true;
        void idbSet(idbKey, clientState).catch(() => {});
      }
    } catch {
      // Ignore parse errors
    }
  }

  if (!loadedLocal && !scopeUserId) {
    const migrated = migrateFromLegacyV1();
    if (migrated) {
      clientState = migrated;
      loadedLocal = true;
      await persistState(clientState, false);
    }
  }

  if (!loadedLocal) {
    clientState = createDefaultRootState();
  }

  hydrated = true;
  notifyListeners();

  if (scopeUserId) {
    const remote = await fetchModuleStateFromCloud<FinanceRootState>(
      scopeUserId,
      "finance"
    );
    if (scopeUserId !== activeScopeUserId) return;
    if (remote.exists && remote.data) {
      clientState = normalizeRootState(remote.data);
      notifyListeners();
      void persistState(clientState, false);
    }
  } else {
    setModuleSyncState("finance", "local", null);
  }
}

export async function hasLocalGuestFinanceData(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  let candidate: FinanceRootState | null = null;
  try {
    const stored = await idbGet<FinanceRootState>(BASE_IDB_ROOT_KEY);
    if (stored) candidate = normalizeRootState(stored);
  } catch {
    // fallback
  }
  if (!candidate) {
    try {
      const ls = window.localStorage.getItem(BASE_FALLBACK_LS_KEY);
      if (ls) candidate = normalizeRootState(JSON.parse(ls));
    } catch {
      candidate = null;
    }
  }
  if (!candidate) return false;
  return Object.values(candidate.dataByProfile).some(
    (p) =>
      p.transactions.length > 0 ||
      p.assets.length > 0 ||
      p.budgets.length > 0 ||
      p.goals.length > 0 ||
      p.subscriptions.length > 0 ||
      p.loans.length > 0
  );
}

export async function importGuestFinanceToActiveUser(): Promise<boolean> {
  const scopeUserId = activeScopeUserId;
  if (!scopeUserId || typeof window === "undefined") return false;
  let candidate: FinanceRootState | null = null;
  try {
    const stored = await idbGet<FinanceRootState>(BASE_IDB_ROOT_KEY);
    if (stored) candidate = normalizeRootState(stored);
  } catch {
    // ignore
  }
  if (!candidate) {
    try {
      const ls = window.localStorage.getItem(BASE_FALLBACK_LS_KEY);
      if (ls) candidate = normalizeRootState(JSON.parse(ls));
    } catch {
      candidate = null;
    }
  }
  if (!candidate) return false;
  await persistState(candidate, true);
  return true;
}

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

function subscribeNoop(): () => void {
  return () => {};
}

export function useFinanceState(): {
  state: FinanceRootState;
  activeProfile: ProfileMeta;
  data: FinanceProfileData;
  isHydrated: boolean;
} {
  useEffect(() => {
    void initializeStore();
  }, []);

  const state = useSyncExternalStore(
    subscribe,
    () => clientState,
    () => SERVER_ROOT_STATE
  );

  const isHydrated = useSyncExternalStore(
    subscribe,
    () => hydrated,
    () => false
  );

  const activeProfile =
    state.profiles.find((p) => p.id === state.activeProfileId) ??
    state.profiles[0];
  const data =
    state.dataByProfile[activeProfile.id] ??
    Object.values(state.dataByProfile)[0];

  return { state, activeProfile, data, isHydrated };
}

export function useTodayIsoDate(): string {
  return useSyncExternalStore(
    subscribeNoop,
    getTodayIsoDate,
    () => ""
  );
}

export function useCurrentMonthKey(): string {
  return useSyncExternalStore(
    subscribeNoop,
    getCurrentMonthKey,
    () => ""
  );
}

function updateActiveProfileData(
  updater: (current: FinanceProfileData) => FinanceProfileData
): void {
  const activeId = clientState.activeProfileId;
  const current =
    clientState.dataByProfile[activeId] ?? createEmptyProfileData();
  const nextProfileData = updater(current);
  void persistState({
    ...clientState,
    dataByProfile: {
      ...clientState.dataByProfile,
      [activeId]: nextProfileData,
    },
  });
}

// --------------------------------------------------------------------------
// Profile Actions
// --------------------------------------------------------------------------
export function switchProfile(profileId: string): void {
  if (!(profileId in clientState.dataByProfile)) return;
  void persistState({
    ...clientState,
    activeProfileId: profileId,
  });
}

export function createProfile(
  name: string,
  kind: ProfileMeta["kind"],
  color: BadgeColor
): { ok: true; profileId: string } | { ok: false; error: string } {
  const trimmed = name.trim();
  if (!trimmed) return { ok: false, error: "Profile name is required." };
  if (
    clientState.profiles.some(
      (p) => p.name.toLowerCase() === trimmed.toLowerCase()
    )
  ) {
    return { ok: false, error: `Profile "${trimmed}" already exists.` };
  }

  const id = createId("profile");
  const now = new Date().toISOString();
  const currency =
    clientState.dataByProfile[clientState.activeProfileId]?.preferences
      .currency ?? "USD";

  const nextProfile: ProfileMeta = {
    id,
    name: trimmed,
    kind,
    color,
    createdAt: now,
  };

  void persistState({
    activeProfileId: id,
    profiles: [...clientState.profiles, nextProfile],
    dataByProfile: {
      ...clientState.dataByProfile,
      [id]: createEmptyProfileData(currency, 2000),
    },
  });

  return { ok: true, profileId: id };
}

export function renameProfile(
  profileId: string,
  newName: string
): { ok: true } | { ok: false; error: string } {
  const trimmed = newName.trim();
  if (!trimmed) return { ok: false, error: "Profile name is required." };
  if (
    clientState.profiles.some(
      (p) =>
        p.id !== profileId && p.name.toLowerCase() === trimmed.toLowerCase()
    )
  ) {
    return { ok: false, error: `Profile "${trimmed}" already exists.` };
  }

  void persistState({
    ...clientState,
    profiles: clientState.profiles.map((p) =>
      p.id === profileId ? { ...p, name: trimmed } : p
    ),
  });
  return { ok: true };
}

export function deleteProfile(profileId: string): void {
  if (clientState.profiles.length <= 1) return;
  const remainingProfiles = clientState.profiles.filter(
    (p) => p.id !== profileId
  );
  const nextDataByProfile = { ...clientState.dataByProfile };
  delete nextDataByProfile[profileId];

  const nextActiveId =
    clientState.activeProfileId === profileId
      ? remainingProfiles[0].id
      : clientState.activeProfileId;

  void persistState({
    activeProfileId: nextActiveId,
    profiles: remainingProfiles,
    dataByProfile: nextDataByProfile,
  });
}

// --------------------------------------------------------------------------
// Account Actions
// --------------------------------------------------------------------------
export function addAccount(input: AccountInput): Account {
  const now = new Date().toISOString();
  const account: Account = {
    id: createId("acc"),
    name: input.name.trim(),
    kind: input.kind,
    initialBalance: Math.round(input.initialBalance * 100) / 100,
    currency: input.currency,
    color: input.color,
    icon: input.icon,
    institution: input.institution?.trim() || undefined,
    includeInNetWorth: input.includeInNetWorth,
    createdAt: now,
    updatedAt: now,
  };

  updateActiveProfileData((data) => ({
    ...data,
    accounts: [...data.accounts, account],
    preferences: {
      ...data.preferences,
      defaultAccountId: data.preferences.defaultAccountId || account.id,
    },
  }));
  return account;
}

export function updateAccount(id: string, input: AccountInput): void {
  const now = new Date().toISOString();
  updateActiveProfileData((data) => ({
    ...data,
    accounts: data.accounts.map((acc) =>
      acc.id === id
        ? {
            ...acc,
            name: input.name.trim(),
            kind: input.kind,
            initialBalance: Math.round(input.initialBalance * 100) / 100,
            currency: input.currency,
            color: input.color,
            icon: input.icon,
            institution: input.institution?.trim() || undefined,
            includeInNetWorth: input.includeInNetWorth,
            updatedAt: now,
          }
        : acc
    ),
  }));
}

export function deleteAccount(id: string): void {
  updateActiveProfileData((data) => {
    if (data.accounts.length <= 1) return data;
    const remaining = data.accounts.filter((acc) => acc.id !== id);
    const fallbackAccountId = remaining[0].id;
    return {
      ...data,
      accounts: remaining,
      transactions: data.transactions.map((tx) => ({
        ...tx,
        accountId: tx.accountId === id ? fallbackAccountId : tx.accountId,
        toAccountId:
          tx.toAccountId === id ? fallbackAccountId : tx.toAccountId,
      })),
      preferences: {
        ...data.preferences,
        defaultAccountId:
          data.preferences.defaultAccountId === id
            ? fallbackAccountId
            : data.preferences.defaultAccountId,
      },
    };
  });
}

// --------------------------------------------------------------------------
// Asset Actions
// --------------------------------------------------------------------------
export function addAsset(input: AssetInput): Asset {
  const now = new Date().toISOString();
  const asset: Asset = {
    id: createId("asset"),
    name: input.name.trim(),
    kind: input.kind,
    valuation: Math.round(input.valuation * 100) / 100,
    color: input.color,
    icon: input.icon,
    notes: input.notes?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };
  updateActiveProfileData((data) => ({
    ...data,
    assets: [...data.assets, asset],
  }));
  return asset;
}

export function updateAsset(id: string, input: AssetInput): void {
  const now = new Date().toISOString();
  updateActiveProfileData((data) => ({
    ...data,
    assets: data.assets.map((asset) =>
      asset.id === id
        ? {
            ...asset,
            name: input.name.trim(),
            kind: input.kind,
            valuation: Math.round(input.valuation * 100) / 100,
            color: input.color,
            icon: input.icon,
            notes: input.notes?.trim() || undefined,
            updatedAt: now,
          }
        : asset
    ),
  }));
}

export function deleteAsset(id: string): void {
  updateActiveProfileData((data) => ({
    ...data,
    assets: data.assets.filter((asset) => asset.id !== id),
  }));
}

// --------------------------------------------------------------------------
// Transaction & Template Actions
// --------------------------------------------------------------------------
export function addTransaction(input: TransactionInput): Transaction {
  const now = new Date().toISOString();
  const tx: Transaction = {
    id: createId("tx"),
    type: input.type,
    title: input.title.trim(),
    amount: Math.round(input.amount * 100) / 100,
    date: input.date,
    accountId: input.accountId,
    toAccountId: input.type === "transfer" ? input.toAccountId : undefined,
    categoryId: input.categoryId,
    subCategoryId: input.subCategoryId,
    labelIds: input.labelIds ?? [],
    personId: input.personId,
    placeId: input.placeId,
    goalId: input.goalId,
    loanId: input.loanId,
    paymentMethod: input.paymentMethod,
    notes: input.notes?.trim() || undefined,
    receiptImageDataUrl: input.receiptImageDataUrl,
    receiptFileName: input.receiptFileName,
    createdAt: now,
    updatedAt: now,
  };

  updateActiveProfileData((data) => ({
    ...data,
    transactions: [tx, ...data.transactions],
  }));

  return tx;
}

export function updateTransaction(id: string, input: TransactionInput): void {
  const now = new Date().toISOString();
  updateActiveProfileData((data) => ({
    ...data,
    transactions: data.transactions.map((tx) =>
      tx.id === id
        ? {
            ...tx,
            type: input.type,
            title: input.title.trim(),
            amount: Math.round(input.amount * 100) / 100,
            date: input.date,
            accountId: input.accountId,
            toAccountId: input.type === "transfer" ? input.toAccountId : undefined,
            categoryId: input.categoryId,
            subCategoryId: input.subCategoryId,
            labelIds: input.labelIds ?? tx.labelIds,
            personId: input.personId,
            placeId: input.placeId,
            goalId: input.goalId,
            loanId: input.loanId,
            paymentMethod: input.paymentMethod,
            notes: input.notes?.trim() || undefined,
            receiptImageDataUrl: input.receiptImageDataUrl,
            receiptFileName: input.receiptFileName,
            updatedAt: now,
          }
        : tx
    ),
  }));
}

export function deleteTransaction(id: string): void {
  updateActiveProfileData((data) => ({
    ...data,
    transactions: data.transactions.filter((tx) => tx.id !== id),
  }));
}

export function addTemplate(
  template: Omit<TransactionTemplate, "id" | "createdAt">
): TransactionTemplate {
  const created: TransactionTemplate = {
    ...template,
    id: createId("tpl"),
    createdAt: new Date().toISOString(),
  };
  updateActiveProfileData((data) => ({
    ...data,
    templates: [created, ...data.templates],
  }));
  return created;
}

export function deleteTemplate(id: string): void {
  updateActiveProfileData((data) => ({
    ...data,
    templates: data.templates.filter((tpl) => tpl.id !== id),
  }));
}

// --------------------------------------------------------------------------
// Preferences & Data Management Actions
// --------------------------------------------------------------------------
export function updateProfilePreferences(
  patch: Partial<ProfilePreferences>
): void {
  updateActiveProfileData((data) => ({
    ...data,
    preferences: {
      ...data.preferences,
      ...patch,
      dashboardWidgets: {
        ...data.preferences.dashboardWidgets,
        ...(patch.dashboardWidgets ?? {}),
      },
    },
  }));
}

export function togglePrivacyMode(): void {
  updateActiveProfileData((data) => ({
    ...data,
    preferences: {
      ...data.preferences,
      privacyMode: !data.preferences.privacyMode,
    },
  }));
}

// --------------------------------------------------------------------------
// Phase 2: Categories & Sub-categories, Labels, People, Places, Budgets, Goals
// --------------------------------------------------------------------------
const BAR_COLOR_MAP: Record<BadgeColor, string> = Object.fromEntries(
  COLOR_OPTIONS.map((opt) => [opt.color, opt.barColorVar])
) as Record<BadgeColor, string>;

export function addCategory(input: {
  label: string;
  kind: "expense" | "income";
  badgeColor: BadgeColor;
  icon: FinanceIconName;
}): { ok: true; category: FinanceCategory } | { ok: false; error: string } {
  const trimmed = input.label.trim();
  if (!trimmed) return { ok: false, error: "Category name is required." };

  const current =
    clientState.dataByProfile[clientState.activeProfileId]?.categories ?? [];
  if (
    current.some(
      (c) =>
        c.kind === input.kind &&
        c.label.toLowerCase() === trimmed.toLowerCase()
    )
  ) {
    return {
      ok: false,
      error: `Category "${trimmed}" already exists for ${input.kind}.`,
    };
  }

  const category: FinanceCategory = {
    id: createId("cat"),
    label: trimmed,
    kind: input.kind,
    badgeColor: input.badgeColor,
    barColorVar:
      BAR_COLOR_MAP[input.badgeColor] ?? "var(--palette-brand-500)",
    icon: input.icon,
    subCategories: [],
    isCustom: true,
  };

  updateActiveProfileData((data) => ({
    ...data,
    categories: [...data.categories, category],
  }));

  return { ok: true, category };
}

export function updateCategoryItem(
  categoryId: string,
  updates: {
    label?: string;
    badgeColor?: BadgeColor;
    icon?: FinanceIconName;
  }
): { ok: true } | { ok: false; error: string } {
  const current =
    clientState.dataByProfile[clientState.activeProfileId]?.categories ?? [];
  const target = current.find((c) => c.id === categoryId);
  if (!target) return { ok: false, error: "Category not found." };

  const nextLabel =
    updates.label !== undefined ? updates.label.trim() : target.label;
  if (!nextLabel) return { ok: false, error: "Category name is required." };

  if (
    current.some(
      (c) =>
        c.id !== categoryId &&
        c.kind === target.kind &&
        c.label.toLowerCase() === nextLabel.toLowerCase()
    )
  ) {
    return { ok: false, error: `Category "${nextLabel}" already exists.` };
  }

  const nextColor = updates.badgeColor ?? target.badgeColor;
  updateActiveProfileData((data) => ({
    ...data,
    categories: data.categories.map((c) =>
      c.id === categoryId
        ? {
            ...c,
            label: nextLabel,
            badgeColor: nextColor,
            barColorVar: BAR_COLOR_MAP[nextColor] ?? c.barColorVar,
            icon: updates.icon ?? c.icon,
          }
        : c
    ),
  }));
  return { ok: true };
}

export function deleteCategoryItem(categoryId: string): void {
  if (categoryId === "other" || categoryId === "other-income") return;

  updateActiveProfileData((data) => {
    const target = data.categories.find((c) => c.id === categoryId);
    const fallbackId =
      target?.kind === "income" ? "other-income" : "other";

    return {
      ...data,
      categories: data.categories.filter((c) => c.id !== categoryId),
      transactions: data.transactions.map((tx) =>
        tx.categoryId === categoryId
          ? { ...tx, categoryId: fallbackId, subCategoryId: undefined }
          : tx
      ),
      budgets: data.budgets.map((b) => ({
        ...b,
        categoryIds: b.categoryIds.filter((id) => id !== categoryId),
      })),
    };
  });
}

export function addSubCategoryItem(
  categoryId: string,
  name: string
): { ok: true } | { ok: false; error: string } {
  const trimmed = name.trim();
  if (!trimmed) return { ok: false, error: "Sub-category name is required." };

  const current =
    clientState.dataByProfile[clientState.activeProfileId]?.categories ?? [];
  const cat = current.find((c) => c.id === categoryId);
  if (!cat) return { ok: false, error: "Parent category not found." };
  if (
    cat.subCategories.some(
      (s) => s.name.toLowerCase() === trimmed.toLowerCase()
    )
  ) {
    return { ok: false, error: `Sub-category "${trimmed}" already exists.` };
  }

  updateActiveProfileData((data) => ({
    ...data,
    categories: data.categories.map((c) =>
      c.id === categoryId
        ? {
            ...c,
            subCategories: [
              ...c.subCategories,
              { id: createId("sub"), name: trimmed },
            ],
          }
        : c
    ),
  }));
  return { ok: true };
}

export function deleteSubCategoryItem(
  categoryId: string,
  subCategoryId: string
): void {
  updateActiveProfileData((data) => ({
    ...data,
    categories: data.categories.map((c) =>
      c.id === categoryId
        ? {
            ...c,
            subCategories: c.subCategories.filter(
              (s) => s.id !== subCategoryId
            ),
          }
        : c
    ),
    transactions: data.transactions.map((tx) =>
      tx.subCategoryId === subCategoryId
        ? { ...tx, subCategoryId: undefined }
        : tx
    ),
  }));
}

export function addLabelTag(
  name: string,
  color: BadgeColor
): { ok: true; label: LabelTag } | { ok: false; error: string } {
  const trimmed = name.trim();
  if (!trimmed) return { ok: false, error: "Label name is required." };

  const current =
    clientState.dataByProfile[clientState.activeProfileId]?.labels ?? [];
  if (current.some((l) => l.name.toLowerCase() === trimmed.toLowerCase())) {
    return { ok: false, error: `Label "${trimmed}" already exists.` };
  }

  const label: LabelTag = {
    id: createId("lbl"),
    name: trimmed,
    color,
  };
  updateActiveProfileData((data) => ({
    ...data,
    labels: [...data.labels, label],
  }));
  return { ok: true, label };
}

export function deleteLabelTag(labelId: string): void {
  updateActiveProfileData((data) => ({
    ...data,
    labels: data.labels.filter((l) => l.id !== labelId),
    transactions: data.transactions.map((tx) => ({
      ...tx,
      labelIds: (tx.labelIds ?? []).filter((id) => id !== labelId),
    })),
  }));
}

export function addPersonEntity(input: {
  name: string;
  email?: string;
  notes?: string;
}): { ok: true; person: PersonEntity } | { ok: false; error: string } {
  const trimmed = input.name.trim();
  if (!trimmed) return { ok: false, error: "Person name is required." };

  const person: PersonEntity = {
    id: createId("person"),
    name: trimmed,
    email: input.email?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
  };
  updateActiveProfileData((data) => ({
    ...data,
    people: [...data.people, person],
  }));
  return { ok: true, person };
}

export function updatePersonEntity(
  id: string,
  input: { name: string; email?: string; notes?: string }
): void {
  if (!input.name.trim()) return;
  updateActiveProfileData((data) => ({
    ...data,
    people: data.people.map((p) =>
      p.id === id
        ? {
            ...p,
            name: input.name.trim(),
            email: input.email?.trim() || undefined,
            notes: input.notes?.trim() || undefined,
          }
        : p
    ),
  }));
}

export function deletePersonEntity(id: string): void {
  updateActiveProfileData((data) => ({
    ...data,
    people: data.people.filter((p) => p.id !== id),
    transactions: data.transactions.map((tx) =>
      tx.personId === id ? { ...tx, personId: undefined } : tx
    ),
  }));
}

export function addPlaceEntity(input: {
  name: string;
  address?: string;
}): { ok: true; place: PlaceEntity } | { ok: false; error: string } {
  const trimmed = input.name.trim();
  if (!trimmed) return { ok: false, error: "Place name is required." };

  const place: PlaceEntity = {
    id: createId("place"),
    name: trimmed,
    address: input.address?.trim() || undefined,
  };
  updateActiveProfileData((data) => ({
    ...data,
    places: [...data.places, place],
  }));
  return { ok: true, place };
}

export function updatePlaceEntity(
  id: string,
  input: { name: string; address?: string }
): void {
  if (!input.name.trim()) return;
  updateActiveProfileData((data) => ({
    ...data,
    places: data.places.map((p) =>
      p.id === id
        ? {
            ...p,
            name: input.name.trim(),
            address: input.address?.trim() || undefined,
          }
        : p
    ),
  }));
}

export function deletePlaceEntity(id: string): void {
  updateActiveProfileData((data) => ({
    ...data,
    places: data.places.filter((p) => p.id !== id),
    transactions: data.transactions.map((tx) =>
      tx.placeId === id ? { ...tx, placeId: undefined } : tx
    ),
  }));
}

export function addBudgetItem(input: {
  name: string;
  amount: number;
  period: BudgetPeriod;
  categoryIds: string[];
  rolloverEnabled: boolean;
  startDate?: string;
  endDate?: string;
}): BudgetItem {
  const budget: BudgetItem = {
    id: createId("budget"),
    name: input.name.trim(),
    amount: Math.round(input.amount * 100) / 100,
    period: input.period,
    categoryIds: input.categoryIds,
    rolloverEnabled: input.rolloverEnabled,
    startDate: input.period === "custom" ? input.startDate : undefined,
    endDate: input.period === "custom" ? input.endDate : undefined,
    createdAt: new Date().toISOString(),
  };
  updateActiveProfileData((data) => ({
    ...data,
    budgets: [...data.budgets, budget],
  }));
  return budget;
}

export function updateBudgetItem(
  id: string,
  input: {
    name: string;
    amount: number;
    period: BudgetPeriod;
    categoryIds: string[];
    rolloverEnabled: boolean;
    startDate?: string;
    endDate?: string;
  }
): void {
  updateActiveProfileData((data) => ({
    ...data,
    budgets: data.budgets.map((b) =>
      b.id === id
        ? {
            ...b,
            name: input.name.trim(),
            amount: Math.round(input.amount * 100) / 100,
            period: input.period,
            categoryIds: input.categoryIds,
            rolloverEnabled: input.rolloverEnabled,
            startDate: input.period === "custom" ? input.startDate : undefined,
            endDate: input.period === "custom" ? input.endDate : undefined,
          }
        : b
    ),
  }));
}

export function deleteBudgetItem(id: string): void {
  updateActiveProfileData((data) => ({
    ...data,
    budgets: data.budgets.filter((b) => b.id !== id),
  }));
}

export function addSavingsGoal(input: {
  name: string;
  targetAmount: number;
  savedAmount: number;
  deadline?: string;
  color: BadgeColor;
  icon: FinanceIconName;
}): SavingsGoal {
  const goal: SavingsGoal = {
    id: createId("goal"),
    name: input.name.trim(),
    targetAmount: Math.round(input.targetAmount * 100) / 100,
    savedAmount: Math.max(0, Math.round(input.savedAmount * 100) / 100),
    deadline: input.deadline || undefined,
    color: input.color,
    icon: input.icon,
    createdAt: new Date().toISOString(),
  };
  updateActiveProfileData((data) => ({
    ...data,
    goals: [...data.goals, goal],
  }));
  return goal;
}

export function updateSavingsGoal(
  id: string,
  input: {
    name: string;
    targetAmount: number;
    savedAmount: number;
    deadline?: string;
    color: BadgeColor;
    icon: FinanceIconName;
  }
): void {
  updateActiveProfileData((data) => ({
    ...data,
    goals: data.goals.map((g) =>
      g.id === id
        ? {
            ...g,
            name: input.name.trim(),
            targetAmount: Math.round(input.targetAmount * 100) / 100,
            savedAmount: Math.max(0, Math.round(input.savedAmount * 100) / 100),
            deadline: input.deadline || undefined,
            color: input.color,
            icon: input.icon,
          }
        : g
    ),
  }));
}

export function deleteSavingsGoal(id: string): void {
  updateActiveProfileData((data) => ({
    ...data,
    goals: data.goals.filter((g) => g.id !== id),
    transactions: data.transactions.map((tx) =>
      tx.goalId === id ? { ...tx, goalId: undefined } : tx
    ),
  }));
}

export function logGoalContribution(
  goalId: string,
  amount: number,
  options?: { recordAccountTransaction?: boolean; accountId?: string; date?: string; note?: string }
): void {
  if (!Number.isFinite(amount) || amount <= 0) return;
  const rounded = Math.round(amount * 100) / 100;
  const now = new Date().toISOString();

  updateActiveProfileData((data) => {
    const goal = data.goals.find((g) => g.id === goalId);
    if (!goal) return data;

    const nextGoals = data.goals.map((g) =>
      g.id === goalId
        ? { ...g, savedAmount: Math.round((g.savedAmount + rounded) * 100) / 100 }
        : g
    );

    let nextTransactions = data.transactions;
    if (options?.recordAccountTransaction && options.accountId) {
      const tx: Transaction = {
        id: createId("tx"),
        type: "expense",
        title: `Goal Contribution: ${goal.name}`,
        amount: rounded,
        date: options.date || getTodayIsoDate(),
        accountId: options.accountId,
        categoryId: "other",
        labelIds: [],
        goalId,
        notes: options.note?.trim() || "Savings goal contribution",
        createdAt: now,
        updatedAt: now,
      };
      nextTransactions = [tx, ...data.transactions];
    }

    return {
      ...data,
      goals: nextGoals,
      transactions: nextTransactions,
    };
  });
}

// --------------------------------------------------------------------------
// Phase 3: Subscriptions, Loans & Repayments, and Bill Splitter
// --------------------------------------------------------------------------
export function addSubscriptionItem(input: {
  name: string;
  amount: number;
  frequency: RecurrenceFrequency;
  nextDueDate: string;
  accountId: string;
  categoryId: string;
  active: boolean;
  notes?: string;
}): SubscriptionItem {
  const item: SubscriptionItem = {
    id: createId("sub"),
    name: input.name.trim(),
    amount: Math.round(input.amount * 100) / 100,
    frequency: input.frequency,
    nextDueDate: input.nextDueDate,
    accountId: input.accountId,
    categoryId: input.categoryId,
    active: input.active,
    notes: input.notes?.trim() || undefined,
  };
  updateActiveProfileData((data) => ({
    ...data,
    subscriptions: [...data.subscriptions, item],
  }));
  return item;
}

export function updateSubscriptionItem(
  id: string,
  input: Omit<SubscriptionItem, "id">
): void {
  updateActiveProfileData((data) => ({
    ...data,
    subscriptions: data.subscriptions.map((sub) =>
      sub.id === id
        ? {
            ...sub,
            name: input.name.trim(),
            amount: Math.round(input.amount * 100) / 100,
            frequency: input.frequency,
            nextDueDate: input.nextDueDate,
            accountId: input.accountId,
            categoryId: input.categoryId,
            active: input.active,
            notes: input.notes?.trim() || undefined,
          }
        : sub
    ),
  }));
}

export function deleteSubscriptionItem(id: string): void {
  updateActiveProfileData((data) => ({
    ...data,
    subscriptions: data.subscriptions.filter((sub) => sub.id !== id),
  }));
}

export function recordSubscriptionPayment(
  subscriptionId: string,
  paymentDate?: string
): void {
  const now = new Date().toISOString();
  updateActiveProfileData((data) => {
    const target = data.subscriptions.find((s) => s.id === subscriptionId);
    if (!target) return data;

    const tx: Transaction = {
      id: createId("tx"),
      type: "expense",
      title: target.name,
      amount: target.amount,
      date: paymentDate || target.nextDueDate,
      accountId: target.accountId,
      categoryId: target.categoryId,
      labelIds: [],
      notes: target.notes || `Recurring (${target.frequency})`,
      createdAt: now,
      updatedAt: now,
    };

    const nextDue = advanceRecurrenceDate(target.nextDueDate, target.frequency);

    return {
      ...data,
      transactions: [tx, ...data.transactions],
      subscriptions: data.subscriptions.map((s) =>
        s.id === subscriptionId ? { ...s, nextDueDate: nextDue } : s
      ),
    };
  });
}

export function addLoanItem(input: {
  title: string;
  direction: LoanDirection;
  counterparty: string;
  principal: number;
  dueDate?: string;
  notes?: string;
}): LoanItem {
  const item: LoanItem = {
    id: createId("loan"),
    title: input.title.trim(),
    direction: input.direction,
    counterparty: input.counterparty.trim(),
    principal: Math.round(input.principal * 100) / 100,
    dueDate: input.dueDate || undefined,
    settled: false,
    repayments: [],
    notes: input.notes?.trim() || undefined,
  };
  updateActiveProfileData((data) => ({
    ...data,
    loans: [item, ...data.loans],
  }));
  return item;
}

export function updateLoanItem(
  id: string,
  input: {
    title: string;
    direction: LoanDirection;
    counterparty: string;
    principal: number;
    dueDate?: string;
    notes?: string;
  }
): void {
  updateActiveProfileData((data) => ({
    ...data,
    loans: data.loans.map((loan) =>
      loan.id === id
        ? {
            ...loan,
            title: input.title.trim(),
            direction: input.direction,
            counterparty: input.counterparty.trim(),
            principal: Math.round(input.principal * 100) / 100,
            dueDate: input.dueDate || undefined,
            notes: input.notes?.trim() || undefined,
          }
        : loan
    ),
  }));
}

export function deleteLoanItem(id: string): void {
  updateActiveProfileData((data) => ({
    ...data,
    loans: data.loans.filter((loan) => loan.id !== id),
    transactions: data.transactions.map((tx) =>
      tx.loanId === id ? { ...tx, loanId: undefined } : tx
    ),
  }));
}

export function toggleLoanSettled(id: string): void {
  updateActiveProfileData((data) => ({
    ...data,
    loans: data.loans.map((loan) =>
      loan.id === id ? { ...loan, settled: !loan.settled } : loan
    ),
  }));
}

export function logLoanRepayment(
  loanId: string,
  input: {
    amount: number;
    date: string;
    note?: string;
    recordAccountTransaction?: boolean;
    accountId?: string;
  }
): void {
  if (!Number.isFinite(input.amount) || input.amount <= 0) return;
  const rounded = Math.round(input.amount * 100) / 100;
  const now = new Date().toISOString();

  updateActiveProfileData((data) => {
    const target = data.loans.find((l) => l.id === loanId);
    if (!target) return data;

    const repayment = {
      id: createId("rep"),
      amount: rounded,
      date: input.date,
      note: input.note?.trim() || undefined,
    };

    const nextRepayments = [...target.repayments, repayment];
    const totalRepaid = nextRepayments.reduce((sum, r) => sum + r.amount, 0);
    const isNowSettled = totalRepaid >= target.principal;

    let nextTransactions = data.transactions;
    if (input.recordAccountTransaction && input.accountId) {
      const isIncome = target.direction === "lent";
      const tx: Transaction = {
        id: createId("tx"),
        type: isIncome ? "income" : "expense",
        title: isIncome
          ? `Loan Repayment from ${target.counterparty}`
          : `Loan Payment to ${target.counterparty}`,
        amount: rounded,
        date: input.date,
        accountId: input.accountId,
        categoryId: isIncome ? "other-income" : "other",
        labelIds: [],
        loanId,
        notes: input.note?.trim() || target.title,
        createdAt: now,
        updatedAt: now,
      };
      nextTransactions = [tx, ...data.transactions];
    }

    return {
      ...data,
      loans: data.loans.map((l) =>
        l.id === loanId
          ? { ...l, repayments: nextRepayments, settled: isNowSettled || l.settled }
          : l
      ),
      transactions: nextTransactions,
    };
  });
}

export function addSplitBillItem(input: {
  title: string;
  totalAmount: number;
  paidBy: string;
  mode: SplitMode;
  date: string;
  participants: SplitParticipant[];
}): SplitBill {
  const bill: SplitBill = {
    id: createId("split"),
    title: input.title.trim(),
    totalAmount: Math.round(input.totalAmount * 100) / 100,
    paidBy: input.paidBy.trim(),
    mode: input.mode,
    date: input.date,
    participants: input.participants,
  };
  updateActiveProfileData((data) => ({
    ...data,
    splitBills: [bill, ...data.splitBills],
  }));
  return bill;
}

export function deleteSplitBillItem(id: string): void {
  updateActiveProfileData((data) => ({
    ...data,
    splitBills: data.splitBills.filter((b) => b.id !== id),
  }));
}

export function toggleSplitShareSettled(
  billId: string,
  participantId: string
): void {
  updateActiveProfileData((data) => ({
    ...data,
    splitBills: data.splitBills.map((bill) =>
      bill.id === billId
        ? {
            ...bill,
            participants: bill.participants.map((p) =>
              p.id === participantId ? { ...p, settled: !p.settled } : p
            ),
          }
        : bill
    ),
  }));
}

export function markSplitBillAllSettled(billId: string): void {
  updateActiveProfileData((data) => ({
    ...data,
    splitBills: data.splitBills.map((bill) =>
      bill.id === billId
        ? {
            ...bill,
            participants: bill.participants.map((p) => ({
              ...p,
              settled: true,
            })),
          }
        : bill
    ),
  }));
}

// --------------------------------------------------------------------------
// Phase 4: Bulk CSV Import & PIN Lock
// --------------------------------------------------------------------------
export function importTransactionsBatch(inputs: TransactionInput[]): number {
  if (inputs.length === 0) return 0;
  const now = new Date().toISOString();
  const created: Transaction[] = inputs.map((input, idx) => ({
    id: createId(`csv-${idx}`),
    type: input.type,
    title: input.title.trim(),
    amount: Math.round(input.amount * 100) / 100,
    date: input.date,
    accountId: input.accountId,
    toAccountId: input.type === "transfer" ? input.toAccountId : undefined,
    categoryId: input.categoryId,
    labelIds: input.labelIds ?? [],
    notes: input.notes?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  }));

  updateActiveProfileData((data) => ({
    ...data,
    transactions: [...created, ...data.transactions],
  }));
  return created.length;
}

export function setProfilePinHash(pinCodeHash: string | undefined): void {
  updateProfilePreferences({ pinCodeHash });
}

function offsetIsoDate(daysAgo: number): string {
  const base = new Date();
  base.setDate(base.getDate() - daysAgo);
  const year = base.getFullYear();
  const month = String(base.getMonth() + 1).padStart(2, "0");
  const day = String(base.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function loadSampleProfileData(): void {
  const today = getTodayIsoDate();
  const now = new Date().toISOString();

  updateActiveProfileData((data) => {
    const primaryAcc = data.accounts[0]?.id ?? "acc-checking";
    const cashAcc = data.accounts[1]?.id ?? primaryAcc;
    const hasCredit = data.accounts.some((a) => a.kind === "credit-card");
    const creditAccId = hasCredit
      ? data.accounts.find((a) => a.kind === "credit-card")!.id
      : createId("acc");

    const nextAccounts = hasCredit
      ? data.accounts
      : [
          ...data.accounts.map((a) =>
            a.id === primaryAcc && a.initialBalance === 0
              ? { ...a, initialBalance: 3250 }
              : a
          ),
          {
            id: creditAccId,
            name: "Rewards Credit Card",
            kind: "credit-card" as const,
            initialBalance: 0,
            currency: data.preferences.currency,
            color: ACCOUNT_KIND_META["credit-card"].defaultColor,
            icon: ACCOUNT_KIND_META["credit-card"].defaultIcon,
            includeInNetWorth: true,
            createdAt: now,
            updatedAt: now,
          },
        ];

    const sampleAssets: Asset[] =
      data.assets.length > 0
        ? data.assets
        : [
            {
              id: createId("asset"),
              name: "Index Fund Portfolio",
              kind: "mutual-funds",
              valuation: 12400,
              color: ASSET_KIND_META["mutual-funds"].defaultColor,
              icon: ASSET_KIND_META["mutual-funds"].defaultIcon,
              notes: "S&P 500 & Total Market",
              createdAt: now,
              updatedAt: now,
            },
            {
              id: createId("asset"),
              name: "Gold Reserve",
              kind: "gold",
              valuation: 2800,
              color: ASSET_KIND_META.gold.defaultColor,
              icon: ASSET_KIND_META.gold.defaultIcon,
              createdAt: now,
              updatedAt: now,
            },
          ];

    const sampleTransactions: Transaction[] = [
      {
        id: createId("tx"),
        type: "income",
        title: "Monthly Salary Deposit",
        amount: 4200,
        date: offsetIsoDate(6),
        accountId: primaryAcc,
        categoryId: "salary",
        labelIds: [],
        notes: "Direct deposit",
        createdAt: now,
        updatedAt: now,
      },
      {
        id: createId("tx"),
        type: "expense",
        title: "Whole Foods Market",
        amount: 92.4,
        date: today,
        accountId: creditAccId,
        categoryId: "food",
        subCategoryId: "groceries",
        labelIds: ["lbl-essential"],
        notes: "Weekly groceries",
        createdAt: now,
        updatedAt: now,
      },
      {
        id: createId("tx"),
        type: "expense",
        title: "City Transit & Fuel",
        amount: 48.5,
        date: offsetIsoDate(1),
        accountId: primaryAcc,
        categoryId: "transport",
        subCategoryId: "transit",
        labelIds: [],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: createId("tx"),
        type: "transfer",
        title: "ATM Cash Withdrawal",
        amount: 150,
        date: offsetIsoDate(2),
        accountId: primaryAcc,
        toAccountId: cashAcc,
        categoryId: "other",
        labelIds: [],
        notes: "Monthly pocket cash",
        createdAt: now,
        updatedAt: now,
      },
      {
        id: createId("tx"),
        type: "expense",
        title: "Apartment Rent & Utilities",
        amount: 1280,
        date: offsetIsoDate(4),
        accountId: primaryAcc,
        categoryId: "housing",
        subCategoryId: "rent",
        labelIds: ["lbl-essential"],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: createId("tx"),
        type: "expense",
        title: "Coffee & Pastries",
        amount: 12.75,
        date: offsetIsoDate(2),
        accountId: cashAcc,
        categoryId: "food",
        subCategoryId: "coffee",
        labelIds: [],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: createId("tx"),
        type: "income",
        title: "UI Consulting Sprint",
        amount: 650,
        date: offsetIsoDate(3),
        accountId: primaryAcc,
        categoryId: "freelance",
        labelIds: ["lbl-tax"],
        createdAt: now,
        updatedAt: now,
      },
    ];

    const sampleTemplates: TransactionTemplate[] =
      data.templates.length > 0
        ? data.templates
        : [
            {
              id: createId("tpl"),
              name: "Morning Coffee",
              type: "expense",
              title: "Morning Coffee",
              amount: 5.5,
              accountId: cashAcc,
              categoryId: "food",
              createdAt: now,
            },
            {
              id: createId("tpl"),
              name: "Monthly Rent",
              type: "expense",
              title: "Apartment Rent",
              amount: 1280,
              accountId: primaryAcc,
              categoryId: "housing",
              createdAt: now,
            },
          ];

    const sampleBudgets: BudgetItem[] =
      data.budgets.length > 0
        ? data.budgets
        : [
            {
              id: createId("budget"),
              name: "Food & Dining Monthly",
              amount: 450,
              period: "monthly",
              categoryIds: ["food"],
              rolloverEnabled: true,
              createdAt: now,
            },
            {
              id: createId("budget"),
              name: "Living & Essentials",
              amount: 1600,
              period: "monthly",
              categoryIds: ["housing", "transport", "subscriptions"],
              rolloverEnabled: false,
              createdAt: now,
            },
          ];

    const sampleGoals: SavingsGoal[] =
      data.goals.length > 0
        ? data.goals
        : [
            {
              id: createId("goal"),
              name: "Emergency Fund",
              targetAmount: 10000,
              savedAmount: 3600,
              color: "success",
              icon: "piggy-bank",
              createdAt: now,
            },
            {
              id: createId("goal"),
              name: "Japan Autumn Trip",
              targetAmount: 3500,
              savedAmount: 1150,
              color: "brand",
              icon: "plane",
              createdAt: now,
            },
          ];

    const samplePeople: PersonEntity[] =
      data.people.length > 0
        ? data.people
        : [
            { id: createId("person"), name: "Alex Rivera", notes: "Roommate" },
            { id: createId("person"), name: "Client Studio", notes: "Freelance" },
          ];

    const samplePlaces: PlaceEntity[] =
      data.places.length > 0
        ? data.places
        : [
            { id: createId("place"), name: "Whole Foods Market", address: "Downtown" },
            { id: createId("place"), name: "Blue Bottle Coffee" },
          ];

    const sampleSubscriptions: SubscriptionItem[] =
      data.subscriptions.length > 0
        ? data.subscriptions
        : [
            {
              id: createId("sub"),
              name: "Cloud Storage & Music",
              amount: 19.99,
              frequency: "monthly",
              nextDueDate: offsetIsoDate(-2), // due in 2 days
              accountId: creditAccId,
              categoryId: "subscriptions",
              active: true,
            },
            {
              id: createId("sub"),
              name: "Fiber Internet",
              amount: 65,
              frequency: "monthly",
              nextDueDate: offsetIsoDate(-9), // due in 9 days
              accountId: primaryAcc,
              categoryId: "housing",
              active: true,
            },
            {
              id: createId("sub"),
              name: "Domain & Hosting Renewal",
              amount: 144,
              frequency: "yearly",
              nextDueDate: offsetIsoDate(-18),
              accountId: creditAccId,
              categoryId: "subscriptions",
              active: true,
            },
          ];

    const sampleLoans: LoanItem[] =
      data.loans.length > 0
        ? data.loans
        : [
            {
              id: createId("loan"),
              title: "Concert Tickets Advance",
              direction: "lent",
              counterparty: "Alex Rivera",
              principal: 180,
              dueDate: offsetIsoDate(-10),
              settled: false,
              repayments: [
                {
                  id: createId("rep"),
                  amount: 60,
                  date: offsetIsoDate(3),
                  note: "First transfer",
                },
              ],
            },
            {
              id: createId("loan"),
              title: "Auto Equipment Loan",
              direction: "bank-loan",
              counterparty: "Metro Credit Union",
              principal: 1200,
              dueDate: offsetIsoDate(-45),
              settled: false,
              repayments: [
                {
                  id: createId("rep"),
                  amount: 300,
                  date: offsetIsoDate(15),
                },
              ],
            },
          ];

    const sampleSplitBills: SplitBill[] =
      data.splitBills.length > 0
        ? data.splitBills
        : [
            {
              id: createId("split"),
              title: "Weekend Cabin Dinner",
              totalAmount: 135,
              paidBy: "You",
              mode: "equal",
              date: offsetIsoDate(2),
              participants: [
                { id: "sp-1", name: "You", shareAmount: 45, sharePercent: 33.33, settled: true },
                { id: "sp-2", name: "Alex Rivera", shareAmount: 45, sharePercent: 33.33, settled: false },
                { id: "sp-3", name: "Samira Patel", shareAmount: 45, sharePercent: 33.33, settled: true },
              ],
            },
          ];

    return {
      ...data,
      accounts: nextAccounts,
      assets: sampleAssets,
      transactions: [...sampleTransactions, ...data.transactions],
      templates: sampleTemplates,
      budgets: sampleBudgets,
      goals: sampleGoals,
      people: samplePeople,
      places: samplePlaces,
      subscriptions: sampleSubscriptions,
      loans: sampleLoans,
      splitBills: sampleSplitBills,
    };
  });
}

export function exportAllProfilesBackupJson(): string {
  return JSON.stringify(
    {
      app: "utility-hub/paisa-finance",
      version: 2,
      exportedAt: new Date().toISOString(),
      state: clientState,
    },
    null,
    2
  );
}

export function importAllProfilesBackupJson(
  rawText: string
): { ok: true; profileCount: number } | { ok: false; error: string } {
  try {
    const parsed: unknown = JSON.parse(rawText);
    if (!parsed || typeof parsed !== "object") {
      return { ok: false, error: "Invalid JSON backup file." };
    }
    const rec = parsed as Record<string, unknown>;
    if (!rec.state || typeof rec.state !== "object") {
      return { ok: false, error: "Backup file does not contain valid state." };
    }
    const normalized = normalizeRootState(rec.state);
    void persistState(normalized);
    return { ok: true, profileCount: normalized.profiles.length };
  } catch {
    return { ok: false, error: "Could not parse JSON backup file." };
  }
}

export function resetActiveProfileData(mode: "transactions-only" | "all"): void {
  if (mode === "transactions-only") {
    updateActiveProfileData((data) => ({
      ...data,
      transactions: [],
    }));
    return;
  }

  updateActiveProfileData((data) =>
    createEmptyProfileData(data.preferences.currency, 2000)
  );
}
