/**
 * AI Tutor usage limits and metering.
 *
 * Two layers of protection:
 *   1. Application caps (this file) — per-student and global requests/tokens per UTC day.
 *      A row is written to `AiUsage` *before* the provider call, so concurrent requests cannot
 *      all pass the same pre-check. Failed calls keep their request slot but release their
 *      token reservation.
 *   2. The provider's own Free-plan limits (10 RPM / 250K TPM / 1M tokens per day) — surfaced
 *      to admins through provider errors; never relied on as the only guard.
 *
 * All values are administrator-configurable (`AiSetting`, edited at /admin/ai-controls) and
 * fall back to the AI_* environment variables. Nothing here trusts a client-supplied id,
 * counter, or model.
 */

import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import {
  DEFAULT_FREE_MODEL,
  FREE_MODELS,
  isFreeModel,
  type FreeModel,
} from "@/lib/ai/experiential-labs";

export interface AiSettings {
  tutorEnabled: boolean;
  model: FreeModel;
  fallbackEnabled: boolean;
  fallbackModel: FreeModel;
  perStudentDailyRequests: number;
  perStudentDailyTokens: number;
  maxInputTokens: number;
  maxOutputTokens: number;
  globalDailyRequests: number;
  globalDailyTokens: number;
  maxConcurrent: number;
  requestTimeoutMs: number;
}

function envInt(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name];
  const value = raw ? Number.parseInt(raw, 10) : Number.NaN;
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function envBool(name: string, fallback: boolean): boolean {
  const raw = process.env[name]?.toLowerCase();
  if (raw === "true" || raw === "1") return true;
  if (raw === "false" || raw === "0") return false;
  return fallback;
}

function envModel(name: string, fallback: FreeModel): FreeModel {
  const raw = process.env[name];
  return raw && isFreeModel(raw) ? raw : fallback;
}

export const AI_DEFAULTS: AiSettings = {
  tutorEnabled: envBool("AI_TUTOR_ENABLED", true),
  model: envModel("AI_MODEL", DEFAULT_FREE_MODEL),
  fallbackEnabled: envBool("AI_FALLBACK_ENABLED", false),
  fallbackModel: envModel("AI_FALLBACK_MODEL", "gpt-6-luna"),
  perStudentDailyRequests: envInt("AI_PER_STUDENT_DAILY_REQUESTS", 30, 1, 10_000),
  perStudentDailyTokens: envInt("AI_PER_STUDENT_DAILY_TOKENS", 100_000, 256, 1_000_000),
  maxInputTokens: envInt("AI_MAX_INPUT_TOKENS", 4_000, 256, 32_000),
  maxOutputTokens: envInt("AI_MAX_OUTPUT_TOKENS", 1_000, 64, 8_000),
  globalDailyRequests: envInt("AI_GLOBAL_DAILY_REQUESTS", 500, 1, 100_000),
  globalDailyTokens: envInt("AI_GLOBAL_DAILY_TOKENS", 900_000, 256, 1_000_000),
  maxConcurrent: envInt("AI_MAX_CONCURRENT", 5, 1, 50),
  requestTimeoutMs: envInt("AI_REQUEST_TIMEOUT_MS", 45_000, 5_000, 120_000),
};

export const AI_LIMIT_BOUNDS = {
  perStudentDailyRequests: { min: 1, max: 10_000 },
  perStudentDailyTokens: { min: 256, max: 1_000_000 },
  maxInputTokens: { min: 256, max: 32_000 },
  maxOutputTokens: { min: 64, max: 8_000 },
  globalDailyRequests: { min: 1, max: 100_000 },
  globalDailyTokens: { min: 256, max: 1_000_000 },
  maxConcurrent: { min: 1, max: 50 },
  requestTimeoutMs: { min: 5_000, max: 120_000 },
} as const;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sanitizeModel(value: string | undefined, fallback: FreeModel): FreeModel {
  if (value && isFreeModel(value)) return value;
  if (value) logger.warn("AI settings contained a non-free model; using default", { model: value });
  return fallback;
}

/** Merge the singleton settings row over env defaults. A missing row is normal: the tutor
 *  runs on env defaults until an administrator saves the form. */
