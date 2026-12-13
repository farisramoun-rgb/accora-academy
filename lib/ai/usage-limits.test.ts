import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  AiQuotaError,
  AI_DEFAULTS,
  getUsageSummary,
  recordAiUsageFailure,
  reserveAiUsage,
  type AiSettings,
} from "@/lib/ai/usage-limits";

const EMAIL = "ai-limits-test@accora.test";

function settings(overrides: Partial<AiSettings> = {}): AiSettings {
  return {
    ...AI_DEFAULTS,
    perStudentDailyRequests: 100,
    perStudentDailyTokens: 100_000,
    globalDailyRequests: 100_000,
    globalDailyTokens: 1_000_000,
    ...overrides,
  };
}

async function ensureUser() {
  return prisma.user.upsert({
    where: { email: EMAIL },
    update: {},
    create: { email: EMAIL, name: "AI Limits Test" },
    select: { id: true },
  });
}

// DB-backed reservations can take a few seconds against the remote Neon test database;
// the default 5s per-test timeout flakes under load.
describe("AI daily usage reservation", { timeout: 30_000 }, () => {
  beforeEach(async () => {
    const user = await ensureUser();
    await prisma.aiUsage.deleteMany({ where: { userId: user.id } });
  });

  afterAll(async () => {
    const user = await prisma.user.findUnique({ where: { email: EMAIL }, select: { id: true } });
    if (user) {
      // Delete explicitly as well as relying on the FK cascade: the local test env currently
      // resolves to the public schema, so leaving rows behind would consume real daily budget.
      await prisma.aiUsage.deleteMany({ where: { userId: user.id } });
      await prisma.user.delete({ where: { id: user.id } });
    }
    await prisma.$disconnect();
  });

  test("stops a student at the per-student daily request cap", async () => {
    const user = await ensureUser();
    const config = settings({ perStudentDailyRequests: 2 });

    await reserveAiUsage({ userId: user.id, model: "deepseek-v4.1-flash", reservedTokens: 10, settings: config });
    await reserveAiUsage({ userId: user.id, model: "deepseek-v4.1-flash", reservedTokens: 10, settings: config });

    await expect(
      reserveAiUsage({ userId: user.id, model: "deepseek-v4.1-flash", reservedTokens: 10, settings: config }),
    ).rejects.toMatchObject({ name: "AiQuotaError", scope: "student_requests" });
  });

  test("enforces the per-student token reservation", async () => {
    const user = await ensureUser();
    const config = settings({ perStudentDailyTokens: 1_000 });

    await reserveAiUsage({ userId: user.id, model: "deepseek-v4.1-flash", reservedTokens: 800, settings: config });

    const error = await reserveAiUsage({
      userId: user.id,
      model: "deepseek-v4.1-flash",
      reservedTokens: 300,
      settings: config,
    }).catch((caught) => caught);

    expect(error).toBeInstanceOf(AiQuotaError);
    expect((error as AiQuotaError).scope).toBe("student_tokens");
  });

  test("a failed call releases its token reservation and its request slot", async () => {
    const user = await ensureUser();
    const config = settings({ perStudentDailyTokens: 1_000 });

    const first = await reserveAiUsage({
      userId: user.id,
      model: "deepseek-v4.1-flash",
      reservedTokens: 900,
      settings: config,
    });
    await recordAiUsageFailure({ id: first.id, errorCode: "timeout", latencyMs: 10 });

    // The 900-token reservation is gone, so a fresh 900-token request fits. The failed call
    // consumes neither tokens nor a request slot, so the student is not charged for
    // provider-side failures (429/timeout/quota).
    await expect(
      reserveAiUsage({
        userId: user.id,
        model: "deepseek-v4.1-flash",
        reservedTokens: 900,
        settings: config,
      }),
    ).resolves.toMatchObject({ day: expect.any(String) });

    const summary = await getUsageSummary(user.id, config);
    expect(summary.requestsUsed).toBe(1);
    expect(summary.tokensUsed).toBe(900);
  });

  test("reservation is race-safe across concurrent callers", async () => {
    const user = await ensureUser();
    const config = settings({ perStudentDailyRequests: 3 });

    const results = await Promise.allSettled(
      Array.from({ length: 6 }, () =>
        reserveAiUsage({
          userId: user.id,
          model: "deepseek-v4.1-flash",
          reservedTokens: 10,
          settings: config,
        }),
      ),
    );

    const fulfilled = results.filter((result) => result.status === "fulfilled").length;
    expect(fulfilled).toBe(3);
  });
});
