export type AiProviderId = "gemini" | "openai";

export interface ModelOption {
  id: string;
  label: string;
  provider: AiProviderId;
}

export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
export const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";

export const CURATED_GEMINI_MODELS: ModelOption[] = [
  { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash (Latest)", provider: "gemini" },
  { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash", provider: "gemini" },
  { id: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash Lite", provider: "gemini" },
  { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro", provider: "gemini" },
  { id: "gemini-2.0-flash", label: "Gemini 2.0 Flash", provider: "gemini" },
];

export const CURATED_OPENAI_MODELS: ModelOption[] = [
  { id: "gpt-4o-mini", label: "GPT-4o Mini (Fast & Low Cost)", provider: "openai" },
  { id: "gpt-4.1-mini", label: "GPT-4.1 Mini", provider: "openai" },
  { id: "gpt-4.1-nano", label: "GPT-4.1 Nano", provider: "openai" },
  { id: "gpt-4o", label: "GPT-4o", provider: "openai" },
  { id: "gpt-4.1", label: "GPT-4.1", provider: "openai" },
];

export function sanitizeModelId(raw: unknown, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const cleaned = raw.trim().replace(/^models\//, "");
  if (!cleaned || !/^[a-zA-Z0-9._:-]{2,80}$/.test(cleaned)) {
    return fallback;
  }
  return cleaned;
}

export function resolveAiCredentials(opts: {
  provider?: AiProviderId | "auto";
  customApiKey?: string;
}): {
  target: AiProviderId | null;
  apiKey: string;
  geminiKey: string;
  openaiKey: string;
} {
  const customKey = opts.customApiKey?.trim() ?? "";
  const customLooksOpenAi = customKey.startsWith("sk-");
  const explicitProvider =
    opts.provider === "gemini" || opts.provider === "openai"
      ? opts.provider
      : undefined;

  const geminiKey =
    (customKey &&
    (explicitProvider === "gemini" || (!explicitProvider && !customLooksOpenAi))
      ? customKey
      : "") ||
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_API_KEY?.trim() ||
    "";

  const openaiKey =
    (customKey &&
    (explicitProvider === "openai" || (!explicitProvider && customLooksOpenAi))
      ? customKey
      : "") ||
    process.env.OPENAI_API_KEY?.trim() ||
    "";

  let target: AiProviderId | null = null;
  if (explicitProvider === "gemini") {
    target = geminiKey ? "gemini" : null;
  } else if (explicitProvider === "openai") {
    target = openaiKey ? "openai" : null;
  } else if (geminiKey) {
    target = "gemini";
  } else if (openaiKey) {
    target = "openai";
  }

  return {
    target,
    apiKey: target === "gemini" ? geminiKey : target === "openai" ? openaiKey : "",
    geminiKey,
    openaiKey,
  };
}
