"use client";

import { useEffect, useSyncExternalStore } from "react";
import { getTodayIsoDate } from "@/lib/format";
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
import {
  buildSampleHobbySessions,
  buildStarterTasks,
  SEED_HOBBIES,
  SEED_PROJECTS,
} from "../data/seed";
import {
  DEFAULT_TODO_HOBBY_PREFERENCES,
  type FocusSessionRecord,
  type HobbyProfile,
  type HobbyProjectMilestone,
  type HobbySessionLog,
  type TaskProject,
  type TaskStatus,
  type TodoHobbyPreferences,
  type TodoHobbyStoreData,
  type TodoTask,
} from "../types/tracker";
import { computeNextRecurrenceDate } from "../utils/tracker";
import { todoIdbGet, todoIdbSet } from "./idb";

const BASE_IDB_KEY = "todo-hobby-root-v1";
const BASE_LS_KEY = "utility-hub:todo-hobby-root-v1";

export function createTodoId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function getScopedKeys(userId: string | null) {
  if (!userId) return { idbKey: BASE_IDB_KEY, lsKey: BASE_LS_KEY };
  return {
    idbKey: `${BASE_IDB_KEY}:${userId}`,
    lsKey: `${BASE_LS_KEY}:${userId}`,
  };
}

function createDefaultStoreData(seedDate = "2026-01-01"): TodoHobbyStoreData {
  return {
    version: 1,
    projects: SEED_PROJECTS.map((p) => ({
      ...p,
      sections: p.sections.map((s) => ({ ...s })),
    })),
    tasks: buildStarterTasks(seedDate),
    hobbies: SEED_HOBBIES.map((h) => ({
      ...h,
      skippedDates: [...h.skippedDates],
      milestones: h.milestones.map((m) => ({
        ...m,
        checklist: m.checklist.map((c) => ({ ...c })),
      })),
    })),
    hobbySessions: [],
    focusHistory: [],
    preferences: { ...DEFAULT_TODO_HOBBY_PREFERENCES },
  };
}

function mergeWithDefaults(raw: unknown): TodoHobbyStoreData {
  const defaults = createDefaultStoreData();
  if (!raw || typeof raw !== "object") return defaults;
  const rec = raw as Partial<TodoHobbyStoreData>;

  const projects =
    Array.isArray(rec.projects) && rec.projects.length > 0
      ? rec.projects
      : defaults.projects;

  return {
    version: 1,
    projects,
    tasks: Array.isArray(rec.tasks) ? rec.tasks : defaults.tasks,
    hobbies: Array.isArray(rec.hobbies) ? rec.hobbies : defaults.hobbies,
    hobbySessions: Array.isArray(rec.hobbySessions) ? rec.hobbySessions : [],
    focusHistory: Array.isArray(rec.focusHistory) ? rec.focusHistory : [],
    preferences: {
      ...DEFAULT_TODO_HOBBY_PREFERENCES,
      ...(rec.preferences ?? {}),
    },
  };
}

const SERVER_SNAPSHOT: TodoHobbyStoreData = createDefaultStoreData("2026-01-01");

interface StoreInternal {
  state: TodoHobbyStoreData;
  hydrated: boolean;
  hydrating: boolean;
  activeUserId: string | null;
  authBound: boolean;
  cloudTimer: number | null;
  listeners: Set<() => void>;
}

const store: StoreInternal = {
  state: SERVER_SNAPSHOT,
  hydrated: false,
  hydrating: false,
  activeUserId: null,
  authBound: false,
  cloudTimer: null,
  listeners: new Set(),
};

function notifyListeners() {
  store.listeners.forEach((l) => l());
}

function scheduleTodoCloudPush(userId: string, next: TodoHobbyStoreData) {
  if (typeof window === "undefined") return;
  if (store.cloudTimer !== null) {
    window.clearTimeout(store.cloudTimer);
  }
  store.cloudTimer = window.setTimeout(() => {
    store.cloudTimer = null;
    if (store.activeUserId !== userId) return;
    void pushModuleStateToCloud(userId, "todo", next);
  }, 850);
}

