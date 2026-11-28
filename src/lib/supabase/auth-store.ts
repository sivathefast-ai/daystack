"use client";

import { useEffect, useSyncExternalStore } from "react";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "./client";

export type AuthStatus = "unconfigured" | "loading" | "signed-out" | "signed-in";

export interface AuthUserSummary {
  id: string;
  email: string;
  displayName: string;
}

export interface AuthSnapshot {
  status: AuthStatus;
  user: AuthUserSummary | null;
}

const SERVER_AUTH_SNAPSHOT: AuthSnapshot = {
  status: isSupabaseConfigured() ? "loading" : "unconfigured",
  user: null,
};

let authSnapshot: AuthSnapshot = SERVER_AUTH_SNAPSHOT;
let authInitStarted = false;
const authListeners = new Set<() => void>();
const userScopeListeners = new Set<(userId: string | null) => void>();

function emitAuthChange(prevUserId: string | null) {
  authListeners.forEach((l) => l());
  const nextUserId = authSnapshot.user?.id ?? null;
  if (prevUserId !== nextUserId) {
    userScopeListeners.forEach((cb) => cb(nextUserId));
  }
}

function toUserSummary(
  user: {
    id: string;
    email?: string | null;
    user_metadata?: Record<string, unknown>;
  } | null
): AuthUserSummary | null {
  if (!user) return null;
  const metaName =
    typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : "";
  const email = user.email ?? "";
  return {
    id: user.id,
    email,
    displayName: metaName.trim() || email.split("@")[0] || "Account",
  };
}

async function ensureUserProfileRow(user: AuthUserSummary) {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return;
  try {
    await supabase.from("user_profiles").upsert(
      {
        id: user.id,
        email: user.email,
        display_name: user.displayName,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );
  } catch {
    // Profile table might not exist yet before schema.sql is executed
  }
}

export function initSupabaseAuth() {
  if (authInitStarted || typeof window === "undefined") return;
  authInitStarted = true;

  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    authSnapshot = { status: "unconfigured", user: null };
    authListeners.forEach((l) => l());
    return;
  }

  void supabase.auth.getUser().then(({ data }) => {
    const prevId = authSnapshot.user?.id ?? null;
    const summary = toUserSummary(data.user ?? null);
    authSnapshot = {
      status: summary ? "signed-in" : "signed-out",
      user: summary,
    };
    emitAuthChange(prevId);
    if (summary) void ensureUserProfileRow(summary);
  });

  supabase.auth.onAuthStateChange((_event, session) => {
    const prevId = authSnapshot.user?.id ?? null;
    const summary = toUserSummary(session?.user ?? null);
    authSnapshot = {
      status: summary ? "signed-in" : "signed-out",
      user: summary,
    };
    emitAuthChange(prevId);
    if (summary) void ensureUserProfileRow(summary);
  });
}

export function getCurrentAuthUserId(): string | null {
  return authSnapshot.user?.id ?? null;
}

export function subscribeAuthUserId(
  cb: (userId: string | null) => void
): () => void {
  userScopeListeners.add(cb);
  return () => userScopeListeners.delete(cb);
}

export function useAuthState(): AuthSnapshot {
  useEffect(() => {
    initSupabaseAuth();
  }, []);

  return useSyncExternalStore(
    (cb) => {
      authListeners.add(cb);
      return () => authListeners.delete(cb);
    },
    () => authSnapshot,
    () => SERVER_AUTH_SNAPSHOT
  );
}

export async function signInWithEmailPassword(
  email: string,
  password: string
): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    return { ok: false, error: "Supabase env vars are not configured." };
  }
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function signUpWithEmailPassword(
  email: string,
  password: string,
  displayName: string
): Promise<{ ok: boolean; needsConfirmation?: boolean; error?: string }> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    return { ok: false, error: "Supabase env vars are not configured." };
  }
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: { display_name: displayName.trim() || undefined },
      emailRedirectTo:
        typeof window !== "undefined"
          ? `${window.location.origin}/auth/callback`
          : undefined,
    },
  });
  if (error) return { ok: false, error: error.message };
  const needsConfirmation = Boolean(data.user && !data.session);
  return { ok: true, needsConfirmation };
}

export async function signInWithGoogleOAuth(): Promise<{
  ok: boolean;
  error?: string;
}> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    return { ok: false, error: "Supabase env vars are not configured." };
  }
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo:
        typeof window !== "undefined"
          ? `${window.location.origin}/auth/callback`
          : undefined,
    },
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function signOutAccount(): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return;
  await supabase.auth.signOut();
}
