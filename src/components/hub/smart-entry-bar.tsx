"use client";

import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  Code2,
  Dumbbell,
  FileText,
  Loader2,
  RefreshCw,
  Settings2,
  Sparkles,
  Trash2,
  Wallet,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Button, Input, Select } from "@/components/ui";
import {
  addLabelTag,
  addTransaction,
  useFinanceState,
  useTodayIsoDate as useFinanceTodayIso,
} from "@/features/expense-tracker/storage/store";
import type { TransactionType } from "@/features/expense-tracker/types/finance";
import {
  findBestMatchingExercise,
  logQuickWorkoutFromSmartEntry,
  useFitnessState,
} from "@/features/fitness-tracker/storage/store";
import { createNote } from "@/features/notes-knowledge-base/storage/store";
import { addTask } from "@/features/todo-hobby-tracker/storage/store";
import type { TaskPriority } from "@/features/todo-hobby-tracker/types/tracker";
import { cn } from "@/lib/cn";
import {
  parseSmartEntryBatchOffline,
  type SmartExpenseCategory,
  type SmartParsedItem,
  type SmartParseResult,
  type SmartWorkoutMuscle,
} from "@/lib/smart-entry-parser";
import {
  CURATED_GEMINI_MODELS,
  CURATED_OPENAI_MODELS,
  type ModelOption,
} from "@/lib/smart-parse-server";

const AI_CONFIG_LS_KEY = "utility-hub:smart-ai-config:v1";
const CUSTOM_MODEL_SENTINEL = "__custom__";

type SmartModePreference = "hybrid" | "offline";
type SmartAiProvider = "auto" | "gemini" | "openai";

interface SmartAiConfig {
  mode: SmartModePreference;
  provider: SmartAiProvider;
  model: string;
  customModel: string;
  customApiKey: string;
}

type SmartDraftItem =
  | {
      draftId: string;
      module: "expense";
      raw: SmartParsedItem;
      txType: TransactionType;
      sourceCategory: SmartExpenseCategory;
      amount: string;
      title: string;
      categoryId: string;
      accountId: string;
      toAccountId: string;
      date: string;
      tags: string[];
      notes: string;
    }
  | {
      draftId: string;
      module: "workout";
      raw: SmartParsedItem;
      exercise: string;
      muscleGroup: SmartWorkoutMuscle;
      sets: string;
      reps: string;
      weightKg: string;
      durationMin: string;
      notes: string;
      appendToActive: boolean;
    }
  | {
      draftId: string;
      module: "task";
      raw: SmartParsedItem;
      title: string;
      priority: TaskPriority;
      dueToday: boolean;
      tags: string[];
      notes: string;
    }
  | {
      draftId: string;
      module: "note";
      raw: SmartParsedItem;
      title: string;
      content: string;
      tags: string[];
    };

const EXAMPLE_PROMPTS = [
  "coffee 30, petrol 300",
  "Barbell Bench Press 80kg 3x8",
  "todo: renew domain registration tomorrow p2 #work",
  "note: offline sync checklist and UI improvements #ideas",
];

const EXPENSE_CAT_MAP: Record<SmartExpenseCategory, string[]> = {
  Food: ["food", "dining", "groceries"],
  Transport: ["transport", "travel", "cab"],
  Shopping: ["shopping"],
  Bills: ["housing", "bills", "utilities", "subscriptions"],
  Health: ["health", "medical", "fitness"],
  Salary: ["salary", "freelance", "other-income"],
  Transfer: ["other"],
  Other: ["other"],
};

