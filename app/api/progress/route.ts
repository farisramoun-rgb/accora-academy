import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getServerCache, setServerCache } from "@/lib/server-cache";
import { computeUserStats, computeReadinessMetrics, getUserAchievements } from "@/services/progress.service";
import { computeExamReadiness } from "@/services/exam-readiness.service";
import { computeTopicMasteryHeatmap } from "@/services/topic-mastery.service";
import { computeActivityMetrics } from "@/services/activity.service";
import { computeTodaysPlan } from "@/services/study-plan.service";
import { computeProblemStats } from "@/services/problem-stats.service";
import { computeMockExamHistory } from "@/services/mock-exam-history.service";
import { computeAIInsights } from "@/services/ai-insights.service";
import { computeAchievementsPanel } from "@/services/achievements-panel.service";
import {
  computeAccessibleTopicIdsFromScopes,
  getUserEntitlement,
} from "@/services/entitlement.service";

/** Cached per user for 30 s, same rationale as /api/dashboard: progress writes invalidate the
 *  key (study.service.ts, the quick-check route, the check-in route, exam submit, entitlement
 *  changes). One retry covers transient Neon fetch failures on cold computes.
 *
 *  The compute below loads each dataset ONCE (13 fetches) and derives every section in memory.
 *  The previous shape called eleven services in parallel, several of which re-ran each other
 *  (insights → six services, panel → two more, plan → the heatmap again): ~40 concurrent Neon
 *  HTTP queries, 6.9 s local wall time, and past the Workers free plan's 50-subrequest budget —
 *  cold requests hung for 10 s+ and failed with 1101. Verified locally: identical payload to
 *  the old per-service calls, ~1.4 s warm. */
const CACHE_TTL_MS = 30_000;

