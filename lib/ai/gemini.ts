/**
 * Gemini provider (OpenAI-compatible gateway, Google AI Studio free tier).
 *
 * Free tier only. The tutor is never allowed to reach a paid model: the single free-tier
 * model is checked against `FREE_MODELS` before a request is sent, and no fallback is
 * attempted here. Selecting this provider is an administrator decision (`AI_PROVIDER`),
 * not an automatic reaction to an error.
 *
 * Endpoint: POST https://generativelanguage.googleapis.com/v1beta/openai/chat/completions
 * Free tier (AI Studio): `gemini-3.5-flash-lite` with a daily token allowance; quota exhaustion
 * (429 with quota/limit codes) is classified `quota_exhausted` so students see the standard
 * free-allowance message. Key: `GEMINI_API_KEY` from Google AI Studio (server-side only).
 * Note (verified live 2026-12-13): `gemini-2.5-flash` now 404s for new users, and the
 * `gemini-flash-latest` alias routed to a saturated backend (~80s TTFT) — do not allowlist it.
 */

import {
  AiProviderError,
  estimateTokens,
  type AiChatRequest,
  type AiChatResponse,
  type AiProvider,
  type AiProviderMessage,
  type AiStreamHandlers,
  type AiToolCall,
} from "@/lib/ai/provider";

/** The one model on the AI Studio free tier used for the tutor. Paid models are never sent. */
export const FREE_MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite-preview"] as const;
export type FreeModel = (typeof FREE_MODELS)[number];
export const DEFAULT_FREE_MODEL: FreeModel = "gemini-3.5-flash-lite";
/** Secondary free model retried once when the primary's daily free quota is exhausted. */
const FALLBACK_FREE_MODEL: FreeModel = "gemini-3.1-flash-lite-preview";

export function isFreeModel(model: string): model is FreeModel {
  return (FREE_MODELS as readonly string[]).includes(model);
}

const DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
const MAX_ATTEMPTS = 3;
const MAX_RETRY_AFTER_SECONDS = 8;