function persistState(next: TodoHobbyStoreData, syncToCloud = true) {
  const scopeId = store.activeUserId;
  const { idbKey, lsKey } = getScopedKeys(scopeId);
  store.state = next;
  notifyListeners();

  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(lsKey, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues
  }
  void todoIdbSet(idbKey, next).catch(() => {});

  if (syncToCloud && scopeId) {
    scheduleTodoCloudPush(scopeId, next);
  }
}

function bindAuthScope() {
  if (store.authBound || typeof window === "undefined") return;
  store.authBound = true;
  initSupabaseAuth();
  subscribeAuthUserId((nextUserId) => {
    if (nextUserId === store.activeUserId && store.hydrated) return;
    if (store.cloudTimer !== null) {
      window.clearTimeout(store.cloudTimer);
      store.cloudTimer = null;
    }
    store.activeUserId = nextUserId;
    store.hydrated = false;
    store.hydrating = false;
    store.state = createDefaultStoreData();
    notifyListeners();
    void hydrateFromStorage();
  });
}

async function hydrateFromStorage() {
  if (typeof window === "undefined" || store.hydrated || store.hydrating) return;
  store.hydrating = true;
  bindAuthScope();

  store.activeUserId = getCurrentAuthUserId();
  const scopeUserId = store.activeUserId;
  const { idbKey, lsKey } = getScopedKeys(scopeUserId);

  try {
    let loaded: unknown;
    try {
      loaded = await todoIdbGet<TodoHobbyStoreData>(idbKey);
    } catch {
      loaded = undefined;
    }
    if (scopeUserId !== store.activeUserId) return;

    if (!loaded) {
      const lsRaw = window.localStorage.getItem(lsKey);
      if (lsRaw) {
        try {
          loaded = JSON.parse(lsRaw);
        } catch {
          loaded = undefined;
        }
      }
    }

    if (loaded) {
      store.state = mergeWithDefaults(loaded);
    } else {
      store.state = createDefaultStoreData(getTodayIsoDate());
      void todoIdbSet(idbKey, store.state).catch(() => {});
    }
  } finally {
    if (scopeUserId === store.activeUserId) {
      store.hydrated = true;
      store.hydrating = false;
      notifyListeners();
    } else {
      store.hydrating = false;
    }
  }

  if (scopeUserId) {
    const remote = await fetchModuleStateFromCloud<TodoHobbyStoreData>(
      scopeUserId,
      "todo"
    );
    if (scopeUserId !== store.activeUserId) return;
    if (remote.exists && remote.data) {
      persistState(mergeWithDefaults(remote.data), false);
    }
  } else {
    setModuleSyncState("todo", "local", null);
  }
}

export async function hasLocalGuestTodoData(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  let candidate: TodoHobbyStoreData | null = null;
  try {
    const stored = await todoIdbGet<TodoHobbyStoreData>(BASE_IDB_KEY);
    if (stored) candidate = mergeWithDefaults(stored);
  } catch {
    // ignore
  }
  if (!candidate) {
    try {
      const ls = window.localStorage.getItem(BASE_LS_KEY);
      if (ls) candidate = mergeWithDefaults(JSON.parse(ls));
    } catch {
      candidate = null;
    }
  }
  if (!candidate) return false;
  return (
    candidate.hobbySessions.length > 0 ||
    candidate.focusHistory.length > 0 ||
    candidate.tasks.some((t) => !t.id.startsWith("seed-")) ||
    candidate.hobbies.some((h) => !h.id.startsWith("hobby-"))
  );
}

export async function importGuestTodoToActiveUser(): Promise<boolean> {
  const scopeUserId = store.activeUserId;
  if (!scopeUserId || typeof window === "undefined") return false;
  let candidate: TodoHobbyStoreData | null = null;
  try {
    const stored = await todoIdbGet<TodoHobbyStoreData>(BASE_IDB_KEY);
    if (stored) candidate = mergeWithDefaults(stored);
  } catch {
    // ignore
  }
  if (!candidate) {
    try {
      const ls = window.localStorage.getItem(BASE_LS_KEY);
      if (ls) candidate = mergeWithDefaults(JSON.parse(ls));
    } catch {
      candidate = null;
    }
  }
  if (!candidate) return false;
  persistState(candidate, true);
  return true;
}

function subscribe(cb: () => void) {
  store.listeners.add(cb);
  return () => store.listeners.delete(cb);
}

const subscribeNoop = () => () => {};

