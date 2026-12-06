import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getUserStats, getUserAchievements, getReadinessMetrics } from "@/services/progress.service";
import { getExamReadiness } from "@/services/exam-readiness.service";
import { getTopicMasteryHeatmap } from "@/services/topic-mastery.service";
import { getActivityMetrics } from "@/services/activity.service";
import { getTodaysPlan } from "@/services/study-plan.service";
import { getProblemStats } from "@/services/problem-stats.service";
import { getMockExamHistory } from "@/services/mock-exam-history.service";
import { getAIInsights } from "@/services/ai-insights.service";
import { getAchievementsPanel } from "@/services/achievements-panel.service";
import { getUserEntitlement } from "@/services/entitlement.service";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const [
    stats,
    achievements,
    readiness,
    examReadiness,
    masteryHeatmap,
    activity,
    problemStats,
    mockExamHistory,
    aiInsights,
    achievementsPanel,
    entitlement,
  ] = await Promise.all([
    getUserStats(userId),
    getUserAchievements(userId),
    getReadinessMetrics(userId),
    getExamReadiness(userId),
    getTopicMasteryHeatmap(userId),
    getActivityMetrics(userId),
    getProblemStats(userId),
    getMockExamHistory(userId),
    getAIInsights(userId),
    getAchievementsPanel(userId),
    getUserEntitlement(userId),
  ]);

  const todaysPlan = await getTodaysPlan(userId, readiness.examCountdown?.daysLeft ?? null);

  // Topic-breakdown mastery and the mock-exam pass-probability figure are Pro+ entitlements
  // (lib/stripe.ts PLANS.topicBreakdown/passProbability) — gated here, not just in the UI, so
  // the real numbers never reach the network response for a plan that isn't entitled to them.
  return NextResponse.json({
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
  });
}