/** Provider codes that mean the daily free allowance is gone (never retried). */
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
  return (process.env.GEMINI_API_BASE || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

function apiKey(): string {
  return process.env.GEMINI_API_KEY || "";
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
    // No funded balance / gated account: never retry and never treat this as a top-up invitation.
    return new AiProviderError("disabled", detail, { status });
  }
  if (status === 403) {
    const modelIssue = /model/i.test(code) || /model/i.test(detail) || code === "model_not_granted";
    return new AiProviderError(modelIssue ? "model_not_allowed" : "auth", detail, { status });
  }
  if (status === 429) {
    if (QUOTA_CODES.has(code) || /free_limit|quota|daily|token/i.test(`${code} ${detail}`)) {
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

class GeminiProvider implements AiProvider {
  readonly id = "gemini";

  async chat(request: AiChatRequest): Promise<AiChatResponse> {
    try {
      return await this.chatOnce(request);
    } catch (error) {
      // Free-tier quota on the primary model: retry once on the secondary free model.
      // Both models are free-tier only; paid models are never reachable from here.
      if (
        error instanceof AiProviderError &&
        error.code === "quota_exhausted" &&
        request.model === DEFAULT_FREE_MODEL
      ) {
        return this.chatOnce({ ...request, model: FALLBACK_FREE_MODEL });
      }
      throw error;
    }
  }

  private async chatOnce(request: AiChatRequest): Promise<AiChatResponse> {
    if (!isFreeModel(request.model)) {
      // Defence in depth: even if a settings row were tampered with, never send a paid model.
      throw new AiProviderError("model_not_allowed", `Model "${request.model}" is not on the free allowlist`);
    }
    const key = apiKey();
    if (!key) {
      throw new AiProviderError("auth", "GEMINI_API_KEY is not configured");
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

  async chatStream(request: AiChatRequest, handlers: AiStreamHandlers = {}): Promise<AiChatResponse> {
    try {
      return await this.chatStreamOnce(request, handlers);
    } catch (error) {
      // Quota errors are classified from the HTTP response before any token is emitted,
      // so falling back here can never duplicate already-streamed output.
      if (
        error instanceof AiProviderError &&
        error.code === "quota_exhausted" &&
        request.model === DEFAULT_FREE_MODEL
      ) {
        return this.chatStreamOnce({ ...request, model: FALLBACK_FREE_MODEL }, handlers);
      }
      throw error;
    }
  }

  private async chatStreamOnce(request: AiChatRequest, handlers: AiStreamHandlers = {}): Promise<AiChatResponse> {
    if (!isFreeModel(request.model)) {
      throw new AiProviderError("model_not_allowed", `Model "${request.model}" is not on the free allowlist`);
    }
    const key = apiKey();
    if (!key) {
      throw new AiProviderError("auth", "GEMINI_API_KEY is not configured");
    }

    const deadline = Date.now() + Math.max(5_000, request.timeoutMs);
    const idempotencyKey = crypto.randomUUID();
    let lastError: AiProviderError | null = null;
    let emittedAny = false;

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      const remaining = deadline - Date.now();
      if (remaining <= 500) break;

      try {
        return await this.callStreamOnce(request, key, remaining, idempotencyKey, (text) => {
          emittedAny = true;
          handlers.onToken?.(text);
        });
      } catch (error) {
        const providerError =
          error instanceof AiProviderError
            ? error
            : new AiProviderError("network", error instanceof Error ? error.message : String(error), {
                retryable: true,
              });
        lastError = providerError;

        // Partial output was already shown to the student; never silently re-send it.
        if (emittedAny) throw providerError;

        const attemptsLeft = attempt < MAX_ATTEMPTS - 1;
        if (!providerError.retryable || !attemptsLeft) throw providerError;

        if (providerError.code === "rate_limit") {
          const wait = providerError.retryAfterSeconds;
          if (wait !== undefined && wait > MAX_RETRY_AFTER_SECONDS) throw providerError;
        }

        const backoff = Math.min(400 * 2 ** attempt, 2_000);
        const retryAfterMs =
          providerError.retryAfterSeconds !== undefined ? providerError.retryAfterSeconds * 1_000 : 0;
        const waitMs = Math.min(Math.max(backoff, retryAfterMs), Math.max(0, deadline - Date.now() - 500));
        if (waitMs <= 0) throw providerError;
        await sleep(waitMs);
      }
    }

    throw lastError ?? new AiProviderError("timeout", "AI request exceeded its time budget", { retryable: true });
  }

  private async callStreamOnce(
    request: AiChatRequest,
    key: string,
    timeoutMs: number,
    idempotencyKey: string,
    onToken: (text: string) => void,
  ): Promise<AiChatResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const body = {
      model: request.model,
      messages: request.messages.map((message) => toOpenAiMessage(message)),
      max_tokens: request.maxOutputTokens,
      temperature: request.temperature ?? 0.7,
      stream: true,
      stream_options: { include_usage: true },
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
          Accept: "text/event-stream",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (error) {
      clearTimeout(timer);
      if (controller.signal.aborted) {
        throw new AiProviderError("timeout", "AI request timed out", { retryable: true });
      }
      throw new AiProviderError(
        "network",
        error instanceof Error ? error.message : "Network request failed",
        { retryable: true },
      );
    }

    try {
      const retryAfter = parseRetryAfter(response.headers.get("retry-after"));

      if (!response.ok) {
        const raw = await response.text();
        let parsed: OpenAiResponse = {};
        try {
          parsed = raw ? (JSON.parse(raw) as OpenAiResponse) : {};
        } catch {
          parsed = {};
        }
        throw classifyHttpError(response.status, readErrorFields(parsed), retryAfter);
      }

      // Fallback: a gateway that ignores `stream` returns one buffered JSON body.
      if (!response.body) {
        const raw = await response.text();
        let parsed: OpenAiResponse = {};
        try {
          parsed = raw ? (JSON.parse(raw) as OpenAiResponse) : {};
        } catch {
          parsed = {};
        }
        const choice = parsed.choices?.[0];
        const content = responseText(choice);
        const toolCalls = responseToolCalls(choice);
        if (!choice) {
          throw new AiProviderError("invalid_response", "Provider returned no completion choices");
        }
        if (!content.trim() && toolCalls.length === 0) {
          throw new AiProviderError("invalid_response", "Provider returned an empty completion", {
            status: response.status,
          });
        }
        if (content) onToken(content);
        return this.finishStream(request, parsed, content, toolCalls, choice.finish_reason);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let content = "";
      let finishReason: string | undefined;
      let providerId: string | undefined;
      let usage: OpenAiResponse["usage"];
      let chunkError: ProviderErrorBody | undefined;
      const toolAcc = new Map<number, { id: string; name: string; args: string }>();

      const handleLine = (line: string) => {
        if (!line.startsWith("data:")) return;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") return;
        let chunk: OpenAiResponse & { choices?: Array<OpenAiChoice & { delta?: OpenAiChoice["message"] & { tool_calls?: Array<{ index?: number; id?: string; function?: { name?: string; arguments?: string } }> } }> };
        try {
          chunk = JSON.parse(payload);
        } catch {
          return;
        }
        if (chunk.id && !providerId) providerId = chunk.id;
        if (chunk.usage) usage = chunk.usage;
        if (chunk.error && !chunkError) {
          chunkError = typeof chunk.error === "string" ? { message: chunk.error } : chunk.error;
        }
        const choice = chunk.choices?.[0];
        if (!choice) return;
        if (choice.finish_reason) finishReason = choice.finish_reason;
        const delta = choice.delta;
        if (delta) {
          if (typeof delta.content === "string" && delta.content) {
            content += delta.content;
            onToken(delta.content);
          }
          for (const frag of delta.tool_calls ?? []) {
            const idx = frag.index ?? toolAcc.size;
            const entry = toolAcc.get(idx) ?? { id: "", name: "", args: "" };
            if (frag.id) entry.id = frag.id;
            if (frag.function?.name) entry.name += frag.function.name;
            if (frag.function?.arguments) entry.args += frag.function.arguments;
            toolAcc.set(idx, entry);
          }
        }
      };

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let nl = buffer.indexOf("\n");
        while (nl >= 0) {
          handleLine(buffer.slice(0, nl).trim());
          buffer = buffer.slice(nl + 1);
          nl = buffer.indexOf("\n");
        }
      }
      if (buffer.trim()) handleLine(buffer.trim());

      const toolCalls: AiToolCall[] = [...toolAcc.entries()]
        .sort((a, b) => a[0] - b[0])
        .flatMap(([, entry], i) => (entry.name ? [{ id: entry.id || `call_${i}`, name: entry.name, arguments: entry.args || "{}" }] : []));

      if (!content.trim() && toolCalls.length === 0) {
        if (chunkError) throw classifyHttpError(response.status, chunkError, retryAfter);
        throw new AiProviderError("invalid_response", "Provider returned an empty completion", {
          status: response.status,
        });
      }

      return this.finishStream(
        request,
        { id: providerId, usage },
        content,
        toolCalls,
        finishReason,
      );
    } catch (error) {
      if (controller.signal.aborted && !(error instanceof AiProviderError)) {
        throw new AiProviderError("timeout", "AI request timed out", { retryable: true });
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  private finishStream(
    request: AiChatRequest,
    parsed: OpenAiResponse,
    content: string,
    toolCalls: AiToolCall[],
    finishReason?: string,
  ): AiChatResponse {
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
      finishReason,
      providerRequestId: parsed.id,
      // See callOnce: never propagate the gateway's backend variant id.
      model: request.model,
      warnings: notedWarnings(parsed),
    };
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
      // Return the requested model, never a gateway-reported variant id, so follow-up
      // turns stay on the free allowlist.
      model: request.model,
      warnings: notedWarnings(parsed),
    };
  }
}

export const gemini = new GeminiProvider();

