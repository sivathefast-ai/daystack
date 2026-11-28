"use client";

import { useSyncExternalStore } from "react";
import { getSupabaseBrowserClient } from "./client";

export type CloudModuleKey = "finance" | "fitness" | "todo" | "notes";
export type SyncState = "local" | "syncing" | "synced" | "error";

export interface SyncStatusSnapshot {
  finance: SyncState;
  fitness: SyncState;
  todo: SyncState;
  notes: SyncState;
  lastError: string | null;
  lastSyncedAt: string | null;
}

const SERVER_SYNC_SNAPSHOT: SyncStatusSnapshot = {
  finance: "local",
  fitness: "local",
  todo: "local",
  notes: "local",
  lastError: null,
  lastSyncedAt: null,
};

let syncSnapshot: SyncStatusSnapshot = SERVER_SYNC_SNAPSHOT;

const syncListeners = new Set<() => void>();

function setSyncSnapshot(patch: Partial<SyncStatusSnapshot>) {
  syncSnapshot = { ...syncSnapshot, ...patch };
  syncListeners.forEach((l) => l());
}

export function setModuleSyncState(
  moduleKey: CloudModuleKey,
  state: SyncState,
  error: string | null = null
) {
  setSyncSnapshot({
    [moduleKey]: state,
    lastError: error,
    lastSyncedAt:
      state === "synced" ? new Date().toISOString() : syncSnapshot.lastSyncedAt,
  });
}

function subscribeSync(cb: () => void): () => void {
  syncListeners.add(cb);
  return () => syncListeners.delete(cb);
}

export function useCloudSyncStatus(): SyncStatusSnapshot {
  return useSyncExternalStore(
    subscribeSync,
    () => syncSnapshot,
    () => SERVER_SYNC_SNAPSHOT
  );
}

export async function fetchModuleStateFromCloud<T>(
  userId: string,
  moduleKey: CloudModuleKey
): Promise<{ exists: boolean; data: T | null; error?: string }> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    return { exists: false, data: null };
  }

  setModuleSyncState(moduleKey, "syncing", null);
  try {
    const { data, error } = await supabase
      .from("user_module_states")
      .select("data")
      .eq("user_id", userId)
      .eq("module", moduleKey)
      .maybeSingle();

    if (error) {
      setModuleSyncState(moduleKey, "error", error.message);
      return { exists: false, data: null, error: error.message };
    }

    setModuleSyncState(moduleKey, "synced", null);
    if (!data) {
      return { exists: false, data: null };
    }
    return { exists: true, data: data.data as T };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Cloud fetch failed";
    setModuleSyncState(moduleKey, "error", msg);
    return { exists: false, data: null, error: msg };
  }
}

export async function pushModuleStateToCloud<T>(
  userId: string,
  moduleKey: CloudModuleKey,
  data: T
): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    return { ok: false, error: "Supabase not configured" };
  }

  setModuleSyncState(moduleKey, "syncing", null);
  try {
    const { error } = await supabase.from("user_module_states").upsert(
      {
        user_id: userId,
        module: moduleKey,
        data,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,module" }
    );

    if (error) {
      setModuleSyncState(moduleKey, "error", error.message);
      return { ok: false, error: error.message };
    }

    setModuleSyncState(moduleKey, "synced", null);
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Cloud save failed";
    setModuleSyncState(moduleKey, "error", msg);
    return { ok: false, error: msg };
  }
}
