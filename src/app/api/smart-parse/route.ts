import { NextResponse } from "next/server";
import {
  buildSmartAssistantPrompt,
  validateSmartParseBatchResult,
} from "@/lib/smart-entry-parser";
import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_MODEL,
  resolveAiCredentials,
  sanitizeModelId,
} from "@/lib/smart-parse-server";

interface SmartParseRequestBody {
  input?: string;
  provider?: "gemini" | "openai";
  model?: string;
  customApiKey?: string;
}

function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error("No valid JSON object found in model output");
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as SmartParseRequestBody;
    const input = typeof body.input === "string" ? body.input.trim() : "";

    if (!input) {
      return NextResponse.json(
        { configured: false, result: null, error: "Input text is required." },
        { status: 400 }
      );
    }

    const prompt = buildSmartAssistantPrompt(input);
    const { target, apiKey } = resolveAiCredentials({
      provider: body.provider,
      customApiKey: body.customApiKey,
    });

    if (target === "gemini" && apiKey) {
      const selectedModel = sanitizeModelId(body.model, DEFAULT_GEMINI_MODEL);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          selectedModel
        )}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: "application/json",
            },
          }),
        }
      );

      if (!res.ok) {
        let detail = `Gemini API returned ${res.status}`;
        try {
          const errJson = (await res.json()) as {
            error?: { message?: string };
          };
          if (errJson?.error?.message) {
            detail = errJson.error.message;
          }
        } catch {
          // Ignore non-JSON error body
        }
        return NextResponse.json({
          configured: true,
          provider: "gemini",
          model: selectedModel,
          result: null,
          error: detail,
        });
      }

      const payload = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const rawText =
        payload.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      const batch = validateSmartParseBatchResult(extractJsonObject(rawText));
      return NextResponse.json({
        configured: true,
        provider: "gemini",
        model: selectedModel,
        entries: batch.entries,
        result:
          batch.entries[0] ?? {
            module: "unknown",
            error: batch.unknownError ?? "Could not parse input",
          },
      });
    }

    if (target === "openai" && apiKey) {
      const selectedModel = sanitizeModelId(body.model, DEFAULT_OPENAI_MODEL);
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: selectedModel,
          temperature: 0.1,
          response_format: { type: "json_object" },
          messages: [{ role: "user", content: prompt }],
        }),
      });

      if (!res.ok) {
        let detail = `OpenAI API returned ${res.status}`;
        try {
          const errJson = (await res.json()) as {
            error?: { message?: string; code?: string };
          };
          if (errJson?.error?.message) {
            detail = errJson.error.message;
          }
        } catch {
          // Ignore non-JSON error body
        }
        return NextResponse.json({
          configured: true,
          provider: "openai",
          model: selectedModel,
          result: null,
          error: detail,
        });
      }

      const payload = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const rawText = payload.choices?.[0]?.message?.content ?? "";
      const batch = validateSmartParseBatchResult(extractJsonObject(rawText));
      return NextResponse.json({
        configured: true,
        provider: "openai",
        model: selectedModel,
        entries: batch.entries,
        result:
          batch.entries[0] ?? {
            module: "unknown",
            error: batch.unknownError ?? "Could not parse input",
          },
      });
    }

    return NextResponse.json({
      configured: false,
      result: null,
      error: "No AI API key configured.",
    });
  } catch (err) {
    return NextResponse.json({
      configured: false,
      result: null,
      error: err instanceof Error ? err.message : "Failed to parse request",
    });
  }
}