export function useTodoHobbyState() {
  useEffect(() => {
    void hydrateFromStorage();
  }, []);

  const data = useSyncExternalStore(
    subscribe,
    () => store.state,
    () => SERVER_SNAPSHOT
  );
  const isHydrated = useSyncExternalStore(
    subscribe,
    () => store.hydrated,
    () => false
  );

  return { data, isHydrated };
}

export function useTodoTodayIsoDate(): string {
  return useSyncExternalStore(
    subscribeNoop,
    () => getTodayIsoDate(),
    () => "2026-01-01"
  );
}

// ============================================================================
// Sample Data & Preferences
// ============================================================================

export function loadSampleHobbySessions(todayIso: string) {
  const samples = buildSampleHobbySessions(todayIso);
  const existing = new Set(store.state.hobbySessions.map((s) => s.id));
  const merged = [...store.state.hobbySessions];
  for (const item of samples) {
    if (!existing.has(item.id)) merged.push(item);
  }
  merged.sort((a, b) => b.date.localeCompare(a.date));
  persistState({ ...store.state, hobbySessions: merged });
}

export function updateTodoHobbyPreferences(patch: Partial<TodoHobbyPreferences>) {
  persistState({
    ...store.state,
    preferences: { ...store.state.preferences, ...patch },
  });
}

export function importTodoHobbyBackup(raw: unknown): {
  ok: boolean;
  error?: string;
} {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Invalid JSON structure." };
  }
  const obj = raw as Partial<TodoHobbyStoreData>;
  if (!Array.isArray(obj.tasks) && !Array.isArray(obj.hobbies)) {
    return {
      ok: false,
      error: "File does not look like a To-Do & Hobby Tracker backup.",
    };
  }
  const next = mergeWithDefaults(obj);
  persistState(next);
  return { ok: true };
}

export function resetTodoHobbyData(
  mode: "starter" | "empty",
  todayIso: string
) {
  if (mode === "starter") {
    persistState(createDefaultStoreData(todayIso));
    return;
  }
  persistState({
    version: 1,
    projects: [
      {
        id: "proj-inbox",
        name: "Inbox",
        color: "brand",
        icon: "inbox",
        isSystem: true,
        sections: [],
        createdAt: new Date().toISOString(),
      },
    ],
    tasks: [],
    hobbies: [],
    hobbySessions: [],
    focusHistory: [],
    preferences: { ...DEFAULT_TODO_HOBBY_PREFERENCES },
  });
}

// ============================================================================
// Projects & Sections
// ============================================================================

export function addTaskProject(
  input: Omit<TaskProject, "id" | "sections" | "createdAt">
): TaskProject {
  const created: TaskProject = {
    ...input,
    id: createTodoId("proj"),
    sections: [],
    createdAt: new Date().toISOString(),
  };
  persistState({
    ...store.state,
    projects: [...store.state.projects, created],
  });
  return created;
}

export function deleteTaskProject(projectId: string) {
  const proj = store.state.projects.find((p) => p.id === projectId);
  if (!proj || proj.isSystem) return;
  persistState({
    ...store.state,
    projects: store.state.projects.filter((p) => p.id !== projectId),
    tasks: store.state.tasks.map((t) =>
      t.projectId === projectId
        ? { ...t, projectId: "proj-inbox", sectionId: undefined }
        : t
    ),
  });
}

export function addProjectSection(projectId: string, title: string) {
  const trimmed = title.trim();
  if (!trimmed) return;
  persistState({
    ...store.state,
    projects: store.state.projects.map((p) => {
      if (p.id !== projectId) return p;
      return {
        ...p,
        sections: [
          ...p.sections,
          {
            id: createTodoId("sec"),
            title: trimmed,
            order: p.sections.length,
          },
        ],
      };
    }),
  });
}

export function toggleProjectSectionCollapsed(
  projectId: string,
  sectionId: string
) {
  persistState({
    ...store.state,
    projects: store.state.projects.map((p) =>
      p.id === projectId
        ? {
            ...p,
            sections: p.sections.map((s) =>
              s.id === sectionId ? { ...s, collapsed: !s.collapsed } : s
            ),
          }
        : p
    ),
  });
}

// ============================================================================
// Tasks & Subtasks
// ============================================================================