export async function getAiSettings(): Promise<AiSettings> {
  let row: Awaited<ReturnType<typeof prisma.aiSetting.findUnique>> = null;
  try {
    row = await prisma.aiSetting.findUnique({ where: { id: "global" } });
  } catch (error) {
    // Settings are a safety layer, not a prerequisite for reading the row. Defaults keep the
    // tutor usable; the reservation step will fail closed if the database is actually down.
    logger.warn("Failed to load AiSetting; using environment defaults", {
      detail: error instanceof Error ? error.message : String(error),
    });
  }

  return {
    tutorEnabled: row?.tutorEnabled ?? AI_DEFAULTS.tutorEnabled,
    model: sanitizeModel(row?.model, AI_DEFAULTS.model),
    fallbackEnabled: row?.fallbackEnabled ?? AI_DEFAULTS.fallbackEnabled,
    fallbackModel: sanitizeModel(row?.fallbackModel, AI_DEFAULTS.fallbackModel),
    perStudentDailyRequests: clamp(
      row?.perStudentDailyRequests ?? AI_DEFAULTS.perStudentDailyRequests,
      AI_LIMIT_BOUNDS.perStudentDailyRequests.min,
      AI_LIMIT_BOUNDS.perStudentDailyRequests.max,
    ),
    perStudentDailyTokens: clamp(
      row?.perStudentDailyTokens ?? AI_DEFAULTS.perStudentDailyTokens,
      AI_LIMIT_BOUNDS.perStudentDailyTokens.min,
      AI_LIMIT_BOUNDS.perStudentDailyTokens.max,
    ),
    maxInputTokens: clamp(
      row?.maxInputTokens ?? AI_DEFAULTS.maxInputTokens,
      AI_LIMIT_BOUNDS.maxInputTokens.min,
      AI_LIMIT_BOUNDS.maxInputTokens.max,
    ),
    maxOutputTokens: clamp(
      row?.maxOutputTokens ?? AI_DEFAULTS.maxOutputTokens,
      AI_LIMIT_BOUNDS.maxOutputTokens.min,
      AI_LIMIT_BOUNDS.maxOutputTokens.max,
    ),
    globalDailyRequests: clamp(
      row?.globalDailyRequests ?? AI_DEFAULTS.globalDailyRequests,
      AI_LIMIT_BOUNDS.globalDailyRequests.min,
      AI_LIMIT_BOUNDS.globalDailyRequests.max,
    ),
    globalDailyTokens: clamp(
      row?.globalDailyTokens ?? AI_DEFAULTS.globalDailyTokens,
      AI_LIMIT_BOUNDS.globalDailyTokens.min,
      AI_LIMIT_BOUNDS.globalDailyTokens.max,
    ),
    maxConcurrent: clamp(
      row?.maxConcurrent ?? AI_DEFAULTS.maxConcurrent,
      AI_LIMIT_BOUNDS.maxConcurrent.min,
      AI_LIMIT_BOUNDS.maxConcurrent.max,
    ),
    requestTimeoutMs: clamp(
      row?.requestTimeoutMs ?? AI_DEFAULTS.requestTimeoutMs,
      AI_LIMIT_BOUNDS.requestTimeoutMs.min,
      AI_LIMIT_BOUNDS.requestTimeoutMs.max,
    ),
  };
}

/** UTC day key. The provider resets at 00:00 UTC, so the application caps must use the same
 *  boundary; local-midnight windows would misalign by hours. */
export function dayKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function nextUtcReset(date: Date = new Date()): string {
  const next = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1));
  return next.toISOString();
}

export type AiQuotaScope =
  | "student_requests"
  | "student_tokens"
  | "global_requests"
  | "global_tokens";

export class AiQuotaError extends Error {
  readonly scope: AiQuotaScope;
  readonly retryAt: string;

  constructor(scope: AiQuotaScope) {
    super(`AI quota exceeded: ${scope}`);
    this.name = "AiQuotaError";
    this.scope = scope;
    this.retryAt = nextUtcReset();
  }
}

export class AiInputTooLongError extends Error {
  constructor(readonly estimatedTokens: number, readonly limit: number) {
    super(`Estimated input ${estimatedTokens} tokens exceeds ${limit}`);
    this.name = "AiInputTooLongError";
  }
}

export class AiBusyError extends Error {
  constructor() {
    super("AI concurrency limit reached");
    this.name = "AiBusyError";
  }
}

export interface AiUsageSummary {
  day: string;
  resetAt: string;
  requestsUsed: number;
  requestLimit: number;
  tokensUsed: number;
  tokenLimit: number;
  globalRequestsUsed: number;
  globalRequestLimit: number;
  globalTokensUsed: number;
  globalTokenLimit: number;
}

interface UsageCountsRow {
  user_requests: number;
  user_tokens: number;
  global_requests: number;
  global_tokens: number;
}

async function readCounts(day: string, userId: string) {
  const rows = await prisma.$queryRaw<UsageCountsRow[]>`
    SELECT
      (SELECT COUNT(*)::int FROM "AiUsage" WHERE "userId" = ${userId} AND "day" = ${day} AND "status" <> 'ERROR') AS user_requests,
      (SELECT COALESCE(SUM("totalTokens"), 0)::int FROM "AiUsage" WHERE "userId" = ${userId} AND "day" = ${day}) AS user_tokens,
      (SELECT COUNT(*)::int FROM "AiUsage" WHERE "day" = ${day} AND "status" <> 'ERROR') AS global_requests,
      (SELECT COALESCE(SUM("totalTokens"), 0)::int FROM "AiUsage" WHERE "day" = ${day}) AS global_tokens
  `;
  return rows[0] ?? { user_requests: 0, user_tokens: 0, global_requests: 0, global_tokens: 0 };
}

