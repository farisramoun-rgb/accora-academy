/**
 * One metered turn: settings → daily reservation → concurrency slot → provider call →
 * usage/error record. Every AI route (tutor, explain, summarize, flashcards, server actions)
 * goes through this function so no code path can silently skip the free-tier guards.
 */

import { logger } from "@/lib/logger";
import {
  AiProviderError,
  type AiUsageStats,
} from "@/lib/ai/provider";
import {
  AiBusyError,
  AiInputTooLongError,
  AiQuotaError,
  getAiSettings,
  getUsageSummary,
  recordAiUsageFailure,
  recordAiUsageSuccess,
  reserveAiUsage,
  resolveModel,
  type AiSettings,
  type AiUsageSummary,
} from "@/lib/ai/usage-limits";
import { withConcurrencySlot } from "@/lib/ai/rate-limit";
import { getActiveProvider, resolveAiModel } from "@/lib/ai/active-provider";

export class AiTutorDisabledError extends Error {
  constructor() {
    super("The AI tutor is disabled by an administrator");
    this.name = "AiTutorDisabledError";
  }
}

export interface MeteredAiOutcome<T> {
  result: T;
  usage: AiUsageStats;
  model: string;
  providerRequestId?: string;
  usedFallback: boolean;
  summary: AiUsageSummary | null;
}

function isFallbackEligible(error: unknown): boolean {
  if (!(error instanceof AiProviderError)) return false;
  return ["unavailable", "network", "timeout", "invalid_response", "rate_limit"].includes(error.code);
}

function failureCode(error: unknown): string {
  if (error instanceof AiProviderError) return error.code;
  if (error instanceof AiQuotaError) return `quota_${error.scope}`;
  if (error instanceof AiBusyError) return "busy";
  if (error instanceof AiInputTooLongError) return "input_too_long";
  if (error instanceof AiTutorDisabledError) return "disabled";
  return "unknown";
}

export async function executeMeteredAi<T>(params: {
  userId: string;
  /** Short feature label stored with the failure, e.g. "tutor", "explain". */
  feature: string;
  estimatedInputTokens: number;
  settings?: AiSettings;
  /** Optional streaming sink forwarded to the service run (token deltas as they arrive). */
  onToken?: (text: string) => void;
  run: (context: { model: string; settings: AiSettings; onToken?: (text: string) => void }) => Promise<{
    result: T;
    usage: AiUsageStats;
    model: string;
    providerRequestId?: string;
  }>;
}): Promise<MeteredAiOutcome<T>> {
  const settings = params.settings ?? (await getAiSettings());
  if (!settings.tutorEnabled) throw new AiTutorDisabledError();

  const primaryModel = resolveModel(settings, false);
  const reservation = await reserveAiUsage({
    userId: params.userId,
    model: resolveAiModel(primaryModel),
    provider: getActiveProvider().id,
    reservedTokens: params.estimatedInputTokens + settings.maxOutputTokens,
    settings,
  });

  const startedAt = Date.now();
  try {
    const outcome = await withConcurrencySlot(settings, async () => {
      try {
        return { ...(await params.run({ model: primaryModel, settings, onToken: params.onToken })), usedFallback: false };
      } catch (error) {
        const fallbackModel = resolveModel(settings, true);
        const canFallback =
          settings.fallbackEnabled &&
          fallbackModel !== primaryModel &&
          isFallbackEligible(error);
        if (!canFallback) throw error;

        logger.warn("AI primary model failed; trying the approved free fallback", {
          feature: params.feature,
          primaryModel,
          fallbackModel,
          code: failureCode(error),
        });
        return { ...(await params.run({ model: fallbackModel, settings, onToken: params.onToken })), usedFallback: true };
      }
    });

    const latencyMs = Date.now() - startedAt;
    await recordAiUsageSuccess({
      id: reservation.id,
      model: outcome.model,
      inputTokens: outcome.usage.inputTokens,
      outputTokens: outcome.usage.outputTokens,
      totalTokens: outcome.usage.totalTokens,
      latencyMs,
      providerRequestId: outcome.providerRequestId,
    });

    // Usage display is informational; never fail an otherwise successful turn for it.
    const summary = await getUsageSummary(params.userId, settings).catch(() => null);

    return {
      result: outcome.result,
      usage: outcome.usage,
      model: outcome.model,
      providerRequestId: outcome.providerRequestId,
      usedFallback: outcome.usedFallback,
      summary,
    };
  } catch (error) {
    await recordAiUsageFailure({
      id: reservation.id,
      errorCode: failureCode(error),
      errorMessage: error instanceof Error ? error.message : String(error),
      latencyMs: Date.now() - startedAt,
    });
    throw error;
  }
}