export function addTask(
  input: Omit<TodoTask, "id" | "createdAt" | "timeSpentMinutes">
): TodoTask {
  const task: TodoTask = {
    ...input,
    id: createTodoId("task"),
    timeSpentMinutes: 0,
    createdAt: new Date().toISOString(),
  };
  persistState({
    ...store.state,
    tasks: [task, ...store.state.tasks],
  });
  return task;
}

export function updateTask(
  taskId: string,
  patch: Partial<Omit<TodoTask, "id" | "createdAt">>
) {
  persistState({
    ...store.state,
    tasks: store.state.tasks.map((t) =>
      t.id === taskId ? { ...t, ...patch } : t
    ),
  });
}

export function duplicateTask(taskId: string) {
  const source = store.state.tasks.find((t) => t.id === taskId);
  if (!source) return;
  const copy: TodoTask = {
    ...source,
    id: createTodoId("task"),
    title: `${source.title} (Copy)`,
    status: "todo",
    completedAt: undefined,
    createdAt: new Date().toISOString(),
    subtasks: source.subtasks.map((s) => ({
      ...s,
      id: createTodoId("sub"),
      completed: false,
    })),
  };
  persistState({
    ...store.state,
    tasks: [copy, ...store.state.tasks],
  });
}

export function deleteTask(taskId: string) {
  persistState({
    ...store.state,
    tasks: store.state.tasks.filter((t) => t.id !== taskId),
  });
}

export function toggleTaskCompleted(taskId: string, todayIso: string) {
  const target = store.state.tasks.find((t) => t.id === taskId);
  if (!target) return;
  const markingDone = target.status !== "done";
  const nowIso = new Date().toISOString();

  const nextTasks = store.state.tasks.map((t) =>
    t.id === taskId
      ? {
          ...t,
          status: markingDone ? ("done" as const) : ("todo" as const),
          completedAt: markingDone ? nowIso : undefined,
        }
      : t
  );

  // Auto-generate next occurrence for recurring tasks when completed
  if (markingDone && target.recurrence.kind !== "none") {
    const baseDate = target.dueDate ?? todayIso;
    const nextDate = computeNextRecurrenceDate(baseDate, target.recurrence);
    if (nextDate) {
      nextTasks.unshift({
        ...target,
        id: createTodoId("task"),
        status: "todo",
        dueDate: nextDate,
        completedAt: undefined,
        timeSpentMinutes: 0,
        createdAt: nowIso,
        subtasks: target.subtasks.map((s) => ({
          ...s,
          id: createTodoId("sub"),
          completed: false,
        })),
      });
    }
  }

  persistState({ ...store.state, tasks: nextTasks });
}

export function setTaskStatus(
  taskId: string,
  nextStatus: TaskStatus,
  todayIso: string
) {
  const target = store.state.tasks.find((t) => t.id === taskId);
  if (!target || target.status === nextStatus) return;

  if (nextStatus === "done") {
    toggleTaskCompleted(taskId, todayIso);
    return;
  }

  persistState({
    ...store.state,
    tasks: store.state.tasks.map((t) =>
      t.id === taskId
        ? { ...t, status: nextStatus, completedAt: undefined }
        : t
    ),
  });
}

export function toggleSubtaskCompleted(taskId: string, subtaskId: string) {
  persistState({
    ...store.state,
    tasks: store.state.tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            subtasks: t.subtasks.map((s) =>
              s.id === subtaskId ? { ...s, completed: !s.completed } : s
            ),
          }
        : t
    ),
  });
}

export function addSubtaskToTask(taskId: string, title: string) {
  const trimmed = title.trim();
  if (!trimmed) return;
  persistState({
    ...store.state,
    tasks: store.state.tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            subtasks: [
              ...t.subtasks,
              { id: createTodoId("sub"), title: trimmed, completed: false },
            ],
          }
        : t
    ),
  });
}

export function deleteSubtaskFromTask(taskId: string, subtaskId: string) {
  persistState({
    ...store.state,
    tasks: store.state.tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            subtasks: t.subtasks.filter((s) => s.id !== subtaskId),
          }
        : t
    ),
  });
}

// ============================================================================
// Hobbies & Session Logging
// ============================================================================