export async function getUsageSummary(
  userId: string,
  settings?: AiSettings,
): Promise<AiUsageSummary> {
  const resolved = settings ?? (await getAiSettings());
  const day = dayKey();
  const counts = await readCounts(day, userId);
  return {
    day,
    resetAt: nextUtcReset(),
    requestsUsed: counts.user_requests,
    requestLimit: resolved.perStudentDailyRequests,
    tokensUsed: counts.user_tokens,
    tokenLimit: resolved.perStudentDailyTokens,
    globalRequestsUsed: counts.global_requests,
    globalRequestLimit: resolved.globalDailyRequests,
    globalTokensUsed: counts.global_tokens,
    globalTokenLimit: resolved.globalDailyTokens,
  };
}

/**
 * Reserve one request and `reservedTokens` from both the student's and the global daily
 * budgets. Returns the usage row id, which the caller must finish with
 * `recordAiUsageSuccess` or `recordAiUsageFailure`.
 *
 * A transaction-scoped advisory lock serialises reservations for the same UTC day, making the
 * count-then-insert sequence race-free even across Workers isolates.
 */
export async function reserveAiUsage(params: {
  userId: string;
  model: string;
  provider?: string;
  reservedTokens: number;
  settings: AiSettings;
}): Promise<{ id: string; day: string }> {
  const { userId, model, settings } = params;
  const provider = params.provider ?? "experiential-labs";
  const reservedTokens = Math.max(1, Math.ceil(params.reservedTokens));
  const day = dayKey();
  const id = crypto.randomUUID();

  return prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT hashtext(${`ai-usage:${day}`}) AS lock
        FROM (SELECT pg_advisory_xact_lock(hashtext(${`ai-usage:${day}`}))) AS acquired`;

      const rows = await tx.$queryRaw<UsageCountsRow[]>`
        SELECT
          (SELECT COUNT(*)::int FROM "AiUsage" WHERE "userId" = ${userId} AND "day" = ${day} AND "status" <> 'ERROR') AS user_requests,
          (SELECT COALESCE(SUM("totalTokens"), 0)::int FROM "AiUsage" WHERE "userId" = ${userId} AND "day" = ${day}) AS user_tokens,
          (SELECT COUNT(*)::int FROM "AiUsage" WHERE "day" = ${day} AND "status" <> 'ERROR') AS global_requests,
          (SELECT COALESCE(SUM("totalTokens"), 0)::int FROM "AiUsage" WHERE "day" = ${day}) AS global_tokens
      `;
      const counts = rows[0] ?? {
        user_requests: 0,
        user_tokens: 0,
        global_requests: 0,
        global_tokens: 0,
      };

      if (counts.user_requests >= settings.perStudentDailyRequests) {
        throw new AiQuotaError("student_requests");
      }
      if (counts.user_tokens + reservedTokens > settings.perStudentDailyTokens) {
        throw new AiQuotaError("student_tokens");
      }
      if (counts.global_requests >= settings.globalDailyRequests) {
        throw new AiQuotaError("global_requests");
      }
      if (counts.global_tokens + reservedTokens > settings.globalDailyTokens) {
        throw new AiQuotaError("global_tokens");
      }

      await tx.aiUsage.create({
        data: {
          id,
          userId,
          day,
          provider,
          model,
          status: "PENDING",
          inputTokens: 0,
          outputTokens: 0,
          totalTokens: reservedTokens,
        },
      });

      return { id, day };
    },
    { timeout: 15_000 },
  );
}

export async function recordAiUsageSuccess(params: {
  id: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  latencyMs: number;
  providerRequestId?: string;
}): Promise<void> {
  try {
    await prisma.aiUsage.update({
      where: { id: params.id },
      data: {
        status: "SUCCESS",
        model: params.model,
        inputTokens: Math.max(0, Math.round(params.inputTokens)),
        outputTokens: Math.max(0, Math.round(params.outputTokens)),
        totalTokens: Math.max(0, Math.round(params.totalTokens)),
        latencyMs: Math.round(params.latencyMs),
        providerRequestId: params.providerRequestId,
      },
    });
  } catch (error) {
    logger.warn("Failed to record AI usage success", {
      detail: error instanceof Error ? error.message : String(error),
    });
  }
}

export async function recordAiUsageFailure(params: {
  id: string;
  errorCode: string;
  errorMessage?: string;
  latencyMs: number;
}): Promise<void> {
  try {
    await prisma.aiUsage.update({
      where: { id: params.id },
      data: {
        status: "ERROR",
        // Failed calls consume neither the token budget nor a request slot: provider-side
        // failures (429/timeout/quota) must not burn the student's allowance.
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        latencyMs: Math.round(params.latencyMs),
        errorCode: params.errorCode.slice(0, 80),
        errorMessage: params.errorMessage?.slice(0, 500),
      },
    });
  } catch (error) {
    logger.warn("Failed to record AI usage failure", {
      detail: error instanceof Error ? error.message : String(error),
    });
  }
}

/** The model actually used for a turn. The administrator picks the primary; the fallback only
 *  applies when it is explicitly enabled and the primary is unavailable (never on quota). */
export function resolveModel(settings: AiSettings, useFallback = false): FreeModel {
  const model = useFallback && settings.fallbackEnabled ? settings.fallbackModel : settings.model;
  return isFreeModel(model) ? model : DEFAULT_FREE_MODEL;
}

export { FREE_MODELS };
