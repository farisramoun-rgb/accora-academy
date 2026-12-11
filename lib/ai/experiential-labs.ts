/**
 * Experiential Labs provider (OpenAI-compatible gateway).
 *
 * Free plan only. The account is never allowed to reach a paid model: every model name is
 * checked against `FREE_MODELS` before a request is sent, and no fallback is attempted here.
 * Switching models is an administrator decision (`AiSetting`), not an automatic reaction to an
 * error.
 *
 * Endpoint: POST https://api.experientiallabs.ai/v1/chat/completions
 * Docs: https://docs.experientiallabs.ai/reference/create-chat-completion
 */

import {
  AiProviderError,
  estimateTokens,
  type AiChatRequest,
  type AiChatResponse,
  type AiProvider,
  type AiProviderMessage,
  type AiToolCall,
} from "@/lib/ai/provider";

/** Chat models included in the Free plan. `clef` is a decision endpoint, not a chat model. */
export const FREE_MODELS = ["deepseek-v4.1-flash", "gpt-6-luna"] as const;
export type FreeModel = (typeof FREE_MODELS)[number];
export const DEFAULT_FREE_MODEL: FreeModel = "deepseek-v4.1-flash";

export function isFreeModel(model: string): model is FreeModel {
  return (FREE_MODELS as readonly string[]).includes(model);
}

const DEFAULT_BASE_URL = "https://api.experientiallabs.ai/v1";
const MAX_ATTEMPTS = 3;
const MAX_RETRY_AFTER_SECONDS = 8;

/** Provider codes that mean the account's daily free allowance is gone (never retried). */
const QUOTA_CODES = new Set([
  "free_limit_reached",
  "insufficient_quota",
  "daily_limit_reached",
  "quota_exceeded",
  "billing_hard_limit_reached",
]);

interface ProviderErrorBody {
  code?: string;
  message?: string;
  type?: string;
}

interface OpenAiChoice {
  finish_reason?: string;
  message?: {
    content?: string | Array<{ type?: string; text?: string }> | null;
    tool_calls?: Array<{
      id?: string;
      function?: { name?: string; arguments?: string | Record<string, unknown> };
    }>;
  };
}

interface OpenAiResponse {
  id?: string;
  model?: string;
  choices?: OpenAiChoice[];
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
  warning?: string | { code?: string; message?: string };
  warnings?: Array<string | { code?: string; message?: string }>;
  error?: ProviderErrorBody | string;
  code?: string;
  message?: string;
}

