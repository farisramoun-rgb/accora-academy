/**
 * Provider-neutral AI types.
 *
 * The tutor is written against this interface, not against one vendor's SDK, so a second
 * provider can be added later without touching the route, the limit enforcement, or the UI.
 * `lib/ai/experiential-labs.ts` is the only implementation today.
 */

export type AiRole = "system" | "user" | "assistant" | "tool";

export interface AiToolCall {
  id: string;
  name: string;
  /** Raw JSON string as returned by the provider. */
  arguments: string;
}

export interface AiProviderMessage {
  role: AiRole;
  content: string | null;
  /** Assistant turns that requested tools. */
  toolCalls?: AiToolCall[];
  /** Set on `role: "tool"` messages to pair the result with its call. */
  toolCallId?: string;
  /** Optional image attachment (data URL) on a user message. */
  imageDataUrl?: string;
}

export interface AiToolDefinition {
  name: string;
  description: string;
  /** JSON Schema for the tool arguments (type: "object", …). */
  parameters: Record<string, unknown>;
}

export interface AiChatRequest {
  model: string;
  messages: AiProviderMessage[];
  tools?: AiToolDefinition[];
  maxOutputTokens: number;
  temperature?: number;
  /** Wall-clock budget for the whole call, retries included. */
  timeoutMs: number;
}

export interface AiUsageStats {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface AiChatResponse {
  content: string;
  toolCalls: AiToolCall[];
  usage: AiUsageStats;
  finishReason?: string;
  providerRequestId?: string;
  model: string;
  warnings: string[];
}

export type AiProviderErrorCode =
  | "auth"
  | "model_not_allowed"
  | "rate_limit"
  | "quota_exhausted"
  | "timeout"
  | "unavailable"
  | "invalid_response"
  | "network"
  | "bad_request"
  | "disabled"
  | "unknown";

/** An error safe to classify and translate into a student-facing message. `message` is
 *  internal-only and may contain provider text; routes must use `code`/`safeMessage`. */
export class AiProviderError extends Error {
  readonly code: AiProviderErrorCode;
  readonly status?: number;
  readonly retryable: boolean;
  readonly retryAfterSeconds?: number;

  constructor(
    code: AiProviderErrorCode,
    message: string,
    options: { status?: number; retryable?: boolean; retryAfterSeconds?: number } = {},
  ) {
    super(message);
    this.name = "AiProviderError";
    this.code = code;
    this.status = options.status;
    this.retryable = options.retryable ?? false;
    this.retryAfterSeconds = options.retryAfterSeconds;
  }
}

/** Student-safe copy. Never include provider internals, keys, org ids, or raw error bodies. */
export function aiErrorMessage(code: AiProviderErrorCode | "busy" | "input_too_long" | "daily_limit"): string {
  switch (code) {
    case "quota_exhausted":
    case "daily_limit":
      return "The AI tutor's free allowance has been reached. You can keep using the rest of Accora Academy and try the tutor again after the daily reset.";
    case "rate_limit":
      return "The AI tutor is receiving too many requests right now. Please wait a moment and try again.";
    case "timeout":
      return "The AI tutor took too long to answer. Please try again — shorter questions usually complete faster.";
    case "auth":
    case "model_not_allowed":
    case "disabled":
      return "The AI tutor is temporarily unavailable. Your studies are unaffected — please try again later.";
    case "unavailable":
    case "network":
      return "The AI tutor can't be reached right now. Please check your connection and try again.";
    case "invalid_response":
      return "The AI tutor didn't return a usable answer. Please try again.";
    case "bad_request":
      return "That request couldn't be processed. Please rephrase your question and try again.";
    case "busy":
      return "The AI tutor is helping other students right now. Please try again in a moment.";
    case "input_too_long":
      return "Your question is longer than the tutor can accept in one message. Please shorten it (or split it into parts) and try again.";
    default:
      return "Something went wrong while answering. Please try again.";
  }
}

export interface AiStreamHandlers {
  /** Called with each content delta as it arrives (streaming only). */
  onToken?: (text: string) => void;
}

export interface AiProvider {
  readonly id: string;
  chat(request: AiChatRequest): Promise<AiChatResponse>;
  /**
   * Optional streaming variant: tokens are delivered via `handlers.onToken` as they arrive,
   * and the promise resolves with the complete response (same shape as `chat`). Providers
   * without it fall back to buffered `chat` at the service layer. Once any token has been
   * emitted, failures are never retried internally (partial output cannot be re-sent).
   */
  chatStream?(request: AiChatRequest, handlers?: AiStreamHandlers): Promise<AiChatResponse>;
}

/** Rough token estimate used for pre-flight budgets and reservations. Deliberately
 *  conservative for English prose/code: ~4 characters per token. */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}
