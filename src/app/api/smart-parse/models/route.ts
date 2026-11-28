import { NextResponse } from "next/server";
import {
  CURATED_GEMINI_MODELS,
  CURATED_OPENAI_MODELS,
  resolveAiCredentials,
  type AiProviderId,
  type ModelOption,
} from "@/lib/smart-parse-server";

interface ModelsRequestBody {
  provider?: AiProviderId | "auto";
  customApiKey?: string;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as ModelsRequestBody;
    const { target, apiKey } = resolveAiCredentials({
      provider: body.provider,
      customApiKey: body.customApiKey,
    });

    if (!target || !apiKey) {
      const fallbackModels =
        body.provider === "openai"
          ? CURATED_OPENAI_MODELS
          : body.provider === "gemini"
          ? CURATED_GEMINI_MODELS
          : [...CURATED_GEMINI_MODELS, ...CURATED_OPENAI_MODELS];

      return NextResponse.json({
        configured: false,
        live: false,
        provider: target,
        models: fallbackModels,
        error: "No API key configured to fetch live models.",
      });
    }

    if (target === "gemini") {
      const res = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models?pageSize=100",
        {
          headers: {
            "x-goog-api-key": apiKey,
          },
        }
      );

      if (!res.ok) {
        let detail = `Gemini returned ${res.status}`;
        try {
          const errJson = (await res.json()) as {
            error?: { message?: string };
          };
          if (errJson?.error?.message) detail = errJson.error.message;
        } catch {
          // Ignore non-JSON errors
        }
        return NextResponse.json({
          configured: true,
          live: false,
          provider: "gemini",
          models: CURATED_GEMINI_MODELS,
          error: detail,
        });
      }

      const data = (await res.json()) as {
        models?: Array<{
          name?: string;
          displayName?: string;
          supportedGenerationMethods?: string[];
        }>;
      };

      const liveModels: ModelOption[] = (data.models ?? [])
        .filter(
          (m) =>
            m.name &&
            m.name.includes("gemini") &&
            (m.supportedGenerationMethods ?? []).includes("generateContent")
        )
        .map((m) => {
          const id = (m.name ?? "").replace(/^models\//, "");
          return {
            id,
            label: m.displayName ? `${m.displayName} (${id})` : id,
            provider: "gemini" as const,
          };
        })
        .sort((a, b) => b.id.localeCompare(a.id));

      return NextResponse.json({
        configured: true,
        live: liveModels.length > 0,
        provider: "gemini",
        models: liveModels.length > 0 ? liveModels : CURATED_GEMINI_MODELS,
      });
    }

    // OpenAI live model list
    const res = await fetch("https://api.openai.com/v1/models", {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });

    if (!res.ok) {
      let detail = `OpenAI returned ${res.status}`;
      try {
        const errJson = (await res.json()) as {
          error?: { message?: string };
        };
        if (errJson?.error?.message) detail = errJson.error.message;
      } catch {
        // Ignore non-JSON errors
      }
      return NextResponse.json({
        configured: true,
        live: false,
        provider: "openai",
        models: CURATED_OPENAI_MODELS,
        error: detail,
      });
    }

    const data = (await res.json()) as {
      data?: Array<{ id?: string }>;
    };

    const excludedKeywords = [
      "embedding",
      "tts",
      "whisper",
      "dall-e",
      "moderation",
      "audio",
      "realtime",
      "transcribe",
      "search",
      "image",
      "codex",
    ];

    const liveModels: ModelOption[] = (data.data ?? [])
      .map((m) => m.id ?? "")
      .filter(
        (id) =>
          Boolean(id) &&
          (/^(gpt-|o1|o3|o4)/.test(id)) &&
          !excludedKeywords.some((kw) => id.toLowerCase().includes(kw))
      )
      .sort((a, b) => b.localeCompare(a))
      .map((id) => ({
        id,
        label: id,
        provider: "openai" as const,
      }));

    return NextResponse.json({
      configured: true,
      live: liveModels.length > 0,
      provider: "openai",
      models: liveModels.length > 0 ? liveModels : CURATED_OPENAI_MODELS,
    });
  } catch (err) {
    return NextResponse.json({
      configured: false,
      live: false,
      provider: null,
      models: [...CURATED_GEMINI_MODELS, ...CURATED_OPENAI_MODELS],
      error: err instanceof Error ? err.message : "Failed to load models",
    });
  }
}