function baseUrl(): string {
  return (process.env.EXPERIENTIAL_LABS_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

function apiKey(): string {
  return process.env.EXPERIENTIAL_LABS_API_KEY || "";
}

function readErrorFields(body: unknown): ProviderErrorBody {
  if (!body || typeof body !== "object") return {};
  const record = body as Record<string, unknown>;
  const raw = record.error;
  if (raw && typeof raw === "object") {
    const error = raw as Record<string, unknown>;
    return {
      code: typeof error.code === "string" ? error.code : undefined,
      message: typeof error.message === "string" ? error.message : undefined,
      type: typeof error.type === "string" ? error.type : undefined,
    };
  }
  return {
    code: typeof record.code === "string" ? record.code : undefined,
    message:
      typeof record.message === "string"
        ? record.message
        : typeof raw === "string"
          ? raw
          : undefined,
  };
}

function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.ceil(seconds);
  const date = Date.parse(value);
  if (Number.isNaN(date)) return undefined;
  return Math.max(0, Math.ceil((date - Date.now()) / 1000));
}

function classifyHttpError(
  status: number,
  fields: ProviderErrorBody,
  retryAfterSeconds?: number,
): AiProviderError {
  const code = fields.code ?? "";
  const detail = fields.message || code || `HTTP ${status}`;

  if (status === 401) {
    return new AiProviderError("auth", detail, { status });
  }
  if (status === 402) {
    // The account is not unlocked for chat yet (Free plan still requires a payment-method
    // verification hold). Never retry and never treat this as a quota/top-up invitation.
    return new AiProviderError("disabled", detail, { status });
  }
  if (status === 403) {
    const modelIssue = /model/i.test(code) || /model/i.test(detail) || code === "model_not_granted";
    return new AiProviderError(modelIssue ? "model_not_allowed" : "auth", detail, { status });
  }
  if (status === 429) {
    if (QUOTA_CODES.has(code) || /free_limit|quota/i.test(code)) {
      return new AiProviderError("quota_exhausted", detail, { status });
    }
    return new AiProviderError("rate_limit", detail, {
      status,
      retryable: true,
      retryAfterSeconds,
    });
  }
  if (status === 404 || status === 400) {
    const modelIssue = /model/i.test(code) || /model_not/i.test(detail);
    return new AiProviderError(modelIssue ? "model_not_allowed" : "bad_request", detail, { status });
  }
  if (status === 408 || status === 504) {
    return new AiProviderError("timeout", detail, { status, retryable: true });
  }
  if (status >= 500) {
    return new AiProviderError("unavailable", detail, {
      status,
      retryable: true,
      retryAfterSeconds,
    });
  }
  return new AiProviderError("unknown", detail, { status });
}

function messageContent(content: AiProviderMessage["content"]): string {
  return content ?? "";
}

function toOpenAiMessage(message: AiProviderMessage) {
  if (message.role === "tool") {
    return {
      role: "tool",
      tool_call_id: message.toolCallId,
      content: messageContent(message.content),
    };
  }
  if (message.role === "assistant" && message.toolCalls && message.toolCalls.length > 0) {
    return {
      role: "assistant",
      content: message.content,
      tool_calls: message.toolCalls.map((call) => ({
        id: call.id,
        type: "function",
        function: { name: call.name, arguments: call.arguments },
      })),
    };
  }
  if (message.role === "user" && message.imageDataUrl) {
    return {
      role: "user",
      content: [
        { type: "text", text: messageContent(message.content) },
        { type: "image_url", image_url: { url: message.imageDataUrl } },
      ],
    };
  }
  return { role: message.role, content: messageContent(message.content) };
}

function responseText(choice: OpenAiChoice | undefined): string {
  const content = choice?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (part && typeof part.text === "string" ? part.text : ""))
      .filter(Boolean)
      .join("\n");
  }
  return "";
}

function responseToolCalls(choice: OpenAiChoice | undefined): AiToolCall[] {
  const calls = choice?.message?.tool_calls ?? [];
  return calls.flatMap((call, index) => {
    const name = call.function?.name;
    if (!name) return [];
    const args = call.function?.arguments;
    return [
      {
        id: call.id || `call_${index}`,
        name,
        arguments: typeof args === "string" ? args : JSON.stringify(args ?? {}),
      },
    ];
  });
}

