import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getServerCache, setServerCache } from "@/lib/server-cache";
import { getUserStats, getUserAchievements, getReadinessMetrics } from "@/services/progress.service";
import { getExamReadiness } from "@/services/exam-readiness.service";
import { getTopicMasteryHeatmap } from "@/services/topic-mastery.service";
import { getActivityMetrics } from "@/services/activity.service";
import { computeTodaysPlan } from "@/services/study-plan.service";
import { getProblemStats } from "@/services/problem-stats.service";
import { getMockExamHistory } from "@/services/mock-exam-history.service";
import { computeAIInsights } from "@/services/ai-insights.service";
import { computeAchievementsPanel } from "@/services/achievements-panel.service";
import { getAccessibleTopicIds, getUserEntitlement } from "@/services/entitlement.service";

/** Cached per user for 30 s, same rationale as /api/dashboard: this route fans out into dozens
 *  of Neon queries, and progress writes invalidate the key (study.service.ts, the quick-check
 *  route, and the check-in route). The retry covers the transient Neon fetch failures that
 *  otherwise surface as intermittent 1101s on cold computes. */
const CACHE_TTL_MS = 30_000;

async function computeProgressPayload(userId: string) {
  const [
    stats,
    achievements,
    readiness,
    examReadiness,
    masteryHeatmap,
    activity,
    problemStats,
    mockExamHistory,
    entitlement,
    accessibleTopicIds,
    mockAttempts,
  ] = await Promise.all([
    getUserStats(userId),
    getUserAchievements(userId),
    getReadinessMetrics(userId),
    getExamReadiness(userId),
    getTopicMasteryHeatmap(userId),
    getActivityMetrics(userId),
    getProblemStats(userId),
    getMockExamHistory(userId),
    getUserEntitlement(userId),
    getAccessibleTopicIds(userId),
    prisma.examAttempt.findMany({
      where: { userId, exam: { examType: "MOCK" } },
      select: { score: true, timeTaken: true },
    }),
  ]);

  // Everything below reuses the batch above instead of re-running its services: the insights,
  // achievements panel, and today's plan are pure derivations of stats/readiness/heatmap/mock
  // history. (Previously each re-fetched them, roughly tripling this route's query count —
  // enough to exceed the Workers free plan's 50-subrequest limit and fail with 1101.)
  const [problemsSolvedCount, aiInsights] = await Promise.all([
    prisma.questionAttempt.count({
      where: { userId, question: { topicId: { in: accessibleTopicIds } } },
    }),
    computeAIInsights({
      userId,
      chapters: masteryHeatmap,
      examReadiness,
      activity,
      readiness,
      stats,
      mockHistory: mockExamHistory,
    }),
  ]);

  const todaysPlan = computeTodaysPlan(masteryHeatmap, readiness.examCountdown?.daysLeft ?? null);
  const achievementsPanel = computeAchievementsPanel({
    accessibleTopicCount: accessibleTopicIds.length,
    awarded: achievements,
    streak: stats.currentStreak,
    stats,
    problemsSolvedCount,
    mockAttempts,
    chapters: masteryHeatmap,
  });

  // Topic-breakdown mastery and the mock-exam pass-probability figure are Pro+ entitlements
  // (lib/stripe.ts PLANS.topicBreakdown/passProbability) — gated here, not just in the UI, so
  // the real numbers never reach the network response for a plan that isn't entitled to them.
  return {
    stats,
    achievements,
    readiness,
    examReadiness,
    masteryHeatmap: entitlement.topicBreakdown ? masteryHeatmap : null,
    activity,
    todaysPlan,
    problemStats,
    mockExamHistory: mockExamHistory && {
      ...mockExamHistory,
      passProbabilityFromLatestMock: entitlement.passProbability ? mockExamHistory.passProbabilityFromLatestMock : null,
    },
    aiInsights,
    achievementsPanel,
    entitlement: { topicBreakdown: entitlement.topicBreakdown, passProbability: entitlement.passProbability },
  };
}

type ProgressPayload = Awaited<ReturnType<typeof computeProgressPayload>>;

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const key = `progress:${userId}`;
  const cached = getServerCache<ProgressPayload>(key);
  if (cached !== undefined) return NextResponse.json(cached);

  try {
    const payload = await computeProgressPayload(userId);
    setServerCache(key, payload, CACHE_TTL_MS);
    return NextResponse.json(payload);
  } catch {
    const payload = await computeProgressPayload(userId);
    setServerCache(key, payload, CACHE_TTL_MS);
    return NextResponse.json(payload);
  }
}