async function computeProgressPayload(userId: string) {
  const [
    entitlement,
    topics,
    certifications,
    studyProgress,
    questionAttempts,
    examAttempts,
    flashcards,
    achievements,
    userRow,
    profile,
    flaggedCount,
    mockExamCompletedCount,
    mockBenchmarkExams,
  ] = await Promise.all([
    getUserEntitlement(userId),
    // No richContent here: it's bulky JSON per topic and only the accessible subset needs it
    // (five topics for a Free preview user, not the whole catalogue). Fetched below by id.
    prisma.topic.findMany({
      where: { isPublished: true },
      orderBy: { order: "asc" },
      select: {
        id: true,
        slug: true,
        title: true,
        order: true,
        chapterId: true,
        chapter: {
          select: {
            slug: true,
            title: true,
            order: true,
            certificationId: true,
            bookId: true,
          },
        },
      },
    }),
    prisma.certification.findMany({ select: { id: true, name: true } }),
    prisma.studyProgress.findMany({
      where: { userId },
      select: { topicId: true, status: true, score: true, timeSpent: true, lastStudied: true, reviewCount: true },
    }),
    prisma.questionAttempt.findMany({
      where: { userId },
      orderBy: { answeredAt: "asc" },
      select: {
        isCorrect: true,
        answeredAt: true,
        timeSpentSeconds: true,
        question: {
          select: {
            topicId: true,
            difficulty: true,
            problemType: true,
            topic: { select: { title: true, chapter: { select: { title: true } } } },
          },
        },
        exam: { select: { examType: true } },
      },
    }),
    prisma.examAttempt.findMany({
      where: { userId },
      orderBy: { completedAt: "asc" },
      select: {
        id: true,
        examId: true,
        score: true,
        timeTaken: true,
        completedAt: true,
        exam: { select: { id: true, title: true, examType: true, timeLimit: true, totalQuestions: true } },
      },
    }),
    prisma.flashcard.findMany({ where: { userId }, select: { reviewCount: true } }),
    getUserAchievements(userId),
    prisma.user.findUnique({
      where: { id: userId },
      select: { streak: true, longestStreak: true, lastActiveAt: true },
    }),
    prisma.profile.findUnique({ where: { userId } }),
    prisma.flaggedQuestion.count({ where: { userId } }),
    prisma.exam.count({ where: { userId, examType: "MOCK", isCompleted: true } }),
    prisma.exam.findMany({
      where: { userId, examType: "MOCK", timeLimit: { not: null } },
      select: { timeLimit: true, totalQuestions: true },
    }),
  ]);

  const accessibleTopicIds = computeAccessibleTopicIdsFromScopes(entitlement, topics);
  const accessibleSet = new Set(accessibleTopicIds);

  const richContentRows =
    accessibleTopicIds.length > 0
      ? await prisma.topic.findMany({
          where: { id: { in: accessibleTopicIds } },
          select: { id: true, richContent: true },
        })
      : [];
  const richContentById = new Map(richContentRows.map((r) => [r.id, r.richContent]));
  const accessibleTopics = topics
    .filter((t) => accessibleSet.has(t.id))
    .map((t) => ({ ...t, richContent: richContentById.get(t.id) ?? null }));
  const attemptsForAccessible = questionAttempts.filter(
    (a) => a.question.topicId !== null && accessibleSet.has(a.question.topicId)
  );
  const mockHistoryAttempts = examAttempts.filter((a) => a.exam.examType === "MOCK");

  const stats = computeUserStats({
    accessibleTopicIds,
    studyProgress,
    examAttempts,
    flashcards,
    user: userRow,
  });

  // Latest actual study activity → its certification name for the countdown label. (The old
  // per-service query ordered by lastStudied desc, which in Postgres puts NULLs first — picking
  // an arbitrary never-studied row when one exists. Latest real activity is the intended row.)
  const certNameById = new Map(certifications.map((c) => [c.id, c.name]));
  let lastActivityCertName: string | null = null;
  let latestStudiedAt: Date | null = null;
  for (const p of studyProgress) {
    if (p.lastStudied && (latestStudiedAt === null || p.lastStudied > latestStudiedAt)) {
      latestStudiedAt = p.lastStudied;
      const certId = topics.find((t) => t.id === p.topicId)?.chapter.certificationId;
      lastActivityCertName = (certId && certNameById.get(certId)) || null;
    }
  }

  const readiness = computeReadinessMetrics({
    accessibleTopicIds,
    studyProgress,
    questionAttempts,
    streak: userRow?.streak ?? 0,
    profile,
    lastActivityCertName,
  });

  const examReadiness =
    accessibleTopicIds.length > 0
      ? computeExamReadiness({
          topics: accessibleTopics,
          progressRows: studyProgress,
          questionAttempts: attemptsForAccessible,
          mockExamCount: mockExamCompletedCount,
        })
      : null;

  const masteryHeatmap =
    accessibleTopicIds.length > 0
      ? computeTopicMasteryHeatmap({
          topics: accessibleTopics,
          progressRows: studyProgress,
          attempts: attemptsForAccessible,
        })
      : null;

  const activity = computeActivityMetrics(studyProgress);

  const problemStats =
    accessibleTopicIds.length > 0
      ? computeProblemStats({
          allAttempts: attemptsForAccessible,
          profile,
          flaggedCount,
          mockExams: mockBenchmarkExams,
        })
      : null;

  const mockExamHistory = computeMockExamHistory({
    attempts: mockHistoryAttempts,
    mockQuestionAttempts: questionAttempts.filter((a) => a.exam?.examType === "MOCK"),
  });

  const aiInsights = await computeAIInsights({
    userId,
    chapters: masteryHeatmap,
    examReadiness,
    activity,
    readiness,
    stats,
    mockHistory: mockExamHistory,
    allAttempts: attemptsForAccessible,
  });

  const achievementsPanel = computeAchievementsPanel({
    accessibleTopicCount: accessibleTopicIds.length,
    awarded: achievements,
    streak: stats.currentStreak,
    stats,
    problemsSolvedCount: attemptsForAccessible.length,
    mockAttempts: mockHistoryAttempts.map((a) => ({ score: a.score, timeTaken: a.timeTaken })),
    chapters: masteryHeatmap,
  });

  const todaysPlan = computeTodaysPlan(masteryHeatmap, readiness.examCountdown?.daysLeft ?? null);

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
    await new Promise((resolve) => setTimeout(resolve, 350));
    const payload = await computeProgressPayload(userId);
    setServerCache(key, payload, CACHE_TTL_MS);
    return NextResponse.json(payload);
  }
}