function notedWarnings(body: OpenAiResponse): string[] {
  const raw = [
    ...(Array.isArray(body.warnings) ? body.warnings : []),
    ...(body.warning ? [body.warning] : []),
  ];
  return raw
    .map((entry) =>
      typeof entry === "string"
        ? entry
        : [entry?.code, entry?.message].filter(Boolean).join(": "),
    )
    .filter((entry): entry is string => Boolean(entry));
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

class ExperientialLabsProvider implements AiProvider {
  readonly id = "experiential-labs";

  async chat(request: AiChatRequest): Promise<AiChatResponse> {
    if (!isFreeModel(request.model)) {
      // Defence in depth: even if a settings row were tampered with, never send a paid model.
      throw new AiProviderError("model_not_allowed", `Model "${request.model}" is not on the free allowlist`);
    }
    const key = apiKey();
    if (!key) {
      throw new AiProviderError("auth", "EXPERIENTIAL_LABS_API_KEY is not configured");
    }

    const deadline = Date.now() + Math.max(5_000, request.timeoutMs);
    const idempotencyKey = crypto.randomUUID();
    let lastError: AiProviderError | null = null;

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      const remaining = deadline - Date.now();
      if (remaining <= 500) break;

      try {
        return await this.callOnce(request, key, remaining, idempotencyKey);
      } catch (error) {
        const providerError =
          error instanceof AiProviderError
            ? error
            : new AiProviderError("network", error instanceof Error ? error.message : String(error), {
                retryable: true,
              });
        lastError = providerError;

        const attemptsLeft = attempt < MAX_ATTEMPTS - 1;
        // Never retry quota, auth, model, malformed-response or bad-request failures.
        if (!providerError.retryable || !attemptsLeft) throw providerError;

        // Rate limits: only retry when the server tells us the wait is short (or absent).
        if (providerError.code === "rate_limit") {
          const wait = providerError.retryAfterSeconds;
          if (wait !== undefined && wait > MAX_RETRY_AFTER_SECONDS) throw providerError;
        }

        const backoff = Math.min(400 * 2 ** attempt, 2_000);
        const retryAfterMs =
          providerError.retryAfterSeconds !== undefined
            ? providerError.retryAfterSeconds * 1_000
            : 0;
        const waitMs = Math.min(Math.max(backoff, retryAfterMs), Math.max(0, deadline - Date.now() - 500));
        if (waitMs <= 0) throw providerError;
        await sleep(waitMs);
      }
    }

    throw lastError ?? new AiProviderError("timeout", "AI request exceeded its time budget", { retryable: true });
  }

  private async callOnce(
    request: AiChatRequest,
    key: string,
    timeoutMs: number,
    idempotencyKey: string,
  ): Promise<AiChatResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const body = {
      model: request.model,
      messages: request.messages.map((message) => toOpenAiMessage(message)),
      max_tokens: request.maxOutputTokens,
      temperature: request.temperature ?? 0.7,
      stream: false,
      ...(request.tools && request.tools.length > 0
        ? {
            tools: request.tools.map((tool) => ({
              type: "function",
              function: {
                name: tool.name,
                description: tool.description,
                parameters: tool.parameters,
              },
            })),
            tool_choice: "auto",
          }
        : {}),
    };

    let response: Response;
    try {
      response = await fetch(`${baseUrl()}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          Accept: "application/json",
          // Reused across this provider's internal retries so an at-least-once delivery cannot
          // bill/execute the same turn twice.
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (error) {
      if (controller.signal.aborted) {
        throw new AiProviderError("timeout", "AI request timed out", { retryable: true });
      }
      throw new AiProviderError(
        "network",
        error instanceof Error ? error.message : "Network request failed",
        { retryable: true },
      );
    } finally {
      clearTimeout(timer);
    }

    const retryAfter = parseRetryAfter(response.headers.get("retry-after"));
    const raw = await response.text();
    let parsed: OpenAiResponse = {};
    try {
      parsed = raw ? (JSON.parse(raw) as OpenAiResponse) : {};
    } catch {
      parsed = {};
    }

    if (!response.ok) {
      throw classifyHttpError(response.status, readErrorFields(parsed), retryAfter);
    }

    const choice = parsed.choices?.[0];
    const content = responseText(choice);
    const toolCalls = responseToolCalls(choice);

    if (!choice) {
      throw new AiProviderError("invalid_response", "Provider returned no completion choices");
    }
    if (!content.trim() && toolCalls.length === 0 && parsed.error) {
      throw classifyHttpError(response.status, readErrorFields(parsed), retryAfter);
    }
    if (!content.trim() && toolCalls.length === 0) {
      throw new AiProviderError("invalid_response", "Provider returned an empty completion", {
        status: response.status,
      });
    }

    const fallbackInput = estimateTokens(
      request.messages.map((message) => messageContent(message.content)).join("\n"),
    );
    const fallbackOutput = estimateTokens(content);

    return {
      content,
      toolCalls,
      usage: {
        inputTokens: parsed.usage?.prompt_tokens ?? fallbackInput,
        outputTokens: parsed.usage?.completion_tokens ?? fallbackOutput,
        totalTokens:
          parsed.usage?.total_tokens ??
          (parsed.usage?.prompt_tokens ?? fallbackInput) +
            (parsed.usage?.completion_tokens ?? fallbackOutput),
      },
      finishReason: choice.finish_reason,
      providerRequestId: parsed.id,
      model: parsed.model ?? request.model,
      warnings: notedWarnings(parsed),
    };
  }
}

export const experientialLabs = new ExperientialLabsProvider();

/** Tool definition for the tutor's optional Brave-backed web search. */
export const WEB_SEARCH_TOOL = {
  name: "web_search",
  description:
    "Search the public web for current, authoritative information (standards updates, regulator announcements, professional-body guidance). Use it ONLY when the question goes beyond the course content in your system prompt — that content always takes precedence.",
  parameters: {
    type: "object",
    properties: {
      query: { type: "string", description: "A precise web search query" },
    },
    required: ["query"],
    additionalProperties: false,
  },
} as const;