function loadAiConfig(): SmartAiConfig {
  const defaults: SmartAiConfig = {
    mode: "hybrid",
    provider: "auto",
    model: "",
    customModel: "",
    customApiKey: "",
  };
  if (typeof window === "undefined") {
    return defaults;
  }
  try {
    const raw = window.localStorage.getItem(AI_CONFIG_LS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SmartAiConfig>;
    return {
      mode: parsed.mode === "offline" ? "offline" : "hybrid",
      provider:
        parsed.provider === "gemini" || parsed.provider === "openai"
          ? parsed.provider
          : "auto",
      model: typeof parsed.model === "string" ? parsed.model : "",
      customModel:
        typeof parsed.customModel === "string" ? parsed.customModel : "",
      customApiKey:
        typeof parsed.customApiKey === "string" ? parsed.customApiKey : "",
    };
  } catch {
    return defaults;
  }
}

export function SmartEntryBar({
  variant = "inline",
  onLoggedClose,
}: {
  variant?: "inline" | "modal";
  onLoggedClose?: () => void;
}) {
  const { data: financeData } = useFinanceState();
  const { data: fitnessData } = useFitnessState();
  const todayIso = useFinanceTodayIso();

  const [inputText, setInputText] = useState("");
  const [isParsing, setIsParsing] = useState(false);
  const [parseSource, setParseSource] = useState<"offline" | "ai" | null>(null);
  const [parsedModelLabel, setParsedModelLabel] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<SmartDraftItem[]>([]);
  const [parseErrorMsg, setParseErrorMsg] = useState<string | null>(null);
  const [showJson, setShowJson] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [aiConfig, setAiConfig] = useState<SmartAiConfig>(() => loadAiConfig());
  const [liveModels, setLiveModels] = useState<ModelOption[] | null>(null);
  const [isFetchingModels, setIsFetchingModels] = useState(false);
  const [aiDiagnostic, setAiDiagnostic] = useState<{
    tone: "success" | "warning";
    text: string;
  } | null>(null);
  const [isTestingKey, setIsTestingKey] = useState(false);

  const [savedBanner, setSavedBanner] = useState<{
    text: string;
    href: string;
    ctaLabel: string;
  } | null>(null);

  const updateAiConfig = (patch: Partial<SmartAiConfig>) => {
    setAiConfig((prev) => {
      const next = { ...prev, ...patch };
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(AI_CONFIG_LS_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage issues
        }
      }
      return next;
    });
  };

  const resolveExpenseCategoryId = (
    catLabel: SmartExpenseCategory,
    kind: "expense" | "income"
  ): string => {
    const candidates = financeData.categories.filter((c) => c.kind === kind);
    const preferredIds = EXPENSE_CAT_MAP[catLabel] ?? [];
    for (const id of preferredIds) {
      const found = candidates.find((c) => c.id === id);
      if (found) return found.id;
    }
    const labelMatch = candidates.find((c) =>
      c.label.toLowerCase().includes(catLabel.toLowerCase())
    );
    return labelMatch?.id ?? candidates[0]?.id ?? "other";
  };

  const hydrateDraftsFromItems = (
    items: SmartParsedItem[],
    unknownError?: string
  ) => {
    setSavedBanner(null);
    if (items.length === 0) {
      setDrafts([]);
      setParseErrorMsg(unknownError ?? "Could not parse input");
      return;
    }

    setParseErrorMsg(null);
    const defAcc =
      financeData.preferences.defaultAccountId ||
      financeData.accounts[0]?.id ||
      "";
    const altAcc =
      financeData.accounts.find((a) => a.id !== defAcc)?.id ?? defAcc;

    const nextDrafts: SmartDraftItem[] = items.map((res, idx) => {
      const draftId = `draft-${Date.now()}-${idx}`;
      if (res.module === "expense") {
        const mappedType: TransactionType =
          res.category === "Transfer"
            ? "transfer"
            : res.type === "credit"
            ? "income"
            : "expense";
        return {
          draftId,
          module: "expense",
          raw: res,
          txType: mappedType,
          sourceCategory: res.category,
          amount: String(res.amount),
          title: res.merchant ?? res.note.slice(0, 48),
          categoryId: resolveExpenseCategoryId(
            res.category,
            mappedType === "income" ? "income" : "expense"
          ),
          accountId: defAcc,
          toAccountId: altAcc,
          date: todayIso,
          tags: res.tags,
          notes: res.note,
        };
      }

      if (res.module === "workout") {
        return {
          draftId,
          module: "workout",
          raw: res,
          exercise: res.exercise,
          muscleGroup: res.muscleGroup,
          sets: res.sets !== null ? String(res.sets) : "",
          reps: res.reps !== null ? String(res.reps) : "",
          weightKg: res.weightKg !== null ? String(res.weightKg) : "",
          durationMin: res.durationMin !== null ? String(res.durationMin) : "",
          notes: res.note,
          appendToActive: Boolean(fitnessData.activeWorkout),
        };
      }

      if (res.module === "task") {
        return {
          draftId,
          module: "task",
          raw: res,
          title: res.title,
          priority: res.priority,
          dueToday: res.dueToday,
          tags: res.tags,
          notes: res.note,
        };
      }

      return {
        draftId,
        module: "note",
        raw: res,
        title: res.title,
        content: res.content,
        tags: res.tags,
      };
    });

    setDrafts(nextDrafts);
  };

  const updateDraft = (
    draftId: string,
    updater: (draft: SmartDraftItem) => SmartDraftItem
  ) => {
    setDrafts((prev) =>
      prev.map((d) => (d.draftId === draftId ? updater(d) : d))
    );
  };

  const effectiveModelParam =
    aiConfig.model === CUSTOM_MODEL_SENTINEL
      ? aiConfig.customModel.trim() || undefined
      : aiConfig.model.trim() || undefined;

  const modelChoices = useMemo<ModelOption[]>(() => {
    if (liveModels && liveModels.length > 0) {
      if (aiConfig.provider === "gemini" || aiConfig.provider === "openai") {
        const filtered = liveModels.filter(
          (m) => m.provider === aiConfig.provider
        );
        if (filtered.length > 0) return filtered;
      }
      return liveModels;
    }

    const customKey = aiConfig.customApiKey.trim();
    if (
      aiConfig.provider === "openai" ||
      (aiConfig.provider === "auto" && customKey.startsWith("sk-"))
    ) {
      return CURATED_OPENAI_MODELS;
    }
    if (
      aiConfig.provider === "gemini" ||
      (aiConfig.provider === "auto" && customKey && !customKey.startsWith("sk-"))
    ) {
      return CURATED_GEMINI_MODELS;
    }
    return [...CURATED_GEMINI_MODELS, ...CURATED_OPENAI_MODELS];
  }, [liveModels, aiConfig.provider, aiConfig.customApiKey]);

  const handleFetchModels = async () => {
    setIsFetchingModels(true);
    setAiDiagnostic(null);
    try {
      const resp = await fetch("/api/smart-parse/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider:
            aiConfig.provider === "auto" ? undefined : aiConfig.provider,
          customApiKey: aiConfig.customApiKey.trim() || undefined,
        }),
      });
      const payload = (await resp.json()) as {
        configured?: boolean;
        live?: boolean;
        provider?: string | null;
        models?: ModelOption[];
        error?: string;
      };
      if (Array.isArray(payload.models) && payload.models.length > 0) {
        setLiveModels(payload.models);
      }
      if (payload.live && payload.models?.length) {
        setAiDiagnostic({
          tone: "success",
          text: `Loaded ${payload.models.length} available ${
            payload.provider ?? ""
          } model(s) for your key.`,
        });
      } else {
        setAiDiagnostic({
          tone: "warning",
          text:
            payload.error ||
            "Showing curated default models (configure a valid API key to fetch live models).",
        });
      }
    } catch {
      setAiDiagnostic({
        tone: "warning",
        text: "Could not reach /api/smart-parse/models. Showing default models.",
      });
    } finally {
      setIsFetchingModels(false);
    }
  };

  const handleAnalyze = async (overrideText?: string) => {
    const raw = (overrideText ?? inputText).trim();
    if (!raw) return;
    if (overrideText !== undefined) {
      setInputText(overrideText);
    }

    setIsParsing(true);
    setSavedBanner(null);
    setAiDiagnostic(null);
    setParsedModelLabel(null);
    setParseErrorMsg(null);

    try {
      if (aiConfig.mode === "hybrid") {
        try {
          const resp = await fetch("/api/smart-parse", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              input: raw,
              provider:
                aiConfig.provider === "auto" ? undefined : aiConfig.provider,
              model: effectiveModelParam,
              customApiKey: aiConfig.customApiKey.trim() || undefined,
            }),
          });
          if (resp.ok) {
            const payload = (await resp.json()) as {
              configured?: boolean;
              provider?: string;
              model?: string;
              error?: string;
              entries?: SmartParsedItem[];
              result?: SmartParseResult | null;
            };
            if (payload.configured && payload.entries && payload.entries.length > 0) {
              setParseSource("ai");
              setParsedModelLabel(payload.model ?? null);
              hydrateDraftsFromItems(payload.entries);
              return;
            }
            if (
              payload.configured &&
              payload.result &&
              payload.result.module !== "unknown"
            ) {
              setParseSource("ai");
              setParsedModelLabel(payload.model ?? null);
              hydrateDraftsFromItems([payload.result]);
              return;
            }
            if (payload.configured && payload.error) {
              setAiDiagnostic({
                tone: "warning",
                text: `AI key error (${payload.error}) — fell back to offline parser.`,
              });
            }
          }
        } catch {
          // Offline or API error -> transparently fall back to offline parser
        }
      }

      const offlineBatch = parseSmartEntryBatchOffline(raw);
      setParseSource("offline");
      hydrateDraftsFromItems(offlineBatch.entries, offlineBatch.unknownError);
    } finally {
      setIsParsing(false);
    }
  };

  const handleTestAiKey = async () => {
    setIsTestingKey(true);
    setAiDiagnostic(null);
    try {
      const resp = await fetch("/api/smart-parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: "coffee 30, petrol 300",
          provider:
            aiConfig.provider === "auto" ? undefined : aiConfig.provider,
          model: effectiveModelParam,
          customApiKey: aiConfig.customApiKey.trim() || undefined,
        }),
      });
      const payload = (await resp.json()) as {
        configured?: boolean;
        provider?: string;
        model?: string;
        error?: string;
        entries?: SmartParsedItem[];
        result?: SmartParseResult | null;
      };
      if (
        payload.configured &&
        ((payload.entries && payload.entries.length > 0) ||
          (payload.result && payload.result.module !== "unknown"))
      ) {
        setAiDiagnostic({
          tone: "success",
          text: `Connected! ${payload.provider ?? "AI"} (${
            payload.model ?? "default"
          }) parsed the test prompt cleanly.`,
        });
      } else if (!payload.configured) {
        setAiDiagnostic({
          tone: "warning",
          text: "No API key detected on server (.env.local) or in the BYOK box above.",
        });
      } else {
        setAiDiagnostic({
          tone: "warning",
          text: payload.error || "API key test failed.",
        });
      }
    } catch {
      setAiDiagnostic({
        tone: "warning",
        text: "Could not reach /api/smart-parse.",
      });
    } finally {
      setIsTestingKey(false);
    }
  };

  const commitDraftItem = (
    draft: SmartDraftItem
  ): { module: "expense" | "workout" | "task" | "note"; summary: string } | null => {
    if (draft.module === "expense") {
      const amt = Number(draft.amount);
      if (!Number.isFinite(amt) || amt <= 0 || !draft.title.trim()) return null;

      const labelIds: string[] = [];
      for (const tagName of draft.tags) {
        const existing = financeData.labels.find(
          (l) => l.name.toLowerCase() === tagName.toLowerCase()
        );
        if (existing) {
          labelIds.push(existing.id);
        } else {
          const created = addLabelTag(tagName, "brand");
          if (created.ok) {
            labelIds.push(created.label.id);
          }
        }
      }

      addTransaction({
        type: draft.txType,
        title: draft.title.trim(),
        amount: amt,
        date: draft.date || todayIso,
        accountId:
          draft.accountId || financeData.accounts[0]?.id || "acc-checking",
        toAccountId:
          draft.txType === "transfer" ? draft.toAccountId : undefined,
        categoryId: draft.categoryId,
        labelIds,
        paymentMethod: draft.tags.includes("upi")
          ? "Digital Wallet"
          : financeData.preferences.defaultPaymentMethod,
        notes: draft.notes.trim() || undefined,
      });

      return {
        module: "expense",
        summary: `${draft.title.trim()} (${amt})`,
      };
    }

    if (draft.module === "workout") {
      if (!draft.exercise.trim()) return null;
      const outcome = logQuickWorkoutFromSmartEntry({
        exerciseName: draft.exercise.trim(),
        muscleGroup: draft.muscleGroup,
        sets: draft.sets ? Number(draft.sets) : null,
        reps: draft.reps ? Number(draft.reps) : null,
        weightKg: draft.weightKg ? Number(draft.weightKg) : null,
        durationMin: draft.durationMin ? Number(draft.durationMin) : null,
        note: draft.notes.trim() || undefined,
        dateIso: todayIso,
        appendToActive:
          Boolean(fitnessData.activeWorkout) && draft.appendToActive,
      });
      return {
        module: "workout",
        summary: outcome.exerciseLabel,
      };
    }

    if (draft.module === "task") {
      if (!draft.title.trim()) return null;
      addTask({
        title: draft.title.trim(),
        notes: draft.notes.trim() || undefined,
        projectId: "proj-inbox",
        priority: draft.priority,
        status: "todo",
        dueDate: draft.dueToday ? todayIso : undefined,
        tags: draft.tags,
        subtasks: [],
        recurrence: { kind: "none" },
        isMyDay: draft.dueToday,
        isTopPriority: draft.priority === "p1",
      });
      return {
        module: "task",
        summary: draft.title.trim(),
      };
    }

    if (!draft.content.trim() && !draft.title.trim()) return null;
    const createdNote = createNote({
      title: draft.title.trim() || "Quick Note",
      content: draft.content.trim() || draft.title.trim(),
      tags: draft.tags,
    });
    return {
      module: "note",
      summary: createdNote.title,
    };
  };

  const handleSaveSingleDraft = (draft: SmartDraftItem) => {
    const saved = commitDraftItem(draft);
    if (!saved) return;

    const remaining = drafts.filter((d) => d.draftId !== draft.draftId);
    setDrafts(remaining);
    if (remaining.length === 0) {
      setInputText("");
    }
    const destMap = {
      expense: {
        name: "Expense Tracker",
        href: "/tools/expense-tracker",
        cta: "Open Expense Tracker",
      },
      workout: {
        name: "Fitness Tracker",
        href: "/tools/fitness-tracker",
        cta: "Open Fitness Tracker",
      },
      task: {
        name: "To-Do & Hobby Tracker",
        href: "/tools/todo-hobby-tracker",
        cta: "Open To-Do Tracker",
      },
      note: {
        name: "Notes & Knowledge Base",
        href: "/tools/notes-knowledge-base",
        cta: "Open Notes",
      },
    }[saved.module];

    setSavedBanner({
      text: `Saved "${saved.summary}" to ${destMap.name}.`,
      href: destMap.href,
      ctaLabel: destMap.cta,
    });
  };

  const handleSaveAllDrafts = () => {
    const counts = { expense: 0, workout: 0, task: 0, note: 0 };

    for (const draft of drafts) {
      const saved = commitDraftItem(draft);
      if (saved) {
        counts[saved.module] += 1;
      }
    }

    const total = counts.expense + counts.workout + counts.task + counts.note;
    if (total === 0) return;
    setDrafts([]);
    setInputText("");

    const parts: string[] = [];
    if (counts.expense > 0) parts.push(`${counts.expense} expense`);
    if (counts.workout > 0) parts.push(`${counts.workout} workout`);
    if (counts.task > 0) parts.push(`${counts.task} task`);
    if (counts.note > 0) parts.push(`${counts.note} note`);

    const primary =
      counts.expense >= counts.workout &&
      counts.expense >= counts.task &&
      counts.expense >= counts.note
        ? { href: "/tools/expense-tracker", ctaLabel: "Open Expense Tracker" }
        : counts.workout >= counts.task && counts.workout >= counts.note
          ? { href: "/tools/fitness-tracker", ctaLabel: "Open Fitness Tracker" }
          : counts.task >= counts.note
            ? { href: "/tools/todo-hobby-tracker", ctaLabel: "Open To-Do Tracker" }
            : { href: "/tools/notes-knowledge-base", ctaLabel: "Open Notes" };

    setSavedBanner({
      text: `Saved ${total} entries (${parts.join(", ")}).`,
      href: primary.href,
      ctaLabel: primary.ctaLabel,
    });
  };

  return (
    <section
      aria-label="Unified Smart AI Quick Entry"
      className={cn(
        "flex flex-col gap-[var(--spacing-xl)]",
        variant === "inline" &&
          "rounded-[var(--radius-xl)] border border-[var(--utility-brand-200)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-sm)]"
      )}
    >
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-[var(--spacing-md)] sm:flex-row sm:items-center">
        <div className="flex items-start gap-[var(--spacing-md)]">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--bg-brand-solid)] text-[var(--text-white)] shadow-[var(--shadow-xs)]">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
              <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
                Smart AI Quick Log
              </h2>
              <Badge size="sm" color="brand">
                {aiConfig.mode === "offline"
                  ? "Offline Rule Engine"
                  : aiConfig.customApiKey
                  ? "Hybrid (BYOK + Offline)"
                  : "Hybrid (Server AI + Offline)"}
              </Badge>
            </div>
            <p className="type-text-xs-regular text-[var(--text-tertiary)]">
              Type shorthand (&ldquo;coffee 30, petrol 300&rdquo;), paste a bank/UPI SMS, or log a set (&ldquo;Bench press 80kg 3x8&rdquo;).
            </p>
          </div>
        </div>

        <Button
          size="sm"
          hierarchy="secondary-gray"
          onClick={() => setShowConfig((v) => !v)}
          iconLeading={<Settings2 className="h-4 w-4" aria-hidden="true" />}
        >
          Parser Settings
        </Button>
      </div>

      {/* Parser Config Drawer */}
      {showConfig && (
        <div className="flex flex-col gap-[var(--spacing-lg)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-xl)]">
          <div className="grid gap-[var(--spacing-lg)] sm:grid-cols-2">
            <Select
              label="Parsing Mode"
              value={aiConfig.mode}
              onChange={(e) =>
                updateAiConfig({
                  mode: e.target.value as SmartModePreference,
                })
              }
            >
              <option value="hybrid">Hybrid (LLM + Offline Fallback)</option>
              <option value="offline">100% Offline Only (No Network)</option>
            </Select>
            <Select
              label="AI Provider"
              value={aiConfig.provider}
              disabled={aiConfig.mode === "offline"}
              onChange={(e) => {
                setLiveModels(null);
                updateAiConfig({
                  provider: e.target.value as SmartAiProvider,
                  model: "",
                });
              }}
            >
              <option value="auto">Auto (Server .env or Key)</option>
              <option value="gemini">Google Gemini</option>
              <option value="openai">OpenAI</option>
            </Select>
            <Input
              inputSize="sm"
              type="password"
              label="Optional BYOK API Key (Local Browser)"
              placeholder="Optional if .env key not set"
              disabled={aiConfig.mode === "offline"}
              value={aiConfig.customApiKey}
              onChange={(e) => {
                setLiveModels(null);
                updateAiConfig({ customApiKey: e.target.value });
              }}
            />
            <Select
              label="Model"
              value={aiConfig.model}
              disabled={aiConfig.mode === "offline"}
              onChange={(e) => updateAiConfig({ model: e.target.value })}
            >
              <option value="">Provider Default (Recommended)</option>
              {modelChoices.map((m) => (
                <option key={`${m.provider}-${m.id}`} value={m.id}>
                  {m.label}
                </option>
              ))}
              <option value={CUSTOM_MODEL_SENTINEL}>
                Custom model ID...
              </option>
            </Select>
          </div>

          {aiConfig.model === CUSTOM_MODEL_SENTINEL && (
            <Input
              inputSize="sm"
              label="Custom Model ID"
              placeholder="e.g., gemini-3.8-flash or gpt-4.1-mini"
              disabled={aiConfig.mode === "offline"}
              value={aiConfig.customModel}
              onChange={(e) => updateAiConfig({ customModel: e.target.value })}
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)]">
            <p className="type-text-xs-regular text-[var(--text-tertiary)]">
              Click <strong>Fetch Available Models</strong> to list models enabled for your API key.
            </p>
            <div className="flex flex-wrap items-center gap-[var(--spacing-sm)]">
              <Button
                size="sm"
                hierarchy="secondary-gray"
                disabled={aiConfig.mode === "offline" || isFetchingModels}
                onClick={() => void handleFetchModels()}
                iconLeading={
                  <RefreshCw
                    className={cn(
                      "h-3.5 w-3.5",
                      isFetchingModels && "animate-spin"
                    )}
                    aria-hidden="true"
                  />
                }
              >
                {isFetchingModels ? "Fetching..." : "Fetch Available Models"}
              </Button>
              <Button
                size="sm"
                hierarchy="secondary-color"
                disabled={aiConfig.mode === "offline" || isTestingKey}
                onClick={() => void handleTestAiKey()}
              >
                {isTestingKey ? "Testing..." : "Test API Key"}
              </Button>
            </div>
          </div>
          {aiDiagnostic && (
            <p
              className={cn(
                "rounded-[var(--radius-md)] border px-[var(--spacing-lg)] py-[var(--spacing-sm)] type-text-xs-medium",
                aiDiagnostic.tone === "success"
                  ? "border-[var(--utility-success-200)] bg-[var(--utility-success-50)] text-[var(--utility-success-700)]"
                  : "border-[var(--utility-warning-200)] bg-[var(--utility-warning-50)] text-[var(--utility-warning-700)]"
              )}
            >
              {aiDiagnostic.text}
            </p>
          )}
        </div>
      )}

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleAnalyze();
        }}
        className="flex flex-col gap-[var(--spacing-md)] sm:flex-row"
      >
        <div className="flex-1">
          <Input
            aria-label="Smart expense or workout entry"
            placeholder="e.g., coffee 30, petrol 300  OR  Barbell Squat 100kg 4x6"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            iconLeading={<Sparkles className="h-4 w-4" aria-hidden="true" />}
          />
        </div>
        <Button
          type="submit"
          size="lg"
          hierarchy="primary"
          disabled={!inputText.trim() || isParsing}
          iconLeading={
            isParsing ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            )
          }
        >
          {isParsing ? "Analyzing..." : "Analyze"}
        </Button>
      </form>

      {/* Quick Test Chips */}
      <div className="flex flex-wrap items-center gap-[var(--spacing-sm)]">
        <span className="type-text-xs-medium text-[var(--text-quarterary)]">
          Try:
        </span>
        {EXAMPLE_PROMPTS.map((sample) => (
          <button
            key={sample}
            type="button"
            onClick={() => void handleAnalyze(sample)}
            className="rounded-[var(--radius-full)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-md)] py-[var(--spacing-xxs)] type-text-xs-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-brand)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {sample}
          </button>
        ))}
      </div>

      {/* AI Diagnostic when config drawer is closed */}
      {!showConfig && aiDiagnostic && (
        <p
          className={cn(
            "rounded-[var(--radius-md)] border px-[var(--spacing-lg)] py-[var(--spacing-sm)] type-text-xs-medium",
            aiDiagnostic.tone === "success"
              ? "border-[var(--utility-success-200)] bg-[var(--utility-success-50)] text-[var(--utility-success-700)]"
              : "border-[var(--utility-warning-200)] bg-[var(--utility-warning-50)] text-[var(--utility-warning-700)]"
          )}
        >
          {aiDiagnostic.text}
        </p>
      )}

      {/* Saved Confirmation Toast */}
      {savedBanner && (
        <div className="flex flex-col justify-between gap-[var(--spacing-md)] rounded-[var(--radius-lg)] border border-[var(--utility-success-200)] bg-[var(--utility-success-50)] px-[var(--spacing-xl)] py-[var(--spacing-lg)] sm:flex-row sm:items-center">
          <div className="flex items-center gap-[var(--spacing-md)]">
            <CheckCircle2
              className="h-5 w-5 shrink-0 text-[var(--utility-success-600)]"
              aria-hidden="true"
            />
            <span className="type-text-sm-medium text-[var(--utility-success-700)]">
              {savedBanner.text}
            </span>
          </div>
          <Link href={savedBanner.href} onClick={onLoggedClose}>
            <Button size="sm" hierarchy="secondary-color">
              {savedBanner.ctaLabel}
            </Button>
          </Link>
        </div>
      )}

      {/* Unknown Error Card */}
      {parseErrorMsg && drafts.length === 0 && (
        <div className="flex flex-col gap-[var(--spacing-md)] rounded-[var(--radius-xl)] border border-[var(--utility-warning-200)] bg-[var(--bg-secondary)] p-[var(--spacing-2xl)]">
          <div className="flex items-center justify-between gap-[var(--spacing-md)]">
            <Badge size="md" color="warning">
              <AlertCircle className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              Could Not Classify
            </Badge>
            <Button
              size="sm"
              hierarchy="tertiary-gray"
              onClick={() => setParseErrorMsg(null)}
            >
              Dismiss
            </Button>
          </div>
          <p className="type-text-sm-regular text-[var(--text-tertiary)]">
            {parseErrorMsg}. Try formats like &ldquo;coffee 30, petrol 300&rdquo;, &ldquo;Spent 250 on Uber&rdquo;, or &ldquo;Squats 100kg 3x5&rdquo;.
          </p>
        </div>
      )}

      {/* Editable Confirmation Cards (Single or Batch) */}
      {drafts.length > 0 && (
        <div className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-2xl)]">
          <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)]">
            <div className="flex flex-wrap items-center gap-[var(--spacing-md)]">
              <Badge size="md" color="brand">
                {drafts.length} {drafts.length === 1 ? "Entry" : "Entries"}{" "}
                Ready
              </Badge>
              {parseSource && (
                <Badge size="sm" color="gray">
                  {parseSource === "ai"
                    ? `AI Parsed${
                        parsedModelLabel ? ` · ${parsedModelLabel}` : ""
                      }`
                    : "Offline Parsed"}
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-[var(--spacing-sm)]">
              <Button
                size="sm"
                hierarchy="tertiary-gray"
                onClick={() => setShowJson((v) => !v)}
                iconLeading={<Code2 className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                {showJson ? "Hide JSON" : "View JSON"}
              </Button>
              <Button
                size="sm"
                hierarchy="tertiary-gray"
                onClick={() => setDrafts([])}
              >
                Dismiss All
              </Button>
              {drafts.length > 1 && (
                <Button
                  size="sm"
                  hierarchy="primary"
                  onClick={handleSaveAllDrafts}
                  iconLeading={
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  }
                >
                  Save All ({drafts.length})
                </Button>
              )}
            </div>
          </div>

          {showJson && (
            <pre className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-lg)] type-text-xs-regular text-[var(--text-secondary)]">
              {JSON.stringify(
                drafts.length === 1
                  ? drafts[0].raw
                  : { entries: drafts.map((d) => d.raw) },
                null,
                2
              )}
            </pre>
          )}

          <div className="flex flex-col gap-[var(--spacing-lg)]">
            {drafts.map((draft) => (
              <div
                key={draft.draftId}
                className="flex flex-col gap-[var(--spacing-lg)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xl)]"
              >
                <div className="flex items-center justify-between gap-[var(--spacing-md)]">
                  {draft.module === "expense" ? (
                    <Badge size="sm" color="success">
                      <Wallet className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                      Money Expense Tracker
                    </Badge>
                  ) : draft.module === "workout" ? (
                    <Badge size="sm" color="brand">
                      <Dumbbell className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                      Fitness &amp; Workout Tracker
                    </Badge>
                  ) : draft.module === "task" ? (
                    <Badge size="sm" color="indigo">
                      <CheckSquare className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                      To-Do &amp; Hobby Tracker
                    </Badge>
                  ) : (
                    <Badge size="sm" color="blue">
                      <FileText className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                      Notes &amp; Knowledge Base
                    </Badge>
                  )}

                  {drafts.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setDrafts((prev) =>
                          prev.filter((item) => item.draftId !== draft.draftId)
                        )
                      }
                      aria-label="Remove entry"
                      className="rounded-[var(--radius-md)] p-[var(--spacing-xs)] text-[var(--fg-quarterary)] hover:text-[var(--fg-error-primary)] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {draft.module === "expense" ? (
                  <>
                    <div className="grid gap-[var(--spacing-lg)] sm:grid-cols-12">
                      <div className="sm:col-span-3">
                        <Select
                          label="Type"
                          value={draft.txType}
                          onChange={(e) => {
                            const nextT = e.target.value as TransactionType;
                            updateDraft(draft.draftId, (curr) =>
                              curr.module === "expense"
                                ? {
                                    ...curr,
                                    txType: nextT,
                                    categoryId: resolveExpenseCategoryId(
                                      curr.sourceCategory,
                                      nextT === "income" ? "income" : "expense"
                                    ),
                                  }
                                : curr
                            );
                          }}
                        >
                          <option value="expense">Expense (Debit)</option>
                          <option value="income">Income (Credit)</option>
                          <option value="transfer">Transfer</option>
                        </Select>
                      </div>
                      <div className="sm:col-span-3">
                        <Input
                          label={`Amount (${financeData.preferences.currency})`}
                          type="number"
                          step="0.01"
                          min={0.01}
                          value={draft.amount}
                          onChange={(e) =>
                            updateDraft(draft.draftId, (curr) =>
                              curr.module === "expense"
                                ? { ...curr, amount: e.target.value }
                                : curr
                            )
                          }
                        />
                      </div>
                      <div className="sm:col-span-6">
                        <Input
                          label="Merchant / Title"
                          value={draft.title}
                          onChange={(e) =>
                            updateDraft(draft.draftId, (curr) =>
                              curr.module === "expense"
                                ? { ...curr, title: e.target.value }
                                : curr
                            )
                          }
                        />
                      </div>
                    </div>

                    <div className="grid gap-[var(--spacing-lg)] sm:grid-cols-12">
                      <div className="sm:col-span-4">
                        <Select
                          label="Category"
                          value={draft.categoryId}
                          onChange={(e) =>
                            updateDraft(draft.draftId, (curr) =>
                              curr.module === "expense"
                                ? { ...curr, categoryId: e.target.value }
                                : curr
                            )
                          }
                        >
                          {financeData.categories
                            .filter(
                              (c) =>
                                c.kind ===
                                (draft.txType === "income"
                                  ? "income"
                                  : "expense")
                            )
                            .map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.label}
                              </option>
                            ))}
                        </Select>
                      </div>
                      <div className="sm:col-span-4">
                        <Select
                          label={
                            draft.txType === "transfer"
                              ? "From Account"
                              : "Account"
                          }
                          value={draft.accountId}
                          onChange={(e) =>
                            updateDraft(draft.draftId, (curr) =>
                              curr.module === "expense"
                                ? { ...curr, accountId: e.target.value }
                                : curr
                            )
                          }
                        >
                          {financeData.accounts.map((acc) => (
                            <option key={acc.id} value={acc.id}>
                              {acc.name}
                            </option>
                          ))}
                        </Select>
                      </div>
                      {draft.txType === "transfer" ? (
                        <div className="sm:col-span-4">
                          <Select
                            label="To Account"
                            value={draft.toAccountId}
                            onChange={(e) =>
                              updateDraft(draft.draftId, (curr) =>
                                curr.module === "expense"
                                  ? { ...curr, toAccountId: e.target.value }
                                  : curr
                              )
                            }
                          >
                            {financeData.accounts.map((acc) => (
                              <option key={acc.id} value={acc.id}>
                                {acc.name}
                              </option>
                            ))}
                          </Select>
                        </div>
                      ) : (
                        <div className="sm:col-span-4">
                          <Input
                            label="Date"
                            type="date"
                            value={draft.date}
                            onChange={(e) =>
                              updateDraft(draft.draftId, (curr) =>
                                curr.module === "expense"
                                  ? { ...curr, date: e.target.value }
                                  : curr
                              )
                            }
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)] border-t border-[var(--border-secondary)] pt-[var(--spacing-md)]">
                      <div className="flex flex-wrap items-center gap-[var(--spacing-xs)]">
                        {draft.tags.map((t) => (
                          <Badge key={t} size="sm" color="brand">
                            #{t}
                          </Badge>
                        ))}
                      </div>
                      <Button
                        size="sm"
                        hierarchy="primary"
                        onClick={() => handleSaveSingleDraft(draft)}
                        iconLeading={
                          <CheckCircle2
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
                        }
                      >
                        Save Expense
                      </Button>
                    </div>
                  </>
                ) : draft.module === "task" ? (
                  <div className="space-y-[var(--spacing-md)]">
                    <div className="grid gap-[var(--spacing-md)] sm:grid-cols-12">
                      <div className="sm:col-span-6">
                        <Input
                          label="Task Title"
                          value={draft.title}
                          onChange={(e) =>
                            updateDraft(draft.draftId, (curr) =>
                              curr.module === "task"
                                ? { ...curr, title: e.target.value }
                                : curr
                            )
                          }
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <Select
                          label="Priority"
                          value={draft.priority}
                          onChange={(e) =>
                            updateDraft(draft.draftId, (curr) =>
                              curr.module === "task"
                                ? {
                                    ...curr,
                                    priority: e.target.value as TaskPriority,
                                  }
                                : curr
                            )
                          }
                        >
                          <option value="p1">P1 Urgent</option>
                          <option value="p2">P2 High</option>
                          <option value="p3">P3 Medium</option>
                          <option value="p4">P4 Low</option>
                        </Select>
                      </div>
                      <div className="flex items-end sm:col-span-3">
                        <label className="flex h-11 w-full cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border-secondary)] px-3 type-text-xs-medium text-[var(--text-secondary)]">
                          <input
                            type="checkbox"
                            checked={draft.dueToday}
                            onChange={(e) =>
                              updateDraft(draft.draftId, (curr) =>
                                curr.module === "task"
                                  ? { ...curr, dueToday: e.target.checked }
                                  : curr
                              )
                            }
                            className="h-4 w-4 accent-[var(--bg-brand-solid)]"
                          />
                          My Day
                        </label>
                      </div>
                    </div>
                    <div className="flex items-center justify-end border-t border-[var(--border-secondary)] pt-[var(--spacing-md)]">
                      <Button
                        size="sm"
                        hierarchy="primary"
                        onClick={() => handleSaveSingleDraft(draft)}
                        iconLeading={<CheckCircle2 className="h-4 w-4" />}
                      >
                        Save Task
                      </Button>
                    </div>
                  </div>
                ) : draft.module === "note" ? (
                  <div className="space-y-[var(--spacing-md)]">
                    <Input
                      label="Note Title"
                      value={draft.title}
                      onChange={(e) =>
                        updateDraft(draft.draftId, (curr) =>
                          curr.module === "note"
                            ? { ...curr, title: e.target.value }
                            : curr
                        )
                      }
                    />
                    <textarea
                      rows={3}
                      value={draft.content}
                      onChange={(e) =>
                        updateDraft(draft.draftId, (curr) =>
                          curr.module === "note"
                            ? { ...curr, content: e.target.value }
                            : curr
                        )
                      }
                      className="w-full rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-primary)] p-[var(--spacing-md)] type-text-sm-regular text-[var(--text-primary)] focus:border-[var(--border-brand)] focus:outline-none"
                    />
                    <div className="flex items-center justify-end border-t border-[var(--border-secondary)] pt-[var(--spacing-md)]">
                      <Button
                        size="sm"
                        hierarchy="primary"
                        onClick={() => handleSaveSingleDraft(draft)}
                        iconLeading={<CheckCircle2 className="h-4 w-4" />}
                      >
                        Save Note
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    {(() => {
                      const matchedEx = findBestMatchingExercise(
                        fitnessData.exercises,
                        draft.exercise
                      );
                      return (
                        <div className="grid gap-[var(--spacing-lg)] sm:grid-cols-12">
                          <div className="sm:col-span-6">
                            <Input
                              label="Exercise"
                              value={draft.exercise}
                              onChange={(e) =>
                                updateDraft(draft.draftId, (curr) =>
                                  curr.module === "workout"
                                    ? { ...curr, exercise: e.target.value }
                                    : curr
                                )
                              }
                              hint={
                                matchedEx
                                  ? `Matches library: ${matchedEx.name}`
                                  : "Will be added as a custom exercise"
                              }
                            />
                          </div>
                          <div className="sm:col-span-6">
                            <Select
                              label="Muscle Group"
                              value={draft.muscleGroup}
                              onChange={(e) =>
                                updateDraft(draft.draftId, (curr) =>
                                  curr.module === "workout"
                                    ? {
                                        ...curr,
                                        muscleGroup: e.target
                                          .value as SmartWorkoutMuscle,
                                      }
                                    : curr
                                )
                              }
                            >
                              {[
                                "Chest",
                                "Back",
                                "Legs",
                                "Shoulders",
                                "Arms",
                                "Neck",
                                "Core",
                                "Cardio",
                                "Full Body",
                              ].map((m) => (
                                <option key={m} value={m}>
                                  {m}
                                </option>
                              ))}
                            </Select>
                          </div>
                        </div>
                      );
                    })()}

                    <div className="grid grid-cols-2 gap-[var(--spacing-md)] sm:grid-cols-4">
                      <Input
                        label="Sets"
                        type="number"
                        min={1}
                        placeholder="—"
                        value={draft.sets}
                        onChange={(e) =>
                          updateDraft(draft.draftId, (curr) =>
                            curr.module === "workout"
                              ? { ...curr, sets: e.target.value }
                              : curr
                          )
                        }
                      />
                      <Input
                        label="Reps"
                        type="number"
                        min={1}
                        placeholder="—"
                        value={draft.reps}
                        onChange={(e) =>
                          updateDraft(draft.draftId, (curr) =>
                            curr.module === "workout"
                              ? { ...curr, reps: e.target.value }
                              : curr
                          )
                        }
                      />
                      <Input
                        label="Weight (kg)"
                        type="number"
                        step="0.5"
                        min={0}
                        placeholder="—"
                        value={draft.weightKg}
                        onChange={(e) =>
                          updateDraft(draft.draftId, (curr) =>
                            curr.module === "workout"
                              ? { ...curr, weightKg: e.target.value }
                              : curr
                          )
                        }
                      />
                      <Input
                        label="Duration (min)"
                        type="number"
                        min={1}
                        placeholder="—"
                        value={draft.durationMin}
                        onChange={(e) =>
                          updateDraft(draft.draftId, (curr) =>
                            curr.module === "workout"
                              ? { ...curr, durationMin: e.target.value }
                              : curr
                          )
                        }
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)] border-t border-[var(--border-secondary)] pt-[var(--spacing-md)]">
                      {fitnessData.activeWorkout ? (
                        <label className="flex items-center gap-[var(--spacing-sm)] type-text-xs-medium text-[var(--text-secondary)] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.appendToActive}
                            onChange={(e) =>
                              updateDraft(draft.draftId, (curr) =>
                                curr.module === "workout"
                                  ? { ...curr, appendToActive: e.target.checked }
                                  : curr
                              )
                            }
                            className="h-4 w-4 accent-[var(--bg-brand-solid)]"
                          />
                          <span>
                            Append to active session (
                            {fitnessData.activeWorkout.name})
                          </span>
                        </label>
                      ) : (
                        <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                          {draft.muscleGroup === "Cardio" ||
                          (draft.durationMin &&
                            !draft.sets &&
                            !draft.reps &&
                            !draft.weightKg)
                            ? "Logs to Cardio History"
                            : "Logs quick workout session & checks PRs"}
                        </span>
                      )}

                      <Button
                        size="sm"
                        hierarchy="primary"
                        onClick={() => handleSaveSingleDraft(draft)}
                        iconLeading={
                          <CheckCircle2
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
                        }
                      >
                        Save Workout
                      </Button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