export function addHobbyProfile(
  input: Omit<
    HobbyProfile,
    "id" | "milestones" | "streakFreezesRemaining" | "skippedDates" | "createdAt"
  >
): HobbyProfile {
  const created: HobbyProfile = {
    ...input,
    id: createTodoId("hobby"),
    milestones: [],
    streakFreezesRemaining: 2,
    skippedDates: [],
    createdAt: new Date().toISOString(),
  };
  persistState({
    ...store.state,
    hobbies: [created, ...store.state.hobbies],
  });
  return created;
}

export function updateHobbyProfile(
  hobbyId: string,
  patch: Partial<Omit<HobbyProfile, "id" | "createdAt">>
) {
  persistState({
    ...store.state,
    hobbies: store.state.hobbies.map((h) =>
      h.id === hobbyId ? { ...h, ...patch } : h
    ),
  });
}

export function deleteHobbyProfile(hobbyId: string) {
  persistState({
    ...store.state,
    hobbies: store.state.hobbies.filter((h) => h.id !== hobbyId),
    hobbySessions: store.state.hobbySessions.filter(
      (s) => s.hobbyId !== hobbyId
    ),
  });
}

export function logHobbySession(
  input: Omit<HobbySessionLog, "id" | "createdAt">
): HobbySessionLog {
  const log: HobbySessionLog = {
    ...input,
    id: createTodoId("hs"),
    createdAt: new Date().toISOString(),
  };

  let nextHobbies = store.state.hobbies;
  if (input.milestoneId && input.quantity && input.quantity > 0) {
    nextHobbies = store.state.hobbies.map((h) => {
      if (h.id !== input.hobbyId) return h;
      return {
        ...h,
        milestones: h.milestones.map((m) => {
          if (m.id !== input.milestoneId) return m;
          const nextVal = m.currentValue + input.quantity!;
          return {
            ...m,
            currentValue: nextVal,
            completed: nextVal >= m.targetValue,
          };
        }),
      };
    });
  }

  const nextSessions = [log, ...store.state.hobbySessions].sort((a, b) =>
    b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  );

  persistState({
    ...store.state,
    hobbies: nextHobbies,
    hobbySessions: nextSessions,
  });
  return log;
}

export function deleteHobbySession(sessionId: string) {
  persistState({
    ...store.state,
    hobbySessions: store.state.hobbySessions.filter((s) => s.id !== sessionId),
  });
}

export function toggleHobbySkipDate(hobbyId: string, dateIso: string) {
  persistState({
    ...store.state,
    hobbies: store.state.hobbies.map((h) => {
      if (h.id !== hobbyId) return h;
      const exists = h.skippedDates.includes(dateIso);
      if (exists) {
        return {
          ...h,
          skippedDates: h.skippedDates.filter((d) => d !== dateIso),
          streakFreezesRemaining: h.streakFreezesRemaining + 1,
        };
      }
      if (h.streakFreezesRemaining <= 0) return h;
      return {
        ...h,
        skippedDates: [...h.skippedDates, dateIso],
        streakFreezesRemaining: Math.max(0, h.streakFreezesRemaining - 1),
      };
    }),
  });
}

export function addHobbyMilestone(
  hobbyId: string,
  input: {
    title: string;
    targetValue: number;
    unitLabel: string;
    currentValue?: number;
  }
) {
  const trimmed = input.title.trim();
  if (!trimmed) return;
  const target = Math.max(1, input.targetValue);
  const current = Math.max(0, input.currentValue ?? 0);
  const milestone: HobbyProjectMilestone = {
    id: createTodoId("ms"),
    title: trimmed,
    currentValue: current,
    targetValue: target,
    unitLabel: input.unitLabel.trim() || "units",
    checklist: [],
    completed: current >= target,
    createdAt: new Date().toISOString(),
  };
  persistState({
    ...store.state,
    hobbies: store.state.hobbies.map((h) =>
      h.id === hobbyId ? { ...h, milestones: [milestone, ...h.milestones] } : h
    ),
  });
}

export function updateHobbyMilestone(
  hobbyId: string,
  milestoneId: string,
  patch: Partial<Omit<HobbyProjectMilestone, "id" | "createdAt">>
) {
  persistState({
    ...store.state,
    hobbies: store.state.hobbies.map((h) => {
      if (h.id !== hobbyId) return h;
      return {
        ...h,
        milestones: h.milestones.map((m) => {
          if (m.id !== milestoneId) return m;
          const next = { ...m, ...patch };
          if (patch.currentValue !== undefined && patch.completed === undefined) {
            next.completed = next.currentValue >= next.targetValue;
          }
          return next;
        }),
      };
    }),
  });
}

export function deleteHobbyMilestone(hobbyId: string, milestoneId: string) {
  persistState({
    ...store.state,
    hobbies: store.state.hobbies.map((h) =>
      h.id === hobbyId
        ? { ...h, milestones: h.milestones.filter((m) => m.id !== milestoneId) }
        : h
    ),
  });
}

export function addHobbyMilestoneCheckItem(
  hobbyId: string,
  milestoneId: string,
  title: string
) {
  const trimmed = title.trim();
  if (!trimmed) return;
  persistState({
    ...store.state,
    hobbies: store.state.hobbies.map((h) => {
      if (h.id !== hobbyId) return h;
      return {
        ...h,
        milestones: h.milestones.map((m) =>
          m.id === milestoneId
            ? {
                ...m,
                checklist: [
                  ...m.checklist,
                  {
                    id: createTodoId("mchk"),
                    title: trimmed,
                    completed: false,
                  },
                ],
              }
            : m
        ),
      };
    }),
  });
}

export function toggleHobbyMilestoneCheckItem(
  hobbyId: string,
  milestoneId: string,
  itemId: string
) {
  persistState({
    ...store.state,
    hobbies: store.state.hobbies.map((h) => {
      if (h.id !== hobbyId) return h;
      return {
        ...h,
        milestones: h.milestones.map((m) =>
          m.id === milestoneId
            ? {
                ...m,
                checklist: m.checklist.map((c) =>
                  c.id === itemId ? { ...c, completed: !c.completed } : c
                ),
              }
            : m
        ),
      };
    }),
  });
}

export function deleteHobbyMilestoneCheckItem(
  hobbyId: string,
  milestoneId: string,
  itemId: string
) {
  persistState({
    ...store.state,
    hobbies: store.state.hobbies.map((h) => {
      if (h.id !== hobbyId) return h;
      return {
        ...h,
        milestones: h.milestones.map((m) =>
          m.id === milestoneId
            ? {
                ...m,
                checklist: m.checklist.filter((c) => c.id !== itemId),
              }
            : m
        ),
      };
    }),
  });
}

// ============================================================================
// Focus & Pomodoro Timer Sessions
// ============================================================================

export function recordFocusSession(input: {
  mode: "pomodoro" | "stopwatch";
  targetType: "task" | "hobby" | "none";
  targetId?: string;
  durationMinutes: number;
  todayIso: string;
  notes?: string;
}): FocusSessionRecord {
  const mins = Math.max(1, Math.round(input.durationMinutes));
  const record: FocusSessionRecord = {
    id: createTodoId("foc"),
    mode: input.mode,
    targetType: input.targetType,
    targetId: input.targetId,
    durationMinutes: mins,
    completedAt: new Date().toISOString(),
  };

  let nextTasks = store.state.tasks;
  if (input.targetType === "task" && input.targetId) {
    nextTasks = store.state.tasks.map((t) =>
      t.id === input.targetId
        ? { ...t, timeSpentMinutes: t.timeSpentMinutes + mins }
        : t
    );
  }

  let nextSessions = store.state.hobbySessions;
  if (input.targetType === "hobby" && input.targetId) {
    const hobby = store.state.hobbies.find((h) => h.id === input.targetId);
    const timerHobbyLog: HobbySessionLog = {
      id: createTodoId("hs"),
      hobbyId: input.targetId,
      date: input.todayIso,
      durationMinutes: mins,
      quantity: hobby?.trackingMode === "habit" ? 1 : undefined,
      moodRating: 4,
      reflection:
        input.notes?.trim() ||
        `Completed ${mins}m ${input.mode === "pomodoro" ? "Pomodoro" : "Stopwatch"} focus session.`,
      source: "timer",
      createdAt: new Date().toISOString(),
    };
    nextSessions = [timerHobbyLog, ...store.state.hobbySessions];
  }

  persistState({
    ...store.state,
    tasks: nextTasks,
    hobbySessions: nextSessions,
    focusHistory: [record, ...store.state.focusHistory],
  });
  return record;
}
